# ECCOPET — Plano mestre de monetização premium

> Documento permanente. Toda sessão que mexer em monetização deve ler este arquivo primeiro e atualizá-lo ao fim de cada etapa (seção 8 e seção 10).
> Fontes: especificação "Implementação integral da política de monetização premium" (40 seções, 18/12/2026), diretriz complementar de integralidade (18/12/2026), tabela `ECCOPET_TABELA_COMERCIAL_PREMIUM_ENTREGAS.pdf` (195 ofertas, 17 famílias, 18/12/2026) e o código em `main`.

## 1. Regras inegociáveis (da política)

1. Nada é vendável só por estar cadastrado. Venda exige estado `ACTIVE`, que só se alcança por: execução real aprovada no Test Lab (`HOMOLOGATED`) → pedido de aprovação (`PENDING_ADMIN_APPROVAL`) → aprovação de um Admin com motivo e teste aprovado nos últimos 30 dias.
2. Exceção controlada: SKUs que **já vendiam** antes da política (marketplace `MKT-*` e as 13 ferramentas `AI_*` + Plano EccoPet AI) ficam `ACTIVE` como **herdados**, para não derrubar produção. Aparecem no Admin com "aprovação formal pendente" e precisam ser aprovados formalmente.
3. Mercado Pago é o provedor central. Liberação de serviço só após confirmação de pagamento no backend (webhook autenticado e idempotente, já existente).
4. Comissão: **12% sobre todo produto e serviço do marketplace, sem taxa fixa** — inclusive os que não estão descritos na tabela (decisão do dono em 18/12/2026). **8% em atendimentos emergenciais veterinários.** Care 25%, Protect 25%/20% (contratos de operadora).
5. **Repasses a parceiros são manuais, feitos pelo Admin.** Não implementar split automático como regra geral. (Pendente: confirmação contábil/regulatória — ver seção 7.)
6. Sem dados inventados, sem mocks no lugar de funcionalidades reais, sem credenciais fictícias, sem MCP simulado, sem cobranças ou repasses reais sem autorização expressa.
7. Preços nunca no frontend: preço vem do catálogo versionado (`PricingVersion`) e da tabela comercial (`lib/monetization/commercial-table.ts`).
8. Interface 100% traduzida (pt-BR, en, es).

## 2. Onde está cada coisa no código

| Peça | Arquivo |
|---|---|
| Tabela comercial (195 ofertas, gerada do PDF) | `apps/web/src/lib/monetization/commercial-table.ts` |
| Classificação por SKU (executor, integrações, requisitos, entregáveis, estado inicial, comissão) | `apps/web/src/lib/monetization/classify.ts` |
| Estados (15), executores (10), modalidades de teste (7), resultados (5) | `apps/web/src/lib/monetization/types.ts` + enums Prisma |
| Máquina de estados | `apps/web/src/lib/monetization/lifecycle.ts` |
| Registro persistente + auditoria | `MonetizationSku`, `MonetizationSkuEvent`, `MonetizationTestRun` (migração `20261218200000_monetization_registry`) e `lib/monetization/registry.ts` |
| Gate único de venda | `lib/monetization/gate.ts`, ligado em `commerce-catalog/quote.ts` (todas as compras de SKU de catálogo) e `ai-commerce/checkout-service.ts` |
| Test Lab | `lib/monetization/test-lab.ts`, API `POST /api/admin/monetizacao/[sku]/test` |
| Comprovação documental (contratos, licenças) | `POST /api/admin/monetizacao/[sku]/attest` |
| Matriz exportável CSV/XLSX/PDF | `lib/monetization/matrix.ts`, `GET /api/admin/monetizacao/export?format=csv|xlsx|pdf&locale=` |
| Admin | `/admin/monetizacao` (lista, filtros, exportação) e `/admin/monetizacao/[sku]` (ficha, estado, Test Lab, atestados, histórico) |
| Comissão 12% / 8% | `POLICY_2026_12_RULES` em `lib/pricing/official-rules.ts`; engine aplica `emergencyCommissionPercentBps` aos SKUs de `EMERGENCY_VET_SKUS`. Entra em vigor quando o Admin cria o draft "política 12%" em `/admin/pricing` (copia a versão ACTIVE) e ativa. |
| Reembolso por SKU | `lib/monetization/refund.ts` (sobre `commerce-catalog/refund-policy.ts`) |

## 3. Cruzamento catálogo antigo × tabela nova

- Catálogo anterior `BR-2026.08-v1`: **218 SKUs** (MKT 27, SRV 24, SAU 57, ONE 10, PRO 10, AI-T/P/C 33, AI_* 14, ADS 19, PRT 10, IOT 10, API 4). Todos preservados (nenhum excluído).
- Tabela premium: **195 ofertas** em 17 famílias (MKP, EMG, SUB, CRD, DRE, INT, STU, CAR, PRT, ADS, SOC, MPT, IOT, BIZ, APX, ACD, ONG), com IDs novos `FAM-NN`.
- Cada oferta lista em "Substitui" os SKUs antigos equivalentes; cada SKU antigo mostra "Substituído por".
- **42 SKUs antigos não aparecem na tabela** (ex.: AI-P01…P14, AI-T02/T04/T11/T12/T14, AI-C01/C03/C05, AI_ECCOMED, ADS-003/004/016/017/018, IOT-009/010, ONE-011/012/013, PRT-008/009/010, SAU-009/015/030, SRV-015/019/023). Ficam bloqueados para venda e aguardam decisão do dono (manter, reprecificar ou descontinuar). Os serviços de marketplace entre eles seguem 12%.
- Achado da auditoria: AI-T01…T08 e AI-P01…P10 estavam `PURCHASABLE`, mas o executor genérico os roda com o prompt clínico do EccoVet (produto errado). Agora bloqueados (`IN_DEVELOPMENT`).
- Achado: ADS-001…004, 015…018 estavam `PURCHASABLE` sem executor no código. Bloqueados.
- Achado: ONE/PRO concedem `CatalogSubscription`, mas os benefícios não estão ligados a funcionalidades. Bloqueados até o mapeamento.
- Conflito de preço resolvido pelo dono em 18/12/2026: **a tabela vale para tudo**, inclusive as 13 ferramentas `AI_*` e o Plano (ver 3.1).

### 3.1 Ferramentas de IA e Plano × tabela (preço, franquia, custo, margem, executor)

Gerado por `allAiPriceCrossRefs()` (`lib/monetization/ai-pricing.ts`). "Avulso" na tabela = 1 uso por compra; o Plano mantém a franquia de 30 usos. Custo de referência = custo do catálogo oficial ÷ usos do formato atual. Margem bruta é antes da taxa do Mercado Pago e de impostos (a taxa depende do contrato MP e não foi inventada).

| SKU | Oferta | Hoje | Condição hoje | Tabela | Condição na tabela | Custo ref./uso | Margem bruta na tabela | Executor |
|---|---|---|---|---|---|---|---|---|
| AI_ECCOPET_PLAN | SUB-12 AI Basic | R$ 29,90 | 30 dias, 30 usos | R$ 39,90 (anual R$ 439,00) | 30 dias, 30 usos | R$ 0,40 | R$ 27,90 (70%) | `eccopet.plan` |
| AI_ECCOVET | DRE-01 Consulta informativa simples | R$ 29,90 | 30 dias, 5 usos | R$ 4,90 | avulso, 1 uso | R$ 1,80 | R$ 3,10 (63%) | `eccovet.assessment` |
| AI_ECCOVET_TRIAGE | DRE-02 Análise de sintomas | R$ 39,90 | avulso, 1 uso | R$ 14,90 | avulso, 1 uso | R$ 9,10 | R$ 5,80 (39%) | `eccovet.triage` |
| AI_ECCOVET_REPORT | DRE-14 Documento veterinário | R$ 19,90 | avulso, 1 uso | R$ 29,90 | avulso, 1 uso | R$ 5,50 | R$ 24,40 (82%) | `eccovet.report` |
| AI_ECCOVET_EXAMS | DRE-13 Exame laboratorial | R$ 14,90 | avulso, 1 uso | R$ 39,90 | avulso, 1 uso | R$ 4,00 | R$ 35,90 (90%) | `eccovet.exams` |
| AI_ECCOVET_VISION | DRE-07 Fotografia | R$ 14,90 | avulso, 1 uso | R$ 19,90 | avulso, 1 uso | R$ 4,00 | R$ 15,90 (80%) | `eccovet.vision` |
| AI_ECCONUTRI | DRE-05 Nutrição básica | R$ 14,90 | 30 dias, 4 usos | R$ 24,90 | avulso, 1 uso | R$ 1,00 | R$ 23,90 (96%) | `ecconutri.assessment` |
| AI_ECCOPESO | DRE-12 Evolução de peso | R$ 9,90 | 30 dias, 30 usos | R$ 29,90 | avulso, 1 uso | R$ 0,08 | R$ 29,82 (100%) | `eccopeso.assessment` |
| AI_ECCODENTAL | DRE-07 Fotografia | R$ 14,90 | avulso, 1 uso | R$ 19,90 | avulso, 1 uso | R$ 4,00 | R$ 15,90 (80%) | `eccodental.vision` |
| AI_ECCOBEHAVIOR | DRE-03 Comportamento | R$ 14,90 | 30 dias, 4 usos | R$ 24,90 | avulso, 1 uso | R$ 1,00 | R$ 23,90 (96%) | `eccobehavior.assessment` |
| AI_ECCOVACCINE | DRE-04 Vacinação | R$ 14,90 | 30 dias, 12 usos | R$ 19,90 | avulso, 1 uso | R$ 0,33 | R$ 19,57 (98%) | `eccovacina.plan` |
| AI_ECCOMED | sem oferta | R$ 9,90 | avulso, 1 uso | — | — | R$ 2,50 | — | `eccomed.review` |
| AI_ECCOCHECKUP | DRE-09 Avaliação preventiva | R$ 29,90 | 30 dias, 2 usos | R$ 39,90 | avulso, 1 uso | R$ 4,50 | R$ 35,40 (89%) | `eccocheckup.assessment` |
| AI_PET_HEALTH_PROFILE | DRE-20 Dossiê de saúde | R$ 49,90 | ativação | R$ 149,90 | ativação | R$ 10,30 | R$ 139,60 (93%) | `pethealth.profile` |

Como aplicar: em `/admin/monetizacao/<SKU>` → card "Preço da tabela comercial" → motivo + vigência (opcional) → "Aplicar preço da tabela". Cria nova versão em `AIProductPrice` (`ADMIN_CONFIRMED`, referência `DRE-xx`/`SUB-12`, condições de venda), registra `TABLE_PRICE_APPLIED` no histórico do SKU e na auditoria. Vigência futura mantém o preço atual até a data. O checkout grava as condições no item do pedido (`OrderItem.metadata.terms`), e a liberação de acesso usa essas condições: **quem já comprou mantém exatamente o que comprou** (pedidos antigos sem `terms` seguem o catálogo em código). O sincronizador do catálogo não sobrescreve mais preço nem franquia definidos pelo Admin.

Pendências desta parte: AI_ECCOMED não tem oferta na tabela (mantém R$ 9,90 até decisão); o preço anual do AI Basic (R$ 439,00) ainda não tem checkout próprio; os preços só mudam quando o Admin clicar em aplicar (nenhum foi aplicado em produção).

## 4. Matriz por SKU

<!-- GERADO: tabelas abaixo saem de apps/web/src/lib/monetization (classify.ts + commercial-table.ts). Regere com o script descrito na seção 9. -->
### 4.1 Estados iniciais (auditoria)

| Estado | SKUs |
|---|---|
| IN_DEVELOPMENT | 173 |
| CONTRACT_REQUIRED | 83 |
| INTEGRATION_REQUIRED | 45 |
| ACTIVE | 43 |
| READY_FOR_TEST | 38 |
| CATALOG_ONLY | 31 |

### 4.2 Ofertas da tabela comercial premium (195)


#### MKP — Marketplace e serviços de parceiros

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| MKP-01 | Alimentação, suplementos e rações | Preço do parceiro 12% de comissão | 12% | PHYSICAL_FULFILLMENT | MERCADO_PAGO, EMAIL, SELLER_MP_OAUTH, LOGISTICS | SELLER_MP_CONNECTED, PROVIDER_APPROVED | PHYSICAL_GOODS | MKT-* SKU_SPECIFIC | ACTIVE | MKT-001, MKT-002, MKT-003, MKT-004, MKT-005 |
| MKP-02 | Acessórios, higiene e demais produtos | Preço do parceiro 12% de comissão | 12% | PHYSICAL_FULFILLMENT | MERCADO_PAGO, EMAIL, SELLER_MP_OAUTH, LOGISTICS | SELLER_MP_CONNECTED, PROVIDER_APPROVED | PHYSICAL_GOODS | MKT-* SKU_SPECIFIC | ACTIVE | MKT-006, MKT-007, MKT-008, MKT-009, MKT-010, MKT-011, MKT-012, MKT-013, MKT-014, MKT-015, MKT-016, MKT-017, MKT-018, MKT-019, MKT-020, MKT-021, MKT-022, MKT-023, MKT-024, MKT-025, MKT-026, MKT-027 |
| MKP-03 | Banho, tosa e estética | Preço do parceiro 12% de comissão | 12% | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL, SELLER_MP_OAUTH, MAPS | PROVIDER_APPROVED, SELLER_MP_CONNECTED | SERVICE_APPOINTMENT | SRV-* SKU_SPECIFIC | CATALOG_ONLY | SRV-001, SRV-002, SRV-003 |
| MKP-04 | Hotel e creche pet | Preço do parceiro 12% de comissão | 12% | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL, SELLER_MP_OAUTH, MAPS | PROVIDER_APPROVED, SELLER_MP_CONNECTED | SERVICE_APPOINTMENT | SRV-* SKU_SPECIFIC | CATALOG_ONLY | SRV-004, SRV-005, SRV-007, SRV-017 |
| MKP-05 | Pet sitter e dog walker | Preço do parceiro 12% de comissão | 12% | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL, SELLER_MP_OAUTH, MAPS | PROVIDER_APPROVED, SELLER_MP_CONNECTED | SERVICE_APPOINTMENT | SRV-* SKU_SPECIFIC | CATALOG_ONLY | SRV-006, SRV-008 |
| MKP-06 | Adestramento e comportamento | Preço do parceiro 12% de comissão | 12% | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL, SELLER_MP_OAUTH, MAPS | PROVIDER_APPROVED, SELLER_MP_CONNECTED | SERVICE_APPOINTMENT | SRV-* SKU_SPECIFIC | CATALOG_ONLY | SRV-009, SRV-010 |
| MKP-07 | Transporte pet | Preço do parceiro 12% de comissão | 12% | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL, SELLER_MP_OAUTH, MAPS | PROVIDER_APPROVED, SELLER_MP_CONNECTED | SERVICE_APPOINTMENT | SRV-* SKU_SPECIFIC | CATALOG_ONLY | SRV-011, SRV-012, SRV-013, SRV-016 |
| MKP-08 | Serviços domiciliares | Preço do parceiro 12% de comissão | 12% | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL, SELLER_MP_OAUTH, MAPS | PROVIDER_APPROVED, SELLER_MP_CONNECTED | SERVICE_APPOINTMENT | SRV-* SKU_SPECIFIC | CATALOG_ONLY | SRV-021, SRV-022, SAU-057 |
| MKP-09 | Consultas veterinárias | Preço do parceiro 12% de comissão | 12% | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL, SELLER_MP_OAUTH, MAPS | LICENSED_VET_CRMV, PROVIDER_APPROVED, SELLER_MP_CONNECTED | SERVICE_APPOINTMENT, PROFESSIONAL_DOCUMENT | SRV-* SKU_SPECIFIC | CONTRACT_REQUIRED | SAU-001, SAU-002, SAU-003, SAU-039, SAU-040, SAU-041, SAU-042, SAU-043, SAU-044, SAU-045, SAU-046, SAU-047, SAU-051, SAU-052 |
| MKP-10 | Exames, vacinação e check-up | Preço do parceiro 12% de comissão | 12% | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL, SELLER_MP_OAUTH, MAPS | LICENSED_VET_CRMV, PROVIDER_APPROVED, SELLER_MP_CONNECTED | SERVICE_APPOINTMENT, PROFESSIONAL_DOCUMENT | SRV-* SKU_SPECIFIC | CONTRACT_REQUIRED | SAU-016, SAU-017, SAU-018, SAU-019, SAU-020, SAU-021, SAU-022, SAU-023, SAU-024, SAU-025, SAU-026, SAU-027, SAU-028 |
| MKP-11 | Procedimentos e demais serviços veterinários | Preço do parceiro 12% de comissão | 12% | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL, SELLER_MP_OAUTH, MAPS | LICENSED_VET_CRMV, PROVIDER_APPROVED, SELLER_MP_CONNECTED | SERVICE_APPOINTMENT, PROFESSIONAL_DOCUMENT | SRV-* SKU_SPECIFIC | CONTRACT_REQUIRED | SAU-031, SAU-032, SAU-033, SAU-034, SAU-035, SAU-036, SAU-037, SAU-038, SAU-048, SAU-049, SAU-050, SAU-053, SAU-054, SAU-055, SAU-056 |

#### EMG — EccoPet Emergency

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| EMG-01 | Encaminhamento emergencial | R$ 29,90 Avulso | 8% | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL, MAPS | LICENSED_VET_CRMV | SERVICE_APPOINTMENT | EMG NO_PROFESSIONAL_NO_CHARGE | CONTRACT_REQUIRED | SAU-004, SAU-005 |
| EMG-02 | Avaliação remota por profissional habilitado | R$ 89,90 Avulso | 8% | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL, MAPS, TELEHEALTH_VIDEO | LICENSED_VET_CRMV | SERVICE_APPOINTMENT | EMG NO_PROFESSIONAL_NO_CHARGE | CONTRACT_REQUIRED | SAU-007, SAU-008 |
| EMG-03 | Encaminhamento especializado | R$ 49,90 Avulso | 8% | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL, MAPS | LICENSED_VET_CRMV | SERVICE_APPOINTMENT | EMG NO_PROFESSIONAL_NO_CHARGE | CONTRACT_REQUIRED | — |
| EMG-04 | Organização documental emergencial | R$ 39,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | AI_REPORT_PDF | EMG NO_PROFESSIONAL_NO_CHARGE | IN_DEVELOPMENT | SAU-011 |
| EMG-05 | Busca assistida especializada | R$ 69,90 Avulso | 8% | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, MAPS | LICENSED_VET_CRMV | SERVICE_APPOINTMENT | EMG NO_PROFESSIONAL_NO_CHARGE | CONTRACT_REQUIRED | — |
| EMG-06 | Orientações essenciais de segurança | Gratuito | receita própria | INTERNAL_NATIVE |  | — | STRUCTURED_RESULT | EMG NO_PROFESSIONAL_NO_CHARGE | READY_FOR_TEST | AI-T09 |

#### SUB — Assinaturas One, Pro e AI

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| SUB-01 | One Free | Gratuito | receita própria | SUBSCRIPTION_ENTITLEMENT |  | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | READY_FOR_TEST | ONE-000 |
| SUB-02 | One Plus | R$ 39,90/mês R$ 439,00/ano | receita própria | SUBSCRIPTION_ENTITLEMENT | MERCADO_PAGO, EMAIL | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | ONE-001 |
| SUB-03 | One Care | R$ 79,90/mês R$ 879,00/ano | receita própria | SUBSCRIPTION_ENTITLEMENT | MERCADO_PAGO, EMAIL | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | ONE-002 |
| SUB-04 | One Family | R$ 129,90/mês R$ 1.429,00/ano | receita própria | SUBSCRIPTION_ENTITLEMENT | MERCADO_PAGO, EMAIL | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | ONE-003 |
| SUB-05 | One Global | R$ 199,90/mês R$ 2.199,00/ano | receita própria | SUBSCRIPTION_ENTITLEMENT | MERCADO_PAGO, EMAIL | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | ONE-004 |
| SUB-06 | Pro Free | Gratuito | receita própria | SUBSCRIPTION_ENTITLEMENT |  | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | READY_FOR_TEST | — |
| SUB-07 | Pro Starter | R$ 99,90/mês R$ 1.099,00/ano | receita própria | SUBSCRIPTION_ENTITLEMENT | MERCADO_PAGO, EMAIL | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | PRO-001 |
| SUB-08 | Pro Business | R$ 249,90/mês R$ 2.749,00/ano | receita própria | SUBSCRIPTION_ENTITLEMENT | MERCADO_PAGO, EMAIL | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | PRO-002 |
| SUB-09 | Pro Premium | R$ 499,90/mês R$ 5.499,00/ano | receita própria | SUBSCRIPTION_ENTITLEMENT | MERCADO_PAGO, EMAIL | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | PRO-003 |
| SUB-10 | Pro Enterprise | R$ 999,90/mês R$ 10.999,00/ano | receita própria | SUBSCRIPTION_ENTITLEMENT | MERCADO_PAGO, EMAIL | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | PRO-004 |
| SUB-11 | AI Free | Gratuito | receita própria | SUBSCRIPTION_ENTITLEMENT |  | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | READY_FOR_TEST | — |
| SUB-12 | AI Basic | R$ 39,90/mês R$ 439,00/ano | receita própria | SUBSCRIPTION_ENTITLEMENT | MERCADO_PAGO, EMAIL | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | AI_ECCOPET_PLAN, ONE-010 |
| SUB-13 | AI Plus | R$ 89,90/mês R$ 989,00/ano | receita própria | SUBSCRIPTION_ENTITLEMENT | MERCADO_PAGO, EMAIL | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | — |
| SUB-14 | AI Advanced | R$ 169,90/mês R$ 1.869,00/ano | receita própria | SUBSCRIPTION_ENTITLEMENT | MERCADO_PAGO, EMAIL | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | — |
| SUB-15 | AI Professional | R$ 349,90/mês R$ 3.849,00/ano | receita própria | SUBSCRIPTION_ENTITLEMENT | MERCADO_PAGO, EMAIL | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | — |
| SUB-16 | AI Enterprise | R$ 699,90/mês R$ 7.699,00/ano | receita própria | SUBSCRIPTION_ENTITLEMENT | MERCADO_PAGO, EMAIL | PLAN_BENEFITS_MAPPED | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | — |

#### CRD — EccoPet Credits

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| CRD-01 | 10 créditos | R$ 14,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| CRD-02 | 25 créditos | R$ 34,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| CRD-03 | 50 créditos | R$ 64,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| CRD-04 | 100 créditos | R$ 119,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| CRD-05 | 250 créditos | R$ 279,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| CRD-06 | 500 créditos | R$ 529,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| CRD-07 | 1.000 créditos | R$ 999,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| CRD-08 | 2.500 créditos | R$ 2.399,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| CRD-09 | 5.000 créditos | R$ 4.499,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |

#### DRE — Dr. Ecco / análises e relatórios

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| DRE-01 | Consulta informativa simples | R$ 4,90 Avulso | receita própria | INTERNAL_AI (AI_ECCOVET) | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | AI_ECCOVET, AI-T01 |
| DRE-02 | Análise de sintomas | R$ 14,90 Avulso | receita própria | INTERNAL_AI (AI_ECCOVET_TRIAGE) | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | AI_ECCOVET_TRIAGE, SAU-006 |
| DRE-03 | Comportamento | R$ 24,90 Avulso | receita própria | INTERNAL_AI (AI_ECCOBEHAVIOR) | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | AI_ECCOBEHAVIOR |
| DRE-04 | Vacinação | R$ 19,90 Avulso | receita própria | INTERNAL_AI (AI_ECCOVACCINE) | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | AI_ECCOVACCINE |
| DRE-05 | Nutrição básica | R$ 24,90 Avulso | receita própria | INTERNAL_AI (AI_ECCONUTRI) | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | AI_ECCONUTRI |
| DRE-06 | RER/MER documentado | R$ 19,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-07 | Fotografia | R$ 19,90 Avulso | receita própria | INTERNAL_AI (AI_ECCOVET_VISION) | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | AI_ECCOVET_VISION, AI_ECCODENTAL |
| DRE-08 | Alimentação | R$ 29,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-09 | Avaliação preventiva | R$ 39,90 Avulso | receita própria | INTERNAL_AI (AI_ECCOCHECKUP) | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | AI_ECCOCHECKUP |
| DRE-10 | Rotina | R$ 29,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-11 | Bem-estar | R$ 39,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-12 | Evolução de peso | R$ 29,90 Avulso | receita própria | INTERNAL_AI (AI_ECCOPESO) | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | AI_ECCOPESO |
| DRE-13 | Exame laboratorial | R$ 39,90 Avulso | receita própria | INTERNAL_AI (AI_ECCOVET_EXAMS) | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | AI_ECCOVET_EXAMS, AI-T13 |
| DRE-14 | Documento veterinário | R$ 29,90 Avulso | receita própria | INTERNAL_AI (AI_ECCOVET_REPORT) | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | AI_ECCOVET_REPORT, SAU-010, AI-T10 |
| DRE-15 | Exame de imagem | R$ 59,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | SAU-029, AI-C04 |
| DRE-16 | Comparação de exames | R$ 79,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-17 | Múltiplos exames | R$ 99,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-18 | Histórico clínico | R$ 69,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | SAU-012, AI-C02 |
| DRE-19 | Análise multimodal avançada | R$ 119,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-20 | Dossiê de saúde | R$ 149,90 Avulso | receita própria | INTERNAL_AI (AI_PET_HEALTH_PROFILE) | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | AI_PET_HEALTH_PROFILE |
| DRE-21 | Relatório PDF | R$ 29,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | SAU-013 |
| DRE-22 | Relatório XLSX | R$ 39,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-23 | Relatório com gráficos | R$ 49,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-24 | Relatório com fluxogramas | R$ 59,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-25 | Relatório multimídia | R$ 89,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-26 | Planejamento nutricional | R$ 69,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-27 | Planejamento comportamental | R$ 69,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-28 | Planejamento de rotina | R$ 49,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-29 | Planejamento preventivo anual | R$ 99,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-30 | Relatório comparativo de evolução | R$ 79,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| DRE-31 | Dossiê multidisciplinar | R$ 199,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | STRUCTURED_RESULT, AI_REPORT_PDF | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |

#### INT — EccoPet Intelligence

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| INT-01 | Mapa personalizado de serviços pet | R$ 19,90 Avulso | receita própria | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, OPENAI, MAPS | — | AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | INTEGRATION_REQUIRED | AI-T03 |
| INT-02 | Mapeamento de clínicas | R$ 29,90 Avulso | receita própria | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, OPENAI, MAPS | — | AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | INTEGRATION_REQUIRED | — |
| INT-03 | Comparativo regional | R$ 39,90 Avulso | receita própria | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, OPENAI, MAPS | — | AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | INTEGRATION_REQUIRED | — |
| INT-04 | Pesquisa de fornecedores | R$ 49,90 Avulso | receita própria | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, OPENAI, MAPS | — | AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | INTEGRATION_REQUIRED | — |
| INT-05 | Planejamento de viagem | R$ 69,90 Avulso | receita própria | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, OPENAI, MAPS | — | AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | INTEGRATION_REQUIRED | AI-T06, SRV-014 |
| INT-06 | Roteiro pet-friendly com mapa | R$ 59,90 Avulso | receita própria | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, OPENAI, MAPS | — | AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | INTEGRATION_REQUIRED | — |
| INT-07 | Planejamento de mudança | R$ 89,90 Avulso | receita própria | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, OPENAI, MAPS | — | AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | INTEGRATION_REQUIRED | — |
| INT-08 | Pesquisa avançada de produtos | R$ 39,90 Avulso | receita própria | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, OPENAI, MAPS | — | AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | INTEGRATION_REQUIRED | SAU-014 |
| INT-09 | Comparativo documentado de produtos | R$ 49,90 Avulso | receita própria | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, OPENAI, MAPS | — | AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | INTEGRATION_REQUIRED | — |
| INT-10 | Relatório regional de mercado | R$ 149,90 Avulso | receita própria | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, OPENAI, MAPS | — | AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | INTEGRATION_REQUIRED | — |
| INT-11 | Estudo de concorrência | R$ 249,90 Avulso | receita própria | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, OPENAI, MAPS | — | AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | INTEGRATION_REQUIRED | — |
| INT-12 | Estudo de viabilidade | R$ 399,90 Avulso | receita própria | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, OPENAI, MAPS | — | AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | INTEGRATION_REQUIRED | — |
| INT-13 | Inteligência comercial avançada | R$ 599,90 Avulso | receita própria | HYBRID_EXECUTION | MERCADO_PAGO, EMAIL, OPENAI, MAPS | — | AI_REPORT_PDF, AI_WORKBOOK_XLSX | DIGITAL NOT_DELIVERED_FULL_REFUND | INTEGRATION_REQUIRED | — |

#### STU — EccoPet Studio

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| STU-01 | Imagem personalizada | R$ 19,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | AI-T08 |
| STU-02 | Retrato artístico | R$ 39,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| STU-03 | Cinco imagens | R$ 79,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| STU-04 | Álbum digital | R$ 99,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| STU-05 | Infográfico | R$ 49,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| STU-06 | Fluxograma | R$ 49,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| STU-07 | Material educativo | R$ 69,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| STU-08 | Arte comercial | R$ 59,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| STU-09 | Cinco artes comerciais | R$ 249,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | ADS-015 |
| STU-10 | Catálogo digital | R$ 199,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| STU-11 | Apresentação comercial | R$ 249,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| STU-12 | Kit comercial | R$ 499,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| STU-13 | Manual institucional | R$ 399,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| STU-14 | Relatório executivo | R$ 299,90 Avulso | receita própria | INTERNAL_AI | MERCADO_PAGO, EMAIL, OPENAI, STORAGE | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |

#### CAR — EccoPet Care

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| CAR-01 | Essencial | R$ 49,90/mês 25% comissão | 25% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | PRT-001 |
| CAR-02 | Equilíbrio | R$ 129,90/mês 25% comissão | 25% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | PRT-002 |
| CAR-03 | Total | R$ 299,90/mês 25% comissão | 25% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | PRT-003 |
| CAR-04 | Sênior/Crônico | R$ 399,90/mês 25% comissão | 25% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | — |
| CAR-05 | Remuneração tecnológica B2B por animal/mês | R$ 9,90/mês por pet | receita própria | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | — |

#### PRT — EccoPet Protect

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| PRT-01 | Acidentes Pet | R$ 39,90/mês 25% comissão | 25% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | PRT-004 |
| PRT-02 | Assistência Emergencial 24h | R$ 29,90/mês 25% comissão | 25% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | PRT-006 |
| PRT-03 | Vida do Tutor | R$ 69,90/mês 25% comissão | 25% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | PRT-005 |
| PRT-04 | Viagem Pet | R$ 79,90/evento 20% comissão | 20% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | PRT-007 |
| PRT-05 | Funeral Pet | R$ 24,90/mês 25% comissão | 25% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | — |
| PRT-06 | Roubo e furto | R$ 39,90/mês 25% comissão | 25% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | — |
| PRT-07 | Responsabilidade Civil | R$ 59,90/mês 25% comissão | 25% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | — |
| PRT-08 | Assistência Residencial | R$ 49,90/mês 25% comissão | 25% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | — |
| PRT-09 | Proteção Completa | R$ 119,90/mês 25% comissão | 25% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | — |
| PRT-10 | Assistência Internacional | R$ 199,90/evento 20% comissão | 20% | EXTERNAL_API | MERCADO_PAGO, EMAIL, INSURER_API | INSURER_CONTRACT, SUSEP_LEGAL_REVIEW | POLICY_DOCUMENT | PRT-* OPERATOR_RULE | CONTRACT_REQUIRED | — |

#### ADS — EccoPet Ads

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| ADS-01 | Impulsionamento publicação 24h | R$ 14,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | ADS-001 |
| ADS-02 | Impulsionamento publicação 7 dias | R$ 59,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | — |
| ADS-03 | Impulsionamento publicação 30 dias | R$ 199,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | — |
| ADS-04 | Destaque produto 7 dias | R$ 49,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | ADS-001 |
| ADS-05 | Destaque produto 30 dias | R$ 149,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | ADS-002 |
| ADS-06 | Destaque serviço 7 dias | R$ 49,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | — |
| ADS-07 | Destaque serviço 30 dias | R$ 149,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | — |
| ADS-08 | Destaque parceiro 7 dias | R$ 99,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | — |
| ADS-09 | Destaque parceiro 30 dias | R$ 299,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | — |
| ADS-10 | Destaque regional 30 dias | R$ 499,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | — |
| ADS-11 | Banner categoria 7 dias | R$ 249,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | — |
| ADS-12 | Banner categoria 30 dias | R$ 799,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | — |
| ADS-13 | Banner home 7 dias | R$ 499,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | — |
| ADS-14 | Banner home 30 dias | R$ 1.499,90 Por período | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | — |
| ADS-15 | Campanha básica | R$ 149,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | ADS-005, ADS-007, ADS-009, ADS-011 |
| ADS-16 | Campanha intermediária | R$ 399,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | ADS-006, ADS-008, ADS-010, ADS-012 |
| ADS-17 | Campanha avançada | R$ 999,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | ADS-013, ADS-014 |
| ADS-18 | Patrocínio regional mensal | R$ 2.499,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | — |
| ADS-19 | Patrocínio nacional mensal | R$ 7.499,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | ADS-* PRORATA_UNUSED | IN_DEVELOPMENT | — |

#### SOC — Rede social premium

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| SOC-01 | Perfil personalizado mensal | R$ 19,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | — |
| SOC-02 | Destaque perfil 7 dias | R$ 24,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | — |
| SOC-03 | Álbum premium avulso | R$ 39,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | — |
| SOC-04 | Memorial avulso | R$ 79,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | SRV-020 |
| SOC-05 | Relatório comercial mensal | R$ 49,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | — |
| SOC-06 | Ferramentas criadores mensal | R$ 99,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | — |
| SOC-07 | Página comercial mensal | R$ 129,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | PERIOD_END | IN_DEVELOPMENT | — |

#### MPT — Meu Pet / produtos digitais

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| MPT-01 | Carteira digital avulsa | R$ 24,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| MPT-02 | Identificação QR avulsa | R$ 24,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| MPT-03 | Perfil adicional mensal | R$ 9,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| MPT-04 | Relatório histórico avulso | R$ 39,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| MPT-05 | Dossiê documental avulso | R$ 69,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| MPT-06 | Álbum avulso | R$ 49,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| MPT-07 | Destaque animal perdido 7 dias | R$ 19,90 Avulso | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | SRV-024, AI-T05 |
| MPT-08 | Armazenamento 5 GB mensal | R$ 19,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | ONE-014 |
| MPT-09 | Armazenamento 20 GB mensal | R$ 39,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| MPT-10 | Armazenamento 50 GB mensal | R$ 79,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL, STORAGE | — | SUBSCRIPTION_ACCESS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |

#### IOT — EccoPet IoT

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| IOT-01 | Medalha QR | R$ 59,90 Avulso | receita própria | PHYSICAL_FULFILLMENT | MERCADO_PAGO, EMAIL, IOT_VENDOR, LOGISTICS | IOT_SUPPLIER_CONTRACT | PHYSICAL_GOODS, DEVICE_DATA | MKT-* SKU_SPECIFIC | INTEGRATION_REQUIRED | — |
| IOT-02 | Medalha NFC | R$ 99,90 Avulso | receita própria | PHYSICAL_FULFILLMENT | MERCADO_PAGO, EMAIL, IOT_VENDOR, LOGISTICS | IOT_SUPPLIER_CONTRACT | PHYSICAL_GOODS, DEVICE_DATA | MKT-* SKU_SPECIFIC | INTEGRATION_REQUIRED | — |
| IOT-03 | Rastreador GPS | R$ 499,90 Avulso | receita própria | PHYSICAL_FULFILLMENT | MERCADO_PAGO, EMAIL, IOT_VENDOR, LOGISTICS | IOT_SUPPLIER_CONTRACT | PHYSICAL_GOODS, DEVICE_DATA | MKT-* SKU_SPECIFIC | INTEGRATION_REQUIRED | IOT-001 |
| IOT-04 | Rastreamento mensal | R$ 39,90/mês | receita própria | EXTERNAL_API | MERCADO_PAGO, EMAIL, IOT_VENDOR | IOT_SUPPLIER_CONTRACT | DEVICE_DATA | MKT-* SKU_SPECIFIC | INTEGRATION_REQUIRED | IOT-002 |
| IOT-05 | Coleira inteligente | R$ 699,90 Avulso | receita própria | PHYSICAL_FULFILLMENT | MERCADO_PAGO, EMAIL, IOT_VENDOR, LOGISTICS | IOT_SUPPLIER_CONTRACT | PHYSICAL_GOODS, DEVICE_DATA | MKT-* SKU_SPECIFIC | INTEGRATION_REQUIRED | IOT-001 |
| IOT-06 | Monitor atividade | R$ 449,90 Avulso | receita própria | PHYSICAL_FULFILLMENT | MERCADO_PAGO, EMAIL, IOT_VENDOR, LOGISTICS | IOT_SUPPLIER_CONTRACT | PHYSICAL_GOODS, DEVICE_DATA | MKT-* SKU_SPECIFIC | INTEGRATION_REQUIRED | IOT-003 |
| IOT-07 | Alimentador | R$ 899,90 Avulso | receita própria | PHYSICAL_FULFILLMENT | MERCADO_PAGO, EMAIL, IOT_VENDOR, LOGISTICS | IOT_SUPPLIER_CONTRACT | PHYSICAL_GOODS, DEVICE_DATA | MKT-* SKU_SPECIFIC | INTEGRATION_REQUIRED | IOT-007 |
| IOT-08 | Bebedouro | R$ 549,90 Avulso | receita própria | PHYSICAL_FULFILLMENT | MERCADO_PAGO, EMAIL, IOT_VENDOR, LOGISTICS | IOT_SUPPLIER_CONTRACT | PHYSICAL_GOODS, DEVICE_DATA | MKT-* SKU_SPECIFIC | INTEGRATION_REQUIRED | IOT-008 |
| IOT-09 | Câmera | R$ 699,90 Avulso | receita própria | PHYSICAL_FULFILLMENT | MERCADO_PAGO, EMAIL, IOT_VENDOR, LOGISTICS | IOT_SUPPLIER_CONTRACT | PHYSICAL_GOODS, DEVICE_DATA | MKT-* SKU_SPECIFIC | INTEGRATION_REQUIRED | IOT-005 |
| IOT-10 | Monitoramento avançado mensal | R$ 69,90/mês | receita própria | EXTERNAL_API | MERCADO_PAGO, EMAIL, IOT_VENDOR | IOT_SUPPLIER_CONTRACT | DEVICE_DATA | MKT-* SKU_SPECIFIC | INTEGRATION_REQUIRED | IOT-004, IOT-006 |

#### BIZ — EccoPet Business

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| BIZ-01 | Implantação parceiro | R$ 399,90 Avulso | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| BIZ-02 | Cadastro assistido catálogo | R$ 249,90 Avulso | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| BIZ-03 | Digitalização catálogo | R$ 499,90 Avulso | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | PRO-013 |
| BIZ-04 | Configuração loja | R$ 799,90 Avulso | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| BIZ-05 | Relatório comercial | R$ 399,90 Avulso | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| BIZ-06 | Consultoria por hora | R$ 399,90/hora | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | PRO-012 |
| BIZ-07 | Unidade adicional mensal | R$ 199,90/mês | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | PRO-011 |
| BIZ-08 | Colaborador adicional mensal | R$ 39,90/mês | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | PRO-010 |
| BIZ-09 | Treinamento empresarial | R$ 799,90 Avulso | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | PRO-014 |
| BIZ-10 | Integração básica | R$ 2.499,90 Avulso | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| BIZ-11 | White-label mensal | R$ 6.999,90/mês | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | PRO-015 |
| BIZ-12 | Implantação white-label | R$ 9.999,90 Avulso | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| BIZ-13 | Diagnóstico operacional | R$ 999,90 Avulso | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| BIZ-14 | Auditoria comercial | R$ 1.499,90 Avulso | receita própria | HUMAN_PROVIDER | MERCADO_PAGO, EMAIL | — | SERVICE_APPOINTMENT | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |

#### APX — EccoPet API e integrações

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| APX-01 | Developer | R$ 249,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | API_KEYS_PORTAL | API_ACCESS | PERIOD_END | IN_DEVELOPMENT | API-001 |
| APX-02 | Business | R$ 699,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | API_KEYS_PORTAL | API_ACCESS | PERIOD_END | IN_DEVELOPMENT | API-002 |
| APX-03 | Enterprise | R$ 1.999,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | API_KEYS_PORTAL | API_ACCESS | PERIOD_END | IN_DEVELOPMENT | API-003 |
| APX-04 | Corporate | R$ 4.999,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | API_KEYS_PORTAL | API_ACCESS | PERIOD_END | IN_DEVELOPMENT | API-004 |
| APX-05 | Conector adicional | R$ 149,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | API_KEYS_PORTAL | API_ACCESS | PERIOD_END | IN_DEVELOPMENT | — |
| APX-06 | Agente adicional | R$ 299,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | API_KEYS_PORTAL | API_ACCESS | PERIOD_END | IN_DEVELOPMENT | — |

#### ACD — EccoPet Academy

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| ACD-01 | E-book | R$ 49,90 Avulso | receita própria | DIGITAL_CONTENT | MERCADO_PAGO, EMAIL | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| ACD-02 | Curso introdutório | R$ 119,90 Avulso | receita própria | DIGITAL_CONTENT | MERCADO_PAGO, EMAIL | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| ACD-03 | Curso especializado | R$ 249,90 Avulso | receita própria | DIGITAL_CONTENT | MERCADO_PAGO, EMAIL | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| ACD-04 | Workshop | R$ 149,90 Avulso | receita própria | DIGITAL_CONTENT | MERCADO_PAGO, EMAIL | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| ACD-05 | Assinatura educacional mensal | R$ 69,90/mês | receita própria | DIGITAL_CONTENT | MERCADO_PAGO, EMAIL | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| ACD-06 | Treinamento parceiro | R$ 499,90 Avulso | receita própria | DIGITAL_CONTENT | MERCADO_PAGO, EMAIL | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| ACD-07 | Capacitação comercial | R$ 799,90 Avulso | receita própria | DIGITAL_CONTENT | MERCADO_PAGO, EMAIL | — | CREATIVE_ASSETS | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |

#### ONG — ONGs, patrocínios e impacto social

| SKU | Oferta | Preço | Comissão | Executor | Integrações | Requisitos | Entregáveis | Reembolso | Estado inicial | Substitui |
|---|---|---|---|---|---|---|---|---|---|---|
| ONG-01 | Cadastro institucional | Gratuito | receita própria | INTERNAL_NATIVE |  | — | STRUCTURED_RESULT | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | — |
| ONG-02 | Divulgação adoção | Gratuito | receita própria | INTERNAL_NATIVE |  | — | STRUCTURED_RESULT | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | AI-T07, SRV-018 |
| ONG-03 | Solicitação adoção | Gratuito | receita própria | INTERNAL_NATIVE |  | — | STRUCTURED_RESULT | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | — |
| ONG-04 | Campanhas de doação | Gratuito | receita própria | INTERNAL_NATIVE |  | — | STRUCTURED_RESULT | DIGITAL NOT_DELIVERED_FULL_REFUND | READY_FOR_TEST | — |
| ONG-05 | Patrocínio empresarial por campanha | R$ 799,90 Por campanha | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |
| ONG-06 | Patrocínio institucional mensal | R$ 2.499,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | ADS-019 |
| ONG-07 | Gestão institucional avançada mensal | R$ 69,90/mês | receita própria | INTERNAL_NATIVE | MERCADO_PAGO, EMAIL | — | CAMPAIGN | DIGITAL NOT_DELIVERED_FULL_REFUND | IN_DEVELOPMENT | — |

#### Entregas e testes de aceite exigidos pela tabela

- **MKP-01 Alimentação, suplementos e rações** — Entrega: Catálogo com composição, espécie, peso, validade, preço e estoque; entrega física, rastreio e pós-venda. — Aceite: Compra teste de item em estoque; baixa de estoque, confirmação de entrega e registro da comissão de 12%.
- **MKP-02 Acessórios, higiene e demais produtos** — Entrega: Variações, descrição, fotos, preço, disponibilidade, frete e prazo informados antes de pagar. — Aceite: Pedido com variação correta; rastreio, cancelamento e devolução refletidos no saldo do parceiro.
- **MKP-03 Banho, tosa e estética** — Entrega: Serviço com porte aceito, duração, preço, endereço e horário; confirmação pelo estabelecimento. — Aceite: Agendar, impedir conflito, confirmar serviço realizado e permitir avaliação/reembolso aplicável.
- **MKP-04 Hotel e creche pet** — Entrega: Reserva por período, requisitos de admissão, vagas e preço total; confirmação e instruções de chegada. — Aceite: Simular reserva com datas e animal; bloquear vaga ocupada e conciliar conclusão.
- **MKP-05 Pet sitter e dog walker** — Entrega: Solicitação por local, data, duração e animal; profissional aceita e registra realização. — Aceite: Simular aceite, reagendamento, cancelamento e evidência da visita ou passeio.
- **MKP-06 Adestramento e comportamento** — Entrega: Contratação com objetivo, duração, modalidade e profissional; registro de sessão e acompanhamento. — Aceite: Agenda confirmada, sessão concluída e histórico visível no pedido.
- **MKP-07 Transporte pet** — Entrega: Origem, destino, condições de transporte, preço e janela; acompanhamento da coleta e entrega. — Aceite: Validar rota/área, confirmar coleta e destino; gerar comprovante de prestação.
- **MKP-08 Serviços domiciliares** — Entrega: Endereço autorizado, escopo, agenda, prestador e instruções; registro da visita. — Aceite: Testar elegibilidade regional, aceite, conclusão e avaliação.
- **MKP-09 Consultas veterinárias** — Entrega: Agendamento com profissional habilitado, modalidade permitida, valor e disponibilidade; registro de atendimento. — Aceite: Validar cadastro e prontidão; comprovar realização sem substituir ato profissional por IA.
- **MKP-10 Exames, vacinação e check-up** — Entrega: Reserva com estabelecimento/profissional habilitado, preparo, preço e entrega segura de comprovante/resultados quando aplicável. — Aceite: Agendar, confirmar execução e disponibilizar documento fornecido, sem inventar resultado.
- **MKP-11 Procedimentos e demais serviços veterinários** — Entrega: Orçamento aceito, escopo, profissional, prazos, consentimentos aplicáveis e acompanhamento. — Aceite: Validar preço/consentimento, registrar prestação e pós-venda; regras profissionais aprovadas.
- **EMG-01 Encaminhamento emergencial** — Entrega: Busca prioritária de profissional disponível e encaminhamento confirmado; exibir contato, endereço/modalidade e status. — Aceite: Testar aceite real, timeout, recusa e reencaminhamento. Sem profissional confirmado, não cobrar taxa ou estornar.
- **EMG-02 Avaliação remota por profissional habilitado** — Entrega: Atendimento remoto efetivamente realizado por veterinário habilitado, quando permitido; registro e orientações do profissional. — Aceite: Validar registro, modalidade e disponibilidade; confirmar sessão realizada. Não usar IA como substituta.
- **EMG-03 Encaminhamento especializado** — Entrega: Encaminhamento para especialista compatível com espécie, urgência e necessidade informada. — Aceite: Testar filtros, aceite do especialista e confirmação ao tutor; sem garantia de vaga sem aceite.
- **EMG-04 Organização documental emergencial** — Entrega: Organizar documentos já fornecidos, cronologia e dados do animal em PDF compartilhável com profissional. — Aceite: Gerar PDF legível, conferir origem dos dados e acesso autorizado; não atrasar atendimento.
- **EMG-05 Busca assistida especializada** — Entrega: Busca assistida de serviço especializado com alternativas verificadas, contato e confirmação quando possível. — Aceite: Verificar contatos/horários e cobertura; informar limites sem inventar disponibilidade.
- **EMG-06 Orientações essenciais de segurança** — Entrega: Acesso imediato a sinais de alerta e orientação para procurar atendimento presencial necessário, sem pagamento. — Aceite: Acessar como visitante, sem bloqueio financeiro; indisponibilidade não pode impedir orientação essencial.
- **SUB-01 One Free** — Entrega: Meu Pet essencial, acesso à comunidade, pesquisa de serviços e pedidos; limites básicos e orientação de segurança gratuita. — Aceite: Conta gratuita funciona sem cobrança; não libera franquia premium ou gera custo ilimitado.
- **SUB-02 One Plus** — Entrega: Benefícios do Free + gestão ampliada do pet, lembretes e histórico organizado; franquia de IA e documentos explicitamente limitada. — Aceite: Pagamento libera somente permissões Plus; validar renovação, uso dos limites e expiração.
- **SUB-03 One Care** — Entrega: Plus + organização de saúde, relatórios preventivos e histórico de exames, com franquias superiores; não equivale a seguro. — Aceite: Gerar relatório incluído, registrar consumo, testar bloqueio de excedente e downgrade.
- **SUB-04 One Family** — Entrega: Care + perfis de vários animais, organização familiar com compartilhamento autorizado e relatórios consolidados. — Aceite: Testar múltiplos pets, acesso por membro autorizado, isolamento e limites publicados.
- **SUB-05 One Global** — Entrega: Family + organização de viagens/serviços em diferentes regiões, documentos avançados e maior franquia definida. — Aceite: Testar benefício regional e entrega de documento; não prometer atendimento internacional ou cobertura.
- **SUB-06 Pro Free** — Entrega: Perfil comercial básico, catálogo, pedidos e recebíveis; vendas sujeitas à comissão padrão. — Aceite: Parceiro aprovado publica oferta e atende pedido; sem cobrança recorrente.
- **SUB-07 Pro Starter** — Entrega: Free + agenda, catálogo ampliado, controle operacional e relatórios básicos de vendas/recebíveis. — Aceite: Criar agenda e produto, exportar relatório real; checar permissões e limite.
- **SUB-08 Pro Business** — Entrega: Starter + CRM, automação básica de atendimento, relatórios por produto e gestão comercial. — Aceite: Registrar lead, atualizar pipeline, gerar relatório com dados reais e testar automação.
- **SUB-09 Pro Premium** — Entrega: Business + gestão de equipe, permissões, BI, campanhas e recursos de IA com franquia. — Aceite: Criar colaborador limitado, conferir dados de BI e consumir benefício sem duplicar cobrança.
- **SUB-10 Pro Enterprise** — Entrega: Premium + controle avançado de unidades, integrações autorizadas, relatórios consolidados e suporte conforme escopo. — Aceite: Testar segregação de unidade e relatório consolidado; validar limites de integrações e suporte.
- **SUB-11 AI Free** — Entrega: Experimentação controlada do Dr. Ecco e recursos básicos sem acesso irrestrito a ferramentas caras. — Aceite: Acesso gratuito com teto real, aviso de esgotamento e bloqueio de uso adicional.
- **SUB-12 AI Basic** — Entrega: Acesso a ferramentas informativas essenciais e franquia mensal definida de interações/documentos simples. — Aceite: Validar permissão por ferramenta, débito de franquia e acesso aos resultados.
- **SUB-13 AI Plus** — Entrega: Basic + análises de documentos/imagens e franquias maiores de relatórios informativos. — Aceite: Executar análise multimodal, disponibilizar arquivo e respeitar consumo máximo.
- **SUB-14 AI Advanced** — Entrega: Plus + comparação de exames e relatórios avançados com gráficos/tabelas quando pertinentes. — Aceite: Gerar comparação real com fontes, medir custo e testar esgotamento da franquia.
- **SUB-15 AI Professional** — Entrega: Advanced + maior volume de análises, documentos extensos e workflows profissionais autorizados. — Aceite: Testar execução complexa e fila, exportação, limites, revisão quando exigida.
- **SUB-16 AI Enterprise** — Entrega: Professional + recursos de equipe, governança e integrações autorizadas, com cotas e orçamento superiores. — Aceite: Isolar organizações, executar integração autorizada e conferir consumo por usuário e empresa.
- **CRD-01 10 créditos** — Entrega: Adicionar 10 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução. — Aceite: Recarga de exatamente 10 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,490.
- **CRD-02 25 créditos** — Entrega: Adicionar 25 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução. — Aceite: Recarga de exatamente 25 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,396.
- **CRD-03 50 créditos** — Entrega: Adicionar 50 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução. — Aceite: Recarga de exatamente 50 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,298.
- **CRD-04 100 créditos** — Entrega: Adicionar 100 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução. — Aceite: Recarga de exatamente 100 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,199.
- **CRD-05 250 créditos** — Entrega: Adicionar 250 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução. — Aceite: Recarga de exatamente 250 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,120.
- **CRD-06 500 créditos** — Entrega: Adicionar 500 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução. — Aceite: Recarga de exatamente 500 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,060.
- **CRD-07 1.000 créditos** — Entrega: Adicionar 1.000 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução. — Aceite: Recarga de exatamente 1.000 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 1,000.
- **CRD-08 2.500 créditos** — Entrega: Adicionar 2.500 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução. — Aceite: Recarga de exatamente 2.500 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 0,960.
- **CRD-09 5.000 créditos** — Entrega: Adicionar 5.000 créditos após pagamento confirmado; saldo, histórico e uso em ferramentas elegíveis, com consumo informado antes da execução. — Aceite: Recarga de exatamente 5.000 créditos uma única vez; testar reserva, débito, devolução por falha e saldo. Valor unitário médio: R$ 0,900.
- **DRE-01 Consulta informativa simples** — Entrega: Resposta contextualizada a uma dúvida simples com referências quando pertinentes e indicação de limitações. — Aceite: Entregar resposta registrada e legível; sinalizar incerteza e encaminhar sinais de alerta.
- **DRE-02 Análise de sintomas** — Entrega: Triagem informativa por sintomas e contexto, identificação de alertas e próximos passos seguros; resumo PDF. — Aceite: Validar campos do animal, sinais de alerta e encaminhamento; sem diagnóstico definitivo.
- **DRE-03 Comportamento** — Entrega: Identificar padrões relatados, fatores ambientais e sugestões de manejo não invasivo; plano e tabela de observação. — Aceite: Relatório personalizado, ações praticáveis e critérios de acompanhamento; encaminhar quadro grave.
- **DRE-04 Vacinação** — Entrega: Apresentar situação vacinal com base nos registros fornecidos, lacunas e calendário informativo para revisão profissional. — Aceite: Gerar tabela de datas e origem das informações; não inventar doses ou substituir orientação veterinária.
- **DRE-05 Nutrição básica** — Entrega: Organizar dados de alimentação, espécie, fase de vida e objetivos; avaliação informativa com tabela de rotina. — Aceite: Validar dados mínimos e consistência; não prescrever dieta terapêutica sem profissional.
- **DRE-06 RER/MER documentado** — Entrega: Demonstrar cálculo de RER/MER quando adequado, parâmetros, fórmulas e premissas em documento. — Aceite: Conferir cálculo determinístico, unidades e limites; não tratar estimativa como prescrição.
- **DRE-07 Fotografia** — Entrega: Descrever elementos visíveis da foto e limitações da imagem; apontar necessidade de avaliação presencial quando pertinente. — Aceite: Processar foto real, indicar baixa qualidade e não confirmar doença por aparência.
- **DRE-08 Alimentação** — Entrega: Comparar composição/porções declaradas e contexto do pet; tabela de observações e perguntas ao veterinário. — Aceite: Conferir dados de rótulo fornecidos; não inventar ingredientes nem garantir adequação clínica.
- **DRE-09 Avaliação preventiva** — Entrega: Checklist preventivo personalizado por espécie e histórico; relatório de pontos a revisar com profissional. — Aceite: Gerar checklist e indicar lacunas; sem certeza clínica ou diagnóstico.
- **DRE-10 Rotina** — Entrega: Organizar rotina diária/semanal, atividades e lembretes adequados aos dados informados. — Aceite: Gerar agenda e tabela utilizáveis; salvar no Meu Pet quando autorizado.
- **DRE-11 Bem-estar** — Entrega: Avaliar fatores relatados de ambiente, atividade e conforto; relatório com indicadores qualitativos. — Aceite: Mostrar origem das observações, recomendações e limitações; não inventar pontuação clínica.
- **DRE-12 Evolução de peso** — Entrega: Série temporal de pesos, variações e gráfico com datas e unidades; destacar dados faltantes. — Aceite: Validar valores e recalcular gráfico; não impor meta clínica sem orientação veterinária.
- **DRE-13 Exame laboratorial** — Entrega: Extrair resultados, unidade e referência do exame fornecido; explicar termos e sinalizar divergências para revisão. — Aceite: Conferir tabela contra arquivo original e marcar dados ilegíveis; nenhum diagnóstico autônomo.
- **DRE-14 Documento veterinário** — Entrega: Extrair e estruturar conteúdo de laudo/documento, resumir e organizar dúvidas e próximos passos informativos. — Aceite: Gerar PDF com referência ao documento de entrada e alertar sobre campos ausentes.
- **DRE-15 Exame de imagem** — Entrega: Organizar e explicar achados de laudo de imagem fornecido; visual auxiliar quando cabível, sem leitura diagnóstica autônoma. — Aceite: Vincular laudo, apontar limitações e exigir profissional para interpretação clínica.
- **DRE-16 Comparação de exames** — Entrega: Comparar dois ou mais registros de exames equivalentes por data, unidade e referência, com gráficos pertinentes. — Aceite: Alinhar unidades, destacar valores não comparáveis e gerar PDF/tabela com dados originais.
- **DRE-17 Múltiplos exames** — Entrega: Consolidar painéis/exames fornecidos, tendências e lacunas em relatório e planilha estruturada. — Aceite: Testar múltiplos arquivos, rastreabilidade por origem e ausência de valores inventados.
- **DRE-18 Histórico clínico** — Entrega: Organizar a cronologia de consultas, exames, medicamentos relatados e eventos, com arquivo compartilhável. — Aceite: Gerar linha do tempo editável e PDF, respeitar consentimento e registrar fontes.
- **DRE-19 Análise multimodal avançada** — Entrega: Análise informativa combinando textos, imagens e arquivos, com relatório, tabela e visualizações relevantes. — Aceite: Executar processamento real de cada formato; validar fontes, conteúdo e limites clínicos.
- **DRE-20 Dossiê de saúde** — Entrega: Consolidar perfil, documentos, histórico, exames e perguntas para o profissional em dossiê estruturado. — Aceite: PDF navegável, anexos/links autorizados e linha do tempo; confidencialidade e integridade.
- **DRE-21 Relatório PDF** — Entrega: Gerar documento personalizado do conteúdo contratado, com identificação, seções e formatação institucional. — Aceite: PDF abrível e pesquisável, sem cortes; conferir dados e escopo antes de entregar.
- **DRE-22 Relatório XLSX** — Entrega: Converter dados autorizados em planilha editável, com abas, cabeçalhos, unidades e cálculos quando aplicáveis. — Aceite: Abrir XLSX, validar fórmulas e conferir valores contra dados de origem.
- **DRE-23 Relatório com gráficos** — Entrega: Relatório com gráficos adequados às séries fornecidas, legenda, unidades e explicação de tendências. — Aceite: Gerar gráfico real sem valores fictícios; verificar PDF legível e consistência.
- **DRE-24 Relatório com fluxogramas** — Entrega: Documentar processo ou rotina em fluxograma com etapas, decisões e texto explicativo. — Aceite: Gerar PDF/visual legível, validar sequência e decisões com dados do pedido.
- **DRE-25 Relatório multimídia** — Entrega: Combinar relatório PDF, elementos gráficos e imagens pertinentes, além de tabelas quando necessárias. — Aceite: Validar arquivos, relevância dos elementos, legibilidade e consistência entre formatos.
- **DRE-26 Planejamento nutricional** — Entrega: Plano alimentar informativo, organização de refeições e perguntas para revisão profissional; tabela de acompanhamento. — Aceite: Verificar contexto, limites e segurança; não prescrever tratamento alimentar ou medicamentoso.
- **DRE-27 Planejamento comportamental** — Entrega: Plano de observação e manejo comportamental com objetivos, etapas e registro de evolução. — Aceite: Entregar plano considerado praticável e não lesivo; indicar necessidade de especialista quando cabível.
- **DRE-28 Planejamento de rotina** — Entrega: Plano semanal personalizado de cuidados e rotina, com calendário/checklist e materiais relevantes. — Aceite: Testar datas, frequência e consistência com dados do animal; permitir download.
- **DRE-29 Planejamento preventivo anual** — Entrega: Calendário anual preventivo informativo com lembretes, ações a discutir com veterinário e histórico. — Aceite: Gerar calendário de 12 meses com eventos rastreáveis e orientação para validação profissional.
- **DRE-30 Relatório comparativo de evolução** — Entrega: Comparar períodos de acompanhamento, gráficos e síntese das mudanças observadas. — Aceite: Conferir datas, medidas e fontes; não inferir causalidade sem base.
- **DRE-31 Dossiê multidisciplinar** — Entrega: Dossiê integrado de nutrição, comportamento, rotina, histórico e exames fornecidos, com PDF e anexos úteis. — Aceite: Confirmar todos os blocos contratados, consistência documental e revisão profissional quando necessária.
- **INT-01 Mapa personalizado de serviços pet** — Entrega: Mapa de serviços pet filtrados por localização e categoria; lista com endereço, contato e fonte. — Aceite: Geocodificar resultados reais; mapa abre, marcadores correspondem a estabelecimentos e data é visível.
- **INT-02 Mapeamento de clínicas** — Entrega: Identificar clínicas por região, especialidade e dados disponíveis, com mapa e diretório. — Aceite: Verificar fontes e coordenadas; horários e vagas não confirmados são sinalizados.
- **INT-03 Comparativo regional** — Entrega: Comparar serviços regionais por critérios informados, com tabela, mapa e resumo. — Aceite: Conferir fontes/datas e comparabilidade; explicitar dados ausentes e evitar ranking fictício.
- **INT-04 Pesquisa de fornecedores** — Entrega: Pesquisar fornecedores por categoria, região, critérios comerciais e contato, em planilha/PDF. — Aceite: Entregar registros verificáveis e links, sem prometer estoque ou parceria não confirmada.
- **INT-05 Planejamento de viagem** — Entrega: Plano de viagem com animal, checklist documental, transporte, hospedagem e roteiro quando aplicável. — Aceite: Revalidar regras com fontes oficiais/fornecedores e datas; custos são estimativas identificadas.
- **INT-06 Roteiro pet-friendly com mapa** — Entrega: Roteiro de locais pet-friendly em mapa, sequenciamento, distâncias disponíveis e condições de acesso. — Aceite: Mapear locais verificados e sinalizar política pet a confirmar; sem reservas automáticas.
- **INT-07 Planejamento de mudança** — Entrega: Plano de mudança com animal: cronograma, documentação, transporte e serviços locais, mais checklist. — Aceite: Entregar etapas e fontes verificáveis, identificar dependências e custos não confirmados.
- **INT-08 Pesquisa avançada de produtos** — Entrega: Pesquisa de produtos com critérios do usuário e opções disponíveis em fontes reais. — Aceite: Listar características, preços observados e links com data; sem inventar disponibilidade.
- **INT-09 Comparativo documentado de produtos** — Entrega: Tabela comparativa documentada, compatibilidade, critérios e links dos produtos pesquisados. — Aceite: Conferir unidades e critérios homogêneos; separar fato de avaliação e incluir fontes.
- **INT-10 Relatório regional de mercado** — Entrega: Relatório de mercado regional com indicadores disponíveis, mapa/segmentos e limitações da amostra. — Aceite: Entregar PDF e planilha com metodologia, fontes, recorte e datas reais.
- **INT-11 Estudo de concorrência** — Entrega: Análise de concorrentes, posicionamento, preços observados e oportunidades; matriz comparativa. — Aceite: Conferir amostra e origem dos dados, não inventar faturamento ou participação de mercado.
- **INT-12 Estudo de viabilidade** — Entrega: Estudo de viabilidade com premissas, custos, ponto de equilíbrio, riscos e cenários conservadores. — Aceite: Planilha recalculável e PDF; parâmetros explícitos, análise de sensibilidade e sem garantia de lucro.
- **INT-13 Inteligência comercial avançada** — Entrega: Relatório avançado integrando dados regionais, concorrência e cenários comerciais, com recomendações fundamentadas. — Aceite: Verificar fontes, consistência dos cálculos, gráficos e planos de ação; não prometer retorno.
- **STU-01 Imagem personalizada** — Entrega: Gerar uma imagem personalizada conforme briefing e referências autorizadas; arquivo em resolução definida. — Aceite: Baixar imagem real e conferir tema, formato, resolução e direitos de uso.
- **STU-02 Retrato artístico** — Entrega: Retrato artístico do animal com tratamento visual premium no estilo escolhido. — Aceite: Conferir fidelidade ao briefing, resolução e arquivo sem artefatos relevantes.
- **STU-03 Cinco imagens** — Entrega: Entregar cinco imagens distintas conforme briefing, em pacote de downloads. — Aceite: Validar cinco arquivos únicos com resolução prometida e conteúdo coerente.
- **STU-04 Álbum digital** — Entrega: Álbum digital diagramado com fotos autorizadas, capa e distribuição visual; PDF. — Aceite: Conferir ordem, fotos, legibilidade e páginas sem corte; entregar arquivo completo.
- **STU-05 Infográfico** — Entrega: Infográfico com conteúdo fornecido, hierarquia visual, dados e fontes quando aplicáveis. — Aceite: Entregar imagem/PDF, texto legível e números conferidos com a origem.
- **STU-06 Fluxograma** — Entrega: Fluxograma visual de processo, com decisões e sequência coerente; PDF/imagem. — Aceite: Conferir conexões, rótulos e leitura; exportar arquivo real.
- **STU-07 Material educativo** — Entrega: Material educativo diagramado, adequado ao público e tema, com referências pertinentes. — Aceite: PDF completo e legível, imagens autorizadas e informações revisadas.
- **STU-08 Arte comercial** — Entrega: Arte promocional para parceiro, adaptada à mídia e identidade informadas. — Aceite: Arquivo pronto para uso no formato escolhido, com dados comerciais conferidos.
- **STU-09 Cinco artes comerciais** — Entrega: Cinco peças comerciais distintas organizadas por campanha/objetivo. — Aceite: Verificar cinco artes, consistência de identidade e formatos acordados.
- **STU-10 Catálogo digital** — Entrega: Catálogo digital com produtos, imagens, descrições e preços fornecidos, em PDF. — Aceite: Conferir todos os itens aprovados, links e valores; layout legível.
- **STU-11 Apresentação comercial** — Entrega: Apresentação comercial profissional com narrativa, slides e visualizações relevantes. — Aceite: Entregar PDF e PPTX editável quando contratado; revisar slides e dados.
- **STU-12 Kit comercial** — Entrega: Conjunto integrado de materiais comerciais conforme escopo aprovado (artes, catálogo e/ou apresentação). — Aceite: Listar entregáveis antes da compra e verificar todos os arquivos; não vender pacote indefinido.
- **STU-13 Manual institucional** — Entrega: Manual institucional com seções, identidade visual, regras e orientações fornecidas pelo parceiro. — Aceite: PDF indexado e revisado; fontes e regras da empresa conferidas, sem políticas inventadas.
- **STU-14 Relatório executivo** — Entrega: Relatório executivo com síntese, indicadores fornecidos, tabelas, gráficos e próximos passos. — Aceite: Validar métricas, fontes e conclusões; PDF e planilha quando prevista.
- **CAR-01 Essencial** — Entrega: Acesso à cobertura básica contratada da operadora, rede, regras, vigência e comprovante digital. — Aceite: Contrato ativo e confirmação de elegibilidade pela operadora; sem promessa de cobertura não contratada.
- **CAR-02 Equilíbrio** — Entrega: Cobertura intermediária conforme contrato, com rede e procedimentos adicionais comprovados. — Aceite: Validar elegibilidade dos benefícios e acionamento; registrar carências e exclusões reais.
- **CAR-03 Total** — Entrega: Cobertura ampliada conforme contrato do fornecedor, com documentação e acompanhamento de solicitações. — Aceite: Testar contratação, vigência, autorização e cancelamento via fornecedor.
- **CAR-04 Sênior/Crônico** — Entrega: Plano para animais idosos/crônicos, apenas se a cobertura específica estiver expressamente contratada. — Aceite: Validar critérios de elegibilidade e condições pré-existentes; não prometer cobertura universal.
- **CAR-05 Remuneração tecnológica B2B por animal/mês** — Entrega: Operadora recebe gestão tecnológica de vínculo, status, relatórios e integração por animal ativo. — Aceite: Contabilizar animais elegíveis sem duplicidade, validar sincronização e relatórios de cobrança.
- **PRT-01 Acidentes Pet** — Entrega: Seguro de acidentes com coberturas, limites e exclusões da seguradora; apólice e acionamento. — Aceite: Confirmar emissão/vigência e canal de sinistro real; não prometer indenização automática.
- **PRT-02 Assistência Emergencial 24h** — Entrega: Assistência emergencial conforme rede, horário, limites e serviços contratados. — Aceite: Confirmar prestador e acionamento; somente anunciar 24h com cobertura efetiva.
- **PRT-03 Vida do Tutor** — Entrega: Seguro de vida do tutor com beneficiários e condições efetivamente emitidas pela seguradora. — Aceite: Validar proposta/apólice, vigência e fluxo de sinistro; sem cobertura presumida.
- **PRT-04 Viagem Pet** — Entrega: Seguro/assistência para viagem e período definido, conforme condições do fornecedor. — Aceite: Confirmar destino/datas, aceite da seguradora, documento e canal de acionamento.
- **PRT-05 Funeral Pet** — Entrega: Assistência funeral conforme área, serviços e exclusões expressos no contrato. — Aceite: Verificar rede, vigência e processo de solicitação; não garantir atendimento fora da área.
- **PRT-06 Roubo e furto** — Entrega: Proteção contra roubo/furto conforme bem/evento coberto e requisitos contratuais do fornecedor. — Aceite: Confirmar apólice e condições, canal de comunicação de ocorrência e documentos.
- **PRT-07 Responsabilidade Civil** — Entrega: Responsabilidade civil pet conforme riscos, limites e exclusões da apólice. — Aceite: Confirmar vigência, cobertura e fluxo de aviso de sinistro pela seguradora.
- **PRT-08 Assistência Residencial** — Entrega: Assistência residencial pet com serviços e área de cobertura contratados. — Aceite: Validar elegibilidade, prestador, acionamento e registro de atendimento.
- **PRT-09 Proteção Completa** — Entrega: Pacote de proteção com composição, coberturas, limites e exclusões efetivamente contratadas. — Aceite: Conferir cada benefício e evitar dupla cobrança; emitir documentação do fornecedor.
- **PRT-10 Assistência Internacional** — Entrega: Assistência internacional com território, período e serviços contratados. — Aceite: Confirmar cobertura no destino, vigência e canal de suporte antes da venda.
- **ADS-01 Impulsionamento publicação 24h** — Entrega: Exibir publicação patrocinada em espaços elegíveis por 24h; relatório de impressões e cliques reais. — Aceite: Registrar início/fim, veiculação e eventos; sem garantia de alcance ou venda.
- **ADS-02 Impulsionamento publicação 7 dias** — Entrega: Exibir publicação patrocinada por sete dias nos espaços contratados. — Aceite: Testar janela de duração, interrupções e métricas de veiculação.
- **ADS-03 Impulsionamento publicação 30 dias** — Entrega: Exibir publicação patrocinada por 30 dias nos espaços contratados. — Aceite: Validar 30 dias de vigência e relatório; compensar falhas conforme política.
- **ADS-04 Destaque produto 7 dias** — Entrega: Dar destaque identificável a produto por sete dias em espaço definido do marketplace. — Aceite: Conferir produto elegível, posicionamento e retirada no fim.
- **ADS-05 Destaque produto 30 dias** — Entrega: Dar destaque identificável a produto por 30 dias em espaço definido. — Aceite: Validar vigência, estoque/status do produto e impressões reais.
- **ADS-06 Destaque serviço 7 dias** — Entrega: Destacar serviço por sete dias em espaço definido, com disponibilidade e perfil válidos. — Aceite: Conferir posição, prestador elegível, expiração e registro de exposição.
- **ADS-07 Destaque serviço 30 dias** — Entrega: Destacar serviço por 30 dias em espaço definido, com disponibilidade verificável. — Aceite: Validar janela, expiração e métricas; não prometer agendamentos.
- **ADS-08 Destaque parceiro 7 dias** — Entrega: Dar visibilidade ao perfil comercial por sete dias com indicação de patrocínio. — Aceite: Validar perfil aprovado, exibição, expiração e métricas.
- **ADS-09 Destaque parceiro 30 dias** — Entrega: Dar visibilidade ao perfil comercial por 30 dias em posições previstas. — Aceite: Conferir vigência e inventário, histórico de exposição e retirada.
- **ADS-10 Destaque regional 30 dias** — Entrega: Destaque comercial por região durante 30 dias, com segmentação territorial acordada. — Aceite: Verificar segmentação, período e exposição real.
- **ADS-11 Banner categoria 7 dias** — Entrega: Banner aprovado em determinada categoria por sete dias, com link correto. — Aceite: Validar inventário, renderização, clique, vigência e identificação publicitária.
- **ADS-12 Banner categoria 30 dias** — Entrega: Banner aprovado em categoria por 30 dias. — Aceite: Testar posição, dispositivo, link, período e métricas reais.
- **ADS-13 Banner home 7 dias** — Entrega: Banner aprovado na home por sete dias em posição contratada. — Aceite: Verificar exibição responsiva, inventário e expiração.
- **ADS-14 Banner home 30 dias** — Entrega: Banner aprovado na home por 30 dias em posição contratada. — Aceite: Conferir disponibilidade da posição, frequência real e relatório final.
- **ADS-15 Campanha básica** — Entrega: Campanha com criativo, posicionamento, período e métricas conforme pacote básico pré-definido. — Aceite: Validar escopo, aprovação do criativo e registro de entrega; sem metas fictícias.
- **ADS-16 Campanha intermediária** — Entrega: Campanha intermediária com mais opções de posicionamento e segmentação conforme pacote. — Aceite: Testar parâmetros contratados, exposição e relatório; bloquear se inventário insuficiente.
- **ADS-17 Campanha avançada** — Entrega: Campanha avançada com múltiplas ações e relatório consolidado conforme proposta aprovada. — Aceite: Conferir execução de cada ação, métricas e prazo; sem atribuir vendas sem evidência.
- **ADS-18 Patrocínio regional mensal** — Entrega: Patrocínio regional mensal com espaços e contrapartidas comerciais definidos em contrato. — Aceite: Registrar todas as contrapartidas, período, região e prova de entrega.
- **ADS-19 Patrocínio nacional mensal** — Entrega: Patrocínio nacional mensal com inventário e exposição em regiões efetivamente atendidas. — Aceite: Aprovar escopo e capacidade antes da cobrança; comprovar contrapartidas mensais.
- **SOC-01 Perfil personalizado mensal** — Entrega: Desbloquear opções de personalização de perfil previstas, com visualização consistente. — Aceite: Pagamento libera personalização, persistência e remoção de premium quando expirar.
- **SOC-02 Destaque perfil 7 dias** — Entrega: Destacar perfil do pet por sete dias em área identificada conforme inventário. — Aceite: Verificar posição, vigência, visualização por outras contas e métricas.
- **SOC-03 Álbum premium avulso** — Entrega: Álbum premium com organização visual e opções de apresentação de fotos do pet. — Aceite: Upload, ordenação, visualização e acesso conforme privacidade; exportação quando prevista.
- **SOC-04 Memorial avulso** — Entrega: Página memorial personalizada com fotos, texto e configurações de privacidade. — Aceite: Criar, visualizar, editar e excluir; preservar acesso autorizado.
- **SOC-05 Relatório comercial mensal** — Entrega: Painel mensal com dados reais de alcance, interações e evolução do perfil comercial. — Aceite: Validar contagem, período, filtros e ausência de métricas fictícias.
- **SOC-06 Ferramentas criadores mensal** — Entrega: Ferramentas de criadores: agendamento de posts, organização de conteúdo e analytics conforme cotas. — Aceite: Agendar publicação real, conferir permissões e limites; testar cancelamento.
- **SOC-07 Página comercial mensal** — Entrega: Página comercial com layout, contato, catálogo vinculado e indicadores premium. — Aceite: Publicar página, clicar nas ações e validar acesso/expiração.
- **MPT-01 Carteira digital avulsa** — Entrega: Carteira digital do animal com identificação e dados selecionados pelo tutor, em PDF. — Aceite: Gerar arquivo, conferir campos e permitir atualização; não apresentar como documento oficial.
- **MPT-02 Identificação QR avulsa** — Entrega: QR único que aponta para página de identificação com dados autorizados/publicáveis. — Aceite: Escanear QR em outro dispositivo; testar atualização, revogação e privacidade.
- **MPT-03 Perfil adicional mensal** — Entrega: Possibilidade de manter mais um perfil premium além da franquia do plano. — Aceite: Criar perfil adicional, validar janelas e acesso após fim da assinatura sem perda indevida de dados.
- **MPT-04 Relatório histórico avulso** — Entrega: Relatório com cronologia e dados registrados do animal, em PDF. — Aceite: Conferir datas, fontes e lacunas; não inventar histórico.
- **MPT-05 Dossiê documental avulso** — Entrega: Dossiê com documentos selecionados, índice, histórico e anexos autorizados. — Aceite: Testar upload, organização e download protegido; confirmar integridade.
- **MPT-06 Álbum avulso** — Entrega: Álbum personalizado do pet com imagens autorizadas e layout exportável. — Aceite: Gerar visual e PDF, conferir imagens e permissões.
- **MPT-07 Destaque animal perdido 7 dias** — Entrega: Destacar aviso de animal perdido por sete dias, sem restringir divulgação básica gratuita. — Aceite: Testar vigência, localização aproximada autorizada e retirada quando encontrado.
- **MPT-08 Armazenamento 5 GB mensal** — Entrega: Ampliar cota em 5 GB para documentos/fotos privados. — Aceite: Testar upload dentro da cota, limite e acesso; explicar retenção após cancelamento.
- **MPT-09 Armazenamento 20 GB mensal** — Entrega: Ampliar cota em 20 GB para arquivos privados. — Aceite: Verificar medição real, isolamento e regra de excedente/encerramento.
- **MPT-10 Armazenamento 50 GB mensal** — Entrega: Ampliar cota em 50 GB para arquivos privados. — Aceite: Validar medição, uploads, download e proteção; não excluir arquivos silenciosamente.
- **IOT-01 Medalha QR** — Entrega: Medalha física com QR funcional vinculado à identificação autorizada do pet. — Aceite: Conferir estoque, envio, leitura do QR e possibilidade de atualizar dados.
- **IOT-02 Medalha NFC** — Entrega: Medalha física com NFC compatível, vínculo e página de identificação. — Aceite: Testar aproximação em dispositivo compatível, entrega e desvinculação.
- **IOT-03 Rastreador GPS** — Entrega: Dispositivo GPS físico compatível com rede e serviço contratado; instruções e garantia. — Aceite: Checar fabricante, pareamento, localização real e cobertura; separar assinatura.
- **IOT-04 Rastreamento mensal** — Entrega: Serviço recorrente de localização do dispositivo compatível, com histórico conforme plano. — Aceite: Testar dados reais, indisponibilidade, permissões e cancelamento.
- **IOT-05 Coleira inteligente** — Entrega: Coleira inteligente com funcionalidades especificadas pelo fabricante e integração suportada. — Aceite: Testar conexão, sensores anunciados, entrega e garantia.
- **IOT-06 Monitor atividade** — Entrega: Monitor de atividade com métricas reais do dispositivo compatível. — Aceite: Validar pareamento, sincronização e limites; não inferir diagnóstico.
- **IOT-07 Alimentador** — Entrega: Alimentador inteligente com acionamento/agendamento conforme hardware e condições do fabricante. — Aceite: Testar agendamento e estado real; instruções de segurança e garantia.
- **IOT-08 Bebedouro** — Entrega: Bebedouro inteligente com funções de monitoramento/controle comprovadas pelo fabricante. — Aceite: Testar recursos efetivamente suportados, entrega e instruções de manutenção.
- **IOT-09 Câmera** — Entrega: Câmera compatível com acesso remoto e recursos anunciados, com controle de privacidade. — Aceite: Testar transmissão e acesso autorizado, sem acesso de terceiros ao vídeo.
- **IOT-10 Monitoramento avançado mensal** — Entrega: Monitoramento recorrente avançado com alertas e histórico suportados pelos dispositivos. — Aceite: Executar eventos reais e notificações, validar limites e disponibilidade.
- **BIZ-01 Implantação parceiro** — Entrega: Assistência à configuração de conta, perfil, regras e operação inicial do parceiro. — Aceite: Checklist concluído com evidência de configuração e aceite do parceiro.
- **BIZ-02 Cadastro assistido catálogo** — Entrega: Cadastro assistido de itens conforme quantidade e escopo definidos antes do pagamento. — Aceite: Conferir itens cadastrados, categorias, imagens autorizadas e preços corretos.
- **BIZ-03 Digitalização catálogo** — Entrega: Digitalizar catálogo fornecido, estruturar dados e importar/exportar conforme escopo. — Aceite: Entregar tabela/arquivo e registros do catálogo; checar duplicidades e erros.
- **BIZ-04 Configuração loja** — Entrega: Configurar vitrine/loja dentro da solução acordada: catálogo, identidade, navegação e checkout permitido. — Aceite: Testar navegação, compra sandbox e controle da loja conforme escopo.
- **BIZ-05 Relatório comercial** — Entrega: Relatório comercial personalizado com indicadores reais, análise e plano de ação. — Aceite: Validar aritmética e fontes; PDF e tabela quando pertinente.
- **BIZ-06 Consultoria por hora** — Entrega: Sessão de consultoria com duração de uma hora e pauta acordada; resumo das orientações. — Aceite: Confirmar agenda e realização, registrar material entregue e aceite.
- **BIZ-07 Unidade adicional mensal** — Entrega: Habilitar gestão de uma unidade adicional na organização, com isolamento e indicadores. — Aceite: Criar unidade, testar permissões, dados e cobrança recorrente.
- **BIZ-08 Colaborador adicional mensal** — Entrega: Habilitar um colaborador adicional com função e permissões configuráveis. — Aceite: Convidar, testar conta, retirar acesso e registrar cobrança.
- **BIZ-09 Treinamento empresarial** — Entrega: Treinamento empresarial conforme programa e duração definidos; material e registro de participação. — Aceite: Confirmar conteúdo, realização e arquivos; participação comprovada.
- **BIZ-10 Integração básica** — Entrega: Implementar uma integração básica de escopo acordado, com credenciais e fluxo funcional. — Aceite: Testar conexão, sincronização e erros; entregar documentação e aceite.
- **BIZ-11 White-label mensal** — Entrega: Licença recorrente de solução white-label conforme contrato, marca, limites e suporte definidos. — Aceite: Verificar identidade, isolamento, permissões e disponibilidade; sem ativação antes da implantação.
- **BIZ-12 Implantação white-label** — Entrega: Implantação white-label com configuração de marca, ambiente, dados e integrações acertadas. — Aceite: Aceite de ambiente operacional e testes acordados; sem prometer customização ilimitada.
- **BIZ-13 Diagnóstico operacional** — Entrega: Diagnosticar processos e gargalos da operação, com relatório, mapa de fluxo e prioridades. — Aceite: Validar dados fornecidos e recomendações; explicitar escopo e limitações.
- **BIZ-14 Auditoria comercial** — Entrega: Auditoria comercial personalizada de catálogo, fluxo de vendas e indicadores com evidências. — Aceite: Entregar matriz de achados, riscos e ações; não certificar conformidade sem base.
- **APX-01 Developer** — Entrega: Acesso a documentação, credencial e endpoints básicos autorizados com cotas publicadas. — Aceite: Criar chave, executar chamada real, revogar e testar rate limit.
- **APX-02 Business** — Entrega: Endpoints e volume ampliados, relatórios de consumo e suporte conforme contrato. — Aceite: Testar cotas, autorização por organização e logs de uso.
- **APX-03 Enterprise** — Entrega: Acesso avançado, integrações e controles de governança do plano, com limites definidos. — Aceite: Validar endpoints, isolamento, latência observada e gestão de chaves.
- **APX-04 Corporate** — Entrega: Escopo corporativo contratado com controles, disponibilidade e suporte expressamente definidos. — Aceite: Testes de integração e capacidade acordados; SLA não presumido.
- **APX-05 Conector adicional** — Entrega: Adicionar um conector configurado e operacional para sistema compatível, com limite mensal. — Aceite: Testar autenticação, ação autorizada, sincronização e desligamento.
- **APX-06 Agente adicional** — Entrega: Adicionar um agente de automação com ferramentas/especificação e orçamento definidos. — Aceite: Executar fluxo real controlado, registrar resultado/custo e revogar permissões.
- **ACD-01 E-book** — Entrega: Livro digital completo sobre tema anunciado, disponibilizado para leitura/download. — Aceite: Conferir conteúdo integral, licença, PDF funcional e acesso após pagamento.
- **ACD-02 Curso introdutório** — Entrega: Curso introdutório com aulas, programa e materiais definidos antes da venda. — Aceite: Verificar aulas reais, reprodução, progresso e acesso.
- **ACD-03 Curso especializado** — Entrega: Curso especializado com módulos aprofundados e exercícios/materiais conforme descrição. — Aceite: Testar aulas, exercícios e progresso; conclusão registrada quando prevista.
- **ACD-04 Workshop** — Entrega: Workshop online em sessão ou gravação conforme oferta, com materiais e duração definidos. — Aceite: Confirmar data/conteúdo, acesso e entrega; tratar cancelamento da sessão.
- **ACD-05 Assinatura educacional mensal** — Entrega: Acesso mensal à biblioteca educacional elegível e atualizações conforme plano. — Aceite: Testar acesso ao conteúdo, renovação e expiração; listar biblioteca real.
- **ACD-06 Treinamento parceiro** — Entrega: Treinamento de parceiro sobre uso da plataforma e operação comercial, em formato informado. — Aceite: Confirmar sessão/módulos completos e disponibilizar material de apoio.
- **ACD-07 Capacitação comercial** — Entrega: Programa estruturado de capacitação comercial com etapas, materiais e avaliação previstos. — Aceite: Verificar módulos, exercícios, conclusão e comprovante quando oferecido.
- **ONG-01 Cadastro institucional** — Entrega: Cadastro institucional gratuito, aprovação documental e perfil da organização. — Aceite: Cadastrar, aprovar/rejeitar e testar visibilidade; sem cobrança.
- **ONG-02 Divulgação adoção** — Entrega: Publicar animais elegíveis para adoção, com perfil, fotos, status e canal autorizado. — Aceite: Criar anúncio, atualizar status e moderar/retirar publicação.
- **ONG-03 Solicitação adoção** — Entrega: Solicitar adoção, registrar interesse e acompanhar etapas com a ONG. — Aceite: Testar pedido, comunicação, decisão da ONG e privacidade.
- **ONG-04 Campanhas de doação** — Entrega: Criar campanha e encaminhar doações por fluxo autorizado, com transparência e registro. — Aceite: Testar criação, divulgação e destino dos recursos; doações segregadas da receita.
- **ONG-05 Patrocínio empresarial por campanha** — Entrega: Patrocínio de campanha específica com visibilidade e contrapartidas definidas. — Aceite: Comprovar veiculação e contrapartidas; não misturar patrocínio e doação.
- **ONG-06 Patrocínio institucional mensal** — Entrega: Patrocínio institucional mensal com ações e espaços conforme acordo aprovado. — Aceite: Registrar período, contrapartidas, métricas reais e encerramento.
- **ONG-07 Gestão institucional avançada mensal** — Entrega: Ferramentas mensais de gestão de animais, solicitações, campanhas e relatórios autorizados. — Aceite: Testar gestão, exportação, acesso por equipe e cancelamento.

### 4.3 Catálogo anterior BR-2026.08-v1 (218 SKUs, preservados)

| SKU | Nome | Preço | Executor | Estado inicial | Herdado ativo | Substituído por |
|---|---|---|---|---|---|---|
| MKT-001 | Ração seca | R$ 180,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-01 |
| MKT-002 | Alimento úmido | R$ 55,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-01 |
| MKT-003 | Alimentação natural | R$ 160,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-01 |
| MKT-004 | Snacks e petiscos | R$ 45,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-01 |
| MKT-005 | Suplementos | R$ 95,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-01 |
| MKT-006 | Medicamentos | R$ 120,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-007 | Produtos veterinários | R$ 90,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-008 | Antiparasitários | R$ 85,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-009 | Higiene | R$ 55,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-010 | Grooming e cosméticos | R$ 65,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-011 | Acessórios | R$ 75,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-012 | Camas e mobiliário | R$ 180,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-013 | Comedouros | R$ 95,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-014 | Fontes | R$ 220,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-015 | Brinquedos | R$ 55,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-016 | Mobilidade | R$ 140,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-017 | Viagem | R$ 220,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-018 | Rastreadores | R$ 450,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-019 | IoT e automação | R$ 700,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-020 | Aves | R$ 80,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-021 | Peixes | R$ 90,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-022 | Répteis | R$ 120,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-023 | Pequenos mamíferos | R$ 100,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-024 | Fabricante direto | R$ 150,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-025 | Distribuidor | R$ 130,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-026 | Afiliado | R$ 110,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| MKT-027 | Dropshipping autorizado | R$ 140,00 | PHYSICAL_FULFILLMENT | ACTIVE | sim | MKP-02 |
| SRV-001 | Banho | R$ 74,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-03 |
| SRV-002 | Tosa / grooming | R$ 99,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-03 |
| SRV-003 | Grooming móvel | R$ 159,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-03 |
| SRV-004 | Creche / daycare | R$ 89,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-04 |
| SRV-005 | Hotel por diária | R$ 129,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-04 |
| SRV-006 | Pet sitting | R$ 69,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-05 |
| SRV-007 | Hospedagem domiciliar | R$ 119,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-04 |
| SRV-008 | Passeio | R$ 54,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-05 |
| SRV-009 | Adestramento por sessão | R$ 169,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-06 |
| SRV-010 | Consulta comportamental | R$ 249,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-06 |
| SRV-011 | Táxi pet local | R$ 84,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-07 |
| SRV-012 | Ambulância pet | R$ 264,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-07 |
| SRV-013 | Traslado nacional | R$ 949,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-07 |
| SRV-014 | Documentação internacional | R$ 1349,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | INT-05 |
| SRV-015 | Microchipagem | R$ 139,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | **não está na tabela** |
| SRV-016 | Relocation internacional | R$ 1849,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-07 |
| SRV-017 | Lar temporário / diária | R$ 69,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-04 |
| SRV-018 | Adoção assistida | R$ 189,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | ONG-02 |
| SRV-019 | Cremação individual | R$ 679,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | **não está na tabela** |
| SRV-020 | Memorial digital premium | R$ 79,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | SOC-04 |
| SRV-021 | Cuidados paliativos domiciliares | R$ 399,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-08 |
| SRV-022 | Home care veterinário | R$ 269,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MKP-08 |
| SRV-023 | Assistência emergencial de logística | R$ 149,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | **não está na tabela** |
| SRV-024 | Busca de animal perdido — operação local | R$ 99,90 | HUMAN_PROVIDER | CATALOG_ONLY | — | MPT-07 |
| SAU-001 | Consulta clínica geral | R$ 149,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-002 | Consulta por especialidade | R$ 259,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-003 | Consulta domiciliar | R$ 289,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-004 | Urgência | R$ 229,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | EMG-01 |
| SAU-005 | Pronto atendimento emergencial | R$ 314,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | EMG-01 |
| SAU-006 | Triagem remota informativa | R$ 39,90 | HYBRID_EXECUTION (health-cases) | READY_FOR_TEST | — | DRE-02 |
| SAU-007 | Teleorientação veterinária | R$ 69,90 | HYBRID_EXECUTION (health-cases) | CONTRACT_REQUIRED | — | EMG-02 |
| SAU-008 | Teleconsulta habilitada | R$ 129,90 | HYBRID_EXECUTION (health-cases) | CONTRACT_REQUIRED | — | EMG-02 |
| SAU-009 | Segunda opinião | R$ 199,90 | HUMAN_PROVIDER (health-cases) | CONTRACT_REQUIRED | — | **não está na tabela** |
| SAU-010 | Localização/recuperação de laudo | R$ 29,90 | HYBRID_EXECUTION (health-cases) | READY_FOR_TEST | — | DRE-14 |
| SAU-011 | Organização de prontuário | R$ 49,90 | HYBRID_EXECUTION (health-cases) | READY_FOR_TEST | — | EMG-04 |
| SAU-012 | Resumo clínico assistido | R$ 39,90 | HYBRID_EXECUTION (health-cases) | READY_FOR_TEST | — | DRE-18 |
| SAU-013 | Preparação de consulta | R$ 29,90 | HYBRID_EXECUTION (health-cases) | READY_FOR_TEST | — | DRE-21 |
| SAU-014 | Pesquisa de medicamentos | R$ 19,90 | INTERNAL_AI | IN_DEVELOPMENT | — | INT-08 |
| SAU-015 | Entrega local de medicamentos | R$ 24,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | **não está na tabela** |
| SAU-016 | Vacinação — aplicação e produto de referência | R$ 129,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-10 |
| SAU-017 | Hemograma | R$ 99,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-10 |
| SAU-018 | Bioquímica básica | R$ 149,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-10 |
| SAU-019 | Sorologia | R$ 179,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-10 |
| SAU-020 | Citologia | R$ 179,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-10 |
| SAU-021 | Anatomopatológico | R$ 279,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-10 |
| SAU-022 | Radiografia | R$ 199,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-10 |
| SAU-023 | Ultrassonografia | R$ 249,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-10 |
| SAU-024 | Eletrocardiograma | R$ 179,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-10 |
| SAU-025 | Ecocardiograma | R$ 329,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-10 |
| SAU-026 | Endoscopia diagnóstica | R$ 699,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-10 |
| SAU-027 | Tomografia | R$ 849,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-10 |
| SAU-028 | Ressonância | R$ 1399,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-10 |
| SAU-029 | IA radiológica assistiva | R$ 39,90 | HYBRID_EXECUTION (health-cases) | READY_FOR_TEST | — | DRE-15 |
| SAU-030 | Revisão por radiologista | R$ 149,90 | HUMAN_PROVIDER (health-cases) | CONTRACT_REQUIRED | — | **não está na tabela** |
| SAU-031 | Cirurgia de baixa complexidade | R$ 1499,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-032 | Cirurgia média | R$ 3499,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-033 | Cirurgia alta complexidade — referência | R$ 7499,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-034 | Anestesia ambulatorial | R$ 299,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-035 | Anestesia inalatória | R$ 499,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-036 | Internação por 24h | R$ 389,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-037 | Semi-intensiva por 24h | R$ 549,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-038 | Terapia intensiva por 24h | R$ 749,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-039 | Oncologia — consulta | R$ 299,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-040 | Cardiologia | R$ 259,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-041 | Neurologia | R$ 259,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-042 | Ortopedia | R$ 259,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-043 | Dermatologia | R$ 239,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-044 | Oftalmologia | R$ 239,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-045 | Odontologia | R$ 239,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-046 | Nefrologia | R$ 259,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-047 | Endocrinologia | R$ 259,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-048 | Fisioterapia | R$ 159,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-049 | Reabilitação — 5 sessões | R$ 699,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-050 | Acupuntura | R$ 159,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-051 | Nutrição | R$ 229,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-052 | Comportamento clínico | R$ 249,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-09 |
| SAU-053 | Pós-operatório | R$ 99,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-054 | Coordenação de tratamento | R$ 79,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-055 | Programa de doença crônica / mês | R$ 159,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-056 | Cuidados paliativos | R$ 389,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-11 |
| SAU-057 | Home care clínico | R$ 269,90 | HUMAN_PROVIDER | CONTRACT_REQUIRED | — | MKP-08 |
| ONE-000 | One Free | R$ 0,00/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | SUB-01 |
| ONE-001 | One Plus | R$ 19,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | SUB-02 |
| ONE-002 | One Care | R$ 39,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | SUB-03 |
| ONE-003 | One Family | R$ 69,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | SUB-04 |
| ONE-004 | One Global | R$ 99,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | SUB-05 |
| ONE-010 | Add-on IA | R$ 14,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | SUB-12 |
| ONE-011 | Add-on emergência digital | R$ 9,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | **não está na tabela** |
| ONE-012 | Add-on viagem | R$ 19,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | **não está na tabela** |
| ONE-013 | Add-on IoT Connect | R$ 19,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | **não está na tabela** |
| ONE-014 | Armazenamento adicional | R$ 5,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | MPT-08 |
| PRO-001 | Pro Starter | R$ 89,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | SUB-07 |
| PRO-002 | Pro Growth | R$ 229,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | SUB-08 |
| PRO-003 | Pro Clinic | R$ 399,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | SUB-09 |
| PRO-004 | Pro Enterprise | R$ 1499,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | SUB-10 |
| PRO-010 | Usuário adicional | R$ 19,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | BIZ-08 |
| PRO-011 | Unidade adicional | R$ 119,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | BIZ-07 |
| PRO-012 | Suporte prioritário | R$ 179,90/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | BIZ-06 |
| PRO-013 | Migração de dados | R$ 899,00/once | HUMAN_PROVIDER | IN_DEVELOPMENT | — | BIZ-03 |
| PRO-014 | Treinamento remoto | R$ 349,00/session | HUMAN_PROVIDER | IN_DEVELOPMENT | — | BIZ-09 |
| PRO-015 | White-label base | R$ 5999,00/month | SUBSCRIPTION_ENTITLEMENT | IN_DEVELOPMENT | — | BIZ-11 |
| AI-T01 | EccoPet Concierge | R$ 19,90 | INTERNAL_AI (concierge) | IN_DEVELOPMENT | — | DRE-01 |
| AI-T02 | Care Navigator | R$ 29,90 | INTERNAL_AI (care_navigator) | IN_DEVELOPMENT | — | **não está na tabela** |
| AI-T03 | Shopping Agent | R$ 9,90 | INTERNAL_AI (shopping_agent) | IN_DEVELOPMENT | — | INT-01 |
| AI-T04 | Routine Coach | R$ 14,90 | INTERNAL_AI (routine_coach) | IN_DEVELOPMENT | — | **não está na tabela** |
| AI-T05 | Lost Pet Agent | R$ 39,90 | INTERNAL_AI (lost_pet) | IN_DEVELOPMENT | — | MPT-07 |
| AI-T06 | Travel Agent Pet | R$ 59,90 | INTERNAL_AI (travel_agent) | IN_DEVELOPMENT | — | INT-05 |
| AI-T07 | Adoption Assistant | R$ 0,00 | INTERNAL_AI (adoption_assistant) | IN_DEVELOPMENT | — | ONG-02 |
| AI-T08 | Content Studio Tutor | R$ 9,90 | INTERNAL_AI (content_studio) | IN_DEVELOPMENT | — | STU-01 |
| AI-T09 | Assistente de emergência | R$ 14,90 | INTERNAL_AI (pfo.emergency_assistant) | READY_FOR_TEST | — | EMG-06 |
| AI-T10 | Organizador de laudos | R$ 19,90 | INTERNAL_AI (pfo.report_organizer) | READY_FOR_TEST | — | DRE-14 |
| AI-T11 | Assistente de medicamentos | R$ 9,90 | INTERNAL_AI (pfo.medication_assistant) | READY_FOR_TEST | — | **não está na tabela** |
| AI-T12 | Assistente de tratamento | R$ 19,90 | INTERNAL_AI (pfo.treatment_assistant) | READY_FOR_TEST | — | **não está na tabela** |
| AI-T13 | Assistente de exames | R$ 14,90 | INTERNAL_AI (pfo.exam_assistant) | READY_FOR_TEST | — | DRE-13 |
| AI-T14 | Assistente multilíngue | R$ 19,90 | INTERNAL_AI (pfo.multilingual_assistant) | READY_FOR_TEST | — | **não está na tabela** |
| AI-P01 | Sales Agent | R$ 119,90 | INTERNAL_AI (sales_agent) | IN_DEVELOPMENT | — | **não está na tabela** |
| AI-P02 | CRM Agent | R$ 89,90 | INTERNAL_AI (crm_agent) | IN_DEVELOPMENT | — | **não está na tabela** |
| AI-P03 | Catalog Agent | R$ 69,90 | INTERNAL_AI (catalog_agent) | IN_DEVELOPMENT | — | **não está na tabela** |
| AI-P04 | Pricing Agent | R$ 99,90 | INTERNAL_AI (pricing_agent) | IN_DEVELOPMENT | — | **não está na tabela** |
| AI-P05 | Inventory Agent | R$ 89,90 | INTERNAL_AI (inventory_agent) | IN_DEVELOPMENT | — | **não está na tabela** |
| AI-P06 | Capacity Agent | R$ 69,90 | INTERNAL_AI (service_capacity_agent) | IN_DEVELOPMENT | — | **não está na tabela** |
| AI-P07 | Finance Agent | R$ 139,90 | INTERNAL_AI (finance_agent) | IN_DEVELOPMENT | — | **não está na tabela** |
| AI-P08 | Ads Copilot | R$ 79,90 | INTERNAL_AI (ads_copilot) | IN_DEVELOPMENT | — | **não está na tabela** |
| AI-P09 | Support Agent | R$ 119,90 | INTERNAL_AI (support_agent_b2b) | IN_DEVELOPMENT | — | **não está na tabela** |
| AI-P10 | Compliance Agent | R$ 149,90 | INTERNAL_AI (compliance_agent) | IN_DEVELOPMENT | — | **não está na tabela** |
| AI-P11 | Cobrança e conciliação | R$ 99,90 | INTERNAL_AI (pfo.billing_agent) | READY_FOR_TEST | — | **não está na tabela** |
| AI-P12 | Forecast e relatórios | R$ 129,90 | INTERNAL_AI (pfo.forecast_agent) | READY_FOR_TEST | — | **não está na tabela** |
| AI-P13 | Recuperação de clientes | R$ 89,90 | INTERNAL_AI (pfo.winback_agent) | READY_FOR_TEST | — | **não está na tabela** |
| AI-P14 | Reputação | R$ 69,90 | INTERNAL_AI (pfo.reputation_agent) | READY_FOR_TEST | — | **não está na tabela** |
| AI-C01 | Transcrição clínica | R$ 24,90 | INTERNAL_AI (pfo.clinical_transcription) | INTEGRATION_REQUIRED | — | **não está na tabela** |
| AI-C02 | Resumo clínico | R$ 19,90 | INTERNAL_AI (pfo.clinical_summary) | READY_FOR_TEST | — | DRE-18 |
| AI-C03 | Estruturação de prontuário | R$ 149,90 | INTERNAL_AI (pfo.record_structuring) | READY_FOR_TEST | — | **não está na tabela** |
| AI-C04 | IA radiológica | R$ 39,90 | INTERNAL_AI (pfo.radiology_assistive) | READY_FOR_TEST | — | DRE-15 |
| AI-C05 | Revisão humana radiológica | R$ 149,90 | HUMAN_PROVIDER (pfo.radiology_human_review) | CONTRACT_REQUIRED | — | **não está na tabela** |
| AI_ECCOVET | EccoVet AI | R$ 29,90 | INTERNAL_AI (eccovet.assessment) | ACTIVE | sim | DRE-01 |
| AI_ECCOVET_TRIAGE | EccoVet Triagem | R$ 39,90 | INTERNAL_AI (eccovet.triage) | ACTIVE | sim | DRE-02 |
| AI_ECCOVET_REPORT | EccoVet Relatório | R$ 19,90 | INTERNAL_AI (eccovet.report) | ACTIVE | sim | DRE-14 |
| AI_ECCOVET_EXAMS | EccoVet Exames | R$ 14,90 | INTERNAL_AI (eccovet.exams) | ACTIVE | sim | DRE-13 |
| AI_ECCOVET_VISION | EccoVet Vision | R$ 14,90 | INTERNAL_AI (eccovet.vision) | ACTIVE | sim | DRE-07 |
| AI_ECCONUTRI | EccoNutri AI | R$ 14,90 | INTERNAL_AI (ecconutri.assessment) | ACTIVE | sim | DRE-05 |
| AI_ECCOPESO | EccoPeso AI | R$ 9,90 | INTERNAL_AI (eccopeso.assessment) | ACTIVE | sim | DRE-12 |
| AI_ECCODENTAL | EccoDental AI | R$ 14,90 | INTERNAL_AI (eccodental.vision) | ACTIVE | sim | DRE-07 |
| AI_ECCOBEHAVIOR | EccoBehavior AI | R$ 14,90 | INTERNAL_AI (eccobehavior.assessment) | ACTIVE | sim | DRE-03 |
| AI_ECCOVACCINE | EccoVacina AI | R$ 14,90 | INTERNAL_AI (eccovacina.plan) | ACTIVE | sim | DRE-04 |
| AI_ECCOMED | EccoMed AI | R$ 9,90 | INTERNAL_AI (eccomed.review) | ACTIVE | sim | **não está na tabela** |
| AI_ECCOCHECKUP | EccoCheckup AI | R$ 29,90 | INTERNAL_AI (eccocheckup.assessment) | ACTIVE | sim | DRE-09 |
| AI_PET_HEALTH_PROFILE | Pet Health Profile | R$ 49,90 | INTERNAL_AI (pethealth.profile) | ACTIVE | sim | DRE-20 |
| AI_ECCOPET_PLAN | Plano EccoPet AI | R$ 29,90 | SUBSCRIPTION_ENTITLEMENT (eccopet.plan) | ACTIVE | sim | SUB-12 |
| ADS-001 | Sponsored Listing 7 dias | R$ 49,90 | INTERNAL_NATIVE | IN_DEVELOPMENT | — | ADS-01 |
| ADS-002 | Search Boost 30 dias | R$ 99,90 | INTERNAL_NATIVE | IN_DEVELOPMENT | — | ADS-05 |
| ADS-003 | Brand Store — setup | R$ 799,00/once | INTERNAL_NATIVE | IN_DEVELOPMENT | — | **não está na tabela** |
| ADS-004 | Brand Store — mensal | R$ 899,00/month | INTERNAL_NATIVE | IN_DEVELOPMENT | — | **não está na tabela** |
| ADS-005 | Local Growth — setup | R$ 349,00 | HYBRID_EXECUTION | INTEGRATION_REQUIRED | — | ADS-15 |
| ADS-006 | Local Growth — gestão | R$ 599,00/month | HYBRID_EXECUTION | INTEGRATION_REQUIRED | — | ADS-16 |
| ADS-007 | Meta Ads — setup | R$ 399,00/once | HYBRID_EXECUTION | INTEGRATION_REQUIRED | — | ADS-15 |
| ADS-008 | Meta Ads — gestão | R$ 899,00/month | HYBRID_EXECUTION | INTEGRATION_REQUIRED | — | ADS-16 |
| ADS-009 | Google Ads — setup | R$ 499,00/once | HYBRID_EXECUTION | INTEGRATION_REQUIRED | — | ADS-15 |
| ADS-010 | Google Ads — gestão | R$ 999,00/month | HYBRID_EXECUTION | INTEGRATION_REQUIRED | — | ADS-16 |
| ADS-011 | TikTok Ads — setup | R$ 499,00/once | HYBRID_EXECUTION | INTEGRATION_REQUIRED | — | ADS-15 |
| ADS-012 | TikTok Ads — gestão | R$ 999,00/month | HYBRID_EXECUTION | INTEGRATION_REQUIRED | — | ADS-16 |
| ADS-013 | Multicanal — setup | R$ 899,00/once | HYBRID_EXECUTION | INTEGRATION_REQUIRED | — | ADS-17 |
| ADS-014 | Multicanal — gestão | R$ 1999,00/month | HYBRID_EXECUTION | INTEGRATION_REQUIRED | — | ADS-17 |
| ADS-015 | Creative AI Studio | R$ 249,00/month | INTERNAL_AI | IN_DEVELOPMENT | — | STU-09 |
| ADS-016 | Vídeo curto assistido por IA | R$ 179,00 | INTERNAL_AI | INTEGRATION_REQUIRED | — | **não está na tabela** |
| ADS-017 | Copy de campanha | R$ 69,90 | INTERNAL_AI | IN_DEVELOPMENT | — | **não está na tabela** |
| ADS-018 | Landing page | R$ 599,00 | HYBRID_EXECUTION | IN_DEVELOPMENT | — | **não está na tabela** |
| ADS-019 | Pacote ONG | R$ 149,00/month | INTERNAL_NATIVE | CATALOG_ONLY | — | ONG-06 |
| PRT-001 | Clube preventivo | R$ 29,90 | EXTERNAL_API | CONTRACT_REQUIRED | — | CAR-01 |
| PRT-002 | Plano ambulatorial parceiro | R$ 59,90 | EXTERNAL_API | CONTRACT_REQUIRED | — | CAR-02 |
| PRT-003 | Plano completo parceiro | R$ 119,90 | EXTERNAL_API | CONTRACT_REQUIRED | — | CAR-03 |
| PRT-004 | Seguro saúde pet | R$ 69,90 | EXTERNAL_API | CONTRACT_REQUIRED | — | PRT-01 |
| PRT-005 | Seguro de vida do tutor + cuidado pet | R$ 29,90 | EXTERNAL_API | CONTRACT_REQUIRED | — | PRT-03 |
| PRT-006 | Assistência emergencial | R$ 24,90 | EXTERNAL_API | CONTRACT_REQUIRED | — | PRT-02 |
| PRT-007 | Proteção de viagem | R$ 39,90 | EXTERNAL_API | CONTRACT_REQUIRED | — | PRT-04 |
| PRT-008 | Proteção do parceiro | R$ 89,90 | EXTERNAL_API | CONTRACT_REQUIRED | — | **não está na tabela** |
| PRT-009 | Seguro cyber parceiro | R$ 69,90 | EXTERNAL_API | CONTRACT_REQUIRED | — | **não está na tabela** |
| PRT-010 | Interrupção de negócio | R$ 79,90 | EXTERNAL_API | CONTRACT_REQUIRED | — | **não está na tabela** |
| IOT-001 | Coleira GPS | R$ 449,90 | PHYSICAL_FULFILLMENT | INTEGRATION_REQUIRED | — | IOT-03 |
| IOT-002 | Assinatura GPS | R$ 29,90/month | EXTERNAL_API | INTEGRATION_REQUIRED | — | IOT-04 |
| IOT-003 | Monitor de saúde | R$ 699,90 | PHYSICAL_FULFILLMENT | INTEGRATION_REQUIRED | — | IOT-06 |
| IOT-004 | Assinatura dados de saúde | R$ 44,90/month | EXTERNAL_API | INTEGRATION_REQUIRED | — | IOT-10 |
| IOT-005 | Câmera pet | R$ 349,90 | PHYSICAL_FULFILLMENT | INTEGRATION_REQUIRED | — | IOT-09 |
| IOT-006 | Armazenamento câmera | R$ 19,90 | EXTERNAL_API | INTEGRATION_REQUIRED | — | IOT-10 |
| IOT-007 | Comedouro inteligente | R$ 499,90 | PHYSICAL_FULFILLMENT | INTEGRATION_REQUIRED | — | IOT-07 |
| IOT-008 | Bebedouro inteligente | R$ 299,90 | PHYSICAL_FULFILLMENT | INTEGRATION_REQUIRED | — | IOT-08 |
| IOT-009 | Balança inteligente | R$ 249,90 | PHYSICAL_FULFILLMENT | INTEGRATION_REQUIRED | — | **não está na tabela** |
| IOT-010 | IoT parceiro | R$ 199,90/month | EXTERNAL_API | INTEGRATION_REQUIRED | — | **não está na tabela** |
| API-001 | API Starter | R$ 799,00/month | INTERNAL_NATIVE | IN_DEVELOPMENT | — | APX-01 |
| API-002 | API Growth | R$ 2499,00/month | INTERNAL_NATIVE | IN_DEVELOPMENT | — | APX-02 |
| API-003 | API Enterprise | R$ 4999,00/month | INTERNAL_NATIVE | IN_DEVELOPMENT | — | APX-03 |
| API-004 | Implantação API Enterprise | R$ 7500,00/once | HUMAN_PROVIDER | IN_DEVELOPMENT | — | APX-04 |

## 5. Jornada de compra até a entrega (para todo SKU)

1. Cliente vê a oferta (preço do catálogo versionado, nunca do frontend). 2. Gate: só `ACTIVE` mostra botão de compra. 3. Checkout Mercado Pago com idempotência. 4. Webhook autenticado confirma pagamento. 5. Concessão (`grantCatalogPurchase` / entitlements de IA / pedido do vendedor). 6. Execução pelo executor do SKU. 7. Entrega registrada (arquivo, agendamento, acesso). 8. E-mail de confirmação (já existe para pagamento/estorno). 9. Falha → estorno/crédito conforme `refund.ts`. 10. Repasse manual ao parceiro pelo Admin (quando houver parceiro).
Passos 1–5 e 8 existem e foram testados nas suítes foundation. Passos 6–7 existem só para AI_*, marketplace e casos clínicos (rascunho). Passo 10 manual: modelo `PartnerPayout` existe com `approvedBy/paidBy`; fluxo de tela é etapa futura.

## 6. Test Lab — o que é testado

- Verificação interna (sem chamadas externas): item no catálogo/tabela, preço, executor, entregáveis, política de reembolso, credenciais das integrações (presença, sem expor valor), requisitos (vendedores MP conectados, parceiros aprovados, veterinários com CRMV, ou atestado documental do Admin) e existência do executor no código.
- Execução real (botão separado, consome OpenAI): hoje disponível para módulos `pfo.*` (AI-T09…T14, AI-P11…P14, AI-C02…C04). Executa o executor de verdade com payload de teste identificado e valida o schema da resposta.
- Resultado: `PASSED` só com tudo verde **e** execução real aprovada; senão `PARTIAL`, `BLOCKED` ou `FAILED`. Evidência de cada verificação fica gravada em `MonetizationTestRun.checks`.
- Integrações sem implementação (telemedicina por vídeo, seguradoras, IoT, Meta/Google/TikTok Ads, transcrição, vídeo, logística) retornam `BLOCKED`, nunca aprovado.

## 7. Pendências e bloqueios

| # | Pendência | Dono |
|---|---|---|
| 0 | ~~Fechar acesso anon/authenticated (migração `20261218210000_lockdown_data_api`)~~ — aplicada em produção 18/12/2026 com OK do dono. | Feito |
| 1 | ~~Aplicar a migração `20261218200000_monetization_registry` em produção~~ — feito em 18/12/2026 com OK do dono (Supabase `ecopet`, tabelas com RLS ligado). | Feito |
| 2 | Criar e ativar o draft "política 12%" em `/admin/pricing` | Admin |
| 3 | ~~Decidir preço das 13 ferramentas AI_* e do Plano~~ — dono decidiu: tabela vale para tudo. Falta o Admin aplicar SKU a SKU em `/admin/monetizacao` (ver 3.1). | Admin |
| 4 | Decidir os 42 SKUs antigos fora da tabela | Dono |
| 5b | Ativar `POLICY_2026_12` em `/admin/pricing` e, se for o caso, `PARTNER_MANUAL_SETTLEMENT_ENABLED`/`PAYOUTS_ENABLED` (ver seção 13) | Dono |
| 5 | Repasse manual: confirmar com contador/jurídico o enquadramento de recebimento por conta de terceiros (Banco Central) antes de operar | Dono |
| 6 | Contratos: veterinários com CRMV, radiologista, seguradora/operadora (Care/Protect, SUSEP), fornecedor IoT, contas de anúncio | Dono |
| 7 | Mapear benefícios de cada assinatura One/Pro/AI a permissões reais | Etapa 2 |
| 8 | Carteira de créditos (reserva/consumo/estorno) para EccoPet Credits | Etapa 3 |
| 9 | Executores Dr. Ecco novos (RER/MER, rotina, bem-estar, comparação de exames, relatórios XLSX/gráficos/fluxogramas, dossiês) | Etapa 3 |
| 10 | Intelligence (busca e mapas com fontes reais), Studio (imagens), Academy (conteúdo real) | Etapas 4–5 |
| 11 | Fila assíncrona com os 13 estados (CREATED…REFUNDED), central de documentos do cliente, painel executivo, papéis granulares de Admin | Etapas 2–4 |

## 8. Etapas

| Etapa | Escopo | Estado |
|---|---|---|
| 1 | Plano mestre, tabela comercial cadastrada, catálogo único com 15 estados, gate de venda, Test Lab, atestados, matriz CSV/XLSX/PDF, comissão 12%/8% como versão ativável | Concluída no código (PR #4); migração aplicada em produção em 18/12/2026 |
| 2 | Assinaturas One/Pro/AI com benefícios reais, fila assíncrona, central de documentos, repasse manual (tela) | A fazer |
| 3 | Credits (carteira), Dr. Ecco completo (31 ofertas), Emergency | A fazer |
| 4 | Intelligence, Studio, Meu Pet, Rede social premium, Ads (inventário real) | A fazer |
| 5 | Business, API, Academy, ONGs/patrocínios, IoT e Protect/Care (dependem de contratos) | A fazer |

## 9. Como regenerar as tabelas da seção 4

Rodar em `apps/web` um script tsx que importe `allSkuProfiles()` de `lib/monetization/classify` e `COMMERCIAL_TABLE` de `lib/monetization/commercial-table` e imprima as tabelas (modelo usado na etapa 1). A matriz viva, com estado real do banco e último teste, é a exportação do Admin (`/admin/monetizacao` → CSV/XLSX/PDF).

## 10. Percentual real (fim da etapa 1, 18/12/2026)

- SKUs cadastrados no registro único: **413** (195 da tabela + 218 antigos), 100% com executor, integrações, requisitos, entregáveis, regra de reembolso e estado.
- Homologados pelo Test Lab: **0** (tabelas já existem em produção; nenhuma execução real rodou lá ainda).
- À venda: **43**, todos herdados (27 MKT + 14 AI_* + 2 ofertas MKP de produtos), com aprovação formal pendente.
- Bloqueados para venda: **370** (antes: 108 SKUs eram vendáveis sem homologação).
- Ofertas da tabela com executor já existente no código (prontas para teste ou ativas): **21 de 195** (2 de marketplace, 12 Dr. Ecco cobertas por ferramentas AI_*, orientações de emergência gratuitas, 3 planos gratuitos, 4 recursos gratuitos de ONGs).
- Programa completo (40 seções): estimativa **~15%** — fundação de governança pronta; a maior parte das entregas por família ainda precisa ser construída e homologada.

## 11. Segurança do banco (auditoria Supabase, 18/12/2026)

Auditoria somente leitura no projeto de produção `ecopet` (`rzzchclcvbhyuchshshn`):

| Item verificado | Resultado |
|---|---|
| RLS nas tabelas de `public` | 266 de 269 **sem RLS** (só as 3 `Monetization*` tinham) — advisor `rls_disabled_in_public` nível ERROR |
| Grants de `anon` e `authenticated` | **SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER em 269 tabelas**, mais privilégios padrão para tabelas futuras |
| Prova | `SET ROLE anon` (transação só leitura) leu `User` (644), `VerificationCode` (38), `LedgerAccount` (11), `AIMessage` (40) |
| Data API | PostgREST ativo (sessão `authenticator`); GraphQL não instalado |
| Funções/RPC, views, materialized views em `public` | 0 |
| Storage | 0 buckets; `auth.users` vazio (o app usa autenticação própria) |
| Chaves no repositório (público) | Nenhuma chave `service_role`/JWT do Supabase encontrada no código nem no histórico |
| Uso da Data API pelo app | Nenhum: o app só acessa o banco via Prisma como `postgres` (dono, BYPASSRLS); Storage usaria `service_role` (BYPASSRLS) |

Correção: migração `20261218210000_lockdown_data_api` (revoga tudo de `anon`/`authenticated` em tabelas, sequências e funções de `public`, revoga os privilégios padrão e liga RLS sem políticas em todas as tabelas). Não altera dados. `rollback.sql` restaura o estado anterior; `verify.sql` confere. Teste de regressão local (Postgres com papéis `anon`/`authenticated` e os mesmos grants): antes `anon` lia `User`; depois "permission denied"; 0 tabelas sem RLS; 0 grants; o dono continua lendo e escrevendo; testes de automações, pricing (24) e IA (59) passam com RLS ligado. Migração idempotente (reaplicada sem erro). **Aplicada em produção em 18/12/2026 às 17:22 (horário de Fortaleza), com autorização do dono.** Antes: 3766 grants (269 tabelas × 7 privilégios × 2 papéis, hash `9a8fa994…`), 266 tabelas sem RLS. Depois: 0 grants, 0 tabelas sem RLS, `SET ROLE anon` → "permission denied for table User", advisor ERROR `rls_disabled_in_public` zerado (restou só o INFO `rls_enabled_no_policy`, que é o bloqueio intencional), migração registrada em `_prisma_migrations`. O site seguiu normal: `/api/ai-commerce/catalog` respondeu 200 lendo o banco, sem erros de runtime na Vercel nos 15 minutos seguintes.

## 12. Compras pagas sem entrega (levantamento em produção, 18/12/2026)

Consulta somente leitura no banco de produção:
- Pagamentos reais (ambiente `production`): **1**, de R$ 14,90 (AI_ECCOVET_EXAMS, 06/10/2026). O acesso foi liberado (`AIEntitlement` AVAILABLE, ainda não usado) e a ferramenta está ativa e com executor real. Está operante.
- Assinaturas One/Pro (`CatalogSubscription`, `CatalogEntitlement`, `Subscription`, `MembershipSubscription`): **0**. Nenhum cliente pagou por benefício que não é entregue.
- Os outros 6 pagamentos aprovados são do ambiente de teste (agosto e outubro, ração). Um deles (pedido 6933608) tem pagamento de teste aprovado com o pedido ainda PENDING, mas é inconsistência de teste, sem dinheiro real.
- Conclusão: não há compra paga inoperante para remediar hoje. O gate da etapa 1 impede que novas compras de SKUs sem entrega aconteçam.

## 13. Pagamentos: 12% sem taxa fixa, 8% emergência e repasse manual

Estado em produção (18/12/2026, leitura): a versão de preço ativa ainda é `BR-2026.08-v1` (taxa fixa de produto R$ 1,49, taxa de agendamento R$ 4,90, urgência R$ 14,90). A regra nova está pronta como preset `POLICY_2026_12` em `/admin/pricing` → "Criar rascunho da política 12%" → revisar → ativar. Ativar muda a comissão cobrada dos parceiros, por isso fica para o Admin, com o OK do dono.

O que mudou no código nesta etapa:
- **Sem split automático por padrão.** `PARTNER_SETTLEMENT_MODE` ausente = `MANUAL_PAYOUT`: o split do Mercado Pago nunca é montado, mesmo com parceiro conectado e `MP_MARKETPLACE_SPLIT_ENABLED` ligado. Antes, o split entrava sozinho sempre que um parceiro conectasse a conta MP. Para voltar ao split, `PARTNER_SETTLEMENT_MODE=MP_SPLIT`.
- **Checkout de parceiro externo continua fechado** até `PARTNER_MANUAL_SETTLEMENT_ENABLED=true`, que é uma ativação comercial e exige autorização do dono (a EccoPet passa a receber o valor total e repassar). Hoje ele já estava fechado na prática: há 0 parceiros com Mercado Pago conectado em produção.
- **No modo manual**, o razão (`FinancialLedgerEntry`) já registra o valor do parceiro em `PARTNER_PAYABLE`, e o repasse segue o fluxo existente: solicitar, aprovar (com outra pessoa), marcar como pago.
- **Repasse manual desligado.** `PAYOUTS_ENABLED` não existe em produção, então tudo fica bloqueado (padrão seguro). Marcar como pago agora também exige `PAYOUTS_ENABLED`. Em produção também exige o comprovante da transferência (ID PIX/TED), e quem solicitou não pode marcar. Antes, "marcar pago" não verificava a chave e gravava referência "sandbox".
- **Testes:** finanças 88/88. `test:checkout` (8 falhas) e `test:mercado-pago` (3 falhas) já falhavam antes desta mudança, com as mesmas falhas, e não estão no CI. Ficam como pendência.
- **Repasse existente em produção:** 1, de R$ 87,50, de agosto/2026, ligado aos pedidos de teste.


## 14. EccoPet Agent e voz (etapa 2, 18/12/2026)

- **Agente pessoal** em `/agent` (todo usuário logado, com as permissões do próprio papel) e **corporativo** em `/admin/agent` (só ADMIN), por departamento: Financeiro, Comercial, Contábil, TI e Operações. Botão flutuante em toda a plataforma.
- **Reuso, sem duplicar**: ferramentas de negócio de `lib/ai/modules` (mesma matriz de papéis), gateway OpenAI `lib/ai/enterprise`, limites `enforceAiLimits`, auditoria `AIAuditLog`, custo em `AIUsage` (entra no orçamento global de IA). Saúde do pet vai para o Dr. Ecco pela ferramenta `open_dr_ecco` (o agente não diagnostica).
- **Ações sensíveis** (tudo que não é leitura, ferramentas MCP não marcadas como seguras, alerta à equipe) param a tarefa em "Aguardando autorização". Só o clique de quem pediu executa; a decisão é atômica e auditada.
- **Créditos** (`AgentCreditEntry`): reserva no início, cobra 1 por tarefa + 1 por ferramenta + 2 por documento (configurável), devolve a sobra; falha sem resultado não cobra. Grátis: 20/mês por usuário; Plano EccoPet AI: +100/mês. Admin concede créditos com motivo.
- **Venda**: pacotes CRD-01..09 e planos SUB-11..16 da tabela aparecem no `/agent`, mas passam pelo gate único — hoje todos estão IN_DEVELOPMENT, então nada é cobrado. Falta o checkout de créditos (Mercado Pago → `grantAgentCredits` kind GRANT_PURCHASE) para a homologação.
- **MCP**: Admin cadastra servidores https (Streamable HTTP); token só em env `AGENT_MCP_*`; bloqueio de URL interna; começa desligado; ferramentas pedem autorização por padrão.
- **Voz**: `/api/ai/voice/transcribe` (gpt-4o-mini-transcribe, reserva whisper-1) e `/api/ai/voice/speak` (gpt-4o-mini-tts, reserva tts-1 e voz do navegador). Microfone no chat EccoPet AI, no assistente flutuante, nos formulários do Dr. Ecco e no agente; "Ouvir" nas respostas. Liga/desliga no Admin.
- **Governança** em `/admin/agent`: liga/desliga por escopo, voz, créditos, passos máximos, teto mensal em US$ por escopo, ferramentas desligadas, departamentos; custos do mês, execuções auditáveis, autorizações pendentes.
- Migração `20261218230000_eccopet_agent` (6 tabelas, RLS ligado; rollback.sql e verify.sql na pasta) — **ainda não aplicada em produção**.

## 15. Lançamento (19/12/2026, pedido do dono)

- **Política ativa em produção:** versão de pricing `BR-2026.12-POLICY` (preset POLICY_2026_12) ATIVA desde 19/12/2026 ~01:33 UTC; a `BR-2026.08-v1` ficou ARCHIVED (rollback = reativar a anterior em /admin/pricing). 12% sem taxa fixa em produtos e serviços, sem taxa de agendamento/urgência, 8% em emergência. Pedidos já pagos mantêm o snapshot da compra.
- **Preços de IA (estimados para cima, editáveis em /admin/ai/products):** regra = maior valor entre o preço atual e a tabela comercial. Plano 39,90 (30 usos/30 dias, SUB-12); Relatório 29,90; Exames 39,90; Visão 19,90; Nutri 24,90; Peso 29,90; Dental 19,90; Comportamento 24,90; Vacinas 19,90; EccoMed 19,90 (sem oferta na tabela: estimativa acima); Check-up 39,90; Perfil de saúde 149,90 (ativação). EccoVet (29,90/5 usos) e Triagem (39,90) ficaram como estavam porque já eram maiores que a tabela. Todos como versão nova de AIProductPrice (ADMIN_CONFIRMED), sem apagar as anteriores.
- **Textos do plano** não têm mais preço fixo: a tela e a faixa leem o preço do servidor.
- **Admin só para autorizados:** papel ADMIN + registro ativo em AdminStaffAccess (convite por e-mail em /admin/rh/equipe) + verificação em duas etapas por e-mail a cada 12 h. Detalhes em lib/admin/security/.
- **Créditos do agente:** checkout no PR #6 (outra frente).

## 16. Auditoria de lançamento (19/12/2026)

- **Corrigido:** poderes de administrador fora do `/admin` (ler conversas, chamados e casos de pós-venda de terceiros, mensagens internas, apagar posts e mensagens alheias) exigiam só o papel ADMIN. Em produção havia 33 contas ADMIN e só 2 com registro na equipe. Agora usam `hasElevatedAdminAccess` (ADMIN + AdminStaffAccess ativo + verificação em duas etapas), o mesmo critério do Admin.
- **Corrigido:** com o repasse manual (`PARTNER_SETTLEMENT_MODE` ausente), a vitrine e o carrinho ainda exigiam parceiro com Mercado Pago conectado, então a vitrine ficaria vazia mesmo depois de o dono liberar `PARTNER_MANUAL_SETTLEMENT_ENABLED`. Agora, com a liberação, parceiro aprovado e com dados bancários vende sem conectar o MP. Sem a liberação nada muda (vitrine continua fechada para parceiros externos).
- **Corrigido:** `/marketplace/emergencia` só oferecia triagem por IA (login, pet cadastrado e uso pago/franquia) e a busca de veterinário 24 h voltava vazia. Agora abre com ajuda imediata, gratuita e sem login: sinais de alerta e "Encontrar plantão 24 h perto de mim" (localização do aparelho no Google Maps, com alternativa sem localização).

## 17. Motor de ofertas (19/12/2026)

Código em `apps/web/src/lib/offers/`. Migração `20261219040000_offer_engine` (11 tabelas novas, RLS ligado, `rollback.sql` na pasta; não altera dados). Substitui as pendências 7, 9 e 10 da seção 7 e as etapas 2 a 5 da seção 8 no que segue.

- **`specs.ts`**: uma especificação por oferta (quem executa, formulário, arquivos, formatos). Sem especificação, sem venda. A classificação inicial sai daqui.
- **`plans.ts`**: benefícios e franquias de One, Pro e AI. Números conferidos pelo dono em 19/12/2026 (One: 20, 40, 60 e 100 usos do Dr. Ecco por mês). Pagamento por período, sem renovação automática; renovar antes do fim soma dias.
- **Fluxo**: `purchase.ts` (gate, verificações antes de cobrar, pedido) → webhook Mercado Pago → `grantOffersForPaidOrder` → formulário → execução (`execute.ts`, 3 tentativas e depois fila da equipe) → PDF, XLSX, imagens ou QR. Estorno e contestação encerram acesso, anúncio, chaves e créditos não usados.
- **Parceiros externos** (`partners.ts`, `/admin/parceiros-comerciais`): Care (CAR-01 a 04), Protect, IoT e Emergency humano (EMG-01, 02, 03 e 05). Não são vendidos pela EccoPet: com contrato confirmado e parceiro ativado pelo Admin, o site mostra o botão que leva ao parceiro. Trocar CNPJ, domínio, registro ou incluir oferta desativa até nova confirmação.
- **Admin**: `/admin/ofertas` (aprovar anúncios, entregar serviços), `/admin/academy` (conteúdo), `/admin/monetizacao` (testa e libera uma oferta por vez).
- **Não construídas, com motivo em `NOT_BUILT`**: MPT-03, CAR-05, BIZ-11, BIZ-12.
- **Dependem do Admin antes do teste**: 15 ofertas com a equipe ou patrocínio de alto valor (atestado `TEAM_CAPACITY`) e 7 da Academy (publicar conteúdo).
- **SKUs antigos** em desenvolvimento com oferta equivalente na tabela passam a `DISCONTINUED`, para não vender a mesma coisa duas vezes.
- **Corrigido**: o PDF das ferramentas de IA sobrepunha todas as linhas e a planilha XLSX não abria (DEFLATE com cabeçalho zlib); a geração de imagem usava `dall-e-3`, desligado em 12/05/2026.
- **Prazo externo**: a OpenAI desliga `gpt-4o-mini` e `gpt-4o` em 14/01/2027 (developers.openai.com/api/docs/deprecations). É o modelo padrão e o de reserva do código: definir `OPENAI_MODEL` e `OPENAI_FALLBACK_MODEL` antes disso.

## 18. Validação final de lançamento (19/12/2026)

- O servidor Express (projeto `ecopetgithub` na Vercel) foi apagado pelo dono. Pet perdido, página do QR Code, `/api/users/me`, `/pedidos`, `/agenda` e `/pets/[id]` passaram para o Next. Continuam sem servidor: `/iot`, `/robos`, `/agro/*`, centros do `/gestor` e tradução dinâmica.
- `/api/cron/payment-sync` (a cada 5 min) consulta no Mercado Pago os pagamentos em aberto: o webhook nunca processou um evento com sucesso em produção.
- Pendente: cadastrar o webhook na aplicação atual do Mercado Pago e conferir `MERCADO_PAGO_WEBHOOK_SECRET`.

## 19. Áreas sob integração (19/12/2026)

- `/agro` (todas as rotas), `/robos`, `/cliente/iot`, `/partner/iot` e `/partner/integracoes` têm "Quero integrar meu sistema": abre chamado de suporte e avisa o dono. Não cobra; a venda é por BIZ-10, APX-05 ou orçamento.
- As telas antigas do Agro tinham números de demonstração e seguem no código, sem rota visível, até lerem dados reais.
