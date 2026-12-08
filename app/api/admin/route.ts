import { ensureDemoData } from "../../../lib/server/demo-seed";
import { addDays, getDatabase, jsonError, saoPauloDate } from "../../../lib/server/database";
import { requireTeamAccess } from "../../../lib/server/team-auth";

export const dynamic = "force-dynamic";

const bookingSelect = `SELECT b.code, b.participants, b.status, b.reschedule_count,
  b.customer_email, c.full_name, e.id AS experience_id, e.title, e.category,
  e.location, e.image_url, s.id AS slot_id, s.slot_date, s.time_label, s.starts_at
  FROM bookings AS b
  JOIN customers AS c ON c.email = b.customer_email
  JOIN slots AS s ON s.id = b.slot_id
  JOIN experiences AS e ON e.id = s.experience_id`;

export async function GET(request: Request) {
  await ensureDemoData();
  const access = await requireTeamAccess();
  if (access.response) return access.response;
  const { searchParams } = new URL(request.url);
  const rangeDays = searchParams.get("range") === "30" ? 30 : 7;
  const today = saoPauloDate();
  const selectedDateParam = searchParams.get("date") ?? today;
  const selectedDate = /^\d{4}-\d{2}-\d{2}$/.test(selectedDateParam)
    ? selectedDateParam
    : today;
  const periodStart = addDays(today, -7);
  const periodEnd = addDays(today, rangeDays);
  const nextWeek = addDays(today, 6);
  const nextTwentyOne = addDays(today, 20);
  const db = getDatabase();

  const metrics = await db
    .prepare(
      `SELECT COUNT(*) AS total_reservations,
              SUM(CASE WHEN b.status = 'cancelada' THEN 1 ELSE 0 END) AS cancellations,
              SUM(CASE WHEN b.status = 'solicitada' THEN 1 ELSE 0 END) AS requests,
              SUM(CASE WHEN b.status = 'confirmada' THEN 1 ELSE 0 END) AS confirmed,
              SUM(CASE WHEN b.status = 'concluida' THEN 1 ELSE 0 END) AS completed,
              SUM(CASE WHEN b.status = 'nao_compareceu' THEN 1 ELSE 0 END) AS no_shows,
              SUM(CASE WHEN b.status IN ('solicitada','confirmada') THEN 1 ELSE 0 END) AS active_reservations,
              SUM(b.participants) AS total_participants,
              COUNT(DISTINCT b.customer_email) AS unique_customers
       FROM bookings AS b JOIN slots AS s ON s.id = b.slot_id
       WHERE s.slot_date BETWEEN ? AND ?`,
    )
    .bind(periodStart, periodEnd)
    .first<Record<string, number | null>>();

  const occupancy = await db
    .prepare(
      `SELECT COALESCE(SUM(s.capacity), 0) AS total_capacity,
              COALESCE(SUM(COALESCE(active.seats, 0)), 0) AS reserved_seats,
              COUNT(*) AS open_slots
       FROM slots AS s
       LEFT JOIN (
         SELECT slot_id, SUM(participants) AS seats
         FROM bookings WHERE status IN ('solicitada', 'confirmada') GROUP BY slot_id
       ) AS active ON active.slot_id = s.id
       WHERE s.is_open = 1 AND s.slot_date BETWEEN ? AND ?
         AND julianday(s.starts_at) > julianday('now')`,
    )
    .bind(today, periodEnd)
    .first<{ total_capacity: number; reserved_seats: number; open_slots: number }>();

  const dailyResult = await db
    .prepare(
      `SELECT s.slot_date,
              SUM(s.capacity) AS capacity,
              SUM(COALESCE(active.seats, 0)) AS booked_seats
       FROM slots AS s
       LEFT JOIN (
         SELECT slot_id, SUM(participants) AS seats
         FROM bookings WHERE status IN ('solicitada', 'confirmada') GROUP BY slot_id
       ) AS active ON active.slot_id = s.id
       WHERE s.is_open = 1 AND s.slot_date BETWEEN ? AND ?
         AND julianday(s.starts_at) > julianday('now')
       GROUP BY s.slot_date ORDER BY s.slot_date ASC`,
    )
    .bind(today, nextWeek)
    .all<{ slot_date: string; capacity: number; booked_seats: number }>();
  const dailyByDate = new Map((dailyResult.results ?? []).map((row) => [row.slot_date, row]));
  const daily = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today, index);
    const row = dailyByDate.get(date);
    return { date, capacity: row?.capacity ?? 0, booked_seats: row?.booked_seats ?? 0 };
  });

  const dateRows = await db
    .prepare(
      `SELECT slot_date,
              SUM(CASE WHEN is_open = 1 THEN 1 ELSE 0 END) AS open_slots,
              COUNT(*) AS total_slots
       FROM slots WHERE slot_date BETWEEN ? AND ?
         AND julianday(starts_at) > julianday('now')
       GROUP BY slot_date ORDER BY slot_date ASC`,
    )
    .bind(today, nextTwentyOne)
    .all<{ slot_date: string; open_slots: number; total_slots: number }>();

  const experienceRows = await db
    .prepare(
      `SELECT e.id, e.title, e.category, e.tagline, e.description, e.location,
              e.duration_minutes, e.max_participants, e.rules, e.image_url,
              e.accent, e.featured,
              COALESCE(schedule.open_slots, 0) AS upcoming_open_slots,
              COALESCE(schedule.closed_slots, 0) AS upcoming_closed_slots,
              COALESCE(schedule.active_reservations, 0) AS upcoming_reservations,
              COALESCE(schedule.reserved_seats, 0) AS upcoming_reserved_seats,
              schedule.next_available_date
       FROM experiences AS e
       LEFT JOIN (
         SELECT s.experience_id,
                SUM(CASE WHEN s.is_open = 1 THEN 1 ELSE 0 END) AS open_slots,
                SUM(CASE WHEN s.is_open = 0 THEN 1 ELSE 0 END) AS closed_slots,
                SUM(COALESCE(active.reservations, 0)) AS active_reservations,
                SUM(COALESCE(active.seats, 0)) AS reserved_seats,
                MIN(CASE WHEN s.is_open = 1 AND s.capacity > COALESCE(active.seats, 0)
                         THEN s.slot_date END) AS next_available_date
         FROM slots AS s
         LEFT JOIN (
           SELECT slot_id, COUNT(*) AS reservations, SUM(participants) AS seats
           FROM bookings WHERE status IN ('solicitada', 'confirmada')
           GROUP BY slot_id
         ) AS active ON active.slot_id = s.id
         WHERE s.slot_date BETWEEN ? AND ?
           AND julianday(s.starts_at) > julianday('now')
         GROUP BY s.experience_id
       ) AS schedule ON schedule.experience_id = e.id
       ORDER BY e.featured DESC, e.title ASC`,
    )
    .bind(today, nextTwentyOne)
    .all();

  const customerRows = await db
    .prepare(
      `SELECT c.email, c.full_name,
              COALESCE(history.total_reservations, 0) AS total_reservations,
              COALESCE(history.active_reservations, 0) AS active_reservations,
              COALESCE(history.completed_reservations, 0) AS completed_reservations,
              COALESCE(history.canceled_reservations, 0) AS canceled_reservations,
              COALESCE(history.no_shows, 0) AS no_shows,
              COALESCE(history.total_participants, 0) AS total_participants,
              history.last_reservation_date,
              history.next_reservation_date
       FROM customers AS c
       LEFT JOIN (
         SELECT b.customer_email,
                COUNT(*) AS total_reservations,
                SUM(CASE WHEN b.status IN ('solicitada', 'confirmada') THEN 1 ELSE 0 END) AS active_reservations,
                SUM(CASE WHEN b.status = 'concluida' THEN 1 ELSE 0 END) AS completed_reservations,
                SUM(CASE WHEN b.status = 'cancelada' THEN 1 ELSE 0 END) AS canceled_reservations,
                SUM(CASE WHEN b.status = 'nao_compareceu' THEN 1 ELSE 0 END) AS no_shows,
                SUM(b.participants) AS total_participants,
                MAX(CASE WHEN s.slot_date < ? THEN s.slot_date END) AS last_reservation_date,
                MIN(CASE WHEN b.status IN ('solicitada', 'confirmada') AND s.slot_date >= ?
                         THEN s.slot_date END) AS next_reservation_date
         FROM bookings AS b
         JOIN slots AS s ON s.id = b.slot_id
         GROUP BY b.customer_email
       ) AS history ON history.customer_email = c.email
       ORDER BY CASE WHEN history.next_reservation_date IS NULL THEN 1 ELSE 0 END,
                history.next_reservation_date ASC, c.full_name COLLATE NOCASE ASC
       LIMIT 500`,
    )
    .bind(today, today)
    .all();

  const slotResult = await db
    .prepare(
      `SELECT s.id, s.experience_id, s.slot_date, s.starts_at, s.time_label,
              s.capacity, s.is_open, e.title, e.category, e.image_url,
              COALESCE(active.seats, 0) AS booked_seats,
              MAX(0, s.capacity - COALESCE(active.seats, 0)) AS available
       FROM slots AS s
       JOIN experiences AS e ON e.id = s.experience_id
       LEFT JOIN (
         SELECT slot_id, SUM(participants) AS seats
         FROM bookings WHERE status IN ('solicitada', 'confirmada') GROUP BY slot_id
       ) AS active ON active.slot_id = s.id
       WHERE s.slot_date = ? AND julianday(s.starts_at) > julianday('now')
       ORDER BY s.starts_at ASC, e.title ASC`,
    )
    .bind(selectedDate)
    .all();

  const reservationsResult = await db
    .prepare(
      `${bookingSelect}
       WHERE s.slot_date BETWEEN ? AND ?
       ORDER BY s.slot_date DESC, s.starts_at DESC
       LIMIT 500`,
    )
    .bind(periodStart, periodEnd)
    .all<{ starts_at: string }>();

  const total = metrics?.total_reservations ?? 0;
  const canceled = metrics?.cancellations ?? 0;
  const totalCapacity = occupancy?.total_capacity ?? 0;
  const reservedSeats = occupancy?.reserved_seats ?? 0;
  const requests = metrics?.requests ?? 0;
  const confirmed = metrics?.confirmed ?? 0;
  const completed = metrics?.completed ?? 0;
  const noShows = metrics?.no_shows ?? 0;
  const activeReservations = metrics?.active_reservations ?? 0;
  const finalizedReservations = completed + noShows;
  return Response.json({
    range_days: rangeDays,
    selected_date: selectedDate,
    metrics: {
      total_reservations: total,
      cancellations: canceled,
      requests,
      confirmed,
      completed,
      no_shows: noShows,
      active_reservations: activeReservations,
      total_participants: metrics?.total_participants ?? 0,
      unique_customers: metrics?.unique_customers ?? 0,
      cancellation_rate: total ? Math.round((canceled / total) * 100) : 0,
      confirmation_rate: activeReservations ? Math.round((confirmed / activeReservations) * 100) : 0,
      attendance_rate: finalizedReservations ? Math.round((completed / finalizedReservations) * 100) : 0,
      no_show_rate: finalizedReservations ? Math.round((noShows / finalizedReservations) * 100) : 0,
      occupancy: totalCapacity ? Math.round((reservedSeats / totalCapacity) * 1000) / 10 : 0,
      reserved_seats: reservedSeats,
      total_capacity: totalCapacity,
      available_seats: Math.max(0, totalCapacity - reservedSeats),
      open_slots: occupancy?.open_slots ?? 0,
    },
    daily,
    dates: dateRows.results ?? [],
    slots: slotResult.results ?? [],
    reservations: (reservationsResult.results ?? []).map((reservation) => ({
      ...reservation,
      is_past: Date.parse(reservation.starts_at) < Date.now(),
    })),
    experiences: experienceRows.results ?? [],
    customers: customerRows.results ?? [],
  });
}

export async function POST() {
  await ensureDemoData();
  const access = await requireTeamAccess();
  if (access.response) return access.response;
  return jsonError("Use a ação disponível no painel para atualizar a operação.", 405);
}
