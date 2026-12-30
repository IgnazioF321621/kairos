// 5.2.0: icona del feedback, foto, salvataggio nella cartella del Mac (lo scrive Feedback.swift).
const {chromium}=require('playwright');const assert=require('assert');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[];
const pg=await b.newPage({viewport:{width:1360,height:900},deviceScaleFactor:2,locale:'it-IT'});pg.setDefaultTimeout(6000);pg.on('pageerror',e=>errs.push(e.stack));
await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify({life:[],v4:2}));
await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));
const ultimi=t=>pg.evaluate(t=>sent.filter(m=>m.type===t),t),banner=()=>pg.textContent('#banner');

await pg.click('[data-vai=settimana]');await pg.click('#fbBtn');assert.ok(await pg.isDisabled('#fbSi'));
await pg.click('[data-motivo=idea]');assert.ok(await pg.isDisabled('#fbSi'));
// lo spazio nel testo non avvia il timer
await pg.focus('#fbTesto');await pg.keyboard.type('Vorrei vedere anche le attività di ieri');assert.equal(await pg.evaluate(()=>!!T.endAt),false);
assert.ok(!await pg.isDisabled('#fbSi'));assert.match(await pg.textContent('#fbDove'),/Settimana · versione \d/);
// chiudere o aprire Svuota mente non perde il testo
await pg.click('#penBtn');assert.ok(await pg.isHidden('#fb'));await pg.click('#fbBtn');assert.ok(await pg.isHidden('#pens'));assert.match(await pg.inputValue('#fbTesto'),/di ieri/);
// la foto: il riquadro sparisce, poi torna con l'anteprima
const foto=(await pg.screenshot({type:'jpeg',quality:60,scale:'css'})).toString('base64');
await pg.click('#fbScatta');await pg.waitForFunction(()=>sent.some(m=>m.type==='feedbackFoto'));assert.ok(await pg.isHidden('#fb'));
await pg.evaluate(()=>focusFoto('','niente foto'));assert.ok(await pg.isVisible('#fb'));assert.equal(await banner(),'niente foto');
await pg.click('#fbIncolla');assert.equal((await ultimi('feedbackIncolla')).length,1);
await pg.evaluate(f=>focusFoto(f,''),foto);assert.ok(await pg.isVisible('#fbImg'));assert.ok(await pg.isHidden('#fbVuota'));
if(process.env.FOTO){await pg.evaluate(()=>{banner.style.display='none'});await pg.screenshot({path:process.env.FOTO})}
// se il salvataggio non riesce resta tutto lì
await pg.keyboard.press('ControlOrMeta+Enter');if(!(await ultimi('feedback')).length)await pg.click('#fbSi');
assert.ok(await pg.isDisabled('#fbSi'));await pg.evaluate(()=>focusFeedback(false));assert.match(await pg.inputValue('#fbTesto'),/di ieri/);assert.ok(await pg.isVisible('#fbImg'));
await pg.click('#fbSi');const [,m]=await ultimi('feedback');assert.equal(m.motivo,'Un’idea');assert.equal(m.foto,foto);assert.equal(m.dove.pagina,'Settimana');assert.equal(m.testo,'Vorrei vedere anche le attività di ieri');
await pg.evaluate(()=>focusFeedback(true));assert.ok(await pg.isHidden('#fb'));assert.match(await banner(),/Feedback salvato/);
await pg.click('#fbBtn');assert.equal(await pg.inputValue('#fbTesto'),'');assert.ok(await pg.isHidden('#fbImg'));assert.ok(await pg.isDisabled('#fbSi'));await pg.keyboard.press('Escape');assert.ok(await pg.isHidden('#fb'));
// il feedback non finisce nei dati di Kairos
assert.ok(!(await pg.evaluate(()=>JSON.stringify(S))).includes('di ieri'));
assert.deepEqual(errs,[]);console.log('feedback ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
