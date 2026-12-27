// Ordine delle attività: per orario, per priorità o quello di Ignazio, che nessuno rimescola.
const {chromium}=require('playwright');const assert=require('assert');const tmp=require('os').tmpdir();
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[];
const pg=await b.newPage({viewport:{width:1280,height:1100},timezoneId:'Europe/Rome',locale:'it-IT',deviceScaleFactor:2});pg.on('pageerror',e=>errs.push(e.stack));
const at=(d,h='00:00')=>new Date(`2026-12-${d}T${h}:00+01:00`).getTime();
await pg.clock.install({time:new Date(at(28,'09:00'))});
const T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,...x});
await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify({day:'2026-12-28',life:[],ordered:true,tasks:[T('l','Libro',2),T('p','Posta',1),T('c','Camminata',1,{at:900})]}));
await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));
const rem=(id,d,title,x={})=>({key:`rem:${id}@2026-12-${d}`,title,cal:'r',priority:0,notes:'',recurs:false,timed:false,due:at(d),...x});
const sync=(d,rems,h='11:00')=>pg.evaluate(x=>focusSync(x),{day:at(d),calOK:true,remOK:true,remDenied:false,sources:[{id:'r',title:'Da fare',kind:'rem',on:true},{id:'c',title:'Lavoro',kind:'cal',on:true}],done:[],reminders:rems,
 events:[{key:'cal:s@'+d,title:'Riunione',cal:'c',allDay:false,free:false,from:at(d,h),to:at(d,h)+36e5}]});
const list=()=>pg.locator('#tasks li.task .nm').allInnerTexts(),li=n=>pg.locator('#tasks li.task',{hasText:n});
const mode=()=>pg.evaluate(()=>S.sort),to=async h=>{await pg.clock.setFixedTime(new Date(h));await pg.evaluate(()=>focusTick())};
await pg.evaluate(()=>vai('attivita'));
await sync(28,[rem('b',28,'Bolletta',{recurs:true}),rem('m',28,'Medicina',{timed:true,due:at(28,'16:00')})]);await pg.click('#okAll');
// di norma: in fila per orario
const times=()=>pg.evaluate(()=>taskView().map(t=>slots.get(t)?.from??9999));let x=await times();assert.deepEqual(x,[...x].sort((a,b)=>a-b));assert.equal(await mode(),'time');console.log(await list());
await pg.locator('#taskCard').screenshot({path:tmp+'/e0.png'});
// trascinare passa al mio ordine e lo rispetta alla lettera, anche accanto a impegni con l'ora
await li('Posta').dragTo(li('Medicina'),{targetPosition:{x:120,y:(await li('Medicina').boundingBox()).height-6}});assert.equal(await mode(),'mine');
await li('Riunione').dragTo(li('Libro'),{targetPosition:{x:120,y:4}});
const mine=await list();console.log(mine);assert.equal(mine[0],'Riunione');assert.equal(mine.at(-1),'Posta');assert.equal(await pg.evaluate(()=>S.tasks.find(t=>t.name==='Medicina').at),960);
await pg.locator('#taskCard').screenshot({path:tmp+'/e1.png'});
// passa il tempo, cambia la priorità, arriva una sincronizzazione: l'ordine non si muove
await to(at(28,'10:40'));assert.deepEqual(await list(),mine);
await li('Posta').locator('.pr').click();assert.deepEqual(await list(),mine);
await sync(28,[rem('b',28,'Bolletta',{recurs:true,priority:1}),rem('m',28,'Medicina',{timed:true,due:at(28,'16:00'),priority:1}),rem('n',28,'Nuova urgente',{priority:1})],'12:00');await pg.click('#props .sm.ok');
assert.deepEqual(await list(),[...mine,'Nuova urgente']);
// frecce
await li('Nuova urgente').locator('.up').click();let now=[...mine.slice(0,-1),'Nuova urgente','Posta'];assert.deepEqual(await list(),now);
// completare e riaprire riporta al suo posto
await li('Libro').locator('.chk').click();await pg.locator('#doneList li',{hasText:'Libro'}).locator('.chk').click();assert.deepEqual(await list(),now);
await li('Libro').locator('.chk').click();
// il giorno dopo: impegno ripetuto, promemoria ripetuto e attività completata tornano dove erano
await to(at(29,'09:00'));await sync(29,[rem('b',29,'Bolletta',{recurs:true}),rem('m',28,'Medicina'),rem('n',28,'Nuova urgente')]);if(await pg.locator('#props .sm.ok').count())await pg.locator('#props .sm.ok').first().click();
console.log(await list());assert.deepEqual(await list(),now);
// orario fisso portato in alto: prende il posto, e si può rimettere l'ora
await li('Camminata').dragTo(li('Riunione'),{targetPosition:{x:120,y:4}});assert.equal(await pg.evaluate(()=>S.tasks.find(t=>t.name==='Camminata').at),null);await pg.click('#banner button');assert.equal(await pg.evaluate(()=>S.tasks.find(t=>t.name==='Camminata').at),900);
now=await list();
// gli altri due ordini, e il mio è ancora lì
await pg.click('#sortWrap [data-sort=time]');x=await times();assert.deepEqual(x,[...x].sort((a,b)=>a-b));
await pg.click('#sortWrap [data-sort=prio]');x=await pg.evaluate(()=>taskView().map(rankOf));assert.deepEqual(x,[...x].sort((a,b)=>b-a));
await pg.click('#sortWrap [data-sort=mine]');assert.deepEqual(await list(),now);
// dalla pagina Oggi: frecce e trascinamento, stesso ordine della pagina Attività, senza cambiare pagina
const oggi=()=>pg.locator('#ordine .riga .nm').allInnerTexts(),riga=n=>pg.locator('#ordine .riga',{hasText:n});
await pg.click('[data-vai=oggi]');assert.deepEqual(await oggi(),now.slice(0,6));
await pg.click('#ordSort [data-sort=time]');assert.equal(await mode(),'time');x=await oggi();
await riga(x[1]).locator('.up').click();assert.equal(await mode(),'mine');now=await oggi();assert.equal(now[0],x[1]);assert.equal(now[1],x[0]);
await riga('Posta').dragTo(riga(now[0]),{targetPosition:{x:120,y:4}});now=await oggi();assert.equal(now[0],'Posta');assert(await pg.isVisible('#panel'));
const ore=await pg.evaluate(()=>taskView().filter(t=>t.at==null&&slots.get(t)).map(t=>slots.get(t).from));assert.deepEqual(ore,[...ore].sort((a,b)=>a-b));
await sync(29,[rem('b',29,'Bolletta',{recurs:true}),rem('m',28,'Medicina'),rem('n',28,'Nuova urgente')]);assert.deepEqual(await oggi(),now);
await riga('Posta').locator('.chk').click();assert(!(await oggi()).includes('Posta'));await pg.click('#banner button');assert.deepEqual(await oggi(),now);
await pg.evaluate(()=>{for(const k of 'XYZ')S.tasks.push({id:k,name:'Altra '+k,est:1,done:0,completed:false});save();render()});assert.equal((await oggi()).length,6);await pg.click('#ordAll');now=await oggi();assert.equal(now.length,await pg.evaluate(()=>taskView().length));
await pg.click('[data-vai=attivita]');assert.deepEqual(await list(),now);
// riaprendo Kairos resta
const saved=await pg.evaluate(()=>sent.filter(m=>m.type==='save').at(-1).data);const p2=await b.newPage({timezoneId:'Europe/Rome'});await p2.clock.install({time:new Date(at(29,'09:05'))});await p2.addInitScript(d=>{window.FocusHost={data:d,post:()=>{}}},saved);await p2.goto(pg.url());assert.deepEqual(await p2.evaluate(()=>taskView().map(t=>t.name)),now);
assert.deepEqual(errs,[]);console.log('elenco ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
