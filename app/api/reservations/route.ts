import { ensureDemoData } from "../../../lib/server/demo-seed";
import {
  getDatabase,
  isValidEmail,
  jsonError,
  normalizeEmail,
} from "../../../lib/server/database";

export const dynamic = "force-dynamic";

type BookingRow = {
  code: string;
  participants: number;
  status: string;
  reschedule_count: number;
  created_at: string;
  customer_email: string;
  full_name: string;
  title: string;
  category: string;
  location: string;
  image_url: string;
  duration_minutes: number;
  slot_id: string;
  slot_date: string;
  time_label: string;
  starts_at: string;
};

async function readReservation(code: string, email: string) {
  const db = getDatabase();
  return db
    .prepare(
      `SELECT b.code, b.participants, b.status, b.reschedule_count, b.created_at,
              b.customer_email, c.full_name, e.id AS experience_id, e.title, e.category, e.location,
              e.image_url, e.duration_minutes, s.id AS slot_id,
              s.slot_date, s.time_label, s.starts_at
       FROM bookings AS b
       JOIN customers AS c ON c.email = b.customer_email
       JOIN slots AS s ON s.id = b.slot_id
       JOIN experiences AS e ON e.id = s.experience_id
       WHERE b.code = ? AND b.customer_email = ?`,
    )
    .bind(code, email)
    .first<BookingRow>();
}

async function readCustomerReservations(email: string) {
  const db = getDatabase();
  const rows = await db
    .prepare(
      `SELECT b.code, b.participants, b.status, b.reschedule_count, b.created_at,
              b.customer_email, c.full_name, e.id AS experience_id, e.title, e.category, e.location,
              e.image_url, e.duration_minutes, s.id AS slot_id,
              s.slot_date, s.time_label, s.starts_at
       FROM bookings AS b
       JOIN customers AS c ON c.email = b.customer_email
       JOIN slots AS s ON s.id = b.slot_id
       JOIN experiences AS e ON e.id = s.experience_id
       WHERE b.customer_email = ?
       ORDER BY s.starts_at DESC LIMIT 40`,
    )
    .bind(email)
    .all<BookingRow>();
  return rows.results ?? [];
}

function withCustomerRules(row: BookingRow) {
  const hours = (Date.parse(row.starts_at) - Date.now()) / 3_600_000;
  const active = row.status === "confirmada" || row.status === "solicitada";
  return {
    ...row,
    can_cancel: active && hours >= 24,
    can_reschedule: active && hours >= 12 && row.reschedule_count < 1,
    is_upcoming: active && Date.parse(row.starts_at) >= Date.now(),
  };
}

export async function GET(request: Request) {
  await ensureDemoData();
  const { searchParams } = new URL(request.url);
  const code = (searchParams.get("code") ?? "").trim().toUpperCase().slice(0, 30);
  const email = normalizeEmail(searchParams.get("email"));
  if (!code || !isValidEmail(email)) {
    return jsonError("Informe o código da reserva e o e-mail usado no cadastro.");
  }
  const row = await readReservation(code, email);
  if (!row) return jsonError("Não encontrei uma reserva com esses dados.", 404);
  const reservations = await readCustomerReservations(email);
  return Response.json({ reservations: reservations.map(withCustomerRules) });
}

export async function POST(request: Request) {
  await ensureDemoData();
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const slotId = typeof body?.slotId === "string" ? body.slotId.trim().slice(0, 160) : "";
  const name = typeof body?.name === "string" ? body.name.trim().replace(/\s+/g, " ").slice(0, 90) : "";
  const email = normalizeEmail(body?.email);
  const participants = Number(body?.participants);
  if (!slotId || name.length < 2 || !isValidEmail(email)) {
    return jsonError("Confira o horário e preencha nome e e-mail válidos.");
  }
  if (!Number.isInteger(participants) || participants < 1 || participants > 20) {
    return jsonError("Escolha de 1 a 20 participantes.");
  }

  const db = getDatabase();
  const code = `ACHA-${crypto.randomUUID().replaceAll("-", "").slice(0, 4).toUpperCase()}`;
  try {
    const reservation = await db
      .prepare(
        `INSERT INTO bookings
          (code, slot_id, customer_email, customer_name, participants, status, reschedule_count)
         SELECT ?, s.id, ?, ?, ?, 'confirmada', 0
         FROM slots AS s
         JOIN experiences AS e ON e.id = s.experience_id
         WHERE s.id = ? AND s.is_open = 1
           AND julianday(s.starts_at) > julianday('now', '+2 hours')
           AND ? <= e.max_participants
           AND s.capacity - COALESCE((
             SELECT SUM(b.participants)
             FROM bookings AS b
             WHERE b.slot_id = s.id AND b.status IN ('solicitada', 'confirmada')
           ), 0) >= ?
         RETURNING code`,
      )
      .bind(code, email, name, participants, slotId, participants, participants)
      .first<{ code: string }>();

    if (!reservation) {
      return jsonError("Esse horário acabou de ficar indisponível. Escolha outra opção.", 409);
    }
    const row = await readReservation(reservation.code, email);
    return Response.json({ reservation: row ? withCustomerRules(row) : { code } }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("SLOT_UNAVAILABLE")) {
      return jsonError("As vagas desse horário foram preenchidas. Escolha outro horário.", 409);
    }
    throw error;
  }
}

export async function PATCH(request: Request) {
  await ensureDemoData();
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase().slice(0, 30) : "";
  const email = normalizeEmail(body?.email);
  const action = body?.action;
  if (!code || !isValidEmail(email)) return jsonError("Informe o código e o e-mail da reserva.");

  const db = getDatabase();
  const current = await readReservation(code, email);
  if (!current) return jsonError("Não encontrei uma reserva com esses dados.", 404);
  const active = current.status === "confirmada" || current.status === "solicitada";
  const leadHours = (Date.parse(current.starts_at) - Date.now()) / 3_600_000;

  if (action === "cancel") {
    if (!active) return jsonError("Esta reserva não pode mais ser cancelada.", 409);
    if (leadHours < 24) return jsonError("O cancelamento precisa ser feito com pelo menos 24 horas de antecedência.", 409);
    const result = await db
      .prepare(
        `UPDATE bookings SET status = 'cancelada'
         WHERE code = ? AND customer_email = ? AND status IN ('solicitada', 'confirmada')
           AND julianday((SELECT starts_at FROM slots WHERE id = bookings.slot_id)) > julianday('now', '+24 hours')
         RETURNING code`,
      )
      .bind(code, email)
      .first<{ code: string }>();
    if (!result) return jsonError("A reserva mudou enquanto você tentava cancelar. Atualize e tente novamente.", 409);
  } else if (action === "reschedule") {
    const targetSlotId = typeof body?.targetSlotId === "string" ? body.targetSlotId.trim().slice(0, 160) : "";
    if (!active) return jsonError("Somente reservas ativas podem ser reagendadas.", 409);
    if (leadHours < 12) return jsonError("O reagendamento precisa ser feito com pelo menos 12 horas de antecedência.", 409);
    if (current.reschedule_count >= 1) return jsonError("Esta reserva já usou o reagendamento permitido.", 409);
    if (!targetSlotId || targetSlotId === current.slot_id) return jsonError("Escolha outro horário para continuar.");

    try {
      const result = await db
        .prepare(
          `UPDATE bookings
           SET slot_id = ?, reschedule_count = reschedule_count + 1
           WHERE code = ? AND customer_email = ?
             AND status IN ('solicitada', 'confirmada') AND reschedule_count = 0
             AND julianday((SELECT starts_at FROM slots WHERE id = bookings.slot_id)) > julianday('now', '+12 hours')
             AND EXISTS (
               SELECT 1 FROM slots AS target
               WHERE target.id = ?
                 AND target.experience_id = (SELECT experience_id FROM slots WHERE id = bookings.slot_id)
                 AND target.is_open = 1
                 AND julianday(target.starts_at) > julianday('now', '+12 hours')
             )
           RETURNING code`,
        )
        .bind(targetSlotId, code, email, targetSlotId)
        .first<{ code: string }>();
      if (!result) {
        return jsonError("Esse novo horário não está mais disponível. Escolha outra data ou horário.", 409);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("SLOT_UNAVAILABLE")) {
        return jsonError("As vagas do novo horário foram preenchidas. Escolha outro horário.", 409);
      }
      throw error;
    }
  } else {
    return jsonError("Ação de reserva inválida.");
  }

  const updated = await readReservation(code, email);
  return Response.json({ reservation: updated ? withCustomerRules(updated) : null });
}
