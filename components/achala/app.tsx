"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowUpRight, CalendarDays, Check, ChevronLeft, ChevronRight,
  Clock3, Compass, Heart, MapPin, Menu, Search, ShieldCheck, Sparkles,
  Users, X,
} from "lucide-react";
import AccessScreen, { type AccessIdentity, type AccessRole, type CustomerIdentity, type TeamIdentity } from "./access-screen";
import CustomerArea from "./customer-area";
import TeamPanel from "./team-panel";
import type { Experience, Reservation, Slot } from "./types";
import { requestJson, clamp, dateFromKey, durationLabel, formatFullDate, localDateKey, monthName } from "./utils";

type View = "explore" | "access" | "customer" | "team";
type Toast = { id: number; message: string; kind?: "error" };
type AppProps = { initialView?: View; initialAccessRole?: AccessRole; initialDate?: string };

export default function AchaLaApp({ initialView = "explore", initialAccessRole = "customer", initialDate }: AppProps) {
  const router = useRouter();
  const [view, setView] = useState<View>(initialView);
  const [accessRole, setAccessRole] = useState<AccessRole>(initialAccessRole);
  const [customerIdentity, setCustomerIdentity] = useState<CustomerIdentity | null>(null);
  const [teamIdentity, setTeamIdentity] = useState<TeamIdentity | null>(null);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [searchText, setSearchText] = useState("");
  const [category, setCategory] = useState("Todas");
  const [searchDate, setSearchDate] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [customerRefresh, setCustomerRefresh] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);

  const [modalExperience, setModalExperience] = useState<Experience | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<Reservation | null>(null);
  const [modalSlots, setModalSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [modalError, setModalError] = useState("");
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [participants, setParticipants] = useState(1);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<Reservation | null>(null);

  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadExperiences = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await requestJson<{ experiences: Experience[] }>("/api/catalog");
      setExperiences(response.experiences);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "O catálogo não respondeu.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // The request callback owns the loading and error state for the catalog.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadExperiences();
  }, [loadExperiences]);

  useEffect(() => {
    let cancelled = false;
    void requestJson<{ member: { displayName: string; email: string } | null }>("/api/auth")
      .then((result) => {
        if (cancelled) return;
        if (result.member) {
          setTeamIdentity({ role: "team", displayName: result.member.displayName, email: result.member.email });
          if (initialView === "access" && initialAccessRole === "team") {
            setAccessRole("team");
            setView("team");
          }
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [initialView, initialAccessRole]);

  const notify = useCallback((message: string, kind?: "error") => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, kind });
    toastTimerRef.current = setTimeout(() => setToast(null), 4200);
  }, []);

  const filteredExperiences = useMemo(() => {
    const term = searchText.trim().toLowerCase();
    return experiences.filter((experience) => {
      const matchesTerm = !term || [experience.title, experience.category, experience.tagline, experience.location].some((text) => text.toLowerCase().includes(term));
      const matchesCategory = category === "Todas" || experience.category === category;
      return matchesTerm && matchesCategory;
    });
  }, [experiences, searchText, category]);

  const handleLogin = (identity: AccessIdentity) => {
    setAccessRole(identity.role);
    if (identity.role === "customer") setCustomerIdentity(identity);
    else setTeamIdentity(identity);
    setView(identity.role === "customer" ? "customer" : "team");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleTeamLogout = async () => {
    try {
      await requestJson("/api/auth", { method: "DELETE" });
      setTeamIdentity(null);
      setAccessRole("team");
      setView("access");
      notify("Você saiu da área da equipe.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Não foi possível encerrar o acesso.", "error");
    }
  };

  const handleCustomerLogout = () => {
    setCustomerIdentity(null);
    setAccessRole("customer");
    setView("access");
  };

  const openBooking = async (experience: Experience, target: Reservation | null = null) => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setModalExperience(experience);
    setRescheduleTarget(target);
    setModalSlots([]);
    setSlotsLoading(true);
    setModalError("");
    setConfirmation(null);
    setParticipants(target?.participants ?? 1);
    setGuestName(target?.full_name ?? "");
    setGuestEmail(target?.customer_email ?? "");
    setSelectedSlotId("");
    setSelectedDate("");
    try {
      const response = await requestJson<{ slots: Slot[] }>(`/api/slots?experienceId=${encodeURIComponent(experience.id)}`);
      const slots = response.slots;
      setModalSlots(slots);
      const preferred = searchDate && slots.some((slot) => slot.slot_date === searchDate && Boolean(slot.is_open) && slot.available >= (target?.participants ?? 1))
        ? searchDate
        : "";
      const first = slots.find((slot) => Boolean(slot.is_open) && slot.available >= (target?.participants ?? 1) && slot.id !== target?.slot_id);
      const initialDate = preferred || first?.slot_date || slots[0]?.slot_date || localDateKey(new Date());
      const initialSlot = slots.find((slot) => slot.slot_date === initialDate && Boolean(slot.is_open) && slot.available >= (target?.participants ?? 1) && slot.id !== target?.slot_id);
      setSelectedDate(initialDate);
      setSelectedSlotId(initialSlot?.id ?? "");
      setCalendarMonth(dateFromKey(initialDate));
    } catch (error) {
      setModalError(error instanceof Error ? error.message : "Não consegui buscar os horários.");
    } finally {
      setSlotsLoading(false);
    }
  };

  const closeBooking = () => {
    setModalExperience(null);
    setRescheduleTarget(null);
    setConfirmation(null);
    setModalError("");
    window.setTimeout(() => previousFocusRef.current?.focus(), 0);
  };

  useEffect(() => {
    if (!modalExperience) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.setTimeout(() => closeButtonRef.current?.focus(), 0);
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeBooking();
      }
      if (event.key === "Tab" && modalRef.current) {
        const focusable = Array.from(modalRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"));
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
    // The modal intentionally owns its keyboard and focus lifecycle.
  }, [modalExperience]);

  const submitBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const slot = modalSlots.find((item) => item.id === selectedSlotId);
    if (!modalExperience || !slot) {
      setModalError("Escolha uma data e um horário com vagas disponíveis.");
      return;
    }
    if (participants > slot.available) {
      setModalError("O número de participantes ultrapassa as vagas livres deste horário.");
      return;
    }
    setBookingBusy(true);
    setModalError("");
    try {
      let result: { reservation: Reservation };
      if (rescheduleTarget) {
        result = await requestJson<{ reservation: Reservation }>("/api/reservations", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "reschedule", code: rescheduleTarget.code, email: guestEmail, targetSlotId: slot.id }),
        });
        notify("Reagendamento concluído. A nova vaga já está garantida.");
        setCustomerRefresh((value) => value + 1);
      } else {
        result = await requestJson<{ reservation: Reservation }>("/api/reservations", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ slotId: slot.id, participants, name: guestName, email: guestEmail }),
        });
        notify("Reserva confirmada.");
      }
      setConfirmation(result.reservation);
    } catch (error) {
      setModalError(error instanceof Error ? error.message : "Não foi possível confirmar esta reserva.");
      if (error instanceof Error && error.message.toLowerCase().includes("vagas")) {
        void refreshModalSlots(modalExperience.id);
      }
    } finally {
      setBookingBusy(false);
    }
  };

  const refreshModalSlots = async (experienceId: string) => {
    try {
      const result = await requestJson<{ slots: Slot[] }>(`/api/slots?experienceId=${encodeURIComponent(experienceId)}`);
      setModalSlots(result.slots);
    } catch { /* O erro da tentativa atual continua visível no formulário. */ }
  };

  const calendarData = useMemo(() => {
    if (!selectedDate) return { cells: [] as Array<string | null>, dateKeys: new Set<string>() };
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();
    const cells: Array<string | null> = Array.from({ length: firstDay }, () => null);
    for (let day = 1; day <= days; day += 1) cells.push(localDateKey(new Date(year, month, day, 12)));
    const dateKeys = new Set(modalSlots.filter((slot) => Boolean(slot.is_open) && slot.available > 0).map((slot) => slot.slot_date));
    return { cells, dateKeys };
  }, [calendarMonth, modalSlots, selectedDate]);

  const categories = useMemo(() => ["Todas", ...new Set(experiences.map((experience) => experience.category))], [experiences]);
  const selectedSlot = modalSlots.find((slot) => slot.id === selectedSlotId);
  const selectedDaySlots = modalSlots.filter((slot) => slot.slot_date === selectedDate);
  const earliestMonth = modalSlots.length ? dateFromKey(modalSlots[0].slot_date) : new Date();
  const latestMonth = modalSlots.length ? dateFromKey(modalSlots[modalSlots.length - 1].slot_date) : new Date();
  const prevAllowed = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1) > new Date(earliestMonth.getFullYear(), earliestMonth.getMonth(), 1);
  const nextAllowed = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1) < new Date(latestMonth.getFullYear(), latestMonth.getMonth(), 1);

  return (
    <div className={`page ${view === "explore" ? "page-explore" : ""} ${view === "access" ? "page-access" : ""}`}>
      {view !== "access" && view !== "team" && <SiteHeader view={view} accessRole={accessRole} menuOpen={menuOpen} setMenuOpen={setMenuOpen} />}
      {view === "explore" && (
        <ExploreView
          experiences={filteredExperiences}
          categories={categories}
          category={category}
          setCategory={setCategory}
          searchText={searchText}
          setSearchText={setSearchText}
          searchDate={searchDate}
          setSearchDate={setSearchDate}
          loading={loading}
          error={loadError}
          reload={loadExperiences}
          favorites={favorites}
          setFavorites={setFavorites}
          onOpen={openBooking}
        />
      )}
      {view === "access" && <AccessScreen initialRole={accessRole} onBack={() => { setView("explore"); router.push("/"); }} onLogin={handleLogin} />}
      {view === "customer" && customerIdentity && <CustomerArea identity={customerIdentity} refreshToken={customerRefresh} onLogout={handleCustomerLogout} onReschedule={(reservation) => {
        const experience = experiences.find((item) => item.id === reservation.experience_id);
        if (experience) void openBooking(experience, reservation);
        else notify("Esta experiência não está disponível para reagendamento.", "error");
      }} notify={notify} />}
      {view === "team" && teamIdentity && <TeamPanel active={view === "team"} initialDate={initialDate} identity={teamIdentity} onLogout={() => void handleTeamLogout()} notify={notify} />}
      {view !== "access" && <SiteFooter />}

      {modalExperience && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeBooking(); }}>
          <section className="modal" ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="booking-title" tabIndex={-1}>
            <header className="modal-head">
              <div>
                <h2 id="booking-title">{confirmation ? "Tudo certo" : rescheduleTarget ? "Escolha um novo horário" : modalExperience.title}</h2>
                <p>{confirmation ? "Resumo da sua reserva" : rescheduleTarget ? `Reagendamento de ${rescheduleTarget.code}` : "Veja as vagas e escolha quando viver essa experiência."}</p>
              </div>
              <button ref={closeButtonRef} className="close-button" type="button" aria-label="Fechar janela" onClick={closeBooking}><X size={20} /></button>
            </header>
            <div className="modal-scroll">
              {confirmation ? (
                <Confirmation experience={modalExperience} reservation={confirmation} isReschedule={Boolean(rescheduleTarget)} onClose={closeBooking} />
              ) : (
                <div className="detail-layout">
                  <div>
                    <img className="detail-image" src={modalExperience.image_url} alt={`Imagem de ${modalExperience.title}`} />
                    <div className="detail-copy">
                      <span className="small-label">{modalExperience.category}</span>
                      <h3 style={{ margin: "5px 0 8px", fontSize: 25 }}>{modalExperience.title}</h3>
                      <p>{modalExperience.description}</p>
                      <div className="detail-chips">
                        <span className="detail-chip"><MapPin size={14} />{modalExperience.location}</span>
                        <span className="detail-chip"><Clock3 size={14} />{durationLabel(modalExperience.duration_minutes)}</span>
                        <span className="detail-chip"><Users size={14} />Até {modalExperience.max_participants} por grupo</span>
                      </div>
                      <div className="rules-box"><strong style={{ color: "var(--graphite)" }}>Antes de reservar</strong><br />{modalExperience.rules}</div>
                    </div>
                  </div>
                  <form className="booking-column" onSubmit={submitBooking}>
                    <h3>{rescheduleTarget ? "Nova data e horário" : "Escolha sua data"}</h3>
                    {slotsLoading ? (
                      <div className="loading-state" role="status"><div><div className="spinner" /><span>Buscando vagas…</span></div></div>
                    ) : (
                      <>
                        <div className="month-head">
                          <strong>{monthName(calendarMonth)}</strong>
                          <div className="month-nav">
                            <button className="icon-button" type="button" aria-label="Mês anterior" disabled={!prevAllowed} onClick={() => setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))}><ChevronLeft size={17} /></button>
                            <button className="icon-button" type="button" aria-label="Próximo mês" disabled={!nextAllowed} onClick={() => setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}><ChevronRight size={17} /></button>
                          </div>
                        </div>
                        <div className="calendar-grid" role="group" aria-label="Calendário de datas disponíveis">
                          {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day) => <span className="calendar-weekday" key={day}>{day}</span>)}
                          {calendarData.cells.map((day, index) => day ? (
                            <button
                              className={`calendar-day ${calendarData.dateKeys.has(day) ? "available" : ""} ${day === selectedDate ? "selected" : ""}`}
                              type="button"
                              key={day}
                              disabled={!calendarData.dateKeys.has(day)}
                              aria-label={`${formatFullDate(day)}${calendarData.dateKeys.has(day) ? ", com horários disponíveis" : ", sem vagas"}`}
                              aria-pressed={day === selectedDate}
                              onClick={() => { setSelectedDate(day); setSelectedSlotId(""); }}
                            >{Number(day.slice(-2))}</button>
                          ) : <span key={`blank-${index}`} />)}
                        </div>
                        <div className="calendar-info"><span>● Datas com horário disponível</span><span>{selectedDate ? formatFullDate(selectedDate) : "Escolha uma data"}</span></div>
                        <div className="slot-list">
                          {selectedDaySlots.map((slot) => {
                            const available = Number(slot.available);
                            const isOpen = Boolean(slot.is_open) && available > 0;
                            const enough = isOpen && available >= participants;
                            return (
                              <button className={`slot-button ${slot.id === selectedSlotId ? "selected" : ""}`} key={slot.id} type="button" disabled={!enough} aria-pressed={slot.id === selectedSlotId} onClick={() => setSelectedSlotId(slot.id)}>
                                <strong>{slot.time_label}</strong><span>{!isOpen ? "Indisponível" : available === 1 ? "1 vaga" : `${available} vagas`}</span>
                              </button>
                            );
                          })}
                          {!slotsLoading && selectedDate && selectedDaySlots.length === 0 && <p className="empty-inline" style={{ gridColumn: "1/-1" }}>Não há horários nessa data. Escolha outra data marcada no calendário.</p>}
                        </div>

                        {!rescheduleTarget && (
                          <div className="participant-row">
                            <div><strong>Participantes</strong><div className="muted" style={{ fontSize: 12 }}>Até {modalExperience.max_participants} por grupo</div></div>
                            <div className="stepper">
                              <button type="button" aria-label="Diminuir participantes" disabled={participants <= 1} onClick={() => setParticipants((value) => clamp(value - 1, 1, modalExperience.max_participants))}>−</button>
                              <strong aria-live="polite">{participants}</strong>
                              <button type="button" aria-label="Aumentar participantes" disabled={participants >= modalExperience.max_participants} onClick={() => setParticipants((value) => clamp(value + 1, 1, modalExperience.max_participants))}>+</button>
                            </div>
                          </div>
                        )}
                        {!rescheduleTarget ? (
                          <>
                            <div className="field"><label htmlFor="guest-name">Seu nome</label><input id="guest-name" required minLength={2} maxLength={90} autoComplete="name" placeholder="Ex.: Marina Duarte" value={guestName} onChange={(event) => setGuestName(event.target.value)} /></div>
                            <div className="field"><label htmlFor="guest-email">E-mail para consultar depois</label><input id="guest-email" required type="email" maxLength={180} autoComplete="email" placeholder="voce@exemplo.com" value={guestEmail} onChange={(event) => setGuestEmail(event.target.value)} /></div>
                          </>
                        ) : (
                          <div className="availability-note">Reagendamento de {rescheduleTarget.participants} participante{rescheduleTarget.participants === 1 ? "" : "s"}. A troca só conclui se o novo horário tiver vagas.</div>
                        )}
                        {modalError && <div className="form-error" role="alert">{modalError}</div>}
                        <button className="button" type="submit" disabled={bookingBusy || slotsLoading || !selectedSlot || participants > (selectedSlot?.available ?? 0)} style={{ width: "100%", marginTop: 12 }}>
                          {bookingBusy ? "Confirmando…" : rescheduleTarget ? "Confirmar reagendamento" : "Reservar horário"}
                        </button>
                      </>
                    )}
                    {modalError && slotsLoading && <div className="form-error" role="alert">{modalError}</div>}
                  </form>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
      {toast && <div className="toast-region" aria-live="polite" key={toast.id}><div className={`toast ${toast.kind ?? ""}`}>{toast.message}</div></div>}
    </div>
  );
}

function SiteHeader({ view, accessRole, menuOpen, setMenuOpen }: { view: View; accessRole: AccessRole; menuOpen: boolean; setMenuOpen: (value: boolean) => void }) {
  const links: Array<{ id: Exclude<View, "access">; label: string; href: string }> = [
    { id: "explore", label: "Explorar", href: "/" },
    { id: "customer", label: "Minhas reservas", href: "/minhas-reservas/entrar" },
    { id: "team", label: "Acesso da equipe", href: "/equipe/entrar" },
  ];
  return (
    <header className="topbar">
      <Link className="brand" href="/" aria-label="AchaLá, ir para explorar">
        <img src="/brand/logo-achala.png" alt="AchaLá" />
      </Link>
      <nav className="nav-links" aria-label="Navegação principal">
        {links.map((item) => <Link key={item.id} className={`nav-button ${view === item.id || (view === "access" && accessRole === item.id) ? "active" : ""} ${item.id === "team" ? "strong" : ""}`} href={item.href}>{item.label}</Link>)}
      </nav>
      <button className="menu-toggle" type="button" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
      {menuOpen && <nav className="mobile-menu" aria-label="Navegação móvel">{links.map((item) => <a key={item.id} className={`nav-button ${view === item.id || (view === "access" && accessRole === item.id) ? "active" : ""}`} href={item.href}>{item.label}</a>)}</nav>}
    </header>
  );
}

function ExploreView({
  experiences, categories, category, setCategory, searchText, setSearchText,
  searchDate, setSearchDate, loading, error, reload, favorites, setFavorites, onOpen,
}: {
  experiences: Experience[];
  categories: string[];
  category: string;
  setCategory: (value: string) => void;
  searchText: string;
  setSearchText: (value: string) => void;
  searchDate: string;
  setSearchDate: (value: string) => void;
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
  favorites: string[];
  setFavorites: (value: string[] | ((old: string[]) => string[])) => void;
  onOpen: (experience: Experience) => void;
}) {
  const toggleFavorite = (id: string) => setFavorites((old) => old.includes(id) ? old.filter((item) => item !== id) : [...old, id]);
  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <main>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-layout">
          <div className="hero-content">
            <span className="hero-eyebrow"><span className="eyebrow-mark" /> Curadoria local <span className="eyebrow-separator">/</span> João Pessoa, PB</span>
            <h1 id="hero-title">Seu próximo momento começa <em>aqui.</em></h1>
            <p>Um passeio ao nascer do sol, uma mesa compartilhada ou um espaço para reunir ideias. Encontre o seu próximo plano e consulte as vagas antes de reservar.</p>
            <form className="search-bar" onSubmit={submitSearch}>
              <div className="search-field">
                <label htmlFor="search-experience"><MapPin size={15} /> O que você procura?</label>
                <input id="search-experience" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Trilha, espaço, oficina…" />
              </div>
              <div className="search-field">
                <label htmlFor="search-date"><CalendarDays size={15} /> Quando?</label>
                <input id="search-date" type="date" value={searchDate} onChange={(event) => setSearchDate(event.target.value)} />
              </div>
              <button className="search-submit" type="submit"><Search size={17} />Buscar</button>
            </form>
            <div className="trust-points">
              <span><i><Check size={14} /></i> Vagas atualizadas</span>
              <span><i><Check size={14} /></i> Confirmação na tela</span>
            </div>
          </div>
          <div className="hero-visual" aria-label="Paisagem costeira de João Pessoa">
            <img src="https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=1500&q=90" alt="Mar aberto em uma manhã tranquila" />
            <div className="hero-visual-shade" />
            <div className="hero-location"><MapPin size={15} /><span>JOÃO PESSOA <i>·</i> PARAÍBA</span></div>
            <div className="hero-photo-caption"><span>UM LITORAL, MUITAS FORMAS DE VIVER O DIA</span><strong>Seu tempo merece um bom destino.</strong></div>
            <div className="hero-floating-card">
              <span className="hero-floating-icon"><CalendarDays size={18} /></span>
              <span><strong>Escolha sem pressa</strong><small>Veja horários e vagas antes de reservar.</small></span>
              <Sparkles size={17} className="hero-sparkle" />
            </div>
          </div>
        </div>
      </section>

      <section id="catalog" className="section white" aria-labelledby="catalog-title">
        <div className="section-head">
          <div><span className="eyebrow" style={{ color: "var(--pitaya-deep)" }}>Feito para sair da rotina</span><h2 id="catalog-title" className="section-title">Encontre algo que combina com você</h2><p className="section-subtitle">Cada opção tem horários, vagas e regras próprias. Escolha com tranquilidade.</p></div>
          <span className="catalog-count"><span className="catalog-live-dot" /> Agenda atualizada <ShieldCheck size={15} /></span>
        </div>
        <div className="category-row" role="group" aria-label="Filtrar experiências por categoria">
          {categories.map((item) => <button className={`category-pill ${category === item ? "active" : ""}`} key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
        </div>
        {error ? (
          <div className="error-state" role="alert">{error}<button className="button secondary" type="button" onClick={() => void reload()} style={{ marginLeft: 12 }}>Tentar novamente</button></div>
        ) : loading ? (
          <div className="loading-state" role="status"><div><div className="spinner" /><span>Carregando experiências…</span></div></div>
        ) : experiences.length ? (
          <div className="experience-grid">
            {experiences.map((experience, index) => (
              <article className={`experience-card ${experience.featured ? "featured" : ""}`} key={experience.id}>
                <div className="experience-photo">
                  <img src={experience.image_url} alt={`Paisagem da experiência ${experience.title}`} loading="lazy" />
                  <div className="photo-topline"><span className="photo-label">{experience.category}</span><span className="photo-index">{`${index + 1}`.padStart(2, "0")}</span></div>
                  <button className={`like-button ${favorites.includes(experience.id) ? "saved" : ""}`} type="button" aria-label={favorites.includes(experience.id) ? `Remover ${experience.title} dos favoritos` : `Salvar ${experience.title} nos favoritos`} aria-pressed={favorites.includes(experience.id)} onClick={() => toggleFavorite(experience.id)}><Heart size={18} fill={favorites.includes(experience.id) ? "currentColor" : "none"} /></button>
                  <div className="photo-caption"><span>{experience.location.split("·")[0].trim()}</span><strong>{experience.tagline}</strong></div>
                </div>
                <div className="experience-body">
                  <div className="experience-heading-row"><h3>{experience.title}</h3><span className="experience-index">{`${index + 1}`.padStart(2, "0")}</span></div>
                  <p className="experience-location"><MapPin size={14} />{experience.location}</p>
                  <div className="card-meta">
                    <span><Clock3 size={15} /><small>Duração</small><strong>{durationLabel(experience.duration_minutes)}</strong></span>
                    <span><Users size={15} /><small>Capacidade</small><strong>até {experience.max_participants} pessoas</strong></span>
                  </div>
                  <button className="card-action" type="button" onClick={() => onOpen(experience)}><span>Consultar agenda</span><ArrowUpRight size={17} /></button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state"><div className="empty-icon"><Search size={23} /></div><h3>Nenhuma opção com esse filtro</h3><p>Tente outra palavra ou selecione uma categoria diferente.</p><button className="button secondary" type="button" onClick={() => { setSearchText(""); setCategory("Todas"); }}>Limpar filtros</button></div>
        )}
      </section>

      <section className="section">
        <div className="story-band">
          <div className="story-band-photo" role="img" aria-label="Grupo de amigos compartilhando um momento em conjunto" />
          <div className="story-band-content">
            <span className="eyebrow">A cidade tem outro ritmo</span>
            <h2>Faça espaço para um dia diferente.</h2>
            <p>Encontre anfitriões, cantinhos e experiências locais. Consulte a agenda antes de confirmar.</p>
            <button className="button" type="button" onClick={() => document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" })}><Compass size={17} />Explorar experiências</button>
          </div>
        </div>
      </section>
    </main>
  );
}

function Confirmation({ experience, reservation, isReschedule, onClose }: { experience: Experience; reservation: Reservation; isReschedule: boolean; onClose: () => void }) {
  const slot = reservation.slot_date ? reservation : null;
  return (
    <div className="success-panel">
      <div className="success-mark"><Check size={28} /></div>
      <span className="eyebrow" style={{ color: "var(--pitaya-deep)" }}>{isReschedule ? "Horário atualizado" : "Reserva confirmada"}</span>
      <h2 style={{ fontSize: 31, margin: "4px 0 10px" }}>{isReschedule ? "Seu novo horário está reservado." : "Seu próximo momento já tem data."}</h2>
      <p className="muted">{experience.title} · {slot ? `${formatFullDate(slot.slot_date)} às ${slot.time_label}` : "Consulte seu resumo abaixo."}</p>
      <div className="booking-code">{reservation.code}</div>
      <p>{reservation.participants} participante{reservation.participants === 1 ? "" : "s"} · {reservation.full_name}</p>
      <div className="availability-note" style={{ margin: "18px 0" }}>Guarde o código da reserva. Para consultar sua agenda, use o e-mail informado no cadastro.</div>
      <button className="button" type="button" onClick={onClose}>Concluir</button>
    </div>
  );
}

function SiteFooter() {
  return (
    <footer className="footer">
      <div><strong>Desenvolvido por LMX Soluções Digitais/Segundo Almeida</strong><div style={{ marginTop: 4 }}>AchaLá · experiências com agenda transparente</div></div>
      <div className="demo-note">Demonstração · dados fictícios · sem cobrança ou compra real</div>
    </footer>
  );
}
