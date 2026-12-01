const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class Element{
 constructor(){this.children=[];this.events={};this.style={};this.hidden=false;this.value='';this.checked=false;this.disabled=false;this.textContent='';}
 append(...els){this.children.push(...els);}appendChild(el){this.children.push(el);return el;}replaceChildren(...els){this.children=els;}addEventListener(type,fn){this.events[type]=fn;}setAttribute(key,value){this[key]=value;}click(){return this.events.click?.();}
}
(async()=>{
 const ids={};for(const id of fs.readFileSync('index.html','utf8').matchAll(/id="([^"]+)"/g))ids[id[1]]=new Element();
 ids.bilanSort.value='order';ids.bilanView.hidden=true;let connected=false,calls=0,fail=false,pending,release;
 const storage=new Map(), report={ok:true,schema:1,syncedAt:'2026-11-27T10:00:00Z',warnings:[],records:[{id:'robe:1',name:'Robe',amount:'90,38',sourceVersion:'["Robe","90,38"]',metadataVersion:'["","",""]'}]};
 let writes=0, writeFail=false;
 const ctx=vm.createContext({Date,Map,Set,Promise,Intl,document:{getElementById:id=>ids[id],createElement:()=>new Element(),createElementNS:()=>new Element()},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},window:{print(){}},CoutureHistory:{isConnected:()=>connected,signIn:()=>{connected=true;ctx.CoutureDashboard.connected();},updateBilan:async payload=>{writes++;if(writeFail)throw Error('réseau');return{ok:true,id:payload.id,...payload.patch,date:payload.patch.date||null,metadataVersion:JSON.stringify([payload.patch.category,payload.patch.materialType,payload.patch.date])};},readBilan:async()=>{calls++;if(fail)throw Error('réseau');if(pending)await pending;return JSON.parse(JSON.stringify(report));}}});
 for(const file of ['bilan-core','bilan-charts','bilan'])vm.runInContext(fs.readFileSync('assets/js/'+file+'.js','utf8'),ctx);
 await ids.showBilan.click();assert.match(ids.bilanStatus.textContent,/Connecte/);assert.equal(calls,0);assert.equal(ids.scannerView.hidden,true);
 await ids.bilanConnect.click();await new Promise(setImmediate);assert.equal(calls,1);assert.match(ids.bilanStatus.textContent,/actualisé/);assert.ok(storage.has('couture:bilan:v1'));assert.equal(ids.bilanRows.children.length,1);assert.equal(ids.bilanConnect.hidden,true);
 let opened='';ctx.AtelierLibrary={focus:id=>opened=id};
 const legend=ids.bilanDonut.children[0].children[1];await legend.children[0].click();assert.equal(ids.bilanCategoryDetail.hidden,false);assert.equal(ids.bilanCategory.value,'Vêtements');assert.match(ids.bilanCategoryDetail.children[0].textContent,/90/);const categoryList=ids.bilanCategoryDetail.children[2];assert.equal(categoryList.children.length,1);assert.equal(categoryList.children[0].children[0].children[0].textContent,'Robe');await categoryList.children[0].children[0].click();assert.equal(opened,'robe:1');assert.equal(writes,0,'Consulter le détail ne modifie pas Sheets');
 await ids.bilanCategoryDetail.children.at(-1).click();assert.equal(ids.bilanCategoryDetail.hidden,true);
 const part=ids.bilanDonut.children[0].children[0].children.find(el=>el.role==='button');assert.ok(part,'Les parts sont accessibles au clavier');part.events.keydown({key:'Enter',preventDefault(){}});assert.equal(ids.bilanCategoryDetail.hidden,false);await ids.bilanCategoryDetail.children.at(-1).click();
 let date=ids.bilanRows.children[0].children[4].children[0];date.value='2025-11-05';date.events.change();assert.equal(writes,0,'La saisie reste un brouillon, sans envoi automatique');
 assert.match(ids.bilanStatus.textContent,/brouillon/);writeFail=true;await ids.bilanRows.children[0].children[5].children[0].click();assert.match(ids.bilanStatus.textContent,/non confirmé/);assert.equal(ids.bilanRows.children[0].children[4].children[0].value,'2025-11-05');
 writeFail=false;await ids.bilanRows.children[0].children[5].children[0].click();assert.equal(writes,2);assert.match(ids.bilanStatus.textContent,/vérifiées dans Google Sheets/);assert.equal(JSON.parse(storage.get('couture:bilan:v1')).records[0].date,'2025-11-05');assert.deepEqual(JSON.parse(storage.get('couture:bilan:categories:v1')),{});
 ids.bilanSearch.value='absent';ids.bilanSearch.events.input();assert.equal(ids.bilanRows.children.length,0);ids.bilanSearch.value='';ids.bilanSearch.events.input();
 fail=true;await ids.bilanRefresh.click();assert.match(ids.bilanStatus.textContent,/non confirmée/);assert.equal(ids.bilanRows.children.length,1,'La panne conserve la copie précédente');fail=false;
 ctx.CoutureDashboard.afterSave();await new Promise(setImmediate);assert.equal(calls,3,'Une confirmation d’envoi provoque une nouvelle lecture');

 pending=new Promise(resolve=>release=resolve);const early=ids.bilanRefresh.click();await new Promise(setImmediate);const beforeQueued=calls;const queued=ctx.CoutureDashboard.afterSave();pending=null;release();await early;await queued;assert.equal(calls,beforeQueued+1,'Relire le bilan apres une sauvegarde survenue pendant sa lecture');
 pending=new Promise(resolve=>release=resolve);const waiting=ids.bilanRefresh.click();connected=false;ctx.CoutureDashboard.disconnected();release();await waiting;assert.equal(ids.bilanRows.children.length,0);assert.equal(storage.has('couture:bilan:v1'),false,'Aucune réponse tardive ni copie privée après déconnexion');
 console.log('OK : navigation, connexion, rendu, filtre, cache confirmé, échec réseau conservant la copie, actualisation après envoi et course déconnexion/réponse.');
})().catch(error=>{console.error(error);process.exitCode=1;});
