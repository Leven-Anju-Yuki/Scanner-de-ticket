// Suivi d'une fiche : l'heure vient du serveur, jamais du téléphone.
const TRACKING_HEADERS = ['Catégorie', 'Date d’achat', 'Premier envoi', 'Dernière modification'];
function trackingISO(value) {
  if (!value) return '';
  if (Object.prototype.toString.call(value) === '[object Date]') return Number.isFinite(value.getTime()) ? value.toISOString() : '';
  return /^\d{4}-\d{2}-\d{2}T/.test(String(value)) && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : '';
}
function trackingDate(value) {
  if (!value) return '';
  if (Object.prototype.toString.call(value) === '[object Date]') return Number.isFinite(value.getTime()) ? Utilities.formatDate(value, 'Europe/Paris', 'yyyy-MM-dd') : '';
  if(typeof value==='number')return Number.isFinite(value)&&value>=1&&value<=2958465?new Date((Math.floor(value)-25569)*86400000).toISOString().slice(0,10):'';
  let raw = String(value).trim().replace(/^achat\s*:\s*/i,'').trim();
  const french=raw.match(/^(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{2}|\d{4})$/);
  if(french){const year=french[3].length===2?String((Number(french[3])>=70?1900:2000)+Number(french[3])):french[3];raw=year+'-'+french[2].padStart(2,'0')+'-'+french[1].padStart(2,'0');}
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) && Number.isFinite(Date.parse(raw)) && new Date(raw).toISOString().slice(0, 10) === raw ? raw : '';
}
function trackingEditedStamp(value) {
  if(!value)return '';
  const iso=trackingISO(value);if(iso)return iso;
  const day=trackingDate(value);if(day)return new Date(day+'T12:00:00Z').toISOString();
  throw new Error('Date non comprise : utilise une date du calendrier ou une date ISO.');
}
function trackingBlocks(sheet) {
  if (!sheet.getLastRow()) return [];
  const counts = {};
  return Couture.blocks(sheet.getRange(1, 1, sheet.getLastRow(), 7).getDisplayValues()).filter(b => b.end).map(block => {
    const name = CoutureBilan.normalize(block.name), count = counts[name] = (counts[name] || 0) + 1;
    block.infoId = encodeURIComponent(name) + ':' + count;
    return block;
  });
}
function trackingInfoSheet(book) {
  let sheet = book.getSheetByName(BILAN_INFO_SHEET);
  if (!sheet) sheet = book.insertSheet(BILAN_INFO_SHEET);
  if (sheet.getMaxColumns() < 8) sheet.insertColumnsAfter(sheet.getMaxColumns(), 8 - sheet.getMaxColumns());
  if (!sheet.getLastRow()) sheet.getRange(1, 1, 1, 7).setValues([BILAN_INFO_HEADERS]);
  const createdHeader = sheet.getRange(1, 8).getDisplayValues()[0][0];
  if (createdHeader && createdHeader !== 'Premier envoi') throw new Error('La colonne H des informations contient déjà une autre donnée.');
  sheet.getRange(1, 8).setValue('Premier envoi');
  return sheet;
}
// Déplacer les lignes entières conserve les notes, les formules et les fusions du tableau.
// Les fiches sans date restent après les achats datés, dans leur ordre actuel.
function trackingSortByPurchase(book) {
  const sheet = book.getSheetByName(SHEET_NAME), blocks = trackingBlocks(sheet);
  if (blocks.length < 2) return 0;
  const infos = readBilanInfos(book), last = sheet.getLastRow();
  const nativeDates = sheet.getRange(1, 9, last, 1).getValues();
  const segments = blocks.map((block, index) => ({
    ...block, size: (blocks[index + 1]?.start || Math.min(sheet.getMaxRows() + 1, block.end + 3)) - block.start,
    date: infos.has(block.infoId) ? trackingDate(infos.get(block.infoId).values[4]) : trackingDate(nativeDates[block.start]?.[0]),
    order: index
  }));
  const wanted = segments.slice().sort((a,b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99') || a.order-b.order);
  // Les identifiants des homonymes dépendent de leur ordre : ne jamais les inverser.
  const occurrences = {};
  for (const block of wanted) {
    const key = CoutureBilan.normalize(block.name), previous = occurrences[key];
    if (previous !== undefined && previous > block.order) throw new Error('Deux créations portent le même nom. Donne-leur des noms distincts pour permettre le tri.');
    occurrences[key] = block.order;
  }
  if (wanted.every((block,i) => block === segments[i])) return 0;
  const bilan = book.getSheetByName('Bilan couture'), anchor = bilan?.getRange(8,1);
  const formula = anchor?.getFormula?.();
  // Les références ouvertes doivent rester ancrées quand Google déplace les premières lignes.
  if (formula) {
    const fixed = formula.replace(/"(?:[^"]|"")*"|'Feuille 1'!([A-G])\d+:\1/g, (match,col) => col ? 'INDIRECT("\'Feuille 1\'!'+col+'2:'+col+'")' : match);
    if (fixed !== formula) anchor.setFormula(fixed);
  }
  let destination = segments[0].start, moves = 0;
  for (let i=0;i<wanted.length;i++) {
    const later = wanted.indexOf(segments[i]);
    // Une seule date retardée : faire descendre sa fiche en un mouvement,
    // plutôt que faire remonter tous les tableaux qui la suivent.
    if(later>i && segments.slice(i+1,later+1).every((block,k)=>block===wanted[i+k])) {
      const current=segments[i], after=destination+segments.slice(i,later+1).reduce((sum,block)=>sum+block.size,0);
      sheet.moveRows(sheet.getRange(destination,1,current.size,1),after);
      segments.splice(i,1);segments.splice(later,0,current);moves++;
    }
    const index = segments.indexOf(wanted[i]);
    const source = destination + segments.slice(i,index).reduce((sum,block) => sum+block.size,0);
    if (index !== i) {
      sheet.moveRows(sheet.getRange(source,1,wanted[i].size,1),destination);
      segments.splice(index,1);segments.splice(i,0,wanted[i]);moves++;
    }
    destination += wanted[i].size;
  }
  return moves;
}
function trackingTrySort(book) {
  try { return trackingSortByPurchase(book); }
  catch(error) { console.error('Tri des achats : '+error.message);book.toast?.('La date est enregistrée, mais le tri reste à reprendre : '+error.message,'Ordre des achats',10);return 0; }
}
function trackingWriteInfo(book, block, fields, at, created) {
  const infos = readBilanInfos(book), old = infos.get(block.infoId);
  const sheet = trackingInfoSheet(book), row = old ? old.row : sheet.getLastRow() + 1;
  const materialType = fields.materialType || (old ? old.values[3] || 'Inconnu' : 'Inconnu');
  const original = Object.prototype.hasOwnProperty.call(fields,'createdOverride') ? trackingISO(fields.createdOverride) : old ? trackingISO(old.values[7]) || created || '' : created || '';
  const metadata = [fields.category, materialType, fields.date || ''];
  const values = [block.infoId, literalText(block.name), ...metadata, at || '', JSON.stringify(metadata), original];
  sheet.getRange(row, 1, 1, 8).setNumberFormat('@').setValues([values]);
  return original;
}
function trackingPositionCharts(book) {
  const sheet = book.getSheetByName('Bilan couture');
  if (!sheet || typeof sheet.getCharts !== 'function') return;
  const count = sheet.getRange(8, 1, Math.max(1, sheet.getLastRow() - 7), 1).getDisplayValues().filter(row => String(row[0]).trim()).length;
  // Le bilan conserve sa mise en forme : ne pas le reformater entièrement à chaque ticket.
  const first = Math.max(30, count + 12), offsets = [0, 20, 43, 73, 94];
  for (const chart of sheet.getCharts()) {
    const index = chart.getChartId() - 777300;
    if (index >= 0 && index < offsets.length) sheet.updateChart(chart.modify().setPosition(first + offsets[index], 1, 0, 0).build());
  }
}
function trackingFields(sheet, block) {
  if (sheet.getMaxColumns() < 11) sheet.insertColumnsAfter(sheet.getMaxColumns(), 11 - sheet.getMaxColumns());
  const header = sheet.getRange(block.start, 8, 1, 4).getDisplayValues()[0];
  if (header.some((value, i) => value && value !== TRACKING_HEADERS[i])) throw new Error('Informations déjà présentes à droite du tableau : vérifie les colonnes H à K.');
  return sheet.getRange(block.start + 1, 8, 1, 4).getValues()[0];
}
function trackingWriteBlock(sheet, block, fields) {
  sheet.getRange(block.start, 8, 1, 4).setValues([TRACKING_HEADERS]);
  const values = [fields.category, fields.date ? new Date(fields.date + 'T12:00:00Z') : '', fields.created ? new Date(fields.created) : '', fields.modified ? new Date(fields.modified) : ''];
  sheet.getRange(block.start + 1, 8, 1, 4).setValues([values]);
  sheet.getRange(block.start + 1, 9).setNumberFormat('dd/MM/yyyy');
  sheet.getRange(block.start + 1, 10, 1, 2).setNumberFormat('dd/MM/yyyy HH:mm:ss');
  sheet.hideColumns(8, 4); // Stockage technique : ne pas élargir le tableau visible.
  trackingWriteSummary(sheet, block, fields);
}
// Une seule ligne, sous le total, dans les sept colonnes d'origine.
function trackingWriteSummary(sheet, block, fields) {
  const row = block.end + 1;
  if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), row - sheet.getMaxRows());
  let range = sheet.getRange(row, 1, 1, 7);
  const previous = range.getDisplayValues()[0], notes = range.getNotes()[0];
  const ours = String(previous[0] || '').startsWith('Catégorie : ') && String(notes[0] || '').startsWith('couture:fiche-resume');
  if (!ours && (previous.some(Boolean) || notes.some(Boolean))) {
    // Ne jamais écraser une remarque ou le tableau suivant.
    sheet.insertRowsAfter(block.end, 1);
    range = sheet.getRange(row, 1, 1, 7);
  }
  const date = fields.date ? new Date(fields.date + 'T12:00:00Z') : 'Achat : —';
  const created = fields.created ? new Date(fields.created) : 'Envoyé : non renseigné';
  const modified = fields.modified ? new Date(fields.modified) : 'Modifié : —';
  range.setValues([['Catégorie : ' + fields.category, '', date, '', created, '', modified]]);
  for (const column of [1, 3, 5]) sheet.getRange(row, column, 1, 2).merge();
  range.setBackground('#fff8fc').setFontFamily('Segoe UI').setFontSize(10).setFontColor('#6b5268')
    .setFontWeight('normal').setVerticalAlignment('middle').setHorizontalAlignment('left').setWrap(false);
  sheet.getRange(row, 1).setNote('couture:fiche-resume — dates automatiques. Catégorie, achat, création (E) et modification (G) peuvent être corrigés manuellement.');
  sheet.getRange(row, 1, 1, 2).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(CoutureBilan.categories.map(category => 'Catégorie : ' + category), true).setAllowInvalid(false).build());
  sheet.getRange(row, 3, 1, 2).setNumberFormat('"Achat : "dd/MM/yyyy');
  sheet.getRange(row, 5, 1, 2).setNumberFormat('"Envoyé : "dd/MM/yy HH:mm');
  sheet.getRange(row, 7).setNumberFormat('"Modifié : "dd/MM/yy HH:mm');
  sheet.setRowHeight(row, 28);
  applyOutfitDesign(sheet, block);
}
// Appelé après un envoi ou une fusion validés. Le rejeu d'un requestId sort avant cet appel.
function trackSavedOutfit(sheet, result, data, now) {
  if (data.action === 'merge' && data.decisions?.length && data.decisions.every(item => item.action === 'skip')) return;
  const block = trackingBlocks(sheet).find(b => b.start === result.start);
  if (!block) throw new Error('Fiche introuvable pour son suivi.');
  const old = trackingFields(sheet, block), book = sheet.getParent(), info = readBilanInfos(book).get(block.infoId);
  const at = (now || new Date()).toISOString(), fresh = data.action !== 'merge';
  const category = info?.values[2] || old[0] || CoutureBilan.category(block.name);
  const dates = validatedPurchaseDates(data), unique = [...new Set(dates.filter(Boolean))];
  let date = info ? trackingDate(info.values[4]) : dates.length && dates.every(Boolean) && unique.length === 1 ? unique[0] : trackingDate(old[1]);
  if (!fresh && date && data.decisions) {
    const addedDates = dates.filter((value, i) => data.decisions[i]?.action !== 'skip');
    if (addedDates.some(value => value !== date)) date = ''; // Plusieurs jours / date manquante : pas de date unique trompeuse.
  }
  const created = trackingISO(info?.values[7]) || trackingISO(old[2]) || (fresh ? at : '');
  const modified = fresh ? '' : at;
  trackingWriteInfo(book, block, { category, date }, modified, created);
  trackingWriteBlock(sheet, block, { category, date, created, modified });
  trackingTrySort(book);
  trackingPositionCharts(book);
}
function trackBilanCorrection(book, id, category, date, now) {
  const sheet = book.getSheetByName(SHEET_NAME);
  if (!sheet) return;
  const block = trackingBlocks(sheet).find(b => b.infoId === id);
  if (!block) return;
  const old = trackingFields(sheet, block), info = readBilanInfos(book).get(id);
  trackingWriteBlock(sheet, block, { category, date, created: trackingISO(info?.values[7]) || trackingISO(old[2]), modified: now });
  trackingTrySort(book);
}
// Déclencheur simple dans le projet lié au classeur : changements manuels, collages compris.
// Les écritures du script ne relancent pas onEdit. Aucun appel réseau ni nouveau droit Google.
function onEdit(e) {
  if (!e?.range || !e.source || e.source.getId() !== SHEET_ID) return;
  const sheet = e.range.getSheet(), name = sheet.getName();
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(15000)) throw new Error('Une autre modification est en cours : réessaie.');
  try {
    const now = new Date().toISOString();let purchaseChanged=false;
    const firstColumn=e.range.getColumn?.()||0,lastColumn=e.range.getLastColumn?.()||0;
    const touches=column=>firstColumn>0&&firstColumn<=column&&lastColumn>=column;
    if (name === SHEET_NAME) {
      const blocks = trackingBlocks(sheet).filter(b => b.start <= e.range.getLastRow() && b.end + 1 >= e.range.getRow());
      for (const block of blocks.slice().reverse()) {
        const old = trackingFields(sheet, block), info = readBilanInfos(e.source).get(block.infoId);
        const inSummary = e.range.getRow() <= block.end + 1 && e.range.getLastRow() >= block.end + 1;
        const summary = inSummary ? sheet.getRange(block.end + 1, 1, 1, 7).getValues()[0] : null;
        const categoryInput = summary ? String(summary[0]).replace(/^Catégorie\s*:\s*/i, '') : old[0];
        const category = CoutureBilan.categories.includes(categoryInput) ? categoryInput : info?.values[2] || CoutureBilan.category(block.name);
        const purchaseEdited=inSummary&&firstColumn<=4&&lastColumn>=3;
        let purchaseInput=summary?summary[2]:old[1];
        if(purchaseEdited&&!trackingDate(purchaseInput)&&typeof e.value==='string')purchaseInput=e.value;
        const date = trackingDate(purchaseInput);
        // Une date non comprise reste visible ; ne jamais la remplacer silencieusement par du vide.
        const placeholder=/^(?:Achat\s*:\s*)?[—–-]?$/.test(String(purchaseInput??'').trim());
        if(purchaseInput&&!date&&!placeholder){e.source.toast?.('Date d’achat non reconnue. Saisis par exemple 01/05/2025. Ta saisie a été conservée.','Date d’achat',8);continue;}
        const creationEdited=inSummary&&touches(5), modificationEdited=inSummary&&touches(7);
        const created = creationEdited ? trackingEditedStamp(summary[4]) : trackingISO(info?.values[7]) || trackingISO(old[2]);
        const modified = modificationEdited ? trackingEditedStamp(summary[6]) : now;
        trackingWriteInfo(e.source, block, { category, date, ...(creationEdited?{createdOverride:created}:{}) }, modified, created);
        trackingWriteBlock(sheet, block, { category, date, created, modified });
        if(purchaseEdited || touches(9))purchaseChanged=true;
      }
    } else if (name === BILAN_INFO_SHEET && e.range.getLastRow() > 1 && firstColumn <= 8 && lastColumn >= 3) {
      const infos = readBilanInfos(e.source);
      for (const [id, info] of infos) {
        if (info.row < e.range.getRow() || info.row > e.range.getLastRow()) continue;
        const metadata = info.values.slice(2, 5);
        if (!CoutureBilan.categories.includes(metadata[0])) continue;
        if(touches(5)){const input=sheet.getRange(info.row,5).getValues()[0][0];if(input&&!trackingDate(input)){e.source.toast?.('Date d’achat non reconnue : ta saisie reste conservée.','Date d’achat',8);continue;}}
        const modified=touches(6)?trackingEditedStamp(sheet.getRange(info.row,6).getValues()[0][0]):now;
        const created=touches(8)?trackingEditedStamp(sheet.getRange(info.row,8).getValues()[0][0]):trackingISO(info.values[7]);
        sheet.getRange(info.row, 6, 1, 2).setNumberFormat('@').setValues([[modified, JSON.stringify(metadata)]]);
        sheet.getRange(info.row,8).setNumberFormat('@').setValue(created);
        const sourceSheet=e.source.getSheetByName(SHEET_NAME),block=trackingBlocks(sourceSheet).find(b=>b.infoId===id);
        if(block)trackingWriteBlock(sourceSheet,block,{category:metadata[0],date:trackingDate(metadata[2]),created,modified});
        if(touches(5))purchaseChanged=true;
      }
    }
    if(purchaseChanged)trackingTrySort(e.source);
    // Le placement des graphiques ne doit jamais empêcher le tri des fiches.
    try { trackingPositionCharts(e.source); } catch(error) { console.error('Placement des graphiques : '+error.message); }
  } finally { lock.releaseLock(); }
}
