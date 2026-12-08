import type { Metadata } from "next";
import AchaLaApp from "../../../components/achala/app";

export const metadata: Metadata = {
  title: "Entrar nas minhas reservas · AchaLá",
  description: "Acesse suas reservas demonstrativas do AchaLá.",
};

export default function CustomerAccessPage() {
  return <AchaLaApp initialView="access" initialAccessRole="customer" />;
}
