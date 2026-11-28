// Aperçu local avec données fictives, sans connexion Google ni accès au classeur.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const report = { ok:true, schema:1, syncedAt:new Date().toISOString(), warnings:[], records:[
  {id:'1',name:'Robe de démonstration',amount:90.38},{id:'2',name:'Kimono de démonstration',amount:65.20},
  {id:'3',name:'Matériel autre',amount:188.20},{id:'4',name:'Pochette de démonstration',amount:7.50},
  {id:'5',name:'Création à classer',amount:14.25},{id:'6',name:'test fictif',amount:999}
]};
const outfits = report.records.map((row,index)=>({id:'demo-'+index,version:'demo-v1',name:row.name,total:String(row.amount),rows:[{row:2+index*4,values:['Tissu de démonstration','000123','150','200',String(row.amount),'9.99'],note:'Données fictives, aucun accès à Sheets.',formulaColumns:[]}]}));
const fixture = `var demoReport=${JSON.stringify(report)},demoOutfits=${JSON.stringify(outfits)};var CoutureHistory={prepare:()=>null,refresh(){},afterSave(){},initGoogle(){},isConnected:()=>true,readOutfits:async()=>({outfits:demoOutfits}),readBilan:async()=>demoReport,editOutfit:async()=>{throw Error('Écriture désactivée dans cet aperçu fictif.');},signIn(){AtelierLibrary.connected(demoOutfits);CoutureDashboard.connected();}};`;
const types={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.png':'image/png','.json':'application/json'};
http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  if(req.method!=='GET'){res.writeHead(405);return res.end();}
  if(url.pathname==='/assets/js/history.js'){res.writeHead(200,{'Content-Type':types['.js']});return res.end(fixture);}
  const relative=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
  if(!/^(index\.html|manifest\.json|assets\/(css|js|image)\/[^/]+)$/.test(relative)){res.writeHead(404);return res.end();}
  const file=path.join(root,relative);
  if(!fs.existsSync(file)){res.writeHead(404);return res.end();}
  let content=fs.readFileSync(file);
  if(relative==='index.html')content=content.toString().replace(/<script src="https:[^>]*><\/script>/g,'').replace(/<script src="assets\/js\/install\.js[^>]*><\/script>/,'').replace('</body>','<script>document.getElementById("sendToSheet").disabled=true;AtelierLibrary.ready();AtelierLibrary.connected(demoOutfits);</script></body>');
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(content);
}).listen(Number(process.env.ATELIER_PREVIEW_PORT||8766),'127.0.0.1',()=>console.log('Aperçu fictif sans écriture : port '+(process.env.ATELIER_PREVIEW_PORT||8766)+' — Ctrl+C pour fermer.'));
