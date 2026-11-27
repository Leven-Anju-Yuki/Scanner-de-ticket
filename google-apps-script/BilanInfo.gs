// Informations saisies volontairement, séparées des résultats de la formule dynamique A8:B.
const BILAN_INFO_SHEET = 'Infos bilan couture';
const BILAN_INFO_HEADERS = ['Identifiant', 'Création', 'Catégorie', 'Type de matériel', 'Date d’achat', 'Modifié le', 'Version'];
function readBilanInfos(book) {
  const sheet = book.getSheetByName(BILAN_INFO_SHEET), result = new Map();
  if (!sheet || !sheet.getLastRow()) return result;
  const width = typeof sheet.getMaxColumns === 'function' && sheet.getMaxColumns() >= 8 ? 8 : 7;
  const rows = sheet.getRange(1, 1, sheet.getLastRow(), width).getDisplayValues();
  if (JSON.stringify(rows[0].slice(0, 7)) !== JSON.stringify(BILAN_INFO_HEADERS)) throw new Error('En-têtes de Infos bilan couture modifiés : vérifier cet onglet.');
  for (let i = 1; i < rows.length; i++) {
    const id = String(rows[i][0] || '');
    if (!id) continue;
    if (typeof trackingDate === 'function') rows[i][4] = trackingDate(rows[i][4]);
    if (result.has(id)) throw new Error('Identifiant dupliqué dans Infos bilan couture : ' + rows[i][1]);
    result.set(id, { row: i + 1, values: rows[i] });
  }
  return result;
}
function validateBilanPatch(data) {
  const patch = data.patch;
  if (!patch || !CoutureBilan.categories.includes(patch.category) ||
      !['Inconnu', 'Réutilisable', 'Consommable'].includes(patch.materialType) || typeof patch.date !== 'string')
    throw new Error('Informations du bilan invalides.');
  if (patch.date && (!/^\d{4}-\d{2}-\d{2}$/.test(patch.date) || !Number.isFinite(Date.parse(patch.date)) ||
      new Date(patch.date).toISOString().slice(0, 10) !== patch.date)) throw new Error('Date d’achat invalide.');
  if (typeof data.id !== 'string' || typeof data.metadataVersion !== 'string' || typeof data.sourceVersion !== 'string')
    throw new Error('Recharge le bilan avant de modifier une création.');
  return [patch.category, patch.category === 'Matériel' ? patch.materialType : 'Inconnu', patch.date];
}
function bilanUpdateResponse(data) {
  authorizeHistory(data);
  const metadata = validateBilanPatch(data), lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    // Relire sous verrou : ne jamais écrire un classement sur une ancienne ligne décalée.
    const book = SpreadsheetApp.openById(SHEET_ID);
    const source = book.getSheetByName('Bilan couture');
    if (!source || source.getLastRow() < 7) throw new Error('Bilan introuvable.');
    const rows = source.getRange(7, 1, source.getLastRow() - 6, 2).getDisplayValues();
    const values = source.getRange(7, 1, source.getLastRow() - 6, 2).getValues();
    if (CoutureBilan.normalize(rows[0][0]) !== 'creation' || !CoutureBilan.normalize(rows[0][1]).includes('cout')) throw new Error('En-têtes du bilan modifiés.');
    const occurrences = {}, matches = [];
    for (let i = 1; i < rows.length; i++) {
      const name = String(rows[i][0] || '').trim(); if (!name) continue;
      const normalized = CoutureBilan.normalize(name), occurrence = occurrences[normalized] = (occurrences[normalized] || 0) + 1;
      const id = encodeURIComponent(normalized) + ':' + occurrence;
      if (id === data.id) matches.push({ name, version: JSON.stringify([name, typeof values[i][1] === 'number' ? values[i][1] : rows[i][1]]) });
    }
    if (matches.length !== 1 || matches[0].version !== data.sourceVersion) throw new Error('La création a changé : actualise le bilan avant d’enregistrer.');
    const infos = readBilanInfos(book), existing = infos.get(data.id);
    const current = existing ? existing.values.slice(2, 5).map(String) : ['', '', ''];
    const version = JSON.stringify(metadata);
    if (JSON.stringify(current) !== version) {
      if (JSON.stringify(current) !== data.metadataVersion) throw new Error('Informations modifiées depuis un autre appareil : actualise le bilan.');
      let sheet = book.getSheetByName(BILAN_INFO_SHEET);
      if (!sheet) {
        sheet = book.insertSheet(BILAN_INFO_SHEET);
        sheet.getRange(1, 1, 1, 7).setValues([BILAN_INFO_HEADERS]);
        sheet.setFrozenRows(1);
        sheet.getRange(1, 1, 1, 7).setFontWeight('bold').setBackground('#f1e6f8');
      } else if (!sheet.getLastRow()) sheet.getRange(1, 1, 1, 7).setValues([BILAN_INFO_HEADERS]);
      const row = existing ? existing.row : sheet.getLastRow() + 1;
      const range = sheet.getRange(row, 1, 1, 7);
      range.setNumberFormat('@');
      const modifiedAt = new Date().toISOString();
      range.setValues([[data.id, literalText(matches[0].name), ...metadata, modifiedAt, version]]);
      trackBilanCorrection(book, data.id, metadata[0], metadata[2], modifiedAt);
      SpreadsheetApp.flush();
      // Vérifier les données réellement présentes avant de confirmer le succès.
      const saved = sheet.getRange(row, 1, 1, 7).getDisplayValues()[0];
      if (saved[0] !== data.id || JSON.stringify(saved.slice(2, 5)) !== version) throw new Error('Écriture non confirmée. Actualise avant de réessayer.');
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true, id: data.id, category: metadata[0], materialType: metadata[1], date: metadata[2] || null, metadataVersion: version, savedAt: new Date().toISOString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally { lock.releaseLock(); }
}
