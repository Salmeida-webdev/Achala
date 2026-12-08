"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import type { TeamIdentity } from "./access-screen";
import type { AdminCustomer, AdminData, AdminExperience, Reservation, Slot } from "./types";
import { requestJson, formatFullDate, formatShortDate, formatWeekDate, statusLabel, localDateKey } from "./utils";
import PngIcon from "./png-icon";

type Props = {
  active: boolean;
  initialDate?: string;
  identity: TeamIdentity;
  onLogout: () => void;
  notify: (message: string, kind?: "error") => void;
};

const statuses = ["solicitada", "confirmada", "concluida", "cancelada", "nao_compareceu"];
type TeamTab = "overview" | "calendar" | "bookings" | "experiences" | "customers" | "reports";
type MetricDestination = "bookings" | "calendar" | "customers";

export default function TeamPanel({ active, initialDate, identity, onLogout, notify }: Props) {
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [range, setRange] = useState<7 | 30>(7);
  const [date, setDate] = useState(() => initialDate ?? localDateKey(new Date()));
  const [tab, setTab] = useState<TeamTab>("overview");
  const [statusFilter, setStatusFilter] = useState("todas");
  const [bookingSearch, setBookingSearch] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [experienceFilter, setExperienceFilter] = useState("todas");
  const [busySlot, setBusySlot] = useState("");
  const [busyBooking, setBusyBooking] = useState("");
  const [busyExperience, setBusyExperience] = useState("");

  function openFromMetric(nextTab: MetricDestination, nextStatus?: string) {
    if (nextTab === "calendar") setExperienceFilter("todas");
    if (nextTab === "bookings") {
      setBookingSearch("");
      setStatusFilter(nextStatus ?? "todas");
    }
    if (nextTab === "customers") setCustomerSearch("");
    setTab(nextTab);
  }

  const load = useCallback(async (nextDate = date, nextRange = range, quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const response = await requestJson<AdminData>(`/api/admin?date=${encodeURIComponent(nextDate)}&range=${nextRange}`);
      setData(response);
      if (response.selected_date !== nextDate) setDate(response.selected_date);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não consegui abrir os dados da equipe.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [date, range, setDate]);

  useEffect(() => {
    if (!active) return;
    // The request callback owns this panel's loading and error state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(date, range);
  }, [active, date, range, load]);

  async function updateSlot(slot: Slot, change: { isOpen?: boolean; capacity?: number }) {
    setBusySlot(slot.id);
    try {
      await requestJson("/api/admin/slots", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slotId: slot.id, ...change }),
      });
      notify(change.isOpen === undefined ? "Capacidade atualizada." : change.isOpen ? "Horário liberado no calendário." : "Horário bloqueado para novas reservas.");
      await load(date, range, true);
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Não foi possível atualizar o horário.", "error");
    } finally {
      setBusySlot("");
    }
  }

  async function toggleDate() {
    if (!data) return;
    const dateRow = data.dates.find((item) => item.slot_date === date);
    const isOpen = !dateRow || dateRow.open_slots < dateRow.total_slots;
    setLoading(true);
    try {
      const result = await requestJson<{ updated_slots: number }>("/api/admin/calendar", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ date, isOpen }),
      });
      notify(`${result.updated_slots} horário${result.updated_slots === 1 ? "" : "s"} ${isOpen ? "aberto" : "bloqueado"}${result.updated_slots === 1 ? "" : "s"} para novas reservas.`);
      await load(date, range, true);
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Não foi possível atualizar a data.", "error");
    } finally {
      setLoading(false);
    }
  }

  async function updateBooking(reservation: Reservation, status: string) {
    setBusyBooking(reservation.code);
    try {
      await requestJson("/api/admin/bookings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: reservation.code, status }),
      });
      notify(`Reserva ${reservation.code} atualizada para ${statusLabel(status).toLowerCase()}.`);
      await load(date, range, true);
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Não foi possível alterar o estado da reserva.", "error");
    } finally {
      setBusyBooking("");
    }
  }

  async function updateExperience(id: string, changes: Partial<AdminExperience>) {
    setBusyExperience(id);
    try {
      await requestJson("/api/admin/experiences", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, ...changes }),
      });
      notify(changes.featured === undefined ? "Informações da experiência atualizadas." : changes.featured ? "Experiência destacada no catálogo." : "Destaque removido do catálogo.");
      await load(date, range, true);
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Não foi possível atualizar a experiência.", "error");
    } finally {
      setBusyExperience("");
    }
  }

  function openExperienceCalendar(experience: AdminExperience) {
    const nextDate = experience.next_available_date ?? data?.dates[0]?.slot_date;
    if (nextDate) setDate(nextDate);
    setExperienceFilter(experience.id);
    setTab("calendar");
  }

  function openCustomerReservations(customer: AdminCustomer) {
    setBookingSearch(customer.email);
    setStatusFilter("todas");
    setRange(30);
    setTab("bookings");
  }

  const tabs = [
    { id: "overview", label: "Visão geral", icon: "dashboard" },
    { id: "calendar", label: "Disponibilidade", icon: "calendar" },
    { id: "bookings", label: "Reservas", icon: "ticket" },
    { id: "experiences", label: "Experiências", icon: "sparkles" },
    { id: "customers", label: "Clientes", icon: "users" },
    { id: "reports", label: "Relatórios", icon: "chart" },
  ] as const;

  return (
    <main className="workspace">
      <div className="workspace-head team-workspace-head">
        <div>
          <span className="eyebrow" style={{ color: "var(--pitaya-deep)" }}>SEU ESPAÇO DE TRABALHO</span>
          <h1>Operação AchaLá</h1>
          <p>Agenda, reservas, catálogo, clientes e relatórios em uma central de operação.</p>
        </div>
        <div className="team-account-card">
          <span className="team-account-avatar">EA</span>
          <span><strong>{identity.displayName}</strong><small>{identity.email}</small></span>
          <button type="button" onClick={onLogout} aria-label="Sair da área da equipe"><PngIcon name="logout" size={17} /><span>Sair</span></button>
        </div>
      </div>

      <div className="admin-shell">
        <div className="admin-workspace-nav">
          <div className="admin-workspace-brand">
            <Link className="admin-workspace-logo" href="/" aria-label="AchaLá, ir para o catálogo"><img src="/brand/logo-achala.png" alt="AchaLá" /></Link>
            <span className="admin-workspace-brand-copy"><small>ESPAÇO DA EQUIPE</small><strong>Central de operação</strong></span>
          </div>
          <nav className="admin-nav" aria-label="Módulos da gestão">
            {tabs.map((item) => (
              <button key={item.id} className={tab === item.id ? "active" : ""} type="button" aria-current={tab === item.id ? "page" : undefined} onClick={() => setTab(item.id)}>
                <span className="nav-icon"><PngIcon name={item.icon} size={18} /></span><span>{item.label}</span>
              </button>
            ))}
          </nav>
          <span className="admin-nav-status"><PngIcon name="shield-check" size={17} /> Gestão de agenda e reservas</span>
        </div>

        <div className="admin-main">
          {error && <div className="error-state" role="alert">{error}<button className="button ghost" type="button" onClick={() => void load()}>Tentar novamente</button></div>}
          {loading && !data && <div className="surface loading-state"><div><div className="spinner" /><span>Carregando calendário e indicadores…</span></div></div>}
          {!error && data && tab === "overview" && (
          <Overview data={data} range={range} setRange={setRange} onMetricAction={openFromMetric} onSelectDate={(selected) => { setDate(selected); setExperienceFilter("todas"); setTab("calendar"); }} />
          )}
          {!error && data && tab === "calendar" && (
            <CalendarManager data={data} date={date} setDate={setDate} loading={loading} onToggleDate={toggleDate} onUpdateSlot={updateSlot} busySlot={busySlot} experienceFilter={experienceFilter} setExperienceFilter={setExperienceFilter} />
          )}
          {!error && data && tab === "bookings" && (
            <BookingsManager data={data} range={range} setRange={setRange} search={bookingSearch} setSearch={setBookingSearch} statusFilter={statusFilter} setStatusFilter={setStatusFilter} onUpdate={updateBooking} busyBooking={busyBooking} />
          )}
          {!error && data && tab === "experiences" && (
            <ExperiencesManager data={data} busyExperience={busyExperience} onUpdate={updateExperience} onOpenCalendar={openExperienceCalendar} />
          )}
          {!error && data && tab === "customers" && (
            <CustomersManager data={data} search={customerSearch} setSearch={setCustomerSearch} onOpenReservations={openCustomerReservations} />
          )}
          {!error && data && tab === "reports" && (
            <ReportsManager data={data} range={range} setRange={setRange} onMetricAction={openFromMetric} onOpenExperienceCalendar={openExperienceCalendar} />
          )}
        </div>
      </div>
    </main>
  );
}

function RangeSwitch({ range, setRange }: { range: 7 | 30; setRange: (value: 7 | 30) => void }) {
  return (
    <div className="range-switch" aria-label="Período dos indicadores">
      <button type="button" className={range === 7 ? "active" : ""} onClick={() => setRange(7)}>7 dias</button>
      <button type="button" className={range === 30 ? "active" : ""} onClick={() => setRange(30)}>30 dias</button>
    </div>
  );
}

function Overview({ data, range, setRange, onMetricAction, onSelectDate }: {
  data: AdminData;
  range: 7 | 30;
  setRange: (value: 7 | 30) => void;
  onMetricAction: (tab: MetricDestination, status?: string) => void;
  onSelectDate: (date: string) => void;
}) {
  const metric = data.metrics;
  const cancelFill = `${Math.min(metric.cancellation_rate, 100)}%`;
  const occupancyLabel = `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(metric.occupancy)}%`;
  return (
    <>
      <div className="admin-title-row">
        <div><h2>Visão do período</h2><p>Indicadores de operação e ocupação futura.</p></div>
        <RangeSwitch range={range} setRange={setRange} />
      </div>
      <div className="metric-grid">
        <Metric icon="ticket" label="Reservas no período" value={metric.total_reservations} note={`${metric.confirmed} confirmadas · ${metric.requests} solicitadas`} tint="#f7e4ef" onClick={() => onMetricAction("bookings", "todas")} />
        <Metric icon="chart" label="Ocupação futura" value={occupancyLabel} note={`${metric.reserved_seats} de ${metric.total_capacity} vagas em horários abertos`} tint="#e4f1f3" onClick={() => onMetricAction("calendar")} />
        <Metric icon="ban" label="Cancelamentos" value={metric.cancellations} note={`${metric.cancellation_rate}% das reservas do período`} tint="#f9e9e7" onClick={() => onMetricAction("bookings", "cancelada")} />
        <Metric icon="calendar-clock" label="Aguardando confirmação" value={metric.requests} note="Solicitações que precisam de resposta" tint="#ebeafb" onClick={() => onMetricAction("bookings", "solicitada")} />
      </div>

      <div className="overview-operations-summary" aria-label="Indicadores complementares da operação">
        <div><span className="operation-summary-icon"><PngIcon name="users" size={20} /></span><span><small>Participantes no período</small><strong>{metric.total_participants}</strong><em>em {metric.total_reservations} reservas</em></span></div>
        <div><span className="operation-summary-icon teal"><PngIcon name="users" size={20} /></span><span><small>Clientes únicos</small><strong>{metric.unique_customers}</strong><em>com reserva no período</em></span></div>
        <div><span className="operation-summary-icon gold"><PngIcon name="calendar-check" size={20} /></span><span><small>Horários liberados</small><strong>{metric.open_slots}</strong><em>na janela futura</em></span></div>
        <div><span className="operation-summary-icon"><PngIcon name="ticket" size={20} /></span><span><small>Vagas disponíveis</small><strong>{metric.available_seats}</strong><em>de {metric.total_capacity} vagas futuras</em></span></div>
      </div>

      <div className="admin-panels">
        <section className="surface">
          <div className="panel-title">
            <div><h3>Ocupação dos próximos dias</h3><p>Participantes reservados sobre capacidade liberada.</p></div>
            <PngIcon name="chart" size={24} />
          </div>
          <div className="occupancy-chart" role="img" aria-label="Gráfico de ocupação dos próximos sete dias">
            {data.daily.map((day) => {
              const fill = day.capacity ? Math.round((day.booked_seats / day.capacity) * 100) : 0;
              return (
                <div className="chart-day" key={day.date}>
                  <small>{fill}%</small>
                  <div className="bar-track"><div className="bar-fill" style={{ height: `${Math.max(fill, day.capacity ? 3 : 0)}%` }} /></div>
                  <label>{formatWeekDate(day.date).replace(".", "")}</label>
                </div>
              );
            })}
          </div>
        </section>
        <section className="surface">
          <div className="panel-title"><div><h3>Visão das reservas</h3><p>Estados no período selecionado.</p></div><PngIcon name="sliders" size={22} /></div>
          <div className="cancel-visual">
            <div className="donut" style={{ "--fill": cancelFill } as CSSProperties} role="img" aria-label={`${metric.cancellation_rate}% das reservas foram canceladas`}>
              <div className="donut-inner"><strong>{metric.cancellation_rate}%</strong><span>canceladas</span></div>
            </div>
            <div className="legend">
              <Legend color="#276c50" label="Confirmadas" value={metric.confirmed} />
              <Legend color="#93601b" label="Solicitadas" value={metric.requests} />
              <Legend color="#c21874" label="Canceladas" value={metric.cancellations} />
              <Legend color="#565760" label="Não compareceu" value={metric.no_shows} />
            </div>
          </div>
        </section>
      </div>

      <section className="surface">
        <div className="panel-title"><div><h3>Próximas datas</h3><p>Resumo rápido das experiências abertas nos próximos 21 dias.</p></div><PngIcon name="calendar" size={22} /></div>
        <div className="date-rail">
          {data.dates.slice(0, 7).map((item) => (
            <button className="date-card" type="button" key={item.slot_date} onClick={() => onSelectDate(item.slot_date)} aria-label={`Abrir disponibilidade de ${formatFullDate(item.slot_date)}`}>
              <strong>{formatShortDate(item.slot_date)}</strong>
              <small>{item.open_slots}/{item.total_slots} horários abertos</small>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}

function Metric({ icon, label, value, note, tint, onClick }: { icon: "ticket" | "chart" | "ban" | "calendar-clock"; label: string; value: number | string; note: string; tint: string; onClick: () => void }) {
  return <button className="metric-card" type="button" onClick={onClick} style={{ "--metric-tint": tint } as CSSProperties}><span className="metric-icon"><PngIcon name={icon} size={24} /></span><span className="metric-label">{label}</span><strong>{value}</strong><small>{note}</small><span className="metric-hint">Ver detalhes</span></button>;
}

function Legend({ color, label, value }: { color: string; label: string; value: number }) {
  return <div className="legend-row"><span className="legend-label"><i className="legend-dot" style={{ "--dot-color": color } as CSSProperties} />{label}</span><strong>{value}</strong></div>;
}

function CalendarManager({
  data, date, setDate, loading, onToggleDate, onUpdateSlot, busySlot, experienceFilter, setExperienceFilter,
}: {
  data: AdminData;
  date: string;
  setDate: (value: string) => void;
  loading: boolean;
  onToggleDate: () => void;
  onUpdateSlot: (slot: Slot, change: { isOpen?: boolean; capacity?: number }) => void;
  busySlot: string;
  experienceFilter: string;
  setExperienceFilter: (value: string) => void;
}) {
  const day = data.dates.find((item) => item.slot_date === date);
  const openCount = day?.open_slots ?? 0;
  const openAll = !day || openCount < day.total_slots;
  const visibleSlots = data.slots.filter((slot) => experienceFilter === "todas" || slot.experience_id === experienceFilter);
  return (
    <>
      <div className="admin-title-row">
        <div><h2>Calendário de disponibilidade</h2><p>Abra ou bloqueie o dia, ajuste as vagas e veja a ocupação por horário.</p></div>
        <span className="admin-period-chip">Ajustes aplicados imediatamente</span>
      </div>
      <section className="surface">
        <div className="schedule-layout">
          <div>
            <span className="small-label">Escolha uma data</span>
            <div className="date-rail" style={{ flexDirection: "column", maxHeight: 520, overflowY: "auto", marginTop: 10 }}>
              {data.dates.map((item) => (
                <button className={`date-card ${date === item.slot_date ? "selected" : ""}`} type="button" key={item.slot_date} onClick={() => setDate(item.slot_date)}>
                  <strong>{formatFullDate(item.slot_date).replace(/ de /g, " ")}</strong>
                  <small>{item.open_slots}/{item.total_slots} abertos</small>
                </button>
              ))}
              {!data.dates.length && <p className="muted">Nenhuma data disponível nesta janela.</p>}
            </div>
          </div>
          <div>
            <div className="schedule-day-head">
              <div><span className="small-label">Agenda do dia</span><h3>{formatFullDate(date)}</h3></div>
              <button className="button secondary" type="button" onClick={onToggleDate} disabled={loading || !day}>
                <PngIcon name={openAll ? "check-circle" : "ban"} size={17} />{openAll ? "Abrir todos os horários" : "Fechar todos os horários"}
              </button>
            </div>
            <label className="calendar-filter">
              <span>Filtrar por experiência</span>
              <select value={experienceFilter} onChange={(event) => setExperienceFilter(event.target.value)}>
                <option value="todas">Todas as experiências</option>
                {data.experiences.map((experience) => <option key={experience.id} value={experience.id}>{experience.title}</option>)}
              </select>
            </label>
            <p className="muted" style={{ fontSize: 13, marginBottom: 15 }}>Fechar horários bloqueia novas reservas e mantém as confirmações já feitas.</p>
            {visibleSlots.length ? (
              <div className="slot-admin-grid">
                {visibleSlots.map((slot) => (
                  <AdminSlot key={slot.id} slot={slot} busy={busySlot === slot.id} onToggle={() => onUpdateSlot(slot, { isOpen: !slot.is_open })} onCapacity={(capacity) => onUpdateSlot(slot, { capacity })} />
                ))}
              </div>
            ) : (
              <div className="empty-state"><div className="empty-icon"><PngIcon name="calendar" size={27} /></div><h3>{experienceFilter === "todas" ? "Sem horários para esta data" : "Sem horários dessa experiência"}</h3><p>{experienceFilter === "todas" ? "Escolha outro dia nos próximos 21 dias para ajustar a disponibilidade." : "Escolha outra data ou veja todas as experiências."}</p></div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function AdminSlot({ slot, busy, onToggle, onCapacity }: { slot: Slot; busy: boolean; onToggle: () => void; onCapacity: (value: number) => void }) {
  return (
    <article className="admin-slot">
      <img className="slot-photo" src={slot.image_url} alt="" loading="lazy" />
      <div style={{ minWidth: 0 }}>
        <strong>{slot.time_label} · {slot.title}</strong>
        <small>{slot.booked_seats ?? 0} reservadas · {slot.available} vagas livres</small>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
          <span className="muted" style={{ fontSize: 11 }}>Capacidade</span>
          <div className="capacity-control">
            <button type="button" aria-label={`Diminuir capacidade de ${slot.title} às ${slot.time_label}`} disabled={busy || slot.capacity <= Math.max(1, slot.booked_seats ?? 0)} onClick={() => onCapacity(slot.capacity - 1)}><PngIcon name="minus" size={14} /></button>
            <strong>{slot.capacity}</strong>
            <button type="button" aria-label={`Aumentar capacidade de ${slot.title} às ${slot.time_label}`} disabled={busy || slot.capacity >= 40} onClick={() => onCapacity(slot.capacity + 1)}><PngIcon name="plus" size={14} /></button>
          </div>
        </div>
      </div>
      <button className={`switch ${slot.is_open ? "on" : ""}`} type="button" role="switch" aria-checked={Boolean(slot.is_open)} aria-label={`${slot.is_open ? "Fechar" : "Abrir"} ${slot.title} às ${slot.time_label}`} disabled={busy} onClick={onToggle} />
    </article>
  );
}

function BookingsManager({
  data, range, setRange, search, setSearch, statusFilter, setStatusFilter, onUpdate, busyBooking,
}: {
  data: AdminData;
  range: 7 | 30;
  setRange: (value: 7 | 30) => void;
  search: string;
  setSearch: (value: string) => void;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  onUpdate: (reservation: Reservation, status: string) => void;
  busyBooking: string;
}) {
  const list = useMemo(() => data.reservations.filter((reservation) => {
    const hasStatus = statusFilter === "todas" || reservation.status === statusFilter;
    const term = search.trim().toLowerCase();
    const hasText = !term || [reservation.code, reservation.full_name, reservation.title, reservation.customer_email].some((value) => value?.toLowerCase().includes(term));
    return hasStatus && hasText;
  }), [data, statusFilter, search]);

  return (
    <>
      <div className="admin-title-row">
        <div><h2>Reservas e solicitações</h2><p>Atualize estados e acompanhe as reservas da operação.</p></div>
        <RangeSwitch range={range} setRange={setRange} />
      </div>
      <section className="surface">
        <div className="admin-filter">
          <label className="sr-only" htmlFor="booking-search">Buscar reserva</label>
          <div style={{ position: "relative", minWidth: 220, flex: "1 1 260px" }}>
            <PngIcon name="search" size={18} className="admin-search-icon" />
            <input id="booking-search" placeholder="Buscar por código, pessoa ou experiência" value={search} onChange={(event) => setSearch(event.target.value)} style={{ width: "100%", paddingLeft: 36 }} />
          </div>
          <label className="sr-only" htmlFor="booking-status-filter">Filtrar por estado</label>
          <select id="booking-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="todas">Todos os estados</option>
            {statuses.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
          </select>
        </div>
        <div className="panel-title"><div><h3>{list.length} reserva{list.length === 1 ? "" : "s"} no período</h3><p>Use o seletor em cada cartão para atualizar o estado.</p></div><PngIcon name="sliders" size={22} /></div>
        {list.length ? (
          <div className="admin-bookings">
            {list.map((reservation) => (
              <article className="admin-booking" key={reservation.code}>
                <div style={{ display: "flex", gap: 12, minWidth: 0 }}>
                  <img className="mini-photo" src={reservation.image_url} alt="" loading="lazy" style={{ width: 66, height: 62 }} />
                  <div style={{ minWidth: 0 }}>
                    <h4>{reservation.title} <span className={`status ${reservation.status}`}>{statusLabel(reservation.status)}</span></h4>
                    <p><strong>{reservation.full_name}</strong> · {reservation.customer_email}</p>
                    <p>{formatFullDate(reservation.slot_date)} · {reservation.time_label} · {reservation.participants} participante{reservation.participants === 1 ? "" : "s"} · {reservation.code}</p>
                  </div>
                </div>
                <div><span className="small-label">Disponibilidade</span><p style={{ margin: "4px 0 0", fontSize: 13 }}>{reservation.is_past ? "Data passada" : "Próxima reserva"}</p></div>
                <div className="field">
                  <label className="sr-only" htmlFor={`status-${reservation.code}`}>Estado da reserva {reservation.code}</label>
                  <select id={`status-${reservation.code}`} value={reservation.status} disabled={busyBooking === reservation.code} onChange={(event) => onUpdate(reservation, event.target.value)}>
                    {statuses.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
                  </select>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state"><div className="empty-icon"><PngIcon name="search" size={27} /></div><h3>Nenhuma reserva com esses filtros</h3><p>Limpe a busca ou escolha outro estado para ver as reservas.</p></div>
        )}
      </section>
    </>
  );
}

type ExperienceTextDraft = Pick<AdminExperience, "title" | "category" | "tagline" | "description" | "location" | "rules"> & {
  duration_minutes: string;
};

function ExperiencesManager({
  data, busyExperience, onUpdate, onOpenCalendar,
}: {
  data: AdminData;
  busyExperience: string;
  onUpdate: (id: string, changes: Partial<AdminExperience>) => void;
  onOpenCalendar: (experience: AdminExperience) => void;
}) {
  const openSlots = data.experiences.reduce((sum, experience) => sum + experience.upcoming_open_slots, 0);
  const activeReservations = data.experiences.reduce((sum, experience) => sum + experience.upcoming_reservations, 0);
  return (
    <>
      <div className="admin-title-row">
        <div><h2>Experiências e catálogo</h2><p>Atualize as informações públicas e acompanhe a operação das próximas datas.</p></div>
        <span className="admin-period-chip">{data.experiences.length} experiências cadastradas</span>
      </div>
      <div className="operations-summary">
        <div><span className="operation-summary-icon"><PngIcon name="calendar-check" size={20} /></span><span><small>Horários abertos · 21 dias</small><strong>{openSlots}</strong></span></div>
        <div><span className="operation-summary-icon teal"><PngIcon name="ticket" size={20} /></span><span><small>Reservas ativas · 21 dias</small><strong>{activeReservations}</strong></span></div>
        <div><span className="operation-summary-icon gold"><PngIcon name="users" size={20} /></span><span><small>Participantes confirmados</small><strong>{data.experiences.reduce((sum, experience) => sum + experience.upcoming_reserved_seats, 0)}</strong></span></div>
      </div>
      <section className="experience-admin-grid" aria-label="Experiências cadastradas">
        {data.experiences.map((experience) => (
          <ExperienceAdminCard
            key={experience.id}
            experience={experience}
            busy={busyExperience === experience.id}
            onUpdate={onUpdate}
            onOpenCalendar={() => onOpenCalendar(experience)}
          />
        ))}
      </section>
      {!data.experiences.length && <div className="empty-state"><div className="empty-icon"><PngIcon name="sparkles" size={26} /></div><h3>Nenhuma experiência cadastrada</h3><p>As experiências do catálogo aparecerão aqui quando estiverem disponíveis.</p></div>}
    </>
  );
}

function ExperienceAdminCard({ experience, busy, onUpdate, onOpenCalendar }: {
  experience: AdminExperience;
  busy: boolean;
  onUpdate: (id: string, changes: Partial<AdminExperience>) => void;
  onOpenCalendar: () => void;
}) {
  const [draft, setDraft] = useState<ExperienceTextDraft>(() => ({
    title: experience.title,
    category: experience.category,
    tagline: experience.tagline,
    description: experience.description,
    location: experience.location,
    rules: experience.rules,
    duration_minutes: String(experience.duration_minutes),
  }));

  useEffect(() => {
    // Keep the editable form aligned with the latest server copy after updates.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft({
      title: experience.title,
      category: experience.category,
      tagline: experience.tagline,
      description: experience.description,
      location: experience.location,
      rules: experience.rules,
      duration_minutes: String(experience.duration_minutes),
    });
  }, [experience]);

  function updateDraft(field: keyof ExperienceTextDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onUpdate(experience.id, { ...draft, duration_minutes: Number(draft.duration_minutes) });
  }

  return (
    <article className="experience-admin-card">
      <div className="experience-admin-visual">
        <img src={experience.image_url} alt="" loading="lazy" />
        <span className="experience-category-chip">{experience.category}</span>
        {Boolean(experience.featured) && <span className="experience-featured-chip"><PngIcon name="sparkles" size={14} /> Em destaque</span>}
      </div>
      <div className="experience-admin-body">
        <div className="experience-admin-heading"><div><h3>{experience.title}</h3><p>{experience.tagline}</p></div><span className="experience-duration"><PngIcon name="clock" size={15} /> {experience.duration_minutes} min</span></div>
        <p className="experience-admin-description">{experience.description}</p>
        <div className="experience-admin-meta"><span><PngIcon name="map-pin" size={15} /> {experience.location}</span><span><PngIcon name="users" size={15} /> Até {experience.max_participants} pessoas</span></div>
        <div className="experience-admin-stats">
          <div><small>Horários abertos</small><strong>{experience.upcoming_open_slots}</strong></div>
          <div><small>Reservas ativas</small><strong>{experience.upcoming_reservations}</strong></div>
          <div><small>Vagas ocupadas</small><strong>{experience.upcoming_reserved_seats}</strong></div>
        </div>
        <div className="experience-admin-actions">
          <button className="button" type="button" onClick={onOpenCalendar}><PngIcon name="calendar" size={17} /> Gerenciar agenda</button>
          <button className="button secondary" type="button" disabled={busy} aria-pressed={Boolean(experience.featured)} onClick={() => onUpdate(experience.id, { featured: !Boolean(experience.featured) })}>
            <PngIcon name="sparkles" size={16} /> {experience.featured ? "Remover destaque" : "Destacar no catálogo"}
          </button>
        </div>
        <details className="experience-editor">
          <summary>Editar informações do catálogo</summary>
          <form onSubmit={save}>
            <label><span>Nome</span><input required minLength={3} maxLength={120} value={draft.title} onChange={(event) => updateDraft("title", event.target.value)} /></label>
            <div className="experience-edit-two-col">
              <label><span>Categoria</span><input required minLength={2} maxLength={60} value={draft.category} onChange={(event) => updateDraft("category", event.target.value)} /></label>
              <label><span>Local</span><input required minLength={2} maxLength={140} value={draft.location} onChange={(event) => updateDraft("location", event.target.value)} /></label>
            </div>
            <label><span>Chamada curta</span><input required minLength={3} maxLength={150} value={draft.tagline} onChange={(event) => updateDraft("tagline", event.target.value)} /></label>
            <label><span>Descrição</span><textarea required minLength={12} maxLength={1200} rows={3} value={draft.description} onChange={(event) => updateDraft("description", event.target.value)} /></label>
            <div className="experience-edit-two-col">
              <label><span>Duração (minutos)</span><input required type="number" min={15} max={1440} step={5} value={draft.duration_minutes} onChange={(event) => updateDraft("duration_minutes", event.target.value)} /></label>
              <label><span>Orientações</span><textarea required minLength={2} maxLength={900} rows={2} value={draft.rules} onChange={(event) => updateDraft("rules", event.target.value)} /></label>
            </div>
            <button className="button" type="submit" disabled={busy}>{busy ? "Salvando…" : "Salvar informações"}</button>
          </form>
        </details>
      </div>
    </article>
  );
}

function CustomersManager({ data, search, setSearch, onOpenReservations }: {
  data: AdminData;
  search: string;
  setSearch: (value: string) => void;
  onOpenReservations: (customer: AdminCustomer) => void;
}) {
  const customers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return data.customers.filter((customer) => !query || `${customer.full_name} ${customer.email}`.toLowerCase().includes(query));
  }, [data.customers, search]);
  const returning = data.customers.filter((customer) => customer.total_reservations > 1).length;
  const upcoming = data.customers.filter((customer) => Boolean(customer.next_reservation_date)).length;

  return (
    <>
      <div className="admin-title-row">
        <div><h2>Clientes e relacionamento</h2><p>Consulte histórico de reservas, recorrência e próximos atendimentos.</p></div>
        <span className="admin-period-chip">{data.customers.length} clientes</span>
      </div>
      <div className="operations-summary">
        <div><span className="operation-summary-icon"><PngIcon name="users" size={20} /></span><span><small>Clientes cadastrados</small><strong>{data.customers.length}</strong></span></div>
        <div><span className="operation-summary-icon teal"><PngIcon name="calendar-check" size={20} /></span><span><small>Com próxima reserva</small><strong>{upcoming}</strong></span></div>
        <div><span className="operation-summary-icon gold"><PngIcon name="sparkles" size={20} /></span><span><small>Clientes recorrentes</small><strong>{returning}</strong></span></div>
      </div>
      <section className="surface customer-manager-surface">
        <div className="admin-filter">
          <label className="sr-only" htmlFor="customer-search">Buscar cliente</label>
          <div className="admin-search-field"><PngIcon name="search" size={18} className="admin-search-icon" /><input id="customer-search" placeholder="Buscar por nome ou e-mail" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        </div>
        {customers.length ? (
          <div className="customer-admin-grid">
            {customers.map((customer) => (
              <article className="customer-admin-card" key={customer.email}>
                <div className="customer-admin-heading"><span className="customer-admin-avatar">{customer.full_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "C"}</span><span><strong>{customer.full_name}</strong><small>{customer.email}</small></span></div>
                <div className="customer-admin-stats">
                  <div><small>Reservas</small><strong>{customer.total_reservations}</strong></div>
                  <div><small>Ativas</small><strong>{customer.active_reservations}</strong></div>
                  <div><small>Concluídas</small><strong>{customer.completed_reservations}</strong></div>
                </div>
                <div className="customer-admin-dates">
                  <span><small>Reserva passada</small><strong>{customer.last_reservation_date ? formatFullDate(customer.last_reservation_date) : "Sem reserva passada"}</strong></span>
                  <span><small>Próxima reserva</small><strong>{customer.next_reservation_date ? formatFullDate(customer.next_reservation_date) : "Sem reserva futura"}</strong></span>
                </div>
                <div className="customer-admin-actions"><a className="button secondary" href={`mailto:${customer.email}`}>Contatar por e-mail</a><button className="button" type="button" onClick={() => onOpenReservations(customer)}>Ver reservas</button></div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state"><div className="empty-icon"><PngIcon name="users" size={26} /></div><h3>Nenhum cliente encontrado</h3><p>Altere o nome ou e-mail da busca para consultar o cadastro.</p></div>
        )}
      </section>
    </>
  );
}

function ReportsManager({ data, range, setRange, onMetricAction, onOpenExperienceCalendar }: {
  data: AdminData;
  range: 7 | 30;
  setRange: (value: 7 | 30) => void;
  onMetricAction: (tab: MetricDestination, status?: string) => void;
  onOpenExperienceCalendar: (experience: AdminExperience) => void;
}) {
  function exportCsv() {
    const headings = ["Código", "Cliente", "E-mail", "Experiência", "Data", "Horário", "Participantes", "Estado"];
    const rows = data.reservations.map((reservation) => [
      reservation.code,
      reservation.full_name,
      reservation.customer_email,
      reservation.title,
      reservation.slot_date,
      reservation.time_label,
      String(reservation.participants),
      statusLabel(reservation.status),
    ]);
    const csvCell = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const content = [headings, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
    const blob = new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `achala-reservas-${range}-dias-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const metric = data.metrics;
  const percent = (value: number) => metric.total_reservations ? Math.round((value / metric.total_reservations) * 100) : 0;
  const topExperiences = [...data.experiences]
    .sort((left, right) => right.upcoming_reservations - left.upcoming_reservations || right.upcoming_reserved_seats - left.upcoming_reserved_seats)
    .slice(0, 4);
  const maxUpcomingReservations = Math.max(1, ...topExperiences.map((experience) => experience.upcoming_reservations));
  return (
    <>
      <div className="admin-title-row">
        <div><h2>Relatórios da operação</h2><p>Indicadores do período, ocupação futura e exportação das reservas.</p></div>
        <RangeSwitch range={range} setRange={setRange} />
      </div>
      <div className="report-kpi-grid">
        <button type="button" onClick={() => onMetricAction("bookings", "todas")}><small>Reservas no período</small><strong>{metric.total_reservations}</strong><span>Ver reservas</span></button>
        <button type="button" onClick={() => onMetricAction("bookings", "solicitada")}><small>Aguardando confirmação</small><strong>{metric.requests}</strong><span>Tratar solicitações</span></button>
        <button type="button" onClick={() => onMetricAction("calendar")}><small>Ocupação futura</small><strong>{new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(metric.occupancy)}%</strong><span>{metric.reserved_seats} de {metric.total_capacity} vagas</span></button>
        <button type="button" onClick={() => onMetricAction("bookings", "cancelada")}><small>Cancelamentos</small><strong>{metric.cancellations}</strong><span>{metric.cancellation_rate}% das reservas</span></button>
        <button type="button" onClick={() => onMetricAction("bookings", "todas")}><small>Participantes</small><strong>{metric.total_participants}</strong><span>Em reservas no período</span></button>
        <button type="button" onClick={() => onMetricAction("customers")}><small>Clientes únicos</small><strong>{metric.unique_customers}</strong><span>Consultar carteira</span></button>
        <button type="button" onClick={() => onMetricAction("bookings", "concluida")}><small>Experiências concluídas</small><strong>{metric.completed}</strong><span>{metric.attendance_rate}% de comparecimento</span></button>
        <button type="button" onClick={() => onMetricAction("bookings", "nao_compareceu")}><small>Não compareceu</small><strong>{metric.no_shows}</strong><span>{metric.no_show_rate}% dos resultados finalizados</span></button>
      </div>
      <div className="report-insight-grid">
        <section className="surface report-insight-panel">
          <div className="panel-title"><div><h3>Experiências com maior procura</h3><p>Reservas ativas nos próximos 21 dias.</p></div><PngIcon name="sparkles" size={22} /></div>
          <div className="report-demand-list">
            {topExperiences.map((experience) => (
              <button className="report-demand-row" key={experience.id} type="button" onClick={() => onOpenExperienceCalendar(experience)}>
                <img src={experience.image_url} alt="" loading="lazy" />
                <span className="report-demand-copy"><strong>{experience.title}</strong><small>{experience.upcoming_reservations} reservas · {experience.upcoming_reserved_seats} participantes</small><i><b style={{ width: `${Math.round((experience.upcoming_reservations / maxUpcomingReservations) * 100)}%` }} /></i></span>
                <span className="report-demand-open">{experience.upcoming_open_slots}<small>horários<br />abertos</small></span>
              </button>
            ))}
            {!topExperiences.length && <div className="empty-state"><h3>Sem experiências cadastradas</h3><p>As experiências aparecerão aqui quando forem adicionadas ao catálogo.</p></div>}
          </div>
        </section>
        <section className="surface report-insight-panel">
          <div className="panel-title"><div><h3>Indicadores de atendimento</h3><p>Conversão e comparecimento do período.</p></div><PngIcon name="chart" size={22} /></div>
          <div className="report-rate-list">
            {[
              { label: "Confirmação", value: metric.confirmation_rate, detail: `${metric.confirmed} confirmadas de ${metric.active_reservations} reservas ativas`, color: "#c21874" },
              { label: "Comparecimento", value: metric.attendance_rate, detail: `${metric.completed} concluídas entre ${metric.completed + metric.no_shows} finalizadas`, color: "#276c50" },
              { label: "Taxa de falta", value: metric.no_show_rate, detail: `${metric.no_shows} ausências registradas`, color: "#93601b" },
            ].map((item) => (
              <div className="report-rate-row" key={item.label}>
                <span><strong>{item.label}</strong><small>{item.detail}</small></span><b>{item.value}%</b>
                <i><em style={{ width: `${item.value}%`, background: item.color }} /></i>
              </div>
            ))}
          </div>
          <div className="report-future-capacity"><span><small>Agenda futura · {metric.open_slots} horários liberados</small><strong>{metric.available_seats} vagas livres</strong></span><button className="button secondary" type="button" onClick={() => onMetricAction("calendar")}>Ver agenda</button></div>
        </section>
      </div>
      <div className="admin-panels report-charts">
        <section className="surface">
          <div className="panel-title"><div><h3>Ocupação diária</h3><p>Reservas ativas sobre as vagas abertas nos próximos sete dias.</p></div><PngIcon name="chart" size={23} /></div>
          <div className="occupancy-chart" role="img" aria-label="Gráfico de ocupação diária para os próximos sete dias">
            {data.daily.map((day) => {
              const fill = day.capacity ? Math.min(100, Math.round((day.booked_seats / day.capacity) * 100)) : 0;
              return <div className="chart-day" key={day.date}><small>{fill}%</small><div className="bar-track"><div className="bar-fill" style={{ height: `${Math.max(fill, day.capacity ? 3 : 0)}%` }} /></div><label>{formatWeekDate(day.date).replace(".", "")}</label></div>;
            })}
          </div>
        </section>
        <section className="surface">
          <div className="panel-title"><div><h3>Distribuição dos estados</h3><p>Reservas registradas no período selecionado.</p></div><PngIcon name="sliders" size={22} /></div>
          <div className="report-status-list">
            {[
              { label: "Solicitadas", value: metric.requests, status: "solicitada", color: "#93601b" },
              { label: "Confirmadas", value: metric.confirmed, status: "confirmada", color: "#276c50" },
              { label: "Concluídas", value: metric.completed, status: "concluida", color: "#565760" },
              { label: "Canceladas", value: metric.cancellations, status: "cancelada", color: "#c21874" },
              { label: "Não compareceu", value: metric.no_shows, status: "nao_compareceu", color: "#8c5368" },
            ].map((item) => (
              <button key={item.status} type="button" onClick={() => onMetricAction("bookings", item.status)}>
                <span className="report-status-label"><i className="legend-dot" style={{ "--dot-color": item.color } as CSSProperties} />{item.label}</span><span className="report-status-track"><i style={{ width: `${percent(item.value)}%`, background: item.color }} /></span><strong>{item.value}</strong>
              </button>
            ))}
          </div>
        </section>
      </div>
      <section className="surface report-export-card">
        <div><span className="report-export-icon"><PngIcon name="chart" size={22} /></span><div><h3>Exportar reservas</h3><p>{data.reservations.length} registro{data.reservations.length === 1 ? "" : "s"} carregado{data.reservations.length === 1 ? "" : "s"}{metric.total_reservations > data.reservations.length ? ` de ${metric.total_reservations} no indicador; o arquivo inclui os 500 registros mais recentes da janela.` : " no arquivo do período selecionado."}</p></div></div>
        <button className="button" type="button" onClick={exportCsv} disabled={!data.reservations.length}><PngIcon name="chart" size={16} /> Baixar CSV</button>
      </section>
    </>
  );
}
