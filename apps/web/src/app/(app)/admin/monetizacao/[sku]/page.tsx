import { AdminMonetizationSku } from "@/components/features/admin/monetization/admin-monetization-sku";

export const dynamic = "force-dynamic";

export default async function AdminMonetizationSkuPage({ params }: { params: Promise<{ sku: string }> }) {
  const { sku } = await params;
  return <AdminMonetizationSku sku={decodeURIComponent(sku)} />;
}
