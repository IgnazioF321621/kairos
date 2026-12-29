// Schermata della 3.0.0: sezioni, proposte da aggiungere, anello, giornata che scorre, quadratini, tempo, giorno e sera.
const {chromium}=require('playwright');const assert=require('assert');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[];
const at=(h,d=28)=>new Date(`2026-12-${d}T${h}:00+01:00`).getTime(),T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,...x});
const P=(id,name,est,x={})=>({name,orig:name,est,from:'Promemoria · Casa',src:{kind:'rem',key:'rem:'+id},...x});
async function open(h,data,size={width:1040,height:860}){
  const pg=await b.newPage({viewport:size,timezoneId:'Europe/Rome',locale:'it-IT'});pg.on('pageerror',e=>errs.push(e.stack));
  await pg.clock.install({time:new Date(at(h))});
  await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify({day:'2026-12-28',life:[],v4:2,...data}));
  await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));return pg;
}
const go=async(pg,m)=>{await pg.clock.fastForward(m*60000);await pg.evaluate(()=>focusTick())};
const text=(pg,s)=>pg.textContent(s);
let pg=await open('14:00',{plan:{fasce:{m:['06:00','12:30'],p:['14:00','18:30'],s:['19:00','22:30']}},currentTask:'a',tasks:[T('a','Relazione',3,{prio:3}),T('b','Posta',1)],busy:[{key:'k',name:'Riunione',from:990,to:1020}],
  props:[P('1','Rinnovare l’assicurazione',1),P('2','Comprare i regali',2),P('3','Bolletta',1),P('4','Archivio',1)],
  log:[{t:at('10:00',27),min:25,name:'Posta'},{t:at('11:00',27),min:50,name:'Relazione'}]});
// adesso: attività, motivo, orario
assert.equal(await text(pg,'#nNow'),'Relazione');assert.equal(await text(pg,'#goBtn'),'Inizia');
assert.equal(await text(pg,'#nPerche'),'È il momento giusto: non hai impegni fino alle 16:30 ed è la più importante rimasta.');
assert.match(await text(pg,'#riassunto'),/^Ti restano due attività, 1h 40 di lavoro\. Finisci alle /);assert.equal(await text(pg,'#nOra'),'14:00');
// la proposta si vede e si aggiunge senza scorrere la finestra
const add=pg.locator('#unaProp').locator('.az .si');assert.equal(await add.textContent(),'Pomeriggio');
const first=await text(pg,'#unaProp b');await add.click();
assert.deepEqual(await pg.evaluate(()=>[S.props.length,S.tasks.length]),[3,3]);assert(await pg.evaluate(n=>S.tasks.some(t=>t.name===n&&slots.get(t)),first));assert.match(await text(pg,'#banner'),/in pomeriggio alle \d\d:\d\d/);
// domani, elimina e annulla
await pg.locator('#unaProp').getByRole('button',{name:'Domani'}).click();assert.deepEqual(await pg.evaluate(()=>[S.props.length,S.futuro.length]),[2,1]);
await pg.locator('#unaProp').getByRole('button',{name:'Escludi'}).click();assert.equal(await pg.evaluate(()=>S.props.length),1);
await pg.click('#banner button');assert.deepEqual(await pg.evaluate(()=>[S.props.length,Object.keys(S.dismissed).length]),[2,0]);assert.equal(await text(pg,'#nuove'),'2');
await pg.click('#goProps');assert(await pg.isVisible('#planCard .prop'));assert(!await pg.isVisible('#panel'));
await pg.click('[data-vai=oggi]');await pg.locator('#unaProp').getByRole('button',{name:'Aggiungi tutte'}).click();assert.equal(await pg.evaluate(()=>S.props.length),0);
assert.match(await text(pg,'#unaProp'),/Nessuna proposta in attesa/);const n=await pg.evaluate(()=>sent.filter(m=>m.type==='sync').length);
await pg.locator('#unaProp').getByRole('button',{name:'Sincronizza ora'}).click();assert.equal(await pg.evaluate(()=>sent.filter(m=>m.type==='sync').length),n+1);
// il tempo scorre: anello, linea, ora, tempo dell'attività
const lit=()=>pg.locator('#tacche .on').count(),line=()=>pg.evaluate(()=>parseFloat(document.querySelector('.ago').style.left));assert.equal(await lit(),60);const l0=await line();
await pg.click('#goBtn');await go(pg,10);assert.equal(await text(pg,'#clock'),'15:00');assert.equal(await lit(),36);assert((await line())>l0);assert.equal(await text(pg,'#nOra'),'14:10');
assert.match(await text(pg,'#voci .ora'),/Relazione, in corso1h$/);assert.equal(await text(pg,'#nPerche'),'Questo pomodoro finisce alle 14:25, poi una pausa.');
await pg.click('[data-tempo="1"]');assert.match(await text(pg,'#voci'),/^Relazione, in corso10 min$/);
await pg.click('#goBtn');assert.equal(await text(pg,'#goBtn'),'Riprendi');assert.equal(await text(pg,'#nState'),'In pausa');await pg.keyboard.press('Space');assert.equal(await text(pg,'#goBtn'),'Pausa');
// quadratini: ieri 1 da 25 e 1 da 50 valgono 3
await pg.locator('#mattoni button').nth(12).click();assert.match(await text(pg,'#giornoSay'),/27: 3 pomodori, 1h 15/);assert.equal(await pg.locator('#mattoni button').nth(12).locator('.p').count(),3);
// completata, con ripensamento
await pg.click('#fattaBtn');assert.equal(await pg.evaluate(()=>S.tasks.find(t=>t.id==='a').completed),true);await pg.click('#banner button');assert.equal(await pg.evaluate(()=>S.tasks.find(t=>t.id==='a').completed),false);
// pomodori finiti: la domanda è nella schermata principale
await pg.evaluate(()=>{S.currentTask='b';T.mode='focus';T.endAt=null;finish(true)});assert.match(await text(pg,'#chiedi b'),/«Posta»/);await pg.locator('#chiedi').getByRole('button',{name:'Completata'}).click();assert.equal(await pg.evaluate(()=>S.tasks.find(t=>t.id==='b').completed),true);
// sezioni
for(const [v,s] of [['settimana','#weekCard'],['attivita','#taskCard'],['impostazioni','#dFocus'],['oggi','#panel']]){await pg.click(`[data-vai=${v}]`);assert(await pg.isVisible(s),v);assert.equal(await pg.locator('.vista:visible').count(),1)}
// giorno e sera: pulsante per oggi, automatico domani
const tema=()=>pg.evaluate(()=>document.documentElement.dataset.tema);assert.equal(await tema(),'giorno');await pg.click('#temaBtn');assert.equal(await tema(),'sera');
await pg.clock.setFixedTime(new Date(at('10:00',29)));await pg.evaluate(()=>focusTick());assert.equal(await tema(),'giorno');await pg.clock.setFixedTime(new Date(at('18:01',29)));await pg.evaluate(()=>focusTick());assert.equal(await tema(),'sera');
await pg.click('[data-vai=impostazioni]');await pg.selectOption('#aspetto','giorno');assert.equal(await tema(),'giorno');
// nessuna attività ma una proposta: si aggiunge e parte con un clic
pg=await open('10:00',{tasks:[],props:[P('1','Rinnovare l’assicurazione',1)]});assert.equal(await text(pg,'#nState'),'Proposta');assert.equal(await text(pg,'#goBtn'),'Aggiungi e inizia');
await pg.click('#goBtn');assert.deepEqual(await pg.evaluate(()=>[S.tasks[0]?.id===S.currentTask,!!T.endAt,S.props.length]),[true,true,0]);
// tutto vuoto: porta a scrivere un'attività. Nomi strani e finestra piccola non rompono la pagina
pg=await open('10:00',{},{width:420,height:560});await pg.click('#goBtn');assert(await pg.evaluate(()=>document.activeElement.closest('#tasks .agg')&&document.activeElement.tagName==='INPUT'));
await pg.fill('#tasks .agg input','<img src=x onerror=alert(1)> '+'lunghissimo'.repeat(12));await pg.keyboard.press('Enter');await pg.evaluate(()=>vai('oggi'));
for(const v of ['oggi','settimana','attivita','impostazioni']){await pg.evaluate(v=>vai(v),v);assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'troppo larga: '+v)}assert.equal(await pg.locator('img').count(),0);
assert.deepEqual(errs,[]);console.log('dashboard ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
