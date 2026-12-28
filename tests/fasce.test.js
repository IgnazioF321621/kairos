// 4.0.0: impegni senza pomodoro, fasce piene, svuota mente, rotta, revisione, mappa dell'anno.
const {chromium}=require('playwright');const assert=require('assert');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[];
const at=(h,d='2026-12-28')=>new Date(`${d}T${h}:00+01:00`).getTime(),T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,...x});
async function open(when,data){const pg=await b.newPage({viewport:{width:1280,height:1100},timezoneId:'Europe/Rome',locale:'it-IT'});pg.setDefaultTimeout(6000);pg.on('pageerror',e=>errs.push(e.stack));await pg.clock.install({time:new Date(when)});
  await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify({day:'2026-12-28',life:[],v4:2,...data}));await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));await pg.evaluate(()=>vai('attivita'));return pg}
const E=(k,title,a,z,x={})=>({key:'cal:'+k,title,cal:'c',allDay:false,free:false,from:at(a),to:at(z),...x});
const sync=(pg,events,d='2026-12-28',reminders=[])=>pg.evaluate(x=>focusSync(x),{day:at('00:00',d),calOK:true,remOK:true,remDenied:false,sources:[],done:[],reminders,events});
const li=(pg,n)=>pg.locator('#tasks .att:not(.done)',{hasText:n}),text=(pg,s)=>pg.textContent(s);
const slot=(pg,n)=>pg.evaluate(n=>{const s=slots.get(S.tasks.find(t=>t.name===n));return s?hm(s.from)+'-'+hm(s.to):null},n);
// --- impegni: tempo occupato, mai proposte, mai pomodoro da soli
const EV=[E('i','Inter – Atalanta','20:45','22:30'),E('l@1','Lettura del libro','19:00','19:45'),E('g','Compleanno','00:00','23:59',{allDay:true})];
let pg=await open(at('10:00'),{tasks:[T('a','Relazione',2),T('b','Vecchia riunione',1,{at:660,dur:30,src:{kind:'cal',key:'cal:l@0'},orig:'Lettura del libro'})],auto:{'cal:l':{}},v4:0});
await sync(pg,EV);assert.deepEqual(await pg.evaluate(()=>[S.props.length,S.tasks.map(t=>t.name)]),[0,['Relazione']]);assert.equal(await pg.locator('#tasks [data-f=s] .ev').count(),2);assert.match(await text(pg,'#allDay'),/Compleanno/);
assert.match(await text(pg,'#tasks [data-f=s] .libero'),/^1h liberi/);
// Kairos non ci mette niente sopra
await pg.evaluate(()=>{['Uno','Due','Tre'].forEach(n=>addTask(n,'s'));render()});assert.equal(await pg.evaluate(()=>S.tasks.some(t=>(slots.get(t)?.segs||[]).some(([a,z])=>S.busy.some(e=>a<e.to&&z>e.from)))),false);assert.match(await text(pg,'#tasks [data-f=s] .libero'),/^Troppo piena: un’attività/);
// ...ma Ignazio può farlo apposta, e tornare indietro
const ev=li(pg,'Inter'),box=await ev.boundingBox();await li(pg,'Tre').dragTo(ev,{targetPosition:{x:80,y:box.height/2}});assert.equal(await slot(pg,'Tre'),'20:45-21:10');assert.match(await text(pg,'#banner'),/durante «Inter/);await pg.click('#banner button');assert.equal(await slot(pg,'Tre'),null);
await pg.evaluate(()=>{S.tasks=S.tasks.filter(t=>t.id==='a');render()});
// il pomodoro si accende sul singolo impegno e si ricorda; gli altri restano fermi
await li(pg,'Lettura').click();await li(pg,'Lettura').getByRole('button',{name:'Usa il pomodoro'}).click();assert.deepEqual(await pg.evaluate(()=>S.tasks.map(t=>t.name)),['Relazione','Lettura del libro']);assert.equal(await slot(pg,'Lettura del libro'),'19:00-19:45');
await sync(pg,EV);assert.equal(await pg.evaluate(()=>S.tasks.length),2);assert.equal(await li(pg,'Lettura').count(),1);
await pg.clock.setFixedTime(new Date(at('09:00','2026-12-29')));await pg.evaluate(()=>focusTick());assert.equal(await pg.evaluate(()=>S.tasks.length),1);
await sync(pg,[E('l@2','Lettura del libro','19:00','19:45',{from:at('19:00','2026-12-29'),to:at('19:45','2026-12-29')})],'2026-12-29');assert.equal(await pg.evaluate(()=>S.tasks[1]?.name),'Lettura del libro');
await li(pg,'Lettura').locator('.nm').click();await li(pg,'Lettura').getByRole('button',{name:'Senza pomodoro'}).click();assert.equal(await pg.evaluate(()=>S.tasks.length),1);assert.equal(await pg.locator('#tasks .ev',{hasText:'Lettura'}).count(),1);
await sync(pg,[E('l@2','Lettura del libro','19:00','19:45',{from:at('19:00','2026-12-29'),to:at('19:45','2026-12-29')})],'2026-12-29');assert.equal(await pg.evaluate(()=>S.tasks.length+S.props.length),1);
assert(!await pg.evaluate(()=>sent.some(m=>m.type==='reminder')));
// --- fascia piena: l'attività resta dove l'ha messa, con «Risistema» si propone un'altra fascia
pg=await open(at('10:00'),{tasks:[T('a','Lunga',4,{f:'m'}),T('b','Media',2,{f:'m'})]});assert.match(await text(pg,'#tasks [data-f=m] .libero'),/un’attività non ci sta/);assert.match(await li(pg,'Media').innerText(),/Non ci sta in questa fascia/);
await pg.evaluate(()=>openFix());assert.equal(await pg.getByLabel('Media',{exact:true}).inputValue(),'p');assert.equal(await pg.evaluate(()=>S.tasks[1].f),'m');await pg.click('#fixYes');assert.equal(await slot(pg,'Media'),'14:30-15:25');
// un'attività della sera fatta partire di mattina ha subito il suo tempo
await pg.evaluate(()=>{const t=addTask('Serale','s');S.currentTask=t.id;picked=t.id;start()});assert.equal(await slot(pg,'Serale'),'10:00-10:25');await pg.evaluate(()=>setMode('focus'));
// intervallo: nessuna attività tra le 12:30 e le 14:30
assert.equal(await pg.evaluate(()=>S.tasks.some(t=>(slots.get(t)?.segs||[]).some(([a,z])=>a<870&&z>750))),false);
// --- aggiungere scrivendo nella fascia
await pg.locator('#tasks [data-f=s] .agg button').click();await pg.keyboard.type('Leggere 50 min');await pg.keyboard.press('Enter');assert.deepEqual(await pg.evaluate(()=>{const t=S.tasks.at(-1);return [t.name,t.f,t.est]}),['Leggere 50 min','s',2]);
// --- svuota mente, anche con il timer in corso
await pg.evaluate(()=>{setMode('focus');vai('oggi')});await pg.click('#goBtn');await pg.click('#penBtn');await pg.keyboard.type('Idea <b>regalo</b>');await pg.keyboard.press('Enter');await pg.keyboard.type('Tappeto');await pg.keyboard.press('Enter');assert.equal(await pg.evaluate(()=>!!T.endAt),true);
await pg.click('#penGo');assert.equal(await pg.locator('#penList .pen').count(),2);assert.equal(await pg.locator('#penList b').count(),0);
await pg.locator('.pen',{hasText:'Tappeto'}).dragTo(pg.locator('#tasks [data-f=p] .agg'));assert.deepEqual(await pg.evaluate(()=>[S.pens.length,S.tasks.at(-1).name,S.tasks.find(t=>t.name==='Tappeto').f,S.tasks.find(t=>t.name==='Tappeto').once]),[1,await pg.evaluate(()=>S.tasks.at(-1).name),'p',true]);
await pg.locator('.pen .pn').click();await pg.locator('.pen').getByRole('button',{name:'In sera'}).click();assert.equal(await pg.evaluate(()=>S.pens.length),0);
// fatta una volta, domani non torna; quelle di ogni giorno sì
await li(pg,'Tappeto').locator('.chk').click();await li(pg,'Media').locator('.chk').click();await pg.evaluate(()=>setMode('focus'));await pg.clock.setFixedTime(new Date(at('08:00','2026-12-29')));await pg.evaluate(()=>focusTick());const names=await pg.evaluate(()=>S.tasks.map(t=>t.name));assert(!names.includes('Tappeto')&&names.includes('Media'));
// --- rotta: scritta, messa in una fascia, i pomodori contano
pg=await open(at('10:00'),{tasks:[]});await pg.evaluate(()=>vai('oggi'));await pg.locator('#tris .link').click();await pg.keyboard.type('Finire la relazione');await pg.keyboard.press('Enter');
await pg.locator('#mese .link').click();await pg.keyboard.type('Zero arretrati');await pg.keyboard.press('Enter');assert.match(await text(pg,'#mese'),/Zero arretrati/);assert.equal(await text(pg,'#meseT'),'Obiettivo di dicembre');
await pg.getByRole('button',{name:'Mettila in una fascia'}).click();await pg.locator('#tris .fsc button',{hasText:'Mattina'}).click();assert.match(await text(pg,'#tris'),/oggi alle 10:00/);
await pg.click('#goBtn');await pg.clock.fastForward(25*60000);await pg.evaluate(()=>focusTick());assert.match(await text(pg,'#tris'),/1 pomodoro questa settimana/);
// mese nuovo: si sceglie un altro obiettivo
await pg.evaluate(()=>{T.endAt=null;setMode('focus')});await pg.clock.setFixedTime(new Date(at('10:00','2027-01-02')));await pg.evaluate(()=>focusTick());assert.match(await text(pg,'#mese'),/Scegli l’obiettivo/);
// --- domenica: avviso, tre risposte, la rotta nuova
await pg.clock.setFixedTime(new Date(at('18:05','2027-01-03')));await pg.evaluate(()=>{focusTick();focusTick()});assert.equal(await pg.evaluate(()=>sent.filter(m=>m.type==='notify'&&/revisione/.test(m.title)).length),1);
await pg.click('#revGo');await pg.fill('#revA','Mattine tranquille');await pg.evaluate(()=>render());assert.equal(await pg.inputValue('#revA'),'Mattine tranquille');
await pg.fill('#revP0','Preventivo');await pg.fill('#revP1','Tre allenamenti');await pg.locator('#revP1').blur();await pg.clock.runFor(50);await pg.locator('#revIdee button').first().click();await pg.click('#revOk');
assert.deepEqual(await pg.evaluate(()=>S.rotta.map(r=>r.name)),['Preventivo','Tre allenamenti','Finire la relazione']);assert(await pg.isVisible('#panel'));assert(!await pg.isVisible('#revGo'));
await pg.evaluate(()=>vai('settimana'));assert.match(await text(pg,'#wkRotta'),/Finire la relazione.*Mattine tranquille/s);assert.match(await text(pg,'#wkFasce'),/Mattina25 min/);
await pg.clock.setFixedTime(new Date(at('09:00','2027-01-04')));await pg.evaluate(()=>focusTick());assert.equal(await pg.inputValue('#revA'),'');assert.equal(await pg.evaluate(()=>S.rotta.length),3);
// --- mappa dell'anno
assert.equal(await pg.locator('#heat i').count(),371);assert.match(await text(pg,'#numeri'),/^1giorno con almeno un pomodoro1pomodoro1giorno di fila/);
// --- orari delle fasce: si cambiano, senza sovrapporsi
await pg.evaluate(()=>vai('impostazioni'));const f=n=>pg.getByLabel(n,{exact:true});await f('Mattina, fine').fill('13:00');await f('Mattina, fine').blur();assert.equal(await pg.evaluate(()=>S.plan.fasce.m[1]),'13:00');
await f('Pomeriggio, inizio').fill('12:00');await f('Pomeriggio, inizio').blur();assert.equal(await pg.evaluate(()=>S.plan.fasce.p[0]),'14:30');assert.match(await text(pg,'#fasceNote'),/sovrappongono/);
assert.deepEqual(errs,[]);console.log('fasce ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
