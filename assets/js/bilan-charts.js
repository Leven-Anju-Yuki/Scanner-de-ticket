// Les textes restent en HTML pour conserver leur lisibilité sur téléphone.
var BilanCharts = (function () {
  const colors=['#8c609c','#b4a0df','#a84456','#7d8fa8','#bdb1c9'],ns='http://www.w3.org/2000/svg';
  const euro=cents=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(cents/100);
  const el=(tag,value,cls)=>{const node=document.createElement(tag);if(value!=null)node.textContent=value;if(cls)node.className=cls;return node;};
  function shape(root,tag,attrs,value){const node=document.createElementNS(ns,tag);for(const[key,v]of Object.entries(attrs))node.setAttribute(key,v);if(value!==undefined)node.textContent=value;root.appendChild(node);return node;}
  function svg(label,viewBox){const node=document.createElementNS(ns,'svg');node.setAttribute('viewBox',viewBox);node.setAttribute('role','img');node.setAttribute('aria-label',label);return node;}
  function bars(parent,rows,average,options={}){
    parent.replaceChildren();const list=el('div',null,'chart-bars'),max=Math.max(1,...rows.map(r=>r.cents||0),average||0);
    rows.forEach((row,index)=>{
      const item=el(options.onSelect?'button':'div',null,'chart-bar-item');if(options.onSelect){item.type='button';item.addEventListener('click',()=>options.onSelect(row));item.title='Ouvrir cette tenue';}
      const label=el('span',null,'chart-bar-label');label.append(el('span',row.name),el('strong',row.cents===null?'À vérifier':euro(row.cents)));
      const track=el('span',null,'chart-bar-track'),fill=el('span',null,'chart-bar-fill');fill.style.width=Math.max(0,(row.cents||0)/max*100)+'%';fill.style.backgroundColor=colors[index%colors.length];track.appendChild(fill);
      if(average!==null&&average!==undefined){const marker=el('span',null,'chart-average-marker');marker.style.left=average/max*100+'%';track.appendChild(marker);}
      item.append(label,track);list.appendChild(item);
    });parent.appendChild(list);
    if(!rows.length)parent.appendChild(el('p','Aucune création pour ce filtre.','chart-empty'));
    if(average!==null&&average!==undefined&&rows.length)parent.appendChild(el('p','┊ Moyenne affichée : '+euro(average),'chart-caption'));
  }
  function donut(parent,totals,options={}){
    parent.replaceChildren();const layout=el('div',null,'chart-donut-layout'),root=svg('Répartition des dépenses en euros','0 0 260 260'),legend=el('div',null,'chart-legend');
    const total=Object.values(totals).reduce((a,b)=>a+b,0),positive=Object.values(totals).reduce((a,b)=>a+Math.max(0,b),0);let offset=0;
    if(options.onSelect)root.setAttribute('role','group');
    shape(root,'circle',{cx:130,cy:130,r:93,fill:'none',stroke:'#3e3047','stroke-width':24});
    Object.entries(totals).forEach(([name,value],i)=>{
      const percent=positive>0?Math.max(0,value)/positive*100:0;
      if(percent){const size=Math.max(0,percent-.8),circle=shape(root,'circle',{cx:130,cy:130,r:93,fill:'none',stroke:colors[i%colors.length],'stroke-width':24,pathLength:100,'stroke-dasharray':size+' '+(100-size),'stroke-dashoffset':-offset,transform:'rotate(-90 130 130)'});shape(circle,'title',{},name+' : '+euro(value));offset+=percent;
        if(options.onSelect){circle.setAttribute('role','button');circle.setAttribute('tabindex','0');circle.setAttribute('aria-label','Voir '+name+' : '+euro(value));circle.setAttribute('aria-pressed',String(options.selected===name));circle.style.cursor='pointer';circle.style.pointerEvents='visiblePainted';const choose=()=>options.onSelect(options.selected===name?'':name);circle.addEventListener('click',choose);circle.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();choose();}});}
      }
      const item=el(options.onSelect?'button':'div',null,'chart-legend-item');if(options.onSelect){item.type='button';item.addEventListener('click',()=>options.onSelect(options.selected===name?'':name));item.setAttribute('aria-pressed',String(options.selected===name));}
      const dot=el('span',null,'legend-dot');dot.style.backgroundColor=colors[i%colors.length];const label=el('span',null,'legend-label');label.append(el('span',name),el('small',percent.toFixed(1)+' % du budget'));item.append(dot,label,el('strong',euro(value)));legend.appendChild(item);
    });
    shape(root,'text',{x:130,y:119,'text-anchor':'middle','font-size':12,fill:'#c0afcb'},'MON BUDGET');shape(root,'text',{x:130,y:147,'text-anchor':'middle','font-size':23,'font-weight':700,fill:'#e4d7fa'},euro(total));layout.append(root,legend);parent.appendChild(layout);
    if(Object.values(totals).some(v=>v<0))parent.appendChild(el('p','Le total inclut les remboursements ; les parts représentent les montants positifs.','chart-caption'));
  }
  function cumulative(parent,rows){
    parent.replaceChildren();let sum=0;const points=rows.filter(r=>r.cents!==null).map(row=>({...row,sum:sum+=row.cents}));
    if(!points.length){parent.appendChild(el('p','Les dépenses apparaîtront après synchronisation.','chart-empty'));return;}
    const root=svg('Dépenses cumulées dans l’ordre d’enregistrement','0 0 600 240'),max=Math.max(1,...points.map(r=>r.sum)),min=Math.min(0,...points.map(r=>r.sum)),span=max-min||1;
    const xy=points.map((p,i)=>[18+i/Math.max(1,points.length-1)*564,215-(p.sum-min)/span*195]);
    const defs=shape(root,'defs',{}),gradient=shape(defs,'linearGradient',{id:'cumul-wash',x1:0,y1:0,x2:0,y2:1});shape(gradient,'stop',{offset:'0%','stop-color':'#b4a0df','stop-opacity':.3});shape(gradient,'stop',{offset:'100%','stop-color':'#b4a0df','stop-opacity':.02});
    [20,85,150,215].forEach(y=>shape(root,'line',{x1:18,x2:582,y1:y,y2:y,stroke:'#503c59','stroke-dasharray':'4 5'}));
    shape(root,'polygon',{points:[...xy,[xy[xy.length-1][0],225],[18,225]].map(p=>p.join(',')).join(' '),fill:'url(#cumul-wash)'});
    shape(root,'polyline',{points:xy.map(p=>p.join(',')).join(' '),fill:'none',stroke:'#b4a0df','stroke-width':3,'stroke-linejoin':'round'});
    const dots=xy.map(([cx,cy],i)=>{const dot=shape(root,'circle',{cx,cy,r:4,fill:'#b4a0df'});shape(dot,'title',{},points[i].name+' : '+euro(points[i].sum));return dot;});
    const insight=el('p',null,'chart-insight'),slider=el('input');slider.type='range';slider.min='0';slider.max=String(points.length-1);slider.value=String(points.length-1);slider.setAttribute('aria-label','Parcourir les créations dans le cumul');
    const update=()=>{const i=Number(slider.value),p=points[i];insight.textContent=(i+1)+' / '+points.length+' · '+p.name+' — '+euro(p.sum)+' cumulés';dots.forEach((dot,j)=>{dot.setAttribute('r',j===i?7:4);dot.setAttribute('fill',j===i?'#e4d7fa':'#957caa');});};slider.addEventListener('input',update);update();
    const total=el('div',null,'chart-cumulative-total');total.append(el('strong',euro(sum)),el('span','au fil de tes créations'));parent.append(total,root,insight,slider,el('p','Ordre d’enregistrement · dates anciennes non inventées','chart-caption'));
  }
  return{bars,donut,cumulative,euro};
})();
