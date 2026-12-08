import { getDatabase, jsonError } from "../../../../lib/server/database";
import { ensureDemoData } from "../../../../lib/server/demo-seed";
import { requireTeamAccess } from "../../../../lib/server/team-auth";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  await ensureDemoData();
  const access = await requireTeamAccess();
  if (access.response) return access.response;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const date = typeof body?.date === "string" ? body.date : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof body?.isOpen !== "boolean") {
    return jsonError("Escolha uma data e o estado de abertura.");
  }
  const result = await getDatabase()
    .prepare("UPDATE slots SET is_open = ? WHERE slot_date = ? AND julianday(starts_at) > julianday('now') RETURNING id")
    .bind(body.isOpen ? 1 : 0, date)
    .all<{ id: string }>();
  return Response.json({ updated_slots: result.results?.length ?? 0, date, is_open: body.isOpen });
}
