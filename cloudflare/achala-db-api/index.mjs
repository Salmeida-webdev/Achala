const jsonHeaders = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: jsonHeaders });
}

function safeEqual(left, right) {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a[i] ^ b[i];
  return difference === 0;
}

function validParams(params) {
  return Array.isArray(params)
    && params.length <= 100
    && params.every((value) => value === null
      || typeof value === "string"
      || typeof value === "number" && Number.isFinite(value)
      || typeof value === "boolean");
}

function prepare(db, item) {
  if (!item || typeof item.sql !== "string" || !item.sql.trim() || item.sql.length > 20_000 || !validParams(item.params ?? [])) {
    throw new TypeError("Invalid database statement");
  }
  const params = (item.params ?? []).map((value) => typeof value === "boolean" ? Number(value) : value);
  return db.prepare(item.sql).bind(...params);
}

const worker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== "POST" || !["/query", "/batch", "/health"].includes(url.pathname)) {
      return json({ error: "Not found" }, 404);
    }

    // This API is server-to-server only. Browser-origin requests are rejected.
    if (request.headers.has("origin")) return json({ error: "Forbidden" }, 403);
    const authorization = request.headers.get("authorization") ?? "";
    const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    const authorized = [env.API_SECRET, env.NETLIFY_API_SECRET]
      .filter((secret) => typeof secret === "string" && secret.length > 0)
      .some((secret) => safeEqual(supplied, secret));
    if (!authorized) {
      return json({ error: "Unauthorized" }, 401);
    }
    if (!env.DB) return json({ error: "Database unavailable" }, 503);

    if (Number(request.headers.get("content-length") ?? 0) > 65_536) {
      return json({ error: "Request too large" }, 413);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Invalid JSON" }, 400);
    }

    try {
      if (url.pathname === "/health") return json({ ok: true });

      if (url.pathname === "/query") {
        if (!body || !["first", "all", "run"].includes(body.operation)) {
          return json({ error: "Invalid database operation" }, 400);
        }
        const statement = prepare(env.DB, body);
        let result;
        if (body.operation === "first") {
          result = typeof body.columnName === "string" ? await statement.first(body.columnName) : await statement.first();
        } else if (body.operation === "all") {
          result = await statement.all();
        } else {
          result = await statement.run();
        }
        return json({ result });
      }

      const statements = body?.statements;
      if (!Array.isArray(statements) || statements.length < 1 || statements.length > 100) {
        return json({ error: "Invalid batch" }, 400);
      }
      const result = await env.DB.batch(statements.map((item) => prepare(env.DB, item)));
      return json({ result });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("SLOT_UNAVAILABLE")) return json({ error: "SLOT_UNAVAILABLE" }, 409);
      console.error("AchaLá D1 operation failed", { path: url.pathname, error: message.slice(0, 200) });
      return json({ error: "Database operation failed" }, 400);
    }
  },
};

export default worker;
