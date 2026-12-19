import { redirect } from "next/navigation";

/** O painel de dispositivos do cliente fica em /cliente/iot. */
export default function IoTPage() {
  redirect("/cliente/iot");
}
