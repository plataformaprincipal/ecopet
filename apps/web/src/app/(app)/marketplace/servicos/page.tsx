import type { Metadata } from "next";
import { CityLinksSection } from "@/components/features/local/city-links-section";
import { SITE_URL } from "@/lib/seo/site-url";
import { ServicosClient } from "./servicos-client";

export const metadata: Metadata = {
  title: "Serviços para pets: veterinário, banho e tosa, adestramento e mais",
  description:
    "Agende veterinário, banho e tosa, adestramento, hospedagem e outros serviços com parceiros verificados na sua cidade.",
  alternates: { canonical: `${SITE_URL}/marketplace/servicos` },
};

export default function ServicosPage() {
  return (
    <>
      <ServicosClient />
      <CityLinksSection />
    </>
  );
}
