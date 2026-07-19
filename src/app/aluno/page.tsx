import { AppFrame, MetricCard, SectionCard } from "@/components/shell";
import { requireStudentSession } from "@/lib/guards";
import { getStudentSnapshot } from "@/lib/repository";
import { formatDate } from "@/lib/school-utils";

export default async function StudentDashboard() {
  const session = await requireStudentSession();
  const snapshot = await getStudentSnapshot(session.subjectId);
  const orderedCategories = [...snapshot.scoreCategories].sort(
    (left, right) => left.sortOrder - right.sortOrder,
  );

  return (
    <AppFrame
      demoMode={snapshot.demoMode}
      role="Aluno"
      subtitle="Acompanhe sua pontuacao, o grupo, o historico e continue os estudos em casa."
      title={snapshot.student.name}
    >
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard
          label="Pontuacao individual"
          value={`${snapshot.student.individualScore}`}
        />
        <MetricCard
          label="Pontuacao do grupo"
          value={`${snapshot.group?.score ?? 0}`}
        />
        <MetricCard label="Tentativas" value={`${snapshot.attempts.length}`} />
        <MetricCard
          label="Aula atual"
          value={`${snapshot.classroom.currentLessonIndex}`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="grid gap-6">
          <SectionCard
            subtitle="Seu login usa o RA final montado a partir do RA sem zeros a esquerda mais o digito."
            title="Seu cadastro"
          >
            <div className="grid gap-3 text-sm">
              <div className="rounded-2xl bg-white/70 px-4 py-3">
                <strong>RA final:</strong> {snapshot.student.raFinal}
              </div>
              <div className="rounded-2xl bg-white/70 px-4 py-3">
                <strong>Turma:</strong> {snapshot.classroom.name}
              </div>
              <div className="rounded-2xl bg-white/70 px-4 py-3">
                <strong>Grupo atual:</strong> {snapshot.group?.name ?? "Sem grupo"}
              </div>
            </div>
          </SectionCard>

          <SectionCard
            subtitle="Sua nota agora fica separada por categoria para ficar claro onde voce ganhou ou perdeu pontos."
            title="Categorias"
          >
            <div className="grid gap-3">
              {orderedCategories.map((category) => {
                const individual =
                  snapshot.scoreBalances.find(
                    (balance) =>
                      balance.studentId === snapshot.student.id &&
                      balance.categoryKey === category.key,
                  )?.points ?? 0;
                const group =
                  snapshot.scoreBalances.find(
                    (balance) =>
                      balance.groupId === snapshot.group?.id &&
                      balance.categoryKey === category.key,
                  )?.points ?? 0;

                return (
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
                      Individual: {individual} · Grupo: {group}
                    </p>
                  </article>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard
            subtitle="Registre ocorrencias para o professor revisar antes de aplicar qualquer perda de pontos."
            title="Registrar ocorrencia"
          >
            <form action="/aluno/report-event" className="grid gap-3" method="post">
              <label className="grid gap-2 text-sm font-semibold">
                Regra
                <select className="field" name="ruleId">
                  {snapshot.scoreRules
                    .filter((rule) => rule.direction === "loss")
                    .map((rule) => (
                      <option key={rule.id} value={rule.id}>
                        {rule.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="grid gap-2 text-sm font-semibold">
                Grupo alvo
                <select className="field" name="groupId">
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
                Enviar para revisao
              </button>
            </form>
          </SectionCard>

          <SectionCard
            subtitle="Seu historico e o do grupo aparecem juntos para voce acompanhar o impacto das regras."
            title="Historico"
          >
            <div className="space-y-3">
              {snapshot.scoreEvents.slice(0, 10).map((event) => (
                <article className="rounded-2xl border border-[var(--line)]/25 bg-white/65 p-4" key={event.id}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-semibold">{event.ruleName}</h3>
                      <p className="text-sm text-[var(--ink-soft)]">
                        {event.createdBy} · {event.note || "Sem observacao"}
                      </p>
                      <p className="mt-1 text-xs text-[var(--ink-soft)]">
                        {formatDate(event.createdAt)}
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

        <div className="grid gap-6">
          <SectionCard
            subtitle="Responda questoes de multipla escolha e registre tentativas com correcao imediata."
            title="Estudos em casa"
          >
            <div className="space-y-5">
              {snapshot.questions.map((question) => (
                <form
                  action="/aluno/question-attempts"
                  className="rounded-[24px] border border-[var(--line)]/25 bg-white/72 p-5"
                  key={question.id}
                  method="post"
                >
                  <input name="questionId" type="hidden" value={question.id} />
                  <div className="mb-3">
                    <p className="text-xs uppercase tracking-[0.24em] text-[var(--ink-soft)]">
                      {question.themeName}
                    </p>
                    <h3 className="mt-2 font-serif text-2xl font-bold text-[var(--bronze-deep)]">
                      {question.prompt}
                    </h3>
                  </div>
                  <div className="grid gap-2">
                    {question.options.map((option) => (
                      <label
                        className="rounded-2xl border border-[var(--line)]/24 bg-white/80 px-4 py-3 text-sm"
                        key={option.id}
                      >
                        <input
                          className="mr-3"
                          name="optionId"
                          required
                          type="radio"
                          value={option.id}
                        />
                        {option.label}
                      </label>
                    ))}
                  </div>
                  {question.explanation ? (
                    <p className="mt-3 text-sm text-[var(--ink-soft)]">
                      Explicacao salva: {question.explanation}
                    </p>
                  ) : null}
                  <button className="button-primary mt-4" type="submit">
                    Responder
                  </button>
                </form>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            subtitle="Tentativas mais recentes com acerto e erro por tema."
            title="Tentativas"
          >
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Tema</th>
                    <th>Questao</th>
                    <th>Resultado</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.attempts.map((attempt) => (
                    <tr key={attempt.id}>
                      <td>{formatDate(attempt.createdAt)}</td>
                      <td>{attempt.themeName}</td>
                      <td>{attempt.questionId}</td>
                      <td>{attempt.isCorrect ? "Acerto" : "Erro"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      </div>
    </AppFrame>
  );
}
