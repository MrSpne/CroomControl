import Link from "next/link";

const errorMap: Record<string, string> = {
  "teacher-invalid": "Login do professor inválido.",
  "student-invalid": "Dados do aluno inválidos.",
  "session-professor": "Faça login como professor para continuar.",
  "session-aluno": "Faça login como aluno para continuar.",
};

export default async function LoginPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const searchParams = await props.searchParams;
  const error = typeof searchParams.error === "string" ? searchParams.error : "";
  const message = errorMap[error];

  return (
    <div className="app-shell">
      <div className="mx-auto grid min-h-[calc(100vh-48px)] max-w-6xl gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="panel-dark flex flex-col justify-between rounded-[32px] p-8">
          <div>
            <p className="text-xs uppercase tracking-[0.28em] text-amber-200/70">
              Classroom Ledger
            </p>
            <h1 className="mt-4 max-w-2xl font-serif text-6xl font-black leading-[0.94]">
              Pontuação, grupos e estudos em um só lugar.
            </h1>
            <p className="mt-5 max-w-xl text-base text-amber-100/74">
              Login escolar com professor fixo, aluno por RA final e rotina de
              turma preparada para usar banco Supabase.
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {[
              "Importação SED",
              "Pontuação auditável",
              "Questões e sorteios",
            ].map((item) => (
              <div
                className="rounded-2xl border border-amber-200/15 bg-amber-50/8 px-4 py-4 text-sm"
                key={item}
              >
                {item}
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-6">
          {message ? (
            <div className="panel rounded-2xl border border-[var(--wine)]/20 px-4 py-3 text-sm text-[var(--wine)]">
              {message}
            </div>
          ) : null}

          <div className="panel rounded-[28px] p-6">
            <div className="mb-4">
              <p className="text-xs uppercase tracking-[0.28em] text-[var(--ink-soft)]">
                Professor
              </p>
              <h2 className="mt-2 font-serif text-3xl font-black text-[var(--bronze-deep)]">
                Acesso administrativo
              </h2>
            </div>
            <form action="/login/professor" className="grid gap-4" method="post">
              <label className="grid gap-2 text-sm font-semibold">
                Usuário
                <input
                  className="field"
                  defaultValue="7763"
                  name="username"
                  required
                />
              </label>
              <label className="grid gap-2 text-sm font-semibold">
                Senha
                <input className="field" name="password" required type="password" />
              </label>
              <button className="button-primary" type="submit">
                Entrar como professor
              </button>
            </form>
          </div>

          <div className="panel rounded-[28px] p-6">
            <div className="mb-4">
              <p className="text-xs uppercase tracking-[0.28em] text-[var(--ink-soft)]">
                Aluno
              </p>
              <h2 className="mt-2 font-serif text-3xl font-black text-[var(--bronze-deep)]">
                RA final com dígito
              </h2>
            </div>
            <form action="/login/aluno" className="grid gap-4" method="post">
              <div className="grid gap-4 md:grid-cols-[1.5fr_0.6fr_0.5fr]">
                <label className="grid gap-2 text-sm font-semibold">
                  RA
                  <input
                    className="field"
                    name="ra"
                    placeholder="Ex.: 186735683"
                    required
                  />
                </label>
                <label className="grid gap-2 text-sm font-semibold">
                  Dígito RA
                  <input className="field" name="digit" placeholder="0" required />
                </label>
                <label className="grid gap-2 text-sm font-semibold">
                  UF
                  <select className="field" defaultValue="SP" name="uf">
                    <option value="SP">SP</option>
                  </select>
                </label>
              </div>
              <label className="grid gap-2 text-sm font-semibold">
                Senha
                <input
                  className="field"
                  name="password"
                  placeholder="Digite sua senha"
                  required
                  type="password"
                />
              </label>
              <button className="button-primary" type="submit">
                Entrar como aluno
              </button>
            </form>
            <p className="mt-4 text-sm text-[var(--ink-soft)]">
              O sistema remove zeros à esquerda do RA e exige o dígito antes de
              montar o login final.
            </p>
          </div>

          <div className="text-sm text-[var(--ink-soft)]">
            Site preparado para deploy na{" "}
            <Link className="underline" href="https://vercel.com" target="_blank">
              Vercel
            </Link>{" "}
            e banco no{" "}
            <Link className="underline" href="https://supabase.com" target="_blank">
              Supabase
            </Link>
            .
          </div>
        </section>
      </div>
    </div>
  );
}
