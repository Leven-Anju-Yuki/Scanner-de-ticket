const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const core = require('../assets/js/bilan-core.js'), exporter = require('../assets/js/bilan-export.js');
assert.ok(core.categories.includes('Rangement et organisation'));
for(const name of ['Pochette de rangement','Pochettes de rangement','Boîte à bobines','Organiseur couture'])assert.equal(core.category(name),'Rangement et organisation');
assert.equal(core.category('Crochet'),'Accessoires et crochet');assert.equal(core.category('Robe'),'Vêtements');assert.equal(core.category('Matériel'),'Matériel');
const storage=core.prepare([{id:'rangement',name:'Pochette de rangement',amount:'20,89'}]);assert.equal(storage[0].category,'Rangement et organisation');assert.equal(core.stats(storage).totals['Rangement et organisation'],2089);assert.equal(core.stats(storage).total,2089);assert.equal(core.stats(storage).totals['Accessoires et crochet'],0);
const source = [
  { id:'1',name:'Robe',amount:'60,36 €' }, { id:'2',name:'Matériel autre',amount:188.20 },
  { id:'3',name:'Crochet',amount:'13.50' }, { id:'4',name:'Projet mystérieux',amount:'' },
  { id:'5',name:'test scan',amount:90.38 }, { id:'6',name:'Robe',amount:'20.00' }
];
let rows = core.prepare([...source, source[0]]), stats = core.stats(rows);
assert.equal(rows.length,5,'Un ID répété est ignoré, deux créations homonymes sont conservées');
assert.equal(stats.total,28206); assert.equal(stats.count,4); assert.equal(stats.garments,2); assert.equal(stats.average,4018); assert.equal(stats.missing,1);
assert.equal(stats.totals['À classer'],0); assert.equal(rows.find(r=>r.id==='4').cents,null);
assert.equal(core.prepare(source,{},true).length,6); assert.equal(core.prepare(source,{'1':{category:'À classer'}})[0].category,'À classer');
assert.equal(core.money('1\u202f037,05 €'),103705); assert.equal(core.money('12.35'),1235); assert.equal(core.money('#REF!'),null); assert.equal(core.money(''),null); assert.equal(core.money(0),0);
assert.deepEqual(core.filter(rows,'robe','Vêtements','asc').map(r=>r.id),['6','1']);
assert.equal(core.stats([]).average,null); assert.equal(core.stats([]).materialPerCreation,null);
const bytes = Buffer.from(exporter.xlsx([{name:'=HYPERLINK("bad") & <x>',category:'À classer',cents:9038,date:null}], '2026-11-27T10:00:00Z'));
assert.equal(bytes.readUInt32LE(0),0x04034b50);let offset=0, entries={};
while(bytes.readUInt32LE(offset)===0x04034b50){const size=bytes.readUInt32LE(offset+18),nameLength=bytes.readUInt16LE(offset+26),extra=bytes.readUInt16LE(offset+28),name=bytes.subarray(offset+30,offset+30+nameLength).toString();const start=offset+30+nameLength+extra;entries[name]=bytes.subarray(start,start+size).toString();offset=start+size;}
assert.equal(Object.keys(entries).length,5); assert.match(entries['xl/worksheets/sheet1.xml'],/90.38/);assert.match(entries['xl/worksheets/sheet1.xml'],/t="inlineStr"/);assert.match(entries['xl/worksheets/sheet1.xml'],/&amp; &lt;x&gt;/); assert.doesNotMatch(entries['xl/worksheets/sheet1.xml'],/<f>/);
// Serveur : contrôle d'identité avant lecture, en-têtes vérifiés, jamais de mutation.
let opened=0, allowed=true;
const matrix=[['Bilan couture'],['Total',282.06],[],[],[],[],['Création','Coût (€)'],...source.filter(r=>r.id!=='5').map(r=>[r.name,r.amount])];
const ctx=vm.createContext({CoutureBilan:core,Couture:require('../assets/js/history-core.js'),SHEET_ID:'private',SHEET_NAME:'Feuille 1',Date,
 authorizeHistory(){if(!allowed)throw Error('Google refusé');},SpreadsheetApp:{openById(){opened++;return{getSheetByName:name=>name==='Bilan couture'?{getLastRow:()=>matrix.length,getLastColumn:()=>4,getRange:()=>({getValues:()=>matrix,getDisplayValues:()=>matrix.map(r=>r.map(String))})}:null};}},ContentService:{MimeType:{JSON:'json'},createTextOutput:value=>({value,setMimeType(){return this;}})}});
vm.runInContext(fs.readFileSync('google-apps-script/BilanInfo.gs','utf8'),ctx);
vm.runInContext(fs.readFileSync('google-apps-script/Bilan.gs','utf8'),ctx);
let result=JSON.parse(ctx.bilanResponse({}).value);assert.equal(result.records.length,5);assert.equal(result.schema,1);assert.equal(result.records[0].date,null);assert.ok(result.warnings.some(w=>w.includes('Prix')));
allowed=false;assert.throws(()=>ctx.bilanResponse({}),/Google/);assert.equal(opened,1);
allowed=true;matrix[6][0]='Mauvais en-tête';assert.throws(()=>ctx.bilanResponse({}),/En-têtes/);
assert.doesNotMatch(fs.readFileSync('google-apps-script/Bilan.gs','utf8'),/\.setValue|\.setFormula|\.appendRow|\.insertRow/);
console.log('OK : bilan en centimes, inconnus, prix manquants, tests exclus, homonymes préservés, catégories, export XLSX sécurisé et lecture authentifiée sans écriture.');
