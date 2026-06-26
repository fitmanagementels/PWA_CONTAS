function setupSpreadsheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var raw = ensureSheet_(ss, APP_CONFIG.sheets.raw);
  var rules = ensureSheet_(ss, APP_CONFIG.sheets.rules);
  var categories = ensureSheet_(ss, APP_CONFIG.sheets.categories);
  var transactions = ensureSheet_(ss, APP_CONFIG.sheets.transactions);
  var monthly = ensureSheet_(ss, APP_CONFIG.sheets.monthly);
  var categorySummary = ensureSheet_(ss, APP_CONFIG.sheets.categorySummary);
  var installments = ensureSheet_(ss, APP_CONFIG.sheets.installments);
  var alerts = ensureSheet_(ss, APP_CONFIG.sheets.alerts);
  var readme = ensureSheet_(ss, APP_CONFIG.sheets.readme);

  prepareSheet_(raw, APP_CONFIG.rawHeaders);
  prepareSheet_(rules, APP_CONFIG.ruleHeaders);
  prepareSheet_(categories, APP_CONFIG.categoryHeaders);
  prepareSheet_(transactions, APP_CONFIG.transactionHeaders);
  prepareSheet_(monthly, APP_CONFIG.monthlyHeaders);
  prepareSheet_(categorySummary, APP_CONFIG.categorySummaryHeaders);
  prepareSheet_(installments, APP_CONFIG.installmentHeaders);
  prepareSheet_(alerts, APP_CONFIG.alertHeaders);

  seedIfEmpty_(rules, APP_CONFIG.ruleHeaders, APP_CONFIG.defaultRules);
  seedIfEmpty_(categories, APP_CONFIG.categoryHeaders, APP_CONFIG.defaultCategories);
  setupRawValidations_(raw);
  setupRuleValidations_(rules);
  setupReadme_(readme);

  ss.toast("Estrutura criada/atualizada.", "Assistente Contas");
}

function ensureSheet_(ss, name) {
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function prepareSheet_(sheet, headers) {
  ensureHeader_(sheet, headers);
  sheet.setFrozenRows(1);
  styleHeader_(sheet, headers.length);
  recreateFilter_(sheet, headers.length);
  sheet.autoResizeColumns(1, headers.length);
}

function ensureHeader_(sheet, headers) {
  var current = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
  var hasAnyHeader = current.some(function (value) {
    return String(value || "").trim() !== "";
  });

  if (!hasAnyHeader) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    return;
  }

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
}

function seedIfEmpty_(sheet, headers, rows) {
  if (sheet.getLastRow() > 1) {
    return;
  }
  sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  sheet.autoResizeColumns(1, headers.length);
}

function setupRawValidations_(sheet) {
  setListValidation_(sheet, 4, ["Nubank", "XP"]);
  setListValidation_(sheet, 5, ["Casa", "Mercado", "Lazer", "Transporte", "Investimento", "Fatura", "movimentação"]);
  setListValidation_(sheet, 6, ["Elohim", "Gyselle", "Geral"]);
  setListValidation_(sheet, 7, ["Credito", "Debito"]);
}

function setupRuleValidations_(sheet) {
  setListValidation_(sheet, 7, ["Sim", "Nao"]);
}

function setListValidation_(sheet, column, values) {
  var rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(values, true)
    .setAllowInvalid(true)
    .build();
  sheet.getRange(2, column, Math.max(sheet.getMaxRows() - 1, 1), 1).setDataValidation(rule);
}

function recreateFilter_(sheet, width) {
  var existingFilter = sheet.getFilter();
  if (existingFilter) {
    existingFilter.remove();
  }
  sheet.getRange(1, 1, Math.max(sheet.getMaxRows(), 2), width).createFilter();
}

function styleHeader_(sheet, width) {
  sheet
    .getRange(1, 1, 1, width)
    .setFontWeight("bold")
    .setFontColor("#ffffff")
    .setBackground("#1f4e79")
    .setHorizontalAlignment("center");
}

function setupReadme_(sheet) {
  sheet.clear();
  var rows = [
    ["Assistente Contas - uso rapido"],
    [""],
    ["1. Rode o menu Assistente Contas > Criar/Atualizar Estrutura."],
    ["2. Copie seus extratos para a aba Raw usando as colunas padrao."],
    ["3. Use Valor negativo para saidas e positivo para entradas."],
    ["4. Preencha Produto para classificar: Casa, Mercado, Lazer, Transporte, Investimento, Fatura ou movimentacao."],
    ["5. Rode Assistente Contas > Regerar Analises."],
    [""],
    ["Observacoes"],
    ["- Instituicao tambem sera usada como ContaCartao nas analises."],
    ["- Movimentacoes, Fatura e entradas ficam separadas e nao entram no gasto real."],
    ["- Para parcelados, preencha ParcelaAtual e ParcelaTotal como numeros. Exemplo: 1 e 5."],
  ];
  sheet.getRange(1, 1, rows.length, 1).setValues(rows);
  sheet.getRange("A1").setFontWeight("bold").setFontSize(14);
  sheet.autoResizeColumn(1);
}
