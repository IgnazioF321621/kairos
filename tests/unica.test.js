// 6.0.0: tutto in Oggi, ore fisse che non si accavallano, voci spostate nell'app Calendario.
const {chromium}=require('playwright');const assert=require('assert');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[],G=n=>`2026-12-${28+n}`;
const at=(h,n=0)=>new Date(`${G(n)}T${h}:00+01:00`).getTime(),T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,...x});
async function open(h,data){const pg=await b.newPage({viewport:{width:1062,height:1004},timezoneId:'Europe/Rome',locale:'it-IT'});pg.setDefaultTimeout(6000);pg.on('pageerror',e=>errs.push(e.stack));await pg.clock.install({time:new Date(at(h))});
  await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify({day:'2026-12-28',life:[],v4:2,plan:{brief:'2026-12-28',every:0},...data}));await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));return pg}
const E=(k,title,a,z,n=0)=>({key:'cal:'+k,title,cal:'c',allDay:false,free:false,from:at(a,n),to:at(z,n)});
const sync=(pg,events=[],x={},n=0)=>pg.evaluate(x=>focusSync(x),{day:at('00:00',n),calOK:true,remOK:true,remDenied:false,sources:[],done:[],reminders:[],events,...x});
const ore=(pg,n)=>pg.evaluate(n=>{const s=slots.get(S.tasks.find(t=>t.name===n));return s?s.segs.map(g=>g.map(hm).join('-')).join(' '):null},n);
const li=(pg,n)=>pg.locator('#tasks .att').filter({has:pg.locator('.nm',{hasText:n})}),ban=pg=>pg.textContent('#banner'),btn=(l,name)=>l.getByRole('button',{name,exact:true});
const giorno=async(pg,h,n)=>{await pg.clock.setFixedTime(new Date(at(h,n)));await pg.evaluate(()=>focusTick())};

// --- una pagina sola: ogni voce si apre lì
let pg=await open('08:00',{tasks:[T('a','Relazione',2,{f:'m'}),T('b','Posta',1,{f:'m',done:1,completed:true})],log:[{t:at('07:30'),min:25,task:'b',name:'Posta'}],finished:[{t:at('07:30'),id:'b',name:'Posta',est:1,used:1}],life:[{id:'p',name:'Passeggiata',from:'16:30',to:'17:00',days:[0,1,2,3,4,5,6]}],rotta:[{id:'r',name:'Libro'}]});await sync(pg,[E('i','Riunione','19:00','20:00')]);
assert.deepEqual(await pg.locator('.testa nav button').allInnerTexts(),['Oggi','Settimana','Impostazioni']);
assert((await pg.locator('#tasks').boundingBox()).y<700,'le fasce si vedono senza scorrere');
const r=li(pg,'Relazione');await r.locator('.nm').click();assert.equal(await pg.locator('#tasks .strum2:visible').count(),1);
for(const n of ['Inizia ora','Mattina','Pomeriggio','Sera','Domani','A un’ora precisa','Priorità','Dividi in passi','Ogni giorno','Rinomina','Elimina'])assert.equal(await btn(r,n).count(),1,n);assert.equal(await r.locator('.dataG:visible').count(),1);
await btn(r,'Pomeriggio').click();assert.equal(await ore(pg,'Relazione'),'14:30-15:25');assert.equal(await btn(r,'Pomeriggio').getAttribute('aria-pressed'),'true');
await btn(r,'A un’ora precisa').click();await r.locator('input[type=time]').fill('17:30');await pg.keyboard.press('Enter');assert.equal(await ore(pg,'Relazione'),'17:30-18:25');
// fatta: tempo, ripetizione, si riapre
const f=li(pg,'Posta');await f.locator('.nm').click();assert.equal(await pg.locator('#tasks .strum2:visible').count(),1);await btn(f,'25 min').click();await f.locator('input').fill('40');await pg.keyboard.press('Enter');assert.match(await f.innerText(),/40 min/);
await btn(f,'Ogni giorno').click();assert.equal(await pg.evaluate(()=>S.tasks.find(t=>t.id==='b').once),true);await btn(f,'Da rifare').click();assert.equal(await pg.evaluate(()=>S.tasks.find(t=>t.id==='b').completed),false);
// impegno e tempo per me
await li(pg,'Riunione').click();assert(await btn(li(pg,'Riunione'),'Usa il pomodoro').isVisible());
await li(pg,'Passeggiata').locator('.nm').click();await btn(li(pg,'Passeggiata'),'Salta oggi').click();assert.equal(await li(pg,'Passeggiata').count(),0);await pg.click('#banner button');assert.equal(await li(pg,'Passeggiata').count(),1);
await li(pg,'Passeggiata').locator('input[type=time]').first().fill('16:00');await pg.keyboard.press('Enter');await pg.clock.runFor(50);assert.match(await li(pg,'Passeggiata').innerText(),/16:00–16:30/);

// --- il caso di Ignazio: un'ora fissa di ogni giorno e un impegno nello stesso momento
const libere=pg=>pg.evaluate(()=>{const l=S.tasks.filter(todo).flatMap(t=>(slots.get(t)?.segs||[]).map(([a,z])=>[a,z,t.name])),e=S.busy.map(b=>[b.from,b.to,b.name]);return l.flatMap((x,i)=>[...l.slice(i+1),...e].filter(y=>x[0]<y[1]&&x[1]>y[0]).map(y=>x[2]+' / '+y[2]))});
pg=await open('07:31',{tasks:[T('c','Citazioni',2,{f:'m'}),T('l','Liste',3,{at:615}),T('x','Apps',2,{at:730})]});assert.equal(await ore(pg,'Liste'),'10:15-11:40');
await sync(pg,[E('b','Libro','07:00','08:00'),E('p','Personale','09:30','11:00')]);assert.equal(await ore(pg,'Liste'),'11:05-12:30');assert.deepEqual(await libere(pg),[]);assert.match(await li(pg,'Liste').innerText(),/Alle 10:15 c’è «Personale»/);
// l'impegno sparisce: torna alla sua ora
await sync(pg,[]);assert.equal(await ore(pg,'Liste'),'10:15-11:40');
// sopra un impegno ci resta solo se ce la mette lui, e solo per oggi
await sync(pg,[E('p','Personale','09:30','11:00')]);await pg.evaluate(()=>{putDuring(S.tasks.find(t=>t.name==='Citazioni'),{a:570,name:'Personale',key:'cal:p'})});assert.equal(await ore(pg,'Citazioni'),'09:30-10:25');
await giorno(pg,'07:30',1);await sync(pg,[E('p2','Personale','09:30','11:00',1)],{},1);assert.deepEqual(await pg.evaluate(()=>[S.tasks.find(t=>t.name==='Citazioni').at,S.tasks.find(t=>t.name==='Liste').at]),[null,615]);assert.deepEqual(await libere(pg),[]);
// anche nei prossimi giorni
await sync(pg,[],{ahead:[E('q','Dentista','10:00','11:00',2)]},1);assert.deepEqual(await pg.evaluate(()=>{const q=giornoN(1).righe.find(q=>q.name==='Liste');return q.segs[0].map(hm)}),['11:05','12:30']);
// giornata piena: lo dice, non si accavalla
await sync(pg,[E('z','Corso','06:00','12:30',1)],{},1);assert.equal(await ore(pg,'Liste'),null);assert.match(await li(pg,'Liste').innerText(),/Non ci sta/);

// --- voci spostate nell'app Calendario
pg=await open('08:00',{tasks:[T('a','Relazione',2,{f:'m'}),T('b','Posta',1,{f:'m'}),T('d','Telefonata',1,{at:960})]});await sync(pg,[],{own:[],rev:0});
let rev=0;const scrive=async()=>{const n=await pg.evaluate(()=>sent.filter(m=>m.type==='calendar').length);await pg.clock.fastForward(5000);await pg.evaluate(()=>focusTick());await pg.clock.fastForward(5000);await pg.evaluate(()=>focusTick());const l=await pg.evaluate(()=>sent.filter(m=>m.type==='calendar').map(m=>m.entries));for(let i=n;i<l.length;i++)await pg.evaluate(r=>focusCalendar(true,r),++rev);return l.at(-1)};
let own=await scrive();assert.deepEqual(own.map(e=>Object.keys(e)),own.map(()=>['title','from','to']));assert.deepEqual(own.map(e=>e.title),['Relazione','Posta','Telefonata']);
const sposta=(n,h,z,g=0)=>own.map(e=>e.title===n?{...e,from:at(h,g),to:z?at(z,g):at(h,g)+e.to-e.from}:e);
// niente di spostato: niente cambia
await sync(pg,[],{own,rev});assert.equal(await ore(pg,'Relazione'),'08:00-08:55');
// una lettura partita prima dell'ultima scrittura non conta
await sync(pg,[],{own:sposta('Relazione','15:00'),rev:rev-1});assert.equal(await ore(pg,'Relazione'),'08:00-08:55');
await sync(pg,[],{own:sposta('Relazione','15:00'),rev});assert.equal(await ore(pg,'Relazione'),'15:00-15:55');assert.match(await ban(pg),/Come nel Calendario: «Relazione» alle 15:00/);assert.equal(await pg.locator('#tasks [data-f=p] .nm',{hasText:'Relazione'}).count(),1);
own=await scrive();assert.equal(own.find(e=>e.title==='Relazione').from,at('15:00'));await sync(pg,[],{own,rev});assert.equal(await ore(pg,'Relazione'),'15:00-15:55');
// allungata: più pomodori; messa sopra un impegno di proposito: resta lì
await sync(pg,[E('k','Riunione','10:00','11:00')],{own:sposta('Posta','10:00','10:55'),rev});assert.equal(await ore(pg,'Posta'),'10:00-10:55');assert.equal(await pg.evaluate(()=>S.tasks.find(t=>t.name==='Posta').est),2);
own=await scrive();
// a domani
await sync(pg,[],{own:sposta('Telefonata','11:00',null,1),rev});assert.deepEqual(await pg.evaluate(()=>S.futuro.map(t=>[t.name,t.day,hm(t.at)])),[['Telefonata','2026-12-29','11:00']]);assert.match(await ban(pg),/«Telefonata» è domani alle 11:00/);
own=await scrive();
// cancellata, o calendario che non risponde: in Kairos non si perde niente
await sync(pg,[],{own:[],rev});assert.deepEqual(await pg.evaluate(()=>S.tasks.map(t=>t.name)),['Relazione','Posta']);
// il giorno dopo ognuna torna alla sua ora di sempre
await giorno(pg,'08:00',1);assert.deepEqual(await pg.evaluate(()=>Object.fromEntries(S.tasks.map(t=>[t.name,t.at==null?null:hm(t.at)]))),{Relazione:null,Posta:null,Telefonata:'11:00'});
await giorno(pg,'08:00',2);assert.equal(await pg.evaluate(()=>hm(S.tasks.find(t=>t.name==='Telefonata').at??0)),'16:00');
assert.deepEqual(errs,[]);console.log('unica ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
