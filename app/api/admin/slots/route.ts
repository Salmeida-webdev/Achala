import { getDatabase, jsonError } from "../../../../lib/server/database";
import { ensureDemoData } from "../../../../lib/server/demo-seed";
import { requireTeamAccess } from "../../../../lib/server/team-auth";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  await ensureDemoData();
  const access = await requireTeamAccess();
  if (access.response) return access.response;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const slotId = typeof body?.slotId === "string" ? body.slotId.trim().slice(0, 160) : "";
  if (!slotId) return jsonError("Horário não identificado.");
  const db = getDatabase();

  if (typeof body?.isOpen === "boolean") {
    const result = await db
      .prepare("UPDATE slots SET is_open = ? WHERE id = ? RETURNING id, is_open")
      .bind(body.isOpen ? 1 : 0, slotId)
      .first<{ id: string; is_open: number }>();
    if (!result) return jsonError("Horário não encontrado.", 404);
    return Response.json({ slot: result });
  }

  const capacity = Number(body?.capacity);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 40) {
    return jsonError("A capacidade precisa ser um número de 1 a 40.");
  }
  const result = await db
    .prepare(
      `UPDATE slots SET capacity = ?
       WHERE id = ?
         AND ? >= COALESCE((
           SELECT SUM(participants) FROM bookings
           WHERE slot_id = slots.id AND status IN ('solicitada', 'confirmada')
         ), 0)
         AND ? <= (SELECT max_participants FROM experiences WHERE id = slots.experience_id)
       RETURNING id, capacity`,
    )
    .bind(capacity, slotId, capacity, capacity)
    .first<{ id: string; capacity: number }>();
  if (!result) {
    return jsonError("A nova capacidade precisa cobrir as reservas ativas e respeitar o limite desta experiência.", 409);
  }
  return Response.json({ slot: result });
}
