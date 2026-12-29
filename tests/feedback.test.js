// 5.2.0: icona del feedback, invio, attesa senza connessione, nessun doppione.
const {chromium}=require('playwright');const assert=require('assert');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[],arrivati=[];let stato=204;
async function open(data){const pg=await b.newPage({viewport:{width:1360,height:900},deviceScaleFactor:2,locale:'it-IT'});pg.setDefaultTimeout(6000);pg.on('pageerror',e=>errs.push(e.stack));
  await pg.route('**/rpc/kairos_feedback_invia',r=>{const h={'access-control-allow-origin':'*','access-control-allow-headers':'*'};if(r.request().method()==='OPTIONS')return r.fulfill({status:200,headers:h});if(!stato)return r.abort();arrivati.push(r.request().postDataJSON());return r.fulfill({status:stato,headers:h})});
  await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify({life:[],v4:2,...data}));await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));return pg}
const scrivi=async(pg,m,t)=>{await pg.click('#fbBtn');await pg.click(`[data-motivo=${m}]`);await pg.fill('#fbTesto',t)};
const coda=pg=>pg.evaluate(()=>S.fb.coda.length),banner=(pg,t)=>pg.waitForFunction(x=>document.getElementById('banner').textContent.includes(x),t);

let pg=await open({});await pg.click('[data-vai=attivita]');await pg.click('#fbBtn');
assert.ok(await pg.isDisabled('#fbSi'));await pg.click('[data-motivo=idea]');assert.ok(await pg.isDisabled('#fbSi'));
await pg.fill('#fbTesto','Prova <b>uno</b>');assert.ok(!await pg.isDisabled('#fbSi'));assert.match(await pg.textContent('#fbDove'),/Attività · versione \d/);
if(process.env.FOTO){await pg.fill('#fbTesto','Vorrei vedere anche le attività di ieri');await pg.screenshot({path:process.env.FOTO});await pg.fill('#fbTesto','Prova <b>uno</b>')}
await pg.click('#penBtn');assert.ok(await pg.isHidden('#fb'));await pg.click('#fbBtn');assert.ok(await pg.isHidden('#pens'));assert.equal(await pg.inputValue('#fbTesto'),'Prova <b>uno</b>');
await pg.click('#fbSi');await banner(pg,'inviato');assert.equal(arrivati.length,1);
const a=arrivati[0];assert.equal(a.p_testo,'Prova <b>uno</b>');assert.equal(a.p_motivo,'idea');assert.equal(a.p_dove.pagina,'Attività');assert.match(a.p_chiave,/^[0-9a-f]{64}$/);assert.match(a.p_id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);assert.equal(await coda(pg),0);
// lo spazio nel testo non avvia il timer
await pg.click('#fbBtn');await pg.focus('#fbTesto');await pg.keyboard.type('a b');assert.equal(await pg.evaluate(()=>!!T.endAt),false);await pg.keyboard.press('Escape');assert.ok(await pg.isHidden('#fb'));await pg.fill('#fbTesto','').catch(()=>{});await pg.evaluate(()=>{fbTesto.value=''});

// senza connessione resta salvato, e parte alla riapertura con lo stesso id e la stessa chiave
stato=0;await scrivi(pg,'non_funziona','Due');await pg.keyboard.press('ControlOrMeta+Enter');await banner(pg,'appena torna');assert.equal(await coda(pg),1);
const dati=await pg.evaluate(()=>JSON.parse(sent.filter(m=>m.type==='save').pop().data));
stato=500;await pg.evaluate(()=>fbInvia());assert.equal(await coda(pg),1);const id=arrivati.pop().p_id;
stato=204;pg=await open(dati);await pg.waitForFunction(()=>S.fb.coda.length===0);assert.equal(arrivati.length,2);assert.equal(arrivati[1].p_id,id);assert.equal(arrivati[1].p_chiave,a.p_chiave);assert.equal(arrivati[1].p_testo,'Due');
assert.deepEqual(errs,[]);console.log('feedback ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
