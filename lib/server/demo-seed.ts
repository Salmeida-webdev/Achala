import { demoExperiences, demoCustomer, seedBookings } from "../catalog-data";
import { addDays, getDatabase, makeSlotId, saoPauloDate, startsAtFor } from "./database";

const expandedCustomerNames = [
  "Ana Ribeiro", "Bruno Almeida", "Carla Nascimento", "Diego Ferreira",
  "Elisa Martins", "Felipe Barros", "Gabriela Costa", "Heitor Lima",
  "Isabela Rocha", "João Batista", "Karen Oliveira", "Lucas Pereira",
  "Mariana Souza", "Nicolas Azevedo", "Olívia Cardoso", "Pedro Gomes",
  "Quitéria Santos", "Rafael Freire", "Sofia Monteiro", "Tiago Cavalcanti",
  "Ursula Farias", "Vitor Melo", "Wesley Araújo", "Yasmin Queiroz",
  "Alexandre Dantas", "Beatriz Lopes", "Caio Xavier", "Daniela Moura",
  "Eduardo Tavares", "Fernanda Sales", "Gustavo Paiva", "Helena Pires",
  "Igor Correia", "Juliana Nóbrega", "Kaique Mendes", "Larissa Pinto",
  "Marcelo Leite", "Natália Andrade", "Otávio Cunha", "Priscila Ramos",
  "Renato Maciel", "Samara Vieira", "Túlio Peixoto", "Valéria Campos",
  "Wagner Brito", "Zélia Albuquerque", "Andréa Bezerra", "Bernardo Neves",
  "Cristina Lins", "Davi Siqueira", "Estela Morais", "Fábio Guimarães",
  "Giovana Teles", "Hugo Valença", "Iara Medeiros", "Jorge Queiroga",
  "Lívia Falcão", "Murilo Holanda", "Noemi Duarte", "Paulo Henrique",
  "Rebeca Fonseca", "Samuel Torres", "Talita Gouveia", "William Brito",
  "Aline Vasconcelos", "Breno Lacerda", "Cecília Nunes", "Danilo Freitas",
  "Emanuelle Cabral", "Flávia Coutinho", "Geraldo Maia", "Heloísa Lira",
  "Ítalo Figueiredo", "Júlia Vasques", "Leandro Diniz", "Mônica Trindade",
];

const expandedDemoBookings = Array.from({ length: 120 }, (_, index) => {
  const experience = demoExperiences[(index * 5 + Math.floor(index / 4)) % demoExperiences.length];
  const customerIndex = (index * 29) % expandedCustomerNames.length;
  const isHistory = index < 80;
  const daysFromToday = isHistory
    ? -(((index * 17) % 45) + 1)
    : ((index * 13) % 45) + 1;
  const time = experience.times[(index * 7 + Math.floor(index / 3)) % experience.times.length];
  const status = isHistory
    ? index % 10 < 7 ? "concluida" : index % 10 === 7 ? "nao_compareceu" : "cancelada"
    : index < 110
      ? index % 10 < 2 ? "solicitada" : "confirmada"
      : "cancelada";

  return {
    code: `ACHA-DM-${String(index + 1).padStart(4, "0")}`,
    customerName: expandedCustomerNames[customerIndex],
    customerEmail: `cliente${String(customerIndex + 1).padStart(3, "0")}@achala.demo`,
    experienceId: experience.id,
    daysFromToday,
    time,
    participants: isHistory ? (index % Math.min(4, experience.maxParticipants)) + 1 : 1,
    rescheduleCount: index % 13 === 0 ? 1 : 0,
    status,
  };
});

let seedTask: Promise<void> | null = null;

export function ensureDemoData() {
  if (!seedTask) {
    seedTask = seedDemoData().catch((error) => {
      seedTask = null;
      throw error;
    });
  }
  return seedTask;
}

async function seedDemoData() {
  const db = getDatabase();
  const experienceCount = await db
    .prepare("SELECT COUNT(*) AS count FROM experiences")
    .first<{ count: number }>();

  if ((experienceCount?.count ?? 0) < demoExperiences.length) {
    await db.batch(
      demoExperiences.map((experience) =>
        db
          .prepare(
            `INSERT OR IGNORE INTO experiences
            (id, title, category, tagline, description, location, duration_minutes,
             max_participants, rules, image_url, accent, featured)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            experience.id,
            experience.title,
            experience.category,
            experience.tagline,
            experience.description,
            experience.location,
            experience.durationMinutes,
            experience.maxParticipants,
            experience.rules,
            experience.imageUrl,
            experience.accent,
            experience.featured ? 1 : 0,
          ),
      ),
    );
  }

  const today = saoPauloDate();
  const [earliestSlot, latestSlot] = await Promise.all([
    db.prepare("SELECT MIN(slot_date) AS date FROM slots").first<{ date: string | null }>(),
    db.prepare("SELECT MAX(slot_date) AS date FROM slots").first<{ date: string | null }>(),
  ]);
  const targetHistory = addDays(today, -45);
  const targetHorizon = addDays(today, 60);
  if (
    !earliestSlot?.date || earliestSlot.date > targetHistory ||
    !latestSlot?.date || latestSlot.date < targetHorizon
  ) {
    const newSlots = [];
    for (let offset = -45; offset <= 60; offset += 1) {
      const date = addDays(today, offset);
      for (const experience of demoExperiences) {
        for (const time of experience.times) {
          newSlots.push({
            id: makeSlotId(experience.id, date, time),
            experienceId: experience.id,
            date,
            time,
            startsAt: startsAtFor(date, time),
            capacity: Math.max(4, Math.ceil(experience.maxParticipants * 0.75)),
          });
        }
      }
    }
    const slotStatements = newSlots.map((slot) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO slots
          (id, experience_id, slot_date, starts_at, time_label, capacity, is_open)
          VALUES (?, ?, ?, ?, ?, ?, 1)`,
        )
        .bind(slot.id, slot.experienceId, slot.date, slot.startsAt, slot.time, slot.capacity),
    );
    for (let index = 0; index < slotStatements.length; index += 80) {
      await db.batch(slotStatements.slice(index, index + 80));
    }
  }

  // Keep the fixed demo logins available even after someone creates a new
  // reservation. INSERT OR IGNORE makes this safe to run repeatedly.
  const bookingStatements = seedBookings.map((booking) => {
    const date = addDays(saoPauloDate(), booking.daysFromToday);
    const slotId = makeSlotId(booking.experienceId, date, booking.time);
    return db
      .prepare(
        `INSERT OR IGNORE INTO bookings
        (code, slot_id, customer_email, customer_name, participants, status, reschedule_count)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        booking.code,
        slotId,
        demoCustomer.email,
        demoCustomer.name,
        booking.participants,
        booking.status,
        0,
      );
  });
  await db.batch(bookingStatements);

  // Add a larger, varied demo operation once. Stable keys and INSERT OR IGNORE
  // make retries safe if a deployment or database request is interrupted.
  const expandedCustomerCount = await db
    .prepare("SELECT COUNT(*) AS count FROM customers WHERE email LIKE 'cliente%@achala.demo'")
    .first<{ count: number }>();

  if ((expandedCustomerCount?.count ?? 0) < expandedCustomerNames.length) {
    for (let index = 0; index < expandedCustomerNames.length; index += 40) {
      const chunk = expandedCustomerNames.slice(index, index + 40);
      const placeholders = chunk.map(() => "(?, ?)").join(", ");
      const values = chunk.flatMap((fullName, offset) => [
        `cliente${String(index + offset + 1).padStart(3, "0")}@achala.demo`,
        fullName,
      ]);
      await db.prepare(
        `INSERT OR IGNORE INTO customers (email, full_name) VALUES ${placeholders}`,
      ).bind(...values).run();
    }
  }

  const expandedBookingCount = await db
    .prepare("SELECT COUNT(*) AS count FROM bookings WHERE code LIKE 'ACHA-DM-%'")
    .first<{ count: number }>();

  if ((expandedBookingCount?.count ?? 0) < expandedDemoBookings.length) {
    const slotsResult = await db.prepare(
      `SELECT s.id, s.capacity - COALESCE((
         SELECT SUM(b.participants) FROM bookings AS b
         WHERE b.slot_id = s.id AND b.status IN ('solicitada', 'confirmada')
       ), 0) AS remaining_capacity
       FROM slots AS s
       WHERE s.is_open = 1
         AND julianday(s.starts_at) > julianday('now', '+2 hours')
       ORDER BY s.slot_date, s.starts_at`,
    ).all<{ id: string; remaining_capacity: number }>();
    const availableSlots = (slotsResult.results ?? []).filter((slot) => slot.remaining_capacity > 0);
    const activeBookingCount = Math.min(30, availableSlots.length);
    const selectedActiveSlots = Array.from({ length: activeBookingCount }, (_, index) =>
      availableSlots[Math.floor(((index + 0.5) * availableSlots.length) / activeBookingCount)],
    );

    for (let index = 0; index < expandedDemoBookings.length; index += 10) {
      const chunk = expandedDemoBookings.slice(index, index + 10);
      const placeholders = chunk.map(() => "(?, ?, ?, ?, ?, ?, ?)").join(", ");
      const values = chunk.flatMap((booking) => {
        const date = addDays(today, booking.daysFromToday);
        const bookingIndex = Number(booking.code.slice(-4)) - 1;
        const activeIndex = bookingIndex - 80;
        const activeSlot = activeIndex >= 0 && activeIndex < 30
          ? selectedActiveSlots[activeIndex]
          : undefined;
        const slotId = activeSlot?.id ?? makeSlotId(booking.experienceId, date, booking.time);
        const status = booking.status === "solicitada" || booking.status === "confirmada"
          ? activeSlot ? booking.status : "cancelada"
          : booking.status;
        return [
          booking.code,
          slotId,
          booking.customerEmail,
          booking.customerName,
          activeSlot ? 1 : booking.participants,
          status,
          booking.rescheduleCount,
        ];
      });
      await db.prepare(
        `INSERT OR IGNORE INTO bookings
        (code, slot_id, customer_email, customer_name, participants, status, reschedule_count)
        VALUES ${placeholders}`,
      ).bind(...values).run();
    }
  }
}
