// Trois vues partageant la même connexion et le même brouillon de ticket.
var AtelierRouter = (function () {
  const views = {tenues:'libraryView',scanner:'scannerView',bilan:'bilanView'}, buttons={tenues:'showLibrary',scanner:'showScanner',bilan:'showBilan'};
  let current='';
  function show(view) {
    if(!views[view])view='tenues';if(current===view)return;
    current=view;document.body.dataset.view=view;
    AtelierLibrary.open(view==='tenues');CoutureDashboard.open(view==='bilan');
    for(const [key,id] of Object.entries(views))document.getElementById(id).hidden=key!==view;
    for(const [key,id] of Object.entries(buttons))document.getElementById(id).setAttribute('aria-current',key===view?'page':'false');
    if(typeof window.dispatchEvent==='function')window.dispatchEvent(new CustomEvent('atelier:viewchange',{detail:{view}}));
  }
  function go(view){if(!views[view])view='tenues';if(location.hash!=='#'+view)history.pushState(null,'','#'+view);show(view);}
  for(const [view,id] of Object.entries(buttons))document.getElementById(id).addEventListener('click',()=>go(view));
  document.getElementById('backToTenues').addEventListener('click',()=>go('tenues'));
  window.addEventListener('hashchange',()=>show(location.hash.slice(1)));
  window.addEventListener('popstate',()=>show(location.hash.slice(1)));
  show(location.hash.slice(1)||'tenues');
  return{go};
})();
