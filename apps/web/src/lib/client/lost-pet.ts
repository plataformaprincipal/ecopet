import "server-only";

import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";

export function petSlug(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${base || "pet"}-${randomBytes(4).toString("hex")}`;
}

/** Marca como perdido e abre a página pública com o contato, para quem encontrar. */
export async function markPetLost(params: { petId: string; userId: string; city: string; contact: string }) {
  const pet = await prisma.pet.findUniqueOrThrow({ where: { id: params.petId }, select: { name: true, qrCodeSlug: true } });
  const [updated] = await prisma.$transaction([
    prisma.pet.update({
      where: { id: params.petId },
      data: {
        isLost: true,
        lostAt: new Date(),
        lostCity: params.city,
        lostContact: params.contact,
        publicProfile: true,
        qrCodeSlug: pet.qrCodeSlug ?? petSlug(pet.name),
      },
      select: { id: true, isLost: true, lostAt: true, lostCity: true, qrCodeSlug: true },
    }),
    prisma.petEvent.create({
      data: { petId: params.petId, eventType: "lost", title: "Pet marcado como perdido", description: params.city, createdById: params.userId },
    }),
  ]);
  return updated;
}

/** O contato sai do ar junto com o aviso. */
export async function markPetFound(params: { petId: string; userId: string }) {
  const [updated] = await prisma.$transaction([
    prisma.pet.update({
      where: { id: params.petId },
      data: { isLost: false, lostAt: null, lostCity: null, lostContact: null },
      select: { id: true, isLost: true, lostAt: true, lostCity: true, qrCodeSlug: true },
    }),
    prisma.petEvent.create({ data: { petId: params.petId, eventType: "found", title: "Pet encontrado", createdById: params.userId } }),
  ]);
  return updated;
}

/** Página pública: só o que ajuda a identificar o pet; contato apenas enquanto ele está perdido. */
export async function loadPublicPet(slug: string) {
  const pet = await prisma.pet.findFirst({
    where: { qrCodeSlug: slug, deletedAt: null, OR: [{ publicProfile: true }, { isLost: true }, { availableForAdoption: true }] },
    select: {
      name: true, photo: true, species: true, breed: true, color: true, sex: true, birthDate: true, hasMicrochip: true,
      locationCity: true, isLost: true, lostAt: true, lostCity: true, lostContact: true, availableForAdoption: true,
      adoptionReason: true, adoptionRequirements: true, adoptionCity: true, adoptionFee: true,
    },
  });
  if (!pet) return null;
  return pet.isLost ? pet : { ...pet, lostAt: null, lostCity: null, lostContact: null };
}
