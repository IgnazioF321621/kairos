// Promemoria completati da Kairos e attività non finite che si riprendono nei giorni dopo.
const {chromium}=require('playwright');const assert=require('assert');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
const pg=await b.newPage({viewport:{width:1040,height:1100},timezoneId:'Europe/Rome'});const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.clock.install({time:new Date('2026-12-28T09:30:00+01:00')});
await pg.addInitScript(()=>{window.sent=[];window.FocusHost={name:'Ignazio',data:'{}',post:m=>window.sent.push(m)}});
await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));await pg.addStyleTag({content:'.vista{display:flex!important;flex-direction:column}.duecol{display:grid!important}.strum2{display:flex!important}'}); /* tutte le sezioni insieme: la navigazione si prova in dashboard.test.js */
const at=(d,h=0)=>new Date(`2026-12-${d}T${String(h).padStart(2,'0')}:00:00+01:00`).getTime();
const src=[{id:'r',title:'Da fare',kind:'rem',on:true}];
const rem=(id,d,title,x={})=>({key:`rem:${id}@2026-12-${d}`,title,cal:'r',priority:0,notes:'',due:at(d),timed:false,recurs:false,...x});
const sync=(d,reminders)=>pg.evaluate(x=>focusSync(x),{day:at(d),calOK:true,remOK:true,remDenied:false,sources:src,events:[],reminders});
const day=async d=>{await pg.clock.setFixedTime(new Date(at(d,9)+18e5));await pg.evaluate(()=>focusTick())};
const task=n=>pg.evaluate(n=>S.tasks.find(t=>t.name===n),n), li=n=>pg.locator('li.task',{hasText:n});
const pom=n=>pg.evaluate(n=>{const t=S.tasks.find(t=>t.name===n);S.currentTask=t.id;T.mode='focus';T.endAt=null;finish(true);T.mode='focus';T.endAt=null;render()},n);
const A=rem('a',28,'Relazione 2 ore'), B=rem('b',28,'Bolletta',{recurs:true}), C=rem('c',28,'Preventivo');
await sync(28,[A,B,C]);await pg.click('#okAll');
// 4 previsti, 3 fatti, non spuntata: il giorno dopo ne resta 1
for(let i=0;i<3;i++)await pom('Relazione 2 ore');
// 2 previsti e fatti: chiede se è completata, e non completa da sola
await pom('Preventivo');assert.equal(await li('Preventivo').locator('.ask').count(),0);
await pom('Preventivo');assert.equal(await li('Preventivo').locator('.ask').count(),1);
assert(!await pg.evaluate(()=>sent.some(m=>m.type==='reminder')));
assert.match(await pg.evaluate(()=>sent.filter(m=>m.type==='notify').at(-1).body),/l’hai completata/);
await pg.screenshot({path:require('os').tmpdir()+'/r1.png'});
await li('Preventivo').getByRole('button',{name:'Ancora 1'}).click();assert.equal((await task('Preventivo')).est,3);
await pom('Preventivo');await li('Preventivo').getByRole('button',{name:'Riprendo domani'}).click();
assert.match(await li('Preventivo').innerText(),/Riprende domani/);assert.equal(await pg.evaluate(()=>slots.has(S.tasks.find(t=>t.name==='Preventivo'))),false);
// spunta: completa in Promemoria e resta in elenco anche quando il promemoria non arriva più
await li('Bolletta').locator('.chk').click();
assert.deepEqual(await pg.evaluate(()=>sent.filter(m=>m.type==='reminder').at(-1)),{type:'reminder',key:B.key,done:true});
await sync(28,[A,C]);assert.equal((await task('Bolletta')).completed,true);
await pg.locator('#tasks .att.done',{hasText:'Bolletta'}).locator('.chk').click();assert.equal(await pg.evaluate(()=>sent.filter(m=>m.type==='reminder').at(-1).done),false);
await li('Bolletta').locator('.chk').click();
await pg.evaluate(k=>focusReminder(k,true,false),B.key);assert.match(await pg.textContent('#banner'),/«Bolletta» in Promemoria/);
// giorno dopo
await day(29);await sync(29,[A,C]);
let t=await task('Relazione 2 ore');assert.deepEqual([t.est,t.done,t.spent],[1,0,3]);
t=await task('Preventivo');assert.deepEqual([t.est,t.done,t.spent,t.wait],[1,0,3,null]);assert.equal(await task('Bolletta'),undefined);
assert.match(await li('Relazione').innerText(),/3 🍅 già fatti/);await pg.screenshot({path:require('os').tmpdir()+'/r2.png'});
// data spostata al 31: esce da oggi e torna quel giorno come proposta, ricordando i pomodori
await pom('Relazione 2 ore');await sync(29,[C]);assert.equal(await task('Relazione 2 ore'),undefined);
await day(31);await sync(31,[rem('a',31,'Relazione 2 ore'),C]);
const p=await pg.evaluate(()=>S.props.find(p=>p.name==='Relazione 2 ore'));assert.deepEqual([p.spent,p.est],[4,1]);
// il pulsante del pannello avvia l'attività che si legge accanto
const shown=await pg.textContent('#nNow');await pg.click('#goBtn');assert.equal(await pg.textContent('#nNow'),shown);assert.equal(await pg.textContent('#nState'),'In corso');
// apertura automatica
await pg.evaluate(()=>focusLogin('approve'));assert(await pg.isChecked('#login'));
assert.deepEqual(errs,[]);console.log('ripresa ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
