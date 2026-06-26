function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Assistente Contas")
    .addItem("Criar/Atualizar Estrutura", "setupSpreadsheet")
    .addItem("Regerar Analises", "regenerateAnalytics")
    .addSeparator()
    .addItem("Executar Tudo", "runAll")
    .addToUi();
}

function runAll() {
  setupSpreadsheet();
  regenerateAnalytics();
}
