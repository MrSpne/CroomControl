export type UserRole = "teacher" | "student";
export type ScoreTargetType = "student" | "group" | "both";
export type ScoreDirection = "gain" | "loss";
export type ScoreEventStatus = "pending" | "approved" | "rejected";
export type DrawType = "group" | "student_in_group" | "one_student_per_group";
export type ScoreCategoryKey =
  | "behavior"
  | "notebook"
  | "tests"
  | "challenge_individual"
  | "challenge_group";
export type ScoreRuleStrategy =
  | "fixed"
  | "group_size_scaled"
  | "group_size_scaled_streak";

export type TeacherAccount = {
  id: string;
  username: string;
  passwordHash: string;
  displayName: string;
  active: boolean;
};

export type Classroom = {
  id: string;
  name: string;
  initialGroupScore: number;
  initialStudentScore: number;
  currentLessonIndex: number;
};

export type Group = {
  id: string;
  classroomId: string;
  name: string;
  score: number;
};

export type Student = {
  id: string;
  raFinal: string;
  raBaseNormalized: string;
  raDigit: string;
  uf: string;
  name: string;
  birthDate: string;
  classroomId: string;
  activeGroupId: string | null;
  status: "active" | "inactive";
  passwordHash: string;
  individualScore: number;
  proficiency: number;
};

export type ScoreCategory = {
  id: string;
  classroomId: string | null;
  key: ScoreCategoryKey;
  name: string;
  description: string;
  targetType: ScoreTargetType;
  maxPoints: number;
  startingPoints: number;
  sortOrder: number;
  isActive: boolean;
};

export type ScoreBalance = {
  id: string;
  classroomId: string;
  categoryKey: ScoreCategoryKey;
  targetType: "student" | "group";
  studentId: string | null;
  groupId: string | null;
  points: number;
  maxPoints: number;
  updatedAt: string;
};

export type ScoreStreak = {
  id: string;
  classroomId: string;
  ruleId: string;
  targetType: "student" | "group";
  studentId: string | null;
  groupId: string | null;
  count: number;
  lastEventAt: string;
  lastLessonIndex: number;
};

export type ScoreRule = {
  id: string;
  classroomId: string | null;
  name: string;
  description: string;
  direction: ScoreDirection;
  targetType: ScoreTargetType;
  categoryKey: ScoreCategoryKey;
  strategy: ScoreRuleStrategy;
  points: number;
  groupSizePoints4: number | null;
  groupSizePoints5: number | null;
  recoveryWindowLessons: number | null;
  maxStreakStep: number | null;
  isActive: boolean;
};

export type ScoreEvent = {
  id: string;
  classroomId: string;
  ruleId: string;
  ruleName: string;
  direction: ScoreDirection;
  targetType: ScoreTargetType;
  categoryKey: ScoreCategoryKey;
  points: number;
  basePoints: number;
  multiplier: number;
  streakCount: number;
  createdAt: string;
  createdBy: string;
  createdByRole: UserRole;
  studentId: string | null;
  groupId: string | null;
  note: string;
  status: ScoreEventStatus;
  decisionAt: string | null;
  decidedBy: string | null;
  lessonIndex: number;
};

export type QuestionTheme = {
  id: string;
  classroomId: string;
  name: string;
  isActive: boolean;
};

export type QuestionOption = {
  id: string;
  label: string;
};

export type Question = {
  id: string;
  themeId: string;
  themeName: string;
  prompt: string;
  options: QuestionOption[];
  correctOptionId: string;
  explanation: string;
  points: number;
  awardGroupPoints: boolean;
  isActive: boolean;
};

export type QuestionAttempt = {
  id: string;
  studentId: string;
  questionId: string;
  themeName: string;
  selectedOptionId: string;
  isCorrect: boolean;
  createdAt: string;
};

export type DrawWeightProfile = {
  key: string;
  weight: number;
  lastUpdatedAt: string;
  lastDrawAt: string | null;
};

export type DrawEvent = {
  id: string;
  classroomId: string;
  type: DrawType;
  participantKeys: string[];
  selectedKeys: string[];
  weightsBefore: Record<string, number>;
  weightsAfter: Record<string, number>;
  createdAt: string;
  createdBy: string;
};

export type StudentImportRow = {
  name: string;
  raFinal: string;
  raBaseNormalized: string;
  raDigit: string;
  birthDate: string;
  uf: string;
};

export type TeacherSnapshot = {
  classrooms: Classroom[];
  activeClassroomId: string;
  classroom: Classroom;
  teacher: TeacherAccount;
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
  demoMode: boolean;
};

export type StudentSnapshot = {
  student: Student;
  classroom: Classroom;
  group: Group | null;
  groups: Group[];
  scoreCategories: ScoreCategory[];
  scoreBalances: ScoreBalance[];
  scoreRules: ScoreRule[];
  scoreEvents: ScoreEvent[];
  themes: QuestionTheme[];
  questions: Question[];
  attempts: QuestionAttempt[];
  demoMode: boolean;
};
