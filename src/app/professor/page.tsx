import Link from "next/link";

import { AppFrame, MetricCard, SectionCard } from "@/components/shell";
import { requireTeacherSession } from "@/lib/guards";
import { getTeacherSnapshot, resolveEntityLabel } from "@/lib/repository";
import { formatDate } from "@/lib/school-utils";

export default async function TeacherDashboard(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireTeacherSession();
  const searchParams = await props.searchParams;
  const classroomId =
    typeof searchParams.classroom === "string" ? searchParams.classroom : null;
  const snapshot = await getTeacherSnapshot(classroomId);
  const pendingEvents = snapshot.scoreEvents.filter(
    (event) => event.status === "pending",
  );
  const orderedCategories = [...snapshot.scoreCategories].sort(
    (left, right) => left.sortOrder - right.sortOrder,
  );

  return (
    <AppFrame
      demoMode={snapshot.demoMode}
      role="Professor"
      subtitle="Modo offline persistente com suas tres turmas iniciais carregadas localmente."
      title={snapshot.classroom.name}
    >
      <SectionCard
        subtitle="Troque de turma sem sair do perfil do professor."
        title="Turmas do professor"
      >
        <div className="grid gap-3 md:grid-cols-3">
          {snapshot.classrooms.map((classroom) => {
            const active = classroom.id === snapshot.activeClassroomId;
            return (
              <Link
                className={`rounded-2xl border px-4 py-4 ${
                  active
                    ? "border-[var(--bronze)] bg-white/90 shadow-lg"
                    : "border-[var(--line)]/25 bg-white/60"
                }`}
                href={`/professor?classroom=${classroom.id}`}
                key={classroom.id}
              >
                <p className="text-xs uppercase tracking-[0.2em] text-[var(--ink-soft)]">
                  Turma
                </p>
                <h3 className="mt-2 font-serif text-2xl font-bold text-[var(--bronze-deep)]">
                  {classroom.name}
                </h3>
                <p className="mt-2 text-sm text-[var(--ink-soft)]">
                  Aula atual: {classroom.currentLessonIndex}
                </p>
              </Link>
            );
          })}
        </div>
      </SectionCard>

      <div className="grid gap-4 md:grid-cols-5">
        <MetricCard label="Alunos ativos" value={`${snapshot.students.length}`} />
        <MetricCard label="Grupos" value={`${snapshot.groups.length}`} />
        <MetricCard label="Pendencias" value={`${pendingEvents.length}`} />
        <MetricCard label="Questoes" value={`${snapshot.questions.length}`} />
        <MetricCard
          label="Aulas lancadas"
          value={`${snapshot.classroom.currentLessonIndex}`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="grid gap-6">
          <SectionCard
            subtitle="A base agora usa cinco categorias de ate 200 pontos cada. Avance a aula para reduzir a reincidencia das regras progressivas."
            title="Modelo de pontuacao"
          >
            <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="grid gap-3 md:grid-cols-2">
                {orderedCategories.map((category) => (
                  <article
                    className="rounded-2xl border border-[var(--line)]/25 bg-white/70 p-4"
                    key={category.id}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="font-semibold text-[var(--bronze-deep)]">
                        {category.name}
                      </h3>
                      <span className="pill">{category.maxPoints} pts</span>
                    </div>
                    <p className="mt-2 text-sm text-[var(--ink-soft)]">
                      {category.description}
                    </p>
                    <p className="mt-3 text-xs uppercase tracking-[0.2em] text-[var(--ink-soft)]">
                      Inicio: {category.startingPoints} pts
                    </p>
                  </article>
                ))}
              </div>
              <div className="rounded-2xl border border-[var(--line)]/25 bg-white/70 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-[var(--ink-soft)]">
                  Aula atual
                </p>
                <p className="mt-2 font-serif text-4xl font-black text-[var(--bronze-deep)]">
                  {snapshot.classroom.currentLessonIndex}
                </p>
                <p className="mt-3 text-sm text-[var(--ink-soft)]">
                  Comportamento e caderno usam janela de recuperacao em aulas
                  para reduzir o peso da reincidencia.
                </p>
                <form action="/professor/lessons/advance" className="mt-4" method="post">
                  <input
                    name="classroomId"
                    type="hidden"
                    value={snapshot.activeClassroomId}
                  />
                  <button className="button-primary w-full" type="submit">
                    Avancar uma aula
                  </button>
                </form>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            subtitle="Cole o CSV da SED e envie diretamente para a turma selecionada."
            title="Importacao SED"
          >
            <form
              action="/professor/import-students"
              className="grid gap-4"
              method="post"
            >
              <input
                name="classroomId"
                type="hidden"
                value={snapshot.activeClassroomId}
              />
              <textarea
                className="field min-h-48"
                name="csv"
                placeholder="Cole aqui o conteudo do CSV..."
                required
              />
              <button className="button-primary w-fit" type="submit">
                Importar alunos para {snapshot.classroom.name}
              </button>
            </form>
          </SectionCard>

          <SectionCard
            subtitle="Crie ou rebalanceie grupos apenas dentro da turma atual."
            title="Grupos"
          >
            <div className="mb-4 flex flex-wrap gap-3">
              <form
                action="/professor/groups"
                className="flex items-end gap-3"
                method="post"
              >
                <input name="action" type="hidden" value="create" />
                <input
                  name="classroomId"
                  type="hidden"
                  value={snapshot.activeClassroomId}
                />
                <label className="grid gap-2 text-sm font-semibold">
                  Quantidade
                  <select className="field" defaultValue="3" name="count">
                    {[2, 3, 4, 5, 6, 7, 8].map((value) => (
                      <option key={value} value={value}>
                        {value} grupos
                      </option>
                    ))}
                  </select>
                </label>
                <button className="button-primary" type="submit">
                  Criar grupos
                </button>
              </form>
              <form action="/professor/groups" method="post">
                <input name="action" type="hidden" value="rebalance" />
                <input
                  name="classroomId"
                  type="hidden"
                  value={snapshot.activeClassroomId}
                />
                <button className="button-secondary" type="submit">
                  Rebalancear
                </button>
              </form>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {snapshot.groups.length === 0 ? (
                <p className="text-sm text-[var(--ink-soft)]">
                  Ainda nao ha grupos nesta turma.
                </p>
              ) : null}
              {snapshot.groups.map((group) => (
                <article
                  className="rounded-2xl border border-[var(--line)]/35 bg-white/55 p-4"
                  key={group.id}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-xl font-bold text-[var(--bronze-deep)]">
                      {group.name}
                    </h3>
                    <span className="pill">{group.score} pts</span>
                  </div>
                  <ul className="mt-3 space-y-2 text-sm">
                    {snapshot.students
                      .filter((student) => student.activeGroupId === group.id)
                      .map((student) => (
                        <li
                          className="rounded-xl border border-[var(--line)]/20 bg-white/70 px-3 py-2"
                          key={student.id}
                        >
                          <div className="font-semibold">{student.name}</div>
                          <div className="text-xs text-[var(--ink-soft)]">
                            RA {student.raFinal} · Proficiencia {student.proficiency}
                          </div>
                        </li>
                      ))}
                  </ul>
                </article>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            subtitle="Regras ficam ligadas a categoria, estrategia de calculo e janela de recuperacao."
            title="Pontuacao"
          >
            <div className="grid gap-6 lg:grid-cols-2">
              <form action="/professor/score-rules" className="grid gap-3" method="post">
                <input
                  name="classroomId"
                  type="hidden"
                  value={snapshot.activeClassroomId}
                />
                <label className="grid gap-2 text-sm font-semibold">
                  Nome da regra
                  <input className="field" name="name" required />
                </label>
                <label className="grid gap-2 text-sm font-semibold">
                  Descricao
                  <textarea className="field min-h-24" name="description" required />
                </label>
                <div className="grid gap-3 md:grid-cols-3">
                  <label className="grid gap-2 text-sm font-semibold">
                    Categoria
                    <select className="field" defaultValue="challenge_individual" name="categoryKey">
                      {orderedCategories.map((category) => (
                        <option key={category.id} value={category.key}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-2 text-sm font-semibold">
                    Direcao
                    <select className="field" name="direction">
                      <option value="gain">Ganho</option>
                      <option value="loss">Perda</option>
                    </select>
                  </label>
                  <label className="grid gap-2 text-sm font-semibold">
                    Alvo
                    <select className="field" name="targetType">
                      <option value="student">Aluno</option>
                      <option value="group">Grupo</option>
                      <option value="both">Ambos</option>
                    </select>
                  </label>
                </div>
                <div className="grid gap-3 md:grid-cols-4">
                  <label className="grid gap-2 text-sm font-semibold">
                    Estrategia
                    <select className="field" defaultValue="fixed" name="strategy">
                      <option value="fixed">Fixa</option>
                      <option value="group_size_scaled">Escala por grupo</option>
                      <option value="group_size_scaled_streak">Escala + reincidencia</option>
                    </select>
                  </label>
                  <label className="grid gap-2 text-sm font-semibold">
                    Pontos base
                    <input className="field" defaultValue="10" name="points" required type="number" />
                  </label>
                  <label className="grid gap-2 text-sm font-semibold">
                    Base grupo 4
                    <input className="field" defaultValue="4" name="groupSizePoints4" type="number" />
                  </label>
                  <label className="grid gap-2 text-sm font-semibold">
                    Base grupo 5
                    <input className="field" defaultValue="4" name="groupSizePoints5" type="number" />
                  </label>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="grid gap-2 text-sm font-semibold">
                    Janela em aulas
                    <input className="field" defaultValue="3" name="recoveryWindowLessons" type="number" />
                  </label>
                  <label className="grid gap-2 text-sm font-semibold">
                    Passos maximos
                    <input className="field" defaultValue="4" name="maxStreakStep" type="number" />
                  </label>
                </div>
                <button className="button-primary w-fit" type="submit">
                  Salvar regra
                </button>
              </form>

              <form action="/professor/score-events" className="grid gap-3" method="post">
                <input
                  name="classroomId"
                  type="hidden"
                  value={snapshot.activeClassroomId}
                />
                <label className="grid gap-2 text-sm font-semibold">
                  Regra
                  <select className="field" name="ruleId">
                    {snapshot.scoreRules.map((rule) => (
                      <option key={rule.id} value={rule.id}>
                        {rule.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-semibold">
                  Aluno
                  <select className="field" defaultValue="" name="studentId">
                    <option value="">Nenhum</option>
                    {snapshot.students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-semibold">
                  Grupo
                  <select className="field" defaultValue="" name="groupId">
                    <option value="">Nenhum</option>
                    {snapshot.groups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-semibold">
                  Observacao
                  <textarea className="field min-h-24" name="note" />
                </label>
                <button className="button-primary w-fit" type="submit">
                  Lancar evento
                </button>
              </form>
            </div>
          </SectionCard>

          <SectionCard
            subtitle="Cada turma pode ter seus proprios temas e questoes."
            title="Banco de questoes"
          >
            <div className="grid gap-6 lg:grid-cols-2">
              <form action="/professor/questions" className="grid gap-3" method="post">
                <input name="kind" type="hidden" value="theme" />
                <input
                  name="classroomId"
                  type="hidden"
                  value={snapshot.activeClassroomId}
                />
                <label className="grid gap-2 text-sm font-semibold">
                  Novo tema
                  <input className="field" name="themeName" required />
                </label>
                <button className="button-primary w-fit" type="submit">
                  Criar tema
                </button>
              </form>

              <form action="/professor/questions" className="grid gap-3" method="post">
                <input name="kind" type="hidden" value="question" />
                <input
                  name="classroomId"
                  type="hidden"
                  value={snapshot.activeClassroomId}
                />
                <label className="grid gap-2 text-sm font-semibold">
                  Tema
                  <select className="field" name="themeId">
                    {snapshot.themes.map((theme) => (
                      <option key={theme.id} value={theme.id}>
                        {theme.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-semibold">
                  Pergunta
                  <textarea className="field min-h-20" name="prompt" required />
                </label>
                {[1, 2, 3, 4].map((index) => (
                  <label className="grid gap-2 text-sm font-semibold" key={index}>
                    Alternativa {index}
                    <input className="field" name={`option${index}`} required />
                  </label>
                ))}
                <div className="grid gap-3 md:grid-cols-3">
                  <label className="grid gap-2 text-sm font-semibold">
                    Correta
                    <select className="field" defaultValue="0" name="correctIndex">
                      {[0, 1, 2, 3].map((index) => (
                        <option key={index} value={index}>
                          Alternativa {index + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-2 text-sm font-semibold">
                    Pontos
                    <input className="field" defaultValue="10" name="points" type="number" />
                  </label>
                  <label className="grid gap-2 text-sm font-semibold">
                    Grupo tambem pontua
                    <select className="field" defaultValue="false" name="awardGroupPoints">
                      <option value="false">Nao</option>
                      <option value="true">Sim</option>
                    </select>
                  </label>
                </div>
                <label className="grid gap-2 text-sm font-semibold">
                  Explicacao
                  <textarea className="field min-h-20" name="explanation" />
                </label>
                <button className="button-primary w-fit" type="submit">
                  Salvar questao
                </button>
              </form>
            </div>
          </SectionCard>
        </div>

        <div className="grid gap-6">
          <SectionCard
            subtitle="Eventos enviados pelos alunos da turma atual."
            title="Pendencias"
          >
            <div className="space-y-3">
              {pendingEvents.length === 0 ? (
                <p className="text-sm text-[var(--ink-soft)]">
                  Nenhuma pendencia no momento.
                </p>
              ) : null}
              {pendingEvents.map((event) => (
                <article
                  className="rounded-2xl border border-[var(--line)]/30 bg-white/70 p-4"
                  key={event.id}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-semibold">{event.ruleName}</h3>
                      <p className="text-sm text-[var(--ink-soft)]">
                        {event.createdBy} · {event.note || "Sem observacao"}
                      </p>
                      <p className="mt-1 text-xs text-[var(--ink-soft)]">
                        Base {event.basePoints} x {event.multiplier} = {event.points}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <form
                        action={`/professor/score-events/${event.id}/approve?classroom=${snapshot.activeClassroomId}`}
                        method="post"
                      >
                        <button className="button-inline" type="submit">
                          Aprovar
                        </button>
                      </form>
                      <form
                        action={`/professor/score-events/${event.id}/reject?classroom=${snapshot.activeClassroomId}`}
                        method="post"
                      >
                        <button className="button-danger" type="submit">
                          Rejeitar
                        </button>
                      </form>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            subtitle="Sorteios sempre usam apenas participantes da turma atual."
            title="Sorteio probabilistico"
          >
            <div className="grid gap-3">
              <form action="/professor/draw/group" method="post">
                <input
                  name="classroomId"
                  type="hidden"
                  value={snapshot.activeClassroomId}
                />
                <button className="button-primary w-full" type="submit">
                  Sortear grupo
                </button>
              </form>
              <form
                action="/professor/draw/student-in-group"
                className="grid gap-3"
                method="post"
              >
                <input
                  name="classroomId"
                  type="hidden"
                  value={snapshot.activeClassroomId}
                />
                <select className="field" name="groupId">
                  {snapshot.groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
                <button className="button-secondary w-full" type="submit">
                  Sortear aluno do grupo
                </button>
              </form>
              <form action="/professor/draw/one-per-group" method="post">
                <input
                  name="classroomId"
                  type="hidden"
                  value={snapshot.activeClassroomId}
                />
                <button className="button-secondary w-full" type="submit">
                  Um aluno por grupo
                </button>
              </form>
            </div>

            <div className="mt-4 space-y-2 text-sm">
              {snapshot.drawEvents.slice(0, 5).map((event) => (
                <div className="rounded-xl bg-white/70 px-3 py-2" key={event.id}>
                  <div className="font-semibold">{event.type}</div>
                  <div className="text-[var(--ink-soft)]">
                    {event.selectedKeys
                      .map((key) => resolveEntityLabel(snapshot, key))
                      .join(", ")}
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            subtitle="Ultimos eventos lancados para a turma atual."
            title="Historico recente"
          >
            <div className="space-y-3">
              {snapshot.scoreEvents.slice(0, 10).map((event) => (
                <article
                  className="rounded-2xl border border-[var(--line)]/25 bg-white/65 p-4"
                  key={event.id}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-semibold">{event.ruleName}</h3>
                      <p className="text-sm text-[var(--ink-soft)]">
                        {event.createdBy} · {event.note || "Sem observacao"}
                      </p>
                      <p className="mt-1 text-xs text-[var(--ink-soft)]">
                        {formatDate(event.createdAt)}
                      </p>
                      <p className="mt-1 text-xs uppercase tracking-[0.2em] text-[var(--ink-soft)]">
                        {
                          orderedCategories.find(
                            (category) => category.key === event.categoryKey,
                          )?.name
                        }
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="pill">
                        {event.direction === "gain" ? "+" : "-"}
                        {event.points}
                      </div>
                      <p className="mt-2 text-xs text-[var(--ink-soft)]">
                        {event.basePoints} x {event.multiplier}
                      </p>
                      <p className="mt-2 text-xs uppercase tracking-[0.2em] text-[var(--ink-soft)]">
                        {event.status}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </SectionCard>
        </div>
      </div>

      <SectionCard
        subtitle="Alunos da turma atual com grupo, pontuacao e recortes das categorias principais."
        title="Turma"
      >
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Aluno</th>
                <th>RA final</th>
                <th>Grupo</th>
                <th>Total</th>
                <th>Comport.</th>
                <th>Caderno</th>
                <th>Provas</th>
                <th>Proficiencia</th>
                <th>Tentativas</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.students.map((student) => {
                const behavior =
                  snapshot.scoreBalances.find(
                    (balance) =>
                      balance.studentId === student.id &&
                      balance.categoryKey === "behavior",
                  )?.points ?? 0;
                const notebook =
                  snapshot.scoreBalances.find(
                    (balance) =>
                      balance.studentId === student.id &&
                      balance.categoryKey === "notebook",
                  )?.points ?? 0;
                const tests =
                  snapshot.scoreBalances.find(
                    (balance) =>
                      balance.studentId === student.id &&
                      balance.categoryKey === "tests",
                  )?.points ?? 0;

                return (
                  <tr key={student.id}>
                    <td>{student.name}</td>
                    <td>{student.raFinal}</td>
                    <td>
                      {snapshot.groups.find((group) => group.id === student.activeGroupId)?.name ??
                        "Sem grupo"}
                    </td>
                    <td>{student.individualScore}</td>
                    <td>{behavior}</td>
                    <td>{notebook}</td>
                    <td>{tests}</td>
                    <td>{student.proficiency}</td>
                    <td>
                      {
                        snapshot.attempts.filter(
                          (attempt) => attempt.studentId === student.id,
                        ).length
                      }
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </AppFrame>
  );
}
