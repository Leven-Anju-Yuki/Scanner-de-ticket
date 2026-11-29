// Une couverture par création, privée et chargée seulement à l'ouverture de sa fiche.
var AtelierPhotos=(function(){
  const states=new Map();let session=0;
  const node=(tag,text)=>{const el=document.createElement(tag);if(text)el.textContent=text;return el;};
  const signal=()=>window.dispatchEvent(new CustomEvent('atelier:save-state'));
  function state(id){if(!states.has(id))states.set(id,{version:'',image:null,draft:undefined,loaded:false,busy:false,message:''});return states.get(id);}
  async function prepare(file){
    if(!file||!file.type.startsWith('image/')||file.size>20*1024*1024)throw Error('Choisis une photo JPG ou PNG de moins de 20 Mo.');
    const url=URL.createObjectURL(file);
    try{
      const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Photo illisible. Essaie une image JPG ou PNG.'));image.src=url;});
      const canvas=document.createElement('canvas');let maximum=1200;
      for(let attempt=0;attempt<6;attempt++){
        const ratio=Math.min(1,maximum/Math.max(image.naturalWidth,image.naturalHeight));canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
        const context=canvas.getContext('2d');if(!context)throw Error('Préparation de la photo indisponible.');context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
        const data=canvas.toDataURL('image/jpeg',.76);if(data.length<=220000&&data.startsWith('data:image/jpeg;base64,'))return data;maximum=Math.round(maximum*.78);
      }throw Error('Photo encore trop volumineuse : recadre-la avant de réessayer.');
    }finally{URL.revokeObjectURL(url);}
  }
  function mount(host,outfit){
    const item=state(outfit.infoId),box=node('section');box.className='creation-photo';box.setAttribute('aria-label','Photo de '+outfit.name);host.appendChild(box);
    function render(){
      if(item.render&&item.render!==render)return item.render();
      box.replaceChildren();box.appendChild(node('h3','Photo de la création'));
      const selected=item.draft!==undefined?item.draft:item.image;
      if(selected&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(selected)){const image=node('img');image.src=selected;image.alt='Création : '+outfit.name;box.appendChild(image);}else box.appendChild(node('p','Ajoute une photo de ta création terminée ou en cours.'));
      const actions=node('div');actions.className='photo-actions';
      const choose=node('label',selected?'Remplacer la photo':'Ajouter une photo'),file=node('input');choose.className='secondary-button';file.type='file';file.accept='image/*';file.setAttribute('aria-label','Choisir une photo de '+outfit.name);file.disabled=item.busy||!item.loaded||!CoutureHistory.isConnected();choose.appendChild(file);
      file.addEventListener('change',async()=>{const selected=file.files[0];if(!selected||item.busy)return;const epoch=session;item.busy=true;item.message='Préparation de la photo…';render();signal();try{const data=await prepare(selected);if(epoch!==session)return;item.draft=data;item.message='Photo choisie. Enregistre-la pour la retrouver sur tes autres appareils.';}catch(error){if(epoch===session)item.message=error.message;}finally{item.busy=false;if(epoch===session)render();signal();}});
      const save=node('button',item.busy?'Enregistrement…':'Enregistrer la photo');save.type='button';save.className='primary-button';save.disabled=item.busy||item.draft===undefined||!CoutureHistory.isConnected();
      save.addEventListener('click',async()=>{
        if(item.busy||item.draft===undefined)return;const epoch=session;item.busy=true;item.message='Enregistrement de la photo…';render();signal();
        try{const result=await CoutureHistory.savePhoto({targetId:outfit.id,targetVersion:outfit.version,infoId:outfit.infoId,photoVersion:item.version,image:item.draft});if(epoch!==session)return;if(!result.ok)throw Error('Le serveur n’a pas confirmé la photo.');item.image=item.draft;item.draft=undefined;item.version=result.version;item.message=result.warning||'Photo enregistrée dans ton classeur privé.';if(typeof AtelierLibrary!=='undefined')AtelierLibrary.refresh();}
        catch(error){if(epoch===session)item.message='Photo non confirmée : '+error.message+' Ta sélection est conservée.';}
        finally{item.busy=false;if(epoch===session)render();signal();}
      });
      const remove=node('button','Retirer la photo');remove.type='button';remove.className='text-button';remove.disabled=item.busy||!selected;remove.addEventListener('click',()=>{item.draft=null;item.message='Clique sur Enregistrer la photo pour confirmer son retrait.';render();signal();});
      const cancel=node('button','Annuler le changement de photo');cancel.type='button';cancel.className='text-button';cancel.disabled=item.busy||item.draft===undefined;cancel.addEventListener('click',()=>{item.draft=undefined;item.message='Photo enregistrée conservée.';render();signal();});
      actions.append(choose,save,remove,cancel);box.appendChild(actions);const message=node('p',item.message||'Photo privée · réduite pour le téléphone · un enregistrement séparé des articles.');message.setAttribute('role','status');box.appendChild(message);
      const reload=node('button','Actualiser la photo enregistrée');reload.type='button';reload.className='text-button';reload.disabled=item.busy||item.draft!==undefined||!CoutureHistory.isConnected();reload.addEventListener('click',()=>{item.loaded=false;load();});box.appendChild(reload);
    }
    async function load(){if(item.busy||item.loaded||!CoutureHistory.isConnected()){render();return;}const epoch=session;item.busy=true;item.message='Chargement de la photo privée…';render();try{const result=await CoutureHistory.readPhoto({targetId:outfit.id,infoId:outfit.infoId});if(epoch!==session)return;if(!result.ok)throw Error('Réponse photo inattendue.');item.image=result.image;item.version=result.version;item.loaded=true;item.message='';}catch(error){if(epoch===session)item.message='Photo indisponible : '+error.message;}finally{item.busy=false;if(epoch===session)render();signal();}}
    item.render=render;render();if(!item.loaded)load();
  }
  const isBusy=()=>Array.from(states.values()).some(item=>item.busy||item.draft!==undefined);
  window.addEventListener('beforeunload',event=>{if(isBusy()){event.preventDefault();event.returnValue='';}});
  return{mount,prepare,isBusy,clear(){session++;states.clear();}};
})();
