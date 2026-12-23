# Limites de uso por círculo

O Firestore e o Storage são compartilhados por todos os círculos e cobrados pelo uso (plano Blaze). Para
nenhum círculo consumir sem teto, há limites por círculo, somando o que todos os membros criam.

| O quê | Limite |
|---|---|
| Tarefas | 2.000 |
| Medicamentos | 200 |
| Documentos do prontuário | 500 |
| Arquivos (prontuário + comprovantes de tarefas) | 200 MB |

Já existiam: 10 membros, 3 contatos de emergência, 5 círculos por conta, 10 MB por arquivo (PDF/JPG/PNG).
Os números ficam em `src/services/circle-limits.ts` (um só lugar, usado pelo app e pelas funções).

## Duas camadas

1. **O app confere antes** (`src/services/firebase/usage.ts`): conta os itens (consulta de contagem, que
   não lê os documentos) e, se não couber, mostra a mensagem do limite. Se a contagem falhar (sem rede), não
   bloqueia.
2. **As Cloud Functions garantem depois** (`limiteTarefas`, `limiteMedicamentos`, `limiteDocumentos`,
   `limiteComprovantes`, em `functions/src/index.ts`): se o círculo passou do teto (dois aparelhos ao mesmo
   tempo, app adulterado), o item recém-criado é removido, junto com o arquivo. Cobre também quem tente
   burlar o app.

Efeito da corrida: dois envios simultâneos no último lugar podem ser removidos os dois (a contagem já passou
do teto para ambos). É raro e seguro (erra para o lado de bloquear).

## Para mudar um número

Edite `USAGE_LIMITS` em `src/services/circle-limits.ts` e publique as funções (`npm run functions:prod`) e o
app. Itens já existentes acima do novo teto não são apagados: o limite só barra novos.
