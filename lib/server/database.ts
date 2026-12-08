type SqlValue = string | number | boolean | null;
type ApiConfig = { url: string; secret: string };

export type DatabaseResult<T = Record<string, unknown>> = {
  results?: T[];
  success: boolean;
  meta?: Record<string, unknown>;
};

type ApiEnvelope<T> = { result?: T; error?: string };

let configTask: Promise<ApiConfig> | null = null;

async function getApiConfig(): Promise<ApiConfig> {
  if (!configTask) {
    configTask = (async () => {
      const url = process.env.ACHALA_DB_API_URL?.trim().replace(/\/+$/, "");
      const secret = process.env.ACHALA_DB_API_SECRET;
      if (!url || !secret) {
        throw new Error("A conexão segura com o banco Cloudflare do AchaLá não está configurada.");
      }
      const parsedUrl = new URL(url);
      if (parsedUrl.protocol !== "https:" && process.env.NODE_ENV === "production") {
        throw new Error("A conexão segura com o banco Cloudflare do AchaLá precisa usar HTTPS.");
      }
      return { url, secret };
    })().catch((error) => {
      configTask = null;
      throw error;
    });
  }
  return configTask;
}

async function databaseRequest<T>(path: "query" | "batch", body: unknown): Promise<T> {
  const config = await getApiConfig();
  const response = await fetch(`${config.url}/${path}`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${config.secret}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!response.ok || !payload || !("result" in payload)) {
    const safeMessage = payload?.error === "SLOT_UNAVAILABLE"
      ? "SLOT_UNAVAILABLE"
      : "Falha ao consultar o banco Cloudflare do AchaLá.";
    throw new Error(safeMessage);
  }
  return payload.result as T;
}

class RemoteStatement {
  private values: SqlValue[] = [];

  constructor(private readonly sql: string) {}

  bind(...values: SqlValue[]) {
    this.values = values;
    return this;
  }

  first<T = Record<string, unknown>>(columnName?: string): Promise<T | null> {
    return databaseRequest<T | null>("query", {
      operation: "first",
      sql: this.sql,
      params: this.values,
      columnName,
    });
  }

  all<T = Record<string, unknown>>(): Promise<DatabaseResult<T>> {
    return databaseRequest<DatabaseResult<T>>("query", {
      operation: "all",
      sql: this.sql,
      params: this.values,
    });
  }

  run<T = Record<string, unknown>>(): Promise<DatabaseResult<T>> {
    return databaseRequest<DatabaseResult<T>>("query", {
      operation: "run",
      sql: this.sql,
      params: this.values,
    });
  }

  toBatchItem() {
    return { sql: this.sql, params: this.values };
  }
}

class RemoteDatabase {
  prepare(sql: string) {
    return new RemoteStatement(sql);
  }

  batch(statements: RemoteStatement[]) {
    return databaseRequest<DatabaseResult[]>("batch", {
      statements: statements.map((statement) => statement.toBatchItem()),
    });
  }
}

const database = new RemoteDatabase();

export function getDatabase() {
  return database;
}

export function normalizeEmail(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase().slice(0, 180) : "";
}

export function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function addDays(date: string, amount: number) {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + amount, 12));
  return next.toISOString().slice(0, 10);
}

export function saoPauloDate(offsetDays = 0) {
  const date = new Date(Date.now() + offsetDays * 86_400_000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function startsAtFor(date: string, time: string) {
  return new Date(`${date}T${time}:00-03:00`).toISOString();
}

export function makeSlotId(experienceId: string, date: string, time: string) {
  return `${experienceId}__${date}__${time.replace(":", "")}`;
}

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}
