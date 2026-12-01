const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class Element {
 constructor(){this.children=[];this.events={};this.style={};this.dataset={};this.hidden=false;this.value='';this.checked=false;this.disabled=false;}
 append(...elements){this.children.push(...elements);}appendChild(el){this.children.push(el);return el;}replaceChildren(...els){this.children=els;}addEventListener(type,fn){this.events[type]=fn;}setAttribute(key,value){this[key]=value;}click(){return this.events.click?.();}
}
(async()=>{
 const ids={};for(const match of fs.readFileSync('index.html','utf8').matchAll(/id="([^"]+)"/g))ids[match[1]]=new Element();
 const find=(el,id)=>el.id===id?el:el.children.map(child=>find(child,id)).find(Boolean);
 const get=id=>ids[id]||Object.values(ids).map(el=>find(el,id)).find(Boolean);
 const storage=new Map();let connected=true,writes=0,fail=false,readFail=false,lostReply=false,pending,release;
 const outfits=[{id:'outfit-1',version:'v1',name:'Robe',total:'90,38',rows:[{row:2,values:['Burlington','0007','150','250','90,38','9,99'],note:'À conserver',formulaColumns:[]}]}];
 const report={ok:true,syncedAt:'2026-11-28T09:00:00Z',records:[{id:'robe:1',name:'Robe',amount:'90,38',category:'Vêtements',metadataVersion:'["Vêtements","Inconnu",""]'}]};
 let payload;
 const ctx=vm.createContext({console,Date,Map,Set,Promise,Intl,crypto:{randomUUID:()=> '12345678-1234-1234-1234-123456789012'},document:{getElementById:get,createElement:()=>new Element(),createElementNS:()=>new Element()},window:{dispatchEvent(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},CoutureHistory:{isConnected:()=>connected,readOutfits:async()=>{if(fail||readFail)throw Error('réseau');if(pending)await pending;return{outfits:JSON.parse(JSON.stringify(outfits))};},readBilan:async()=>JSON.parse(JSON.stringify(report)),editOutfit:async p=>{writes++;payload=p;if(fail)throw Error('réseau');outfits[0].rows[0].values=p.items[0].values;outfits[0].version='v2';if(lostReply)throw Error('reponse perdue apres ecriture');return{ok:true};}}});
 for(const name of ['parser','history-core','bilan-core','bilan-charts','library-core','library'])vm.runInContext(fs.readFileSync('assets/js/'+name+'.js','utf8'),ctx);
 ctx.AtelierLibrary.open(true);await new Promise(setImmediate);
 assert.equal(ids.outfitList.children.length,1);const acc=ids.outfitList.children[0];acc.open=true;acc.events.toggle();
 const table=acc.children[1].children[2].children[0],body=table.children[1];
 const input=body.children[0].children[0].children[0];input.value='Burlington corrigé';input.events.input();
 assert.equal(writes,0,'Aucune écriture lors de la saisie');assert.ok(storage.has('couture:library-drafts:v1'));
 fail=true;await get('outfitSave-robe:1').click();assert.match(ids.libraryStatus.textContent,/non confirmé/);assert.ok(JSON.parse(storage.get('couture:library-drafts:v1'))['robe:1']);
 fail=false;await get('outfitSave-robe:1').click();assert.equal(writes,2);assert.equal(payload.items[0].values[0],'Burlington corrigé');assert.equal(payload.items[0].values[1],'0007');assert.equal(payload.items[0].note,'À conserver');assert.equal(payload.targetVersion,'v1');assert.deepEqual(JSON.parse(storage.get('couture:library-drafts:v1')),{});assert.match(ids.libraryStatus.textContent,/enregistrées dans Sheets/);
 const joined=ctx.AtelierLibraryCore.join(outfits,report.records)[0],draft=ctx.AtelierLibraryCore.draft(joined);draft.items[0].values[4]='100';assert.equal(ctx.AtelierLibraryCore.total(joined,draft),10000);
 const same=ctx.AtelierLibraryCore.draft(joined);same.items[0].row=999;same.items[0].values[2]='150.00';
 assert.equal(ctx.AtelierLibraryCore.matchesSaved(joined,same),true,'Un déplacement et un format numérique différent ne créent pas de faux brouillon');
 same.items[0].note='Correction non envoyée';assert.equal(ctx.AtelierLibraryCore.matchesSaved(joined,same),false,'Une vraie correction reste en brouillon');
 const old=ctx.AtelierLibraryCore.draft(joined);storage.set('couture:library-drafts:v1',JSON.stringify({'robe:1':old}));
 const moved=JSON.parse(JSON.stringify(joined));moved.rows[0].row+=100;
 assert.equal(ctx.AtelierLibraryCore.total(moved,old),joined.cents,'Un tri ne double jamais le total du brouillon');
 const formatted=JSON.parse(JSON.stringify(joined));formatted.cents=5848;formatted.rows[0].values[2]='150';formatted.rows[0].values[4]='58,48 €';formatted.info.date='2025-07-25';formatted.info.modifiedAt='2026-12-01T16:05:22.225Z';
 const legacy=ctx.AtelierLibraryCore.draft(joined);legacy.items[0].row=999;legacy.items[0].values[2]='1,5 m';legacy.items[0].values[4]='58.48';legacy.dateVersion=JSON.stringify(['','2026-11-30T10:00:00Z']);legacy.dates={modifiedAt:'2026-11-30T10:00:00.000Z'};
 assert.equal(ctx.AtelierLibraryCore.total(formatted,legacy),5848);assert.equal(ctx.AtelierLibraryCore.matchesSaved(formatted,legacy),true,'Formats, ancienne date automatique et date achat jamais modifiée ne créent pas un faux brouillon');
 legacy.items[0].values[4]='60';assert.equal(ctx.AtelierLibraryCore.matchesSaved(formatted,legacy),false);assert.equal(ctx.AtelierLibraryCore.total(formatted,legacy),6000);assert.equal(ctx.AtelierLibraryCore.differences(formatted,legacy).length,1,'Une vraie correction reste visible avec sa différence exacte');
 vm.runInContext(fs.readFileSync('assets/js/library.js','utf8'),ctx);ctx.AtelierLibrary.open(true);await new Promise(setImmediate);
 assert.deepEqual(JSON.parse(storage.get('couture:library-drafts:v1')),{},'Nettoyer les anciens brouillons identiques à Sheets après une lecture authentifiée');
 assert.equal(get('outfitDirty-robe:1').hidden,true);

 const again=ids.outfitList.children[0];again.open=true;again.events.toggle();
 const changedName=again.children[1].children[2].children[0].children[1].children[0].children[0].children[0];changedName.value='Burlington final';changedName.events.input();
 readFail=true;await get('outfitSave-robe:1').click();
 assert.match(get('outfitDirty-robe:1').textContent,/Enregistr/,'Une ecriture confirmee suivie dune panne de lecture nest pas un brouillon');
 assert.equal(get('outfitSave-robe:1').disabled,true,'Ne pas proposer un second envoi apres confirmation');
 readFail=false;await ctx.AtelierLibrary.refresh();assert.equal(get('outfitDirty-robe:1').hidden,true);
 const item={values:['','','','1,5 m','','9,99']};ctx.AtelierLibraryCore.recalculate(item);assert.equal(item.values[4],'14.99');item.formulaColumns=[false,false,false,false,true];item.values[4]='calculé';ctx.AtelierLibraryCore.recalculate(item);assert.equal(item.values[4],'calculé');


 const currentAcc=ids.outfitList.children[0];currentAcc.open=true;currentAcc.events.toggle();const recoveryInput=currentAcc.children[1].children[2].children[0].children[1].children[0].children[0].children[0];recoveryInput.value='Tissu deja enregistre';recoveryInput.events.input();lostReply=true;await get('outfitSave-robe:1').click();lostReply=false;assert.equal(get('outfitDirty-robe:1').hidden,true,'Une reponse perdue apres ecriture est confirmee par relecture');assert.match(ids.libraryStatus.textContent,/retrouv/);
 ctx.AtelierLibrary.open(false);let readsBefore=0;const realRead=ctx.CoutureHistory.readOutfits;ctx.CoutureHistory.readOutfits=async()=>{readsBefore++;return realRead();};
 await ctx.AtelierLibrary.afterSave();assert.equal(readsBefore,1,'Relire les tenues meme lorsque le scanner est affiche');
 pending=new Promise(resolve=>release=resolve);const early=ctx.AtelierLibrary.refresh();await new Promise(setImmediate);const beforeQueued=readsBefore;const queued=ctx.AtelierLibrary.afterSave();pending=null;release();await early;await queued;assert.equal(readsBefore,beforeQueued+1,'Une sauvegarde pendant une lecture provoque une nouvelle lecture apres celle deja en cours');
 pending=new Promise(resolve=>release=resolve);const waiting=ctx.AtelierLibrary.refresh();connected=false;ctx.AtelierLibrary.disconnected();release();await waiting;assert.equal(ids.outfitList.children.length,0);assert.equal(storage.has('couture:library:v1'),false);
 console.log('OK : accordéons éditables, brouillon sans envoi, reprise après erreur, sauvegarde authentifiée, références intactes, calculs et déconnexion pendant lecture.');
})().catch(error=>{console.error(error);process.exitCode=1;});
