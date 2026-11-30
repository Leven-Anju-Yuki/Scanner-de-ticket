const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {app}=require('./receipt-flow.cjs'),{harness,sample}=require('./apps-script.cjs');
const parser=vm.createContext({Date});vm.runInContext(fs.readFileSync('assets/js/parser.js','utf8'),parser);
assert.equal(parser.parseReceiptDate('05/1172025 18:50').date,'2025-11-05');assert.match(parser.parseReceiptDate('05/1172025 18:50').warning,/OCR/);assert.equal(parser.parseReceiptDate('05/1172025 sans heure').date,'');
for(const [raw,expected] of [['05/11/2025 18:50','2025-11-05'],['Date : 5.11.2025','2025-11-05'],['05 / 11 / 2025','2025-11-05'],['31/02/2025',''],['02/2024',''],['05/11/2025\n06/11/2025',''],['02/01/2024\n05/11/2025 18:50','2025-11-05']])assert.equal(parser.parseReceiptDate(raw).date,expected,raw);
const fixture=fs.readFileSync('tests/fixtures/ticket-six-articles.txt','utf8'),h=app([]);
const ticket='TICKET\n05/11/2025 18:50\nCaisse 1 - Numéro 139\n'+fixture;
assert.equal(h.ctx.importReceipt(ticket,90),6);assert.equal(h.ids.totalPrice.textContent,'90.38 €');
assert.ok(h.tbody.children.every(row=>row.dataset.purchaseDate==='2025-11-05'));
h.ctx.setPurchaseDate(h.tbody.children[0],'2025-11-06');assert.equal(h.ctx.importReceipt(ticket,90),0);assert.equal(h.tbody.children[0].dataset.purchaseDate,'2025-11-06','Rescanner ne remplace pas la date corrigée');
const backend=harness();const row=['Tissu','REF',140,100,9.99,9.99];
const payload={rows:[row],total:9.99,tenue:'Date test',purchaseDates:['2025-11-05'],requestId:'receipt-date-test-001'};
assert.equal(backend.post(payload),'ok');assert.ok(!backend.cells.some(r=>String(r[6]||'').includes('Date d’achat')));assert.ok([...backend.tracking.entries()].some(([key,value])=>key.endsWith(':12')&&String(value).includes('2025-11-05')));
const count=backend.writes();assert.equal(backend.post(payload),'ok');assert.equal(backend.writes(),count);
assert.match(backend.post({...payload,purchaseDates:['2025-11-06']}),/error:/,'Une date modifiée change aussi l’identité de l’envoi');
assert.match(backend.post({...payload,requestId:'receipt-date-test-002',purchaseDates:['2025-02-30']}),/error:/);assert.equal(backend.writes(),count);
console.log('OK : date du ticket 05/11/2025 conservée en colonne masquée, Note libre, six articles et 90,38 €, correction conservée au rescan et validation avant écriture.');
function dateInBilan(notes, explicit) {
  const rows=[['Bilan'],['Total',4],[],[],[],[],['Création','Coût (€)'],['Robe',4]];
  const detail=[['Nom\nRobe','Référence','Largeur','Quantité','Prix','Tarif','Note'],...notes.map(note=>['Tissu','R',140,100,2,2,note]),['TOTAL','','','',4,'','']];
  const infos=new Map();if(explicit!==undefined)infos.set('robe:1',{values:['robe:1','Robe','Vêtements','Inconnu',explicit]});
  const ctx=vm.createContext({Date,Map,Set,CoutureBilan:require('../assets/js/bilan-core.js'),Couture:require('../assets/js/history-core.js'),SHEET_ID:'private',SHEET_NAME:'Feuille 1',authorizeHistory(){},readBilanInfos:()=>infos,
    SpreadsheetApp:{openById:()=>({getSheetByName:name=>name==='Bilan couture'?{getLastRow:()=>8,getLastColumn:()=>2,getRange:()=>({getValues:()=>rows,getDisplayValues:()=>rows})}:{getLastRow:()=>detail.length,getRange:()=>({getDisplayValues:()=>detail})}})},ContentService:{MimeType:{JSON:'json'},createTextOutput:value=>({value,setMimeType(){return this;}})}});
  vm.runInContext(fs.readFileSync('google-apps-script/Bilan.gs','utf8'),ctx);return JSON.parse(ctx.bilanResponse({}).value).records[0].date;
}
const note='Date d’achat : 05/11/2025';
assert.equal(dateInBilan([note,note]),'2025-11-05');assert.equal(dateInBilan([note,'Date d’achat : 06/11/2025']),null);assert.equal(dateInBilan([note,'']),null);assert.equal(dateInBilan([note+'\nDates d’achat : partiellement inconnues',note]),null);assert.equal(dateInBilan([note,note],''),null);assert.equal(dateInBilan([note,note],'2025-11-07'),'2025-11-07');
console.log('OK : date reprise dans le bilan seulement si tous les achats sont datés du même jour ; priorité aux corrections manuelles, y compris une date effacée.');
