const assert=require('node:assert/strict'),core=require('../assets/js/material-memory.js');
const catalogue=core.index([
 {name:'Cape',rows:[{values:['Burlington noir','222049','280','50','4.99','9.99']},{values:['Burlington violet','306456','150']}]},
 {name:'Jupe',rows:[{values:['Burlington noir','222049','280']},{values:['Guipure noire','554003','25 mm']}]},
 {name:'Autre variante',rows:[{values:['Burlington noir','AUTRE','150']}]}
]);
const options=core.suggest(catalogue,{name:'BURLINGTON NOIR',reference:'',width:''});
assert.equal(options.length,2,'Présenter les variantes sans choisir à la place de la personne');
assert.deepEqual(options.find(x=>x.reference==='222049').sources,['Cape','Jupe']);
assert.ok(options.every(x=>!Object.hasOwn(x,'prix')&&!Object.hasOwn(x,'prixUnitaire')&&!Object.hasOwn(x,'taille')),'Ne proposer ni prix ni quantité depuis un autre achat');
assert.equal(core.suggest(catalogue,{name:'Burlington noir',reference:'TICKET',width:''}).length,0,'Une référence déjà lue sur le ticket est prioritaire');
assert.equal(core.suggest(catalogue,{name:'Burlington violet',reference:'',width:''})[0].reference,'306456');
assert.equal(core.suggest(catalogue,{name:'Burlington uni noir',reference:'',width:''})[0].reference,'222049');
assert.equal(core.suggest(catalogue,{name:'Guipure noir',reference:'',width:''})[0].width,'2.5');
assert.equal(core.suggest(catalogue,{name:'Burlington noir',reference:'222049',width:'280'}).length,0);
console.log('OK : mémoire des tissus, variantes explicites, couleurs distinctes, références du ticket prioritaires et aucune reprise de prix.');
// Vérifier le choix explicite dans le formulaire, y compris une correction entre affichage et clic.
{
 const fs=require('node:fs'),vm=require('node:vm');
 class Element{constructor(){this.children=[];this.events={};this.textContent='';}append(...els){this.children.push(...els);}appendChild(el){this.children.push(el);return el;}replaceChildren(...els){this.children=els;}addEventListener(key,fn){this.events[key]=fn;}}
 const ids=Object.fromEntries(['findMaterials','materialStatus','materialSuggestions'].map(id=>[id,new Element()]));
 const row=new Element();row.children=['Burlington noir','','','50','9.99','4.99'].map(textContent=>Object.assign(new Element(),{textContent}));
 const body=Object.assign(new Element(),{querySelectorAll:()=>[row],contains:item=>item===row});row.dispatchEvent=()=>body.events.input?.();let saved=0;
 const ctx=vm.createContext({document:{getElementById:id=>ids[id],querySelector:()=>body,createElement:()=>new Element()},Event:class{},CoutureHistory:{isConnected:()=>true},CoutureDraft:{save:()=>saved++}});
 vm.runInContext(fs.readFileSync('assets/js/material-memory.js','utf8'),ctx);
 ctx.AtelierMaterials.seed([{name:'Cape',rows:[{values:['Burlington noir','222049','280']}]}]);
 assert.equal(row.children[1].textContent,'','Afficher une proposition ne complète rien automatiquement');
 const choose=ids.materialSuggestions.children[0].children[1].children[2];row.children[2].textContent='150';choose.events.click();
 assert.equal(row.children[1].textContent,'222049');assert.equal(row.children[2].textContent,'150','Préserver la largeur corrigée après affichage de la suggestion');
 assert.deepEqual(row.children.slice(3).map(c=>c.textContent),['50','9.99','4.99']);assert.equal(saved,1);
 ctx.AtelierMaterials.clear();assert.equal(ids.materialSuggestions.children.length,0);
}
