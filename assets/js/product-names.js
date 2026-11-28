// Aide limitée aux noms : aucun prix, tarif, code ou mesure dans ce dictionnaire.
// Vocabulaire couture, notamment les libellés des rubriques Burlington et Polaire :
// https://www.tissusdesursules.fr/662-burlington
// https://www.tissusdesursules.fr/712-polaire
// Il ne s'agit pas d'une identification certaine d'un produit du catalogue.
var CoutureProductNames = (function () {
  const words = ['burlington','polaire','viscose','guipure','dentelle','tissu','tissus','coton','jersey','velours','doublure','teddy','jacquard','uni','unie','noir','noire','blanc','blanche','écru','rouge','bordeaux','bleu','marine','vert','rose','fleur','fleurs','imprimé','imprimée','bouton','boutons','ruban','élastique'];
  const plain = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const dictionary = new Map(words.map(word=>[plain(word),word]));
  function distance(a,b) {
    const row=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){let before=row[0];row[0]=i;for(let j=1;j<=b.length;j++){const old=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,before+(a[i-1]===b[j-1]?0:1));before=old;}}
    return row[b.length];
  }
  function split(word) {
    const found=[];
    function visit(rest,parts){if(found.length>1)return;if(!rest){if(parts.length>1)found.push(parts);return;}for(const key of dictionary.keys())if(rest.startsWith(key))visit(rest.slice(key.length),parts.concat(dictionary.get(key)));}
    if(word.length<=30)visit(word,[]);
    return found.length===1?found[0].join(' '):null;
  }
  function suggest(name) {
    let changed=false;
    const spaced=String(name).replace(/(\p{L}+)\s+(\p{L}+)/gu,(whole,left,right)=>{
      const key=plain(left+right);if(key.length<6||!dictionary.has(key))return whole;
      changed=true;return whole===whole.toUpperCase()?dictionary.get(key).toUpperCase():dictionary.get(key);
    });
    const proposed=spaced.replace(/\p{L}+/gu,word=>{
      const key=plain(word);let replacement=dictionary.get(key)||split(key);
      if(!replacement&&key.length>=6){const candidates=words.filter(item=>distance(key,plain(item))===1);if(candidates.length===1)replacement=candidates[0];}
      if(!replacement)return word;
      const formatted=word===word.toUpperCase()?replacement.toUpperCase():word[0]===word[0].toUpperCase()?replacement[0].toUpperCase()+replacement.slice(1):replacement;
      if(formatted===word)return word;
      changed=true;return formatted;
    }).replace(/\s+/g,' ').trim();
    return (changed||proposed!==String(name))&&proposed?proposed:null;
  }
  return{suggest};
})();
if(typeof module!=='undefined')module.exports=CoutureProductNames;
