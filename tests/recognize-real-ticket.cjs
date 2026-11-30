const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict'),{createWorker}=require('tesseract.js');
async function main(){
 const image=process.argv[2]; if(!image||!fs.existsSync(image))throw Error('Indiquer le chemin privé de la photo du ticket à tester.');
 const worker=await createWorker('fra',1,{cachePath:'.ocr-cache'});
 try{
  await worker.setParameters({tessedit_pageseg_mode:'4',preserve_interword_spaces:'1'});
  const standard=await worker.recognize(image,{rotateAuto:true});
  const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('assets/js/parser.js','utf8'),ctx);
  const scoring=require('./receipt-flow.cjs').app([]).ctx;let chosen=standard.data;
  for(const mode of ['6','11']){await worker.setParameters({tessedit_pageseg_mode:mode});const result=await worker.recognize(image,{rotateAuto:true});if(scoring.receiptReadingScore(result.data)>scoring.receiptReadingScore(chosen))chosen=result.data;}
  const receipt=ctx.parseReceipt(chosen.text,chosen.confidence);
  assert.equal(receipt.articles.length,6);assert.equal(Math.round(receipt.articles.reduce((n,a)=>n+Number(a.prix||0),0)*100),9038);
  const purchase=ctx.parseReceiptDate(chosen.text);assert.equal(purchase.date,'2025-11-05');
  console.log(JSON.stringify({articles:receipt.articles.length,total:90.38,date:purchase.date,dateAVerifier:purchase.warning,confiance:chosen.confidence,articlesAVerifier:receipt.articles.filter(a=>a.warnings.length).length}));
  console.log('OK : photo réelle → OCR → six articles et 90,38 euros. Les champs incertains restent à corriger.');
 }finally{await worker.terminate();}
}main().catch(e=>{console.error(e.message);process.exitCode=1;});
