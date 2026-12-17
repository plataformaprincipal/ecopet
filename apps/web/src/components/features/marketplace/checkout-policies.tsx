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
          <strong className="text-[var(--ep-fg)]">Arrependimento:</strong> você pode desistir em até 7
          dias após o recebimento e recebe o valor integral de volta, incluindo o frete.
        </li>
        <li>
          <strong className="text-[var(--ep-fg)]">Defeito:</strong> reclame em até 30 dias (ração,
          higiene) ou 90 dias (acessórios). Trocamos ou devolvemos o dinheiro.
        </li>
        <li>
          <strong className="text-[var(--ep-fg)]">Cancelamento:</strong> em Meus pedidos, enquanto o
          pedido não foi enviado. O reembolso volta pelo mesmo meio de pagamento, e tudo é confirmado
          por e-mail.
        </li>
      </ul>
      <p className="mt-2 text-xs">
        <Link href="/legal/cliente/trocas" className="text-ecopet-green underline">
          Trocas e devoluções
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
