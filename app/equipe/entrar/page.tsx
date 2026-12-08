import type { Metadata } from "next";
import AchaLaApp from "../../../components/achala/app";
import { saoPauloDate } from "../../../lib/server/database";

export const metadata: Metadata = {
  title: "Acesso da equipe · AchaLá",
  description: "Entre na área operacional demonstrativa do AchaLá.",
};

export default async function TeamAccessPage() {
  return <AchaLaApp initialView="access" initialAccessRole="team" initialDate={saoPauloDate()} />;
}
