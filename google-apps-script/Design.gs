// Un cadre continu réunit le titre, les articles, le total et les informations de suivi.
// Cette fonction ne change aucune valeur, formule, note ni date.
function applyOutfitDesign(sheet, block) {
  const frame = '#c975bb', line = '#eadce8', ink = '#51364f';
  const summary = block.end + 1, spacer = summary + 1;
  if (spacer > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), spacer - sheet.getMaxRows());
  const gap = sheet.getRange(spacer, 1, 1, 7);
  if (gap.getDisplayValues()[0].some(Boolean) || gap.getNotes()[0].some(Boolean)) sheet.insertRowsAfter(summary, 1);
  const full = sheet.getRange(block.start, 1, summary - block.start + 1, 7);
  full.setBorder(false, false, false, false, false, false)
    .setFontFamily('Segoe UI').setFontSize(11).setFontColor(ink).setFontWeight('normal').setVerticalAlignment('middle');
  const header = sheet.getRange(block.start, 1, 1, 7);
  header.setBackground('#f4e2ef').setFontWeight('bold').setFontSize(10).setFontColor('#71376b')
    .setHorizontalAlignment('center').setWrap(true);
  header.setBorder(null, null, true, null, null, null, frame, SpreadsheetApp.BorderStyle.SOLID);
  sheet.getRange(block.start, 1).setFontFamily('Lily Script One').setFontSize(16).setFontColor('#b748a9');
  sheet.setRowHeight(block.start, 76);
  const count = block.end - block.start - 1;
  if (count > 0) {
    const body = sheet.getRange(block.start + 1, 1, count, 7);
    body.setBackgrounds(Array.from({ length: count }, (_, i) => Array(7).fill(i % 2 ? '#fcf8fd' : '#ffffff')))
      .setWrap(true).setBorder(null, null, null, null, true, true, line, SpreadsheetApp.BorderStyle.SOLID);
    sheet.getRange(block.start + 1, 1, count, 1).setFontFamily('Dancing Script').setFontSize(13).setHorizontalAlignment('left');
    sheet.getRange(block.start + 1, 2, count, 1).setFontColor('#746277').setHorizontalAlignment('left');
    sheet.getRange(block.start + 1, 3, count, 4).setHorizontalAlignment('right');
    sheet.getRange(block.start + 1, 7, count, 1).setFontFamily('Dancing Script').setFontSize(12).setHorizontalAlignment('left');
    sheet.getRange(block.start + 1, block.priceColumn, count, 1).setFontColor('#873e7c').setFontWeight('bold');
    sheet.autoResizeRows(block.start + 1, count);
  }
  sheet.getRange(block.end, 1, 1, 7).setBackground('#f3e9f8').setFontWeight('bold').setFontColor('#71376b')
    .setBorder(true, null, false, null, false, false, frame, SpreadsheetApp.BorderStyle.SOLID);
  sheet.getRange(block.end, block.priceColumn).setFontSize(13).setNumberFormat('0.00" €"');
  sheet.setRowHeight(block.end, 34);
  sheet.getRange(summary, 1, 1, 7).setBackground('#f3e9f8').setFontSize(10).setFontWeight('normal')
    .setFontColor('#705568').setWrap(false).setHorizontalAlignment('left');
  sheet.setRowHeight(summary, 28);
  // Les bordures horizontales sont partagées avec les lignes voisines : ne pas effacer
  // le bas de cette fiche ni le haut de la suivante en nettoyant l'espace blanc.
  sheet.getRange(spacer, 1, 1, 7).setBackground('#ffffff').setBorder(null, false, null, false, false, false);
  sheet.setRowHeight(spacer, 18);
  full.setBorder(true, true, true, true, null, null, frame, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
}
function applyBilanDesign(sheet, count) {
  const frame = '#c975bb', line = '#eadce8';
  sheet.getRange(1, 1).setFontFamily('Lily Script One').setFontSize(24).setFontColor('#b748a9');
  sheet.setRowHeight(1, 54);
  sheet.getRange(2, 1, 4, 2).setFontFamily('Segoe UI').setFontSize(11).setFontColor('#51364f');
  sheet.getRange(2, 2, 4, 1).setFontWeight('bold').setFontSize(12);
  sheet.getRange(7, 1, 1, 6).setBackground('#f4e2ef').setFontFamily('Segoe UI').setFontSize(10)
    .setFontColor('#71376b').setFontWeight('bold').setWrap(true).setVerticalAlignment('middle');
  sheet.setRowHeight(7, 42);
  if (count > 0) {
    sheet.getRange(8, 1, count, 6).setFontFamily('Segoe UI').setFontSize(11).setFontColor('#51364f')
      .setBackgrounds(Array.from({ length: count }, (_, i) => Array(6).fill(i % 2 ? '#fcf8fd' : '#ffffff')))
      .setBorder(null, null, null, null, false, true, line, SpreadsheetApp.BorderStyle.SOLID);
    sheet.getRange(8, 1, count, 1).setFontFamily('Dancing Script').setFontSize(13);
    sheet.getRange(8, 2, count, 1).setFontWeight('bold').setFontColor('#873e7c');
    sheet.autoResizeRows(8, count);
  }
  sheet.getRange(7, 1, count + 1, 6).setBorder(true, true, true, true, null, null, frame, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
}
