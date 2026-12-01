// Les anciens achats proposent une identité, jamais un tarif ni un prix à la place du ticket.
var CoutureMaterialsCore=(function(){
  const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]+/g,' ').replace(/\b(?:tissu|uni|unie|unis|unies)\b/g,' ').replace(/\s+/g,' ').replace(/\bnoires?\b|\bnoirs\b/g,'noir').replace(/\bblanches?\b|\bblancs\b/g,'blanc').replace(/\bviolettes?\b|\bviolets\b/g,'violet').replace(/\bbleues?\b|\bbleus\b/g,'bleu').trim();
  const colours='noir blanc ecru beige bordeaux beaujolais violet bleu rouge rose vert jaune orange gris marron prune'.split(' ');
  function index(outfits){
    const found=new Map();
    for(const outfit of outfits)for(const row of outfit.rows||[]){
      const [name,reference,rawWidth]=row.values||[];
      const measure=String(rawWidth||'').trim().match(/^(\d+(?:[,.]\d+)?)\s*(mm|cm|m)?$/i);
      const width=measure?String(Number((Number(measure[1].replace(',','.'))*(measure[2]?.toLowerCase()==='m'?100:measure[2]?.toLowerCase()==='mm'?0.1:1)).toFixed(4))):'';
      if(!name||(!reference&&!width))continue;
      const key=JSON.stringify([normalize(name),String(reference||''),String(width||'')]);
      if(!found.has(key))found.set(key,{name:String(name),reference:String(reference||''),width:String(width||''),sources:[]});
      const item=found.get(key);if(!item.sources.includes(outfit.name))item.sources.push(outfit.name);
    }
    const items=[...found.values()];
    return items.filter(item=>{
      if(item.width||!item.reference)return true;
      const known=items.filter(other=>other.width&&other.reference===item.reference&&normalize(other.name)===normalize(item.name));
      if(known.length!==1)return true;
      for(const source of item.sources)if(!known[0].sources.includes(source))known[0].sources.push(source);
      return false;
    });
  }
  function suggest(catalogue,query){
    const name=normalize(query.name),tokens=name.split(' ').filter(Boolean),wantedColours=tokens.filter(t=>colours.includes(t));
    if(tokens.join('').length<5)return [];
    return catalogue.map(item=>{
      const candidate=normalize(item.name),words=candidate.split(' ');
      if(query.reference&&String(query.reference).trim()!==item.reference.trim())return null;
      if(wantedColours.some(colour=>!words.includes(colour)))return null;
      const common=tokens.filter(t=>words.includes(t)).length,score=candidate===name?1:common/Math.max(tokens.length,words.length);
      if(score<0.8)return null;
      if((query.reference||!item.reference)&&(query.width||!item.width))return null;
      return {...item,score};
    }).filter(Boolean).sort((a,b)=>b.score-a.score).slice(0,4);
  }
  return{index,suggest};
})();
if(typeof module!=='undefined')module.exports=CoutureMaterialsCore;

var AtelierMaterials=(function(){
  if(typeof document==='undefined')return null;
  let catalogue=[],loaded=false,loading=null,generation=0;
  const $=id=>document.getElementById(id);
  function message(value){const el=$('materialStatus');if(el)el.textContent=value;}
  function seed(outfits){catalogue=CoutureMaterialsCore.index(outfits);loaded=true;refresh();}
  async function load(){
    if(typeof CoutureHistory==='undefined'||!CoutureHistory.isConnected()){message('Connecte-toi avec Google pour retrouver tes tissus dans tes tableaux privés.');return false;}
    if(loading)return loading;
    const epoch=generation;
    loading=(async()=>{try{const result=await CoutureHistory.readOutfits();if(epoch!==generation||!CoutureHistory.isConnected())return false;seed(result.outfits);return true;}catch(error){if(epoch===generation)message('Recherche indisponible : '+error.message);return false;}finally{loading=null;}})();return loading;
  }
  function clear(){generation++;catalogue=[];loaded=false;$('materialSuggestions')?.replaceChildren();message('');}
  function button(label,action){const el=document.createElement('button');el.type='button';el.textContent=label;el.addEventListener('click',action);return el;}
  function choices(query,choose,host){
    const options=CoutureMaterialsCore.suggest(catalogue,query);
    if(!options.length){const p=document.createElement('p');p.textContent='Aucune correspondance assez précise. Tu peux conserver ta saisie.';host.appendChild(p);return;}
    for(const item of options){
      const card=document.createElement('div');card.className='material-match';
      const title=document.createElement('p');title.textContent=item.name+' · Réf. '+(item.reference||'non renseignée')+' · Largeur / taille : '+(item.width?item.width+' cm':'non renseignée');
      const origin=document.createElement('small');origin.textContent='Déjà utilisé dans : '+item.sources.slice(0,3).join(', ');
      card.append(title,origin,button('Compléter les champs vides',()=>choose(item)));host.appendChild(card);
    }
  }
  function refresh(){
    const host=$('materialSuggestions'),body=document.querySelector('#ticketTable tbody');if(!host||!body)return;
    host.replaceChildren();if(!loaded)return;
    let count=0;
    for(const row of body.querySelectorAll('tr')){
      const cells=row.children,query={name:cells[0]?.textContent.trim(),reference:cells[1]?.textContent.trim(),width:cells[2]?.textContent.trim()};
      if(!CoutureMaterialsCore.suggest(catalogue,query).length)continue;count++;
      const group=document.createElement('div'),heading=document.createElement('h4');heading.textContent='Cela ressemble à un tissu déjà acheté : '+query.name;group.appendChild(heading);
      choices(query,item=>{
        if(!body.contains(row))return;
        if(!cells[1].textContent.trim())cells[1].textContent=item.reference;
        if(!cells[2].textContent.trim())cells[2].textContent=item.width;
        row.dispatchEvent(new Event('input',{bubbles:true}));
        if(typeof CoutureDraft!=='undefined')CoutureDraft.save();refresh();
      },group);host.appendChild(group);
    }
    message(count?count+' ligne(s) à rapprocher de tes anciens achats. Choisis la bonne variante ; seuls les champs vides seront complétés.':'Aucune référence ou dimension manquante ne correspond assez précisément à tes anciens achats.');
  }
  async function offer(query,choose,host){if(!loaded&&!await load())return;host.replaceChildren();choices(query,choose,host);}
  $('findMaterials')?.addEventListener('click',async()=>{message('Recherche dans tes achats précédents…');if(await load())refresh();});
  document.querySelector('#ticketTable tbody')?.addEventListener('input',refresh);
  return{seed,clear,refresh,offer};
})();
