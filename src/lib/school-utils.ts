import type { StudentImportRow } from "@/lib/domain";

export const DEFAULT_UF = "SP";

export function normalizeRaBase(rawRa: string) {
  const digits = rawRa.replace(/\D/g, "");
  const withoutLeadingZeros = digits.replace(/^0+/, "");
  return withoutLeadingZeros.length > 0 ? withoutLeadingZeros : "0";
}

export function buildRaFinal(rawRa: string, rawDigit: string) {
  const digit = rawDigit.trim();
  if (!digit) {
    throw new Error("Digite o dígito do RA.");
  }
  return `${normalizeRaBase(rawRa)}-${digit}`;
}

export function buildInitialPassword(input: {
  name: string;
  birthDate: string;
}) {
  const initials = input.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z ]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .join("")
    .padEnd(3, "X")
    .slice(0, 3)
    .toUpperCase();

  const date = new Date(input.birthDate);
  const day = `${date.getUTCDate()}`.padStart(2, "0");
  const month = `${date.getUTCMonth() + 1}`.padStart(2, "0");
  const year = `${date.getUTCFullYear()}`;
  return `${initials}${day}${month}${year}`;
}

export function parseSedCsv(rawCsv: string) {
  const requiredColumns = [
    "Nome do Aluno",
    "RA",
    "Dig. RA",
    "Data de Nascimento",
    "Situação do Aluno",
  ];

  const lines = rawCsv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const headerIndex = lines.findIndex((line) =>
    requiredColumns.every((column) => line.includes(column)),
  );

  if (headerIndex === -1) {
    throw new Error("Nao foi encontrado o cabecalho esperado da SED.");
  }

  const headers = lines[headerIndex].split(";").map((item) => item.trim());
  const headerMap = new Map<string, number>();
  headers.forEach((header, index) => headerMap.set(header, index));

  const byRa = new Map<string, StudentImportRow>();

  for (const line of lines.slice(headerIndex + 1)) {
    const columns = line.split(";").map((item) => item.trim());
    if (columns.length < headers.length) {
      continue;
    }

    const status = columns[headerMap.get("Situação do Aluno") ?? -1]?.toUpperCase();
    if (status !== "ATIVO") {
      continue;
    }

    const name = columns[headerMap.get("Nome do Aluno") ?? -1];
    const raBase = columns[headerMap.get("RA") ?? -1];
    const raDigit = columns[headerMap.get("Dig. RA") ?? -1];
    const birthDate = parseBrazilianDate(
      columns[headerMap.get("Data de Nascimento") ?? -1],
    );
    const raBaseNormalized = normalizeRaBase(raBase);
    const raFinal = `${raBaseNormalized}-${raDigit}`;

    if (!byRa.has(raFinal)) {
      byRa.set(raFinal, {
        name,
        raFinal,
        raBaseNormalized,
        raDigit,
        birthDate,
        uf: DEFAULT_UF,
      });
    }
  }

  return Array.from(byRa.values()).sort((left, right) =>
    left.name.localeCompare(right.name, "pt-BR"),
  );
}

export function parseBrazilianDate(rawDate: string) {
  const parts = rawDate.split("/");
  if (parts.length !== 3) {
    throw new Error(`Data de nascimento invalida: ${rawDate}`);
  }

  const [day, month, year] = parts.map((part) => Number(part));
  return new Date(Date.UTC(year, month - 1, day)).toISOString();
}

export function formatDate(dateLike: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(dateLike));
}

export function signedPoints(direction: "gain" | "loss", points: number) {
  return direction === "gain" ? points : -points;
}
