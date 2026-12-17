"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MercadoPagoCheckout } from "@/components/features/marketplace/mercado-pago-checkout";

export function CheckoutPayAgain(props: {
  orderId: string;
  amount: number;
  payerEmail: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <p className="text-sm text-green-700" role="status">
        {t("pnl.checkoutPayAgain.pagamentoAtualizadoAtualizeAPagina")}
      </p>
    );
  }

  if (!open) {
    return (
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        {t("pnl.checkoutPayAgain.pagarTentarNovamente")}
      </Button>
    );
  }

  return (
    <div className="text-left">
      <MercadoPagoCheckout
        orderId={props.orderId}
        amount={props.amount}
        payerEmail={props.payerEmail}
        onPaid={() => setDone(true)}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}
