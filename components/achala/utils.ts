export async function requestJson<T>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, { cache: "no-store", ...init });
  } catch {
    throw new Error("Não consegui conectar agora. Confira sua conexão e tente novamente.");
  }
  const data = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Não foi possível concluir esta ação.");
  return data;
}

export function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function dateFromKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

export function formatFullDate(key: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(dateFromKey(key));
}

export function formatShortDate(key: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(dateFromKey(key));
}

export function formatWeekDate(key: string) {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit" }).format(dateFromKey(key));
}

export function monthName(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(date);
}

export function durationLabel(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  if (!hours) return `${minutes} min`;
  return remaining ? `${hours}h ${remaining}min` : `${hours}h`;
}

export function statusLabel(status: string) {
  return ({
    solicitada: "Solicitada",
    confirmada: "Confirmada",
    concluida: "Concluída",
    cancelada: "Cancelada",
    nao_compareceu: "Não compareceu",
  } as Record<string, string>)[status] ?? status;
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
