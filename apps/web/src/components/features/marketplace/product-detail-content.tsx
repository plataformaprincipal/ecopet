"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, ShoppingCart, Shield, Truck, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { RatingStars } from "./rating-stars";
import { ProductCard } from "./product-card";
import { MarketplaceGridSkeleton } from "./marketplace-skeleton";
import { useMarketplaceStore } from "@/store/marketplace-store";
import { useMarketplaceActions } from "@/hooks/use-marketplace-actions";
import { fetchProduct, fetchReviews, fetchRelatedProducts } from "@/lib/marketplace/api";
import { formatMpPrice, discountPct, AI_TAG_LABELS } from "@/lib/marketplace/config";
import type { MarketplaceProduct, MarketplaceReview } from "@/lib/marketplace/types";
import { cn } from "@/lib/utils";
import { productImageAlt, avatarAlt } from "@/lib/accessibility/image-alt";
import { StartConversationButton } from "@/components/messages/StartConversationButton";
import { useTranslation } from "@/providers/i18n-provider";

interface ProductDetailContentProps {
  id: string;
}

export function ProductDetailContent({ id }: ProductDetailContentProps) {
  const { t } = useTranslation();
  const { isFavoriteProduct } = useMarketplaceStore();
  const { addProductToCart, toggleProductFavorite, AuthModal } = useMarketplaceActions();
  const [product, setProduct] = useState<MarketplaceProduct | undefined>();
  const [reviews, setReviews] = useState<MarketplaceReview[]>([]);
  const [related, setRelated] = useState<MarketplaceProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [imgIdx, setImgIdx] = useState(0);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    Promise.all([
      fetchProduct(id),
      fetchReviews(id),
      fetchRelatedProducts(id),
    ]).then(([p, r, rel]) => {
      setProduct(p);
      setReviews(r);
      setRelated(rel);
    }).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <MarketplaceGridSkeleton count={1} />;
  if (!product) return <p className="text-ecopet-gray">{t("mkt.productDetailContent.produtoNaoEncontrado")}</p>;

  const discount = discountPct(product.price, product.comparePrice);
  const fav = isFavoriteProduct(product.id);

  return (
    <div>
      <Link href="/marketplace/produtos" className="mb-4 inline-flex items-center gap-1 text-sm text-ecopet-green">
        <ChevronLeft className="h-4 w-4" /> {t("mkt.productDetailContent.voltarAosProdutos")}
      </Link>

      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-gray-100">
            <Image src={product.images[imgIdx]} alt={productImageAlt(product.name, { index: imgIdx, shortDescription: product.description })} fill className="object-cover" priority />
          </div>
          {product.images.length > 1 && (
            <div className="mt-2 flex gap-2">
              {product.images.map((img, i) => (
                <button key={i} type="button" onClick={() => setImgIdx(i)} className={cn("relative h-16 w-16 overflow-hidden rounded-lg border-2", imgIdx === i ? "border-ecopet-green" : "border-transparent")}>
                  <Image src={img} alt={productImageAlt(product.name, { index: i, shortDescription: product.description })} fill className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex flex-wrap gap-2">
            {product.isPromo && discount > 0 && <Badge className="bg-red-500 text-white">-{discount}%</Badge>}
            {product.aiTag && <Badge variant="premium">{AI_TAG_LABELS[product.aiTag]}</Badge>}
            {!product.inStock && <Badge variant="outline">{t("mkt.productDetailContent.esgotado")}</Badge>}
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold lg:text-3xl">{product.name}</h1>
          <div className="mt-2 flex items-center gap-2">
            <RatingStars rating={product.rating} size="md" />
            <span className="text-sm text-ecopet-gray">({t("mkt3.reviewsCount", { count: String(product.reviewCount) })})</span>
          </div>

          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-ecopet-green">{formatMpPrice(product.price)}</span>
            {product.comparePrice && <span className="text-lg text-ecopet-gray line-through">{formatMpPrice(product.comparePrice)}</span>}
          </div>

          <Link href={`/marketplace/parceiro/${product.partnerId}`} className="mt-4 inline-flex items-center gap-2 rounded-xl border p-3 hover:border-ecopet-green">
            <div className="relative h-10 w-10 overflow-hidden rounded-full">
              <Image src={product.partner.avatar} alt={avatarAlt(product.partner.name)} fill className="object-cover" />
            </div>
            <div>
              <p className="text-sm font-semibold">{product.partner.name}</p>
              <p className="text-xs text-ecopet-gray">{product.partner.location}</p>
            </div>
            {product.partner.isVerified && <Badge variant="verified">Verificado</Badge>}
          </Link>

          <p className="mt-4 text-ecopet-gray">{product.longDescription ?? product.description}</p>

          {product.species && (
            <p className="mt-2 text-sm"><strong>{t("mkt.productDetailContent.especie")}</strong> {product.species.join(", ")}</p>
          )}
          {product.sizes && (
            <p className="text-sm"><strong>Porte:</strong> {product.sizes.join(", ")}</p>
          )}

          <div className="mt-4 flex items-center gap-4 text-sm text-ecopet-gray">
            {product.freeShipping && <span className="flex items-center gap-1"><Truck className="h-4 w-4 text-ecopet-green" /> {t("mkt.productDetailContent.freteGratis")}</span>}
            {product.inStock && product.deliveryDays != null ? (
              <span>{t("mkt.productDetailContent.entregaEm")}{product.deliveryDays} dias</span>
            ) : product.inStock ? (
              <span>Prazo calculado no checkout</span>
            ) : null}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-xl border" role="group" aria-label={t("mkt.productDetailContent.quantidade")}>
              <button type="button" className="px-3 py-2" onClick={() => setQty(Math.max(1, qty - 1))} aria-label={t("mkt.productDetailContent.diminuirQuantidade")}>−</button>
              <span className="w-10 text-center font-semibold">{qty}</span>
              <button type="button" className="px-3 py-2" onClick={() => setQty(qty + 1)} aria-label={t("mkt.productDetailContent.aumentarQuantidade")}>+</button>
            </div>
            <Button
              className="flex-1"
              size="lg"
              disabled={!product.inStock || adding}
              onClick={async () => {
                setAdding(true);
                try {
                  await addProductToCart(product, qty);
                } finally {
                  setAdding(false);
                }
              }}
            >
              <ShoppingCart className="h-5 w-5" /> {t("mkt.productDetailContent.adicionarAoCarrinho")}
            </Button>
            <Button
              size="lg"
              variant="outline"
              className={cn(fav && "text-red-500")}
              onClick={() => toggleProductFavorite(product)}
            >
              <Heart className={cn("h-5 w-5", fav && "fill-red-500")} />
            </Button>
          </div>

          <StartConversationButton
            className="mt-3 w-full"
            variant="outline"
            size="lg"
            participantUserId={product.partnerId}
            contextType="PRODUCT"
            contextId={product.id}
            productId={product.id}
            title={product.name}
            label={t("messagesModule.askAboutProduct")}
            ariaLabel={t("messagesModule.askAboutProduct")}
          />
          <StartConversationButton
            className="mt-2 w-full"
            variant="secondary"
            size="lg"
            participantUserId={product.partnerId}
            contextType="PRODUCT"
            contextId={product.id}
            productId={product.id}
            description={t("mkt3.quoteFor", { name: product.name })}
            quantity={qty}
            title={product.name}
            label={t("mkt.productDetailContent.solicitarOrcamento")}
            ariaLabel={t("mkt.productDetailContent.solicitarOrcamento")}
          />

          <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
            <Shield className="h-4 w-4 shrink-0 mt-0.5" />
            {t("mkt.productDetailContent.compraProtegidaEccopetVerifiqueCompatibilidade")}
          </div>
        </div>
      </div>

      {product.specs && (
        <Card className="mt-8">
          <CardContent className="p-6">
            <h3 className="font-bold">{t("mkt.productDetailContent.especificacoes")}</h3>
            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
              {Object.entries(product.specs).map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-ecopet-gray/10 py-2 text-sm">
                  <dt className="text-ecopet-gray">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      )}

      {product.faq && (
        <Card className="mt-4">
          <CardContent className="p-6">
            <h3 className="font-bold">Perguntas frequentes</h3>
            <div className="mt-3 space-y-3">
              {product.faq.map((f) => (
                <div key={f.q}>
                  <p className="text-sm font-semibold">{f.q}</p>
                  <p className="text-sm text-ecopet-gray">{f.a}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <section className="mt-8">
        <h3 className="mb-4 font-bold">{t("mkt.productDetailContent.avaliacoes")}{reviews.length})</h3>
        {reviews.length === 0 ? (
          <p className="text-sm text-ecopet-gray">{t("mkt.productDetailContent.aindaSemAvaliacoes")}</p>
        ) : (
          <div className="space-y-4">
            {reviews.map((r) => (
              <div key={r.id} className="rounded-xl border p-4">
                <div className="flex items-center gap-2">
                  <RatingStars rating={r.rating} />
                  <span className="text-sm font-semibold">{r.author}</span>
                  {r.verifiedPurchase ? (
                    <span className="rounded-full bg-ecopet-green/10 px-2 py-0.5 text-[10px] font-medium text-ecopet-green">
                      Compra verificada
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-sm">{r.comment}</p>
                {r.partnerReply && <p className="mt-2 text-xs text-ecopet-green">Resposta: {r.partnerReply}</p>}
                <button
                  type="button"
                  className="mt-2 text-xs text-muted-foreground underline"
                  onClick={() =>
                    fetch("/api/commerce/reports", {
                      method: "POST",
                      credentials: "include",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ targetType: "review", targetId: r.id, reason: "OTHER" }),
                    })
                  }
                >
                  Denunciar
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {related.length > 0 && (
        <section className="mt-8">
          <h3 className="mb-4 font-bold">{t("mkt.productDetailContent.produtosRelacionados")}</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => <ProductCard key={p.id} product={p} compact />)}
          </div>
        </section>
      )}
      {AuthModal}
    </div>
  );
}
