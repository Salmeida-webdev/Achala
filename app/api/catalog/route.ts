import { ensureDemoData } from "../../../lib/server/demo-seed";
import { getDatabase } from "../../../lib/server/database";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDemoData();
  const rows = await getDatabase()
    .prepare("SELECT * FROM experiences ORDER BY featured DESC, title ASC")
    .all();
  return Response.json({ experiences: rows.results ?? [] });
}
