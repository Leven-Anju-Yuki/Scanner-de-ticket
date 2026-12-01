// Modèle de la collection : les montants réellement payés restent la référence.
var AtelierLibraryCore = (function () {
  function join(outfits, records) {
    const counts = {}, meta = new Map(records.map(row => [row.id, row]));
    return outfits.map(outfit => {
      const name = CoutureBilan.normalize(outfit.name), count = counts[name] = (counts[name] || 0) + 1;
      const id = encodeURIComponent(name) + ':' + count, info = meta.get(id);
      return { ...outfit, infoId: id, info: info || null, category: info?.category || CoutureBilan.category(outfit.name),
        cents: CoutureBilan.money(info?.amount ?? outfit.total), test: /\btests?\b/i.test(name) };
    });
  }
  function draft(outfit) {
    return { targetId: outfit.id, targetVersion: outfit.version, infoId: outfit.infoId, metadataVersion: outfit.info?.metadataVersion || JSON.stringify(['','','']),
      dateVersion: JSON.stringify([outfit.info?.createdAt || '',outfit.info?.modifiedAt || '']),
      patch: { category: outfit.category, materialType: outfit.info?.materialType || 'Inconnu', date: outfit.info?.date || '' },
      items: outfit.rows.map(row => ({ row: row.row, values: row.values.map(value => String(value ?? '')), note: String(row.note || ''), formulaColumns: row.formulaColumns || [] })) };
  }
  function total(outfit, changes) {
    if (!changes) return outfit.cents;
    let cents = outfit.cents || 0;
    for (const item of changes.items) {
      const old = outfit.rows.find(row => row.row === item.row);
      cents += (CoutureBilan.money(item.values[4]) || 0) - (old ? CoutureBilan.money(old.values[4]) || 0 : 0);
    }
    return cents;
  }
  function recalculate(item) {
    if (item.formulaColumns?.[4]) return;
    const amount = Couture.measure(item.values[3]), rate = CoutureBilan.money(item.values[5]);
    if (amount.value === '' || amount.kind === 'ambiguous' || rate === null || !Number.isFinite(Number(amount.value))) return;
    const length = amount.kind === 'length' || (amount.kind === 'unknown' && Number(amount.value) >= 50);
    item.values[4] = (Math.round(Number(amount.value) * (length ? 0.01 : 1) * rate) / 100).toFixed(2);
  }
  function payload(changes) {
    return { targetId: changes.targetId, targetVersion: changes.targetVersion, infoId: changes.infoId, metadataVersion: changes.metadataVersion,
      ...(changes.dates ? {dates:{...changes.dates},dateVersion:changes.dateVersion}:{}),
      patch: { ...changes.patch }, items: changes.items.map(({row, values, note}) => ({row, values: values.slice(), note})) };
  }
  // Une date ou un montant peut revenir de Sheets avec un autre format d'affichage.
  // Ne comparer que le contenu, sans dépendre des numéros de ligne après un tri.
  function matchesSaved(outfit, changes) {
    if (!changes || !Array.isArray(changes.items)) return false;
    const saved=draft(outfit);
    if (JSON.stringify(saved.patch)!==JSON.stringify(changes.patch)) return false;
    if(changes.dates && Object.entries(changes.dates).some(([key,value]) => (value||'')!==(outfit.info?.[key]||'')))return false;
    if(saved.items.length!==changes.items.length)return false;
    const text=value=>String(value??'').trim();
    const numeric=value=>{const s=text(value),n=Number(s.replace(',','.'));return s!==''&&Number.isFinite(n)?String(n):s;};
    return changes.items.every((item,i)=>text(item.note)===text(saved.items[i].note)&&item.values.every((value,col)=>(col>=2?numeric(value):text(value))===(col>=2?numeric(saved.items[i].values[col]):text(saved.items[i].values[col]))));
  }
  return { join, draft, total, recalculate, payload, matchesSaved };
})();
if (typeof module !== 'undefined') module.exports = AtelierLibraryCore;
