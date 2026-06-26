# Assistente Contas - Apps Script

Este diretorio contem o V1 do Apps Script para montar uma planilha-base de controle financeiro no Google Sheets.

## Como instalar no Google Sheets

1. Crie ou abra uma planilha no Google Sheets.
2. Abra `Extensoes > Apps Script`.
3. Crie arquivos no editor com os mesmos nomes desta pasta:
   - `Code.gs`
   - `Config.gs`
   - `Setup.gs`
   - `Analytics.gs`
4. Copie o conteudo de cada arquivo local para o arquivo correspondente no Apps Script.
5. Salve o projeto.
6. Volte para a planilha e recarregue a pagina.
7. Use o menu `Assistente Contas > Criar/Atualizar Estrutura`.

## Fluxo de uso

1. Cole seus extratos ja adequados na aba `Raw`.
2. Mantenha a estrutura fixa de colunas:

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

3. Use `Valor` com sinal: negativo para saida e positivo para entrada.
4. Use `Produto` como a classificacao principal do gasto.
5. Edite a aba `Regras` somente para classificar transacoes em que `Produto` ficou vazio.
6. Rode `Assistente Contas > Regerar Analises`.

## Como preencher a aba Raw

- `Data`: data da transacao, como `02/11/2025` ou `2025-11-24`.
- `Descricao`: texto original do extrato.
- `Valor`: negativo para saida, positivo para entrada. Exemplos: `-642,90`, `350,00`.
- `Instituicao`: banco ou cartao. Exemplo: `Nubank`, `XP`.
- `Produto`: `Casa`, `Mercado`, `Lazer`, `Transporte`, `Investimento`, `Fatura` ou `movimentação`.
- `Pessoa`: `Elohim`, `Gyselle` ou `Geral`.
- `Modalidade`: `Credito` ou `Debito`.
- `ParcelaAtual`: numero da parcela atual. Exemplo: `1`.
- `ParcelaTotal`: total de parcelas. Exemplo: `5`.
- `Observacao`: comentario livre.

## Abas geradas

- `Raw`: area para colar os dados padronizados.
- `Regras`: palavras-chave, categoria, tipo de custo e recorrencia.
- `Categorias`: lista de categorias base.
- `Transacoes`: base normalizada calculada pelo script.
- `Resumo_Mensal`: gastos por mes, categoria e tipo.
- `Resumo_Categorias`: ranking e evolucao por categoria.
- `Parcelados`: compras parceladas pelo mes da parcela.
- `Alertas`: transacoes sem regra e crescimentos mensais relevantes.
- `LEIA_ME`: guia rapido dentro da propria planilha.

## Regras importantes

- `movimentações` e usada para transferencias, entradas/saidas internas e itens marcados como `Fatura` ou `movimentação`.
- `movimentações` fica fora dos totais principais de gasto.
- `Investimento` tambem fica fora dos totais principais de gasto.
- Compras parceladas contam no mes em que aparecem na fatura/extrato.
- O formato recomendado para parcelas e separar em `ParcelaAtual` e `ParcelaTotal`, por exemplo `1` e `5`.
- A primeira regra ativa por prioridade vence.

## Testes locais

Para validar a logica pura fora do Google Sheets:

```powershell
node tests/analytics.test.js
```
