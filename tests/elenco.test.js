// L'ordine e la fascia li decide Ignazio: nessuno rimescola, né l'ora, né le sincronizzazioni, né un nuovo giorno.
const {chromium}=require('playwright');const assert=require('assert');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[];
const at=(d,h='00:00')=>new Date(`2026-12-${d}T${h}:00+01:00`).getTime();
const T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,...x});
async function open(d,h,data,w=1280){const pg=await b.newPage({viewport:{width:w,height:1100},timezoneId:'Europe/Rome',locale:'it-IT'});pg.on('pageerror',e=>errs.push(e.stack));await pg.clock.install({time:new Date(at(d,h))});
  await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},typeof data==='string'?data:JSON.stringify({day:'2026-12-28',life:[],ordered:true,...data}));await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));return pg}
const rem=(id,d,title,x={})=>({key:`rem:${id}@2026-12-${d}`,title,cal:'r',priority:0,notes:'',recurs:false,timed:false,due:at(d),...x});
const sync=(pg,d,rems)=>pg.evaluate(x=>focusSync(x),{day:at(d),calOK:true,remOK:true,remDenied:false,sources:[{id:'r',title:'Da fare',kind:'rem',on:true},{id:'c',title:'Lavoro',kind:'cal',on:true}],done:[],reminders:rems,
 events:[{key:'cal:s@'+d,title:'Riunione',cal:'c',allDay:false,free:false,from:at(d,'11:00'),to:at(d,'12:00')}]});
const view=pg=>pg.evaluate(()=>Object.keys(FNOMI).map(f=>inFascia(f).map(t=>t.name)));
const col=async(pg,box)=>{const out=[];for(const f of 'mps')out.push(await pg.locator(`${box} [data-f=${f}] .att:not(.ev):not(.done) .nm`).allInnerTexts());return out};
const li=(pg,n,box='#tasks')=>pg.locator(`${box} .att:not(.done)`,{hasText:n}),to=async(pg,h)=>{await pg.clock.setFixedTime(new Date(h));await pg.evaluate(()=>focusTick())};
// passaggio dalla 3.3.0: «Il mio ordine» si divide nelle fasce restando in fila
let pg=await open(28,'09:00',{sort:'mine',order:['c','a','b','d','e'],tasks:[T('a','Alfa',4),T('b','Beta',4),T('c','Gamma',2),T('d','Delta',2),T('e','Epsilon',1,{at:1200})]});
await sync(pg,28,[]);assert.deepEqual(await view(pg),[['Gamma','Alfa'].filter(n=>n!=='Alfa'),['Alfa','Beta'],['Delta','Epsilon']].map((x,i)=>i===0?['Gamma']:x));
assert.equal(await pg.evaluate(()=>S.sort),undefined);
// la divisione si fa una volta sola
const once=await view(pg);await sync(pg,28,[]);assert.deepEqual(await view(pg),once);
// trascinare da una fascia all'altra, prima di un'altra attività, dalle due pagine
await pg.evaluate(()=>vai('attivita'));await li(pg,'Delta').dragTo(li(pg,'Alfa'),{targetPosition:{x:100,y:4}});assert.deepEqual(await view(pg),[['Gamma'],['Delta','Alfa','Beta'],['Epsilon']]);assert.deepEqual(await col(pg,'#tasks'),await view(pg));
await pg.evaluate(()=>vai('oggi'));await li(pg,'Beta','#fasceOggi').dragTo(pg.locator('#fasceOggi [data-f=s] .ft'));
// in fondo alla colonna, se la lasci sul titolo va prima di tutto: le ore fisse stanno al loro posto
assert((await view(pg))[2].includes('Beta'));assert.deepEqual(await col(pg,'#fasceOggi'),await view(pg));
const mine=await view(pg);
// passa il tempo, cambia la priorità, arriva una sincronizzazione con novità: niente si muove
await to(pg,at(28,'10:40'));assert.deepEqual(await view(pg),mine);
await pg.evaluate(()=>vai('attivita'));await li(pg,'Alfa').locator('.nm').click();await li(pg,'Alfa').locator('.pr').click();assert.deepEqual(await view(pg),mine);
await sync(pg,28,[rem('b',28,'Bolletta',{recurs:true}),rem('n',28,'Urgente',{priority:1})]);assert.deepEqual(await view(pg),mine);
// confermate: in fondo alla fascia scelta
for(const n of ['Bolletta','Urgente']){const p=pg.locator('#props .prop',{hasText:n});await p.locator('.pn').click();await p.getByRole('button',{name:'Pomeriggio'}).click()}
let now=[mine[0],[...mine[1],'Bolletta','Urgente'],mine[2]];assert.deepEqual(await view(pg),now);
// su e giù
await li(pg,'Urgente').locator('.nm').click();await li(pg,'Urgente').locator('.up').click();now[1]=[...mine[1],'Urgente','Bolletta'];assert.deepEqual(await view(pg),now);
await li(pg,'Urgente').locator('.down').click();now[1]=[...mine[1],'Bolletta','Urgente'];assert.deepEqual(await view(pg),now);
// completare e riaprire riporta al suo posto
await li(pg,'Delta').locator('.chk').click();await pg.locator('#doneList li',{hasText:'Delta'}).locator('.chk').click();assert.deepEqual(await view(pg),now);
// recupero: la mattina è finita, Gamma passa al pomeriggio solo per oggi
await to(pg,at(28,'14:40'));assert.deepEqual(await view(pg),now);assert.match(await pg.textContent('#tasks [data-f=m] .libero'),/^Finita, una da recuperare/);
await pg.locator('#tasks [data-f=m] .libero .link').click();assert.deepEqual((await view(pg))[0],[]);assert((await view(pg))[1].includes('Gamma'));
// il giorno dopo tutto è dov'era, compreso il promemoria che si ripete
await li(pg,'Bolletta').locator('.chk').click();
await to(pg,at(29,'08:00'));await sync(pg,29,[rem('b',29,'Bolletta',{recurs:true}),rem('n',28,'Urgente')]);assert.equal(await pg.evaluate(()=>S.props[0].name),'Bolletta');await pg.click('#okAll',{force:true}).catch(()=>{});
await pg.evaluate(()=>{while(S.props.length)confirmProp(S.props[0]);save();render()});assert.deepEqual((await view(pg))[0],['Gamma']);assert.deepEqual((await view(pg))[1],now[1]);
// ora fissa: trascinata diventa libera, e si può rimettere
await li(pg,'Epsilon').dragTo(li(pg,'Gamma'),{targetPosition:{x:100,y:4}});assert.deepEqual((await view(pg))[0],['Epsilon','Gamma']);assert.equal(await pg.evaluate(()=>S.tasks.find(t=>t.name==='Epsilon').at),null);
await pg.click('#banner button');assert.equal(await pg.evaluate(()=>S.tasks.find(t=>t.name==='Epsilon').at),1200);assert.equal((await view(pg))[2].includes('Epsilon'),true);
// riaprendo Kairos resta
now=await view(pg);const p2=await open(29,'08:05',await pg.evaluate(()=>sent.filter(m=>m.type==='save').at(-1).data));assert.deepEqual(await view(p2),now);
assert.deepEqual(errs,[]);console.log('elenco ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
