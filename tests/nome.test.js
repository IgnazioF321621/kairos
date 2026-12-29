// 5.0.1: il nome si cambia da ogni pagina, e rotta e attività restano uguali.
const {chromium}=require('playwright');const assert=require('assert');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[],D='2026-12-29';
const at=h=>new Date(`${D}T${h}:00+01:00`).getTime(),T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,f:'p',...x});
async function open(data){const pg=await b.newPage({viewport:{width:1360,height:1300},timezoneId:'Europe/Rome',locale:'it-IT'});pg.setDefaultTimeout(6000);pg.on('pageerror',e=>errs.push(e.stack));await pg.clock.install({time:new Date(at('12:00'))});
  await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify({day:D,life:[],v4:2,...data}));await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));return pg}
const sync=(pg,reminders)=>pg.evaluate(x=>focusSync(x),{day:at('00:00'),calOK:true,remOK:true,remDenied:false,sources:[],done:[],reminders,events:[]});
const nomi=pg=>pg.evaluate(()=>[S.rotta.map(r=>r.name),S.tasks.map(t=>t.name)]),scrivi=async(pg,v)=>{await pg.keyboard.press('ControlOrMeta+a');await pg.keyboard.type(v);await pg.keyboard.press('Enter')};
const matita=async(pg,dove,n)=>{const l=pg.locator(dove+' li.att',{hasText:n});await l.hover();await l.locator('.matita').click()};
const lungo='Essere in linea Book Leader Docet';

// dalla rotta all'attività, e indietro da Oggi
let pg=await open({rotta:[{id:'r',name:lungo}]});await pg.getByRole('button',{name:'Mettila in una fascia'}).click();await pg.locator('#tris').getByRole('button',{name:'Pomeriggio'}).click();
await pg.evaluate(()=>{S.log.push({t:Date.now(),min:25,task:S.tasks[0].id,name:S.tasks[0].name,goal:'r'});save()});
await pg.locator('#tris .pn').click();await scrivi(pg,'Book Leader');assert.deepEqual(await nomi(pg),[['Book Leader'],['Book Leader']]);
await matita(pg,'#fasceOggi','Book Leader');await pg.clock.fastForward(61000);await pg.evaluate(()=>focusTick());await scrivi(pg,'Leader Docet');assert.deepEqual(await nomi(pg),[['Leader Docet'],['Leader Docet']]);assert.match(await pg.textContent('#banner'),/anche nella rotta/);
assert.deepEqual(await pg.evaluate(()=>[S.log[0].name,S.tasks[0].f,goalOf(S.tasks[0]),S.currentTask===S.tasks[0].id]),['Leader Docet','p','r',true]);
await matita(pg,'#fasceOggi','Leader');await pg.keyboard.type('x');await pg.keyboard.press('Escape');assert.deepEqual(await nomi(pg),[['Leader Docet'],['Leader Docet']]);
// legata solo per nome: il legame resta
pg=await open({rotta:[{id:'r',name:'Libro'}],tasks:[T('a','libro',1),T('b','Posta',1)]});await pg.locator('#tris .pn').click();await scrivi(pg,'Romanzo');assert.deepEqual(await nomi(pg),[['Romanzo'],['Romanzo','Posta']]);assert.equal(await pg.evaluate(()=>goalOf(S.tasks[0])),'r');
// nome diverso ma stessa priorità (com'è oggi da Ignazio): la rotta non cambia, un clic li rende uguali
pg=await open({rotta:[{id:'r',name:'Book Leader'}],tasks:[T('a',lungo,2,{once:true,goal:'r'})]});await matita(pg,'#fasceOggi','Essere');await scrivi(pg,'Capitolo 1');assert.deepEqual(await nomi(pg),[['Book Leader'],['Capitolo 1']]);
await pg.evaluate(()=>vai('attivita'));await pg.locator('#tasks li.task .nm').click();await pg.getByRole('button',{name:'Usa il nome della rotta'}).click();assert.deepEqual(await nomi(pg),[['Book Leader'],['Book Leader']]);assert.equal(await pg.getByRole('button',{name:'Usa il nome della rotta'}).count(),0);
await pg.locator('#tasks li.task .ren2').click();await scrivi(pg,'Insieme');assert.deepEqual(await nomi(pg),[['Insieme'],['Insieme']]);
// divisa in passi: i passi hanno un nome loro, l'attività divisa segue la rotta
pg=await open({rotta:[{id:'r',name:'Libro'}],progetti:[{id:'p',key:null,orig:'Libro',name:'Libro',due:null,nato:D,goal:'r',sua:T('a','Libro',2),passi:[{id:'x',name:'Libro',est:1,fatti:0,dal:D,al:D},{id:'y',name:'Bozza',est:1,fatti:0,dal:'2026-12-30',al:'2026-12-30'}]}],tasks:[T('x','Libro',1,{once:true,goal:'r',prog:'p'})]});
const pr=()=>pg.evaluate(()=>[S.rotta[0].name,S.progetti[0].name,S.progetti[0].orig,S.progetti[0].passi[0].name,S.tasks.find(t=>t.id==='x')?.name]);assert.deepEqual(await pr(),['Libro','Libro','Libro','Libro','Libro']);
await pg.locator('#tris .pn').click();await scrivi(pg,'Romanzo');assert.deepEqual(await pr(),['Romanzo','Romanzo','Libro','Libro','Libro']);
await pg.evaluate(()=>nomeRotta(S.rotta[0],'Libro'));await matita(pg,'#fasceOggi','Libro');await scrivi(pg,'Indice');assert.deepEqual(await pr(),['Libro','Libro','Libro','Indice','Indice']);
await pg.evaluate(()=>vai('attivita'));await pg.locator('#tasks li.task .nm').first().click();assert.equal(await pg.getByRole('button',{name:'Usa il nome della rotta'}).count(),0);
// da un promemoria: niente doppioni, legame e durata imparata restano sul titolo vero
const R=[{key:'rem:x',title:lungo,cal:'q',priority:0,recurs:false,due:at('00:00')}];
pg=await open({rotta:[{id:'r',name:lungo}]});await sync(pg,R);await pg.evaluate(()=>{propOk(S.props[0],'p')});await matita(pg,'#fasceOggi','Essere');await scrivi(pg,'Leader');
await pg.evaluate(()=>{setEst(S.tasks[0],1);setLen(S.tasks[0],50)});await sync(pg,R);await sync(pg,R);
assert.deepEqual(await nomi(pg),[['Leader'],['Leader']]);assert.deepEqual(await pg.evaluate(()=>[S.props.length,S.tasks[0].src.key,Object.keys(S.learnLen)]),[0,'rem:x',[lungo.toLowerCase()]]);
await pg.evaluate(()=>setCompleted(S.tasks[0],true));assert.ok(await pg.evaluate(()=>sent.some(m=>m.type==='reminder'&&m.key==='rem:x'&&m.done)));
assert.deepEqual(errs,[]);console.log('nome ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
