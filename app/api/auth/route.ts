import { ensureDemoData } from "../../../lib/server/demo-seed";
import { getDatabase, isValidEmail, jsonError, normalizeEmail } from "../../../lib/server/database";
import {
  getCurrentTeamState,
  createDemoTeamSession,
  clearDemoTeamSession,
  ensureTeamAuthTables,
  verifyTeamCredentials,
} from "../../../lib/server/team-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await getCurrentTeamState(), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    console.error("AchaLá team session lookup failed", error instanceof Error ? error.message : "unknown error");
    return jsonError("Não foi possível verificar o acesso da equipe. Tente novamente.", 503);
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;

  if (body?.role === "customer") {
    await ensureDemoData();
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase().slice(0, 30) : "";
    const email = normalizeEmail(body.email);
    if (!code || !isValidEmail(email)) return jsonError("Informe o código e o e-mail usados na reserva.");
    const customer = await getDatabase()
      .prepare(`SELECT c.full_name, c.email
               FROM bookings AS b JOIN customers AS c ON c.email = b.customer_email
               WHERE b.code = ? AND b.customer_email = ?`)
      .bind(code, email)
      .first<{ full_name: string; email: string }>();
    if (!customer) return jsonError("Não encontrei uma reserva com esses dados. Confira o código e o e-mail.", 401);
    return Response.json({
      role: "customer",
      identity: { role: "customer", displayName: customer.full_name, email: customer.email, code },
    }, { headers: { "cache-control": "private, no-store" } });
  }

  if (body?.role === "team") {
    try {
      await ensureTeamAuthTables();
      const account = await verifyTeamCredentials(body.email, body.password);
      if (!account) return jsonError("E-mail ou senha da equipe inválidos.", 401);
      const headers = new Headers({ "cache-control": "private, no-store" });
      headers.set("set-cookie", await createDemoTeamSession(account));
      return Response.json({
        role: "team",
        identity: { role: "team", displayName: account.displayName, email: account.email },
      }, { headers });
    } catch (error) {
      console.error("AchaLá team sign-in failed", error instanceof Error ? error.message : "unknown error");
      return jsonError("Não foi possível concluir o acesso da equipe agora. Tente novamente.", 503);
    }
  }

  return jsonError("Escolha um perfil de acesso válido.");
}

export async function DELETE() {
  await ensureTeamAuthTables();
  return Response.json({ ok: true }, {
    headers: {
      "cache-control": "private, no-store",
      "set-cookie": await clearDemoTeamSession(),
    },
  });
}

