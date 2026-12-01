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
    const existing=changes.items.filter(item=>item.row!==null);
    if(existing.length!==outfit.rows.length)return null;
    // Le tri change les numéros de ligne : comparer les sommes des articles, pas leurs positions.
    const before=outfit.rows.reduce((sum,item)=>sum+(CoutureBilan.money(item.values[4])||0),0);
    const after=changes.items.reduce((sum,item)=>sum+(CoutureBilan.money(item.values[4])||0),0);
    return (outfit.cents||0)-before+after;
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
  function differences(outfit, changes) {
    if (!changes || !Array.isArray(changes.items)) return [{field:'Contenu du brouillon',saved:'',draft:'À vérifier'}];
    const result=[];
    const saved=draft(outfit);
    let initial=[];try{initial=JSON.parse(changes.metadataVersion||'[]');}catch(_){}
    const keys=['category','materialType','date'];
    keys.forEach((key,i)=>{
      const desired=changes.patch?.[key]||'',before=initial[i]??null;
      // Une valeur jamais modifiée dans le brouillon ne doit pas annuler une correction plus récente de Sheets.
      if(desired!==before && desired!==(saved.patch[key]||''))result.push({field:['Catégorie','Type de matériel','Date d’achat'][i],saved:saved.patch[key]||'',draft:desired});
    });
    let initialDates=[];try{initialDates=JSON.parse(changes.dateVersion||'[]');}catch(_){}
    const stamp=value=>value&&Number.isFinite(Date.parse(value))?Math.floor(Date.parse(value)/60000):String(value||'');
    if(changes.dates)Object.entries(changes.dates).forEach(([key,value])=>{
      const desired=stamp(value),before=stamp(initialDates[key==='createdAt'?0:1]);
      if(desired!==before&&desired!==stamp(outfit.info?.[key]))result.push({field:key==='createdAt'?'Date de création':'Dernière modification',saved:outfit.info?.[key]||'',draft:value});
    });
    if(saved.items.length!==changes.items.length){result.push({field:'Nombre d’articles',saved:String(saved.items.length),draft:String(changes.items.length)});return result;}
    const text=value=>String(value??'').trim();
    const canonical=(value,col)=>{
      const s=text(value).replace(/\u00a0|\u202f/g,' ');
      if(!s)return '';
      if(col>=4){const cents=CoutureBilan.money(s);return cents===null?s:'prix:'+cents;}
      if(col>=2){const measure=Couture.measure(s);return measure.kind==='ambiguous'?s:'mesure:'+measure.value;}
      return s;
    };
    const labels=['Nom','Référence','Largeur / taille','Longueur / quantité','Prix payé','Tarif'];
    changes.items.forEach((item,i)=>{
      if(text(item.note)!==text(saved.items[i].note))result.push({field:'Article '+(i+1)+' · Note',saved:saved.items[i].note,draft:item.note});
      item.values.forEach((value,col)=>{if(canonical(value,col)!==canonical(saved.items[i].values[col],col))result.push({field:'Article '+(i+1)+' · '+labels[col],saved:saved.items[i].values[col],draft:value});});
    });
    return result;
  }
  function matchesSaved(outfit,changes){return differences(outfit,changes).length===0;}
  return { join, draft, total, recalculate, payload, matchesSaved, differences };
})();
if (typeof module !== 'undefined') module.exports = AtelierLibraryCore;
