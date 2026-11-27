// Export Excel autonome : les noms sont des chaînes, jamais des formules exécutables.
var BilanExport = (function () {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  function xml(rows, syncedAt) {
    const cell = (value, type = 'String') => '<Cell><Data ss:Type="' + type + '">' + escape(value) + '</Data></Cell>';
    const total = rows.reduce((sum, row) => sum + (row.cents || 0), 0);
    const data = rows.map(row => '<Row>' + cell(row.name) + cell(row.category) + (row.cents === null ? cell('Prix manquant') : cell(row.cents / 100, 'Number')) + cell(row.date || '') + '</Row>').join('');
    return '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Bilan couture"><Table><Row>' + cell('Dernière lecture : ' + syncedAt) + '</Row><Row>' + ['Création', 'Catégorie', 'Coût (€)', 'Date'].map(v => cell(v)).join('') + '</Row>' + data + '<Row>' + cell('Total des lignes exportées') + cell('') + cell(total / 100, 'Number') + '</Row></Table></Worksheet></Workbook>';
  }
  // Archive ZIP sans compression : suffisant pour un bilan, sans dépendance réseau.
  function archive(files) {
    const encoder = new TextEncoder(), parts = [], directory = []; let offset = 0;
    function header(size) { const bytes = new Uint8Array(size); return { bytes, view: new DataView(bytes.buffer) }; }
    function crc(bytes) { let n = 0xffffffff; for (const byte of bytes) { n ^= byte; for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0); } return (n ^ 0xffffffff) >>> 0; }
    for (const [name, content] of Object.entries(files)) {
      const path = encoder.encode(name), data = encoder.encode(content), checksum = crc(data), local = header(30 + path.length), central = header(46 + path.length);
      local.view.setUint32(0, 0x04034b50, true); local.view.setUint16(4, 20, true); local.view.setUint32(14, checksum, true); local.view.setUint32(18, data.length, true); local.view.setUint32(22, data.length, true); local.view.setUint16(26, path.length, true); local.bytes.set(path, 30);
      central.view.setUint32(0, 0x02014b50, true); central.view.setUint16(4, 20, true); central.view.setUint16(6, 20, true); central.view.setUint32(16, checksum, true); central.view.setUint32(20, data.length, true); central.view.setUint32(24, data.length, true); central.view.setUint16(28, path.length, true); central.view.setUint32(42, offset, true); central.bytes.set(path, 46);
      parts.push(local.bytes, data); directory.push(central.bytes); offset += local.bytes.length + data.length;
    }
    const end = header(22), directorySize = directory.reduce((n, bytes) => n + bytes.length, 0);
    end.view.setUint32(0, 0x06054b50, true); end.view.setUint16(8, directory.length, true); end.view.setUint16(10, directory.length, true); end.view.setUint32(12, directorySize, true); end.view.setUint32(16, offset, true);
    const all = [...parts, ...directory, end.bytes], result = new Uint8Array(offset + directorySize + 22); let index = 0; for (const bytes of all) { result.set(bytes, index); index += bytes.length; } return result;
  }
  function xlsx(rows, syncedAt) {
    const table = [['Dernière lecture confirmée', syncedAt], ['Création', 'Catégorie', 'Coût (€)', 'Part des lignes exportées', 'Date']];
    const total = rows.reduce((n, row) => n + (row.cents || 0), 0);
    rows.forEach(row => table.push([row.name, row.category, row.cents === null ? 'Prix manquant' : row.cents / 100, row.cents === null || !total ? '' : row.cents / total, row.date || '']));
    table.push(['Total des lignes exportées', '', total / 100]);
    const sheet = '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + table.map((row, i) => '<row r="' + (i + 1) + '">' + row.map((value, col) => {
      const ref = String.fromCharCode(65 + col) + (i + 1);
      return typeof value === 'number' ? '<c r="' + ref + '"><v>' + value + '</v></c>' : '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + escape(value) + '</t></is></c>';
    }).join('') + '</row>').join('') + '</sheetData></worksheet>';
    return archive({
      '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
      '_rels/.rels': '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml': '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Bilan couture" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
      'xl/worksheets/sheet1.xml': sheet
    });
  }
  function download(rows, syncedAt) {
    const url = URL.createObjectURL(new Blob([xlsx(rows, syncedAt)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const link = document.createElement('a'); link.href = url; link.download = 'bilan-couture.xlsx'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return { xml, xlsx, download };
})();
if (typeof module !== 'undefined') module.exports = BilanExport;
