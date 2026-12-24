// L'ordine dell'elenco decide gli orari; le cose fatte restano visibili e il tempo non si perde.
const {chromium}=require('playwright');const assert=require('assert');const tmp=require('os').tmpdir();
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[];
const at=h=>new Date(`2026-12-28T${h}:00+01:00`).getTime(),T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,...x});
async function open(h,data){
  const pg=await b.newPage({viewport:{width:1040,height:1500},timezoneId:'Europe/Rome',locale:'it-IT',deviceScaleFactor:2});pg.on('pageerror',e=>errs.push(e.message));
  await pg.clock.install({time:new Date(at(h))});
  await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify({day:'2026-12-28',life:[],...data}));
  await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));return pg;
}
let pg=await open('09:00',{currentTask:'a',tasks:[T('a','Relazione',2),T('b','Posta',1,{prio:3}),T('c','Archivio',1),T('d','Telefonata',1,{at:900}),T('e','Riunione',2,{at:660,dur:60,src:{kind:'cal',key:'cal:e'},orig:'Riunione'})]});
const li=n=>pg.locator('#tasks li.task',{hasText:n});
const view=()=>pg.evaluate(()=>taskView().map(t=>t.name+' '+(slots.get(t)?hm(slots.get(t).from):'-')));
// passaggio alla 2.7.0: l'ordine di prima (priorità) diventa l'ordine dell'elenco
assert.deepEqual(await view(),['Posta 09:00','Relazione 09:30','Archivio 10:30','Riunione 11:00','Telefonata 15:00']);
// trascino Archivio in cima: prende il primo posto e gli altri scalano
await li('Archivio').dragTo(li('Posta'),{targetPosition:{x:100,y:4}});
assert.deepEqual(await view(),['Archivio 09:00','Posta 09:30','Relazione 10:00','Riunione 11:00','Telefonata 15:00']);
assert.equal(await pg.textContent('#nNow'),'Archivio');assert.equal(await pg.evaluate(()=>S.currentTask),'c');
await pg.locator('#taskCard').screenshot({path:tmp+'/o1.png'});
// l'orario fisso trascinato diventa libero, la riunione no
await li('Telefonata').dragTo(li('Archivio'),{targetPosition:{x:100,y:4}});assert.equal((await view())[0],'Telefonata 09:00');
await li('Riunione').dragTo(li('Telefonata'),{targetPosition:{x:100,y:4}});assert((await view()).includes('Riunione 11:00'));assert.match(await pg.textContent('#banner'),/resta alle 11:00/);
// con il timer in corso, chi sale in cima è la prossima
await pg.click('#startBtn');assert.equal(await pg.evaluate(()=>S.currentTask),'d');
await li('Relazione').dragTo(li('Archivio'),{targetPosition:{x:100,y:4}});assert.equal(await pg.evaluate(()=>S.currentTask),'d');assert.deepEqual((await view()).slice(0,2),['Telefonata 09:00','Relazione 09:30']);
// completare a metà ferma il pomodoro e salva i minuti
await pg.clock.fastForward(18*60000);await pg.evaluate(()=>focusTick());await li('Telefonata').locator('.chk').click();
assert.deepEqual(await pg.evaluate(()=>[!!T.endAt,S.log.map(l=>[l.min,l.name,l.part]),S.finished[0].used]),[false,[[18,'Telefonata',true]],1]);
assert.match(await pg.innerText('#doneList'),/Telefonata[\s\S]*18 min/);assert.match(await pg.innerHTML('#gPom'),/>0</);
// il prossimo pomodoro non va all'attività completata
await pg.click('#startBtn');assert.equal(await pg.evaluate(()=>S.currentTask),'a');
await pg.clock.fastForward(25*60000);await pg.evaluate(()=>focusTick());assert.equal(await pg.evaluate(()=>S.tasks.find(t=>t.id==='a').done),1);
// salta: i minuti restano
await pg.evaluate(()=>{setMode('focus',true)});await pg.clock.fastForward(10*60000);await pg.click('#skipBtn');assert.equal(await pg.evaluate(()=>S.log.at(-1).min),10);
// spuntata senza timer: si aggiunge il tempo
await li('Posta').locator('.chk').click();const pd=pg.locator('#doneList li',{hasText:'Posta'});await pd.locator('.when').click();await pd.locator('input').fill('40');await pg.keyboard.press('Enter');assert.match(await pd.innerText(),/40 min/);
// pomodoro all'attività sbagliata: si corregge
await pg.click('[data-fold=log]');await pg.locator('.logrow select').nth(1).selectOption({label:'Archivio'});
assert.deepEqual(await pg.evaluate(()=>['a','c'].map(i=>S.tasks.find(t=>t.id===i).done)),[0,1]);
await pg.evaluate(()=>scrollTo(0,0));await pg.locator('#taskCard').screenshot({path:tmp+'/o2.png'});
// clic su un'attività: vale più della proposta dell'orario
await pg.evaluate(()=>setMode('focus'));await li('Archivio').locator('.nm').click();assert.equal(await pg.textContent('#nNow'),'Archivio');await pg.click('#goBtn');assert.equal(await pg.evaluate(()=>S.currentTask),'c');
// completati in Promemoria: contano tra le fatte
const src={kind:'rem',key:'rem:x@2026-12-28'};
pg=await open('12:30',{currentTask:'x',tasks:[T('x','Pulizia Mac',2,{src,orig:'Pulizia Mac',done:2})],props:[{name:'Bolletta',est:1,from:'Promemoria',src:{kind:'rem',key:'rem:y'}},{name:'Tolta',est:1,from:'Promemoria',src:{kind:'rem',key:'rem:z'}}],
 log:[{t:at('10:45'),min:25,task:'x'},{t:at('11:15'),min:25,task:'x'}]});
await pg.evaluate(x=>focusSync(x),{day:at('00:00'),calOK:true,remOK:true,remDenied:false,sources:[],reminders:[],events:[],done:[{key:src.key,title:'Pulizia Mac',at:at('11:20')},{key:'rem:y',title:'Bolletta',at:at('12:00')}]});
assert.match((await pg.innerText('#doneList')).replace(/\s+/g,' '),/Pulizia Mac alle 11:20 · 50 min .*Bolletta alle 12:00/);assert(!/Tolta/.test(await pg.innerText('#doneList')));
assert.match(await pg.innerHTML('#gTasks'),/>2</);assert.match(await pg.innerText('#wkBars'),/Pulizia Mac/);assert(!await pg.evaluate(()=>sent.some(m=>m.type==='reminder')));
assert.deepEqual(errs,[]);console.log('ordine ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
