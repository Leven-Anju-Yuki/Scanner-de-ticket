const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { harness } = require('./apps-script.cjs');
async function main() {
  const server = harness();
  let rows = [{ children: ['Tissu', '00123', '140', '150', '5,99', ''].map(textContent => ({ textContent })), dataset: {} }];
  const element = () => ({children:[],appendChild(child){this.children.push(child);return child;}});
  rows[0].children.push(element());
  const elements = { totalPrice: {}, sendToSheet: { disabled: false }, saveStatus: {}, openSheet: { hidden: true } };
  const tbody = { querySelectorAll: () => rows, addEventListener() {} };
  let success = 0, payload;
  const stored = new Map();
  stored.set('couture:last-submission', JSON.stringify({serialized:JSON.stringify({rows:[['Tissu','00123','140','150','8.99','5,99']],total:'8.99 €',tenue:'Kimono'}),id:'legacy-submission-id-0001'}));
  const context = vm.createContext({
    crypto, localStorage: { getItem: k => stored.get(k), setItem: (k, v) => stored.set(k, v) },
    console: { error() {} }, alert: message => { if (message.includes('succès')) success++; },
    document: {
      createElement: element,
      getElementById: id => id === 'ticketTable' ? { querySelector: () => tbody } : elements[id],
      querySelector: selector => selector === '.tenue-title' ? { textContent: 'Kimono' } : { addEventListener() {} }
    },
    fetch: async (_, options) => {
      assert.equal(options.credentials, 'omit');
      if (options.method === 'GET') return { ok: true, text: async () => server.context.doGet().text };
      assert.equal(options.headers['Content-Type'], 'text/plain;charset=UTF-8');
      payload = JSON.parse(options.body);
      return { ok: true, text: async () => server.post(payload) };
    }
  });
  vm.runInContext(fs.readFileSync('assets/js/form.js', 'utf8'), context);
  await context.sendToSheets();
  assert.equal(success, 1);
  assert.equal(elements.openSheet.hidden, false);
  const refreshed=[];
  context.CoutureDashboard={afterSave:async()=>{await Promise.resolve();refreshed.push('bilan');}};
  context.AtelierLibrary={afterSave:async()=>{await Promise.resolve();refreshed.push('tenues');}};
  context.CoutureHistory={prepare:()=>({}),afterSave:async()=>{await Promise.resolve();refreshed.push('historique');}};
  await context.sendToSheets();assert.deepEqual(refreshed.sort(),['bilan','historique','tenues'],'Attendre la synchronisation des trois vues après confirmation de l’envoi');
  delete context.CoutureDashboard;delete context.AtelierLibrary;delete context.CoutureHistory;
  assert.deepEqual(payload.rows[0], ['Tissu', '00123', '140', '150', '8.99', '5,99']);
  assert.equal(payload.requestId,'legacy-submission-id-0001','Un ancien envoi sans date conserve son identifiant après la mise à jour');
  assert.equal(server.cells[6][4], 8.99);
  assert.equal(server.cells[6][5], 5.99);
  const firstId = payload.requestId;
  await context.sendToSheets();
  assert.equal(payload.requestId, firstId);
  assert.equal(server.writes(), 1);
  rows[0].children[3].textContent = '200';
  await context.sendToSheets();
  assert.notEqual(payload.requestId, firstId);
  assert.equal(server.writes(), 2);
  context.fetch = async () => { throw Error('CORS simulé'); };
  const previous = success;
  await context.sendToSheets();
  assert.equal(success, previous);
  assert.equal(elements.sendToSheet.disabled, false);
  assert.equal(elements.openSheet.hidden, true);
  assert.ok(elements.saveStatus.textContent.includes('non confirmé'));
  context.fetch = async () => ({ ok: true, text: async () => 'error:Total invalide' });
  await context.sendToSheets();
  assert.equal(success, previous);
  assert.ok(elements.saveStatus.textContent.includes('pas encore publiée'));
  context.fetch = async (_, options) => ({ ok: true, text: async () => options.method === 'GET'
    ? server.context.doGet().text : 'error:Total invalide' });
  await context.sendToSheets();
  assert.equal(success, previous);
  assert.ok(elements.saveStatus.textContent.includes('Total invalide'));
  context.fetch=async(_,options)=>({ok:true,text:async()=>options.method==='GET'?server.context.doGet().text:JSON.stringify({ok:true,warning:'Articles enregistrés ; finition non confirmée. Ne renvoie pas le ticket.'})});
  await context.sendToSheets();assert.match(elements.saveStatus.textContent,/Articles enregistrés/);assert.doesNotMatch(elements.saveStatus.textContent,/Enregistrement non confirmé/);assert.equal(elements.openSheet.hidden,false);
  console.log('OK : site → POST réel en mémoire → serveur, confirmation, nouvel envoi et échec réseau.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
