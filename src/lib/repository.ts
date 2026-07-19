import { promises as fs } from "node:fs";
import path from "node:path";

import bcrypt from "bcryptjs";

import { createSessionCookie, type AppSession } from "@/lib/auth";
import {
  drawOne,
  drawOnePerBucket,
  type DrawComputation,
} from "@/lib/draw-engine";
import type {
  Classroom,
  DrawEvent,
  DrawType,
  DrawWeightProfile,
  Group,
  Question,
  QuestionAttempt,
  QuestionTheme,
  ScoreBalance,
  ScoreCategory,
  ScoreCategoryKey,
  ScoreDirection,
  ScoreEvent,
  ScoreRule,
  ScoreRuleStrategy,
  ScoreStreak,
  ScoreTargetType,
  Student,
  StudentSnapshot,
  TeacherAccount,
  TeacherSnapshot,
} from "@/lib/domain";
import {
  buildInitialPassword,
  buildRaFinal,
  parseSedCsv,
} from "@/lib/school-utils";

type OfflineStore = {
  teacher: TeacherAccount;
  classrooms: Classroom[];
  groups: Group[];
  students: Student[];
  scoreCategories: ScoreCategory[];
  scoreBalances: ScoreBalance[];
  scoreStreaks: ScoreStreak[];
  scoreRules: ScoreRule[];
  scoreEvents: ScoreEvent[];
  themes: QuestionTheme[];
  questions: Question[];
  attempts: QuestionAttempt[];
  drawEvents: DrawEvent[];
  drawProfiles: DrawWeightProfile[];
};

type ScoreCategoryTemplate = {
  id: string;
  key: ScoreCategoryKey;
  name: string;
  description: string;
  maxPoints: number;
  startingPoints: number;
  sortOrder: number;
};

type ScoreRuleTemplate = {
  id: string;
  name: string;
  description: string;
  direction: ScoreDirection;
  targetType: ScoreTargetType;
  categoryKey: ScoreCategoryKey;
  strategy: ScoreRuleStrategy;
  points: number;
  groupSizePoints4?: number | null;
  groupSizePoints5?: number | null;
  recoveryWindowLessons?: number | null;
  maxStreakStep?: number | null;
};

const STORE_PATH = path.join(process.cwd(), "data", "offline-store.json");

const CATEGORY_TEMPLATES: ScoreCategoryTemplate[] = [
  {
    id: "category-behavior",
    key: "behavior",
    name: "Comportamento",
    description: "Conduta, foco e respeito durante a aula.",
    maxPoints: 200,
    startingPoints: 200,
    sortOrder: 1,
  },
  {
    id: "category-notebook",
    key: "notebook",
    name: "Caderno",
    description: "Anotacoes da explicacao, duvidas e organizacao.",
    maxPoints: 200,
    startingPoints: 200,
    sortOrder: 2,
  },
  {
    id: "category-tests",
    key: "tests",
    name: "Provas",
    description: "Pontuacao de provas internas, externas e atividades avaliativas.",
    maxPoints: 200,
    startingPoints: 0,
    sortOrder: 3,
  },
  {
    id: "category-challenge-individual",
    key: "challenge_individual",
    name: "Desafios individuais",
    description: "Flash cards, desafios rapidos e missões individuais.",
    maxPoints: 200,
    startingPoints: 0,
    sortOrder: 4,
  },
  {
    id: "category-challenge-group",
    key: "challenge_group",
    name: "Desafios em grupo",
    description: "Disputas e atividades colaborativas por grupo.",
    maxPoints: 200,
    startingPoints: 0,
    sortOrder: 5,
  },
];

const DEFAULT_RULE_TEMPLATES: ScoreRuleTemplate[] = [
  {
    id: "rule-talk",
    name: "Falar durante a explicacao",
    description: "Perda progressiva para o grupo quando fala durante a explicacao.",
    direction: "loss",
    targetType: "group",
    categoryKey: "behavior",
    strategy: "group_size_scaled_streak",
    points: 4,
    groupSizePoints4: 5,
    groupSizePoints5: 4,
    recoveryWindowLessons: 3,
    maxStreakStep: 4,
  },
  {
    id: "rule-notebook-missing",
    name: "Caderno incompleto",
    description: "Perda progressiva quando o grupo nao registra a aula.",
    direction: "loss",
    targetType: "group",
    categoryKey: "notebook",
    strategy: "group_size_scaled_streak",
    points: 2,
    groupSizePoints4: 4,
    groupSizePoints5: 2,
    recoveryWindowLessons: 3,
    maxStreakStep: 4,
  },
  {
    id: "rule-notebook-complete",
    name: "Caderno completo",
    description: "Recuperacao de pontos do caderno ate o teto da categoria.",
    direction: "gain",
    targetType: "group",
    categoryKey: "notebook",
    strategy: "group_size_scaled",
    points: 2,
    groupSizePoints4: 4,
    groupSizePoints5: 2,
  },
  {
    id: "rule-question",
    name: "Acerto em questao",
    description: "Ganho por acerto em questoes e estudos em casa.",
    direction: "gain",
    targetType: "student",
    categoryKey: "tests",
    strategy: "fixed",
    points: 10,
  },
  {
    id: "rule-test-internal",
    name: "Prova interna",
    description: "Lancamento manual de pontuacao para prova interna.",
    direction: "gain",
    targetType: "student",
    categoryKey: "tests",
    strategy: "fixed",
    points: 25,
  },
  {
    id: "rule-test-external",
    name: "Prova externa",
    description: "Lancamento manual de pontuacao para prova externa.",
    direction: "gain",
    targetType: "student",
    categoryKey: "tests",
    strategy: "fixed",
    points: 40,
  },
  {
    id: "rule-challenge-student",
    name: "Desafio individual concluido",
    description: "Pontuacao por desafio individual concluido.",
    direction: "gain",
    targetType: "student",
    categoryKey: "challenge_individual",
    strategy: "fixed",
    points: 20,
  },
  {
    id: "rule-challenge-group",
    name: "Desafio em grupo concluido",
    description: "Pontuacao para o grupo em desafios colaborativos.",
    direction: "gain",
    targetType: "group",
    categoryKey: "challenge_group",
    strategy: "fixed",
    points: 25,
  },
];

function nowIso() {
  return new Date().toISOString();
}

function nextId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function getCategoryTemplate(key: ScoreCategoryKey) {
  return CATEGORY_TEMPLATES.find((item) => item.key === key)!;
}

function buildBalanceKey(input: {
  classroomId: string;
  categoryKey: ScoreCategoryKey;
  targetType: "student" | "group";
  studentId?: string | null;
  groupId?: string | null;
}) {
  return [
    input.classroomId,
    input.categoryKey,
    input.targetType,
    input.studentId ?? "-",
    input.groupId ?? "-",
  ].join(":");
}

function buildStreakKey(input: {
  classroomId: string;
  ruleId: string;
  targetType: "student" | "group";
  studentId?: string | null;
  groupId?: string | null;
}) {
  return [
    input.classroomId,
    input.ruleId,
    input.targetType,
    input.studentId ?? "-",
    input.groupId ?? "-",
  ].join(":");
}

function normalizeScoreCategory(raw: Partial<ScoreCategory>): ScoreCategory {
  const template = getCategoryTemplate(
    (raw.key as ScoreCategoryKey | undefined) ?? "behavior",
  );

  return {
    id: raw.id ?? template.id,
    classroomId: raw.classroomId ?? null,
    key: template.key,
    name: raw.name ?? template.name,
    description: raw.description ?? template.description,
    targetType:
      raw.targetType === "student" || raw.targetType === "group"
        ? "both"
        : raw.targetType ?? "both",
    maxPoints: Number(raw.maxPoints ?? template.maxPoints),
    startingPoints: Number(raw.startingPoints ?? template.startingPoints),
    sortOrder: Number(raw.sortOrder ?? template.sortOrder),
    isActive: raw.isActive ?? true,
  };
}

function guessCategoryKey(
  rawName: string,
  targetType: ScoreTargetType,
): ScoreCategoryKey {
  const name = rawName.toLowerCase();
  if (name.includes("falar") || name.includes("explic")) {
    return "behavior";
  }
  if (name.includes("caderno")) {
    return "notebook";
  }
  if (name.includes("prova") || name.includes("quest")) {
    return "tests";
  }
  if (name.includes("grupo")) {
    return "challenge_group";
  }
  if (targetType === "group") {
    return "challenge_group";
  }
  return "challenge_individual";
}

function normalizeScoreRule(raw: Partial<ScoreRule>): ScoreRule {
  const categoryKey =
    raw.categoryKey ??
    guessCategoryKey(raw.name ?? "", raw.targetType ?? "student");
  const name = raw.name ?? "Nova regra";
  const direction = raw.direction ?? "gain";
  const targetType = raw.targetType ?? "student";
  const strategy =
    raw.strategy ??
    (name.toLowerCase().includes("falar") || name.toLowerCase().includes("caderno")
      ? direction === "loss"
        ? "group_size_scaled_streak"
        : "group_size_scaled"
      : "fixed");

  return {
    id: raw.id ?? nextId("rule"),
    classroomId: raw.classroomId ?? null,
    name,
    description: raw.description ?? "",
    direction,
    targetType,
    categoryKey,
    strategy,
    points: Number(raw.points ?? 1),
    groupSizePoints4:
      raw.groupSizePoints4 !== undefined
        ? Number(raw.groupSizePoints4)
        : strategy === "group_size_scaled" || strategy === "group_size_scaled_streak"
          ? Number(raw.points ?? 1)
          : null,
    groupSizePoints5:
      raw.groupSizePoints5 !== undefined
        ? Number(raw.groupSizePoints5)
        : strategy === "group_size_scaled" || strategy === "group_size_scaled_streak"
          ? Number(raw.points ?? 1)
          : null,
    recoveryWindowLessons:
      raw.recoveryWindowLessons !== undefined
        ? raw.recoveryWindowLessons
        : strategy === "group_size_scaled_streak"
          ? 3
          : null,
    maxStreakStep:
      raw.maxStreakStep !== undefined
        ? raw.maxStreakStep
        : strategy === "group_size_scaled_streak"
          ? 4
          : null,
    isActive: raw.isActive ?? true,
  };
}

function normalizeScoreEvent(raw: Partial<ScoreEvent>): ScoreEvent {
  const categoryKey =
    raw.categoryKey ??
    guessCategoryKey(raw.ruleName ?? "", raw.targetType ?? "student");

  return {
    id: raw.id ?? nextId("event"),
    classroomId: raw.classroomId ?? "",
    ruleId: raw.ruleId ?? "",
    ruleName: raw.ruleName ?? "Evento",
    direction: raw.direction ?? "gain",
    targetType: raw.targetType ?? "student",
    categoryKey,
    points: Number(raw.points ?? 0),
    basePoints: Number(raw.basePoints ?? raw.points ?? 0),
    multiplier: Number(raw.multiplier ?? 1),
    streakCount: Number(raw.streakCount ?? 1),
    createdAt: raw.createdAt ?? nowIso(),
    createdBy: raw.createdBy ?? "",
    createdByRole: raw.createdByRole ?? "teacher",
    studentId: raw.studentId ?? null,
    groupId: raw.groupId ?? null,
    note: raw.note ?? "",
    status: raw.status ?? "pending",
    decisionAt: raw.decisionAt ?? null,
    decidedBy: raw.decidedBy ?? null,
    lessonIndex: Number(raw.lessonIndex ?? 0),
  };
}

function sumEntityScore(
  balances: ScoreBalance[],
  targetType: "student" | "group",
  entityId: string,
) {
  return balances
    .filter((item) =>
      targetType === "student" ? item.studentId === entityId : item.groupId === entityId,
    )
    .reduce((total, item) => total + item.points, 0);
}

function recalculateAggregateScores(store: OfflineStore) {
  for (const student of store.students) {
    student.individualScore = sumEntityScore(store.scoreBalances, "student", student.id);
  }

  for (const group of store.groups) {
    group.score = sumEntityScore(store.scoreBalances, "group", group.id);
  }
}

function syncBalancesForStore(store: OfflineStore) {
  const existing = new Map<string, ScoreBalance>();
  for (const balance of store.scoreBalances) {
    existing.set(
      buildBalanceKey({
        classroomId: balance.classroomId,
        categoryKey: balance.categoryKey,
        targetType: balance.targetType,
        studentId: balance.studentId,
        groupId: balance.groupId,
      }),
      balance,
    );
  }

  const nextBalances: ScoreBalance[] = [];

  for (const classroom of store.classrooms) {
    const categories = store.scoreCategories
      .filter(
        (category) =>
          category.isActive &&
          (category.classroomId === null || category.classroomId === classroom.id),
      )
      .sort((left, right) => left.sortOrder - right.sortOrder);

    const classroomStudents = store.students.filter(
      (student) => student.classroomId === classroom.id,
    );
    const classroomGroups = store.groups.filter((group) => group.classroomId === classroom.id);

    for (const category of categories) {
      for (const student of classroomStudents) {
        const key = buildBalanceKey({
          classroomId: classroom.id,
          categoryKey: category.key,
          targetType: "student",
          studentId: student.id,
        });
        const existingBalance = existing.get(key);
        nextBalances.push({
          id: existingBalance?.id ?? nextId("balance"),
          classroomId: classroom.id,
          categoryKey: category.key,
          targetType: "student",
          studentId: student.id,
          groupId: null,
          points: Math.max(
            0,
            Math.min(
              category.maxPoints,
              Number(existingBalance?.points ?? category.startingPoints),
            ),
          ),
          maxPoints: category.maxPoints,
          updatedAt: existingBalance?.updatedAt ?? nowIso(),
        });
      }

      for (const group of classroomGroups) {
        const key = buildBalanceKey({
          classroomId: classroom.id,
          categoryKey: category.key,
          targetType: "group",
          groupId: group.id,
        });
        const existingBalance = existing.get(key);
        nextBalances.push({
          id: existingBalance?.id ?? nextId("balance"),
          classroomId: classroom.id,
          categoryKey: category.key,
          targetType: "group",
          studentId: null,
          groupId: group.id,
          points: Math.max(
            0,
            Math.min(
              category.maxPoints,
              Number(existingBalance?.points ?? category.startingPoints),
            ),
          ),
          maxPoints: category.maxPoints,
          updatedAt: existingBalance?.updatedAt ?? nowIso(),
        });
      }
    }
  }

  store.scoreBalances = nextBalances;
  recalculateAggregateScores(store);
}

function normalizeStore(raw: Partial<OfflineStore>): OfflineStore {
  const store: OfflineStore = {
    teacher: raw.teacher as TeacherAccount,
    classrooms: (raw.classrooms ?? []).map((classroom) => ({
      id: classroom.id ?? nextId("classroom"),
      name: classroom.name ?? "Turma",
      initialGroupScore: Number(classroom.initialGroupScore ?? 100),
      initialStudentScore: Number(classroom.initialStudentScore ?? 25),
      currentLessonIndex: Number(classroom.currentLessonIndex ?? 0),
    })),
    groups: (raw.groups ?? []).map((group) => ({
      id: group.id ?? nextId("group"),
      classroomId: group.classroomId ?? "",
      name: group.name ?? "Grupo",
      score: Number(group.score ?? 0),
    })),
    students: (raw.students ?? []).map((student) => ({
      id: student.id ?? nextId("student"),
      raFinal: student.raFinal ?? "",
      raBaseNormalized: student.raBaseNormalized ?? "",
      raDigit: student.raDigit ?? "",
      uf: student.uf ?? "SP",
      name: student.name ?? "",
      birthDate: student.birthDate ?? nowIso(),
      classroomId: student.classroomId ?? "",
      activeGroupId: student.activeGroupId ?? null,
      status: student.status ?? "active",
      passwordHash: student.passwordHash ?? "",
      individualScore: Number(student.individualScore ?? 0),
      proficiency: Number(student.proficiency ?? 3),
    })),
    scoreCategories: [],
    scoreBalances: (raw.scoreBalances ?? []).map((balance) => ({
      id: balance.id ?? nextId("balance"),
      classroomId: balance.classroomId ?? "",
      categoryKey: (balance.categoryKey ?? "behavior") as ScoreCategoryKey,
      targetType: balance.targetType === "group" ? "group" : "student",
      studentId: balance.studentId ?? null,
      groupId: balance.groupId ?? null,
      points: Number(balance.points ?? 0),
      maxPoints: Number(balance.maxPoints ?? 200),
      updatedAt: balance.updatedAt ?? nowIso(),
    })),
    scoreStreaks: (raw.scoreStreaks ?? []).map((streak) => ({
      id: streak.id ?? nextId("streak"),
      classroomId: streak.classroomId ?? "",
      ruleId: streak.ruleId ?? "",
      targetType: streak.targetType === "group" ? "group" : "student",
      studentId: streak.studentId ?? null,
      groupId: streak.groupId ?? null,
      count: Number(streak.count ?? 0),
      lastEventAt: streak.lastEventAt ?? nowIso(),
      lastLessonIndex: Number(streak.lastLessonIndex ?? 0),
    })),
    scoreRules: [],
    scoreEvents: (raw.scoreEvents ?? []).map((event) => normalizeScoreEvent(event)),
    themes: (raw.themes ?? []).map((theme) => ({
      id: theme.id ?? nextId("theme"),
      classroomId: theme.classroomId ?? "",
      name: theme.name ?? "",
      isActive: theme.isActive ?? true,
    })),
    questions: (raw.questions ?? []).map((question) => ({
      id: question.id ?? nextId("question"),
      themeId: question.themeId ?? "",
      themeName: question.themeName ?? "",
      prompt: question.prompt ?? "",
      options: question.options ?? [],
      correctOptionId: question.correctOptionId ?? "",
      explanation: question.explanation ?? "",
      points: Number(question.points ?? 0),
      awardGroupPoints: question.awardGroupPoints ?? false,
      isActive: question.isActive ?? true,
    })),
    attempts: (raw.attempts ?? []).map((attempt) => ({
      id: attempt.id ?? nextId("attempt"),
      studentId: attempt.studentId ?? "",
      questionId: attempt.questionId ?? "",
      themeName: attempt.themeName ?? "",
      selectedOptionId: attempt.selectedOptionId ?? "",
      isCorrect: attempt.isCorrect ?? false,
      createdAt: attempt.createdAt ?? nowIso(),
    })),
    drawEvents: (raw.drawEvents ?? []).map((event) => ({
      id: event.id ?? nextId("draw"),
      classroomId: event.classroomId ?? "",
      type: event.type ?? "group",
      participantKeys: event.participantKeys ?? [],
      selectedKeys: event.selectedKeys ?? [],
      weightsBefore: event.weightsBefore ?? {},
      weightsAfter: event.weightsAfter ?? {},
      createdAt: event.createdAt ?? nowIso(),
      createdBy: event.createdBy ?? "",
    })),
    drawProfiles: (raw.drawProfiles ?? []).map((profile) => ({
      key: profile.key ?? "",
      weight: Number(profile.weight ?? 1),
      lastUpdatedAt: profile.lastUpdatedAt ?? nowIso(),
      lastDrawAt: profile.lastDrawAt ?? null,
    })),
  };

  const normalizedCategories = new Map<string, ScoreCategory>();
  for (const category of raw.scoreCategories ?? []) {
    const normalized = normalizeScoreCategory(category);
    normalizedCategories.set(normalized.id, normalized);
  }
  for (const template of CATEGORY_TEMPLATES) {
    if (!normalizedCategories.has(template.id)) {
      normalizedCategories.set(
        template.id,
        normalizeScoreCategory({
          id: template.id,
          key: template.key,
          name: template.name,
          description: template.description,
          maxPoints: template.maxPoints,
          startingPoints: template.startingPoints,
          sortOrder: template.sortOrder,
          targetType: "both",
          isActive: true,
        }),
      );
    }
  }
  store.scoreCategories = Array.from(normalizedCategories.values()).sort(
    (left, right) => left.sortOrder - right.sortOrder,
  );

  const normalizedRules = new Map<string, ScoreRule>();
  for (const rule of raw.scoreRules ?? []) {
    const normalized = normalizeScoreRule(rule);
    normalizedRules.set(normalized.id, normalized);
  }
  for (const template of DEFAULT_RULE_TEMPLATES) {
    if (!normalizedRules.has(template.id)) {
      normalizedRules.set(normalizeScoreRule(template).id, normalizeScoreRule(template));
    }
  }
  store.scoreRules = Array.from(normalizedRules.values());

  syncBalancesForStore(store);
  return store;
}

async function readOfflineStore(): Promise<OfflineStore> {
  const rawText = await fs.readFile(STORE_PATH, "utf8");
  const parsed = JSON.parse(rawText) as Partial<OfflineStore>;
  const normalized = normalizeStore(parsed);
  const nextText = JSON.stringify(normalized, null, 2);

  if (nextText !== rawText) {
    await fs.mkdir(path.dirname(STORE_PATH), { recursive: true });
    await fs.writeFile(STORE_PATH, nextText, "utf8");
  }

  return normalized;
}

async function writeOfflineStore(store: OfflineStore) {
  syncBalancesForStore(store);
  await fs.mkdir(path.dirname(STORE_PATH), { recursive: true });
  await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

function findClassroom(
  store: OfflineStore,
  classroomId?: string | null,
): Classroom {
  return (
    store.classrooms.find((item) => item.id === classroomId) ??
    store.classrooms[0]
  );
}

function filterClassroomSlice(store: OfflineStore, classroomId: string) {
  return {
    groups: store.groups.filter((group) => group.classroomId === classroomId),
    students: store.students.filter(
      (student) => student.classroomId === classroomId,
    ),
    scoreCategories: store.scoreCategories.filter(
      (category) => category.classroomId === null || category.classroomId === classroomId,
    ),
    scoreBalances: store.scoreBalances.filter(
      (balance) => balance.classroomId === classroomId,
    ),
    scoreStreaks: store.scoreStreaks.filter(
      (streak) => streak.classroomId === classroomId,
    ),
    scoreRules: store.scoreRules.filter(
      (rule) => rule.classroomId === null || rule.classroomId === classroomId,
    ),
    scoreEvents: store.scoreEvents.filter(
      (event) => event.classroomId === classroomId,
    ),
    themes: store.themes.filter((theme) => theme.classroomId === classroomId),
    questions: store.questions.filter((question) =>
      store.themes.some(
        (theme) => theme.id === question.themeId && theme.classroomId === classroomId,
      ),
    ),
    attempts: store.attempts.filter((attempt) =>
      store.students.some(
        (student) =>
          student.id === attempt.studentId && student.classroomId === classroomId,
      ),
    ),
    drawEvents: store.drawEvents.filter(
      (event) => event.classroomId === classroomId,
    ),
  };
}

function getRule(store: OfflineStore, ruleId: string) {
  const rule = store.scoreRules.find((item) => item.id === ruleId);
  if (!rule) {
    throw new Error("Regra nao encontrada.");
  }
  return rule;
}

function getStudent(store: OfflineStore, studentId: string) {
  const student = store.students.find((item) => item.id === studentId);
  if (!student) {
    throw new Error("Aluno nao encontrado.");
  }
  return student;
}

function getGroup(store: OfflineStore, groupId: string) {
  const group = store.groups.find((item) => item.id === groupId);
  if (!group) {
    throw new Error("Grupo nao encontrado.");
  }
  return group;
}

function getBalance(
  store: OfflineStore,
  input: {
    classroomId: string;
    categoryKey: ScoreCategoryKey;
    targetType: "student" | "group";
    studentId?: string | null;
    groupId?: string | null;
  },
) {
  return store.scoreBalances.find(
    (balance) =>
      balance.classroomId === input.classroomId &&
      balance.categoryKey === input.categoryKey &&
      balance.targetType === input.targetType &&
      balance.studentId === (input.studentId ?? null) &&
      balance.groupId === (input.groupId ?? null),
  );
}

function getEffectiveStreakCount(
  classroom: Classroom,
  rule: ScoreRule,
  streak: ScoreStreak | undefined,
) {
  if (!streak) {
    return 0;
  }
  if (!rule.recoveryWindowLessons || rule.recoveryWindowLessons <= 0) {
    return streak.count;
  }

  const elapsedLessons = Math.max(
    0,
    classroom.currentLessonIndex - streak.lastLessonIndex,
  );
  const decaySteps = Math.floor(elapsedLessons / rule.recoveryWindowLessons);
  return Math.max(0, streak.count - decaySteps);
}

function resolveGroupSize(store: OfflineStore, groupId?: string | null) {
  if (!groupId) {
    return 5;
  }

  return store.students.filter((student) => student.activeGroupId === groupId).length || 5;
}

function resolveBasePoints(
  store: OfflineStore,
  rule: ScoreRule,
  groupId?: string | null,
  overridePoints?: number,
) {
  if (overridePoints !== undefined) {
    return overridePoints;
  }

  if (rule.strategy === "fixed") {
    return rule.points;
  }

  const groupSize = resolveGroupSize(store, groupId);
  if (groupSize <= 4) {
    return Number(rule.groupSizePoints4 ?? rule.points);
  }
  return Number(rule.groupSizePoints5 ?? rule.points);
}

function resolveActualTargetType(
  targetType: ScoreTargetType,
  studentId?: string | null,
  groupId?: string | null,
): ScoreTargetType {
  if (targetType === "both") {
    if (!studentId) {
      return "group";
    }
    if (!groupId) {
      return "student";
    }
  }
  return targetType;
}

function updateStreakAfterApprovedEvent(
  store: OfflineStore,
  rule: ScoreRule,
  event: ScoreEvent,
) {
  if (rule.strategy !== "group_size_scaled_streak" || event.direction !== "loss") {
    return;
  }

  const targetType =
    event.targetType === "group" || (event.targetType === "both" && event.groupId)
      ? "group"
      : "student";

  const key = buildStreakKey({
    classroomId: event.classroomId,
    ruleId: event.ruleId,
    targetType,
    studentId: targetType === "student" ? event.studentId : null,
    groupId: targetType === "group" ? event.groupId : null,
  });

  const existing = store.scoreStreaks.find(
    (streak) =>
      buildStreakKey({
        classroomId: streak.classroomId,
        ruleId: streak.ruleId,
        targetType: streak.targetType,
        studentId: streak.studentId,
        groupId: streak.groupId,
      }) === key,
  );

  if (existing) {
    existing.count = event.streakCount;
    existing.lastEventAt = event.createdAt;
    existing.lastLessonIndex = event.lessonIndex;
    return;
  }

  store.scoreStreaks.push({
    id: nextId("streak"),
    classroomId: event.classroomId,
    ruleId: event.ruleId,
    targetType,
    studentId: targetType === "student" ? event.studentId : null,
    groupId: targetType === "group" ? event.groupId : null,
    count: event.streakCount,
    lastEventAt: event.createdAt,
    lastLessonIndex: event.lessonIndex,
  });
}

function applyScoreEvent(store: OfflineStore, event: ScoreEvent) {
  const delta = event.direction === "gain" ? event.points : -event.points;

  if (event.targetType === "student" || event.targetType === "both") {
    const balance = getBalance(store, {
      classroomId: event.classroomId,
      categoryKey: event.categoryKey,
      targetType: "student",
      studentId: event.studentId,
    });
    if (balance) {
      balance.points = Math.max(
        0,
        Math.min(balance.maxPoints, balance.points + delta),
      );
      balance.updatedAt = nowIso();
    }
  }

  if (event.targetType === "group" || event.targetType === "both") {
    const balance = getBalance(store, {
      classroomId: event.classroomId,
      categoryKey: event.categoryKey,
      targetType: "group",
      groupId: event.groupId,
    });
    if (balance) {
      balance.points = Math.max(
        0,
        Math.min(balance.maxPoints, balance.points + delta),
      );
      balance.updatedAt = nowIso();
    }
  }

  recalculateAggregateScores(store);
}

function createScoreEvent(
  store: OfflineStore,
  input: {
    classroomId: string;
    rule: ScoreRule;
    targetType: ScoreTargetType;
    studentId?: string | null;
    groupId?: string | null;
    createdBy: string;
    createdByRole: "teacher" | "student";
    note?: string;
    approved?: boolean;
    overridePoints?: number;
  },
) {
  const classroom = findClassroom(store, input.classroomId);
  const student = input.studentId ? getStudent(store, input.studentId) : null;
  const actualGroupId = input.groupId ?? student?.activeGroupId ?? null;
  const actualTargetType = resolveActualTargetType(
    input.targetType,
    student?.id ?? null,
    actualGroupId,
  );

  let streakCount = 1;
  let multiplier = 1;

  if (
    input.rule.strategy === "group_size_scaled_streak" &&
    input.rule.direction === "loss"
  ) {
    const streakTargetType =
      actualTargetType === "group" || (actualTargetType === "both" && actualGroupId)
        ? "group"
        : "student";
    const streak = store.scoreStreaks.find(
      (item) =>
        item.classroomId === classroom.id &&
        item.ruleId === input.rule.id &&
        item.targetType === streakTargetType &&
        item.studentId === (streakTargetType === "student" ? student?.id ?? null : null) &&
        item.groupId === (streakTargetType === "group" ? actualGroupId : null),
    );
    const effectiveCount = getEffectiveStreakCount(classroom, input.rule, streak);
    streakCount = Math.min(
      effectiveCount + 1,
      Number(input.rule.maxStreakStep ?? 4),
    );
    multiplier = 2 ** Math.max(0, streakCount - 1);
  }

  const basePoints = resolveBasePoints(
    store,
    input.rule,
    actualGroupId,
    input.overridePoints,
  );

  const event: ScoreEvent = {
    id: nextId("event"),
    classroomId: input.classroomId,
    ruleId: input.rule.id,
    ruleName: input.rule.name,
    direction: input.rule.direction,
    targetType: actualTargetType,
    categoryKey: input.rule.categoryKey,
    points: basePoints * multiplier,
    basePoints,
    multiplier,
    streakCount,
    createdAt: nowIso(),
    createdBy: input.createdBy,
    createdByRole: input.createdByRole,
    studentId: student?.id ?? null,
    groupId: actualGroupId,
    note: input.note ?? "",
    status: input.approved ? "approved" : "pending",
    decisionAt: input.approved ? nowIso() : null,
    decidedBy: input.approved ? store.teacher.displayName : null,
    lessonIndex: classroom.currentLessonIndex,
  };

  store.scoreEvents.unshift(event);
  if (event.status === "approved") {
    applyScoreEvent(store, event);
    updateStreakAfterApprovedEvent(store, input.rule, event);
  }
  return event;
}

function redistributeGroupsBalanced(store: OfflineStore, classroomId: string) {
  const groups = store.groups.filter((item) => item.classroomId === classroomId);
  if (groups.length === 0) {
    return;
  }

  const students = store.students
    .filter((item) => item.classroomId === classroomId)
    .sort((left, right) => right.proficiency - left.proficiency);

  students.forEach((student, index) => {
    student.activeGroupId = groups[index % groups.length].id;
  });
}

function storeDrawResult(
  store: OfflineStore,
  classroomId: string,
  type: DrawType,
  selectedKeys: string[],
  participants: string[],
  result: DrawComputation,
) {
  const createdAt = nowIso();
  for (const [key, weight] of Object.entries(result.after)) {
    const existing = store.drawProfiles.find((item) => item.key === key);
    if (existing) {
      existing.weight = weight;
      existing.lastUpdatedAt = createdAt;
      existing.lastDrawAt = selectedKeys.includes(key)
        ? createdAt
        : existing.lastDrawAt;
    } else {
      store.drawProfiles.push({
        key,
        weight,
        lastUpdatedAt: createdAt,
        lastDrawAt: selectedKeys.includes(key) ? createdAt : null,
      });
    }
  }

  const event: DrawEvent = {
    id: nextId("draw"),
    classroomId,
    type,
    participantKeys: participants,
    selectedKeys,
    weightsBefore: result.before,
    weightsAfter: result.after,
    createdAt,
    createdBy: store.teacher.displayName,
  };
  store.drawEvents.unshift(event);
  return event;
}

export async function verifyTeacherLogin(username: string, password: string) {
  const store = await readOfflineStore();
  if (store.teacher.username !== username || !store.teacher.active) {
    return null;
  }

  const ok = await bcrypt.compare(password, store.teacher.passwordHash);
  return ok
    ? { id: store.teacher.id, displayName: store.teacher.displayName }
    : null;
}

export async function verifyStudentLogin(
  rawRa: string,
  rawDigit: string,
  password: string,
) {
  const raFinal = buildRaFinal(rawRa, rawDigit);
  const store = await readOfflineStore();
  const student = store.students.find((item) => item.raFinal === raFinal);
  if (!student || student.status !== "active") {
    return null;
  }

  const ok = await bcrypt.compare(password, student.passwordHash);
  if (!ok) {
    return null;
  }

  return {
    id: student.id,
    displayName: student.name,
    classroomId: student.classroomId,
  };
}

export async function establishSession(session: AppSession) {
  await createSessionCookie(session);
}

export async function getTeacherSnapshot(
  classroomId?: string | null,
): Promise<TeacherSnapshot> {
  const store = await readOfflineStore();
  const classroom = findClassroom(store, classroomId);
  const slice = filterClassroomSlice(store, classroom.id);

  return {
    classrooms: store.classrooms,
    activeClassroomId: classroom.id,
    classroom,
    teacher: store.teacher,
    groups: slice.groups,
    students: slice.students.sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    scoreCategories: slice.scoreCategories,
    scoreBalances: slice.scoreBalances,
    scoreStreaks: slice.scoreStreaks,
    scoreRules: slice.scoreRules,
    scoreEvents: slice.scoreEvents,
    themes: slice.themes,
    questions: slice.questions,
    attempts: slice.attempts,
    drawEvents: slice.drawEvents,
    drawProfiles: store.drawProfiles,
    demoMode: true,
  };
}

export async function getStudentSnapshot(
  studentId: string,
): Promise<StudentSnapshot> {
  const store = await readOfflineStore();
  const student = getStudent(store, studentId);
  const classroom = findClassroom(store, student.classroomId);
  const groups = store.groups.filter((group) => group.classroomId === classroom.id);
  const group = groups.find((item) => item.id === student.activeGroupId) ?? null;
  const themes = store.themes.filter((theme) => theme.classroomId === classroom.id);
  const questions = store.questions.filter((question) =>
    themes.some((theme) => theme.id === question.themeId),
  );

  return {
    student,
    classroom,
    group,
    groups,
    scoreCategories: store.scoreCategories.filter(
      (category) => category.classroomId === null || category.classroomId === classroom.id,
    ),
    scoreBalances: store.scoreBalances.filter(
      (balance) =>
        balance.classroomId === classroom.id &&
        (balance.studentId === student.id || balance.groupId === group?.id),
    ),
    scoreRules: store.scoreRules.filter(
      (rule) => rule.classroomId === null || rule.classroomId === classroom.id,
    ),
    scoreEvents: store.scoreEvents.filter(
      (event) =>
        event.classroomId === classroom.id &&
        (event.studentId === student.id || event.groupId === group?.id),
    ),
    themes,
    questions,
    attempts: store.attempts.filter((attempt) => attempt.studentId === student.id),
    demoMode: true,
  };
}

export async function importStudentsFromCsv(rawCsv: string, classroomId: string) {
  const store = await readOfflineStore();
  const classroom = findClassroom(store, classroomId);
  const rows = parseSedCsv(rawCsv);

  for (const row of rows) {
    const existing = store.students.find((item) => item.raFinal === row.raFinal);
    if (existing) {
      existing.name = row.name;
      existing.birthDate = row.birthDate;
      existing.classroomId = classroom.id;
      existing.status = "active";
      continue;
    }

    store.students.push({
      id: nextId("student"),
      raFinal: row.raFinal,
      raBaseNormalized: row.raBaseNormalized,
      raDigit: row.raDigit,
      uf: row.uf,
      name: row.name,
      birthDate: row.birthDate,
      classroomId: classroom.id,
      activeGroupId: null,
      status: "active",
      passwordHash: await bcrypt.hash(
        buildInitialPassword({ name: row.name, birthDate: row.birthDate }),
        10,
      ),
      individualScore: classroom.initialStudentScore,
      proficiency: 3,
    });
  }

  await writeOfflineStore(store);
  return rows;
}

export async function createOrRebalanceGroups(
  classroomId: string,
  count: number | null,
) {
  const store = await readOfflineStore();
  const classroom = findClassroom(store, classroomId);

  if (count !== null) {
    store.groups = store.groups.filter((group) => group.classroomId !== classroom.id);
    store.students
      .filter((student) => student.classroomId === classroom.id)
      .forEach((student) => {
        student.activeGroupId = null;
      });

    for (let index = 0; index < count; index += 1) {
      store.groups.push({
        id: nextId("group"),
        classroomId: classroom.id,
        name: `Grupo ${index + 1}`,
        score: classroom.initialGroupScore,
      });
    }
  }

  redistributeGroupsBalanced(store, classroom.id);
  await writeOfflineStore(store);
}

export async function addRule(
  classroomId: string,
  input: {
    name: string;
    description: string;
    direction: ScoreDirection;
    targetType: ScoreTargetType;
    categoryKey: ScoreCategoryKey;
    strategy?: ScoreRuleStrategy;
    points: number;
    groupSizePoints4?: number | null;
    groupSizePoints5?: number | null;
    recoveryWindowLessons?: number | null;
    maxStreakStep?: number | null;
  },
) {
  const store = await readOfflineStore();
  store.scoreRules.unshift(
    normalizeScoreRule({
      id: nextId("rule"),
      classroomId,
      ...input,
      isActive: true,
    }),
  );
  await writeOfflineStore(store);
}

export async function launchTeacherEvent(input: {
  classroomId: string;
  ruleId: string;
  studentId?: string | null;
  groupId?: string | null;
  note?: string;
}) {
  const store = await readOfflineStore();
  const rule = getRule(store, input.ruleId);
  const event = createScoreEvent(store, {
    classroomId: input.classroomId,
    rule,
    targetType: rule.targetType,
    studentId: input.studentId,
    groupId: input.groupId,
    note: input.note,
    createdBy: store.teacher.displayName,
    createdByRole: "teacher",
    approved: true,
  });
  await writeOfflineStore(store);
  return event.id;
}

export async function submitStudentReport(input: {
  ruleId: string;
  reporterStudentId: string;
  targetGroupId: string;
  note?: string;
}) {
  const store = await readOfflineStore();
  const rule = getRule(store, input.ruleId);
  const reporter = getStudent(store, input.reporterStudentId);
  createScoreEvent(store, {
    classroomId: reporter.classroomId,
    rule,
    targetType: "group",
    groupId: input.targetGroupId,
    note: input.note,
    createdBy: reporter.name,
    createdByRole: "student",
    approved: false,
  });
  await writeOfflineStore(store);
}

export async function approveEvent(eventId: string) {
  const store = await readOfflineStore();
  const event = store.scoreEvents.find((item) => item.id === eventId);
  if (!event) {
    throw new Error("Evento nao encontrado.");
  }

  event.status = "approved";
  event.decisionAt = nowIso();
  event.decidedBy = store.teacher.displayName;
  applyScoreEvent(store, event);
  updateStreakAfterApprovedEvent(store, getRule(store, event.ruleId), event);
  await writeOfflineStore(store);
}

export async function rejectEvent(eventId: string) {
  const store = await readOfflineStore();
  const event = store.scoreEvents.find((item) => item.id === eventId);
  if (!event) {
    throw new Error("Evento nao encontrado.");
  }

  event.status = "rejected";
  event.decisionAt = nowIso();
  event.decidedBy = store.teacher.displayName;
  await writeOfflineStore(store);
}

export async function advanceClassroomLesson(classroomId: string) {
  const store = await readOfflineStore();
  const classroom = findClassroom(store, classroomId);
  classroom.currentLessonIndex += 1;

  for (const streak of store.scoreStreaks.filter(
    (item) => item.classroomId === classroom.id,
  )) {
    const rule = store.scoreRules.find((item) => item.id === streak.ruleId);
    if (!rule) {
      continue;
    }
    const effectiveCount = getEffectiveStreakCount(classroom, rule, streak);
    if (effectiveCount !== streak.count) {
      streak.count = effectiveCount;
      streak.lastLessonIndex = classroom.currentLessonIndex;
    }
  }

  await writeOfflineStore(store);
  return classroom.currentLessonIndex;
}

export async function addTheme(classroomId: string, name: string) {
  const store = await readOfflineStore();
  store.themes.unshift({
    id: nextId("theme"),
    classroomId,
    name,
    isActive: true,
  });
  await writeOfflineStore(store);
}

export async function addQuestion(input: {
  classroomId: string;
  themeId: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  points: number;
  awardGroupPoints: boolean;
}) {
  const store = await readOfflineStore();
  const theme = store.themes.find(
    (item) =>
      item.id === input.themeId && item.classroomId === input.classroomId,
  );
  if (!theme) {
    throw new Error("Tema nao encontrado.");
  }

  store.questions.unshift({
    id: nextId("question"),
    themeId: theme.id,
    themeName: theme.name,
    prompt: input.prompt,
    options: input.options.map((label, index) => ({
      id: `opt-${index}`,
      label,
    })),
    correctOptionId: `opt-${input.correctIndex}`,
    explanation: input.explanation,
    points: input.points,
    awardGroupPoints: input.awardGroupPoints,
    isActive: true,
  });
  await writeOfflineStore(store);
}

export async function answerQuestion(input: {
  studentId: string;
  questionId: string;
  optionId: string;
}) {
  const store = await readOfflineStore();
  const student = getStudent(store, input.studentId);
  const question = store.questions.find((item) => item.id === input.questionId);
  if (!question) {
    throw new Error("Questao nao encontrada.");
  }
  const isCorrect = question.correctOptionId === input.optionId;
  store.attempts.unshift({
    id: nextId("attempt"),
    studentId: student.id,
    questionId: question.id,
    themeName: question.themeName,
    selectedOptionId: input.optionId,
    isCorrect,
    createdAt: nowIso(),
  });

  if (isCorrect) {
    const rule = store.scoreRules.find((item) => item.id === "rule-question");
    if (rule) {
      createScoreEvent(store, {
        classroomId: student.classroomId,
        rule: {
          ...rule,
          points: question.points || rule.points,
        },
        targetType: "student",
        studentId: student.id,
        note: `Pontuacao por acerto em ${question.themeName}`,
        createdBy: store.teacher.displayName,
        createdByRole: "teacher",
        approved: true,
        overridePoints: question.points || rule.points,
      });

      if (question.awardGroupPoints && student.activeGroupId) {
        createScoreEvent(store, {
          classroomId: student.classroomId,
          rule: {
            ...rule,
            points: question.points || rule.points,
          },
          targetType: "group",
          groupId: student.activeGroupId,
          note: `Pontuacao coletiva por acerto em ${question.themeName}`,
          createdBy: store.teacher.displayName,
          createdByRole: "teacher",
          approved: true,
          overridePoints: question.points || rule.points,
        });
      }
    }
  }

  await writeOfflineStore(store);
  return isCorrect;
}

export async function drawGroups(classroomId: string) {
  const snapshot = await getTeacherSnapshot(classroomId);
  const store = await readOfflineStore();
  const participants = snapshot.groups.map((group) => `group:${group.id}`);
  const result = drawOne({
    participantKeys: participants,
    currentProfiles: new Map(
      store.drawProfiles.map((profile) => [profile.key, profile]),
    ),
    now: new Date(),
  });
  storeDrawResult(
    store,
    classroomId,
    "group",
    result.selectedKeys,
    participants,
    result,
  );
  await writeOfflineStore(store);
  return result.selectedKeys;
}

export async function drawStudentInGroup(classroomId: string, groupId: string) {
  const snapshot = await getTeacherSnapshot(classroomId);
  const store = await readOfflineStore();
  const participants = snapshot.students
    .filter((student) => student.activeGroupId === groupId)
    .map((student) => `student:${student.id}`);
  const result = drawOne({
    participantKeys: participants,
    currentProfiles: new Map(
      store.drawProfiles.map((profile) => [profile.key, profile]),
    ),
    now: new Date(),
  });
  storeDrawResult(
    store,
    classroomId,
    "student_in_group",
    result.selectedKeys,
    participants,
    result,
  );
  await writeOfflineStore(store);
  return result.selectedKeys;
}

export async function drawOneStudentPerGroup(classroomId: string) {
  const snapshot = await getTeacherSnapshot(classroomId);
  const store = await readOfflineStore();
  const buckets = snapshot.groups
    .map((group) =>
      snapshot.students
        .filter((student) => student.activeGroupId === group.id)
        .map((student) => `student:${student.id}`),
    )
    .filter((bucket) => bucket.length > 0);
  const result = drawOnePerBucket({
    buckets,
    currentProfiles: new Map(
      store.drawProfiles.map((profile) => [profile.key, profile]),
    ),
    now: new Date(),
  });
  storeDrawResult(
    store,
    classroomId,
    "one_student_per_group",
    result.selectedKeys,
    buckets.flat(),
    result,
  );
  await writeOfflineStore(store);
  return result.selectedKeys;
}

export function resolveEntityLabel(snapshot: TeacherSnapshot, key: string) {
  if (key.startsWith("group:")) {
    return snapshot.groups.find((group) => group.id === key.slice(6))?.name ?? key;
  }
  if (key.startsWith("student:")) {
    return (
      snapshot.students.find((student) => student.id === key.slice(8))?.name ??
      key
    );
  }
  return key;
}
