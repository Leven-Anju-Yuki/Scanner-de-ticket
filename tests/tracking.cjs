const assert=require('node:assert/strict'),fs=require('node:fs');
const {harness,sample}=require('./apps-script.cjs');
const h=harness(),payload={...sample,tenue:'Robe suivi',purchaseDates:['2025-11-05','2025-11-05']};
const block=h.context.appendOutfit(h.sheet,payload),first='2026-11-27T14:00:00.000Z';
h.context.trackSavedOutfit(h.sheet,block,payload,new Date(first));
const at=(column)=>h.tracking.get((block.start+1)+':'+column);
assert.equal(at(10).toISOString(),first);assert.equal(at(11),'');assert.equal(at(8),'Vêtements');assert.equal(at(9).toISOString().slice(0,10),'2025-11-05');
const metadata=h.infoSheet.getRange(2,1,1,8).getValues()[0];assert.equal(metadata[7],first);assert.equal(metadata[5],'');
const summaryRow=block.start+block.count;
assert.equal(h.cells[summaryRow-1][0],'Catégorie : Vêtements');
assert.equal(h.cells[summaryRow-1][2].toISOString().slice(0,10),'2025-11-05');
assert.ok(h.operations.some(op=>op.method==='setRowHeight'&&op.args[0]===summaryRow&&op.args[1]===28));
assert.equal(h.operations.filter(op=>op.method==='merge'&&op.range.row===summaryRow).length,3,'Une ligne de sept colonnes, avec trois paires fusionnées');
assert.ok(h.operations.some(op=>op.method==='hideColumns'&&op.args[0]===8&&op.args[1]===4));
const second='2026-11-28T15:20:00.000Z',third='2026-11-29T10:40:00.000Z';
h.context.trackSavedOutfit(h.sheet,block,{...payload,action:'merge'},new Date(second));assert.equal(at(10).toISOString(),first);assert.equal(at(11).toISOString(),second);
h.context.trackSavedOutfit(h.sheet,block,{...payload,action:'merge'},new Date(third));assert.equal(at(10).toISOString(),first);assert.equal(at(11).toISOString(),third);assert.equal(h.infoSheet.getLastRow(),2,'La dernière modification remplace la précédente, sans nouvelle ligne');
const replay=harness();assert.equal(replay.post(sample),'ok');const before=JSON.stringify([...replay.tracking]);assert.equal(replay.post(sample),'ok');assert.equal(JSON.stringify([...replay.tracking]),before,'Un envoi rejoué ne modifie aucun horodatage');
// Une fiche historique ne reçoit jamais une fausse date de premier envoi lors de sa modification.
const legacy=harness();legacy.context.trackSavedOutfit(legacy.sheet,{start:1},{...payload,action:'merge'},new Date(second));assert.equal(legacy.tracking.get('2:10'),'');assert.equal(legacy.tracking.get('2:11').toISOString(),second);
// Saisie manuelle dans le classeur : mêmes catégories, mêmes horodatages, premier envoi protégé.
h.context.LockService.getDocumentLock=()=>({tryLock:()=>true,releaseLock(){}});
h.context.Utilities.formatDate=(date)=>date.toISOString().slice(0,10);
h.tracking.set((block.start+1)+':8','Accessoires et crochet');
h.context.onEdit({source:h.book,range:{getSheet:()=>h.sheet,getRow:()=>block.start+1,getLastRow:()=>block.start+1}});
assert.equal(at(10).toISOString(),first);assert.equal(at(8),'Accessoires et crochet');assert.equal(h.infoSheet.getRange(2,3).getValues()[0][0],'Accessoires et crochet');
assert.notEqual(at(11).toISOString(),third);assert.equal(h.infoSheet.getRange(2,8).getValues()[0][0],first);
h.tracking.set((block.start+1)+':10',new Date('2030-01-01'));h.context.onEdit({source:h.book,range:{getSheet:()=>h.sheet,getRow:()=>block.start+1,getLastRow:()=>block.start+1}});assert.equal(at(10).toISOString(),first);
h.cells[summaryRow-1][0]='Catégorie : Matériel';h.context.onEdit({source:h.book,range:{getSheet:()=>h.sheet,getRow:()=>summaryRow,getLastRow:()=>summaryRow}});assert.equal(at(8),'Matériel','Le bandeau reste modifiable et synchronisé');assert.equal(at(10).toISOString(),first);
const occupied=harness([['Remarque à conserver','','','','','','Texte existant']]);occupied.context.trackSavedOutfit(occupied.sheet,{start:1},{...payload,action:'merge'},new Date(second));
assert.ok(occupied.cells.some(row=>row[0]==='Remarque à conserver'&&row[6]==='Texte existant'),'Une ligne occupée est décalée, jamais écrasée');
assert.doesNotMatch(fs.readFileSync('google-apps-script/Tracking.gs','utf8'),/UrlFetchApp|ScriptApp|openById/);
const correctedCreation='2026-10-25T09:00:00.000Z',correctedModification='2026-11-26T16:00:00.000Z';
h.cells[summaryRow-1][4]=new Date(correctedCreation);h.context.onEdit({source:h.book,range:{getSheet:()=>h.sheet,getRow:()=>summaryRow,getLastRow:()=>summaryRow,getColumn:()=>5,getLastColumn:()=>6}});assert.equal(at(10).toISOString(),correctedCreation);assert.equal(h.infoSheet.getRange(2,8).getValues()[0][0],correctedCreation);
h.cells[summaryRow-1][6]=new Date(correctedModification);h.context.onEdit({source:h.book,range:{getSheet:()=>h.sheet,getRow:()=>summaryRow,getLastRow:()=>summaryRow,getColumn:()=>7,getLastColumn:()=>7}});assert.equal(at(11).toISOString(),correctedModification);assert.equal(at(10).toISOString(),correctedCreation);
h.context.trackSavedOutfit(h.sheet,block,{...payload,action:'merge'},new Date(third));assert.equal(at(10).toISOString(),correctedCreation,'Un nouvel ajout conserve la date de création corrigée');assert.equal(at(11).toISOString(),third,'Le nouvel ajout reprend automatiquement la dernière date de modification');
console.log('OK : création et modification automatiques, corrections manuelles conservées, prochain ajout horodaté, dates de ticket distinctes et rejeu idempotent.');
for(const [input,expected]of [['1/5/2025','2025-05-01'],['01/05/25','2025-05-01'],['Achat : 1/5/2025','2025-05-01'],['1.5.2025','2025-05-01'],[45796.58333333,'2025-05-19'],[new Date('2025-05-19T12:00:00Z'),'2025-05-19'],['31/02/2025','']])assert.equal(h.context.trackingDate(input),expected);
function purchaseEdit(value,eventValue=value){h.cells[summaryRow-1][2]=value;h.context.onEdit({source:h.book,value:eventValue,range:{getSheet:()=>h.sheet,getRow:()=>summaryRow,getLastRow:()=>summaryRow,getColumn:()=>3,getLastColumn:()=>4}});}
purchaseEdit('1/5/2025');assert.equal(at(9).toISOString().slice(0,10),'2025-05-01');assert.equal(h.infoSheet.getRange(2,5).getValues()[0][0],'2025-05-01');assert.equal(at(10).toISOString(),correctedCreation);
purchaseEdit(new Date('2025-05-19T12:00:00Z'),'45796');assert.equal(at(9).toISOString().slice(0,10),'2025-05-19','Conserver la vraie date lue dans la cellule même si e.value est un numéro de série');
const modifiedBefore=at(11).toISOString();purchaseEdit('31/02/2025');assert.equal(h.cells[summaryRow-1][2],'31/02/2025','Une saisie non reconnue ne doit plus être effacée');assert.equal(at(11).toISOString(),modifiedBefore,'Ne pas annoncer une modification enregistrée pour une date invalide');assert.equal(h.infoSheet.getRange(2,5).getValues()[0][0],'2025-05-19');
purchaseEdit('');assert.equal(at(9),'','Un effacement volontaire reste possible');
const sortFunction=h.context.trackingTrySort;let sortEvents=0;h.context.trackingTrySort=()=>sortEvents++;
purchaseEdit('20/08/2025');assert.equal(sortEvents,1,'Valider une date dans le bandeau déclenche le tri');
purchaseEdit('31/02/2025');assert.equal(sortEvents,1,'Une date invalide ne déplace aucun tableau');h.context.trackingTrySort=sortFunction;
console.log('OK : dates françaises courtes, objets Date et numéros Sheets conservés ; date invalide laissée visible et effacement volontaire distinct.');

// Le tri manipule les segments complets, jamais des copies de valeurs.
{
 const t=harness().context;
 const original=[{name:'Recent',infoId:'recent:1',date:'2026-11-28',size:6},{name:'Sans date',infoId:'sans:1',date:'',size:4},{name:'Ancien',infoId:'ancien:1',date:'2025-05-19',size:5},{name:'Meme jour',infoId:'meme:1',date:'2025-05-19',size:4},{name:'Autre inconnu',infoId:'autre:1',date:'',size:4}];
 const native=original.flatMap((b,i)=>Array.from({length:b.size},(_,j)=>({owner:b.infoId,index:j,note:'note-'+i+'-'+j,formula:j===2?'=SUM(F1:F2)':'',merged:j===b.size-2,validation:j===b.size-2?'categorie':null,hidden:'date-'+i})));
 const identities=native.slice();let moves=0;
 function list(){let row=2;return original.map(b=>{const first=native.findIndex(x=>x.owner===b.infoId);return{...b,start:first+2,end:first+2+b.size-3};}).sort((a,b)=>a.start-b.start);}
 const sheet={getLastRow:()=>native.length+1,getMaxRows:()=>1000,getRange:(row,col,height=1)=>({row,col,height,getValues:()=>Array.from({length:height},()=>[''])}),moveRows(range,to){moves++;const data=native.splice(range.row-2,range.height);native.splice(to-2-(to>range.row?range.height:0),0,...data);}};
 let formula='=FILTER(\'Feuille 1\'!A2:A;INDIRECT("\'Feuille 1\'!F2:F")<>"")';
 const anchor={getFormula:()=>formula,setFormula:value=>{formula=value;}};
 const book={getSheetByName:name=>name==='Feuille 1'?sheet:name==='Bilan couture'?{getRange:()=>anchor}:null};
 t.trackingBlocks=()=>list();t.readBilanInfos=()=>new Map(original.map(b=>[b.infoId,{values:['','','','',b.date]}]));
 assert.equal(t.trackingSortByPurchase(book),2);
 assert.equal(formula,'=FILTER(INDIRECT("\'Feuille 1\'!A2:A");INDIRECT("\'Feuille 1\'!F2:F")<>"")','Ancrer les références sans imbriquer les INDIRECT existants');const anchored=formula;
 assert.deepEqual(list().map(b=>b.infoId),['ancien:1','meme:1','recent:1','sans:1','autre:1']);
 assert.equal(t.trackingSortByPurchase(book),0,'Un classeur ordonne ne subit aucun mouvement supplementaire');
 assert.equal(moves,2);assert.equal(new Set(native).size,identities.length);
 for(const row of identities)assert.ok(native.includes(row),'Chaque ligne garde ses notes, formule, fusion, validation et colonnes masquees');
 original.find(b=>b.infoId==='ancien:1').date='2027-01-01';assert.equal(t.trackingSortByPurchase(book),1,'Faire descendre une fiche en un seul déplacement');
 assert.equal(formula,anchored,'Un deuxième tri conserve la formule du bilan intacte');
 assert.deepEqual(list().map(b=>b.infoId),['meme:1','recent:1','ancien:1','sans:1','autre:1'],'Une date corrigee peut faire descendre une fiche');
 original.find(b=>b.infoId==='ancien:1').name='Recent';original.find(b=>b.infoId==='ancien:1').date='2024-01-01';
 const before=native.slice();assert.throws(()=>t.trackingSortByPurchase(book),/même nom/);assert.deepEqual(native,before,'Ne pas inverser des homonymes et leurs identifiants');
}
console.log('OK : tri stable par achat, fiches sans date en bas et deplacement des blocs entiers sans perte.');
{
 const imported=harness();let sorts=0;imported.context.trackingTrySort=()=>{sorts++;return 0;};
 const added=imported.context.appendOutfit(imported.sheet,payload);imported.context.trackSavedOutfit(imported.sheet,added,payload);
 assert.equal(sorts,1,'Un nouveau ticket enregistré déclenche lui aussi le tri des achats');
}
