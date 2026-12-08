import { ensureDemoData } from "../../../lib/server/demo-seed";
import { getDatabase, jsonError, saoPauloDate } from "../../../lib/server/database";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  await ensureDemoData();
  const { searchParams } = new URL(request.url);
  const experienceId = (searchParams.get("experienceId") ?? "").slice(0, 80);
  if (!experienceId) return jsonError("Escolha uma experiência para consultar horários.");

  const db = getDatabase();
  const exists = await db
    .prepare("SELECT 1 AS found FROM experiences WHERE id = ?")
    .bind(experienceId)
    .first<{ found: number }>();
  if (!exists) return jsonError("Essa experiência não está disponível.", 404);

  const rows = await db
    .prepare(
      `SELECT s.id, s.experience_id, s.slot_date, s.starts_at, s.time_label,
              s.capacity, s.is_open,
              e.title AS experience_title, e.image_url AS image_url,
              MAX(0, s.capacity - COALESCE((
                SELECT SUM(b.participants)
                FROM bookings AS b
                WHERE b.slot_id = s.id AND b.status IN ('solicitada', 'confirmada')
              ), 0)) AS available
       FROM slots AS s
       JOIN experiences AS e ON e.id = s.experience_id
       WHERE s.experience_id = ? AND s.slot_date >= ?
       ORDER BY s.slot_date ASC, s.starts_at ASC`,
    )
    .bind(experienceId, saoPauloDate())
    .all();

  const nowPlusCutoff = Date.now() + 2 * 60 * 60 * 1000;
  const slots = (rows.results ?? []).filter((row) => {
    const slot = row as { starts_at: string };
    return Date.parse(slot.starts_at) > nowPlusCutoff;
  });
  return Response.json({ slots });
}
