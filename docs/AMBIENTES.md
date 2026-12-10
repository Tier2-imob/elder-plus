# Ambientes: teste (hml) e produção

| | Desenvolvimento | Homologação (hml) | Produção |
|---|---|---|---|
| Projeto Firebase | `demo-elder` (emulador, local) | `elder-29dc3` | projeto novo (alias `prod` em `.firebaserc`) |
| Variáveis do EAS | `.env.local` | ambiente `preview` | ambiente `production` |
| Build | `eas build --profile development` | `eas build --profile preview` | `eas build --profile production` |
| Regras | emulador | `npm run rules:hml` | `npm run rules:prod` |
| Migrations | `npm run migrate:dev` | `npm run migrate:hml` | `npm run migrate:prod -- --confirm-prod` |

Os dados de teste nunca entram na produção: são projetos separados, com chaves separadas.

## Passo a passo para criar a produção

### 1. Contas (você e o cliente)
1. Criar um e-mail Google dedicado ao app (dono do projeto). Adicionar as pessoas responsáveis como
   **Proprietário** também, para o app não depender de uma só conta.
2. Decidir **quem paga** (cliente ou Tier2): a conta de faturamento fica ligada ao projeto.

### 2. Projeto no Firebase Console (logado com o e-mail do app)
1. <https://console.firebase.google.com> → **Adicionar projeto** (isso cria o projeto no Google Cloud junto).
   Anote o **ID do projeto**.
2. **Configurações → Uso e faturamento** → plano **Blaze** e vincular a conta de faturamento.
   Em *Google Cloud → Faturamento → Orçamentos e alertas*, criar um alerta de orçamento.
3. **Authentication** → Começar → ativar **E-mail/senha** (e o Google, se for usado).
4. **Firestore Database** → Criar banco, modo produção, na região `southamerica-east1` (São Paulo).
5. **Storage** (só quando as fotos forem implementadas) → Começar, mesma região.
6. **Configurações do projeto → Seus apps → Web** → registrar o app e copiar a configuração
   (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
7. Se usar login com Google: em **Authentication → Método de login → Google**, copiar o
   **ID do cliente Web** para `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.

### 3. Neste repositório
1. Em `.firebaserc`, trocar `PREENCHER-ID-DO-PROJETO-DE-PRODUCAO` pelo ID do projeto (alias `prod`).
2. Publicar as regras: `npx firebase login` (com uma conta que tenha acesso) e `npm run rules:prod`.
3. Migrations: criar uma chave de conta de serviço do projeto de produção (Console → Configurações →
   Contas de serviço), guardá-la em `secrets/` (fora do git), apontar `GOOGLE_APPLICATION_CREDENTIALS`
   para ela, simular com `npm run migrate:prod -- --dry-run` e aplicar com
   `npm run migrate:prod -- --confirm-prod`. Apagar a chave depois.
   A conta de serviço precisa dos papéis *Agente de serviço administrador do SDK do Firebase* e
   *Cloud Datastore User*. Num banco vazio as migrations não têm o que mudar, mas ficam registradas.

### 4. Variáveis do build de produção (EAS)
Criar as seis variáveis `EXPO_PUBLIC_FIREBASE_*` e `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` no ambiente
`production` do EAS, com os valores do projeto novo:

```bash
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_FIREBASE_PROJECT_ID --value <valor> --visibility plaintext
```

(repetir para cada variável; ou pelo painel expo.dev → Project → Environment variables). As variáveis
dos ambientes `preview` e `development` continuam apontando para a homologação.

### 5. Conferir antes de publicar
- Um build `production` (ou um `preview` temporário apontando para o projeto novo) cria conta, cria
  círculo e grava um recado.
- No Console de produção aparecem os dados; no de homologação, nada novo.
- O alerta de orçamento está ativo.

## Publicação nas lojas
O Google Play e a App Store pedem contas de desenvolvedor próprias, em nome de quem será o dono do app,
separadas do projeto do Firebase. O pacote Android atual é `com.elder.app`; ele **não pode mudar depois
de publicado**, então confirme o nome antes do primeiro envio. Os builds `preview` e `production`
usam o mesmo pacote: instalar um substitui o outro no mesmo aparelho.
