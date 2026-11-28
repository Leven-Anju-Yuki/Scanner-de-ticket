// Préparer le petit projet lié au classeur : onEdit fonctionne sans déclencheur installé.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),source=path.join(root,'google-apps-script');
const config=JSON.parse(fs.readFileSync(path.join(source,'.tracking.clasp.json'),'utf8'));
if(!config.scriptId||config.rootDir!=='tracking-release')throw Error('Configuration de suivi absente ou invalide.');
const target=path.join(source,'tracking-release');fs.mkdirSync(target,{recursive:true});
for(const [from,to] of [['google-apps-script/Tracking.gs','Tracking.js'],['google-apps-script/Design.gs','Design.js'],['assets/js/history-core.js','HistoryCore.js'],['assets/js/bilan-core.js','BilanCore.js']])fs.writeFileSync(path.join(target,to),fs.readFileSync(path.join(root,from),'utf8'));
const info=fs.readFileSync(path.join(source,'BilanInfo.gs'),'utf8').split('function validateBilanPatch')[0];
fs.writeFileSync(path.join(target,'InfoReader.js'),info);
fs.writeFileSync(path.join(target,'Config.js'),`const SHEET_ID="1jdgbpLBnvWIhoYqL_-Ut31sG_1NhxqSIePDb9H6hwi0";\nconst SHEET_NAME="Feuille 1";\nfunction literalText(value){return /^\\s*[=+@-]/.test(String(value))?"'"+value:String(value);}\n`);
fs.writeFileSync(path.join(target,'appsscript.json'),JSON.stringify({timeZone:'Europe/Paris',runtimeVersion:'V8',exceptionLogging:'STACKDRIVER',oauthScopes:['https://www.googleapis.com/auth/spreadsheets.currentonly']},null,2));
console.log('Suivi lié au classeur préparé ; accès au classeur courant uniquement.');
