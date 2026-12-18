/**
 * Tabela comercial premium EccoPet — 18/12/2026 (ECCOPET_TABELA_COMERCIAL_PREMIUM_ENTREGAS.pdf).
 * 195 ofertas em 17 famílias. Gerado a partir do PDF enviado pelo dono; não editar preços aqui
 * sem nova versão da tabela. "legacy" = SKUs do catálogo oficial (BR-2026.08-v1) que a oferta substitui.
 * Preços são "propostos": nada é vendável sem homologação + aprovação do Admin (gate de monetização).
 */

export type CommercialFamily =
  | "MKP"
  | "EMG"
  | "SUB"
  | "CRD"
  | "DRE"
  | "INT"
  | "STU"
  | "CAR"
  | "PRT"
  | "ADS"
  | "SOC"
  | "MPT"
  | "IOT"
  | "BIZ"
  | "APX"
  | "ACD"
  | "ONG";

export type TableCycle =
  | "once"
  | "month"
  | "event"
  | "hour"
  | "free"
  | "partner"
  | "period"
  | "campaign";

export type CommercialOffer = {
  id: string;
  family: CommercialFamily;
  offer: string;
  priceLabel: string;
  priceCents: number | null;
  annualCents: number | null;
  cycle: TableCycle;
  /** Comissão EccoPet declarada na tabela (bps). */
  commissionBps: number | null;
  deliver: string;
  accept: string;
  legacy: string[];
};

export const COMMERCIAL_TABLE_VERSION = "TABELA-PREMIUM-2026-12-18";

export const COMMERCIAL_FAMILY_NAMES: Record<CommercialFamily, string> = {
  MKP: "Marketplace e serviços de parceiros",
  EMG: "EccoPet Emergency",
  SUB: "Assinaturas One, Pro e AI",
  CRD: "EccoPet Credits",
  DRE: "Dr. Ecco | análises e relatórios",
  INT: "EccoPet Intelligence",
  STU: "EccoPet Studio",
  CAR: "EccoPet Care",
  PRT: "EccoPet Protect",
  ADS: "EccoPet Ads",
  SOC: "Rede social premium",
  MPT: "Meu Pet | produtos digitais",
  IOT: "EccoPet IoT",
  BIZ: "EccoPet Business",
  APX: "EccoPet API e integrações",
  ACD: "EccoPet Academy",
  ONG: "ONGs, patrocínios e impacto social",
};

export const COMMERCIAL_TABLE: CommercialOffer[] = [
  {
    id: "MKP-01",
    family: "MKP",
    offer: "Alimentação, suplementos e rações",
    priceLabel: "Preço do parceiro 12% de comissão",
    priceCents: null,
    annualCents: null,
    cycle: "partner",
    commissionBps: 1200,
    deliver:
      "Catálogo com composição, espécie, peso, validade, preço e estoque; entrega física, rastreio e pós-venda.",
    accept:
      "Compra teste de item em estoque; baixa de estoque, confirmação de entrega e registro da comissão de 12%.",
    legacy: ["MKT-001", "MKT-002", "MKT-003", "MKT-004", "MKT-005"],
  },
  {
    id: "MKP-02",
    family: "MKP",
    offer: "Acessórios, higiene e demais produtos",
    priceLabel: "Preço do parceiro 12% de comissão",
    priceCents: null,
    annualCents: null,
    cycle: "partner",
    commissionBps: 1200,
    deliver:
      "Variações, descrição, fotos, preço, disponibilidade, frete e prazo informados antes de pagar.",
    accept:
      "Pedido com variação correta; rastreio, cancelamento e devolução refletidos no saldo do parceiro.",
    legacy: [
      "MKT-006",
      "MKT-007",
      "MKT-008",
      "MKT-009",
      "MKT-010",
      "MKT-011",
      "MKT-012",
      "MKT-013",
      "MKT-014",
      "MKT-015",
      "MKT-016",
      "MKT-017",
      "MKT-018",
      "MKT-019",
      "MKT-020",
      "MKT-021",
      "MKT-022",
      "MKT-023",
      "MKT-024",
      "MKT-025",
      "MKT-026",
      "MKT-027",
    ],
  },
  {
    id: "MKP-03",
    family: "MKP",
    offer: "Banho, tosa e estética",
    priceLabel: "Preço do parceiro 12% de comissão",
    priceCents: null,
    annualCents: null,
    cycle: "partner",
    commissionBps: 1200,
    deliver:
      "Serviço com porte aceito, duração, preço, endereço e horário; confirmação pelo estabelecimento.",
    accept:
      "Agendar, impedir conflito, confirmar serviço realizado e permitir avaliação/reembolso aplicável.",
    legacy: ["SRV-001", "SRV-002", "SRV-003"],
  },
  {
    id: "MKP-04",
    family: "MKP",
    offer: "Hotel e creche pet",
    priceLabel: "Preço do parceiro 12% de comissão",
    priceCents: null,
    annualCents: null,
    cycle: "partner",
    commissionBps: 1200,
    deliver:
      "Reserva por período, requisitos de admissão, vagas e preço total; confirmação e instruções de chegada.",
    accept:
      "Simular reserva com datas e animal; bloquear vaga ocupada e conciliar conclusão.",
    legacy: ["SRV-004", "SRV-005", "SRV-007", "SRV-017"],
  },
  {
    id: "MKP-05",
    family: "MKP",
    offer: "Pet sitter e dog walker",
    priceLabel: "Preço do parceiro 12% de comissão",
    priceCents: null,
    annualCents: null,
    cycle: "partner",
    commissionBps: 1200,
    deliver:
      "Solicitação por local, data, duração e animal; profissional aceita e registra realização.",
    accept:
      "Simular aceite, reagendamento, cancelamento e evidência da visita ou passeio.",
    legacy: ["SRV-006", "SRV-008"],
  },
  {
    id: "MKP-06",
    family: "MKP",
    offer: "Adestramento e comportamento",
    priceLabel: "Preço do parceiro 12% de comissão",
    priceCents: null,
    annualCents: null,
    cycle: "partner",
    commissionBps: 1200,
    deliver:
      "Contratação com objetivo, duração, modalidade e profissional; registro de sessão e acompanhamento.",
    accept:
      "Agenda confirmada, sessão concluída e histórico visível no pedido.",
    legacy: ["SRV-009", "SRV-010"],
  },
  {
    id: "MKP-07",
    family: "MKP",
    offer: "Transporte pet",
    priceLabel: "Preço do parceiro 12% de comissão",
    priceCents: null,
    annualCents: null,
    cycle: "partner",
    commissionBps: 1200,
    deliver:
      "Origem, destino, condições de transporte, preço e janela; acompanhamento da coleta e entrega.",
    accept:
      "Validar rota/área, confirmar coleta e destino; gerar comprovante de prestação.",
    legacy: ["SRV-011", "SRV-012", "SRV-013", "SRV-016"],
  },
  {
    id: "MKP-08",
    family: "MKP",
    offer: "Serviços domiciliares",
    priceLabel: "Preço do parceiro 12% de comissão",
    priceCents: null,
    annualCents: null,
    cycle: "partner",
    commissionBps: 1200,
    deliver:
      "Endereço autorizado, escopo, agenda, prestador e instruções; registro da visita.",
    accept: "Testar elegibilidade regional, aceite, conclusão e avaliação.",
    legacy: ["SRV-021", "SRV-022", "SAU-057"],
  },
  {
    id: "MKP-09",
    family: "MKP",
    offer: "Consultas veterinárias",
    priceLabel: "Preço do parceiro 12% de comissão",
    priceCents: null,
    annualCents: null,
    cycle: "partner",
    commissionBps: 1200,
    deliver:
      "Agendamento com profissional habilitado, modalidade permitida, valor e disponibilidade; registro de atendimento.",
    accept:
      "Validar cadastro e prontidão; comprovar realização sem substituir ato profissional por IA.",
    legacy: [
      "SAU-001",
      "SAU-002",
      "SAU-003",
      "SAU-039",
      "SAU-040",
      "SAU-041",
      "SAU-042",
      "SAU-043",
      "SAU-044",
      "SAU-045",
      "SAU-046",
      "SAU-047",
      "SAU-051",
      "SAU-052",
    ],
  },
  {
    id: "MKP-10",
    family: "MKP",
    offer: "Exames, vacinação e check-up",
    priceLabel: "Preço do parceiro 12% de comissão",
    priceCents: null,
    annualCents: null,
    cycle: "partner",
    commissionBps: 1200,
    deliver:
      "Reserva com estabelecimento/profissional habilitado, preparo, preço e entrega segura de comprovante/resultados quando aplicável.",
    accept:
      "Agendar, confirmar execução e disponibilizar documento fornecido, sem inventar resultado.",
    legacy: [
      "SAU-016",
      "SAU-017",
      "SAU-018",
      "SAU-019",
      "SAU-020",
      "SAU-021",
      "SAU-022",
      "SAU-023",
      "SAU-024",
      "SAU-025",
      "SAU-026",
      "SAU-027",
      "SAU-028",
    ],
  },
  {
    id: "MKP-11",
    family: "MKP",
    offer: "Procedimentos e demais serviços veterinários",
    priceLabel: "Preço do parceiro 12% de comissão",
    priceCents: null,
    annualCents: null,
    cycle: "partner",
    commissionBps: 1200,
    deliver:
      "Orçamento aceito, escopo, profissional, prazos, consentimentos aplicáveis e acompanhamento.",
    accept:
      "Validar preço/consentimento, registrar prestação e pós-venda; regras profissionais aprovadas.",
    legacy: [
      "SAU-031",
      "SAU-032",
      "SAU-033",
      "SAU-034",
      "SAU-035",
      "SAU-036",
      "SAU-037",
      "SAU-038",
      "SAU-048",
      "SAU-049",
      "SAU-050",
      "SAU-053",
      "SAU-054",
      "SAU-055",
      "SAU-056",
    ],
  },
  {
    id: "EMG-01",
    family: "EMG",
    offer: "Encaminhamento emergencial",
    priceLabel: "R$ 29,90 Avulso",
    priceCents: 2990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Busca prioritária de profissional disponível e encaminhamento confirmado; exibir contato, endereço/modalidade e status.",
    accept:
      "Testar aceite real, timeout, recusa e reencaminhamento. Sem profissional confirmado, não cobrar taxa ou estornar.",
    legacy: ["SAU-004", "SAU-005"],
  },
  {
    id: "EMG-02",
    family: "EMG",
    offer: "Avaliação remota por profissional habilitado",
    priceLabel: "R$ 89,90 Avulso",
    priceCents: 8990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Atendimento remoto efetivamente realizado por veterinário habilitado, quando permitido; registro e orientações do profissional.",
    accept:
      "Validar registro, modalidade e disponibilidade; confirmar sessão realizada. Não usar IA como substituta.",
    legacy: ["SAU-007", "SAU-008"],
  },
  {
    id: "EMG-03",
    family: "EMG",
    offer: "Encaminhamento especializado",
    priceLabel: "R$ 49,90 Avulso",
    priceCents: 4990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Encaminhamento para especialista compatível com espécie, urgência e necessidade informada.",
    accept:
      "Testar filtros, aceite do especialista e confirmação ao tutor; sem garantia de vaga sem aceite.",
    legacy: [],
  },
  {
    id: "EMG-04",
    family: "EMG",
    offer: "Organização documental emergencial",
    priceLabel: "R$ 39,90 Avulso",
    priceCents: 3990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Organizar documentos já fornecidos, cronologia e dados do animal em PDF compartilhável com profissional.",
    accept:
      "Gerar PDF legível, conferir origem dos dados e acesso autorizado; não atrasar atendimento.",
    legacy: ["SAU-011"],
  },
  {
    id: "EMG-05",
    family: "EMG",
    offer: "Busca assistida especializada",
    priceLabel: "R$ 69,90 Avulso",
    priceCents: 6990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Busca assistida de serviço especializado com alternativas verificadas, contato e confirmação quando possível.",
    accept:
      "Verificar contatos/horários e cobertura; informar limites sem inventar disponibilidade.",
    legacy: [],
  },
  {
    id: "EMG-06",
    family: "EMG",
    offer: "Orientações essenciais de segurança",
    priceLabel: "Gratuito",
    priceCents: 0,
    annualCents: null,
    cycle: "free",
    commissionBps: null,
    deliver:
      "Acesso imediato a sinais de alerta e orientação para procurar atendimento presencial necessário, sem pagamento.",
    accept:
      "Acessar como visitante, sem bloqueio financeiro; indisponibilidade não pode impedir orientação essencial.",
    legacy: ["AI-T09"],
  },
  {
    id: "SUB-01",
    family: "SUB",
    offer: "One Free",
    priceLabel: "Gratuito",
    priceCents: 0,
    annualCents: null,
    cycle: "free",
    commissionBps: null,
    deliver:
      "Meu Pet essencial, acesso à comunidade, pesquisa de serviços e pedidos; limites básicos e orientação de segurança gratuita.",
    accept:
      "Conta gratuita funciona sem cobrança; não libera franquia premium ou gera custo ilimitado.",
    legacy: ["ONE-000"],
  },
  {
    id: "SUB-02",
    family: "SUB",
    offer: "One Plus",
    priceLabel: "R$ 39,90/mês R$ 439,00/ano",
    priceCents: 3990,
    annualCents: 43900,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Benefícios do Free + gestão ampliada do pet, lembretes e histórico organizado; franquia de IA e documentos explicitamente limitada.",
    accept:
      "Pagamento libera somente permissões Plus; validar renovação, uso dos limites e expiração.",
    legacy: ["ONE-001"],
  },
  {
    id: "SUB-03",
    family: "SUB",
    offer: "One Care",
    priceLabel: "R$ 79,90/mês R$ 879,00/ano",
    priceCents: 7990,
    annualCents: 87900,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Plus + organização de saúde, relatórios preventivos e histórico de exames, com franquias superiores; não equivale a seguro.",
    accept:
      "Gerar relatório incluído, registrar consumo, testar bloqueio de excedente e downgrade.",
    legacy: ["ONE-002"],
  },
  {
    id: "SUB-04",
    family: "SUB",
    offer: "One Family",
    priceLabel: "R$ 129,90/mês R$ 1.429,00/ano",
    priceCents: 12990,
    annualCents: 142900,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Care + perfis de vários animais, organização familiar com compartilhamento autorizado e relatórios consolidados.",
    accept:
      "Testar múltiplos pets, acesso por membro autorizado, isolamento e limites publicados.",
    legacy: ["ONE-003"],
  },
  {
    id: "SUB-05",
    family: "SUB",
    offer: "One Global",
    priceLabel: "R$ 199,90/mês R$ 2.199,00/ano",
    priceCents: 19990,
    annualCents: 219900,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Family + organização de viagens/serviços em diferentes regiões, documentos avançados e maior franquia definida.",
    accept:
      "Testar benefício regional e entrega de documento; não prometer atendimento internacional ou cobertura.",
    legacy: ["ONE-004"],
  },
  {
    id: "SUB-06",
    family: "SUB",
    offer: "Pro Free",
    priceLabel: "Gratuito",
    priceCents: 0,
    annualCents: null,
    cycle: "free",
    commissionBps: null,
    deliver:
      "Perfil comercial básico, catálogo, pedidos e recebíveis; vendas sujeitas à comissão padrão.",
    accept:
      "Parceiro aprovado publica oferta e atende pedido; sem cobrança recorrente.",
    legacy: [],
  },
  {
    id: "SUB-07",
    family: "SUB",
    offer: "Pro Starter",
    priceLabel: "R$ 99,90/mês R$ 1.099,00/ano",
    priceCents: 9990,
    annualCents: 109900,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Free + agenda, catálogo ampliado, controle operacional e relatórios básicos de vendas/recebíveis.",
    accept:
      "Criar agenda e produto, exportar relatório real; checar permissões e limite.",
    legacy: ["PRO-001"],
  },
  {
    id: "SUB-08",
    family: "SUB",
    offer: "Pro Business",
    priceLabel: "R$ 249,90/mês R$ 2.749,00/ano",
    priceCents: 24990,
    annualCents: 274900,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Starter + CRM, automação básica de atendimento, relatórios por produto e gestão comercial.",
    accept:
      "Registrar lead, atualizar pipeline, gerar relatório com dados reais e testar automação.",
    legacy: ["PRO-002"],
  },
  {
    id: "SUB-09",
    family: "SUB",
    offer: "Pro Premium",
    priceLabel: "R$ 499,90/mês R$ 5.499,00/ano",
    priceCents: 49990,
    annualCents: 549900,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Business + gestão de equipe, permissões, BI, campanhas e recursos de IA com franquia.",
    accept:
      "Criar colaborador limitado, conferir dados de BI e consumir benefício sem duplicar cobrança.",
    legacy: ["PRO-003"],
  },
  {
    id: "SUB-10",
    family: "SUB",
    offer: "Pro Enterprise",
    priceLabel: "R$ 999,90/mês R$ 10.999,00/ano",
    priceCents: 99990,
    annualCents: 1099900,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Premium + controle avançado de unidades, integrações autorizadas, relatórios consolidados e suporte conforme escopo.",
    accept:
      "Testar segregação de unidade e relatório consolidado; validar limites de integrações e suporte.",
    legacy: ["PRO-004"],
  },
  {
    id: "SUB-11",
    family: "SUB",
    offer: "AI Free",
    priceLabel: "Gratuito",
    priceCents: 0,
    annualCents: null,
    cycle: "free",
    commissionBps: null,
    deliver:
      "Experimentação controlada do Dr. Ecco e recursos básicos sem acesso irrestrito a ferramentas caras.",
    accept:
      "Acesso gratuito com teto real, aviso de esgotamento e bloqueio de uso adicional.",
    legacy: [],
  },
  {
    id: "SUB-12",
    family: "SUB",
    offer: "AI Basic",
    priceLabel: "R$ 39,90/mês R$ 439,00/ano",
    priceCents: 3990,
    annualCents: 43900,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Acesso a ferramentas informativas essenciais e franquia mensal definida de interações/documentos simples.",
    accept:
      "Validar permissão por ferramenta, débito de franquia e acesso aos resultados.",
    legacy: ["AI_ECCOPET_PLAN", "ONE-010"],
  },
  {
    id: "SUB-13",
    family: "SUB",
    offer: "AI Plus",
    priceLabel: "R$ 89,90/mês R$ 989,00/ano",
    priceCents: 8990,
    annualCents: 98900,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Basic + análises de documentos/imagens e franquias maiores de relatórios informativos.",
    accept:
      "Executar análise multimodal, disponibilizar arquivo e respeitar consumo máximo.",
    legacy: [],
  },
  {
    id: "SUB-14",
    family: "SUB",
    offer: "AI Advanced",
    priceLabel: "R$ 169,90/mês R$ 1.869,00/ano",
    priceCents: 16990,
    annualCents: 186900,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Plus + comparação de exames e relatórios avançados com gráficos/tabelas quando pertinentes.",
    accept:
      "Gerar comparação real com fontes, medir custo e testar esgotamento da franquia.",
    legacy: [],
  },
  {
    id: "SUB-15",
    family: "SUB",
    offer: "AI Professional",
    priceLabel: "R$ 349,90/mês R$ 3.849,00/ano",
    priceCents: 34990,
    annualCents: 384900,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Advanced + maior volume de análises, documentos extensos e workflows profissionais autorizados.",
    accept:
      "Testar execução complexa e fila, exportação, limites, revisão quando exigida.",
    legacy: [],
  },
  {
    id: "SUB-16",
    family: "SUB",
    offer: "AI Enterprise",
    priceLabel: "R$ 699,90/mês R$ 7.699,00/ano",
    priceCents: 69990,
    annualCents: 769900,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Professional + recursos de equipe, governança e integrações autorizadas, com cotas e orçamento superiores.",
    accept:
      "Isolar organizações, executar integração autorizada e conferir consumo por usuário e empresa.",
    legacy: [],
  },
  {
    id: "CRD-01",
    family: "CRD",
    offer: "10 créditos",
    priceLabel: "R$ 14,90 Avulso",
    priceCents: 1490,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Adicionar 10 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução.",
    accept:
      "Recarga de exatamente 10 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,490.",
    legacy: [],
  },
  {
    id: "CRD-02",
    family: "CRD",
    offer: "25 créditos",
    priceLabel: "R$ 34,90 Avulso",
    priceCents: 3490,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Adicionar 25 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução.",
    accept:
      "Recarga de exatamente 25 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,396.",
    legacy: [],
  },
  {
    id: "CRD-03",
    family: "CRD",
    offer: "50 créditos",
    priceLabel: "R$ 64,90 Avulso",
    priceCents: 6490,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Adicionar 50 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução.",
    accept:
      "Recarga de exatamente 50 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,298.",
    legacy: [],
  },
  {
    id: "CRD-04",
    family: "CRD",
    offer: "100 créditos",
    priceLabel: "R$ 119,90 Avulso",
    priceCents: 11990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Adicionar 100 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução.",
    accept:
      "Recarga de exatamente 100 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,199.",
    legacy: [],
  },
  {
    id: "CRD-05",
    family: "CRD",
    offer: "250 créditos",
    priceLabel: "R$ 279,90 Avulso",
    priceCents: 27990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Adicionar 250 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução.",
    accept:
      "Recarga de exatamente 250 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,120.",
    legacy: [],
  },
  {
    id: "CRD-06",
    family: "CRD",
    offer: "500 créditos",
    priceLabel: "R$ 529,90 Avulso",
    priceCents: 52990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Adicionar 500 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução.",
    accept:
      "Recarga de exatamente 500 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,060.",
    legacy: [],
  },
  {
    id: "CRD-07",
    family: "CRD",
    offer: "1.000 créditos",
    priceLabel: "R$ 999,90 Avulso",
    priceCents: 99990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Adicionar 1.000 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução.",
    accept:
      "Recarga de exatamente 1.000 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,000.",
    legacy: [],
  },
  {
    id: "CRD-08",
    family: "CRD",
    offer: "2.500 créditos",
    priceLabel: "R$ 2.399,90 Avulso",
    priceCents: 239990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Adicionar 2.500 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução.",
    accept:
      "Recarga de exatamente 2.500 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 0,960.",
    legacy: [],
  },
  {
    id: "CRD-09",
    family: "CRD",
    offer: "5.000 créditos",
    priceLabel: "R$ 4.499,90 Avulso",
    priceCents: 449990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Adicionar 5.000 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução.",
    accept:
      "Recarga de exatamente 5.000 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 0,900.",
    legacy: [],
  },
  {
    id: "DRE-01",
    family: "DRE",
    offer: "Consulta informativa simples",
    priceLabel: "R$ 4,90 Avulso",
    priceCents: 490,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Resposta contextualizada a uma dúvida simples com referências quando pertinentes e indicação de limitações.",
    accept:
      "Entregar resposta registrada e legível; sinalizar incerteza e encaminhar sinais de alerta.",
    legacy: ["AI_ECCOVET", "AI-T01"],
  },
  {
    id: "DRE-02",
    family: "DRE",
    offer: "Análise de sintomas",
    priceLabel: "R$ 14,90 Avulso",
    priceCents: 1490,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Triagem informativa por sintomas e contexto, identificação de alertas e próximos passos seguros; resumo PDF.",
    accept:
      "Validar campos do animal, sinais de alerta e encaminhamento; sem diagnóstico definitivo.",
    legacy: ["AI_ECCOVET_TRIAGE", "SAU-006"],
  },
  {
    id: "DRE-03",
    family: "DRE",
    offer: "Comportamento",
    priceLabel: "R$ 24,90 Avulso",
    priceCents: 2490,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Identificar padrões relatados, fatores ambientais e sugestões de manejo não invasivo; plano e tabela de observação.",
    accept:
      "Relatório personalizado, ações praticáveis e critérios de acompanhamento; encaminhar quadro grave.",
    legacy: ["AI_ECCOBEHAVIOR"],
  },
  {
    id: "DRE-04",
    family: "DRE",
    offer: "Vacinação",
    priceLabel: "R$ 19,90 Avulso",
    priceCents: 1990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Apresentar situação vacinal com base nos registros fornecidos, lacunas e calendário informativo para revisão profissional.",
    accept:
      "Gerar tabela de datas e origem das informações; não inventar doses ou substituir orientação veterinária.",
    legacy: ["AI_ECCOVACCINE"],
  },
  {
    id: "DRE-05",
    family: "DRE",
    offer: "Nutrição básica",
    priceLabel: "R$ 24,90 Avulso",
    priceCents: 2490,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Organizar dados de alimentação, espécie, fase de vida e objetivos; avaliação informativa com tabela de rotina.",
    accept:
      "Validar dados mínimos e consistência; não prescrever dieta terapêutica sem profissional.",
    legacy: ["AI_ECCONUTRI"],
  },
  {
    id: "DRE-06",
    family: "DRE",
    offer: "RER/MER documentado",
    priceLabel: "R$ 19,90 Avulso",
    priceCents: 1990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Demonstrar cálculo de RER/MER quando adequado, parâmetros, fórmulas e premissas em documento.",
    accept:
      "Conferir cálculo determinístico, unidades e limites; não tratar estimativa como prescrição.",
    legacy: [],
  },
  {
    id: "DRE-07",
    family: "DRE",
    offer: "Fotografia",
    priceLabel: "R$ 19,90 Avulso",
    priceCents: 1990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Descrever elementos visíveis da foto e limitações da imagem; apontar necessidade de avaliação presencial quando pertinente.",
    accept:
      "Processar foto real, indicar baixa qualidade e não confirmar doença por aparência.",
    legacy: ["AI_ECCOVET_VISION", "AI_ECCODENTAL"],
  },
  {
    id: "DRE-08",
    family: "DRE",
    offer: "Alimentação",
    priceLabel: "R$ 29,90 Avulso",
    priceCents: 2990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Comparar composição/porções declaradas e contexto do pet; tabela de observações e perguntas ao veterinário.",
    accept:
      "Conferir dados de rótulo fornecidos; não inventar ingredientes nem garantir adequação clínica.",
    legacy: [],
  },
  {
    id: "DRE-09",
    family: "DRE",
    offer: "Avaliação preventiva",
    priceLabel: "R$ 39,90 Avulso",
    priceCents: 3990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Checklist preventivo personalizado por espécie e histórico; relatório de pontos a revisar com profissional.",
    accept:
      "Gerar checklist e indicar lacunas; sem certeza clínica ou diagnóstico.",
    legacy: ["AI_ECCOCHECKUP"],
  },
  {
    id: "DRE-10",
    family: "DRE",
    offer: "Rotina",
    priceLabel: "R$ 29,90 Avulso",
    priceCents: 2990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Organizar rotina diária/semanal, atividades e lembretes adequados aos dados informados.",
    accept:
      "Gerar agenda e tabela utilizáveis; salvar no Meu Pet quando autorizado.",
    legacy: [],
  },
  {
    id: "DRE-11",
    family: "DRE",
    offer: "Bem-estar",
    priceLabel: "R$ 39,90 Avulso",
    priceCents: 3990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Avaliar fatores relatados de ambiente, atividade e conforto; relatório com indicadores qualitativos.",
    accept:
      "Mostrar origem das observações, recomendações e limitações; não inventar pontuação clínica.",
    legacy: [],
  },
  {
    id: "DRE-12",
    family: "DRE",
    offer: "Evolução de peso",
    priceLabel: "R$ 29,90 Avulso",
    priceCents: 2990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Série temporal de pesos, variações e gráfico com datas e unidades; destacar dados faltantes.",
    accept:
      "Validar valores e recalcular gráfico; não impor meta clínica sem orientação veterinária.",
    legacy: ["AI_ECCOPESO"],
  },
  {
    id: "DRE-13",
    family: "DRE",
    offer: "Exame laboratorial",
    priceLabel: "R$ 39,90 Avulso",
    priceCents: 3990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Extrair resultados, unidade e referência do exame fornecido; explicar termos e sinalizar divergências para revisão.",
    accept:
      "Conferir tabela contra arquivo original e marcar dados ilegíveis; nenhum diagnóstico autônomo.",
    legacy: ["AI_ECCOVET_EXAMS", "AI-T13"],
  },
  {
    id: "DRE-14",
    family: "DRE",
    offer: "Documento veterinário",
    priceLabel: "R$ 29,90 Avulso",
    priceCents: 2990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Extrair e estruturar conteúdo de laudo/documento, resumir e organizar dúvidas e próximos passos informativos.",
    accept:
      "Gerar PDF com referência ao documento de entrada e alertar sobre campos ausentes.",
    legacy: ["AI_ECCOVET_REPORT", "SAU-010", "AI-T10"],
  },
  {
    id: "DRE-15",
    family: "DRE",
    offer: "Exame de imagem",
    priceLabel: "R$ 59,90 Avulso",
    priceCents: 5990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Organizar e explicar achados de laudo de imagem fornecido; visual auxiliar quando cabível, sem leitura diagnóstica autônoma.",
    accept:
      "Vincular laudo, apontar limitações e exigir profissional para interpretação clínica.",
    legacy: ["SAU-029", "AI-C04"],
  },
  {
    id: "DRE-16",
    family: "DRE",
    offer: "Comparação de exames",
    priceLabel: "R$ 79,90 Avulso",
    priceCents: 7990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Comparar dois ou mais registros de exames equivalentes por data, unidade e referência, com gráficos pertinentes.",
    accept:
      "Alinhar unidades, destacar valores não comparáveis e gerar PDF/tabela com dados originais.",
    legacy: [],
  },
  {
    id: "DRE-17",
    family: "DRE",
    offer: "Múltiplos exames",
    priceLabel: "R$ 99,90 Avulso",
    priceCents: 9990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Consolidar painéis/exames fornecidos, tendências e lacunas em relatório e planilha estruturada.",
    accept:
      "Testar múltiplos arquivos, rastreabilidade por origem e ausência de valores inventados.",
    legacy: [],
  },
  {
    id: "DRE-18",
    family: "DRE",
    offer: "Histórico clínico",
    priceLabel: "R$ 69,90 Avulso",
    priceCents: 6990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Organizar a cronologia de consultas, exames, medicamentos relatados e eventos, com arquivo compartilhável.",
    accept:
      "Gerar linha do tempo editável e PDF, respeitar consentimento e registrar fontes.",
    legacy: ["SAU-012", "AI-C02"],
  },
  {
    id: "DRE-19",
    family: "DRE",
    offer: "Análise multimodal avançada",
    priceLabel: "R$ 119,90 Avulso",
    priceCents: 11990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Análise informativa combinando textos, imagens e arquivos, com relatório, tabela e visualizações relevantes.",
    accept:
      "Executar processamento real de cada formato; validar fontes, conteúdo e limites clínicos.",
    legacy: [],
  },
  {
    id: "DRE-20",
    family: "DRE",
    offer: "Dossiê de saúde",
    priceLabel: "R$ 149,90 Avulso",
    priceCents: 14990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Consolidar perfil, documentos, histórico, exames e perguntas para o profissional em dossiê estruturado.",
    accept:
      "PDF navegável, anexos/links autorizados e linha do tempo; confidencialidade e integridade.",
    legacy: ["AI_PET_HEALTH_PROFILE"],
  },
  {
    id: "DRE-21",
    family: "DRE",
    offer: "Relatório PDF",
    priceLabel: "R$ 29,90 Avulso",
    priceCents: 2990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Gerar documento personalizado do conteúdo contratado, com identificação, seções e formatação institucional.",
    accept:
      "PDF abrível e pesquisável, sem cortes; conferir dados e escopo antes de entregar.",
    legacy: ["SAU-013"],
  },
  {
    id: "DRE-22",
    family: "DRE",
    offer: "Relatório XLSX",
    priceLabel: "R$ 39,90 Avulso",
    priceCents: 3990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Converter dados autorizados em planilha editável, com abas, cabeçalhos, unidades e cálculos quando aplicáveis.",
    accept:
      "Abrir XLSX, validar fórmulas e conferir valores contra dados de origem.",
    legacy: [],
  },
  {
    id: "DRE-23",
    family: "DRE",
    offer: "Relatório com gráficos",
    priceLabel: "R$ 49,90 Avulso",
    priceCents: 4990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Relatório com gráficos adequados às séries fornecidas, legenda, unidades e explicação de tendências.",
    accept:
      "Gerar gráfico real sem valores fictícios; verificar PDF legível e consistência.",
    legacy: [],
  },
  {
    id: "DRE-24",
    family: "DRE",
    offer: "Relatório com fluxogramas",
    priceLabel: "R$ 59,90 Avulso",
    priceCents: 5990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Documentar processo ou rotina em fluxograma com etapas, decisões e texto explicativo.",
    accept:
      "Gerar PDF/visual legível, validar sequência e decisões com dados do pedido.",
    legacy: [],
  },
  {
    id: "DRE-25",
    family: "DRE",
    offer: "Relatório multimídia",
    priceLabel: "R$ 89,90 Avulso",
    priceCents: 8990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Combinar relatório PDF, elementos gráficos e imagens pertinentes, além de tabelas quando necessárias.",
    accept:
      "Validar arquivos, relevância dos elementos, legibilidade e consistência entre formatos.",
    legacy: [],
  },
  {
    id: "DRE-26",
    family: "DRE",
    offer: "Planejamento nutricional",
    priceLabel: "R$ 69,90 Avulso",
    priceCents: 6990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Plano alimentar informativo, organização de refeições e perguntas para revisão profissional; tabela de acompanhamento.",
    accept:
      "Verificar contexto, limites e segurança; não prescrever tratamento alimentar ou medicamentoso.",
    legacy: [],
  },
  {
    id: "DRE-27",
    family: "DRE",
    offer: "Planejamento comportamental",
    priceLabel: "R$ 69,90 Avulso",
    priceCents: 6990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Plano de observação e manejo comportamental com objetivos, etapas e registro de evolução.",
    accept:
      "Entregar plano considerado praticável e não lesivo; indicar necessidade de especialista quando cabível.",
    legacy: [],
  },
  {
    id: "DRE-28",
    family: "DRE",
    offer: "Planejamento de rotina",
    priceLabel: "R$ 49,90 Avulso",
    priceCents: 4990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Plano semanal personalizado de cuidados e rotina, com calendário/checklist e materiais relevantes.",
    accept:
      "Testar datas, frequência e consistência com dados do animal; permitir download.",
    legacy: [],
  },
  {
    id: "DRE-29",
    family: "DRE",
    offer: "Planejamento preventivo anual",
    priceLabel: "R$ 99,90 Avulso",
    priceCents: 9990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Calendário anual preventivo informativo com lembretes, ações a discutir com veterinário e histórico.",
    accept:
      "Gerar calendário de 12 meses com eventos rastreáveis e orientação para validação profissional.",
    legacy: [],
  },
  {
    id: "DRE-30",
    family: "DRE",
    offer: "Relatório comparativo de evolução",
    priceLabel: "R$ 79,90 Avulso",
    priceCents: 7990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Comparar períodos de acompanhamento, gráficos e síntese das mudanças observadas.",
    accept:
      "Conferir datas, medidas e fontes; não inferir causalidade sem base.",
    legacy: [],
  },
  {
    id: "DRE-31",
    family: "DRE",
    offer: "Dossiê multidisciplinar",
    priceLabel: "R$ 199,90 Avulso",
    priceCents: 19990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Dossiê integrado de nutrição, comportamento, rotina, histórico e exames fornecidos, com PDF e anexos úteis.",
    accept:
      "Confirmar todos os blocos contratados, consistência documental e revisão profissional quando necessária.",
    legacy: [],
  },
  {
    id: "INT-01",
    family: "INT",
    offer: "Mapa personalizado de serviços pet",
    priceLabel: "R$ 19,90 Avulso",
    priceCents: 1990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Mapa de serviços pet filtrados por localização e categoria; lista com endereço, contato e fonte.",
    accept:
      "Geocodificar resultados reais; mapa abre, marcadores correspondem a estabelecimentos e data é visível.",
    legacy: ["AI-T03"],
  },
  {
    id: "INT-02",
    family: "INT",
    offer: "Mapeamento de clínicas",
    priceLabel: "R$ 29,90 Avulso",
    priceCents: 2990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Identificar clínicas por região, especialidade e dados disponíveis, com mapa e diretório.",
    accept:
      "Verificar fontes e coordenadas; horários e vagas não confirmados são sinalizados.",
    legacy: [],
  },
  {
    id: "INT-03",
    family: "INT",
    offer: "Comparativo regional",
    priceLabel: "R$ 39,90 Avulso",
    priceCents: 3990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Comparar serviços regionais por critérios informados, com tabela, mapa e resumo.",
    accept:
      "Conferir fontes/datas e comparabilidade; explicitar dados ausentes e evitar ranking fictício.",
    legacy: [],
  },
  {
    id: "INT-04",
    family: "INT",
    offer: "Pesquisa de fornecedores",
    priceLabel: "R$ 49,90 Avulso",
    priceCents: 4990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Pesquisar fornecedores por categoria, região, critérios comerciais e contato, em planilha/PDF.",
    accept:
      "Entregar registros verificáveis e links, sem prometer estoque ou parceria não confirmada.",
    legacy: [],
  },
  {
    id: "INT-05",
    family: "INT",
    offer: "Planejamento de viagem",
    priceLabel: "R$ 69,90 Avulso",
    priceCents: 6990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Plano de viagem com animal, checklist documental, transporte, hospedagem e roteiro quando aplicável.",
    accept:
      "Revalidar regras com fontes oficiais/fornecedores e datas; custos são estimativas identificadas.",
    legacy: ["AI-T06", "SRV-014"],
  },
  {
    id: "INT-06",
    family: "INT",
    offer: "Roteiro pet-friendly com mapa",
    priceLabel: "R$ 59,90 Avulso",
    priceCents: 5990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Roteiro de locais pet-friendly em mapa, sequenciamento, distâncias disponíveis e condições de acesso.",
    accept:
      "Mapear locais verificados e sinalizar política pet a confirmar; sem reservas automáticas.",
    legacy: [],
  },
  {
    id: "INT-07",
    family: "INT",
    offer: "Planejamento de mudança",
    priceLabel: "R$ 89,90 Avulso",
    priceCents: 8990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Plano de mudança com animal: cronograma, documentação, transporte e serviços locais, mais checklist.",
    accept:
      "Entregar etapas e fontes verificáveis, identificar dependências e custos não confirmados.",
    legacy: [],
  },
  {
    id: "INT-08",
    family: "INT",
    offer: "Pesquisa avançada de produtos",
    priceLabel: "R$ 39,90 Avulso",
    priceCents: 3990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Pesquisa de produtos com critérios do usuário e opções disponíveis em fontes reais.",
    accept:
      "Listar características, preços observados e links com data; sem inventar disponibilidade.",
    legacy: ["SAU-014"],
  },
  {
    id: "INT-09",
    family: "INT",
    offer: "Comparativo documentado de produtos",
    priceLabel: "R$ 49,90 Avulso",
    priceCents: 4990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Tabela comparativa documentada, compatibilidade, critérios e links dos produtos pesquisados.",
    accept:
      "Conferir unidades e critérios homogêneos; separar fato de avaliação e incluir fontes.",
    legacy: [],
  },
  {
    id: "INT-10",
    family: "INT",
    offer: "Relatório regional de mercado",
    priceLabel: "R$ 149,90 Avulso",
    priceCents: 14990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Relatório de mercado regional com indicadores disponíveis, mapa/segmentos e limitações da amostra.",
    accept:
      "Entregar PDF e planilha com metodologia, fontes, recorte e datas reais.",
    legacy: [],
  },
  {
    id: "INT-11",
    family: "INT",
    offer: "Estudo de concorrência",
    priceLabel: "R$ 249,90 Avulso",
    priceCents: 24990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Análise de concorrentes, posicionamento, preços observados e oportunidades; matriz comparativa.",
    accept:
      "Conferir amostra e origem dos dados, não inventar faturamento ou participação de mercado.",
    legacy: [],
  },
  {
    id: "INT-12",
    family: "INT",
    offer: "Estudo de viabilidade",
    priceLabel: "R$ 399,90 Avulso",
    priceCents: 39990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Estudo de viabilidade com premissas, custos, ponto de equilíbrio, riscos e cenários conservadores.",
    accept:
      "Planilha recalculável e PDF; parâmetros explícitos, análise de sensibilidade e sem garantia de lucro.",
    legacy: [],
  },
  {
    id: "INT-13",
    family: "INT",
    offer: "Inteligência comercial avançada",
    priceLabel: "R$ 599,90 Avulso",
    priceCents: 59990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Relatório avançado integrando dados regionais, concorrência e cenários comerciais, com recomendações fundamentadas.",
    accept:
      "Verificar fontes, consistência dos cálculos, gráficos e planos de ação; não prometer retorno.",
    legacy: [],
  },
  {
    id: "STU-01",
    family: "STU",
    offer: "Imagem personalizada",
    priceLabel: "R$ 19,90 Avulso",
    priceCents: 1990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Gerar uma imagem personalizada conforme briefing e referências autorizadas; arquivo em resolução definida.",
    accept:
      "Baixar imagem real e conferir tema, formato, resolução e direitos de uso.",
    legacy: ["AI-T08"],
  },
  {
    id: "STU-02",
    family: "STU",
    offer: "Retrato artístico",
    priceLabel: "R$ 39,90 Avulso",
    priceCents: 3990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Retrato artístico do animal com tratamento visual premium no estilo escolhido.",
    accept:
      "Conferir fidelidade ao briefing, resolução e arquivo sem artefatos relevantes.",
    legacy: [],
  },
  {
    id: "STU-03",
    family: "STU",
    offer: "Cinco imagens",
    priceLabel: "R$ 79,90 Avulso",
    priceCents: 7990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Entregar cinco imagens distintas conforme briefing, em pacote de downloads.",
    accept:
      "Validar cinco arquivos únicos com resolução prometida e conteúdo coerente.",
    legacy: [],
  },
  {
    id: "STU-04",
    family: "STU",
    offer: "Álbum digital",
    priceLabel: "R$ 99,90 Avulso",
    priceCents: 9990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Álbum digital diagramado com fotos autorizadas, capa e distribuição visual; PDF.",
    accept:
      "Conferir ordem, fotos, legibilidade e páginas sem corte; entregar arquivo completo.",
    legacy: [],
  },
  {
    id: "STU-05",
    family: "STU",
    offer: "Infográfico",
    priceLabel: "R$ 49,90 Avulso",
    priceCents: 4990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Infográfico com conteúdo fornecido, hierarquia visual, dados e fontes quando aplicáveis.",
    accept:
      "Entregar imagem/PDF, texto legível e números conferidos com a origem.",
    legacy: [],
  },
  {
    id: "STU-06",
    family: "STU",
    offer: "Fluxograma",
    priceLabel: "R$ 49,90 Avulso",
    priceCents: 4990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Fluxograma visual de processo, com decisões e sequência coerente; PDF/imagem.",
    accept: "Conferir conexões, rótulos e leitura; exportar arquivo real.",
    legacy: [],
  },
  {
    id: "STU-07",
    family: "STU",
    offer: "Material educativo",
    priceLabel: "R$ 69,90 Avulso",
    priceCents: 6990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Material educativo diagramado, adequado ao público e tema, com referências pertinentes.",
    accept:
      "PDF completo e legível, imagens autorizadas e informações revisadas.",
    legacy: [],
  },
  {
    id: "STU-08",
    family: "STU",
    offer: "Arte comercial",
    priceLabel: "R$ 59,90 Avulso",
    priceCents: 5990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Arte promocional para parceiro, adaptada à mídia e identidade informadas.",
    accept:
      "Arquivo pronto para uso no formato escolhido, com dados comerciais conferidos.",
    legacy: [],
  },
  {
    id: "STU-09",
    family: "STU",
    offer: "Cinco artes comerciais",
    priceLabel: "R$ 249,90 Avulso",
    priceCents: 24990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Cinco peças comerciais distintas organizadas por campanha/objetivo.",
    accept:
      "Verificar cinco artes, consistência de identidade e formatos acordados.",
    legacy: ["ADS-015"],
  },
  {
    id: "STU-10",
    family: "STU",
    offer: "Catálogo digital",
    priceLabel: "R$ 199,90 Avulso",
    priceCents: 19990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Catálogo digital com produtos, imagens, descrições e preços fornecidos, em PDF.",
    accept:
      "Conferir todos os itens aprovados, links e valores; layout legível.",
    legacy: [],
  },
  {
    id: "STU-11",
    family: "STU",
    offer: "Apresentação comercial",
    priceLabel: "R$ 249,90 Avulso",
    priceCents: 24990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Apresentação comercial profissional com narrativa, slides e visualizações relevantes.",
    accept:
      "Entregar PDF e PPTX editável quando contratado; revisar slides e dados.",
    legacy: [],
  },
  {
    id: "STU-12",
    family: "STU",
    offer: "Kit comercial",
    priceLabel: "R$ 499,90 Avulso",
    priceCents: 49990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Conjunto integrado de materiais comerciais conforme escopo aprovado (artes, catálogo e/ou apresentação).",
    accept:
      "Listar entregáveis antes da compra e verificar todos os arquivos; não vender pacote indefinido.",
    legacy: [],
  },
  {
    id: "STU-13",
    family: "STU",
    offer: "Manual institucional",
    priceLabel: "R$ 399,90 Avulso",
    priceCents: 39990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Manual institucional com seções, identidade visual, regras e orientações fornecidas pelo parceiro.",
    accept:
      "PDF indexado e revisado; fontes e regras da empresa conferidas, sem políticas inventadas.",
    legacy: [],
  },
  {
    id: "STU-14",
    family: "STU",
    offer: "Relatório executivo",
    priceLabel: "R$ 299,90 Avulso",
    priceCents: 29990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Relatório executivo com síntese, indicadores fornecidos, tabelas, gráficos e próximos passos.",
    accept:
      "Validar métricas, fontes e conclusões; PDF e planilha quando prevista.",
    legacy: [],
  },
  {
    id: "CAR-01",
    family: "CAR",
    offer: "Essencial",
    priceLabel: "R$ 49,90/mês 25% comissão",
    priceCents: 4990,
    annualCents: null,
    cycle: "month",
    commissionBps: 2500,
    deliver:
      "Acesso à cobertura básica contratada da operadora, rede, regras, vigência e comprovante digital.",
    accept:
      "Contrato ativo e confirmação de elegibilidade pela operadora; sem promessa de cobertura não contratada.",
    legacy: ["PRT-001"],
  },
  {
    id: "CAR-02",
    family: "CAR",
    offer: "Equilíbrio",
    priceLabel: "R$ 129,90/mês 25% comissão",
    priceCents: 12990,
    annualCents: null,
    cycle: "month",
    commissionBps: 2500,
    deliver:
      "Cobertura intermediária conforme contrato, com rede e procedimentos adicionais comprovados.",
    accept:
      "Validar elegibilidade dos benefícios e acionamento; registrar carências e exclusões reais.",
    legacy: ["PRT-002"],
  },
  {
    id: "CAR-03",
    family: "CAR",
    offer: "Total",
    priceLabel: "R$ 299,90/mês 25% comissão",
    priceCents: 29990,
    annualCents: null,
    cycle: "month",
    commissionBps: 2500,
    deliver:
      "Cobertura ampliada conforme contrato do fornecedor, com documentação e acompanhamento de solicitações.",
    accept:
      "Testar contratação, vigência, autorização e cancelamento via fornecedor.",
    legacy: ["PRT-003"],
  },
  {
    id: "CAR-04",
    family: "CAR",
    offer: "Sênior/Crônico",
    priceLabel: "R$ 399,90/mês 25% comissão",
    priceCents: 39990,
    annualCents: null,
    cycle: "month",
    commissionBps: 2500,
    deliver:
      "Plano para animais idosos/crônicos, apenas se a cobertura específica estiver expressamente contratada.",
    accept:
      "Validar critérios de elegibilidade e condições pré-existentes; não prometer cobertura universal.",
    legacy: [],
  },
  {
    id: "CAR-05",
    family: "CAR",
    offer: "Remuneração tecnológica B2B por animal/mês",
    priceLabel: "R$ 9,90/mês por pet",
    priceCents: 990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Operadora recebe gestão tecnológica de vínculo, status, relatórios e integração por animal ativo.",
    accept:
      "Contabilizar animais elegíveis sem duplicidade, validar sincronização e relatórios de cobrança.",
    legacy: [],
  },
  {
    id: "PRT-01",
    family: "PRT",
    offer: "Acidentes Pet",
    priceLabel: "R$ 39,90/mês 25% comissão",
    priceCents: 3990,
    annualCents: null,
    cycle: "month",
    commissionBps: 2500,
    deliver:
      "Seguro de acidentes com coberturas, limites e exclusões da seguradora; apólice e acionamento.",
    accept:
      "Confirmar emissão/vigência e canal de sinistro real; não prometer indenização automática.",
    legacy: ["PRT-004"],
  },
  {
    id: "PRT-02",
    family: "PRT",
    offer: "Assistência Emergencial 24h",
    priceLabel: "R$ 29,90/mês 25% comissão",
    priceCents: 2990,
    annualCents: null,
    cycle: "month",
    commissionBps: 2500,
    deliver:
      "Assistência emergencial conforme rede, horário, limites e serviços contratados.",
    accept:
      "Confirmar prestador e acionamento; somente anunciar 24h com cobertura efetiva.",
    legacy: ["PRT-006"],
  },
  {
    id: "PRT-03",
    family: "PRT",
    offer: "Vida do Tutor",
    priceLabel: "R$ 69,90/mês 25% comissão",
    priceCents: 6990,
    annualCents: null,
    cycle: "month",
    commissionBps: 2500,
    deliver:
      "Seguro de vida do tutor com beneficiários e condições efetivamente emitidas pela seguradora.",
    accept:
      "Validar proposta/apólice, vigência e fluxo de sinistro; sem cobertura presumida.",
    legacy: ["PRT-005"],
  },
  {
    id: "PRT-04",
    family: "PRT",
    offer: "Viagem Pet",
    priceLabel: "R$ 79,90/evento 20% comissão",
    priceCents: 7990,
    annualCents: null,
    cycle: "event",
    commissionBps: 2000,
    deliver:
      "Seguro/assistência para viagem e período definido, conforme condições do fornecedor.",
    accept:
      "Confirmar destino/datas, aceite da seguradora, documento e canal de acionamento.",
    legacy: ["PRT-007"],
  },
  {
    id: "PRT-05",
    family: "PRT",
    offer: "Funeral Pet",
    priceLabel: "R$ 24,90/mês 25% comissão",
    priceCents: 2490,
    annualCents: null,
    cycle: "month",
    commissionBps: 2500,
    deliver:
      "Assistência funeral conforme área, serviços e exclusões expressos no contrato.",
    accept:
      "Verificar rede, vigência e processo de solicitação; não garantir atendimento fora da área.",
    legacy: [],
  },
  {
    id: "PRT-06",
    family: "PRT",
    offer: "Roubo e furto",
    priceLabel: "R$ 39,90/mês 25% comissão",
    priceCents: 3990,
    annualCents: null,
    cycle: "month",
    commissionBps: 2500,
    deliver:
      "Proteção contra roubo/furto conforme bem/evento coberto e requisitos contratuais do fornecedor.",
    accept:
      "Confirmar apólice e condições, canal de comunicação de ocorrência e documentos.",
    legacy: [],
  },
  {
    id: "PRT-07",
    family: "PRT",
    offer: "Responsabilidade Civil",
    priceLabel: "R$ 59,90/mês 25% comissão",
    priceCents: 5990,
    annualCents: null,
    cycle: "month",
    commissionBps: 2500,
    deliver:
      "Responsabilidade civil pet conforme riscos, limites e exclusões da apólice.",
    accept:
      "Confirmar vigência, cobertura e fluxo de aviso de sinistro pela seguradora.",
    legacy: [],
  },
  {
    id: "PRT-08",
    family: "PRT",
    offer: "Assistência Residencial",
    priceLabel: "R$ 49,90/mês 25% comissão",
    priceCents: 4990,
    annualCents: null,
    cycle: "month",
    commissionBps: 2500,
    deliver:
      "Assistência residencial pet com serviços e área de cobertura contratados.",
    accept:
      "Validar elegibilidade, prestador, acionamento e registro de atendimento.",
    legacy: [],
  },
  {
    id: "PRT-09",
    family: "PRT",
    offer: "Proteção Completa",
    priceLabel: "R$ 119,90/mês 25% comissão",
    priceCents: 11990,
    annualCents: null,
    cycle: "month",
    commissionBps: 2500,
    deliver:
      "Pacote de proteção com composição, coberturas, limites e exclusões efetivamente contratadas.",
    accept:
      "Conferir cada benefício e evitar dupla cobrança; emitir documentação do fornecedor.",
    legacy: [],
  },
  {
    id: "PRT-10",
    family: "PRT",
    offer: "Assistência Internacional",
    priceLabel: "R$ 199,90/evento 20% comissão",
    priceCents: 19990,
    annualCents: null,
    cycle: "event",
    commissionBps: 2000,
    deliver:
      "Assistência internacional com território, período e serviços contratados.",
    accept:
      "Confirmar cobertura no destino, vigência e canal de suporte antes da venda.",
    legacy: [],
  },
  {
    id: "ADS-01",
    family: "ADS",
    offer: "Impulsionamento publicação 24h",
    priceLabel: "R$ 14,90 Por período",
    priceCents: 1490,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver:
      "Exibir publicação patrocinada em espaços elegíveis por 24h; relatório de impressões e cliques reais.",
    accept:
      "Registrar início/fim, veiculação e eventos; sem garantia de alcance ou venda.",
    legacy: ["ADS-001"],
  },
  {
    id: "ADS-02",
    family: "ADS",
    offer: "Impulsionamento publicação 7 dias",
    priceLabel: "R$ 59,90 Por período",
    priceCents: 5990,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver:
      "Exibir publicação patrocinada por sete dias nos espaços contratados.",
    accept: "Testar janela de duração, interrupções e métricas de veiculação.",
    legacy: [],
  },
  {
    id: "ADS-03",
    family: "ADS",
    offer: "Impulsionamento publicação 30 dias",
    priceLabel: "R$ 199,90 Por período",
    priceCents: 19990,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver:
      "Exibir publicação patrocinada por 30 dias nos espaços contratados.",
    accept:
      "Validar 30 dias de vigência e relatório; compensar falhas conforme política.",
    legacy: [],
  },
  {
    id: "ADS-04",
    family: "ADS",
    offer: "Destaque produto 7 dias",
    priceLabel: "R$ 49,90 Por período",
    priceCents: 4990,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver:
      "Dar destaque identificável a produto por sete dias em espaço definido do marketplace.",
    accept: "Conferir produto elegível, posicionamento e retirada no fim.",
    legacy: ["ADS-001"],
  },
  {
    id: "ADS-05",
    family: "ADS",
    offer: "Destaque produto 30 dias",
    priceLabel: "R$ 149,90 Por período",
    priceCents: 14990,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver:
      "Dar destaque identificável a produto por 30 dias em espaço definido.",
    accept: "Validar vigência, estoque/status do produto e impressões reais.",
    legacy: ["ADS-002"],
  },
  {
    id: "ADS-06",
    family: "ADS",
    offer: "Destaque serviço 7 dias",
    priceLabel: "R$ 49,90 Por período",
    priceCents: 4990,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver:
      "Destacar serviço por sete dias em espaço definido, com disponibilidade e perfil válidos.",
    accept:
      "Conferir posição, prestador elegível, expiração e registro de exposição.",
    legacy: [],
  },
  {
    id: "ADS-07",
    family: "ADS",
    offer: "Destaque serviço 30 dias",
    priceLabel: "R$ 149,90 Por período",
    priceCents: 14990,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver:
      "Destacar serviço por 30 dias em espaço definido, com disponibilidade verificável.",
    accept: "Validar janela, expiração e métricas; não prometer agendamentos.",
    legacy: [],
  },
  {
    id: "ADS-08",
    family: "ADS",
    offer: "Destaque parceiro 7 dias",
    priceLabel: "R$ 99,90 Por período",
    priceCents: 9990,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver:
      "Dar visibilidade ao perfil comercial por sete dias com indicação de patrocínio.",
    accept: "Validar perfil aprovado, exibição, expiração e métricas.",
    legacy: [],
  },
  {
    id: "ADS-09",
    family: "ADS",
    offer: "Destaque parceiro 30 dias",
    priceLabel: "R$ 299,90 Por período",
    priceCents: 29990,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver:
      "Dar visibilidade ao perfil comercial por 30 dias em posições previstas.",
    accept:
      "Conferir vigência e inventário, histórico de exposição e retirada.",
    legacy: [],
  },
  {
    id: "ADS-10",
    family: "ADS",
    offer: "Destaque regional 30 dias",
    priceLabel: "R$ 499,90 Por período",
    priceCents: 49990,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver:
      "Destaque comercial por região durante 30 dias, com segmentação territorial acordada.",
    accept: "Verificar segmentação, período e exposição real.",
    legacy: [],
  },
  {
    id: "ADS-11",
    family: "ADS",
    offer: "Banner categoria 7 dias",
    priceLabel: "R$ 249,90 Por período",
    priceCents: 24990,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver:
      "Banner aprovado em determinada categoria por sete dias, com link correto.",
    accept:
      "Validar inventário, renderização, clique, vigência e identificação publicitária.",
    legacy: [],
  },
  {
    id: "ADS-12",
    family: "ADS",
    offer: "Banner categoria 30 dias",
    priceLabel: "R$ 799,90 Por período",
    priceCents: 79990,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver: "Banner aprovado em categoria por 30 dias.",
    accept: "Testar posição, dispositivo, link, período e métricas reais.",
    legacy: [],
  },
  {
    id: "ADS-13",
    family: "ADS",
    offer: "Banner home 7 dias",
    priceLabel: "R$ 499,90 Por período",
    priceCents: 49990,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver: "Banner aprovado na home por sete dias em posição contratada.",
    accept: "Verificar exibição responsiva, inventário e expiração.",
    legacy: [],
  },
  {
    id: "ADS-14",
    family: "ADS",
    offer: "Banner home 30 dias",
    priceLabel: "R$ 1.499,90 Por período",
    priceCents: 149990,
    annualCents: null,
    cycle: "period",
    commissionBps: null,
    deliver: "Banner aprovado na home por 30 dias em posição contratada.",
    accept:
      "Conferir disponibilidade da posição, frequência real e relatório final.",
    legacy: [],
  },
  {
    id: "ADS-15",
    family: "ADS",
    offer: "Campanha básica",
    priceLabel: "R$ 149,90 Avulso",
    priceCents: 14990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Campanha com criativo, posicionamento, período e métricas conforme pacote básico pré-definido.",
    accept:
      "Validar escopo, aprovação do criativo e registro de entrega; sem metas fictícias.",
    legacy: ["ADS-005", "ADS-007", "ADS-009", "ADS-011"],
  },
  {
    id: "ADS-16",
    family: "ADS",
    offer: "Campanha intermediária",
    priceLabel: "R$ 399,90 Avulso",
    priceCents: 39990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Campanha intermediária com mais opções de posicionamento e segmentação conforme pacote.",
    accept:
      "Testar parâmetros contratados, exposição e relatório; bloquear se inventário insuficiente.",
    legacy: ["ADS-006", "ADS-008", "ADS-010", "ADS-012"],
  },
  {
    id: "ADS-17",
    family: "ADS",
    offer: "Campanha avançada",
    priceLabel: "R$ 999,90 Avulso",
    priceCents: 99990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Campanha avançada com múltiplas ações e relatório consolidado conforme proposta aprovada.",
    accept:
      "Conferir execução de cada ação, métricas e prazo; sem atribuir vendas sem evidência.",
    legacy: ["ADS-013", "ADS-014"],
  },
  {
    id: "ADS-18",
    family: "ADS",
    offer: "Patrocínio regional mensal",
    priceLabel: "R$ 2.499,90/mês",
    priceCents: 249990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Patrocínio regional mensal com espaços e contrapartidas comerciais definidos em contrato.",
    accept:
      "Registrar todas as contrapartidas, período, região e prova de entrega.",
    legacy: [],
  },
  {
    id: "ADS-19",
    family: "ADS",
    offer: "Patrocínio nacional mensal",
    priceLabel: "R$ 7.499,90/mês",
    priceCents: 749990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Patrocínio nacional mensal com inventário e exposição em regiões efetivamente atendidas.",
    accept:
      "Aprovar escopo e capacidade antes da cobrança; comprovar contrapartidas mensais.",
    legacy: [],
  },
  {
    id: "SOC-01",
    family: "SOC",
    offer: "Perfil personalizado mensal",
    priceLabel: "R$ 19,90/mês",
    priceCents: 1990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Desbloquear opções de personalização de perfil previstas, com visualização consistente.",
    accept:
      "Pagamento libera personalização, persistência e remoção de premium quando expirar.",
    legacy: [],
  },
  {
    id: "SOC-02",
    family: "SOC",
    offer: "Destaque perfil 7 dias",
    priceLabel: "R$ 24,90 Avulso",
    priceCents: 2490,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Destacar perfil do pet por sete dias em área identificada conforme inventário.",
    accept:
      "Verificar posição, vigência, visualização por outras contas e métricas.",
    legacy: [],
  },
  {
    id: "SOC-03",
    family: "SOC",
    offer: "Álbum premium avulso",
    priceLabel: "R$ 39,90 Avulso",
    priceCents: 3990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Álbum premium com organização visual e opções de apresentação de fotos do pet.",
    accept:
      "Upload, ordenação, visualização e acesso conforme privacidade; exportação quando prevista.",
    legacy: [],
  },
  {
    id: "SOC-04",
    family: "SOC",
    offer: "Memorial avulso",
    priceLabel: "R$ 79,90 Avulso",
    priceCents: 7990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Página memorial personalizada com fotos, texto e configurações de privacidade.",
    accept: "Criar, visualizar, editar e excluir; preservar acesso autorizado.",
    legacy: ["SRV-020"],
  },
  {
    id: "SOC-05",
    family: "SOC",
    offer: "Relatório comercial mensal",
    priceLabel: "R$ 49,90/mês",
    priceCents: 4990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Painel mensal com dados reais de alcance, interações e evolução do perfil comercial.",
    accept:
      "Validar contagem, período, filtros e ausência de métricas fictícias.",
    legacy: [],
  },
  {
    id: "SOC-06",
    family: "SOC",
    offer: "Ferramentas criadores mensal",
    priceLabel: "R$ 99,90/mês",
    priceCents: 9990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Ferramentas de criadores: agendamento de posts, organização de conteúdo e analytics conforme cotas.",
    accept:
      "Agendar publicação real, conferir permissões e limites; testar cancelamento.",
    legacy: [],
  },
  {
    id: "SOC-07",
    family: "SOC",
    offer: "Página comercial mensal",
    priceLabel: "R$ 129,90/mês",
    priceCents: 12990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Página comercial com layout, contato, catálogo vinculado e indicadores premium.",
    accept: "Publicar página, clicar nas ações e validar acesso/expiração.",
    legacy: [],
  },
  {
    id: "MPT-01",
    family: "MPT",
    offer: "Carteira digital avulsa",
    priceLabel: "R$ 24,90 Avulso",
    priceCents: 2490,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Carteira digital do animal com identificação e dados selecionados pelo tutor, em PDF.",
    accept:
      "Gerar arquivo, conferir campos e permitir atualização; não apresentar como documento oficial.",
    legacy: [],
  },
  {
    id: "MPT-02",
    family: "MPT",
    offer: "Identificação QR avulsa",
    priceLabel: "R$ 24,90 Avulso",
    priceCents: 2490,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "QR único que aponta para página de identificação com dados autorizados/publicáveis.",
    accept:
      "Escanear QR em outro dispositivo; testar atualização, revogação e privacidade.",
    legacy: [],
  },
  {
    id: "MPT-03",
    family: "MPT",
    offer: "Perfil adicional mensal",
    priceLabel: "R$ 9,90/mês",
    priceCents: 990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Possibilidade de manter mais um perfil premium além da franquia do plano.",
    accept:
      "Criar perfil adicional, validar janelas e acesso após fim da assinatura sem perda indevida de dados.",
    legacy: [],
  },
  {
    id: "MPT-04",
    family: "MPT",
    offer: "Relatório histórico avulso",
    priceLabel: "R$ 39,90 Avulso",
    priceCents: 3990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver: "Relatório com cronologia e dados registrados do animal, em PDF.",
    accept: "Conferir datas, fontes e lacunas; não inventar histórico.",
    legacy: [],
  },
  {
    id: "MPT-05",
    family: "MPT",
    offer: "Dossiê documental avulso",
    priceLabel: "R$ 69,90 Avulso",
    priceCents: 6990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Dossiê com documentos selecionados, índice, histórico e anexos autorizados.",
    accept:
      "Testar upload, organização e download protegido; confirmar integridade.",
    legacy: [],
  },
  {
    id: "MPT-06",
    family: "MPT",
    offer: "Álbum avulso",
    priceLabel: "R$ 49,90 Avulso",
    priceCents: 4990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Álbum personalizado do pet com imagens autorizadas e layout exportável.",
    accept: "Gerar visual e PDF, conferir imagens e permissões.",
    legacy: [],
  },
  {
    id: "MPT-07",
    family: "MPT",
    offer: "Destaque animal perdido 7 dias",
    priceLabel: "R$ 19,90 Avulso",
    priceCents: 1990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Destacar aviso de animal perdido por sete dias, sem restringir divulgação básica gratuita.",
    accept:
      "Testar vigência, localização aproximada autorizada e retirada quando encontrado.",
    legacy: ["SRV-024", "AI-T05"],
  },
  {
    id: "MPT-08",
    family: "MPT",
    offer: "Armazenamento 5 GB mensal",
    priceLabel: "R$ 19,90/mês",
    priceCents: 1990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver: "Ampliar cota em 5 GB para documentos/fotos privados.",
    accept:
      "Testar upload dentro da cota, limite e acesso; explicar retenção após cancelamento.",
    legacy: ["ONE-014"],
  },
  {
    id: "MPT-09",
    family: "MPT",
    offer: "Armazenamento 20 GB mensal",
    priceLabel: "R$ 39,90/mês",
    priceCents: 3990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver: "Ampliar cota em 20 GB para arquivos privados.",
    accept:
      "Verificar medição real, isolamento e regra de excedente/encerramento.",
    legacy: [],
  },
  {
    id: "MPT-10",
    family: "MPT",
    offer: "Armazenamento 50 GB mensal",
    priceLabel: "R$ 79,90/mês",
    priceCents: 7990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver: "Ampliar cota em 50 GB para arquivos privados.",
    accept:
      "Validar medição, uploads, download e proteção; não excluir arquivos silenciosamente.",
    legacy: [],
  },
  {
    id: "IOT-01",
    family: "IOT",
    offer: "Medalha QR",
    priceLabel: "R$ 59,90 Avulso",
    priceCents: 5990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Medalha física com QR funcional vinculado à identificação autorizada do pet.",
    accept:
      "Conferir estoque, envio, leitura do QR e possibilidade de atualizar dados.",
    legacy: [],
  },
  {
    id: "IOT-02",
    family: "IOT",
    offer: "Medalha NFC",
    priceLabel: "R$ 99,90 Avulso",
    priceCents: 9990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Medalha física com NFC compatível, vínculo e página de identificação.",
    accept:
      "Testar aproximação em dispositivo compatível, entrega e desvinculação.",
    legacy: [],
  },
  {
    id: "IOT-03",
    family: "IOT",
    offer: "Rastreador GPS",
    priceLabel: "R$ 499,90 Avulso",
    priceCents: 49990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Dispositivo GPS físico compatível com rede e serviço contratado; instruções e garantia.",
    accept:
      "Checar fabricante, pareamento, localização real e cobertura; separar assinatura.",
    legacy: ["IOT-001"],
  },
  {
    id: "IOT-04",
    family: "IOT",
    offer: "Rastreamento mensal",
    priceLabel: "R$ 39,90/mês",
    priceCents: 3990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Serviço recorrente de localização do dispositivo compatível, com histórico conforme plano.",
    accept: "Testar dados reais, indisponibilidade, permissões e cancelamento.",
    legacy: ["IOT-002"],
  },
  {
    id: "IOT-05",
    family: "IOT",
    offer: "Coleira inteligente",
    priceLabel: "R$ 699,90 Avulso",
    priceCents: 69990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Coleira inteligente com funcionalidades especificadas pelo fabricante e integração suportada.",
    accept: "Testar conexão, sensores anunciados, entrega e garantia.",
    legacy: ["IOT-001"],
  },
  {
    id: "IOT-06",
    family: "IOT",
    offer: "Monitor atividade",
    priceLabel: "R$ 449,90 Avulso",
    priceCents: 44990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Monitor de atividade com métricas reais do dispositivo compatível.",
    accept:
      "Validar pareamento, sincronização e limites; não inferir diagnóstico.",
    legacy: ["IOT-003"],
  },
  {
    id: "IOT-07",
    family: "IOT",
    offer: "Alimentador",
    priceLabel: "R$ 899,90 Avulso",
    priceCents: 89990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Alimentador inteligente com acionamento/agendamento conforme hardware e condições do fabricante.",
    accept:
      "Testar agendamento e estado real; instruções de segurança e garantia.",
    legacy: ["IOT-007"],
  },
  {
    id: "IOT-08",
    family: "IOT",
    offer: "Bebedouro",
    priceLabel: "R$ 549,90 Avulso",
    priceCents: 54990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Bebedouro inteligente com funções de monitoramento/controle comprovadas pelo fabricante.",
    accept:
      "Testar recursos efetivamente suportados, entrega e instruções de manutenção.",
    legacy: ["IOT-008"],
  },
  {
    id: "IOT-09",
    family: "IOT",
    offer: "Câmera",
    priceLabel: "R$ 699,90 Avulso",
    priceCents: 69990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Câmera compatível com acesso remoto e recursos anunciados, com controle de privacidade.",
    accept:
      "Testar transmissão e acesso autorizado, sem acesso de terceiros ao vídeo.",
    legacy: ["IOT-005"],
  },
  {
    id: "IOT-10",
    family: "IOT",
    offer: "Monitoramento avançado mensal",
    priceLabel: "R$ 69,90/mês",
    priceCents: 6990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Monitoramento recorrente avançado com alertas e histórico suportados pelos dispositivos.",
    accept:
      "Executar eventos reais e notificações, validar limites e disponibilidade.",
    legacy: ["IOT-004", "IOT-006"],
  },
  {
    id: "BIZ-01",
    family: "BIZ",
    offer: "Implantação parceiro",
    priceLabel: "R$ 399,90 Avulso",
    priceCents: 39990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Assistência à configuração de conta, perfil, regras e operação inicial do parceiro.",
    accept:
      "Checklist concluído com evidência de configuração e aceite do parceiro.",
    legacy: [],
  },
  {
    id: "BIZ-02",
    family: "BIZ",
    offer: "Cadastro assistido catálogo",
    priceLabel: "R$ 249,90 Avulso",
    priceCents: 24990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Cadastro assistido de itens conforme quantidade e escopo definidos antes do pagamento.",
    accept:
      "Conferir itens cadastrados, categorias, imagens autorizadas e preços corretos.",
    legacy: [],
  },
  {
    id: "BIZ-03",
    family: "BIZ",
    offer: "Digitalização catálogo",
    priceLabel: "R$ 499,90 Avulso",
    priceCents: 49990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Digitalizar catálogo fornecido, estruturar dados e importar/exportar conforme escopo.",
    accept:
      "Entregar tabela/arquivo e registros do catálogo; checar duplicidades e erros.",
    legacy: ["PRO-013"],
  },
  {
    id: "BIZ-04",
    family: "BIZ",
    offer: "Configuração loja",
    priceLabel: "R$ 799,90 Avulso",
    priceCents: 79990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Configurar vitrine/loja dentro da solução acordada: catálogo, identidade, navegação e checkout permitido.",
    accept:
      "Testar navegação, compra sandbox e controle da loja conforme escopo.",
    legacy: [],
  },
  {
    id: "BIZ-05",
    family: "BIZ",
    offer: "Relatório comercial",
    priceLabel: "R$ 399,90 Avulso",
    priceCents: 39990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Relatório comercial personalizado com indicadores reais, análise e plano de ação.",
    accept: "Validar aritmética e fontes; PDF e tabela quando pertinente.",
    legacy: [],
  },
  {
    id: "BIZ-06",
    family: "BIZ",
    offer: "Consultoria por hora",
    priceLabel: "R$ 399,90/hora",
    priceCents: 39990,
    annualCents: null,
    cycle: "hour",
    commissionBps: null,
    deliver:
      "Sessão de consultoria com duração de uma hora e pauta acordada; resumo das orientações.",
    accept:
      "Confirmar agenda e realização, registrar material entregue e aceite.",
    legacy: ["PRO-012"],
  },
  {
    id: "BIZ-07",
    family: "BIZ",
    offer: "Unidade adicional mensal",
    priceLabel: "R$ 199,90/mês",
    priceCents: 19990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Habilitar gestão de uma unidade adicional na organização, com isolamento e indicadores.",
    accept: "Criar unidade, testar permissões, dados e cobrança recorrente.",
    legacy: ["PRO-011"],
  },
  {
    id: "BIZ-08",
    family: "BIZ",
    offer: "Colaborador adicional mensal",
    priceLabel: "R$ 39,90/mês",
    priceCents: 3990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Habilitar um colaborador adicional com função e permissões configuráveis.",
    accept: "Convidar, testar conta, retirar acesso e registrar cobrança.",
    legacy: ["PRO-010"],
  },
  {
    id: "BIZ-09",
    family: "BIZ",
    offer: "Treinamento empresarial",
    priceLabel: "R$ 799,90 Avulso",
    priceCents: 79990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Treinamento empresarial conforme programa e duração definidos; material e registro de participação.",
    accept:
      "Confirmar conteúdo, realização e arquivos; participação comprovada.",
    legacy: ["PRO-014"],
  },
  {
    id: "BIZ-10",
    family: "BIZ",
    offer: "Integração básica",
    priceLabel: "R$ 2.499,90 Avulso",
    priceCents: 249990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Implementar uma integração básica de escopo acordado, com credenciais e fluxo funcional.",
    accept:
      "Testar conexão, sincronização e erros; entregar documentação e aceite.",
    legacy: [],
  },
  {
    id: "BIZ-11",
    family: "BIZ",
    offer: "White-label mensal",
    priceLabel: "R$ 6.999,90/mês",
    priceCents: 699990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Licença recorrente de solução white-label conforme contrato, marca, limites e suporte definidos.",
    accept:
      "Verificar identidade, isolamento, permissões e disponibilidade; sem ativação antes da implantação.",
    legacy: ["PRO-015"],
  },
  {
    id: "BIZ-12",
    family: "BIZ",
    offer: "Implantação white-label",
    priceLabel: "R$ 9.999,90 Avulso",
    priceCents: 999990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Implantação white-label com configuração de marca, ambiente, dados e integrações acertadas.",
    accept:
      "Aceite de ambiente operacional e testes acordados; sem prometer customização ilimitada.",
    legacy: [],
  },
  {
    id: "BIZ-13",
    family: "BIZ",
    offer: "Diagnóstico operacional",
    priceLabel: "R$ 999,90 Avulso",
    priceCents: 99990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Diagnosticar processos e gargalos da operação, com relatório, mapa de fluxo e prioridades.",
    accept:
      "Validar dados fornecidos e recomendações; explicitar escopo e limitações.",
    legacy: [],
  },
  {
    id: "BIZ-14",
    family: "BIZ",
    offer: "Auditoria comercial",
    priceLabel: "R$ 1.499,90 Avulso",
    priceCents: 149990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Auditoria comercial personalizada de catálogo, fluxo de vendas e indicadores com evidências.",
    accept:
      "Entregar matriz de achados, riscos e ações; não certificar conformidade sem base.",
    legacy: [],
  },
  {
    id: "APX-01",
    family: "APX",
    offer: "Developer",
    priceLabel: "R$ 249,90/mês",
    priceCents: 24990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Acesso a documentação, credencial e endpoints básicos autorizados com cotas publicadas.",
    accept: "Criar chave, executar chamada real, revogar e testar rate limit.",
    legacy: ["API-001"],
  },
  {
    id: "APX-02",
    family: "APX",
    offer: "Business",
    priceLabel: "R$ 699,90/mês",
    priceCents: 69990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Endpoints e volume ampliados, relatórios de consumo e suporte conforme contrato.",
    accept: "Testar cotas, autorização por organização e logs de uso.",
    legacy: ["API-002"],
  },
  {
    id: "APX-03",
    family: "APX",
    offer: "Enterprise",
    priceLabel: "R$ 1.999,90/mês",
    priceCents: 199990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Acesso avançado, integrações e controles de governança do plano, com limites definidos.",
    accept:
      "Validar endpoints, isolamento, latência observada e gestão de chaves.",
    legacy: ["API-003"],
  },
  {
    id: "APX-04",
    family: "APX",
    offer: "Corporate",
    priceLabel: "R$ 4.999,90/mês",
    priceCents: 499990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Escopo corporativo contratado com controles, disponibilidade e suporte expressamente definidos.",
    accept: "Testes de integração e capacidade acordados; SLA não presumido.",
    legacy: ["API-004"],
  },
  {
    id: "APX-05",
    family: "APX",
    offer: "Conector adicional",
    priceLabel: "R$ 149,90/mês",
    priceCents: 14990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Adicionar um conector configurado e operacional para sistema compatível, com limite mensal.",
    accept:
      "Testar autenticação, ação autorizada, sincronização e desligamento.",
    legacy: [],
  },
  {
    id: "APX-06",
    family: "APX",
    offer: "Agente adicional",
    priceLabel: "R$ 299,90/mês",
    priceCents: 29990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Adicionar um agente de automação com ferramentas/especificação e orçamento definidos.",
    accept:
      "Executar fluxo real controlado, registrar resultado/custo e revogar permissões.",
    legacy: [],
  },
  {
    id: "ACD-01",
    family: "ACD",
    offer: "E-book",
    priceLabel: "R$ 49,90 Avulso",
    priceCents: 4990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Livro digital completo sobre tema anunciado, disponibilizado para leitura/download.",
    accept:
      "Conferir conteúdo integral, licença, PDF funcional e acesso após pagamento.",
    legacy: [],
  },
  {
    id: "ACD-02",
    family: "ACD",
    offer: "Curso introdutório",
    priceLabel: "R$ 119,90 Avulso",
    priceCents: 11990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Curso introdutório com aulas, programa e materiais definidos antes da venda.",
    accept: "Verificar aulas reais, reprodução, progresso e acesso.",
    legacy: [],
  },
  {
    id: "ACD-03",
    family: "ACD",
    offer: "Curso especializado",
    priceLabel: "R$ 249,90 Avulso",
    priceCents: 24990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Curso especializado com módulos aprofundados e exercícios/materiais conforme descrição.",
    accept:
      "Testar aulas, exercícios e progresso; conclusão registrada quando prevista.",
    legacy: [],
  },
  {
    id: "ACD-04",
    family: "ACD",
    offer: "Workshop",
    priceLabel: "R$ 149,90 Avulso",
    priceCents: 14990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Workshop online em sessão ou gravação conforme oferta, com materiais e duração definidos.",
    accept:
      "Confirmar data/conteúdo, acesso e entrega; tratar cancelamento da sessão.",
    legacy: [],
  },
  {
    id: "ACD-05",
    family: "ACD",
    offer: "Assinatura educacional mensal",
    priceLabel: "R$ 69,90/mês",
    priceCents: 6990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Acesso mensal à biblioteca educacional elegível e atualizações conforme plano.",
    accept:
      "Testar acesso ao conteúdo, renovação e expiração; listar biblioteca real.",
    legacy: [],
  },
  {
    id: "ACD-06",
    family: "ACD",
    offer: "Treinamento parceiro",
    priceLabel: "R$ 499,90 Avulso",
    priceCents: 49990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Treinamento de parceiro sobre uso da plataforma e operação comercial, em formato informado.",
    accept:
      "Confirmar sessão/módulos completos e disponibilizar material de apoio.",
    legacy: [],
  },
  {
    id: "ACD-07",
    family: "ACD",
    offer: "Capacitação comercial",
    priceLabel: "R$ 799,90 Avulso",
    priceCents: 79990,
    annualCents: null,
    cycle: "once",
    commissionBps: null,
    deliver:
      "Programa estruturado de capacitação comercial com etapas, materiais e avaliação previstos.",
    accept:
      "Verificar módulos, exercícios, conclusão e comprovante quando oferecido.",
    legacy: [],
  },
  {
    id: "ONG-01",
    family: "ONG",
    offer: "Cadastro institucional",
    priceLabel: "Gratuito",
    priceCents: 0,
    annualCents: null,
    cycle: "free",
    commissionBps: null,
    deliver:
      "Cadastro institucional gratuito, aprovação documental e perfil da organização.",
    accept: "Cadastrar, aprovar/rejeitar e testar visibilidade; sem cobrança.",
    legacy: [],
  },
  {
    id: "ONG-02",
    family: "ONG",
    offer: "Divulgação adoção",
    priceLabel: "Gratuito",
    priceCents: 0,
    annualCents: null,
    cycle: "free",
    commissionBps: null,
    deliver:
      "Publicar animais elegíveis para adoção, com perfil, fotos, status e canal autorizado.",
    accept: "Criar anúncio, atualizar status e moderar/retirar publicação.",
    legacy: ["AI-T07", "SRV-018"],
  },
  {
    id: "ONG-03",
    family: "ONG",
    offer: "Solicitação adoção",
    priceLabel: "Gratuito",
    priceCents: 0,
    annualCents: null,
    cycle: "free",
    commissionBps: null,
    deliver:
      "Solicitar adoção, registrar interesse e acompanhar etapas com a ONG.",
    accept: "Testar pedido, comunicação, decisão da ONG e privacidade.",
    legacy: [],
  },
  {
    id: "ONG-04",
    family: "ONG",
    offer: "Campanhas de doação",
    priceLabel: "Gratuito",
    priceCents: 0,
    annualCents: null,
    cycle: "free",
    commissionBps: null,
    deliver:
      "Criar campanha e encaminhar doações por fluxo autorizado, com transparência e registro.",
    accept:
      "Testar criação, divulgação e destino dos recursos; doações segregadas da receita.",
    legacy: [],
  },
  {
    id: "ONG-05",
    family: "ONG",
    offer: "Patrocínio empresarial por campanha",
    priceLabel: "R$ 799,90 Por campanha",
    priceCents: 79990,
    annualCents: null,
    cycle: "campaign",
    commissionBps: null,
    deliver:
      "Patrocínio de campanha específica com visibilidade e contrapartidas definidas.",
    accept:
      "Comprovar veiculação e contrapartidas; não misturar patrocínio e doação.",
    legacy: [],
  },
  {
    id: "ONG-06",
    family: "ONG",
    offer: "Patrocínio institucional mensal",
    priceLabel: "R$ 2.499,90/mês",
    priceCents: 249990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Patrocínio institucional mensal com ações e espaços conforme acordo aprovado.",
    accept: "Registrar período, contrapartidas, métricas reais e encerramento.",
    legacy: ["ADS-019"],
  },
  {
    id: "ONG-07",
    family: "ONG",
    offer: "Gestão institucional avançada mensal",
    priceLabel: "R$ 69,90/mês",
    priceCents: 6990,
    annualCents: null,
    cycle: "month",
    commissionBps: null,
    deliver:
      "Ferramentas mensais de gestão de animais, solicitações, campanhas e relatórios autorizados.",
    accept: "Testar gestão, exportação, acesso por equipe e cancelamento.",
    legacy: [],
  },
];

export function commercialOffer(id: string): CommercialOffer | undefined {
  return COMMERCIAL_TABLE.find((o) => o.id === id);
}

/** Oferta da tabela que substitui um SKU legado, se houver. */
export function offerForLegacySku(sku: string): CommercialOffer | undefined {
  return COMMERCIAL_TABLE.find((o) => o.legacy.includes(sku));
}
