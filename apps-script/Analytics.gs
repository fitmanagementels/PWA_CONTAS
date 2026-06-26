function normalizeRawRows(rawRows, rules) {
  var normalizedRules = normalizeRules_(rules || []);
  var transactions = [];

  for (var i = 0; i < rawRows.length; i++) {
    var row = rawRows[i];
    if (isBlankRawRow_(row)) {
      continue;
    }

    var date = parseDateFlexible_(row.Data);
    var rawValue = parseCurrency_(row.Valor);
    var value = Math.abs(rawValue);
    var direction = rawValue < 0 ? "Saida" : "Entrada";
    var description = cleanText_(row.Descricao);
    var installment = parseInstallment_(row.ParcelaAtual, row.ParcelaTotal, row.ParcelaTexto, description);
    var classification = classifyTransaction_(row, normalizedRules);
    var signedValue = direction === "Entrada" ? value : -value;
    var includeSpending =
      direction === "Saida" &&
      classification.Categoria !== "movimentações" &&
      classification.Categoria !== "Investimento";

    transactions.push({
      Id: buildTransactionId_(row, i + 1),
      Data: date,
      Mes: formatMonth_(date),
      Descricao: description,
      Valor: roundMoney_(value),
      ValorAssinado: roundMoney_(signedValue),
      Direcao: direction,
      Instituicao: cleanText_(row.Instituicao),
      Produto: cleanText_(row.Produto),
      ContaCartao: cleanText_(row.Instituicao),
      Pessoa: cleanText_(row.Pessoa),
      Modalidade: cleanText_(row.Modalidade),
      Categoria: classification.Categoria,
      TipoCusto: classification.TipoCusto,
      Recorrencia: classification.Recorrencia,
      FormaPagamento: classification.FormaPagamento || cleanText_(row.Modalidade),
      ParcelaAtual: installment.current,
      ParcelaTotal: installment.total,
      CompraParcelada: installment.total > 1 ? "Sim" : "Nao",
      IncluiGasto: includeSpending,
      OrigemCategoria: classification.OrigemCategoria,
      Observacao: cleanText_(row.Observacao),
    });
  }

  return transactions;
}

function buildMonthlySummary(transactions) {
  var grouped = {};

  transactions.forEach(function (transaction) {
    if (!transaction.IncluiGasto) {
      return;
    }

    var key = [transaction.Mes, transaction.Categoria, transaction.TipoCusto].join("|");
    if (!grouped[key]) {
      grouped[key] = {
        Mes: transaction.Mes,
        Categoria: transaction.Categoria,
        TipoCusto: transaction.TipoCusto,
        TotalGastos: 0,
        QtdTransacoes: 0,
      };
    }

    grouped[key].TotalGastos += transaction.Valor;
    grouped[key].QtdTransacoes += 1;
  });

  var rows = Object.keys(grouped)
    .sort()
    .map(function (key) {
      var row = grouped[key];
      row.TotalGastos = roundMoney_(row.TotalGastos);
      row.TicketMedio = row.QtdTransacoes ? roundMoney_(row.TotalGastos / row.QtdTransacoes) : 0;
      row.MesAnterior = "";
      row.CrescimentoValor = "";
      row.CrescimentoPercentual = "";
      return row;
    });

  var previousByCategory = {};
  rows.forEach(function (row) {
    var previous = previousByCategory[row.Categoria + "|" + row.TipoCusto];
    if (previous) {
      row.MesAnterior = previous.Mes;
      row.CrescimentoValor = roundMoney_(row.TotalGastos - previous.TotalGastos);
      row.CrescimentoPercentual = previous.TotalGastos
        ? roundRate_((row.TotalGastos - previous.TotalGastos) / previous.TotalGastos)
        : "";
    }
    previousByCategory[row.Categoria + "|" + row.TipoCusto] = row;
  });

  return rows;
}

function buildCategorySummary(transactions) {
  var grouped = {};
  var monthlyTotals = {};

  transactions.forEach(function (transaction) {
    if (!transaction.IncluiGasto) {
      return;
    }

    if (!grouped[transaction.Categoria]) {
      grouped[transaction.Categoria] = {
        Categoria: transaction.Categoria,
        TotalGastos: 0,
        QtdTransacoes: 0,
        PrimeiroMes: transaction.Mes,
        UltimoMes: transaction.Mes,
      };
    }

    var category = grouped[transaction.Categoria];
    category.TotalGastos += transaction.Valor;
    category.QtdTransacoes += 1;
    category.PrimeiroMes = minText_(category.PrimeiroMes, transaction.Mes);
    category.UltimoMes = maxText_(category.UltimoMes, transaction.Mes);

    var monthKey = transaction.Categoria + "|" + transaction.Mes;
    monthlyTotals[monthKey] = (monthlyTotals[monthKey] || 0) + transaction.Valor;
  });

  return Object.keys(grouped)
    .map(function (categoryName) {
      var row = grouped[categoryName];
      var first = monthlyTotals[categoryName + "|" + row.PrimeiroMes] || 0;
      var last = monthlyTotals[categoryName + "|" + row.UltimoMes] || 0;
      return {
        Categoria: row.Categoria,
        TotalGastos: roundMoney_(row.TotalGastos),
        QtdTransacoes: row.QtdTransacoes,
        TicketMedio: row.QtdTransacoes ? roundMoney_(row.TotalGastos / row.QtdTransacoes) : 0,
        PrimeiroMes: row.PrimeiroMes,
        UltimoMes: row.UltimoMes,
        VariacaoPeriodo: first ? roundRate_((last - first) / first) : "",
      };
    })
    .sort(function (a, b) {
      return b.TotalGastos - a.TotalGastos || a.Categoria.localeCompare(b.Categoria);
    });
}

function buildInstallmentSummary(transactions) {
  return transactions
    .filter(function (transaction) {
      return transaction.IncluiGasto && transaction.ParcelaTotal > 1;
    })
    .map(function (transaction) {
      return {
        MesParcela: transaction.Mes,
        Data: transaction.Data,
        Descricao: transaction.Descricao,
        Categoria: transaction.Categoria,
        Instituicao: transaction.Instituicao,
        ContaCartao: transaction.ContaCartao,
        ParcelaAtual: transaction.ParcelaAtual,
        ParcelaTotal: transaction.ParcelaTotal,
        ValorParcela: transaction.Valor,
        Pessoa: transaction.Pessoa,
      };
    })
    .sort(function (a, b) {
      return a.MesParcela.localeCompare(b.MesParcela) || a.Descricao.localeCompare(b.Descricao);
    });
}

function buildAlerts(transactions, growthThreshold) {
  var threshold = typeof growthThreshold === "number" ? growthThreshold : 0.25;
  var alerts = [];

  transactions.forEach(function (transaction) {
    if (transaction.IncluiGasto && transaction.OrigemCategoria === "Sem regra") {
      alerts.push({
        Tipo: "Sem regra",
        Severidade: "Media",
        Mes: transaction.Mes,
        Categoria: transaction.Categoria,
        Descricao: transaction.Descricao,
        Valor: transaction.Valor,
        Detalhe: "Crie uma regra para esta descricao ou preencha Produto.",
      });
    }
  });

  buildMonthlySummary(transactions).forEach(function (row) {
    if (typeof row.CrescimentoPercentual === "number" && row.CrescimentoPercentual >= threshold) {
      alerts.push({
        Tipo: "Crescimento mensal",
        Severidade: row.CrescimentoPercentual >= 0.5 ? "Alta" : "Media",
        Mes: row.Mes,
        Categoria: row.Categoria,
        Descricao: "",
        Valor: row.CrescimentoValor,
        Detalhe:
          "Crescimento de " +
          Math.round(row.CrescimentoPercentual * 1000) / 10 +
          "% em relacao a " +
          row.MesAnterior +
          ".",
      });
    }
  });

  return alerts;
}

function regenerateAnalytics() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  setupSpreadsheet();

  var rawRows = readSheetObjects_(ss.getSheetByName(APP_CONFIG.sheets.raw), APP_CONFIG.rawHeaders);
  var rules = readSheetObjects_(ss.getSheetByName(APP_CONFIG.sheets.rules), APP_CONFIG.ruleHeaders);
  var transactions = normalizeRawRows(rawRows, rules);

  writeObjects_(
    ss.getSheetByName(APP_CONFIG.sheets.transactions),
    APP_CONFIG.transactionHeaders,
    transactions,
    transactionToRow_
  );
  writeObjects_(ss.getSheetByName(APP_CONFIG.sheets.monthly), APP_CONFIG.monthlyHeaders, buildMonthlySummary(transactions));
  writeObjects_(
    ss.getSheetByName(APP_CONFIG.sheets.categorySummary),
    APP_CONFIG.categorySummaryHeaders,
    buildCategorySummary(transactions)
  );
  writeObjects_(
    ss.getSheetByName(APP_CONFIG.sheets.installments),
    APP_CONFIG.installmentHeaders,
    buildInstallmentSummary(transactions)
  );
  writeObjects_(ss.getSheetByName(APP_CONFIG.sheets.alerts), APP_CONFIG.alertHeaders, buildAlerts(transactions));

  SpreadsheetApp.getActive().toast("Analises regeneradas: " + transactions.length + " transacoes.", "Assistente Contas");
}

function classifyTransaction_(row, rules) {
  var productCategory = normalizeProductCategory_(row.Produto);
  if (productCategory) {
    return {
      Categoria: productCategory,
      TipoCusto: inferDefaultType_(productCategory),
      Recorrencia: "Manual",
      FormaPagamento: cleanText_(row.Modalidade),
      OrigemCategoria: "Produto",
    };
  }

  var descriptionKey = normalizeForMatch_(row.Descricao);
  for (var i = 0; i < rules.length; i++) {
    if (descriptionKey.indexOf(rules[i].TextoContemKey) !== -1) {
      return {
        Categoria: rules[i].Categoria || "Outros",
        TipoCusto: rules[i].TipoCusto || "Variavel",
        Recorrencia: rules[i].Recorrencia || "Nao informado",
        FormaPagamento: rules[i].FormaPagamento || cleanText_(row.Modalidade),
        OrigemCategoria: "Regra",
      };
    }
  }

  if (isMoneyMovement_(row)) {
    return {
      Categoria: "movimentações",
      TipoCusto: "Movimentacao",
      Recorrencia: "Interno",
      FormaPagamento: cleanText_(row.Modalidade),
      OrigemCategoria: "Regra interna",
    };
  }

  return {
    Categoria: "Outros",
    TipoCusto: "Variavel",
    Recorrencia: "Nao informado",
    FormaPagamento: cleanText_(row.Modalidade),
    OrigemCategoria: "Sem regra",
  };
}

function normalizeRules_(rules) {
  return rules
    .filter(function (rule) {
      return normalizeForMatch_(rule.Ativo || "Sim") !== "nao" && cleanText_(rule.TextoContem);
    })
    .map(function (rule) {
      return {
        Prioridade: Number(rule.Prioridade || 9999),
        TextoContem: cleanText_(rule.TextoContem),
        TextoContemKey: normalizeForMatch_(rule.TextoContem),
        Categoria: cleanText_(rule.Categoria),
        TipoCusto: cleanText_(rule.TipoCusto),
        Recorrencia: cleanText_(rule.Recorrencia),
        FormaPagamento: cleanText_(rule.FormaPagamento),
      };
    })
    .sort(function (a, b) {
      return a.Prioridade - b.Prioridade;
    });
}

function parseCurrency_(value) {
  if (typeof value === "number") {
    return value;
  }

  var text = cleanText_(value);
  if (!text) {
    return 0;
  }

  var isNegative = /^-/.test(text) || text.indexOf("-R$") !== -1;
  text = text.replace(/[^\d,.-]/g, "");
  text = text.replace(/-/g, "");

  if (text.indexOf(",") !== -1) {
    text = text.replace(/\./g, "").replace(",", ".");
  }

  var parsed = Number(text);
  if (isNaN(parsed)) {
    return 0;
  }

  return isNegative ? -parsed : parsed;
}

function parseDateFlexible_(value) {
  if (Object.prototype.toString.call(value) === "[object Date]" && !isNaN(value.getTime())) {
    return value;
  }

  var text = cleanText_(value);
  var match;
  if ((match = text.match(/^(\d{4})-(\d{2})-(\d{2})/))) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  if ((match = text.match(/^(\d{2})\/(\d{2})\/(\d{2,4})/))) {
    var year = Number(match[3]);
    if (year < 100) {
      year += 2000;
    }
    return new Date(year, Number(match[2]) - 1, Number(match[1]));
  }

  throw new Error("Data invalida: " + text);
}

function parseInstallment_(currentValue, totalValue, legacyText, description) {
  var current = parsePositiveInt_(currentValue);
  var total = parsePositiveInt_(totalValue);
  if (current || total) {
    return {
      current: current || "",
      total: total || current || "",
    };
  }

  var currentText = cleanText_(currentValue);
  var source = currentText || cleanText_(legacyText) || cleanText_(description);
  var match =
    source.match(/parcela\s*(\d+)\s*\/\s*(\d+)/i) ||
    source.match(/(\d+)\s*\/\s*(\d+)/) ||
    source.match(/(\d+)\s+de\s+(\d+)/i);

  if (!match) {
    return { current: "", total: "" };
  }

  return {
    current: Number(match[1]),
    total: Number(match[2]),
  };
}

function isMoneyMovement_(row) {
  var key = normalizeForMatch_(row.Descricao);
  var direction = parseCurrency_(row.Valor) < 0 ? "Saida" : "Entrada";
  var keywords = [
    "transferencia",
    "transferencia recebida",
    "pagamento de fatura",
    "pagamento fatura",
    "aplicacao",
    "resgate",
    "deposito",
    "rdb",
  ];

  if (direction === "Entrada") {
    keywords.push("pix recebido");
  }

  return keywords.some(function (keyword) {
    return key.indexOf(keyword) !== -1;
  });
}

function normalizeProductCategory_(product) {
  var key = normalizeForMatch_(product);
  if (!key) {
    return "";
  }

  if (key === "movimentacao" || key === "movimentacoes" || key === "fatura") {
    return "movimentações";
  }

  if (key === "casa") {
    return "Casa";
  }
  if (key === "mercado") {
    return "Mercado";
  }
  if (key === "lazer") {
    return "Lazer";
  }
  if (key === "transporte") {
    return "Transporte";
  }
  if (key === "investimento") {
    return "Investimento";
  }

  return cleanText_(product);
}

function readSheetObjects_(sheet, headers) {
  var values = sheet.getDataRange().getValues();
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = {};
    for (var c = 0; c < headers.length; c++) {
      row[headers[c]] = values[r][c];
    }
    if (!isBlankRawRow_(row)) {
      rows.push(row);
    }
  }
  return rows;
}

function writeObjects_(sheet, headers, objects, mapper) {
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  if (!objects.length) {
    styleHeader_(sheet, headers.length);
    return;
  }

  var rows = objects.map(function (object) {
    if (mapper) {
      return mapper(object);
    }
    return headers.map(function (header) {
      return object[header] === undefined ? "" : object[header];
    });
  });
  sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  styleHeader_(sheet, headers.length);
  sheet.autoResizeColumns(1, headers.length);
}

function transactionToRow_(transaction) {
  return APP_CONFIG.transactionHeaders.map(function (header) {
    return transaction[header] === undefined ? "" : transaction[header];
  });
}

function buildTransactionId_(row, position) {
  return [
    formatMonth_(parseDateFlexible_(row.Data)),
    normalizeForMatch_(row.Descricao).slice(0, 24),
    Math.abs(parseCurrency_(row.Valor)).toFixed(2),
    position,
  ].join("-");
}

function inferDefaultType_(category) {
  var key = normalizeForMatch_(category);
  if (key === "casa") {
    return "Fixo";
  }
  if (key === "investimento") {
    return "Investimento";
  }
  if (key === "movimentacoes") {
    return "Movimentacao";
  }
  return "Variavel";
}

function parsePositiveInt_(value) {
  var text = cleanText_(value);
  if (!text) {
    return "";
  }
  var parsed = Number(text);
  if (!isNaN(parsed) && parsed > 0) {
    return Math.floor(parsed);
  }
  return "";
}

function isBlankRawRow_(row) {
  if (!row) {
    return true;
  }
  return !cleanText_(row.Data) && !cleanText_(row.Descricao) && !cleanText_(row.Valor);
}

function cleanText_(value) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value).trim();
}

function normalizeForMatch_(value) {
  return cleanText_(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function formatMonth_(date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
}

function roundMoney_(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function roundRate_(value) {
  return Math.round((Number(value) || 0) * 10000) / 10000;
}

function minText_(a, b) {
  return a < b ? a : b;
}

function maxText_(a, b) {
  return a > b ? a : b;
}
