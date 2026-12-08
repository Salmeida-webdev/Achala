import { getDatabase, jsonError } from "../../../../lib/server/database";
import { ensureDemoData } from "../../../../lib/server/demo-seed";
import { requireTeamAccess } from "../../../../lib/server/team-auth";

export const dynamic = "force-dynamic";

const validStatuses = new Set([
  "solicitada",
  "confirmada",
  "concluida",
  "cancelada",
  "nao_compareceu",
]);

export async function PATCH(request: Request) {
  await ensureDemoData();
  const access = await requireTeamAccess();
  if (access.response) return access.response;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase().slice(0, 30) : "";
  const status = typeof body?.status === "string" ? body.status : "";
  if (!code || !validStatuses.has(status)) return jsonError("Reserva ou estado inválido.");

  const db = getDatabase();
  const current = await db
    .prepare(
      `SELECT b.status, s.starts_at FROM bookings b JOIN slots s ON s.id = b.slot_id WHERE b.code = ?`,
    )
    .bind(code)
    .first<{ status: string; starts_at: string }>();
  if (!current) return jsonError("Reserva não encontrada.", 404);

  if ((status === "concluida" || status === "nao_compareceu") && Date.parse(current.starts_at) > Date.now()) {
    return jsonError("Só é possível concluir uma reserva depois do início da experiência.", 409);
  }
  if (
    (status === "confirmada" || status === "solicitada") &&
    current.status !== "confirmada" &&
    current.status !== "solicitada" &&
    Date.parse(current.starts_at) <= Date.now() + 2 * 60 * 60 * 1000
  ) {
    return jsonError("Esse horário já está muito próximo para reabrir uma reserva.", 409);
  }

  try {
    const result = await db
      .prepare("UPDATE bookings SET status = ? WHERE code = ? RETURNING code, status")
      .bind(status, code)
      .first<{ code: string; status: string }>();
    if (!result) return jsonError("Não foi possível atualizar essa reserva.", 409);
    return Response.json({ booking: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("SLOT_UNAVAILABLE")) {
      return jsonError("Não há vagas disponíveis para reabrir essa reserva. Ajuste a capacidade ou escolha outro horário.", 409);
    }
    throw error;
  }
}
