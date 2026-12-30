// L'ordine dell'elenco decide gli orari; le cose fatte restano visibili e il tempo non si perde.
const {chromium}=require('playwright');const assert=require('assert');const tmp=require('os').tmpdir();
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[];
const at=h=>new Date(`2026-12-28T${h}:00+01:00`).getTime(),T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,...x});
async function open(h,data){
  const pg=await b.newPage({viewport:{width:1040,height:3000},timezoneId:'Europe/Rome',locale:'it-IT',deviceScaleFactor:2});pg.on('pageerror',e=>errs.push(e.message));
  await pg.clock.install({time:new Date(at(h))});
  await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify({day:'2026-12-28',life:[],v4:2,pom:{riunione:true},...data}));
  await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));await pg.addStyleTag({content:'.vista{display:flex!important;flex-direction:column}.duecol{display:grid!important}.apri>.strum2,.done>.strum2{display:flex!important}'}); /* tutte le sezioni insieme: la navigazione si prova in dashboard.test.js */return pg;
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
// l'orario fisso trascinato diventa libero, la riunione no
await li('Telefonata').dragTo(li('Archivio'),{targetPosition:{x:100,y:4}});assert.equal((await view())[0],'Telefonata 09:00');await pg.waitForFunction(()=>!document.getAnimations().length); // le righe stanno ancora scivolando al loro posto
await li('Riunione').dragTo(li('Telefonata'),{targetPosition:{x:100,y:4}});assert((await view()).includes('Riunione 11:00'));assert.match(await pg.textContent('#banner'),/resta alle 11:00/);
// con il timer in corso, chi sale in cima è la prossima
await pg.click('#goBtn');assert.equal(await pg.evaluate(()=>S.currentTask),'d');await pg.waitForFunction(()=>!document.getAnimations().length);
await li('Relazione').dragTo(li('Archivio'),{targetPosition:{x:100,y:4}});assert.equal(await pg.evaluate(()=>S.currentTask),'d');assert.deepEqual((await view()).slice(0,3),['Telefonata 09:00','Relazione 09:30','Archivio 10:30']);
// completare a metà ferma il pomodoro e salva i minuti
await pg.clock.fastForward(18*60000);await pg.evaluate(()=>focusTick());await li('Telefonata').locator('.chk').click();
assert.deepEqual(await pg.evaluate(()=>[!!T.endAt,S.log.map(l=>[l.min,l.name,l.part]),S.finished[0].used]),[false,[[18,'Telefonata',true]],1]);
assert.match(await pg.innerText('#tasks .att.done'),/Telefonata[\s\S]*18 min/);assert.match(await pg.textContent('#gPom'),/^0 su/);
// il prossimo pomodoro non va all'attività completata
await pg.click('#goBtn');assert.equal(await pg.evaluate(()=>S.currentTask),'a');
await pg.clock.fastForward(25*60000);await pg.evaluate(()=>focusTick());assert.equal(await pg.evaluate(()=>S.tasks.find(t=>t.id==='a').done),1);
// salta: i minuti restano
await pg.evaluate(()=>{setMode('focus',true)});await pg.clock.fastForward(10*60000);await pg.click('#skipBtn');assert.equal(await pg.evaluate(()=>S.log.at(-1).min),10);
// spuntata senza timer: si aggiunge il tempo
await li('Posta').locator('.chk').click();const pd=pg.locator('#tasks .att.done',{hasText:'Posta'});await pd.locator('.cnt .len').click();await pd.locator('input').fill('40');await pg.keyboard.press('Enter');assert.match(await pd.innerText(),/40 min/);
// pomodoro all'attività sbagliata: si corregge
await pg.click('[data-fold=log]');await pg.locator('.logrow select').nth(1).selectOption({label:'Archivio'});
assert.deepEqual(await pg.evaluate(()=>['a','c'].map(i=>S.tasks.find(t=>t.id===i).done)),[0,1]);
await pg.evaluate(()=>scrollTo(0,0));
// guardare un'attività non la sceglie; il suo pulsante sì, e vale più dell'orario
await pg.evaluate(()=>setMode('focus'));const prima=await pg.textContent('#nNow');await li('Archivio').locator('.nm').click();assert.equal(await pg.textContent('#nNow'),prima);await li('Archivio').locator('.parti').click();assert.equal(await pg.textContent('#nNow'),'Archivio');assert.equal(await pg.evaluate(()=>S.currentTask),'c');
// completati in Promemoria: contano tra le fatte
const src={kind:'rem',key:'rem:x@2026-12-28'};
pg=await open('12:30',{currentTask:'x',tasks:[T('x','Pulizia Mac',2,{src,orig:'Pulizia Mac',done:2})],props:[{name:'Bolletta',est:1,from:'Promemoria',src:{kind:'rem',key:'rem:y'}},{name:'Tolta',est:1,from:'Promemoria',src:{kind:'rem',key:'rem:z'}}],
 log:[{t:at('10:45'),min:25,task:'x'},{t:at('11:15'),min:25,task:'x'}]});
await pg.evaluate(x=>focusSync(x),{day:at('00:00'),calOK:true,remOK:true,remDenied:false,sources:[],reminders:[],events:[],done:[{key:src.key,title:'Pulizia Mac',at:at('11:20')},{key:'rem:y',title:'Bolletta',at:at('12:00')}]});
const fatte=(await pg.locator('#tasks .att.done').allInnerTexts()).join(' ').replace(/\s+/g,' ');assert.match(fatte,/Pulizia Mac fatta alle 11:20 · 50 min .*Bolletta fatta alle 12:00/);assert(!/Tolta/.test(fatte));
assert.match(await pg.textContent('#gTasks'),/^2 su/);assert.match(await pg.innerText('#wkBars'),/Pulizia Mac/);assert(!await pg.evaluate(()=>sent.some(m=>m.type==='reminder')));
// le cose fatte restano: nella giornata e nel calendario Kairos
pg=await open('10:00',{tasks:[T('a','Scrivere',2),T('b','Posta',1),T('m','Riunione',2,{at:540,dur:45,src:{kind:'cal',key:'cal:m'},orig:'Riunione'}),T('r','Bolletta',1,{src:{kind:'rem',key:'rem:r'},orig:'Bolletta'})]});
const sync=(h,rem=[{key:'rem:r',title:'Bolletta',cal:'q',priority:0,recurs:false,due:at('00:00')}])=>pg.evaluate(x=>focusSync(x),{day:at('00:00'),calOK:true,remOK:true,remDenied:false,sources:[],reminders:rem,events:[{key:'cal:m',title:'Riunione',cal:'q',allDay:false,free:false,from:at('09:00'),to:at('09:45')}],done:[]});
const go=async h=>{for(const x of [0,5000]){await pg.clock.setFixedTime(new Date(at(h)+x));await pg.evaluate(()=>focusTick())}};
const cal=()=>pg.evaluate(()=>sent.filter(m=>m.type==='calendar').at(-1).entries.map(e=>`${e.title} ${hm(minOf(e.from))}-${hm(minOf(e.to))}`));
const agenda=async()=>(await pg.locator('#agenda div').allInnerTexts()).map(x=>x.replace(/\s+/g,' '));
await sync();await pg.click('[data-fold=day]');
await li('Riunione').locator('.chk').click();await li('Bolletta').locator('.chk').click();
await pg.evaluate(()=>{S.currentTask='a';start()});await go('10:25');await pg.evaluate(()=>{setMode('focus')});await li('Scrivere').locator('.chk').click();
await go('11:00');await li('Posta').locator('.chk').click();await go('11:01');
console.log(await cal(),await agenda());
assert.deepEqual(await cal(),['✓ Bolletta 09:45-10:00','✓ Scrivere 10:00-10:25','✓ Posta 10:35-11:00']);
let g=await agenda();for(const x of ['09:00–09:45 ✓ Riunione Fatta','10:00–10:25 ✓ Scrivere Fatta','10:35–11:00 ✓ Posta Fatta'])assert(g.includes(x),x);assert(g.some(x=>/✓ Bolletta/.test(x)));
await pg.evaluate(()=>scrollTo(0,0));await pg.screenshot({path:tmp+'/d1.png',clip:{x:0,y:0,width:1040,height:640}});
// spunta non arrivata in Promemoria: si riprova alla sincronizzazione, poi basta
const posts=()=>pg.evaluate(()=>sent.filter(m=>m.type==='reminder').length);assert.equal(await posts(),1);
await pg.evaluate(()=>focusReminder('rem:r',true,false));await sync();assert.equal(await posts(),2);await pg.evaluate(()=>focusReminder('rem:r',true,true));await sync();assert.equal(await posts(),2);
// il giorno dopo ieri resta com'era
await pg.clock.setFixedTime(new Date('2026-12-29T08:00:00+01:00'));await pg.evaluate(()=>{sent.length=0;focusTick();focusTick()});
assert.deepEqual(await pg.evaluate(()=>sent.filter(m=>m.type==='calendar')[0].entries.map(e=>e.title)),['✓ Bolletta','✓ Scrivere','✓ Posta']);
// e nessuno lo tocca più nei giorni seguenti
await pg.evaluate(()=>{sent.length=0});await pg.clock.setFixedTime(new Date('2026-12-30T08:00:00+01:00'));await pg.evaluate(()=>{focusTick();focusTick()});assert(!await pg.evaluate(()=>sent.some(m=>m.type==='calendar'&&dayKey(m.day)==='2026-12-28')));
assert.deepEqual(errs,[]);console.log('ordine ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
