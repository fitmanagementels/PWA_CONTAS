# Assistente Contas - Contexto do Projeto

Atualizado em: 2026-06-26

## Objetivo

Este projeto e o inicio de um app para monitorar e gerir financas pessoais usando:

- Google Sheets como base de dados.
- Google Apps Script como camada de automacao, processamento e menus.
- Testes locais em Node.js para validar a logica pura fora do ambiente Google.

Planilha principal informada pelo dono do projeto:

https://docs.google.com/spreadsheets/d/1iACKmlFGVoYioXv1ggLo3IDZyV9IQLj-rrF_HrLLCtU/edit?gid=1547169288#gid=1547169288

Observacao: o conteudo da planilha nao foi lido localmente durante esta analise. O entendimento abaixo vem dos arquivos do projeto.

## Estado Atual do Projeto

O projeto ainda esta em uma fase V1 de estrutura e analises. Ele ja possui:

- Scripts Apps Script para criar e atualizar a estrutura da planilha.
- Menu customizado no Google Sheets: `Assistente Contas`.
- Abas padronizadas para dados brutos, regras, categorias, transacoes normalizadas, resumos, parcelados e alertas.
- Motor de normalizacao de transacoes.
- Classificacao por `Produto` preenchido manualmente ou por regras de texto.
- Exclusao de movimentacoes internas, faturas, entradas e investimentos dos totais principais de gasto.
- Resumos mensais por mes, categoria e tipo de custo.
- Ranking/resumo por categoria.
- Listagem de compras parceladas.
- Alertas para transacoes sem regra e crescimento mensal relevante.
- Testes locais para parte da logica em `tests/analytics.test.js`.

Nao ha repositorio Git inicializado nesta pasta no momento da analise (`git status` retornou que nao e um repositorio).

## Estrutura de Arquivos

```text
apps-script/
  Analytics.gs
  Code.gs
  Config.gs
  README.md
  Setup.gs

tests/
  analytics.test.js

CONTEXTO_PROJETO.md
```

## Papel de Cada Arquivo

### `apps-script/README.md`

Documento inicial de instalacao e uso. Explica como copiar os arquivos para o editor Apps Script do Google Sheets, como preencher a aba `Raw`, quais abas sao geradas e como rodar os testes locais.

### `apps-script/Config.gs`

Centraliza a configuracao do app:

- Nomes das abas.
- Cabecalhos esperados em cada aba.
- Categorias padrao.
- Regras padrao de classificacao.

Esse arquivo e a principal fonte de contrato entre a planilha e os scripts. Se uma coluna mudar no Sheets, a mudanca correspondente deve ser feita aqui e nos pontos que leem/escrevem essa coluna.

### `apps-script/Code.gs`

Define a entrada visual no Google Sheets:

- `onOpen()`: cria o menu `Assistente Contas`.
- `runAll()`: executa `setupSpreadsheet()` e depois `regenerateAnalytics()`.

Menu criado:

- `Criar/Atualizar Estrutura`
- `Regerar Analises`
- `Executar Tudo`

### `apps-script/Setup.gs`

Cuida da montagem da planilha:

- Garante a existencia das abas configuradas.
- Cria ou atualiza os cabecalhos.
- Congela a primeira linha.
- Estiliza cabecalhos.
- Recria filtros.
- Popula regras e categorias padrao quando as abas estao vazias.
- Configura validacoes de lista em colunas da aba `Raw` e da aba `Regras`.
- Preenche a aba `LEIA_ME` com instrucoes rapidas.

Funcoes principais:

- `setupSpreadsheet()`
- `ensureSheet_()`
- `prepareSheet_()`
- `ensureHeader_()`
- `seedIfEmpty_()`
- `setupRawValidations_()`
- `setupRuleValidations_()`
- `setupReadme_()`

### `apps-script/Analytics.gs`

Contem o motor de processamento e analise.

Funcoes principais:

- `normalizeRawRows(rawRows, rules)`: transforma linhas brutas da aba `Raw` em transacoes normalizadas.
- `buildMonthlySummary(transactions)`: gera `Resumo_Mensal`.
- `buildCategorySummary(transactions)`: gera `Resumo_Categorias`.
- `buildInstallmentSummary(transactions)`: gera `Parcelados`.
- `buildAlerts(transactions, growthThreshold)`: gera `Alertas`.
- `regenerateAnalytics()`: integra leitura da planilha, normalizacao e escrita das abas analiticas.

Funcoes auxiliares importantes:

- `classifyTransaction_()`: decide categoria, tipo, recorrencia e origem da classificacao.
- `normalizeRules_()`: prepara regras ativas e ordena por prioridade.
- `parseCurrency_()`: interpreta valores em formatos como `-642,90`, `-642.90` ou valores numericos.
- `parseDateFlexible_()`: aceita datas como `2025-11-24` e `02/11/2025`.
- `parseInstallment_()`: interpreta `ParcelaAtual` e `ParcelaTotal`, com fallback para texto legado.
- `isMoneyMovement_()`: identifica transferencias, faturas, aplicacoes, resgates e depositos.
- `normalizeProductCategory_()`: padroniza produtos conhecidos.

### `tests/analytics.test.js`

Teste local em Node.js. Ele carrega `Config.gs` e `Analytics.gs` dentro de um contexto `vm`, simulando o minimo necessario para testar a logica pura sem Google Sheets.

Cenarios cobertos:

- Valor assinado determina entrada e saida.
- `Produto` preenchido tem prioridade sobre regras.
- Regras funcionam como fallback quando `Produto` esta vazio.
- Parcelas usam colunas separadas e entram no mes da fatura/extrato.
- Movimentacoes internas ficam fora dos resumos de gasto.
- Crescimento mensal relevante gera alerta.

Comando:

```powershell
node tests/analytics.test.js
```

## Modelo de Dados da Planilha

### Aba `Raw`

Entrada manual/padronizada de extratos.

Colunas:

```text
Data
Descricao
Valor
Instituicao
Produto
Pessoa
Modalidade
ParcelaAtual
ParcelaTotal
Observacao
```

Regras de preenchimento:

- `Valor` negativo significa saida.
- `Valor` positivo significa entrada.
- `Produto` e a classificacao manual principal.
- `ParcelaAtual` e `ParcelaTotal` devem ser numeros quando houver compra parcelada.
- Linhas sem `Data`, `Descricao` e `Valor` sao ignoradas.

### Aba `Regras`

Usada para classificar transacoes quando `Produto` esta vazio.

Colunas:

```text
Prioridade
TextoContem
Categoria
TipoCusto
Recorrencia
FormaPagamento
Ativo
```

Funcionamento:

- Regras inativas sao ignoradas quando `Ativo` for `Nao`.
- As regras sao ordenadas por `Prioridade`.
- A primeira regra cujo `TextoContem` aparece na descricao vence.
- O match ignora maiusculas/minusculas e acentos.

### Aba `Categorias`

Lista de categorias base.

Colunas:

```text
Categoria
Grupo
TipoPadrao
Ativo
```

Categorias padrao atuais:

- Casa
- Lazer
- Mercado
- Transporte
- Investimento
- Fatura
- Outros
- movimentações

Observacao: algumas regras padrao usam categorias que nao estao na lista padrao atual, como `Saude`, `Educacao` e `Compras`. Isso nao quebra a analise, mas e um ponto de alinhamento futuro.

### Aba `Transacoes`

Base normalizada gerada pelo script.

Colunas:

```text
Id
Data
Mes
Descricao
Valor
ValorAssinado
Direcao
Instituicao
Produto
ContaCartao
Pessoa
Modalidade
Categoria
TipoCusto
Recorrencia
FormaPagamento
ParcelaAtual
ParcelaTotal
CompraParcelada
IncluiGasto
OrigemCategoria
Observacao
```

Pontos importantes:

- `Valor` sempre fica positivo.
- `ValorAssinado` preserva o sinal financeiro: saida negativa, entrada positiva.
- `Direcao` vira `Saida` ou `Entrada`.
- `Mes` usa o formato `AAAA-MM`.
- `ContaCartao` atualmente repete `Instituicao`.
- `IncluiGasto` so e verdadeiro para saidas que nao sejam `movimentações` nem `Investimento`.

### Abas Analiticas

`Resumo_Mensal`:

- Agrupa gastos por `Mes`, `Categoria` e `TipoCusto`.
- Calcula total, quantidade, ticket medio, mes anterior e crescimento.

`Resumo_Categorias`:

- Agrupa por categoria.
- Calcula total, quantidade, ticket medio, primeiro mes, ultimo mes e variacao no periodo.

`Parcelados`:

- Lista transacoes com `ParcelaTotal > 1`.
- Usa o mes da propria linha/fatura, nao tenta projetar parcelas futuras.

`Alertas`:

- Marca transacoes de gasto com `OrigemCategoria = Sem regra`.
- Marca crescimento mensal quando a variacao for maior ou igual ao limiar.
- Limiar padrao atual: `0.25` ou 25%.

`LEIA_ME`:

- Guia rapido gerado dentro da planilha.

## Fluxo de Funcionamento

1. O usuario abre ou cria a planilha no Google Sheets.
2. Copia os arquivos `.gs` para o editor Apps Script.
3. Recarrega a planilha.
4. Usa o menu `Assistente Contas > Criar/Atualizar Estrutura`.
5. Cola os extratos padronizados na aba `Raw`.
6. Ajusta `Produto` manualmente nas transacoes conhecidas, ou configura regras na aba `Regras`.
7. Usa `Assistente Contas > Regerar Analises`.
8. O script:
   - Recria/atualiza estrutura.
   - Le a aba `Raw`.
   - Le a aba `Regras`.
   - Normaliza transacoes.
   - Escreve `Transacoes`.
   - Recalcula resumos, parcelados e alertas.

## Regras de Negocio Ja Definidas

- Entradas nao entram nos totais principais de gasto.
- Saidas entram nos totais apenas se `IncluiGasto = true`.
- `movimentações`, `Fatura` e movimentacoes internas ficam fora dos gastos reais.
- `Investimento` tambem fica fora dos gastos reais.
- `Produto` preenchido tem prioridade sobre regras.
- Regras sao fallback quando `Produto` esta vazio.
- Compras parceladas contam no mes em que aparecem na fatura/extrato.
- A logica atual nao projeta parcelas futuras.
- Descricoes e regras sao comparadas de forma normalizada, ignorando acentos e caixa.

## Pontos de Atencao

- O Apps Script usa nomes sem acento em algumas abas, como `Transacoes` e `Resumo_Categorias`, mas valores de categoria podem ter acento, como `movimentações`.
- A validacao da aba `Raw` permite `movimentação`, enquanto a categoria normalizada final vira `movimentações`.
- A lista de categorias padrao nao inclui todas as categorias usadas nas regras padrao (`Saude`, `Educacao`, `Compras`).
- `setupSpreadsheet()` atualiza cabecalhos sempre, mas nao limpa dados existentes nas abas de entrada.
- `writeObjects_()` limpa conteudo das abas de saida antes de escrever resultados.
- `parseCurrency_()` aceita formatos brasileiros e internacionais simples, mas valores muito ambiguos devem ser revisados.
- `parseDateFlexible_()` lanca erro quando a data e invalida; hoje nao ha tratamento amigavel por linha dentro de `regenerateAnalytics()`.
- O projeto ainda nao possui `package.json`; os testes usam apenas modulos nativos do Node.js.
- Como nao ha Git inicializado, ainda nao existe historico formal de progresso, commits ou branches.

## Como Retomar o Projeto

1. Abrir este arquivo primeiro para recuperar contexto.
2. Ler `apps-script/README.md` para ver o fluxo de instalacao.
3. Conferir `apps-script/Config.gs` antes de alterar nomes de abas ou colunas.
4. Conferir `apps-script/Analytics.gs` antes de mudar regras de classificacao, calculo ou alertas.
5. Rodar os testes locais:

```powershell
node tests/analytics.test.js
```

6. Depois de alterar scripts, copiar os arquivos `.gs` atualizados para o Apps Script da planilha.
7. Na planilha, rodar:
   - `Assistente Contas > Criar/Atualizar Estrutura`
   - `Assistente Contas > Regerar Analises`

## Proximos Passos Recomendados

1. Inicializar Git nesta pasta para guardar historico do projeto.
2. Decidir se a categoria oficial sera `movimentação` ou `movimentações` e padronizar validacoes, README e codigo.
3. Adicionar `Saude`, `Educacao` e `Compras` em `defaultCategories`, ou remover/ajustar regras que usam essas categorias.
4. Criar tratamento de erro por linha na importacao da aba `Raw`, para que uma data invalida nao interrompa toda a regeneracao.
5. Criar uma aba ou secao de diagnostico com erros de importacao.
6. Separar melhor `Instituicao` e `ContaCartao` se no futuro banco, cartao e conta forem conceitos diferentes.
7. Avaliar se parcelados devem continuar refletindo apenas o mes da fatura ou se o app deve projetar parcelas futuras.
8. Criar mais testes para:
   - Prioridade entre regras.
   - Regras inativas.
   - Datas invalidas.
   - Valores vazios ou mal formatados.
   - Categorias customizadas.
9. Se o app evoluir para PWA/interface propria, definir uma camada de API entre Apps Script e frontend antes de criar telas.

## Comandos Uteis

Rodar testes:

```powershell
node tests/analytics.test.js
```

Listar arquivos do projeto:

```powershell
rg --files
```

## Resumo para Outra IA ou Outro Chat

O projeto e um app de financas pessoais baseado em Google Sheets + Google Apps Script. A planilha e a base de dados. A aba `Raw` recebe extratos padronizados. O Apps Script cria a estrutura da planilha, normaliza transacoes, classifica gastos por `Produto` ou por regras, exclui movimentacoes internas/investimentos dos totais de gasto e gera abas analiticas (`Transacoes`, `Resumo_Mensal`, `Resumo_Categorias`, `Parcelados`, `Alertas`). A logica principal esta em `apps-script/Analytics.gs`; contratos de abas e colunas estao em `apps-script/Config.gs`; montagem visual/estrutural esta em `apps-script/Setup.gs`; menu do Sheets esta em `apps-script/Code.gs`; testes locais estao em `tests/analytics.test.js`.

Antes de implementar novas features, preservar o contrato de colunas definido em `APP_CONFIG`, rodar `node tests/analytics.test.js` e considerar os pontos de atencao listados acima.
