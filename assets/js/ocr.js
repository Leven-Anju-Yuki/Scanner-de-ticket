const input = document.getElementById("ticketInput");
const debug = document.getElementById("ocrDebug");
const preview = document.getElementById("ticketPreview");
let previewUrl = null;
function resetTicketPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null; preview.onload = preview.onerror = null;
  preview.src = ''; preview.hidden = true;
}

async function prepareTicketImage(file) {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(file);
  preview.hidden = false;
  const load = source => new Promise((resolve, reject) => {
    preview.onload = () => { preview.onload = preview.onerror = null; resolve(); };
    preview.onerror = () => { preview.onload = preview.onerror = null; reject(new Error("Format photo illisible. Essaie une image JPG ou PNG.")); };
    preview.src = source;
  });
  try { await load(previewUrl); }
  catch (_) {
    // Certains navigateurs intégrés ne décodent pas les URL blob. Relire le
    // fichier sur l'appareil ; aucune photo n'est envoyée à un serveur.
    const source = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Impossible de lire cette photo sur cet appareil."));
      reader.readAsDataURL(file);
    });
    await load(source);
  }
  let source=preview,bitmap;
  if(typeof createImageBitmap==='function'){try{bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});source=bitmap;}catch(_){}}
  const width=source.naturalWidth||source.width,height=source.naturalHeight||source.height;
  const crop=receiptPaperBounds(source,width,height);
  // Préserver les détails du papier plutôt que consacrer les pixels au fond de la photo.
  const ratio=Math.min(2,Math.max(1,1800/crop.width),6000/Math.max(crop.width,crop.height),Math.sqrt(8000000/(crop.width*crop.height)));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(crop.width * ratio));
  canvas.height = Math.max(1, Math.round(crop.height * ratio));
  const context = canvas.getContext("2d");
  if (!context) {bitmap?.close();throw new Error("Préparation de l’image impossible.");}
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingEnabled=true;context.imageSmoothingQuality='high';
  try{context.drawImage(source,crop.x,crop.y,crop.width,crop.height,0,0,canvas.width,canvas.height);}finally{bitmap?.close();}
  return canvas;
}
function receiptPaperBounds(source,width,height){
  const full={x:0,y:0,width,height};
  try{
    const probe=document.createElement('canvas'),ratio=Math.min(1,360/Math.max(width,height));probe.width=Math.max(1,Math.round(width*ratio));probe.height=Math.max(1,Math.round(height*ratio));
    const ctx=probe.getContext('2d');if(!ctx?.getImageData)return full;ctx.drawImage(source,0,0,probe.width,probe.height);
    return paperBoundsFromPixels(ctx.getImageData(0,0,probe.width,probe.height).data,probe.width,probe.height,width,height);
  }catch(_){return full;}
}
function paperBoundsFromPixels(pixels,w,h,width=w,height=h){
  const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let best=null;
  const white=i=>{const at=i*4,r=pixels[at],g=pixels[at+1],b=pixels[at+2];return Math.min(r,g,b)>155&&Math.max(r,g,b)-Math.min(r,g,b)<45;};
  for(let start=0;start<w*h;start++){
    if(seen[start]||!white(start))continue;let head=0,tail=1,minX=w,minY=h,maxX=0,maxY=0;queue[0]=start;seen[start]=1;
    while(head<tail){const i=queue[head++],x=i%w,y=Math.floor(i/w);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      for(const next of [x?i-1:-1,x<w-1?i+1:-1,y?i-w:-1,y<h-1?i+w:-1])if(next>=0&&!seen[next]&&white(next)){seen[next]=1;queue[tail++]=next;}
    }if(!best||tail>best.count)best={count:tail,minX,minY,maxX,maxY};
  }
  if(!best||best.count<w*h*.18||best.count/((best.maxX-best.minX+1)*(best.maxY-best.minY+1))<.45)return{x:0,y:0,width,height};
  const pad=Math.ceil(Math.max(w,h)*.025),left=Math.max(0,best.minX-pad),top=Math.max(0,best.minY-pad),right=Math.min(w,best.maxX+pad+1),bottom=Math.min(h,best.maxY+pad+1);
  return{x:left/w*width,y:top/h*height,width:(right-left)/w*width,height:(bottom-top)/h*height};
}
function receiptReadingScore(data){
  const articles=parseReceipt(data.text,data.confidence).articles;
  let score=Number(data.confidence||0)/10;
  articles.forEach(a=>{const numbers=[a.taille,a.prixUnitaire,a.prix].filter(v=>v!==''&&Number.isFinite(Number(v))).length;
    if(numbers<2){score-=8;return;}score+=numbers*3+(/^[A-Z0-9][A-Z0-9.\-]{2,30}$/i.test(a.reference)?4:0)+(a.nom?1:0)+(numbers===3?12:0);
  });return score;
}

function receiptIdentity(text) {
  const normalized = String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
  const date = normalized.match(/\b(\d{2}[/.]\d{2}[/.]\d{4})\s+(\d{1,2}:\d{2})\b/);
  const number = normalized.match(/CAISSE\s*(\d+)\s*[-–:]?\s*NUMERO\s*(\d+)/);
  if (date && number) return "ticket:" + [date[1], date[2], number[1], number[2]].join(":");
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) hash = Math.imul(hash ^ normalized.charCodeAt(i), 16777619);
  return "text:" + normalized.length + ":" + (hash >>> 0).toString(16);
}
function existingReceipt(key, fileKey) {
  return Array.from(tbody.querySelectorAll("tr")).some(row =>
    (key && row.dataset.receiptKey === key) || (fileKey && row.dataset.receiptFileKey === fileKey));
}
function alreadyImported() {
  debug.textContent = "Ce ticket est déjà dans ton tableau. Aucune ligne ajoutée ; tes corrections sont conservées.";
  if (typeof CoutureDraft !== "undefined") CoutureDraft.save();
  return 0;
}
function legacyReceiptRows(articles) {
  // Migration des brouillons créés avant le suivi des scans. Comparaison de
  // l'ensemble des lignes, avec leur multiplicité ; jamais des autres tenues.
  const fingerprint = values => {
    const ref = String(values[1] || "").replace(/\D/g, "") || String(values[0] || "").toLowerCase().replace(/\s+/g, " ").trim();
    const amount = readNumber(values[3]), paid = readNumber(values[5]);
    return ref && amount !== null && paid !== null ? JSON.stringify([ref, amount, paid]) : "";
  };
  const available = new Map();
  for (const row of tbody.querySelectorAll("tr")) {
    if (row.dataset.receiptKey || row.dataset.receiptFileKey) continue;
    const key = fingerprint(Array.from(row.children).slice(0, 6).map(cell => cell.textContent));
    if (key) { if (!available.has(key)) available.set(key, []); available.get(key).push(row); }
  }
  const found = [];
  for (const article of articles) {
    const key = fingerprint([article.nom, article.reference, article.largeur, article.taille, article.prixUnitaire, article.prix]);
    const candidates = available.get(key);
    if (!candidates?.length) return null;
    found.push(candidates.pop());
  }
  return found.length ? found : null;
}
function importReceipt(text, confidence, fileKey = "") {
  // Toujours garder le résultat lisible, même quand aucun article n'est reconnu.
  document.getElementById("ocrText").textContent = text || "(Aucun texte lu)";
  document.getElementById("ocrResult").hidden = false;
  const receipt = parseReceipt(text, confidence);
  const key = receiptIdentity(text);
  if (existingReceipt(key, fileKey)) return alreadyImported();
  const legacy = legacyReceiptRows(receipt.articles);
  if (legacy) {
    legacy.forEach(row => { row.dataset.receiptKey = key; if (fileKey) row.dataset.receiptFileKey = fileKey; });
    return alreadyImported();
  }
  let added = 0;
  const purchase = parseReceiptDate(text);
  receipt.articles.forEach(article => { if (fillForm({ ...article, purchaseDate: purchase.date, receiptKey: key, receiptFileKey: fileKey })) added++; });
  const warnings = document.getElementById("ocrWarnings");
  warnings.replaceChildren();
  const messages = [...receipt.warnings];
  if (purchase.warning) messages.push(purchase.warning);
  else messages.push('Date d’achat proposée : ' + purchase.date.split('-').reverse().join('/') + '. Vérifie-la dans les articles.');
  receipt.articles.forEach((article, index) => {
    if (article.warnings.length) messages.push("Article " + (index + 1) + " (" + (article.nom || "sans nom") + ") : " + article.warnings.join(" "));
  });
  for (const message of messages) {
    const item = document.createElement("li");
    item.textContent = message;
    warnings.appendChild(item);
  }
  // Proposer une correction séparée : seule une validation explicite touche le nom.
  if (typeof CoutureProductNames !== 'undefined') {
    const rows=Array.from(tbody.querySelectorAll('tr')).filter(row=>row.dataset.receiptKey===key);
    rows.forEach((row,index)=>{
      const original=row.children[0].textContent, proposed=CoutureProductNames.suggest(original);
      if(!proposed)return;
      const item=document.createElement('li');item.textContent='Article '+(index+1)+' : nom lu « '+original+' ». Proposition : « '+proposed+' ». ';
      const button=document.createElement('button');button.type='button';button.textContent='Utiliser ce nom uniquement';
      button.addEventListener('click',()=>{
        if(document.getElementById('sendToSheet').disabled)return;
        if(row.children[0].textContent!==original){button.disabled=true;item.textContent='Le nom a déjà été corrigé : ta saisie est conservée.';return;}
        row.children[0].textContent=proposed;button.disabled=true;
        document.getElementById('ocrReviewed').checked=false;
        if(typeof CoutureHistory!=='undefined')CoutureHistory.refresh();
        if(typeof CoutureDraft!=='undefined')CoutureDraft.save();
      });item.appendChild(button);warnings.appendChild(item);
      document.getElementById('ocrResult').open=true;
    });
  }
  document.getElementById("ocrText").textContent = text || "(Aucun texte lu)";
  document.getElementById("ocrResult").hidden = false;
  if (added) {
    if (typeof AtelierRouter !== "undefined") AtelierRouter.go('scanner');
    document.getElementById("ocrReviewPanel").hidden = false;
    document.getElementById("ocrReviewed").checked = false;
    document.getElementById("saveStatus").textContent = "Scan ajouté : corrige les cellules si nécessaire avant d’enregistrer.";
    if (typeof CoutureHistory !== "undefined") CoutureHistory.refresh();
    const firstNewRow = Array.from(tbody.querySelectorAll('tr')).find(row => row.dataset.receiptKey === key);
    (firstNewRow || document.getElementById('ticketTable'))?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }
  debug.textContent = added
    ? added + " article(s) proposé(s). Vérifie les noms, mesures et prix avant l’envoi."
    : "Aucun article identifiable. Consulte le texte lu et saisis les informations manuellement.";
  if (typeof CoutureDraft !== "undefined") CoutureDraft.save();
  if(typeof AtelierMaterials!=='undefined'&&AtelierMaterials)AtelierMaterials.refresh();
  return added;
}

async function readTicket(event) {
  const activeInput = event.target;
  const file = event.target.files[0];
  if (!file) return;
  if (document.getElementById("sendToSheet").disabled) {
    debug.textContent = "Attends la fin de l’enregistrement avant de scanner un autre ticket.";
    activeInput.value = "";
    return;
  }
  if (file.type && !file.type.startsWith("image/")) {
    debug.textContent = "Choisis une photo du ticket (JPG ou PNG).";
    activeInput.value = "";
    return;
  }
  if (file.size > 20 * 1024 * 1024) {
    debug.textContent = "Photo trop volumineuse (maximum 20 Mo). Recadre ou réduis la photo.";
    activeInput.value = "";
    return;
  }
  let worker;
  const sendButton = document.getElementById("sendToSheet");
  input.disabled = true;
  const gallery = document.getElementById("ticketGallery");
  if (gallery) gallery.disabled = true;
  sendButton.disabled = true;
  debug.textContent = "Préparation de la photo…";
  try {
    let fileKey = "";
    if (typeof crypto !== "undefined" && crypto.subtle && typeof file.arrayBuffer === "function") {
      const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      fileKey = "file:" + Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
      if (existingReceipt("", fileKey)) { alreadyImported(); return; }
    }
    if (typeof Tesseract === "undefined") throw new Error("Le lecteur OCR n’est pas chargé. Vérifie la connexion Internet.");
    const image = await prepareTicketImage(file);
    worker = await Tesseract.createWorker("fra", 1, {
      logger(message) {
        debug.textContent = message.status === "recognizing text"
          ? "Lecture du ticket : " + Math.round(message.progress * 100) + " %"
          : "Chargement du lecteur de tickets…";
      }
    });
    await worker.setParameters({tessedit_pageseg_mode:'4',preserve_interword_spaces:'1'});
    let result = await worker.recognize(image,{rotateAuto:true});
    // Une première lecture vide ne doit pas empêcher la seconde lecture.
    // Les tickets d'autres magasins n'ont pas forcément les références « 123456/ ».
    if (!parseReceipt(result.data.text, result.data.confidence).articles.length || result.data.confidence < 85) {
      debug.textContent = "Seconde lecture des colonnes du ticket…";
      for(const mode of ['6','11']){
        try {
          await worker.setParameters({ tessedit_pageseg_mode:mode });
          const retry = await worker.recognize(image,{rotateAuto:true});
          if(receiptReadingScore(retry.data)>receiptReadingScore(result.data))result=retry;
          const parsed=parseReceipt(result.data.text,result.data.confidence);
          if(result.data.confidence>=85&&parsed.articles.length&&parsed.articles.every(a=>a.prix&&a.taille&&a.prixUnitaire))break;
        } catch (_) { /* Conserver le meilleur résultat si un autre passage échoue. */ }
      }
    }
    importReceipt(result.data.text, result.data.confidence, fileKey);
  } catch (error) {
    debug.textContent = "Lecture impossible : " + error.message + " Tu peux toujours saisir les articles à la main.";
  } finally {
    if (worker) {
      try { await worker.terminate(); } catch (_) {}
    }
    input.disabled = false;
    if (gallery) gallery.disabled = false;
    sendButton.disabled = false;
    activeInput.value = "";
  }
}
input.addEventListener("change", readTicket);
document.getElementById("ticketGallery")?.addEventListener("change", readTicket);
