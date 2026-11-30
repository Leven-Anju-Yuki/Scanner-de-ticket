// Lecture seule : aucune modification des cellules, formules ou propriétés du classeur.
function bilanResponse(data) {
  authorizeHistory(data); // Toujours vérifier l'identité avant d'ouvrir le classeur.
  const book = SpreadsheetApp.openById(SHEET_ID);
  const sheet = book.getSheetByName('Bilan couture');
  if (!sheet) throw new Error('Onglet Bilan couture introuvable.');
  const last = sheet.getLastRow();
  if (last < 7) throw new Error('Structure du bilan incomplète.');
  const range = sheet.getRange(1, 1, last, Math.min(4, sheet.getLastColumn()));
  const values = range.getValues(), display = range.getDisplayValues();
  if (CoutureBilan.normalize(display[6][0]) !== 'creation' || !CoutureBilan.normalize(display[6][1]).includes('cout'))
    throw new Error('En-têtes du bilan modifiés : lecture arrêtée pour éviter un total trompeur.');
  const records = [], warnings = [], occurrences = {}, infos = readBilanInfos(book);
  for (let i = 7; i < values.length; i++) {
    const name = String(display[i][0] || '').trim();
    if (!name) continue;
    const amount = typeof values[i][1] === 'number' ? values[i][1] : display[i][1];
    if (CoutureBilan.money(amount) === null) warnings.push('Prix absent ou invalide : ' + name);
    const normalized = CoutureBilan.normalize(name);
    const occurrence = occurrences[normalized] = (occurrences[normalized] || 0) + 1;
    // Le classement suit le nom et son occurrence, même si une autre ligne se décale.
    const id = encodeURIComponent(normalized) + ':' + occurrence, info = infos.get(id);
    const metadata = info ? info.values.slice(2, 5).map(String) : ['', '', ''];
    records.push({ id, name, amount, category: metadata[0] || String(display[i][2] || ''), materialType: metadata[1] || 'Inconnu',
      date: metadata[2] || null, dateExplicit: Boolean(info), createdAt: info?.values[7] || null, modifiedAt: info?.values[5] || null,
      metadataVersion: JSON.stringify(metadata), sourceVersion: JSON.stringify([name, amount]) });
  }
  const sourceTotal = CoutureBilan.money(values[1][1]);
  const actual = CoutureBilan.stats(CoutureBilan.prepare(records));
  if (sourceTotal === null || sourceTotal !== actual.total) warnings.push('Le total de synthèse diffère des lignes affichées (tests exclus).');
  // Vérifier également les totaux détaillés quand la structure historique est reconnue.
  const detail = book.getSheetByName(SHEET_NAME);
  if (detail && detail.getLastRow()) {
    const matrix = detail.getRange(1, 1, detail.getLastRow(), 7).getDisplayValues();
    const blocks = Couture.blocks(matrix).filter(block => block.end && !/\btests?\b/i.test(block.name));
    const counts = {};
    blocks.forEach(block => {
      const normalized = CoutureBilan.normalize(block.name), occurrence = counts[normalized] = (counts[normalized] || 0) + 1;
      const record = records.find(row => row.id === encodeURIComponent(normalized) + ':' + occurrence);
      if (!record || record.dateExplicit || record.date || !block.rows.length) return;
      const dates = block.rows.map(row => {
        if(typeof articlePurchaseDates==='function'){const record=articlePurchaseDates(detail,row.row,row.note);return !record.unknown&&record.dates.length===1?record.dates[0]:'';}
        if (String(row.note || '').includes('Dates d’achat : partiellement inconnues')) return '';
        const matches = Array.from(String(row.note || '').matchAll(/Date d’achat : (\d{2})\/(\d{2})\/(\d{4})/g));
        return matches.length === 1 ? matches[0][3] + '-' + matches[0][2] + '-' + matches[0][1] : '';
      });
      if (dates.every(Boolean) && new Set(dates).size === 1) record.date = dates[0];
    });
    const sum = blocks.reduce((n, block) => n + (CoutureBilan.money(matrix[block.end - 1][block.priceColumn - 1]) || 0), 0);
    if (blocks.length !== records.filter(row => !/\btests?\b/i.test(row.name)).length || sum !== actual.total)
      warnings.push('Écart avec Feuille 1 : vérifier les tableaux incomplets ou les formules. Le bilan reste la source affichée.');
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true, schema: 1, records, sourceTotal, warnings, syncedAt: new Date().toISOString() }))
    .setMimeType(ContentService.MimeType.JSON);
}
