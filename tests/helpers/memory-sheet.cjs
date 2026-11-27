// Classeur de test : aucune connexion réseau et aucune écriture Google.
function memorySheet(name='Infos bilan couture') {
  const cells=new Map();let columns=8;
  const key=(r,c)=>r+':'+c;
  const sheet={getName:()=>name,getLastRow:()=>Math.max(0,...Array.from(cells.keys(),k=>Number(k.split(':')[0]))),getMaxColumns:()=>columns,insertColumnsAfter(_,n){columns+=n;},setFrozenRows(){},
    getRange(row,col,height=1,width=1){const range={
      getValues:()=>Array.from({length:height},(_,i)=>Array.from({length:width},(_,j)=>cells.get(key(row+i,col+j))??'')),
      getDisplayValues:()=>range.getValues().map(r=>r.map(v=>String(v??''))),
      setValues(values){values.forEach((r,i)=>r.forEach((v,j)=>cells.set(key(row+i,col+j),v)));return range;},setValue(v){cells.set(key(row,col),v);return range;},
      setNumberFormat(){return range;},setBackground(){return range;},setFontWeight(){return range;},setWrap(){return range;}
    };return range;}};
  return sheet;
}
module.exports={memorySheet};
