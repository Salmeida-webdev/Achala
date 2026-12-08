"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CustomerIdentity } from "./access-screen";
import PngIcon from "./png-icon";
import type { Reservation } from "./types";
import { requestJson, durationLabel, formatFullDate, statusLabel } from "./utils";

type Props = {
  identity: CustomerIdentity;
  refreshToken: number;
  onReschedule: (reservation: Reservation) => void;
  onLogout: () => void;
  notify: (message: string, kind?: "error") => void;
};

type ReservationFilter = "all" | "upcoming" | "completed" | "cancelled";

function isUpcoming(reservation: Reservation) {
  return reservation.is_upcoming === true;
}

export default function CustomerArea({ identity, refreshToken, onReschedule, onLogout, notify }: Props) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [lookupError, setLookupError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyCode, setBusyCode] = useState("");
  const [confirmCancel, setConfirmCancel] = useState("");
  const [filter, setFilter] = useState<ReservationFilter>("all");
  const [search, setSearch] = useState("");
  const [copiedCode, setCopiedCode] = useState("");

  const loadReservations = useCallback(async () => {
    setLoading(true);
    setLookupError("");
    try {
      const query = new URLSearchParams({ code: identity.code, email: identity.email });
      const result = await requestJson<{ reservations: Reservation[] }>(`/api/reservations?${query.toString()}`);
      setReservations(result.reservations);
    } catch (error) {
      setReservations([]);
      setLookupError(error instanceof Error ? error.message : "Não foi possível carregar suas reservas.");
    } finally {
      setLoading(false);
    }
  }, [identity.code, identity.email]);

  useEffect(() => {
    // Refreshing this panel must begin from the current reservation identity.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadReservations();
  }, [loadReservations, refreshToken]);

  async function cancelReservation(reservation: Reservation) {
    if (confirmCancel !== reservation.code) {
      setConfirmCancel(reservation.code);
      return;
    }
    setBusyCode(reservation.code);
    try {
      await requestJson("/api/reservations", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: reservation.code, email: identity.email, action: "cancel" }),
      });
      notify("Reserva cancelada. As vagas voltaram ao calendário.");
      await loadReservations();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Não foi possível cancelar.", "error");
    } finally {
      setBusyCode("");
      setConfirmCancel("");
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode((current) => current === code ? "" : current), 1600);
    } catch {
      notify("Não consegui copiar o código neste navegador.", "error");
    }
  }

  const orderedReservations = useMemo(() => {
    return [...reservations].sort((left, right) => {
      const leftFuture = left.is_upcoming === true;
      const rightFuture = right.is_upcoming === true;
      if (leftFuture !== rightFuture) return leftFuture ? -1 : 1;
      return leftFuture
        ? Date.parse(left.starts_at) - Date.parse(right.starts_at)
        : Date.parse(right.starts_at) - Date.parse(left.starts_at);
    });
  }, [reservations]);
  const upcomingReservations = orderedReservations.filter(isUpcoming);
  const upcoming = upcomingReservations.length;
  const completed = reservations.filter((item) => item.status === "concluida").length;
  const cancelled = reservations.filter((item) => item.status === "cancelada").length;
  const firstName = identity.displayName.trim().split(/\s+/)[0] || "por aqui";
  const nextReservation = upcomingReservations[0];
  const filteredReservations = useMemo(() => orderedReservations.filter((reservation) => {
    const matchesFilter = filter === "all"
      || (filter === "upcoming" && isUpcoming(reservation))
      || (filter === "completed" && reservation.status === "concluida")
      || (filter === "cancelled" && reservation.status === "cancelada");
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [reservation.code, reservation.title, reservation.location, reservation.status]
      .some((value) => value?.toLowerCase().includes(term));
    return matchesFilter && matchesSearch;
  }), [orderedReservations, filter, search]);

  const filterItems: { id: ReservationFilter; label: string; count: number }[] = [
    { id: "all", label: "Todas", count: reservations.length },
    { id: "upcoming", label: "Próximas", count: upcoming },
    { id: "completed", label: "Concluídas", count: completed },
    { id: "cancelled", label: "Canceladas", count: cancelled },
  ];

  function goToBookings(nextFilter: ReservationFilter) {
    setFilter(nextFilter);
    document.getElementById("customer-bookings")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <main className="workspace customer-dashboard">
      <div className="customer-welcome">
        <div className="customer-welcome-copy">
          <span className="eyebrow">SUA AGENDA ACHA LÁ</span>
          <h1>Olá, {firstName}.</h1>
          <p>Seu próximo momento já tem espaço. Acompanhe suas reservas e encontre experiências para viver.</p>
        </div>
        <div className="customer-account-card">
          <span className="customer-avatar" aria-hidden="true">{firstName.slice(0, 1).toUpperCase()}</span>
          <span className="customer-account-text"><strong>{identity.displayName}</strong><small>{identity.email}</small></span>
          <button className="account-logout" type="button" onClick={onLogout}><PngIcon name="logout" size={17} /><span>Sair</span></button>
        </div>
      </div>

      {!loading && !lookupError && (
        <div className="customer-summary" aria-label="Resumo das reservas">
          <button className="customer-summary-card upcoming" type="button" aria-pressed={filter === "upcoming"} onClick={() => goToBookings("upcoming")}>
            <span className="customer-summary-icon"><PngIcon name="calendar-check" size={23} /></span>
            <span><small>Próximas experiências</small><strong>{upcoming}</strong></span>
            <i>{upcoming === 1 ? "experiência agendada" : "experiências agendadas"}</i>
          </button>
          <button className="customer-summary-card completed" type="button" aria-pressed={filter === "completed"} onClick={() => goToBookings("completed")}>
            <span className="customer-summary-icon"><PngIcon name="check-circle" size={23} /></span>
            <span><small>Experiências concluídas</small><strong>{completed}</strong></span>
            <i>momentos vividos</i>
          </button>
          <button className="customer-summary-card total" type="button" aria-pressed={filter === "all"} onClick={() => goToBookings("all")}>
            <span className="customer-summary-icon"><PngIcon name="ticket" size={23} /></span>
            <span><small>Total no seu histórico</small><strong>{reservations.length}</strong></span>
            <i>reservas no histórico</i>
          </button>
        </div>
      )}

      {loading && <div className="loading-state customer-loading" role="status"><div><div className="spinner" /><span>Organizando sua agenda…</span></div></div>}
      {lookupError && <div className="error-state customer-error" role="alert"><strong>Não foi possível abrir sua agenda</strong><p>{lookupError}</p><button className="button secondary" type="button" onClick={() => void loadReservations()}>Tentar novamente</button></div>}

      {!loading && !lookupError && (
        <>
          <section className={`customer-next-card ${nextReservation ? "has-next" : "is-empty"}`} aria-label="Sua próxima experiência">
            <span className="customer-next-icon"><PngIcon name={nextReservation ? "calendar-clock" : "sparkles"} size={26} /></span>
            <div className="customer-next-copy">
              <span className="customer-next-label">{nextReservation ? "SEU PRÓXIMO MOMENTO" : "SEU PRÓXIMO MOMENTO COMEÇA AQUI"}</span>
              <strong>{nextReservation ? nextReservation.title : "Descubra um lugar novo para chamar de seu"}</strong>
              <small>{nextReservation ? `${formatFullDate(nextReservation.slot_date)} · ${nextReservation.time_label} · ${nextReservation.participants} participante${nextReservation.participants === 1 ? "" : "s"}` : "Experiências locais, gente boa e novas histórias."}</small>
            </div>
            {nextReservation ? (
              <button className="customer-next-action" type="button" onClick={() => goToBookings("upcoming")}>Ver reserva <PngIcon name="arrow-right" size={17} /></button>
            ) : <Link className="customer-next-action" href="/#catalog">Explorar experiências</Link>}
          </section>

          <section className="customer-booking-section" id="customer-bookings" aria-label="Reservas e experiências">
            <div className="customer-section-heading">
              <div><span className="small-label">SUA AGENDA</span><h2>Reservas e experiências</h2><p>Encontre os detalhes e acompanhe o que vem pela frente.</p></div>
              <span className="customer-count"><span /> {filteredReservations.length} de {reservations.length} registro{reservations.length === 1 ? "" : "s"}</span>
            </div>

            <div className="customer-tools">
              <div className="customer-filter-tabs" role="tablist" aria-label="Filtrar reservas">
                {filterItems.map((item) => (
                  <button key={item.id} type="button" role="tab" aria-selected={filter === item.id} className={filter === item.id ? "active" : ""} onClick={() => setFilter(item.id)}>
                    {item.label}<span>{item.count}</span>
                  </button>
                ))}
              </div>
              <label className="customer-search">
                <PngIcon name="search" size={18} />
                <span className="sr-only">Buscar por experiência, local ou código</span>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar experiência ou código" />
                {search && <button type="button" aria-label="Limpar busca" onClick={() => setSearch("")}>×</button>}
              </label>
            </div>

            {filteredReservations.length ? (
              <div className="customer-booking-list">
                {filteredReservations.map((reservation) => {
                  const pending = confirmCancel === reservation.code;
                  const next = isUpcoming(reservation);
                  return (
                    <article className={`customer-booking ${next ? "is-upcoming" : ""}`} key={reservation.code}>
                      <div className="customer-booking-image"><img className="mini-photo" src={reservation.image_url} alt={`Imagem de ${reservation.title}`} loading="lazy" /><span>{next ? "PRÓXIMA EXPERIÊNCIA" : statusLabel(reservation.status).toUpperCase()}</span></div>
                      <div className="customer-booking-details">
                        <div className="customer-booking-title"><div><h3>{reservation.title}</h3><span className={`status ${reservation.status}`}>{statusLabel(reservation.status)}</span></div></div>
                        <div className="customer-booking-info">
                          <span><PngIcon name="calendar-clock" size={17} />{formatFullDate(reservation.slot_date)} · {reservation.time_label}</span>
                          <span><PngIcon name="users" size={17} />{reservation.participants} pessoa{reservation.participants === 1 ? "" : "s"} · {durationLabel(reservation.duration_minutes)}</span>
                          <button className="customer-code-copy" type="button" onClick={() => void copyCode(reservation.code)} aria-label={`Copiar código ${reservation.code}`}><PngIcon name={copiedCode === reservation.code ? "check-circle" : "copy"} size={16} />Código <strong>{copiedCode === reservation.code ? "Copiado" : reservation.code}</strong></button>
                        </div>
                        <p className="customer-location"><PngIcon name="map-pin" size={15} />{reservation.location}</p>
                      </div>
                      <div className="customer-booking-actions">
                        {pending ? (
                          <div className="cancel-confirm">
                            <span>Cancelar esta reserva?</span>
                            <button className="button danger-button" type="button" disabled={busyCode === reservation.code} onClick={() => void cancelReservation(reservation)}>{busyCode === reservation.code ? "Cancelando…" : "Confirmar cancelamento"}</button>
                            <button className="text-button" type="button" onClick={() => setConfirmCancel("")}>Manter reserva</button>
                          </div>
                        ) : (
                          <>
                            {reservation.can_reschedule && <button className="button secondary" type="button" onClick={() => onReschedule(reservation)}><PngIcon name="clock" size={17} /> Reagendar</button>}
                            {reservation.can_cancel && <button className="text-button cancel-link" type="button" onClick={() => setConfirmCancel(reservation.code)}>Cancelar reserva</button>}
                            {!reservation.can_cancel && !reservation.can_reschedule && <span className="customer-action-note"><PngIcon name="shield-check" size={16} />Ações indisponíveis para este estado ou prazo.</span>}
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state customer-empty"><div className="empty-icon"><PngIcon name="search" size={27} /></div><h3>{reservations.length ? "Nenhuma reserva encontrada" : "Sua agenda está livre"}</h3><p>{reservations.length ? "Ajuste a busca ou escolha outro filtro para encontrar sua reserva." : "Quando você reservar uma experiência, ela aparecerá aqui."}</p>{(search || filter !== "all") && <button className="button secondary" type="button" onClick={() => { setSearch(""); setFilter("all"); }}>Limpar busca e filtros</button>}</div>
            )}
          </section>

          <aside className="customer-rules-strip">
            <span className="rules-strip-icon"><PngIcon name="shield-check" size={22} /></span>
            <div><strong>Regras simples, sem surpresa</strong><p>Cancelamento até 24h antes · 1 reagendamento até 12h antes · vagas atualizadas no calendário</p></div>
          </aside>
        </>
      )}
    </main>
  );
}
