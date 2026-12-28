// Risistema la giornata, barra dei menu, riepilogo della settimana.
const {chromium}=require('playwright');const assert=require('assert');const tmp=require('os').tmpdir();
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
const errs=[];
async function open(when,data){
  const pg=await b.newPage({viewport:{width:1040,height:1500},timezoneId:'Europe/Rome',locale:'it-IT',deviceScaleFactor:2});pg.on('pageerror',e=>errs.push(e.message));
  await pg.clock.install({time:new Date(when)});
  await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify({v4:2,pom:{'riunione soci':true},...data}));
  await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));await pg.addStyleTag({content:'.vista{display:flex!important;flex-direction:column}.duecol{display:grid!important}.strum2{display:flex!important}'}); /* tutte le sezioni insieme: la navigazione si prova in dashboard.test.js */return pg;
}
const T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,...x});
const rem=(id,name,est,x={})=>T(id,name,est,{src:{kind:'rem',key:'rem:'+id+'@2026-12-28'},orig:name,...x});
// pomeriggio: orario fisso saltato, riunione passata, troppo lavoro per il tempo rimasto
let pg=await open('2026-12-28T15:00:00+01:00',{day:'2026-12-28',currentTask:'a',life:[],tasks:[
  rem('a','Preventivo',2,{prio:3}),T('b','Telefonata',1,{at:600}),T('c','Relazione',3),rem('d','Archivio',8),
  T('e','Riunione soci',2,{at:660,dur:60,src:{kind:'cal',key:'cal:e'},orig:'Riunione soci'})]});
const st=()=>pg.evaluate(()=>S.tasks.map(t=>({n:t.name,at:t.at??null,w:!!t.wait,c:t.completed,home:t.home,s:slots.get(t)?hm(slots.get(t).from):null})));
const by=async n=>(await st()).find(t=>t.n===n);
assert.equal(await pg.locator('#goFix.off').count(),1);
const before=JSON.stringify(await pg.evaluate(()=>S));
await pg.click('#goFix');
const rows=()=>pg.locator('.frow').evaluateAll(l=>l.map(r=>[r.querySelector('b').textContent,r.querySelector('select').value,r.querySelector('small').textContent]));
let R=await rows();console.log(R);
const v=n=>R.find(x=>x[0]===n);
assert.equal(v('Riunione soci')[1],'done');assert.equal(v('Archivio')[1],'tomorrow');assert.notEqual(v('Telefonata')[1],'tomorrow');assert.match(v('Preventivo')[2],/^15:00/);
await pg.screenshot({path:tmp+'/f1.png'});
// l'anteprima non cambia niente
assert.equal(JSON.stringify(await pg.evaluate(()=>S)),before);
await pg.locator('#fixFrom button').nth(2).click();R=await rows();assert.match(v('Preventivo')[2],/^15:30/);
// scelta di Ignazio: Relazione a domani
await pg.getByLabel('Relazione',{exact:true}).selectOption('tomorrow');R=await rows();console.log(R);assert.equal(v('Relazione')[1],'tomorrow');
await pg.click('#fixYes');
assert.equal((await by('Preventivo')).s,'15:30');assert.equal((await by('Relazione')).w,true);assert.equal((await by('Riunione soci')).c,true);
assert.deepEqual([(await by('Telefonata')).at,(await by('Telefonata')).home],[null,600]);
assert.equal(await pg.locator('#goFix.off').count(),0);assert(!await pg.evaluate(()=>sent.some(m=>m.type==='reminder')));
// barra dei menu
const menu=()=>pg.evaluate(()=>sent.filter(m=>m.type==='menu').at(-1));
let m=await menu();console.log(JSON.stringify(m));assert.equal(m.toggle,'Avvia: Preventivo');assert(m.tasks.every(t=>typeof t.id==='string'));
await pg.evaluate(()=>focusMenu('task','b'));assert.equal(await pg.evaluate(()=>!!T.endAt&&S.currentTask==='b'&&S.hold===null),true);
m=await menu();assert.equal(m.toggle,'Metti in pausa');assert.equal(m.head,'Passa a');
await pg.evaluate(()=>focusMenu('task','a'));assert.equal(await pg.evaluate(()=>!!T.endAt&&S.currentTask),'a');
// l'attività in corso non si sposta
await pg.evaluate(()=>focusMenu('fix',''));assert.equal(await pg.getByLabel('Preventivo',{exact:true}).isDisabled(),true);await pg.click('#fixNo');
await pg.clock.fastForward(60000);await pg.evaluate(()=>focusMenu('toggle',''));assert.equal((await menu()).toggle,'Riprendi: Preventivo');
await pg.evaluate(()=>{T.remaining=null;S.currentTask='a';finish(true);T.mode='focus';T.endAt=null;finish(true);T.mode='focus';T.endAt=null;S.tasks[0].est=3;finish(true);focusMenu('done','a')});
assert.equal(await pg.evaluate(()=>sent.filter(m=>m.type==='reminder').length),1);
assert.deepEqual(await pg.evaluate(()=>S.finished.filter(f=>f.id==='a').map(f=>[f.est,f.used])),[[2,3]]);
// il giorno dopo l'orario fisso torna quello di sempre
await pg.clock.setFixedTime(new Date('2026-12-29T09:00:00+01:00'));await pg.evaluate(()=>focusTick());
assert.equal((await by('Telefonata')).at,600);assert.equal((await by('Relazione')).w,false);
// riunione che si allunga: si riparte dopo
pg=await open('2026-12-28T10:40:00+01:00',{day:'2026-12-28',life:[],tasks:[T('a','Relazione',2)],busy:[{key:'k',name:'Riunione',from:600,to:660}]});
await pg.click('#goFix');assert.match(await pg.textContent('#fixLead'),/Riunione.*11:00/);
await pg.locator('#fixFrom button').nth(2).click();await pg.click('#fixYes');assert.equal((await st())[0].s,'11:30');
// settimana
const t=(d,h=10)=>new Date(`2026-12-${d}T${h}:00:00+01:00`).getTime(),L=(d,name,n)=>Array.from({length:n},(_,i)=>({t:t(d,10+i),min:25,task:name,name}));
pg=await open('2026-12-24T17:00:00+01:00',{day:'2026-12-24',tasks:[T('z','Vecchia',2)],log:[...L(21,'Relazione trimestrale',6),...L(22,'Preventivo cliente',4),...L(23,'Posta',2),...L(23,'Relazione trimestrale',1),...L(15,'Posta',5),{t:t(22,18),min:25,task:'sparita'}],
 finished:[{t:t(22),id:'1',name:'Preventivo cliente',est:3,used:4},{t:t(23),id:'2',name:'Relazione trimestrale',est:5,used:7},{t:t(23),id:'3',name:'Posta',est:2,used:2}]});
assert.equal(await pg.textContent('#wkTime'),'5h 50');assert.equal(await pg.textContent('#wkBefore'),'2h 5');
assert.match(await pg.textContent('#wkSay'),/1 su 3 giusta.*30% di tempo in più/);assert.equal(await pg.locator('.wrow').count(),4);
await pg.locator('#weekCard').screenshot({path:tmp+'/w1.png'});
await pg.click('#wkPrev');assert.equal(await pg.textContent('#wkName'),'Settimana scorsa');assert.equal(await pg.isDisabled('#wkPrev'),true);
await pg.clock.setFixedTime(new Date('2026-12-28T09:00:00+01:00'));await pg.evaluate(()=>{weekBack=null;render()});assert.equal(await pg.textContent('#wkName'),'Settimana scorsa');
// calendario Kairos: solo attività scritte a mano, niente doppioni
pg=await open('2026-12-28T09:00:00+01:00',{day:'2026-12-28',life:[],tasks:[T('a','Scrivere il libro',2),rem('b','Bolletta',1),T('c','Dentista',1)]});
const cal=()=>pg.evaluate(()=>sent.filter(m=>m.type==='calendar').map(m=>m.entries.map(e=>`${e.title} ${hm(minOf(e.from))}-${hm(minOf(e.to))}`)));
const tick=async n=>{for(let i=0;i<n;i++){await pg.clock.runFor(1000);await pg.evaluate(()=>focusTick())}};
const D=h=>new Date(`2026-12-28T${h}:00+01:00`).getTime();
await tick(8);assert.deepEqual(await cal(),[]); // mai prima di aver letto il calendario
await pg.evaluate(x=>focusSync(x),{day:D('00:00'),calOK:true,remOK:false,remDenied:false,sources:[],reminders:[],events:[{key:'cal:k',title:'dentista',cal:'q',allDay:false,free:false,from:D('15:00'),to:D('16:00')}]});
await tick(6);let c=await cal();console.log(c);assert.equal(c.length,1);assert.deepEqual(c[0],['Scrivere il libro 09:00-09:55']);
// l'orologio che scorre non riscrive a ogni minuto
await pg.clock.setFixedTime(new Date(D('09:08')));await pg.evaluate(()=>focusTick());assert.equal((await cal()).length,1);
await pg.clock.setFixedTime(new Date(D('09:20')));await pg.evaluate(()=>focusTick());c=await cal();assert.deepEqual(c.at(-1),['Scrivere il libro 09:20-10:15']);
// un pomodoro fatto resta dove è avvenuto e si unisce al resto
await pg.evaluate(()=>{S.currentTask='a';start()});await pg.clock.setFixedTime(new Date(D('09:45')));await pg.evaluate(()=>focusTick());
await pg.clock.setFixedTime(new Date(D('09:46')));await pg.evaluate(()=>focusTick());c=await cal();console.log(c.at(-1));assert.deepEqual(c.at(-1),['✓ Scrivere il libro 09:20-09:45','Scrivere il libro 09:50-10:15']);
// il giorno dopo ieri mostra solo il fatto
await pg.clock.setFixedTime(new Date('2026-12-29T08:00:00+01:00'));await pg.evaluate(()=>{T.endAt=null;focusTick();focusTick()});c=await cal();console.log(c);assert(c.some(x=>x.length===1&&x[0]==='✓ Scrivere il libro 09:20-09:45'));
// spento: toglie le voci di oggi
await pg.evaluate(()=>{S.plan.write=false});await pg.clock.setFixedTime(new Date('2026-12-29T08:01:00+01:00'));await pg.evaluate(()=>focusTick());await pg.clock.setFixedTime(new Date('2026-12-29T08:01:10+01:00'));await pg.evaluate(()=>focusTick());assert.deepEqual((await cal()).at(-1),[]);
// finestra delle versioni: pulsanti sempre in vista, versioni vecchie richiuse
await pg.setViewportSize({width:1040,height:600});await pg.click('#verBtn');await pg.screenshot({path:tmp+'/v1.png'});
assert.equal(await pg.locator('#verList dt').count(),3);await pg.click('#verOld summary');await pg.evaluate(()=>{document.querySelector('.vlist').scrollTop=9999});await pg.screenshot({path:tmp+'/v2.png'});
const box=await pg.locator('#verClose').boundingBox();assert(box.y>0&&box.y+box.height<300);await pg.click('#updCheck');await pg.evaluate(()=>focusUpdate('latest',''));assert.match(await pg.textContent('#updInfo'),/ultima versione/);await pg.click('#verClose');
assert.deepEqual(errs,[]);console.log('adatta ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
