import { redirect } from "next/navigation";

/**
 * A lista antiga mostrava um veterinário de exemplo fixo no código.
 * Veterinários reais ficam no catálogo de serviços, com filtro por cidade.
 */
export default function VeterinariosPage() {
  redirect("/marketplace/servicos");
}
