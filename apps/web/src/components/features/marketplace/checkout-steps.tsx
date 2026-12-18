"use client";

import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";

import { useEffect, useState } from "react";
import { CheckCircle2, MapPin, QrCode, Truck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useMarketplaceStore } from "@/store/marketplace-store";
import { formatMpPrice } from "@/lib/marketplace/config";
import { cn } from "@/lib/utils";
import { checkoutFromServerCart, type DeliveryMethod, type PaymentMethod, type Order } from "@/lib/orders/api";
import { fetchPartnerLogistics, calculateShipping, type LogisticsMethod } from "@/lib/logistics/api";
import { fetchWalletBalance } from "@/lib/wallet/api";
import { useAppStore } from "@/store/app-store";
import { type AddressByCepValue } from "@/components/shared/address/address-by-cep-field";
import { AddressFormWithMaps } from "@/components/maps/address-form-with-maps";
import { EMPTY_ADDRESS } from "@/lib/address/types";

const STEPS = [
  { id: 1, label: "mkt3.steps.identification" },
  { id: 2, label: "mkt3.steps.address" },
  { id: 3, label: "mkt3.steps.delivery" },
  { id: 4, label: "mkt3.steps.payment" },
  { id: 5, label: "mkt3.steps.review" },
  { id: 6, label: "mkt3.steps.confirmation" },
];

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: "PIX", label: "mkt3.pay.pix" },
  { value: "CARD", label: "mkt3.steps.card" },
  { value: "WALLET", label: "mkt3.steps.wallet" },
  { value: "BOLETO", label: "mkt3.pay.boleto" },
];

export function CheckoutSteps() {
  const { t } = useTranslation();
  const [step, setStep] = useState(1);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { cart, cartSubtotal, discount, total, applyCoupon, coupon, clearCart } = useMarketplaceStore();
  const apiToken = useAppStore((s) => s.apiToken);

  const [couponInput, setCouponInput] = useState("");
  const [couponMsg, setCouponMsg] = useState("");

  const [identification, setIdentification] = useState({ name: "", email: "", phone: "" });
  const [address, setAddress] = useState<AddressByCepValue>({ ...EMPTY_ADDRESS });
  const [useAlternateAddress, setUseAlternateAddress] = useState(false);
  const [alternateAddress, setAlternateAddress] = useState<AddressByCepValue>({ ...EMPTY_ADDRESS });
  const [useBillingAddress, setUseBillingAddress] = useState(false);
  const [billingAddress, setBillingAddress] = useState<AddressByCepValue>({ ...EMPTY_ADDRESS });

  const [deliveryMethods, setDeliveryMethods] = useState<LogisticsMethod[]>([]);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("DELIVERY_LOCAL");
  const [shippingFee, setShippingFee] = useState(0);
  const [pickupInfo, setPickupInfo] = useState<{ address?: Record<string, string>; hours?: string; instructions?: string; responsible?: string } | null>(null);
  const [scheduledAt, setScheduledAt] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [thirdParty, setThirdParty] = useState({ enabled: false, name: "", document: "" });
  const [serviceMode, setServiceMode] = useState<"IN_PERSON" | "HOME" | "ONLINE" | "">("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("PIX");
  const [walletBalance, setWalletBalance] = useState(0);

  const partnerId = cart[0]?.partnerId ?? "mp1";
  const grandTotal = total() + shippingFee;

  useEffect(() => {
    if (!partnerId || step < 3) return;
    fetchPartnerLogistics(partnerId)
      .then(({ methods, config }) => {
        setDeliveryMethods(methods);
        if (methods.length) setDeliveryMethod(methods[0].method);
        setPickupInfo({
          address: config.pickupAddress as Record<string, string>,
          hours: config.pickupHours ?? undefined,
          instructions: config.pickupInstructions ?? undefined,
          responsible: config.pickupResponsible ?? undefined,
        });
      })
      .catch(() => {});
  }, [partnerId, step]);

  useEffect(() => {
    if (!partnerId || !deliveryMethod) return;
    calculateShipping(partnerId, deliveryMethod)
      .then((r) => setShippingFee(r.fee))
      .catch(() => setShippingFee(0));
  }, [partnerId, deliveryMethod]);

  useEffect(() => {
    if (apiToken && step >= 4) {
      fetchWalletBalance().then((w) => setWalletBalance(w.balance)).catch(() => {});
    }
  }, [apiToken, step]);

  async function tryCoupon() {
    const res = await fetch("/api/client/coupons/preview", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponInput }),
    });
    const json = await res.json();
    if (!res.ok || json.success === false) {
      setCouponMsg(json.error?.message ?? t("mkt2.checkoutSteps.cupomInvalido"));
      return;
    }
    applyCoupon(json.data.code, json.data.discountAmount);
    setCouponMsg(`Cupom ${json.data.code} — desconto de R$ ${Number(json.data.discountAmount).toFixed(2)}`);
  }

  async function handleConfirm() {
    if (!identification.phone.trim()) {
      setError(t("mkt2.checkoutSteps.informeUmTelefoneParaFinalizar"));
      return;
    }
    setLoading(true);
    setError("");
    try {
      const shippingAddress = {
        ...address,
        district: address.district,
        recipient: identification.name,
        phone: identification.phone,
      };
      const method = deliveryMethod === "PICKUP_LOCAL" ? "PICKUP_LOCAL" : "DELIVERY_LOCAL";
      const pay =
        paymentMethod === "CARD" ? "CARD" : paymentMethod === "CASH" ? "CASH" : "PIX";
      const order = await checkoutFromServerCart({
        deliveryMethod: method,
        paymentMethod: pay,
        phone: identification.phone,
        notes: deliveryNotes || undefined,
        address: {
          street: shippingAddress.street,
          number: shippingAddress.number,
          complement: shippingAddress.complement,
          district: shippingAddress.district,
          city: shippingAddress.city,
          state: shippingAddress.state,
          zipCode: shippingAddress.zipCode,
        },
        couponCode: coupon || undefined,
        idempotencyKey: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `chk${Date.now()}`,
      });
      setConfirmedOrder(order);
      clearCart();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("mkt2.checkoutSteps.erroAoConfirmarPedido"));
    } finally {
      setLoading(false);
    }
  }

  const isPickup = deliveryMethod === "PICKUP_LOCAL" || deliveryMethod === "PICKUP_SCHEDULED";

  if (confirmedOrder) {
    return (
      <Card className="border-ecopet-green/30 bg-ecopet-green/5">
        <CardContent className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-16 w-16 text-ecopet-green" />
          <h2 className="mt-4 font-display text-2xl font-bold">{t("mkt.checkoutSteps.pedidoConfirmado")}</h2>
          <p className="mt-2 text-ecopet-gray">{t("mkt.checkoutSteps.pedido")}{confirmedOrder.orderNumber} registrado com sucesso.</p>
          {confirmedOrder.pickupQrCode && (
            <div className="mx-auto mt-4 max-w-md rounded-xl border bg-white p-4 text-left text-sm">
              <p className="flex items-center gap-2 font-semibold"><QrCode className="h-4 w-4" />QR Code de retirada</p>
              <p className="mt-2 break-all font-mono text-xs">{confirmedOrder.pickupQrCode}</p>
            </div>
          )}
          {confirmedOrder.trackingCode && (
            <p className="mt-3 flex items-center justify-center gap-2 text-sm"><Truck className="h-4 w-4" />Rastreio: {confirmedOrder.trackingCode}</p>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-6">
        <div className="flex gap-1 overflow-x-auto pb-2">
          {STEPS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                step === s.id ? "bg-ecopet-green text-white" : step > s.id ? "bg-ecopet-green/20 text-ecopet-green" : "bg-ecopet-gray/10"
              )}
            >
              {s.id}. {t(s.label as TranslationKey)}
            </button>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t(STEPS[step - 1].label as TranslationKey)}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {step === 1 && (
              <>
                <Input placeholder="Nome completo" value={identification.name} onChange={(e) => setIdentification({ ...identification, name: e.target.value })} />
                <Input placeholder={t("mkt.checkoutSteps.eMail")} type="email" value={identification.email} onChange={(e) => setIdentification({ ...identification, email: e.target.value })} />
                <Input placeholder="Telefone" value={identification.phone} onChange={(e) => setIdentification({ ...identification, phone: e.target.value })} />
              </>
            )}

            {step === 2 && (
              <>
                <AddressFormWithMaps
                  value={address}
                  onChange={setAddress}
                  title={t("mkt.checkoutSteps.enderecoDeEntrega")}
                  idPrefix="checkout-delivery"
                  variant="compact"
                />
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={useAlternateAddress} onChange={(e) => setUseAlternateAddress(e.target.checked)} className="accent-ecopet-green" />
                  {t("mkt.checkoutSteps.receberEmEnderecoAlternativo")}
                </label>
                {useAlternateAddress && (
                  <AddressFormWithMaps
                    value={alternateAddress}
                    onChange={setAlternateAddress}
                    title={t("mkt.checkoutSteps.enderecoAlternativo")}
                    idPrefix="checkout-alt"
                    variant="compact"
                  />
                )}
              </>
            )}

            {step === 3 && (
              <>
                <div className="grid gap-2">
                  {deliveryMethods.map((m) => (
                    <label key={m.method} className={cn(
                      "flex cursor-pointer items-center justify-between rounded-xl border p-4 hover:border-ecopet-green",
                      deliveryMethod === m.method && "border-ecopet-green bg-ecopet-green/5"
                    )}>
                      <div className="flex items-center gap-2">
                        <input type="radio" name="delivery" checked={deliveryMethod === m.method} onChange={() => setDeliveryMethod(m.method)} className="accent-ecopet-green" />
                        <span className="text-sm font-medium">{m.label}</span>
                      </div>
                      <span className="text-sm text-ecopet-green">{m.fee === 0 ? t("mkt3.steps.free") : formatMpPrice(m.fee)}</span>
                    </label>
                  ))}
                </div>

                {(deliveryMethod === "DELIVERY_SCHEDULED" || deliveryMethod === "PICKUP_SCHEDULED") && (
                  <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
                )}

                {isPickup && pickupInfo && (
                  <div className="rounded-xl border border-ecopet-green/20 bg-ecopet-green/5 p-4 text-sm space-y-2">
                    <p className="flex items-center gap-2 font-semibold"><MapPin className="h-4 w-4" />{t("mkt.checkoutSteps.localDeRetirada")}</p>
                    {pickupInfo.address && (
                      <p>{pickupInfo.address.street}, {pickupInfo.address.number} — {pickupInfo.address.city}/{pickupInfo.address.state}</p>
                    )}
                    {pickupInfo.hours && <p>{t("mkt.checkoutSteps.horario")} {pickupInfo.hours}</p>}
                    {pickupInfo.responsible && <p>{t("mkt.checkoutSteps.responsavel")} {pickupInfo.responsible}</p>}
                    {pickupInfo.instructions && <p className="caption-text">{pickupInfo.instructions}</p>}
                    <label className="flex items-center gap-2 pt-2">
                      <input type="checkbox" checked={thirdParty.enabled} onChange={(e) => setThirdParty({ ...thirdParty, enabled: e.target.checked })} className="accent-ecopet-green" />
                      Retirada por terceiro
                    </label>
                    {thirdParty.enabled && (
                      <div className="grid grid-cols-2 gap-2">
                        <Input placeholder={t("mkt.checkoutSteps.nomeDoTerceiro")} value={thirdParty.name} onChange={(e) => setThirdParty({ ...thirdParty, name: e.target.value })} />
                        <Input placeholder="Documento" value={thirdParty.document} onChange={(e) => setThirdParty({ ...thirdParty, document: e.target.value })} />
                      </div>
                    )}
                  </div>
                )}

                {cart.some((c) => c.type === "service") && (
                  <select className="flex h-11 w-full rounded-xl border px-4 text-sm" value={serviceMode} onChange={(e) => setServiceMode(e.target.value as typeof serviceMode)}>
                    <option value="">{t("mkt.checkoutSteps.modalidadeDoServico")}</option>
                    <option value="IN_PERSON">{t("mkt.checkoutSteps.presencialLocalDoParceiro")}</option>
                    <option value="HOME">{t("mkt.checkoutSteps.domiciliarSeuEndereco")}</option>
                    <option value="ONLINE">{t("mkt.checkoutSteps.onlineLinkChatVideo")}</option>
                  </select>
                )}

                <textarea
                  className="flex min-h-[80px] w-full rounded-xl border px-4 py-3 text-sm"
                  placeholder={t("mkt.checkoutSteps.observacoesDeEntregaAgendamento")}
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                />
              </>
            )}

            {step === 4 && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  {PAYMENT_OPTIONS.map((m) => (
                    <label key={m.value} className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-xl border p-4 hover:border-ecopet-green",
                      paymentMethod === m.value && "border-ecopet-green bg-ecopet-green/5"
                    )}>
                      <input type="radio" name="payment" checked={paymentMethod === m.value} onChange={() => setPaymentMethod(m.value)} className="accent-ecopet-green" />
                      <span>{m.label}</span>
                      {m.value === "WALLET" && <span className="ml-auto text-xs text-ecopet-green">{formatMpPrice(walletBalance)}</span>}
                    </label>
                  ))}
                </div>
                <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-900 dark:text-amber-100">
                  {t("mkt.checkoutSteps.pagamentoRealSeraAtivadoNa")}
                </p>
                {paymentMethod === "WALLET" && walletBalance < grandTotal && (
                  <p className="text-sm text-red-500">{t("mkt.checkoutSteps.saldoInsuficienteDisponivel")} {formatMpPrice(walletBalance)}</p>
                )}
                {paymentMethod === "CARD" && (
                  <>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={useBillingAddress} onChange={(e) => setUseBillingAddress(e.target.checked)} className="accent-ecopet-green" />
                      {t("mkt.checkoutSteps.enderecoDeCobrancaDiferenteDo")}
                    </label>
                    {useBillingAddress && (
                      <AddressFormWithMaps
                        value={billingAddress}
                        onChange={setBillingAddress}
                        title={t("mkt.checkoutSteps.enderecoDeCobranca")}
                        idPrefix="checkout-billing"
                        variant="compact"
                      />
                    )}
                  </>
                )}
                <div className="flex gap-2">
                  <Input placeholder={t("mkt.checkoutSteps.cupomDeDesconto")} value={couponInput} onChange={(e) => setCouponInput(e.target.value)} />
                  <Button variant="outline" onClick={tryCoupon}>Aplicar</Button>
                </div>
                {couponMsg && <p className={cn("text-sm", coupon ? "text-ecopet-green" : "text-red-500")}>{couponMsg}</p>}
              </>
            )}

            {step === 5 && (
              <div className="space-y-3 text-sm">
                <p><strong>Cliente:</strong> {identification.name} · {identification.email}</p>
                <p><strong>{t("mkt3.steps.deliveryLabel")}</strong> {deliveryMethods.find((m) => m.method === deliveryMethod)?.label ?? deliveryMethod}</p>
                <p><strong>{t("mkt3.steps.paymentLabel")}</strong> {t((PAYMENT_OPTIONS.find((p) => p.value === paymentMethod)?.label ?? "mkt3.pay.pix") as TranslationKey)}</p>
                {cart.map((item) => (
                  <div key={item.id} className="flex justify-between border-b border-ecopet-gray/10 pb-2">
                    <span>{item.quantity}x {item.name}</span>
                    <span>{formatMpPrice(item.price * item.quantity)}</span>
                  </div>
                ))}
              </div>
            )}

            {step === 6 && (
              <p className="text-sm text-ecopet-gray">
                {t("mkt.checkoutSteps.reviseSeusDadosEConfirme")}
              </p>
            )}

            {error && <p className="text-sm text-red-500">{error}</p>}

            <div className="flex gap-2 pt-2">
              {step > 1 && <Button variant="outline" onClick={() => setStep(step - 1)}>{t("mkt.checkoutSteps.voltar")}</Button>}
              {step < 6 ? (
                <Button className="flex-1" onClick={() => setStep(step + 1)}>{t("mkt.checkoutSteps.continuar")}</Button>
              ) : (
                <Button className="flex-1" size="lg" onClick={handleConfirm} disabled={loading || (paymentMethod === "WALLET" && walletBalance < grandTotal)}>
                  {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t("mkt3.steps.processing")}</> : t("mkt3.steps.confirmOrder")}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="h-fit">
        <CardHeader>
          <CardTitle>Resumo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span>{formatMpPrice(cartSubtotal())}</span></div>
          <div className="flex justify-between"><span>{t("mkt.checkoutSteps.freteRetirada")}</span><span>{shippingFee === 0 ? t("mkt3.steps.free") : formatMpPrice(shippingFee)}</span></div>
          {discount() > 0 && <div className="flex justify-between text-ecopet-green"><span>Desconto</span><span>-{formatMpPrice(discount())}</span></div>}
          <div className="flex justify-between text-lg font-bold"><span>{t("mkt.checkoutSteps.total")}</span><span className="text-ecopet-green">{formatMpPrice(grandTotal)}</span></div>
          <p className="pt-2 text-xs text-ecopet-gray">{cart.length} item(ns) · Checkout EccoPet</p>
        </CardContent>
      </Card>
    </div>
  );
}
