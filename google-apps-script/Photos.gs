// Photos privées et réduites : aucun lien public ni accès Drive supplémentaire.
const CREATION_PHOTO_SHEET='Photos des créations';
const CREATION_PHOTO_HEADERS=['Création','Version','Modifié le','Image 1','Image 2','Image 3','Image 4','Image 5','Image 6'];
function creationPhotoRows(book){
  const sheet=book.getSheetByName(CREATION_PHOTO_SHEET);
  if(!sheet||!sheet.getLastRow())return{sheet,rows:[]};
  const rows=sheet.getRange(1,1,sheet.getLastRow(),9).getValues();
  if(JSON.stringify(rows.shift())!==JSON.stringify(CREATION_PHOTO_HEADERS))throw new Error('En-têtes des photos modifiés : vérifie cet onglet.');
  return{sheet,rows};
}
function creationPhotoOutput(version,image,warning){return ContentService.createTextOutput(JSON.stringify({ok:true,version:version||'',image:image||null,...(warning?{warning}:{})})).setMimeType(ContentService.MimeType.JSON);}
function creationPhotoResponse(data){
  authorizeHistory(data);
  const write=data.action==='creationPhotoWrite';
  if(typeof data.infoId!=='string'||typeof data.targetId!=='string')throw new Error('Création invalide pour la photo.');
  let image=data.image;
  if(write){
    if(typeof data.photoVersion!=='string'||(image!==null&&typeof image!=='string'))throw new Error('Photo invalide.');
    if(image!==null){
      if(image.length>220000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image))throw new Error('Photo trop grande ou format invalide. Choisis une photo JPG ou PNG.');
      const bytes=Utilities.base64Decode(image.slice(image.indexOf(',')+1)).map(value=>(value+256)%256);
      if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)throw new Error('Image JPEG non reconnue.');
    }
  }
  const lock=write?LockService.getScriptLock():null;if(lock)lock.waitLock(30000);
  try{
    const book=SpreadsheetApp.openById(SHEET_ID),source=book.getSheetByName(SHEET_NAME);
    const block=readOutfits(source).find(row=>row.id===data.targetId),tracked=block&&trackingBlocks(source).find(row=>row.start===block.start);
    if(!tracked||tracked.infoId!==data.infoId)throw new Error('Création introuvable : actualise tes tenues.');
    if(write&&block.version!==data.targetVersion)throw new Error('Le tableau a changé : actualise avant d’enregistrer la photo.');
    const stored=creationPhotoRows(book),matches=stored.rows.map((row,index)=>({row,index})).filter(item=>item.row[0]===data.infoId);
    if(matches.length>1)throw new Error('Photo dupliquée dans les données : vérifie cet onglet.');
    const previous=matches[0],version=previous?String(previous.row[1]):'',oldImage=previous?previous.row.slice(3).join(''):'';
    if(!write)return creationPhotoOutput(version,oldImage);
    const next=image?historyHash(image):historyHash('photo retirée');
    if(version===next)return creationPhotoOutput(version,oldImage);
    if(data.photoVersion!==version)throw new Error('La photo a changé sur un autre appareil. Recharge-la avant de la remplacer.');
    let sheet=stored.sheet;
    if(!sheet){sheet=book.insertSheet(CREATION_PHOTO_SHEET);sheet.getRange(1,1,1,9).setValues([CREATION_PHOTO_HEADERS]);sheet.hideSheet();}
    const at=new Date().toISOString(),chunks=[];for(let i=0;i<6;i++)chunks.push((image||'').slice(i*40000,(i+1)*40000));
    const row=previous?previous.index+2:sheet.getLastRow()+1;
    if(row>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),row-sheet.getMaxRows());
    sheet.getRange(row,1,1,9).setNumberFormat('@').setValues([[data.infoId,next,at,...chunks]]);
    SpreadsheetApp.flush();
    const check=sheet.getRange(row,1,1,9).getValues()[0];
    if(check[1]!==next||check.slice(3).join('')!==(image||''))throw new Error('Photo non confirmée : recharge avant de réessayer.');
    let warning='';
    try{
      const info=readBilanInfos(book).get(data.infoId),old=trackingFields(source,tracked);
      const fields={category:info?.values[2]||old[0]||CoutureBilan.category(block.name),date:trackingDate(info?info.values[4]:old[1])};
      const created=trackingISO(info?.values[7])||trackingISO(old[2]);
      trackingWriteInfo(book,tracked,fields,at,created);trackingWriteBlock(source,tracked,{...fields,created,modified:at});SpreadsheetApp.flush();
    }catch(error){console.error(error);warning='Photo enregistrée. La mise à jour de la date de modification n’a pas été confirmée.';}
    return creationPhotoOutput(next,image,warning);
  }finally{if(lock)lock.releaseLock();}
}
