# Pendências dos textos legais (para o jurídico e para o projeto)

Os textos em `src/legal/` (exportados para Markdown nesta pasta com `node scripts/export-legal.mjs`)
são um **rascunho técnico**, escrito a partir do que o aplicativo faz. Não substituem revisão
jurídica. Itens que dependem de decisão:

## Dados da empresa (`src/legal/company.ts`)
- Razão social, CNPJ e endereço do controlador (empresa nova do Elder+ ou Tier 2 no início).
- Encarregado (DPO) e e-mail de contato para pedidos de titulares.
- Foro (cidade/UF).
- Preenchidos os campos, o aviso "Versão de testes" some sozinho; depois da aprovação do jurídico,
  subir `TERMS_VERSION` em `src/constants/constants.ts`.

## Para o assessor de LGPD decidir
- Base legal de cada tratamento. O rascunho usa consentimento para dados de saúde (art. 11, I).
- Se é necessário RIPD (relatório de impacto), dado o volume de dados sensíveis de idosos.
- Texto do consentimento específico da pessoa assistida e de quem a representa (hoje o círculo
  registra a declaração e a versão do texto, `CIRCLE_CONSENT_VERSION`).
- Prazo de retenção e eventuais guardas obrigatórias por lei.
- Cláusula de limitação de responsabilidade (item 9 dos Termos) e foro.
- Contrato/aditivo de operador com o Google (Cloud Data Processing Addendum) e transferência
  internacional (art. 33).
- Plano de resposta a incidentes (comunicação à ANPD e aos titulares).

## Fatos técnicos a confirmar antes de publicar
- Região do Firestore em produção (`elder-51970`): **southamerica-east1 (São Paulo)**, confirmada em
  2026-12-22 pelo Firebase CLI. A região do Storage ainda precisa ser confirmada. O texto diz apenas
  que o Google pode processar fora do Brasil.
- Backups: a recuperação a qualquer momento (PITR) está desativada no Firestore e não há backup agendado; o item 8
  avisa que cópias do provedor podem demorar a sumir.
- Captura de tela: `EXPO_PUBLIC_BLOCK_CAPTURE` está `false` nos testes. Se for `true` na versão final,
  vale citar na seção de segurança.

## Só para a publicação oficial na Play Store
- URLs públicas dos dois textos e página pública de exclusão de conta (hoje os textos só existem
  dentro do app, o que basta para o APK de testes).
- Formulário "Segurança dos dados" da Play, coerente com a política.
