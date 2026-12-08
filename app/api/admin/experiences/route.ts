import { getDatabase, jsonError } from "../../../../lib/server/database";
import { ensureDemoData } from "../../../../lib/server/demo-seed";
import { requireTeamAccess } from "../../../../lib/server/team-auth";

export const dynamic = "force-dynamic";

const textFields = [
  ["title", 3, 120],
  ["category", 2, 60],
  ["tagline", 3, 150],
  ["description", 12, 1200],
  ["location", 2, 140],
  ["rules", 2, 900],
] as const;

const fieldLabels: Record<(typeof textFields)[number][0], string> = {
  title: "nome",
  category: "categoria",
  tagline: "chamada curta",
  description: "descrição",
  location: "local",
  rules: "orientações",
};

export async function PATCH(request: Request) {
  await ensureDemoData();
  const access = await requireTeamAccess();
  if (access.response) return access.response;

  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const id = typeof body?.id === "string" ? body.id.trim().slice(0, 100) : "";
  if (!id) return jsonError("Escolha uma experiência para atualizar.");

  const assignments: string[] = [];
  const values: (string | number)[] = [];
  for (const [field, minimum, maximum] of textFields) {
    if (body?.[field] === undefined) continue;
    const value = typeof body[field] === "string" ? body[field].trim() : "";
    if (value.length < minimum || value.length > maximum) {
      return jsonError(`O campo ${fieldLabels[field]} precisa ter entre ${minimum} e ${maximum} caracteres.`);
    }
    assignments.push(`${field} = ?`);
    values.push(value);
  }

  if (body?.duration_minutes !== undefined) {
    const duration = Number(body.duration_minutes);
    if (!Number.isInteger(duration) || duration < 15 || duration > 1440) {
      return jsonError("A duração precisa estar entre 15 minutos e 24 horas.");
    }
    assignments.push("duration_minutes = ?");
    values.push(duration);
  }

  if (body?.featured !== undefined) {
    if (typeof body.featured !== "boolean") return jsonError("O destaque do catálogo precisa ser ligado ou desligado.");
    assignments.push("featured = ?");
    values.push(body.featured ? 1 : 0);
  }

  if (!assignments.length) return jsonError("Nenhuma alteração foi informada.");
  const experience = await getDatabase()
    .prepare(`UPDATE experiences SET ${assignments.join(", ")} WHERE id = ? RETURNING *`)
    .bind(...values, id)
    .first<Record<string, unknown>>();
  if (!experience) return jsonError("Experiência não encontrada.", 404);
  return Response.json({ experience });
}
