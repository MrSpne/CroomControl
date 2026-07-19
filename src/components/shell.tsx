import Link from "next/link";

export function AppFrame(props: {
  title: string;
  subtitle: string;
  role: "Professor" | "Aluno";
  demoMode?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="app-shell">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="panel-dark rounded-[28px] px-6 py-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.28em] text-amber-200/70">
                Classroom Ledger
              </p>
              <h1 className="mt-2 font-serif text-4xl font-black">
                {props.title}
              </h1>
              <p className="mt-2 max-w-3xl text-sm text-amber-100/75">
                {props.subtitle}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="pill bg-amber-100/12 text-amber-100">
                {props.role}
              </span>
              {props.demoMode ? (
                <span className="pill bg-emerald-200/10 text-emerald-100">
                  Modo demo
                </span>
              ) : null}
              <Link className="button-secondary !bg-amber-50" href="/logout">
                Sair
              </Link>
            </div>
          </div>
        </header>
        {props.children}
      </div>
    </div>
  );
}

export function SectionCard(props: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="panel p-5">
      <div className="mb-4">
        <h2 className="font-serif text-2xl font-bold text-[var(--bronze-deep)]">
          {props.title}
        </h2>
        <p className="mt-1 text-sm text-[var(--ink-soft)]">{props.subtitle}</p>
      </div>
      {props.children}
    </section>
  );
}

export function MetricCard(props: { label: string; value: string }) {
  return (
    <article className="panel px-5 py-4">
      <p className="text-xs uppercase tracking-[0.2em] text-[var(--ink-soft)]">
        {props.label}
      </p>
      <p className="mt-2 font-serif text-3xl font-black text-[var(--bronze-deep)]">
        {props.value}
      </p>
    </article>
  );
}
