var AtelierLibrary = (function () {
  const $ = id => document.getElementById(id), cacheKey = 'couture:library:v1', draftKey = 'couture:library-drafts:v1';
  let snapshot = null, drafts = {}, active = false, session = 0, loading = false, refreshTask = null;
  const openIds = new Set(), saving = new Set();
  const euro = cents => cents === null ? 'Prix à vérifier' : BilanCharts.euro(cents);
  function node(tag, value, cls) { const el = document.createElement(tag); if (value != null) el.textContent = value; if (cls) el.className = cls; return el; }
  function local(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (_) { return fallback; } }
  function store(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; } }
  function status(message) { $('libraryStatus').textContent = message; }
  function saveDrafts() { return store(draftKey, drafts); }
  function all() { return AtelierLibraryCore.join(snapshot?.outfits || [], snapshot?.records || []); }
  function signal() { if (typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') window.dispatchEvent(new CustomEvent('atelier:save-state')); }
  function changed(outfit) {
    if (!drafts[outfit.infoId]) drafts[outfit.infoId] = AtelierLibraryCore.draft(outfit);
    return drafts[outfit.infoId];
  }
  function mark(outfit) {
    const ok = saveDrafts();
    status(ok ? 'Modifications en brouillon. Enregistre la tenue quand tu as terminé.' : 'Stockage local indisponible : garde cette page ouverte jusqu’à l’enregistrement.');
    const amount = $('outfitAmount-' + outfit.infoId), save = $('outfitSave-' + outfit.infoId), total = $('outfitTotal-' + outfit.infoId),reset=$('outfitReset-'+outfit.infoId),badge=$('outfitDirty-'+outfit.infoId);
    const value = euro(AtelierLibraryCore.total(outfit, drafts[outfit.infoId]));
    if (amount) amount.textContent = value;
    if (total) total.textContent = value;
    if (save) { save.disabled = !CoutureHistory.isConnected(); save.textContent = 'Enregistrer les modifications'; }
    if(reset)reset.disabled=false;if(badge)badge.hidden=false;
  }
  function input(label, value, change, type='text', readonly=false) {
    const el = node(type === 'textarea' ? 'textarea' : 'input');
    if (type !== 'textarea') el.type = type;
    el.value = value || ''; el.setAttribute('aria-label', label); el.disabled = readonly;
    if (readonly) el.title = 'Cette cellule est calculée automatiquement.';
    el.addEventListener(type === 'date' ? 'change' : 'input', () => change(el.value)); return el;
  }
  function select(options, value, label, change) {
    const el = node('select'); el.setAttribute('aria-label', label);
    options.forEach(value => { const option = node('option', value); option.value = value; el.appendChild(option); }); el.value = value;
    el.addEventListener('change', () => change(el.value)); return el;
  }
  function detail(outfit, host) {
    const draft = drafts[outfit.infoId], current = draft || AtelierLibraryCore.draft(outfit), disabled = saving.has(outfit.infoId)||Boolean(draft?.confirmed);
    host.replaceChildren();
    const metadata = node('div', null, 'outfit-metadata');
    function field(label, control) { const wrap = node('label', label); control.disabled = disabled; wrap.appendChild(control); metadata.appendChild(wrap); }
    field('Catégorie', select(CoutureBilan.categories, current.patch.category, 'Catégorie de ' + outfit.name, value => { changed(outfit).patch.category = value; mark(outfit);detail(outfit,host); }));
    field('Date d’achat', input('Date d’achat de ' + outfit.name, current.patch.date, value => { changed(outfit).patch.date = value; mark(outfit); }, 'date'));
    if (current.patch.category === 'Matériel') field('Type de matériel', select(['Inconnu','Réutilisable','Consommable'], current.patch.materialType, 'Type de matériel', value => { changed(outfit).patch.materialType = value; mark(outfit); }));
    const stamps = node('p', null, 'outfit-stamps');
    const date = value => value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString('fr-FR') : 'non renseigné';
    stamps.textContent = 'Dates automatiques à l’enregistrement. Tu peux les corriger ci-dessus si tu saisis une fiche en retard.';
    function localTime(value){if(!value||!Number.isFinite(Date.parse(value)))return '';const d=new Date(value);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
    for(const [key,label]of [['createdAt','Date de création'],['modifiedAt','Dernière modification']]){
      field(label,input(label,localTime(current.dates?.[key]??outfit.info?.[key]),value=>{
        const change=changed(outfit);change.dateVersion=change.dateVersion||JSON.stringify([outfit.info?.createdAt||'',outfit.info?.modifiedAt||'']);change.dates=change.dates||{};change.dates[key]=value?new Date(value).toISOString():'';mark(outfit);
      },'datetime-local'));
    }
    const scroll = node('div', null, 'outfit-table-scroll'); scroll.tabIndex = 0; scroll.setAttribute('role','region'); scroll.setAttribute('aria-label','Articles de ' + outfit.name);
    const table = node('table', null, 'outfit-table'), thead = node('thead'), head = node('tr');
    const labels = ['Article','Référence','Largeur / taille (cm)','Longueur / quantité','Tarif','Prix payé','Note'];
    labels.forEach(label => head.appendChild(node('th',label))); thead.appendChild(head); table.appendChild(thead);
    const body = node('tbody');
    current.items.forEach((item,index) => {
      const tr = node('tr');
      [0,1,2,3,5,4,6].forEach((canonical,column) => {
        const cell = node('td'), note = canonical === 6;
        const control = input(labels[column] + ', article ' + (index + 1), note ? item.note : item.values[canonical], value => {
          const editing = changed(outfit).items[index];
          if (note) editing.note = value; else editing.values[canonical] = value;
          if (canonical === 3 || canonical === 5) {
            AtelierLibraryCore.recalculate(editing);
            if (tr.children[5]?.children[0]) tr.children[5].children[0].value = editing.values[4];
          }
          mark(outfit);
        }, note || canonical === 0 ? 'textarea' : 'text', disabled || Boolean(item.formulaColumns?.[canonical]));
        if ([2,3,4,5].includes(canonical)) control.inputMode = 'decimal';
        if (canonical === 4) control.className = 'paid-input';
        cell.appendChild(control); tr.appendChild(cell);
        if(canonical===0&&typeof AtelierMaterials!=='undefined'&&AtelierMaterials){
          const suggest=node('button','Retrouver la référence','text-button'),results=node('div',null,'material-inline');suggest.type='button';suggest.disabled=disabled;
          suggest.addEventListener('click',()=>AtelierMaterials.offer({name:control.value,reference:current.items[index].values[1],width:current.items[index].values[2]},item=>{
            const editing=changed(outfit).items[index];if(!editing.values[1].trim())editing.values[1]=item.reference;if(!editing.values[2].trim())editing.values[2]=item.width;mark(outfit);detail(outfit,host);
          },results));cell.append(suggest,results);
        }
        if(note&&item.row===null){const remove=node('button','Retirer ce nouvel article','text-button');remove.type='button';remove.disabled=disabled;remove.addEventListener('click',()=>{changed(outfit).items.splice(index,1);saveDrafts();detail(outfit,host);mark(outfit);});cell.appendChild(remove);}
      }); body.appendChild(tr);
    });
    table.appendChild(body); scroll.appendChild(table);
    const foot = node('div', null, 'outfit-footer'), total = node('strong', euro(AtelierLibraryCore.total(outfit,draft))); total.id = 'outfitTotal-' + outfit.infoId;
    const totalLabel = node('span','Total de la tenue'); totalLabel.appendChild(total); foot.appendChild(totalLabel);
    const actions = node('div', null, 'outfit-editor-actions');
    const add = node('button','＋ Ajouter un article','secondary-button'); add.type = 'button'; add.disabled = disabled;
    add.addEventListener('click',()=>{changed(outfit).items.push({row:null,values:['','','','','',''],note:'',formulaColumns:[]});saveDrafts();detail(outfit,host);mark(outfit);});
    const reset = node('button','Annuler les changements','text-button'); reset.type='button';reset.id='outfitReset-'+outfit.infoId;reset.disabled=disabled||!draft;
    reset.addEventListener('click',()=>{delete drafts[outfit.infoId];saveDrafts();render();status('Brouillon annulé. Le tableau enregistré est conservé.');});
    const save = node('button', draft?.confirmed?'Actualisation nécessaire':disabled ? 'Enregistrement…' : 'Enregistrer les modifications','primary-button');save.type='button';save.id='outfitSave-'+outfit.infoId;save.disabled=disabled||!draft||!CoutureHistory.isConnected();save.addEventListener('click',()=>saveOutfit(outfit));
    actions.append(add,reset,save);foot.appendChild(actions);
    host.append(metadata,stamps);
    if(typeof AtelierPhotos!=='undefined')AtelierPhotos.mount(host,outfit);
    host.append(scroll,foot);
    if(draft&&!draft.confirmed){
      const differences=AtelierLibraryCore.differences(outfit,draft),explanation=node('details',null,'draft-differences');
      explanation.appendChild(node('summary','Voir les '+differences.length+' différence(s) avec Sheets'));
      explanation.appendChild(node('p','Seuls les écarts ci-dessous empêchent de retirer le brouillon. Une position différente dans le classeur ne crée plus de nouvel article.'));
      const list=node('ul');for(const diff of differences)list.appendChild(node('li',diff.field+' — Sheets : '+(diff.saved||'vide')+' ; brouillon : '+(diff.draft||'vide')));explanation.appendChild(list);host.appendChild(explanation);
    }
    if (!CoutureHistory.isConnected()) host.appendChild(node('p','Copie hors connexion. Connecte-toi pour enregistrer tes modifications.','library-hint'));
  }
  function render() {
    const rows=all().filter(outfit=>!outfit.test), query=CoutureBilan.normalize($('librarySearch').value),cat=$('libraryCategory').value;
    const visible=rows.filter(outfit=>CoutureBilan.normalize(outfit.name).includes(query)&&(!cat||outfit.category===cat));
    if($('librarySort').value!=='order')visible.sort((a,b)=>((a.cents||0)-(b.cents||0))*($('librarySort').value==='desc'?-1:1));
    $('libraryCount').textContent=snapshot?rows.length+' création'+(rows.length>1?'s':'')+' dans ton atelier':'Tes tenues, rangées au même endroit.';
    $('librarySync').textContent=snapshot?'Dernière lecture : '+new Date(snapshot.syncedAt).toLocaleString('fr-FR'):'Tes tableaux apparaîtront ici après connexion.';
    $('libraryEmpty').hidden=visible.length>0;
    const list=$('outfitList');list.replaceChildren();
    visible.forEach(outfit=>{
      const accordion=node('details',null,'outfit-accordion');accordion.id='outfit-'+outfit.infoId;accordion.dataset.infoId=outfit.infoId;accordion.open=openIds.has(outfit.infoId);
      const summary=node('summary'),icon=node('span',outfit.category==='Matériel'?'✦':'✂','outfit-icon'),title=node('span',null,'outfit-title');
      title.append(node('strong',outfit.name),node('small',outfit.category+' · '+outfit.rows.length+' ligne'+(outfit.rows.length>1?'s':'')));
      const badge=node('span',drafts[outfit.infoId]?.confirmed?'Enregistré · lecture à actualiser':'Brouillon','outfit-dirty');badge.id='outfitDirty-'+outfit.infoId;badge.hidden=!drafts[outfit.infoId];title.appendChild(badge);
      const amount=node('span',euro(AtelierLibraryCore.total(outfit,drafts[outfit.infoId])),'outfit-amount');amount.id='outfitAmount-'+outfit.infoId;
      summary.append(icon,title,amount,node('span','⌄','outfit-chevron'));const host=node('div',null,'outfit-content');
      accordion.append(summary,host);accordion.addEventListener('toggle',()=>{if(accordion.open){openIds.add(outfit.infoId);if(!host.children.length)detail(outfit,host);}else openIds.delete(outfit.infoId);});
      if(accordion.open)detail(outfit,host);list.appendChild(accordion);
    });
  }
  function refresh(seed, force = false) {
    if(refreshTask)return force ? refreshTask.then(()=>refresh()) : refreshTask;
    refreshTask=load(seed).finally(()=>{refreshTask=null;});return refreshTask;
  }
  async function load(seed) {
    if(!CoutureHistory.isConnected()){status(snapshot?'Dernière copie locale affichée. Connecte-toi pour actualiser.':'Connecte-toi avec Google pour retrouver tes tenues privées.');return;}
    const epoch=session;loading=true;$('libraryReload').disabled=true;status('Ouverture de ton atelier…');
    try{
      const [history,bilan]=await Promise.all([seed?Promise.resolve({outfits:seed}):CoutureHistory.readOutfits(),CoutureHistory.readBilan()]);
      if(epoch!==session||!CoutureHistory.isConnected())return;
      if(!Array.isArray(history.outfits)||bilan.ok!==true||!Array.isArray(bilan.records))throw Error('Réponse inattendue du classeur.');
      snapshot={outfits:history.outfits,records:bilan.records,syncedAt:bilan.syncedAt};
      if(typeof AtelierMaterials!=='undefined'&&AtelierMaterials)AtelierMaterials.seed(history.outfits);
      const saved=new Map(all().map(outfit=>[outfit.infoId,outfit]));
      for(const[id,draft]of Object.entries(drafts))if(saved.has(id)&&(draft.confirmed||AtelierLibraryCore.matchesSaved(saved.get(id),draft)))delete drafts[id];saveDrafts();
      const stored=store(cacheKey,snapshot);render();status(stored?'Tes tenues sont à jour. Ouvre un tableau pour le consulter ou le modifier.':'Tenues actualisées. La copie hors ligne n’a pas pu être conservée.');return true;
    }catch(error){if(epoch===session)status('Actualisation non confirmée : '+error.message+(snapshot?' La dernière copie reste disponible.':''));return false;}
    finally{loading=false;$('libraryReload').disabled=false;}
  }
  async function saveOutfit(outfit) {
    const changes=drafts[outfit.infoId];if(!changes||saving.has(outfit.infoId))return;
    if(!CoutureHistory.isConnected()){status('Connecte-toi avant d’enregistrer.');return;}
    const payload=AtelierLibraryCore.payload(changes),signature=JSON.stringify(payload);
    if(changes.signature!==signature){changes.signature=signature;changes.requestId=crypto.randomUUID();saveDrafts();}
    const epoch=session;saving.add(outfit.infoId);render();signal();status('Enregistrement de « '+outfit.name+' »…');
    try{
      const result=await CoutureHistory.editOutfit({...payload,requestId:changes.requestId});
      if(epoch!==session||!CoutureHistory.isConnected())return;
      if(result.ok!==true)throw Error('Le serveur n’a pas confirmé la modification.');
      changes.confirmed=true;saveDrafts();
      // Une lecture démarrée avant l'enregistrement peut encore contenir l'ancienne fiche.
      if(refreshTask)await refreshTask;
      if(epoch!==session||!CoutureHistory.isConnected())return;
      const refreshed=await refresh();
      status((result.warning||'Modifications de « '+outfit.name+' » enregistrées dans Sheets.')+(refreshed?'':' La lecture à jour est indisponible : actualise avant de poursuivre.'));
      if(typeof CoutureDashboard!=='undefined')CoutureDashboard.afterSave();
    }catch(error){
      if(epoch===session&&CoutureHistory.isConnected()){
        const refreshed=await refresh(undefined,true);
        if(epoch!==session||!CoutureHistory.isConnected())return;
        if(refreshed&&!drafts[outfit.infoId]){
          status('Les modifications de « '+outfit.name+' » ont été retrouvées et vérifiées dans Sheets. Le brouillon a été retiré.');
          if(typeof CoutureDashboard!=='undefined')CoutureDashboard.afterSave();
        }else status('Enregistrement non confirmé : '+error.message+' Ton brouillon est conservé.');
      }
    }
    finally{saving.delete(outfit.infoId);if(epoch===session)render();signal();}
  }
  function connected(seed){$('atelierConnect').hidden=true;$('atelierDisconnect').hidden=false;$('libraryConnect').hidden=true;if(active)refresh(seed);}
  function ready(){$('atelierConnect').disabled=false;$('libraryConnect').disabled=false;$('bilanConnect').disabled=false;}
  function disconnected(){session++;snapshot=null;drafts={};openIds.clear();if(typeof AtelierPhotos!=='undefined')AtelierPhotos.clear();try{localStorage.removeItem(cacheKey);localStorage.removeItem(draftKey);}catch(_){}$('atelierConnect').hidden=false;$('atelierDisconnect').hidden=true;$('libraryConnect').hidden=false;render();status('Déconnecté. Les copies privées ont été effacées de cet appareil.');}
  function open(show){active=show;if(show){render();refresh();}}
  function focus(id){openIds.add(id);$('librarySearch').value='';$('libraryCategory').value='';if(typeof AtelierRouter!=='undefined')AtelierRouter.go('tenues');else open(true);render();$('outfit-'+id)?.scrollIntoView?.({block:'start',behavior:'smooth'});}
  for(const id of ['atelierConnect','libraryConnect'])$(id).addEventListener('click',()=>CoutureHistory.signIn());
  $('atelierDisconnect').addEventListener('click',()=>$('historyDisconnect').click());$('libraryReload').addEventListener('click',()=>refresh());
  for(const id of ['librarySearch','libraryCategory','librarySort'])$(id).addEventListener(id==='librarySearch'?'input':'change',render);
  snapshot=local(cacheKey,null);if(!Array.isArray(snapshot?.outfits)||!Array.isArray(snapshot?.records)||!Number.isFinite(Date.parse(snapshot?.syncedAt)))snapshot=null;
  if(snapshot?.outfits.some(row=>/^demo-/.test(row.id))){snapshot=null;try{localStorage.removeItem(cacheKey);}catch(_){}}
  drafts=local(draftKey,{});if(!drafts||Array.isArray(drafts)||typeof drafts!=='object')drafts={};
  return{open,connected,ready,disconnected,refresh,focus,saveDrafts,isSaving:()=>saving.size>0,afterSave:()=>refresh(undefined,true)};
})();
