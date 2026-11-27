const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=require('../assets/js/bilan-core.js');
const source=[['Création','Coût (€)'],['Robe',90.38],['Kimono',50]];let allowed=true,sourceWrites=0,writes=0,created=0,released=0,locked=false,readBackFail=false;
const info=[];
function infoSheet(){return {getLastRow:()=>info.length,setFrozenRows(){},getRange(row,col,count,width){return{
 getDisplayValues:()=>Array.from({length:count},(_,i)=>Array.from({length:width},(_,j)=>String(info[row+i-1]?.[col+j-1]??''))),
 setValues(values){writes++;for(let i=0;i<values.length;i++){info[row+i-1]??=[];for(let j=0;j<values[i].length;j++)info[row+i-1][col+j-1]=values[i][j];}if(readBackFail)throw Error('réponse perdue');return this;},setNumberFormat(){return this;},setFontWeight(){return this;},setBackground(){return this;}};}};}
const book={getSheetByName:name=>name==='Bilan couture'?{getLastRow:()=>source.length+6,getRange(row,col,count,width){assert.equal(row,7);return{getDisplayValues:()=>source.map(r=>r.map(String)),getValues:()=>source,setValues(){sourceWrites++;}};}}:name==='Infos bilan couture'&&created?infoSheet():null,insertSheet(name){assert.equal(name,'Infos bilan couture');created++;return infoSheet();}};
const ctx=vm.createContext({Date,Map,Set,JSON,CoutureBilan:core,SHEET_ID:'private',literalText:value=>/^[=+@-]/.test(value)?"'"+value:value,
 trackBilanCorrection(){},authorizeHistory(){if(!allowed)throw Error('Google refusé');},SpreadsheetApp:{openById:()=>book,flush(){}},LockService:{getScriptLock:()=>({waitLock(){locked=true;},releaseLock(){locked=false;released++;}})},ContentService:{MimeType:{JSON:'json'},createTextOutput:value=>({value,setMimeType(){return this;}})}});
vm.runInContext(fs.readFileSync('google-apps-script/BilanInfo.gs','utf8'),ctx);
const payload={id:'robe:1',sourceVersion:JSON.stringify(['Robe',90.38]),metadataVersion:JSON.stringify(['','','']),patch:{category:'Vêtements',materialType:'Inconnu',date:'2025-11-05'}};
const update=data=>JSON.parse(ctx.bilanUpdateResponse(data).value);
allowed=false;assert.throws(()=>update(payload),/Google/);assert.equal(writes,0);allowed=true;
assert.throws(()=>update({...payload,patch:{...payload.patch,date:'2025-02-30'}}),/Date/);assert.equal(created,0);
assert.throws(()=>update({...payload,sourceVersion:'ancien'}),/changé/);assert.equal(writes,0);assert.equal(locked,false);
let result=update(payload);assert.equal(result.ok,true);assert.equal(created,1);assert.equal(info[1][4],'2025-11-05');assert.equal(info[1][2],'Vêtements');assert.equal(sourceWrites,0);
const before=writes;update(payload);assert.equal(writes,before,'Réessayer le même envoi ne duplique rien après une réponse perdue');
assert.throws(()=>update({...payload,patch:{...payload.patch,date:'2025-11-06'}}),/autre appareil/);assert.equal(writes,before);
source.splice(1,0,['Pochette',7]);result=update({...payload,metadataVersion:result.metadataVersion,patch:{...payload.patch,date:'2025-11-07'}});assert.equal(info.length,2,'Une ligne insérée dans le bilan ne crée pas un nouvel identifiant pour la robe');assert.equal(info[1][4],'2025-11-07');
const infos=ctx.readBilanInfos(book);assert.equal(infos.get('robe:1').values[4],'2025-11-07','Un second appareil retrouve la date depuis Sheets');
assert.equal(sourceWrites,0);assert.equal(locked,false);assert.ok(released>=4);
console.log('OK : dates et catégories écrites dans un onglet dédié, validation, droits, conflit entre appareils, décalage des lignes, réessai sans doublon et formules source intactes.');
