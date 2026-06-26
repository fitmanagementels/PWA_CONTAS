const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const context = {
  console,
  SpreadsheetApp: {
    getActiveSpreadsheet() {
      throw new Error("SpreadsheetApp should not be used by pure analytics tests");
    },
  },
};

vm.createContext(context);
for (const file of ["Config.gs", "Analytics.gs"]) {
  const source = fs.readFileSync(path.join(root, "apps-script", file), "utf8");
  vm.runInContext(source, context, { filename: file });
}

function test(name, fn) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    console.error(`not ok - ${name}`);
    throw error;
  }
}

test("uses signed value to determine entrada and saida", () => {
  const transactions = context.normalizeRawRows(
    [
      {
        Data: "02/11/2025",
        Descricao: "ASSAI ATACADISTA",
        Valor: "-642,90",
        Instituicao: "XP",
        Produto: "Mercado",
        Pessoa: "Elohim",
        Modalidade: "Credito",
        ParcelaAtual: "",
        ParcelaTotal: "",
        Observacao: "",
      },
      {
        Data: "01/12/2025",
        Descricao: "Pix recebido de Elohim Lima de Sousa",
        Valor: "350,00",
        Instituicao: "Nubank",
        Produto: "movimentação",
        Pessoa: "Gyselle",
        Modalidade: "Debito",
        ParcelaAtual: "",
        ParcelaTotal: "",
        Observacao: "",
      },
    ],
    []
  );

  assert.equal(transactions[0].Direcao, "Saida");
  assert.equal(transactions[0].Valor, 642.9);
  assert.equal(transactions[0].ValorAssinado, -642.9);
  assert.equal(transactions[0].Categoria, "Mercado");
  assert.equal(transactions[0].ContaCartao, "XP");
  assert.equal(transactions[0].IncluiGasto, true);

  assert.equal(transactions[1].Direcao, "Entrada");
  assert.equal(transactions[1].Valor, 350);
  assert.equal(transactions[1].ValorAssinado, 350);
  assert.equal(transactions[1].Categoria, "movimentações");
  assert.equal(transactions[1].IncluiGasto, false);
});

test("keeps rules as fallback when Produto is blank", () => {
  const rules = [
    {
      Prioridade: 10,
      TextoContem: "assai",
      Categoria: "Mercado",
      TipoCusto: "Variavel",
      Recorrencia: "Recorrente",
      FormaPagamento: "Credito",
      Ativo: "Sim",
    },
  ];

  const transactions = context.normalizeRawRows(
    [
      {
        Data: "02/11/2025",
        Descricao: "ASSAI ATACADISTA",
        Valor: "-642.90",
        Instituicao: "XP",
        Produto: "",
        Pessoa: "Elohim",
        Modalidade: "Credito",
        ParcelaAtual: "",
        ParcelaTotal: "",
        Observacao: "",
      },
    ],
    rules
  );

  assert.equal(transactions[0].Categoria, "Mercado");
  assert.equal(transactions[0].OrigemCategoria, "Regra");
});

test("uses separate installment columns and reports installments by statement month", () => {
  const transactions = context.normalizeRawRows(
    [
      {
        Data: "02/11/2025",
        Descricao: "AMAZONMKTCPI*SAMYCOMER",
        Valor: "-293,71",
        Instituicao: "XP",
        Produto: "Lazer",
        Pessoa: "Elohim",
        Modalidade: "Credito",
        ParcelaAtual: "1",
        ParcelaTotal: "5",
        Observacao: "",
      },
      {
        Data: "2025-11-24",
        Descricao: "Pague Menos - NuPay",
        Valor: "-13.00",
        Instituicao: "Nubank",
        Produto: "Casa",
        Pessoa: "Geral",
        Modalidade: "Credito",
        ParcelaAtual: "1",
        ParcelaTotal: "2",
        Observacao: "",
      },
    ],
    []
  );

  const installments = context.buildInstallmentSummary(transactions);

  assert.equal(transactions[0].ParcelaAtual, 1);
  assert.equal(transactions[0].ParcelaTotal, 5);
  assert.equal(transactions[1].ParcelaAtual, 1);
  assert.equal(transactions[1].ParcelaTotal, 2);
  assert.equal(installments.length, 2);
  assert.equal(installments[0].MesParcela, "2025-11");
  assert.equal(installments[0].ValorParcela, 293.71);
});

test("excludes movimentacoes from spending summaries and alerts growth", () => {
  const transactions = context.normalizeRawRows(
    [
      {
        Data: "2025-10-10",
        Descricao: "Energia",
        Valor: "-100",
        Instituicao: "XP",
        Produto: "Casa",
        Pessoa: "Elohim",
        Modalidade: "Debito",
        ParcelaAtual: "",
        ParcelaTotal: "",
        Observacao: "",
      },
      {
        Data: "2025-11-10",
        Descricao: "Energia",
        Valor: "-140",
        Instituicao: "XP",
        Produto: "Casa",
        Pessoa: "Elohim",
        Modalidade: "Debito",
        ParcelaAtual: "",
        ParcelaTotal: "",
        Observacao: "",
      },
      {
        Data: "2025-11-11",
        Descricao: "Pagamento de fatura",
        Valor: "-500",
        Instituicao: "Nubank",
        Produto: "Fatura",
        Pessoa: "Geral",
        Modalidade: "Debito",
        ParcelaAtual: "",
        ParcelaTotal: "",
        Observacao: "",
      },
    ],
    []
  );

  const summaries = context.buildMonthlySummary(transactions);
  const alerts = context.buildAlerts(transactions, 0.25);

  assert.equal(transactions[2].Categoria, "movimentações");
  assert.equal(transactions[2].IncluiGasto, false);
  assert.equal(summaries.length, 2);
  assert.equal(summaries[1].Mes, "2025-11");
  assert.equal(summaries[1].TotalGastos, 140);
  assert.ok(alerts.some((alert) => alert.Tipo === "Crescimento mensal"));
});
