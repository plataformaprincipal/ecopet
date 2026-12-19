import { redirect } from "next/navigation";

/** Endereço antigo da ficha do pet. */
export default async function PetProfilePage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/dashboard/client/pets/${encodeURIComponent((await params).id)}`);
}
