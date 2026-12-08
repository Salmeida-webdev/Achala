"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  ArrowLeft, Building2, CalendarHeart, CheckCircle2,
  LockKeyhole, Mail, Sparkles, Users,
} from "lucide-react";
import { requestJson } from "./utils";

export type AccessRole = "customer" | "team";
export type CustomerIdentity = { role: "customer"; displayName: string; email: string; code: string };
export type TeamIdentity = { role: "team"; displayName: string; email: string };
export type AccessIdentity = CustomerIdentity | TeamIdentity;

type Props = {
  initialRole: AccessRole;
  onBack: () => void;
  onLogin: (identity: AccessIdentity) => void;
};

const demoCustomer = { code: "ACHA-V7M2", email: "convidado@achala.demo" };
const demoTeam = { email: "equipe@achala.demo", password: "AchaLaEquipe26" };

export default function AccessScreen({ initialRole, onBack, onLogin }: Props) {
  const [role, setRole] = useState<AccessRole>(initialRole);
  const [code, setCode] = useState(demoCustomer.code);
  const [email, setEmail] = useState(demoCustomer.email);
  const [teamEmail, setTeamEmail] = useState(demoTeam.email);
  const [password, setPassword] = useState(demoTeam.password);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function selectDemoRole(nextRole: AccessRole) {
    setRole(nextRole);
    setError("");
    if (nextRole === "customer") {
      setCode(demoCustomer.code);
      setEmail(demoCustomer.email);
      return;
    }
    setTeamEmail(demoTeam.email);
    setPassword(demoTeam.password);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (role === "customer") {
        const result = await requestJson<{ identity: CustomerIdentity }>("/api/auth", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ role, code, email }),
        });
        onLogin(result.identity);
      } else {
        const result = await requestJson<{ identity: TeamIdentity }>("/api/auth", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ role, email: teamEmail, password }),
        });
        onLogin(result.identity);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível validar o acesso.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="access-page">
      <div className="access-layout">
        <section className="access-story" aria-label="Acesso AchaLá">
          <div className="access-story-mark"><CalendarHeart size={21} /></div>
          <span className="access-overline">SEU TEMPO, BEM CUIDADO</span>
          <h1>Entre no seu<br /><em>próximo momento.</em></h1>
          <p>Consulte sua agenda ou acompanhe a operação das experiências em um espaço dedicado.</p>
          <div className="access-benefits">
            <span><CheckCircle2 size={17} /> Seus horários em um só lugar</span>
            <span><CheckCircle2 size={17} /> Disponibilidade atualizada</span>
            <span><CheckCircle2 size={17} /> Acesso seguro por perfil</span>
          </div>
          <div className="access-story-footer"><Sparkles size={15} /> João Pessoa, Paraíba</div>
        </section>

        <section className="access-card" aria-labelledby="access-title">
          <div className="access-card-head">
            <Link className="access-brand" href="/" aria-label="AchaLá, ir para explorar" onClick={onBack}><img src="/brand/logo-achala.png" alt="AchaLá" /></Link>
            <button className="access-back" type="button" onClick={onBack}><ArrowLeft size={16} /> Explorar</button>
          </div>
          <span className="eyebrow access-eyebrow">PORTAL DE ACESSO</span>
          <h2 id="access-title">{role === "customer" ? "Entrar nas minhas reservas" : "Entrar na área da equipe"}</h2>
          <p className="access-intro">{role === "customer" ? "Use o código e o e-mail da confirmação para consultar sua agenda." : "Acesse o calendário, a capacidade e as solicitações da operação."}</p>

          <div className="access-role-switch" role="tablist" aria-label="Perfil de acesso">
            <button type="button" role="tab" aria-selected={role === "customer"} className={role === "customer" ? "active" : ""} onClick={() => selectDemoRole("customer")}>
              <Users size={17} /><span>Cliente</span>
            </button>
            <button type="button" role="tab" aria-selected={role === "team"} className={role === "team" ? "active" : ""} onClick={() => selectDemoRole("team")}>
              <Building2 size={17} /><span>Equipe</span>
            </button>
          </div>
          <p className="access-profile-hint" aria-live="polite">Clique em Cliente ou Equipe para preencher os dados de acesso.</p>

          {role === "customer" ? (
            <form className="access-form" onSubmit={submit}>
              <label className="field"><span>Código da reserva</span><input required autoComplete="off" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="Ex.: ACHA-V7M2" /></label>
              <label className="field"><span>E-mail usado na reserva</span><input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@exemplo.com" /></label>
              {error && <div className="form-error" role="alert">{error}</div>}
              <button className="button access-submit" type="submit" disabled={loading}><LockKeyhole size={17} />{loading ? "Validando acesso…" : "Entrar nas minhas reservas"}</button>
            </form>
          ) : (
            <form className="access-form" onSubmit={submit}>
              <label className="field"><span>E-mail da equipe</span><span className="access-input-icon"><Mail size={16} /><input required type="email" autoComplete="username" value={teamEmail} onChange={(event) => setTeamEmail(event.target.value)} placeholder="equipe@empresa.com" /></span></label>
              <label className="field"><span>Senha</span><input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Digite sua senha" /></label>
              {error && <div className="form-error" role="alert">{error}</div>}
              <button className="button access-submit" type="submit" disabled={loading}><LockKeyhole size={17} />{loading ? "Validando acesso…" : "Entrar no painel da equipe"}</button>
            </form>
          )}

          <p className="access-demo-footer">Demonstração · dados fictícios · sem cobrança ou compra real</p>
        </section>
      </div>
    </main>
  );
}
