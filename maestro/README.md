# Testes no aparelho (Maestro)

Roteiros que usam o app de verdade, num celular conectado pelo cabo (depuração USB). Rodam sobre o app
instalado e **a conta já logada** no aparelho, sem apagar os dados do app.

| Roteiro | O que confere | Grava dados? |
|---|---|---|
| `01-abas.yaml` | Troca entre Explorar, Cuidados e Mural (toque e arrasto) e entre Rotina, Saúde e Família | Não |
| `02-minha-conta.yaml` | Abre Minha conta, encontra "Sair" e "Excluir minha conta" e volta | Não |
| `03-emergencia.yaml` | O botão de emergência está na tela (**nunca** toca nele: ligaria de verdade) | Não |
| `04-voltar-ao-app.yaml` | Sai do app, volta e troca de aba: o app responde (o travamento corrigido em dez/2026) | Não |
| `escrita/criar-tarefa.yaml` | Cria a tarefa "Teste Maestro" para hoje e a exclui em seguida | **Sim**, no círculo aberto |

## Como rodar

```bash
# Uma vez: Maestro em %LOCALAPPDATA%\maestro-dl\maestro (precisa do Java 17+ no JAVA_HOME)
maestro test maestro/            # só os que não gravam dados (a pasta escrita/ fica de fora)
maestro test maestro/escrita/    # o que grava dados: só com um círculo de teste aberto no app
```
