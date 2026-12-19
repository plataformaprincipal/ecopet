import { apiFailure } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fileName(title: string, ext: string) {
  const base = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9-_ ]/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "documento";
  return `${base}.${ext}`;
}

/** Download de um entregável gerado pelo agente (só o dono). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;
  const { id } = await params;
  const doc = await prisma.agentDeliverable.findUnique({ where: { id } });
  if (!doc || doc.userId !== user.id) return apiFailure("NOT_FOUND", "Documento não encontrado.", 404);
  const csv = doc.kind === "csv";
  // BOM para o Excel abrir acentos corretamente
  const body = csv ? `\uFEFF${doc.content}` : doc.content;
  return new Response(body, {
    headers: {
      "Content-Type": csv ? "text/csv; charset=utf-8" : "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName(doc.title, csv ? "csv" : "md")}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
