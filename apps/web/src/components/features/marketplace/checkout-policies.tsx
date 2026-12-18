import { T } from "@/components/shared/i18n/t";
import Link from "next/link";

export function CheckoutPolicies({ className }: { className?: string }) {
  return (
    <section
      className={className}
      aria-labelledby="checkout-policies-title"
    >
      <h3 id="checkout-policies-title" className="text-sm font-semibold">
        Troca, reembolso e cancelamento
      </h3>
      <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
        <li>
          <strong className="text-[var(--ep-fg)]">Arrependimento:</strong> <T k="pnl.checkoutPolicies.vocePodeDesistirEmAte" />
        </li>
        <li>
          <strong className="text-[var(--ep-fg)]">Defeito:</strong> <T k="pnl.checkoutPolicies.reclameEmAte30Dias" />
        </li>
        <li>
          <strong className="text-[var(--ep-fg)]">Cancelamento:</strong> <T k="pnl.checkoutPolicies.emMeusPedidosEnquantoO" />
        </li>
      </ul>
      <p className="mt-2 text-xs">
        <Link href="/legal/cliente/trocas" className="text-ecopet-green underline">
          <T k="pnl.checkoutPolicies.trocasEDevolucoes" />
        </Link>
        {" · "}
        <Link href="/legal/cliente/cancelamento" className="text-ecopet-green underline">
          Cancelamento
        </Link>
        {" · "}
        <Link href="/legal/cliente/reembolso" className="text-ecopet-green underline">
          Reembolso
        </Link>
        {" · "}
        <Link href="/legal/cliente/termos" className="text-ecopet-green underline">
          Termos completos
        </Link>
      </p>
    </section>
  );
}
