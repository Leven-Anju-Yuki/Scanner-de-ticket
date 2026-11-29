// Calculs purs du bilan, partagés avec Apps Script et testables sans réseau.
var CoutureBilan = (function () {
  const categories = ['Vêtements', 'Matériel', 'Accessoires et crochet', 'Rangement et organisation', 'À classer'];
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  function money(value) {
    if (value === null || value === undefined || String(value).trim() === '') return null;
    const text = String(value).replace(/[\s\u00a0\u202f€]/g, '').replace(',', '.');
    return /^-?\d+(?:\.\d+)?$/.test(text) && Number.isFinite(Number(text)) ? Math.round(Number(text) * 100) : null;
  }
  function category(name) {
    const text = normalize(name);
    if (/\b(pochettes?|rangement|organiseur|organisation|boites?)\b/.test(text)) return 'Rangement et organisation';
    if (/^materiel(?: autre)?$/.test(text)) return 'Matériel';
    if (/\b(crochet|accessoires?)\b/.test(text)) return 'Accessoires et crochet';
    if (/\b(robe|jupe|manteau|kimono|pantalon|short|bolero|hanbok)\b/.test(text)) return 'Vêtements';
    return 'À classer';
  }
  // Identifiants de lignes, jamais dédoublonnage par nom : deux créations peuvent se nommer pareil.
  function prepare(records, overrides = {}, includeTests = false) {
    const seen = new Set();
    return records.filter(row => row && row.id && !seen.has(row.id) && seen.add(row.id)).map(row => {
      const saved = overrides[row.id] || {};
      return { ...row, cents: money(row.amount), category: categories.includes(saved.category) ? saved.category : categories.includes(row.category) ? row.category : category(row.name),
        materialType: saved.materialType || row.materialType || 'Inconnu', date: Object.prototype.hasOwnProperty.call(saved, 'date') ? saved.date || null : row.date || null,
        test: /\btests?\b/i.test(normalize(row.name)) };
    }).filter(row => includeTests || !row.test);
  }
  function stats(rows) {
    const valid = rows.filter(row => row.cents !== null), creations = rows.filter(row => row.category !== 'Matériel');
    const clothes = valid.filter(row => row.category === 'Vêtements');
    const totals = Object.fromEntries(categories.map(cat => [cat, valid.filter(row => row.category === cat).reduce((n, row) => n + row.cents, 0)]));
    const ranked = creations.filter(row => row.cents !== null).slice().sort((a, b) => b.cents - a.cents);
    return { total: valid.reduce((n, row) => n + row.cents, 0), count: creations.length, garments: rows.filter(row => row.category === 'Vêtements').length,
      average: clothes.length ? Math.round(totals['Vêtements'] / clothes.length) : null, totals, highest: ranked[0] || null, lowest: ranked[ranked.length - 1] || null,
      missing: rows.length - valid.length, materialPerCreation: creations.length ? Math.round(totals['Matériel'] / creations.length) : null };
  }
  function filter(rows, query, cat, sort) {
    const result = rows.filter(row => normalize(row.name).includes(normalize(query)) && (!cat || row.category === cat));
    if (sort !== 'order') result.sort((a, b) => a.cents === null ? 1 : b.cents === null ? -1 : (a.cents - b.cents) * (sort === 'desc' ? -1 : 1));
    return result;
  }
  return { categories, normalize, money, category, prepare, stats, filter };
})();
if (typeof module !== 'undefined') module.exports = CoutureBilan;
