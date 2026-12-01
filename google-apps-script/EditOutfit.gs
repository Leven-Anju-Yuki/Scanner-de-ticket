// Modifier une fiche existante sans recréer son tableau, effacer ses notes ni toucher à ses commentaires.
function editOutfitResponse(data) {
  authorizeHistory(data);
  if (typeof data.targetId !== 'string' || typeof data.targetVersion !== 'string' ||
      !/^[a-zA-Z0-9-]{16,80}$/.test(data.requestId || '') || !Array.isArray(data.items) || !data.items.length || data.items.length > 500)
    throw new Error('Fiche à modifier invalide.');
  const metadata = validateBilanPatch({ ...data, id: data.infoId, metadataVersion: data.metadataVersion, sourceVersion: data.targetVersion, patch: data.patch });
  const dates = data.dates || {};
  if(typeof dates!=='object'||Array.isArray(dates)||Object.keys(dates).some(key=>!['createdAt','modifiedAt'].includes(key))||Object.values(dates).some(value=>typeof value!=='string'||(value!==''&&(!/^\d{4}-\d{2}-\d{2}T/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString()!==value))))throw new Error('Date de suivi invalide.');
  for (const item of data.items) if (!item || !Array.isArray(item.values) || item.values.length !== 6 ||
      item.values.some(value => typeof value !== 'string' || value.length > 2000) || typeof item.note !== 'string' || item.note.length > 10000)
    throw new Error('Articles invalides.');
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const properties = PropertiesService.getScriptProperties(), receiptKey = 'edit:' + data.requestId;
    const fingerprint = historyHash(JSON.stringify({ targetId: data.targetId, version: data.targetVersion, items: data.items, infoId: data.infoId, metadataVersion: data.metadataVersion, patch: metadata, dates, dateVersion:data.dateVersion }));
    const saved = properties.getProperty(receiptKey);
    if (saved) {
      const receipt = JSON.parse(saved);
      if (receipt.hash !== fingerprint) throw new Error('Identifiant déjà utilisé pour une autre modification.');
      if (receipt.status === 'ok') return editOutfitOutput(receipt.savedAt);
      throw new Error('Modification précédente non confirmée : actualise la fiche avant de réessayer.');
    }
    const book = SpreadsheetApp.openById(SHEET_ID), sheet = book.getSheetByName(SHEET_NAME);
    const block = readOutfits(sheet).find(item => item.id === data.targetId);
    if (!block || block.version !== data.targetVersion) throw new Error('Ce tableau a changé depuis son ouverture. Actualise avant d’enregistrer.');
    const tracked = trackingBlocks(sheet).find(item => item.start === block.start);
    if (!tracked || tracked.infoId !== data.infoId) throw new Error('La tenue a changé : actualise la liste.');
    const info = readBilanInfos(book).get(data.infoId);
    const currentMeta = info ? info.values.slice(2, 5) : ['', '', ''];
    if (JSON.stringify(currentMeta) !== data.metadataVersion) throw new Error('Les informations ont changé depuis un autre appareil. Actualise avant d’enregistrer.');
    if(Object.keys(dates).length && JSON.stringify([trackingISO(info?.values[7]),trackingISO(info?.values[5])])!==data.dateVersion)throw new Error('Les dates ont changé depuis un autre appareil. Actualise avant d’enregistrer.');
    const existing = data.items.filter(item => item.row !== null), additions = data.items.filter(item => item.row === null);
    if (existing.length !== block.rows.length || existing.some((item, index) => item.row !== block.rows[index].row) ||
        data.items.some((item, index) => index < existing.length ? item.row === null : item.row !== null))
      throw new Error('Les lignes existantes doivent être conservées dans leur ordre pour préserver les notes et commentaires.');
    const columns = [1, 2, 3, 4, block.priceColumn, block.rateColumn], changes = [], newRows = [];
    let delta = 0;
    function editedValue(value, index) {
      if (index < 2) return literalText(value);
      if (!value.trim()) return '';
      if (index < 4) {
        const measure = Couture.measure(value);
        if (measure.kind === 'ambiguous' || !Number.isFinite(Number(measure.value)) || Number(measure.value) < 0) throw new Error('Mesure non comprise : utilise un nombre, cm, m ou mm.');
        return Number(measure.value);
      }
      const cents = CoutureBilan.money(value);
      if (cents === null) throw new Error('Prix invalide : utilise un nombre avec une virgule ou un point.');
      return cents / 100;
    }
    existing.forEach((item, index) => {
      const old = block.rows[index];
      item.values.forEach((value, field) => {
        if (value === String(old.values[field] ?? '')) return;
        if (sheet.getRange(item.row, columns[field]).getFormula()) throw new Error('Une cellule est calculée automatiquement. Modifie ses données sources pour préserver sa formule.');
        changes.push({ row: item.row, col: columns[field], value: editedValue(value, field) });
        if (field === 4) delta += (CoutureBilan.money(value) || 0) - (CoutureBilan.money(old.values[4]) || 0);
      });
      if (item.note !== String(old.note || '')) {
        if (sheet.getRange(item.row, 7).getFormula()) throw new Error('Cette note est calculée automatiquement et doit être conservée.');
        changes.push({ row: item.row, col: 7, value: literalText(item.note) });
      }
    });
    additions.forEach(item => {
      if (!item.values[0].trim()) throw new Error('Donne un nom au nouvel article.');
      const canonical = item.values.map(editedValue), row = [canonical[0], canonical[1], canonical[2], canonical[3], '', '', literalText(item.note)];
      row[block.priceColumn - 1] = canonical[4]; row[block.rateColumn - 1] = canonical[5];
      newRows.push(row); delta += CoutureBilan.money(item.values[4]) || 0;
    });
    const footer = sheet.getRange(block.end, block.priceColumn), formula = footer.getFormula();
    if (additions.length && formula && !/^=SUM\([A-Z]+\d+(?::[A-Z]+\d+)?\)$/i.test(formula)) throw new Error('Ce total utilise une formule personnalisée : l’ajout de lignes nécessite une vérification dans Sheets.');
    const oldTotal = CoutureBilan.money(footer.getDisplayValue());
    if (oldTotal === null) throw new Error('Le total de cette fiche est invalide : vérifie-le avant de modifier les articles.');
    const oldTracking = trackingFields(sheet, tracked), originalCreated = trackingISO(info?.values[7]) || trackingISO(oldTracking[2]);
    const created = Object.prototype.hasOwnProperty.call(dates,'createdAt') ? dates.createdAt : originalCreated;
    const metaChanged = JSON.stringify(metadata) !== JSON.stringify(currentMeta);
    const datesChanged=Object.keys(dates).some(key=>dates[key]!==trackingISO(info?.values[key==='createdAt'?7:5]));
    if (!changes.length && !additions.length && !metaChanged && !datesChanged) return editOutfitOutput(info?.values[5] || null);
    properties.setProperty(receiptKey, JSON.stringify({ hash: fingerprint, status: 'pending' }));
    // Toutes les vérifications précèdent les premières écritures. Les lignes existantes restent en place.
    if (newRows.length) sheet.insertRowsBefore(block.end, newRows.length);
    changes.forEach(change => {
      if (change.col === 2) sheet.getRange(change.row, 2).setNumberFormat('@');
      sheet.getRange(change.row, change.col).setValue(change.value);
    });
    if (newRows.length) {
      sheet.getRange(block.end, 1, newRows.length, 7).setValues(newRows);
      sheet.getRange(block.start + 1, 1, 1, 7).copyFormatToRange(sheet, 1, 7, block.end, block.end + newRows.length - 1);
      sheet.getRange(block.end, 2, newRows.length, 1).setNumberFormat('@');
    }
    const end = block.end + newRows.length, totalCell = sheet.getRange(end, block.priceColumn);
    if (formula && newRows.length) {
      const col = String.fromCharCode(64 + block.priceColumn);
      totalCell.setFormula('=SUM(' + col + (block.start + 1) + ':' + col + (end - 1) + ')');
    } else if (!formula) {
      SpreadsheetApp.flush();
      const oldPaid = block.rows.reduce((sum, item) => sum + (CoutureBilan.money(item.values[4]) || 0), 0);
      const newPaid = sheet.getRange(block.start + 1, block.priceColumn, end - block.start - 1, 1).getDisplayValues().reduce((sum, row) => sum + (CoutureBilan.money(row[0]) || 0), 0);
      if (newPaid !== oldPaid) totalCell.setValue((oldTotal + newPaid - oldPaid) / 100);
    }
    const at = Object.prototype.hasOwnProperty.call(dates,'modifiedAt') ? dates.modifiedAt : new Date().toISOString(), updated = { ...tracked, end };
    trackingWriteInfo(book, updated, { category: metadata[0], materialType: metadata[1], date: metadata[2], ...(Object.prototype.hasOwnProperty.call(dates,'createdAt')?{createdOverride:created}:{}) }, at, created);
    trackingWriteBlock(sheet, updated, { category: metadata[0], date: metadata[2], created, modified: at });
    trackingPositionCharts(book); SpreadsheetApp.flush();
    properties.setProperty(receiptKey, JSON.stringify({ hash: fingerprint, status: 'ok', savedAt: at }));
    if(metaChanged && metadata[2] !== String(info?.values[4] || '')) trackingTrySort(book);
    return editOutfitOutput(at);
  } finally { lock.releaseLock(); }
}
function editOutfitOutput(savedAt) {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, savedAt })).setMimeType(ContentService.MimeType.JSON);
}
