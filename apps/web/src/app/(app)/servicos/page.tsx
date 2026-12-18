import { redirect } from "next/navigation";

/** "Serviços" tem uma página só: o catálogo do marketplace. Os detalhes em /servicos/[id] continuam. */
export default function ServicosPage() {
  redirect("/marketplace/servicos");
}
