import postgres from "postgres";

let singleton: postgres.Sql | null = null;

export function hasDatabaseUrl() {
  return Boolean(process.env.DATABASE_URL);
}

export function getDb() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL nao configurada.");
  }

  if (!singleton) {
    singleton = postgres(process.env.DATABASE_URL, {
      max: 1,
      ssl: "require",
      prepare: false,
    });
  }

  return singleton;
}
