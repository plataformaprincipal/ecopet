import type { LegalSection } from "@/components/shared/legal/legal-page-layout";

export const CLIENT_COMMERCE_POLICY_SECTIONS: Record<
  "trocas" | "cancelamento" | "reembolso" | "servicos",
  { title: string; updatedAt: string; sections: LegalSection[] }
> = {
  trocas: {
    title: "Política de Trocas e Devoluções",
    updatedAt: "17 de dezembro de 2026",
    sections: [
      {
        title: "1. Seus direitos",
        paragraphs: [
          "Esta política segue o Código de Defesa do Consumidor (Lei 8.078/1990) e o Decreto 7.962/2013. Nenhuma regra da EccoPet ou de um parceiro reduz os direitos que a lei garante a você.",
        ],
      },
      {
        title: "2. Arrependimento: 7 dias após o recebimento",
        paragraphs: [
          "Em compras feitas pela internet, você pode desistir em até 7 dias corridos, contados do recebimento do produto ou da contratação do serviço, sem precisar dar um motivo (art. 49 do CDC).",
          "Nesse caso devolvemos o valor integral pago, incluindo o frete de entrega. O frete da devolução também não é cobrado de você.",
          "Pedimos que o produto volte com os acessórios e, se possível, na embalagem original. Isso agiliza a análise, mas não é condição para exercer o direito.",
        ],
      },
      {
        title: "3. Produto com defeito ou diferente do pedido",
        paragraphs: [
          "Você pode reclamar de defeito em até 30 dias para produtos não duráveis (como ração, petiscos, areia e itens de higiene) e em até 90 dias para produtos duráveis (como coleiras, camas, brinquedos e acessórios). Para defeito que só aparece com o uso, o prazo conta a partir de quando ele for percebido (art. 26 do CDC).",
          "O parceiro tem até 30 dias para resolver. Se não resolver, você escolhe entre: troca por outro produto igual, devolução do dinheiro corrigido ou abatimento proporcional do preço (art. 18 do CDC).",
          "Produto errado, incompleto, vencido ou danificado na entrega: avise em até 7 dias pelo pedido e enviamos a troca ou o reembolso sem custo para você.",
        ],
      },
      {
        title: "4. Troca por gosto, tamanho ou modelo",
        paragraphs: [
          "Fora dos casos acima, a troca por preferência (por exemplo, outro tamanho de coleira) depende da política do parceiro que vendeu o produto, informada na página do produto. Alimentos e itens de higiene abertos não são trocados por preferência, por segurança sanitária do seu pet.",
        ],
      },
      {
        title: "5. Serviços e itens digitais",
        paragraphs: [
          "Serviços (banho, tosa, consultas, hospedagem) podem ser cancelados conforme a Política de Cancelamento. Se o serviço foi prestado com falha, você pode pedir que seja refeito ou o reembolso proporcional (art. 20 do CDC).",
          "Ferramentas da EccoPet AI e planos digitais: você pode desistir em até 7 dias da contratação. Se o conteúdo já foi usado, analisamos o caso individualmente, sempre respeitando o CDC.",
        ],
      },
      {
        title: "6. Como pedir",
        paragraphs: [
          "Acesse Meus pedidos, abra o pedido e toque em Preciso de ajuda. Escolha troca ou devolução e, se houver defeito, envie uma foto. Você recebe um protocolo e todas as atualizações por e-mail.",
          "Se preferir, fale com o Suporte EccoPet pelo chat do site ou pelo WhatsApp informado no rodapé.",
          "Quando a devolução é aprovada, enviamos as instruções de postagem ou coleta. O reembolso segue a Política de Reembolso.",
        ],
      },
    ],
  },
  cancelamento: {
    title: "Política de Cancelamento",
    updatedAt: "17 de dezembro de 2026",
    sections: [
      {
        title: "1. Antes do pagamento",
        paragraphs: [
          "Enquanto o pagamento não foi aprovado (por exemplo, Pix ou boleto ainda não pagos), você pode cancelar o pedido a qualquer momento em Meus pedidos. Nada é cobrado.",
          "Pix e boleto não pagos dentro do prazo de validade expiram, e o pedido é cancelado sem cobrança.",
        ],
      },
      {
        title: "2. Depois do pagamento, antes do envio",
        paragraphs: [
          "Se o produto ainda não foi enviado, peça o cancelamento em Meus pedidos → Preciso de ajuda. O valor é devolvido integralmente, conforme a Política de Reembolso.",
          "Se o parceiro recusar ou não aceitar o pedido no prazo, o pedido é cancelado e o reembolso é feito automaticamente, sem você precisar pedir.",
        ],
      },
      {
        title: "3. Depois do envio",
        paragraphs: [
          "Com o produto já a caminho, você pode recusar a entrega ou usar o direito de arrependimento de 7 dias após o recebimento, descrito na Política de Trocas e Devoluções.",
        ],
      },
      {
        title: "4. Serviços agendados",
        paragraphs: [
          "Até o parceiro aceitar o agendamento, o cancelamento tem reembolso integral. Depois do aceite, vale a regra de cancelamento do serviço, informada antes da contratação. Se o parceiro cancelar ou não comparecer, você recebe o reembolso integral.",
        ],
      },
      {
        title: "5. Planos e assinaturas",
        paragraphs: [
          "Você pode cancelar a renovação quando quiser, em Minha conta. O acesso continua até o fim do período já pago. Nos primeiros 7 dias após a contratação, o cancelamento dá direito ao reembolso integral.",
        ],
      },
      {
        title: "6. Confirmação",
        paragraphs: [
          "Todo cancelamento é confirmado por e-mail, com o número do pedido e a previsão do reembolso, quando houver.",
        ],
      },
    ],
  },
  reembolso: {
    title: "Política de Reembolso",
    updatedAt: "17 de dezembro de 2026",
    sections: [
      {
        title: "1. Quando há reembolso",
        paragraphs: ["Você recebe o dinheiro de volta quando:"],
        list: [
          "cancela um pedido pago antes do envio ou um serviço dentro do prazo;",
          "desiste da compra em até 7 dias após o recebimento (direito de arrependimento);",
          "o produto tem defeito que não foi resolvido em 30 dias, ou chegou errado, incompleto, vencido ou danificado;",
          "o parceiro recusa ou não aceita o pedido, ou não comparece ao serviço agendado.",
        ],
      },
      {
        title: "2. Como o dinheiro volta",
        paragraphs: [
          "O reembolso é feito pelo mesmo meio usado no pagamento, pelo Mercado Pago. Em caso de arrependimento, devolvemos o valor integral, incluindo o frete.",
          "Pix: o valor volta para a conta de origem, em geral em até 2 dias úteis após a aprovação do reembolso.",
          "Cartão de crédito: o estorno é enviado ao banco emissor e aparece na sua fatura em até 2 faturas, conforme o prazo do emissor. Compras parceladas são estornadas por inteiro, e as parcelas futuras deixam de ser cobradas.",
          "Saldo Mercado Pago: o valor volta para o saldo, em geral no mesmo dia.",
        ],
      },
      {
        title: "3. Prazos",
        paragraphs: [
          "Cancelamentos antes do envio e recusas do parceiro são reembolsados automaticamente. Nas devoluções, o reembolso é iniciado em até 5 dias úteis após recebermos o produto de volta ou aprovarmos a solicitação.",
          "Você recebe um e-mail quando o reembolso é iniciado, com o valor e o meio de pagamento.",
        ],
      },
      {
        title: "4. Reembolso parcial",
        paragraphs: [
          "Se só parte do pedido for devolvida ou cancelada, devolvemos o valor correspondente a esses itens. O e-mail de confirmação mostra o valor exato.",
        ],
      },
      {
        title: "5. Contestação no cartão",
        paragraphs: [
          "Antes de contestar uma compra com o banco, fale com a gente: na maioria dos casos resolvemos mais rápido pelo próprio pedido. Contestações abertas diretamente no banco seguem o processo do emissor e podem levar mais tempo.",
        ],
      },
      {
        title: "6. Ajuda",
        paragraphs: [
          "Se o reembolso não aparecer dentro desses prazos, fale com o Suporte EccoPet pelo chat do site ou pelo WhatsApp do rodapé, informando o número do pedido.",
        ],
      },
    ],
  },
  servicos: {
    title: "Política de Serviços e Termos do Marketplace",
    updatedAt: "6 de outubro de 2026",
    sections: [
      {
        title: "1. Prestação por parceiros",
        paragraphs: [
          "Serviços de clínicas, profissionais e lojas são prestados pelo seller habilitado. A EccoPet intermedia pagamento, pedido e suporte tecnológico.",
        ],
      },
      {
        title: "2. Avaliação",
        paragraphs: [
          "Avaliações públicas existem para parceiros, produtos e serviços de parceiros, somente após entrega ou conclusão, com selo de compra verificada.",
          "Serviços próprios da EccoPet e EccoPet AI não exibem avaliações públicas neste momento.",
        ],
      },
    ],
  },
};
