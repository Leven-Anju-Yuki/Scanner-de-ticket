var CoutureDashboard = (function () {
  const $ = id => document.getElementById(id), key = 'couture:bilan:v1', categoryKey = 'couture:bilan:categories:v1';
  let snapshot = null, overrides = {}, active = false, sequence = 0, loading = false;
  const saving = new Set();
  const euro = value => value === null ? 'Non disponible' : BilanCharts.euro(value);
  function text(tag, value, className) { const el = document.createElement(tag); el.textContent = value; if (className) el.className = className; return el; }
  function status(message) { $('bilanStatus').textContent = message; }
  function readLocal(name, fallback) { try { return JSON.parse(localStorage.getItem(name)) || fallback; } catch (_) { return fallback; } }
  function store(name, value) { try { localStorage.setItem(name, JSON.stringify(value)); return true; } catch (_) { return false; } }
  function records() { return CoutureBilan.prepare(snapshot?.records || [], overrides, false); }
  function visible() { return CoutureBilan.filter(records(), $('bilanSearch').value, $('bilanCategory').value, $('bilanSort').value); }
  function select(options, value, label, change) {
    const el = document.createElement('select'); el.setAttribute('aria-label', label);
    options.forEach(option => { const node = text('option', option); node.value = option; el.appendChild(node); }); el.value = value;
    el.addEventListener('change', () => change(el.value)); return el;
  }
  function changeCategory(row, field, value) {
    overrides[row.id] = { sourceVersion: row.sourceVersion, metadataVersion: row.metadataVersion, ...overrides[row.id], [field]: value };
    const saved = store(categoryKey, overrides); render();
    status(saved ? 'Modification en brouillon. Clique sur « Enregistrer dans Sheets » sur cette ligne pour la synchroniser.' : 'Brouillon temporaire : stockage local indisponible. Enregistre cette ligne dans Sheets pour le conserver.');
  }
  async function saveRow(row) {
    if (saving.has(row.id)) return;
    if (!CoutureHistory.isConnected()) { status('Connecte-toi avec Google avant d’enregistrer tes corrections dans Sheets.'); return; }
    const current = sequence, source = snapshot.records.find(item => item.id === row.id);
    if (!source || !source.sourceVersion || !source.metadataVersion) { status('Actualise le bilan avant d’enregistrer cette ligne.'); return; }
    const patch = { category: row.category, materialType: row.category === 'Matériel' ? row.materialType : 'Inconnu', date: row.date || '' };
    saving.add(row.id); render(); status('Enregistrement des informations de « ' + row.name + ' » dans Sheets…');
    try {
      const draft = overrides[row.id] || {};
      const result = await CoutureHistory.updateBilan({ id: row.id, sourceVersion: draft.sourceVersion || source.sourceVersion, metadataVersion: draft.metadataVersion || source.metadataVersion, patch });
      if (current !== sequence || !CoutureHistory.isConnected()) return;
      if (result.ok !== true || result.id !== row.id || result.category !== patch.category || result.materialType !== patch.materialType || (result.date || '') !== patch.date ||
          result.metadataVersion !== JSON.stringify([patch.category, patch.materialType, patch.date])) throw Error('Réponse serveur inattendue.');
      Object.assign(source, { category: result.category, materialType: result.materialType, date: result.date, metadataVersion: result.metadataVersion });
      delete overrides[row.id]; store(categoryKey, overrides); const cached = store(key, snapshot); render();
      status('Informations de « ' + row.name + ' » enregistrées et vérifiées dans Google Sheets.' + (cached ? '' : ' La copie hors ligne n’a pas pu être actualisée.'));
    } catch (error) { if (current === sequence) status('Enregistrement non confirmé : ' + error.message + '. Le brouillon reste disponible ; actualise avant de réessayer.'); }
    finally { saving.delete(row.id); if (current === sequence) render(); }
  }
  // Tous les montants sont calculés en centimes ; un prix absent reste absent.
  function render() {
    $('bilanCards').hidden = !snapshot;
    $('bilanChartGroup').hidden = !snapshot;
    $('bilanHighlights').hidden = !snapshot;
    $('bilanWelcome').hidden = Boolean(snapshot);
    const rows = records(), stats = CoutureBilan.stats(rows), filtered = visible();
    const cards = [ ['Budget de mon atelier', euro(stats.total)], ['Créations hors matériel', stats.count], ['Moyenne par vêtement classé', euro(stats.average)], ['Matériel', euro(stats.totals['Matériel'])] ];
    $('bilanCards').replaceChildren(...cards.map(([label, value]) => { const card = text('article', '', 'bilan-card'); card.append(text('span', label), text('strong', value)); return card; }));
    $('bilanHighlights').replaceChildren(...[
      ['Vêtements classés',stats.garments],['Accessoires & crochet',euro(stats.totals['Accessoires et crochet'])],
      ['Le plus grand projet',stats.highest ? stats.highest.name+' · '+euro(stats.highest.cents) : 'À découvrir'],
      ['Le plus petit budget',stats.lowest ? stats.lowest.name+' · '+euro(stats.lowest.cents) : 'À découvrir']
    ].map(([label,value])=>{const item=text('div','');item.append(text('span',label),text('strong',value));return item;}));
    const warnings = [...(snapshot?.warnings || [])];
    if (stats.missing) warnings.push(stats.missing + ' prix manquant(s), exclus des calculs monétaires.');
    if (rows.some(row => row.category === 'À classer')) warnings.push('Des créations restent à classer : les indicateurs par catégorie sont provisoires.');
    $('bilanWarnings').replaceChildren(...warnings.map(value => text('li', value)));
    $('bilanSync').textContent = snapshot ? 'Dernière lecture confirmée : ' + new Date(snapshot.syncedAt).toLocaleString('fr-FR') : 'Aucune donnée synchronisée';
    const selectCreation = row => { if(typeof AtelierLibrary!=='undefined')AtelierLibrary.focus(row.id); };
    const pickCategory=category=>{$('bilanCategory').value=category;render();if(category)$('bilanCategoryDetail').scrollIntoView?.({block:'nearest',behavior:'smooth'});};
    BilanCharts.donut($('bilanDonut'), stats.totals, { selected:$('bilanCategory').value, onSelect:pickCategory });
    const detail=$('bilanCategoryDetail'),category=$('bilanCategory').value;
    detail.replaceChildren();detail.hidden=!category;
    if(category){
      const items=rows.filter(row=>row.category===category),total=items.reduce((sum,row)=>sum+(row.cents||0),0);
      detail.append(text('h4',category+' · '+euro(total)),text('p',items.length+' fiche(s) dans cette catégorie. Ouvre une fiche pour consulter ou modifier son tableau.'));
      const list=document.createElement('ul');list.className='category-creations';
      items.forEach(row=>{const item=document.createElement('li'),button=text('button','');button.type='button';button.append(text('span',row.name),text('strong',euro(row.cents)),text('small','Ouvrir le tableau →'));button.addEventListener('click',()=>selectCreation(row));item.appendChild(button);list.appendChild(item);});detail.appendChild(list);
      if(!items.length)detail.appendChild(text('p','Aucune fiche dans cette catégorie.'));
      const close=text('button','Fermer le détail · toutes les catégories','text-button');close.type='button';close.addEventListener('click',()=>pickCategory(''));detail.appendChild(close);
    }
    BilanCharts.bars($('bilanTop'), rows.filter(r => r.category !== 'Matériel' && r.cents !== null).sort((a, b) => b.cents - a.cents).slice(0, 5), null, {onSelect:selectCreation});
    const valid = filtered.filter(r => r.cents !== null);
    BilanCharts.bars($('bilanCompare'), filtered, valid.length ? Math.round(valid.reduce((n, r) => n + r.cents, 0) / valid.length) : null, {onSelect:selectCreation});
    BilanCharts.cumulative($('bilanEvolution'), rows);
    const materials = rows.filter(r => r.category === 'Matériel');
    const groups = ['Réutilisable', 'Consommable', 'Inconnu'].map((name, index) => ({ name, id: 'material-' + index, cents: materials.filter(r => r.materialType === name).reduce((n, r) => n + (r.cents || 0), 0) }));
    BilanCharts.bars($('bilanMaterial'), groups);
    $('bilanAllocation').textContent = 'Matériel / création hors matériel : ' + euro(stats.materialPerCreation) + '. Répartition indicative, sans ajout aux dépenses. Le matériel non renseigné reste « Inconnu ».';
    $('bilanRows').replaceChildren(...filtered.map(row => {
      const tr = document.createElement('tr'); tr.append(text('td', row.name));
      const cat = document.createElement('td'); cat.appendChild(select(CoutureBilan.categories, row.category, 'Catégorie de ' + row.name, value => changeCategory(row, 'category', value)));
      if (row.category === 'Matériel') cat.appendChild(select(['Inconnu', 'Réutilisable', 'Consommable'], row.materialType, 'Type de matériel de ' + row.name, value => changeCategory(row, 'materialType', value)));
      const dateCell = document.createElement('td'), date = document.createElement('input'); date.type = 'date'; date.value = row.date || ''; date.setAttribute('aria-label', 'Date d’achat de ' + row.name);
      date.addEventListener('change', () => changeCategory(row, 'date', date.value)); dateCell.appendChild(date);
      const action = document.createElement('td'), save = text('button', saving.has(row.id) ? 'Enregistrement…' : 'Enregistrer dans Sheets'); save.type = 'button';
      save.disabled = saving.has(row.id) || !overrides[row.id] || !CoutureHistory.isConnected(); save.addEventListener('click', () => saveRow(row)); action.appendChild(save);
      if (overrides[row.id]) action.appendChild(text('small', 'Modifications non enregistrées', 'bilan-pending'));
      if (saving.has(row.id)) { date.disabled = true; for (const control of cat.children) control.disabled = true; }
      tr.append(cat, text('td', euro(row.cents)), text('td', row.cents !== null && stats.total ? (row.cents / stats.total * 100).toFixed(1) + ' %' : '—'), dateCell, action); return tr;
    }));
    $('bilanEmpty').hidden = filtered.length > 0;
    $('bilanExport').disabled = !snapshot; $('bilanPrint').disabled = !snapshot;
  }
  // Une réponse tardive ne peut pas réafficher les données après déconnexion.
  let refreshTask=null;
  function refresh(force=false) {
    if(refreshTask)return force===true ? refreshTask.then(()=>refresh()) : refreshTask;
    refreshTask=load().finally(()=>{refreshTask=null;});return refreshTask;
  }
  async function load() {
    if (!CoutureHistory.isConnected()) { status(snapshot ? 'Copie locale affichée. Connecte-toi pour actualiser.' : 'Connecte-toi avec Google pour charger ton bilan privé.'); return; }
    const current = ++sequence; loading = true; $('bilanRefresh').disabled = true; $('bilanView').setAttribute('aria-busy', 'true'); status('Lecture du bilan dans Google Sheets…');
    try {
      const result = await CoutureHistory.readBilan();
      if (current !== sequence || !CoutureHistory.isConnected()) return;
      if (result.ok !== true || result.schema !== 1 || !Array.isArray(result.records) || !Number.isFinite(Date.parse(result.syncedAt))) throw Error('Réponse du bilan invalide.');
      snapshot = result; const saved = store(key, result); render(); status(saved ? 'Bilan actualisé et disponible hors connexion sur cet appareil.' : 'Bilan actualisé. Stockage local indisponible : consultation hors ligne non conservée.');
    } catch (error) { if (current === sequence) status('Actualisation non confirmée : ' + error.message + (snapshot ? ' La dernière copie locale reste affichée.' : '')); }
    finally { loading = false; $('bilanRefresh').disabled = false; $('bilanView').setAttribute('aria-busy', 'false'); }
  }
  function open(show) {
    active = show; $('bilanView').hidden = !show; $('scannerView').hidden = show;
    $('showScanner').setAttribute('aria-current', show ? 'false' : 'page'); $('showBilan').setAttribute('aria-current', show ? 'page' : 'false');
    if (show) { render(); refresh(); }
  }
  function disconnected() {
    sequence++; snapshot = null; overrides = {}; try { localStorage.removeItem(key); localStorage.removeItem(categoryKey); } catch (_) {}
    $('bilanConnect').hidden = false; $('bilanDisconnect').hidden = true;
    render(); status('Déconnecté. Copie locale du bilan effacée de cet appareil.');
  }
  $('showBilan').addEventListener('click', () => {if(typeof AtelierRouter==='undefined')open(true);}); $('showScanner').addEventListener('click', () => {if(typeof AtelierRouter==='undefined')open(false);});
  $('bilanRefresh').addEventListener('click', refresh); $('bilanConnect').addEventListener('click', () => CoutureHistory.signIn());
  $('bilanDisconnect').addEventListener('click', () => document.getElementById('historyDisconnect').click());
  ['bilanSearch', 'bilanCategory', 'bilanSort'].forEach(id => $(id).addEventListener(id === 'bilanSearch' ? 'input' : 'change', render));
  $('bilanPrint').addEventListener('click', () => window.print());
  $('bilanExport').addEventListener('click', () => BilanExport.download(visible(), snapshot.syncedAt));
  snapshot = readLocal(key, null); if (!Array.isArray(snapshot?.records) || !Number.isFinite(Date.parse(snapshot?.syncedAt))) snapshot = null;
  if(snapshot?.records.some(row=>/de démonstration|test fictif/.test(row.name||''))){snapshot=null;try{localStorage.removeItem(key);}catch(_){}}
  overrides = readLocal(categoryKey, {});
  function connected() { $('bilanConnect').hidden = true; $('bilanDisconnect').hidden = false; if (active) refresh(); }
  // Appelé seulement après la confirmation « ok » du serveur d'enregistrement.
  function afterSave() { if (CoutureHistory.isConnected()) return refresh(true); else if (snapshot) status('Une tenue a été enregistrée : reconnecte-toi pour actualiser le bilan.'); }
  return { connected, disconnected, afterSave, open };
})();
