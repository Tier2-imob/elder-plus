# Notificações push

Como funcionam, o que precisa estar publicado e como testar. Os textos de cada aviso estão em
`functions/src/core/planners.ts` (por evento) e `functions/src/core/reminders.ts` (por horário).

## Visão geral

```
app (expo-notifications)             Firebase
  registra o token FCM  ──────────▶  users/{uid}/devices/{token}
  grava as preferências ──────────▶  users/{uid}/settings/notifications
  ações (recado, tarefa, ...) ─────▶  Firestore ──▶ Cloud Functions (southamerica-east1)
                                                      │ decidem quem recebe (planners/reminders)
                                                      │ conferem preferências e silêncio da noite
  ◀──────── Firebase Cloud Messaging ◀────────────────┘ enviam (sem Expo no meio)
```

- **Por evento** (funções `ao...`): recado, recado direto, tarefa (atribuída, concluída, aguardando
  confirmação, devolvida), medicamento (cadastrado/alterado, estoque baixo), membros (pedido de entrada,
  aprovado, permissões, removido, círculo encerrado), emergência, contatos de emergência alterados.
- **Por horário** (`lembretes`, a cada 5 minutos): tarefa chegando (30 min antes, só com responsável),
  tarefa atrasada (30 min a 4 h depois), hora do remédio (primeiros 30 min) e dose sem registro (1 h a 4 h
  depois). `contaIncompleta` (todo dia às 10h): conta com 1 dia e sem contato de emergência.
- Sem duplicar: cada aviso reserva `notificationLog/{chave}` antes de enviar.
- Texto neutro por padrão (tela bloqueada sem nomes nem dados de saúde); detalhado se a pessoa ligar.
- Seis categorias, cada uma com seu canal do Android: Mural, Tarefas, Medicamentos, Família, Emergência, Conta.
  Emergência e medicamentos são urgentes (passam pelo silêncio da noite, 22h às 7h).

## O que não foi feito (de propósito)

- **Prontuário** (documentos, cartão do plano): sem notificação, a pedido.
- **Novo login na conta:** o Firebase só avisa de login com Identity Platform (plano pago à parte).
- **Atualização dos Termos:** é um envio manual, feito quando houver nova versão (ainda não há ferramenta).
- **Remédio removido** e **novo membro entrou:** quem faz a ação não é identificado no servidor, então
  o aviso iria também para quem acabou de fazer.
- **"Várias mensagens seguidas":** em vez de contar ("3 recados"), um recado novo substitui o anterior na
  bandeja (mesma `tag`).

## Para funcionar (nada disso está publicado ainda)

1. **Regras do Firestore** (`npm run rules:prod`): `emergencyEvents` e `lastActionBy` nas tarefas.
2. **Funções e índice** (`npm run functions:prod`): usa o Blaze; ativa Cloud Functions, Cloud Build,
   Artifact Registry, Eventarc e Cloud Scheduler. O índice de `tasks.dayKey` (grupo de coleções) é
   necessário para os lembretes de tarefa.
3. **Build com `google-services.json`** (o `production-apk` já tem): sem ele não há token do FCM e o app
   mostra "Indisponível nesta versão" em Notificações.
4. Opcional: política de TTL do Firestore em `notificationLog.expireAt` (Console > Firestore > TTL), para os
   registros de 7 dias se apagarem sozinhos.

## Custos e limites a acompanhar

- `lembretes` lê todos os medicamentos e as tarefas do dia a cada 5 minutos (288 vezes por dia). Com poucas
  centenas de círculos é centavos; com milhares, vale trocar por uma consulta mais estreita.
- Dados guardados: um documento por aparelho e por pessoa; excluir a conta apaga `devices` e `settings`.

## Testar

- `npm run test:unit` cobre quem recebe, texto neutro/detalhado, silêncio da noite, fuso e janelas dos lembretes.
- `npm run test:rules` cobre as regras novas.
- Emulador: `firebase emulators:exec --only firestore,functions --project demo-elder "<script>"`: os gatilhos
  rodam, o `notificationLog` é gravado e o envio ao FCM é tentado (falha sem credenciais, como esperado).
