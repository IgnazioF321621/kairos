// 4.0.1: parte l'attività che si legge, e quella scelta resta finché non la cambia Ignazio.
const {chromium}=require('playwright');const assert=require('assert');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[],D='2026-12-29';
const at=h=>new Date(`${D}T${h}:00+01:00`).getTime(),T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,f:'m',...x});
async function open(when,data){const pg=await b.newPage({viewport:{width:1360,height:1300},timezoneId:'Europe/Rome',locale:'it-IT'});pg.setDefaultTimeout(6000);pg.on('pageerror',e=>errs.push(e.stack));await pg.clock.install({time:new Date(at(when))});
  await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},typeof data==='string'?data:JSON.stringify({day:D,life:[],v4:2,...data}));await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));return pg}
const E=(k,title,a,z)=>({key:'cal:'+k,title,cal:'c',allDay:false,free:false,from:at(a),to:at(z)}),R=(k,title)=>({key:'rem:'+k,title,cal:'q',priority:0,recurs:false,due:at('00:00')});
const sync=(pg,events=[],reminders=[],done=[])=>pg.evaluate(x=>focusSync(x),{day:at('00:00'),calOK:true,remOK:true,remDenied:false,sources:[],done,reminders,events});
const see=pg=>pg.evaluate(()=>[$('nNow').textContent,$('goBtn').textContent,S.tasks.find(t=>t.id===S.currentTask)?.name??null]);
const go=async(pg,m)=>{await pg.clock.fastForward(m*60000);await pg.evaluate(()=>focusTick())},riga=(pg,n)=>pg.locator('#colOggi .riga, .riga').filter({hasText:n}).first().locator('.nm');
const due=()=>[T('a','Apps e Mac',2),T('l','Liste e contatti',4)];

// l'impegno del Calendario in corso: il pulsante avvia quello, non l'attività nascosta
let pg=await open('10:16',{tasks:[T('a','Apps e Mac',2)],currentTask:'a'});await sync(pg,[E('e','Liste e contatti','09:40','11:40')]);
assert.deepEqual((await see(pg)).slice(0,2),['Liste e contatti','Usa il pomodoro']);assert.equal(await pg.textContent('#altraBtn'),'Inizia «Apps e Mac»');
assert.equal(await pg.evaluate(()=>sent.filter(m=>m.type==='menu').at(-1).toggle),'Usa il pomodoro per Liste e contatti');
await pg.click('#goBtn');assert.deepEqual(await see(pg),['Liste e contatti','Pausa','Liste e contatti']);
await sync(pg,[E('nuovo','Liste e contatti','09:40','12:00')]);assert.deepEqual(await see(pg),['Liste e contatti','Pausa','Liste e contatti']);assert.equal(await pg.evaluate(()=>S.tasks.filter(t=>t.name==='Liste e contatti').length),1);
await sync(pg,[]);assert.deepEqual(await see(pg),['Liste e contatti','Pausa','Liste e contatti']); // tolto dal Calendario a metà pomodoro
pg=await open('10:16',{tasks:[T('a','Apps e Mac',2)],currentTask:'a'});await sync(pg,[E('e','Riunione','09:40','11:40')]);await pg.click('#altraBtn');assert.deepEqual(await see(pg),['Apps e Mac','Pausa','Apps e Mac']);

// pomodoro finito, pausa, nuova sincronizzazione, riapertura: resta quella scelta, anche se nell'elenco viene dopo
pg=await open('09:20',{tasks:due()});assert.equal((await see(pg))[0],'Apps e Mac');await riga(pg,'Liste').click();await pg.click('#goBtn');await go(pg,25);await go(pg,5);
assert.equal(await pg.evaluate(()=>T.mode),'focus');assert.equal((await see(pg))[0],'Liste e contatti');assert.equal(await pg.evaluate(()=>hm(slots.get(S.tasks[1]).from)),'09:50');
await sync(pg,[],[R('x','Altro')]);assert.equal((await see(pg))[0],'Liste e contatti');
const saved=await pg.evaluate(()=>JSON.stringify(S));pg=await open('10:16',saved);assert.equal((await see(pg))[0],'Liste e contatti');await pg.click('#goBtn');assert.equal((await see(pg))[2],'Liste e contatti');
// guardare o cliccare un'altra non cambia quella in corso; passare è esplicito e i minuti restano alla prima
await go(pg,10);await riga(pg,'Apps').click();assert.equal((await see(pg))[2],'Liste e contatti');assert.match(await pg.textContent('#banner'),/Stai facendo «Liste e contatti»/);
await pg.evaluate(()=>vai('attivita'));await pg.locator('#tasks li.task',{hasText:'Apps'}).locator('.nm').click();assert.equal((await see(pg))[2],'Liste e contatti');
await pg.locator('#tasks li.task',{hasText:'Apps'}).locator('.parti').click();assert.deepEqual(await see(pg),['Apps e Mac','Pausa','Apps e Mac']);
assert.deepEqual(await pg.evaluate(()=>S.log.map(l=>[l.name,l.min])),[['Liste e contatti',25],['Liste e contatti',10]]);assert.equal(await pg.textContent('#clock').then(x=>/^(25:00|24:59)$/.test(x)),true);
// eliminata mentre corre: il timer si ferma, non passa a un'altra
await pg.evaluate(()=>removeTask(S.tasks.find(t=>t.id==='a')));assert.equal(await pg.evaluate(()=>T.endAt),null);
// partenza da sola dopo la pausa: continua la stessa o aspetta, non ne sceglie un'altra
for(const fatta of [false,true]){
  pg=await open('09:20',{tasks:due(),settings:{focus:25,short:5,long:15,every:4,goal:8,autoBreak:true,autoFocus:true,sound:'off',volume:0,repeat:1,tick:false}});
  await riga(pg,'Liste').click();await pg.click('#goBtn');await go(pg,25);if(fatta)await pg.evaluate(()=>setCompleted(S.tasks[1],true));await go(pg,5);
  assert.deepEqual(await pg.evaluate(()=>[!!T.endAt,S.tasks.find(t=>t.id===S.currentTask)?.name]).then(x=>fatta?x[0]:x),fatta?false:[true,'Liste e contatti']);
}
// un momento tuo iniziato dopo la scelta si vede, e il pulsante dice cosa continua
pg=await open('12:20',{tasks:due(),life:[{id:'p',name:'Pranzo',from:'13:00',to:'14:00',days:[0,1,2,3,4,5,6]}]});await riga(pg,'Liste').click();await pg.click('#goBtn');await go(pg,25);await go(pg,20);
assert.deepEqual((await see(pg)).slice(0,2),['Pranzo','Continua «Liste e contatti»']);await pg.click('#goBtn');assert.equal((await see(pg))[2],'Liste e contatti');

// trascinata nel pomeriggio: l'orario è del pomeriggio, anche se era in corso, in pausa o già avviata
const orario=(pg,n)=>pg.evaluate(n=>[...document.querySelectorAll('#tasks li.task')].find(x=>x.querySelector('.nm').textContent===n).querySelector('.when').textContent,n);
const trascina=async(pg,n)=>{await pg.evaluate(()=>vai('attivita'));await pg.locator('#tasks li.task',{hasText:n}).dragTo(pg.locator('#tasks [data-f=p]'),{sourcePosition:{x:14,y:20}})};
pg=await open('10:16',{tasks:due()});await pg.click('#goBtn');await go(pg,5);await trascina(pg,'Apps');
assert.equal(await orario(pg,'Apps e Mac'),'In corso fino alle 10:41, poi 14:30–14:55');assert.match(await pg.textContent('#banner'),/in corso fino alle 10:41, il resto in pomeriggio alle 14:30/);assert.equal((await see(pg))[2],'Apps e Mac');
await pg.click('#banner button');assert.equal(await orario(pg,'Apps e Mac'),'14:30–15:25');assert.deepEqual(await see(pg),['Liste e contatti','Inizia','Liste e contatti']);assert.deepEqual(await pg.evaluate(()=>S.log.map(l=>[l.name,l.min])),[['Apps e Mac',5]]);
for(const poi of ['pausa','riposo']){pg=await open('10:16',{tasks:due()});await pg.click('#goBtn');if(poi==='pausa'){await go(pg,5);await pg.click('#goBtn')}else await go(pg,25);await trascina(pg,'Apps');assert.match(await orario(pg,'Apps e Mac'),/^14:30/);}

// mosse a caso: parte sempre ciò che si legge, e un pomodoro in corso non cambia mai attività da solo
let seed=7;const rnd=n=>Math.floor((seed=(seed*48271)%2147483647)/2147483647*n);let avvii=0;
for(let giro=0;giro<6;giro++){
  pg=await open('08:30',{tasks:[...due(),T('p','Posta',1,{f:'p'}),T('t','Telefonata',1,{at:615}),T('r','Toner',2,{src:{kind:'rem',key:'rem:t'},orig:'Toner'})]});
  for(let k=0;k<60;k++){
    // ogni orario sta nella fascia in cui si vede l'attività, tranne il pomodoro che sta correndo
    assert.deepEqual(await pg.evaluate(()=>S.tasks.filter(t=>todo(t)&&t.at==null&&slots.get(t)&&!passata(fasciaOf(t))).filter(t=>{const f=fasce().find(f=>f.id===fasciaOf(t));return slots.get(t).segs.some(([a,z],i)=>!(running(t)&&i===0)&&(a<f.a||z>f.b))}).map(t=>[t.name,t.f,slots.get(t)])),[]);
    const c=await pg.evaluate(()=>({run:inCorso(),id:S.currentTask})),m=rnd(8);
    if(m<2){await go(pg,1+rnd(30));const d=await pg.evaluate(()=>({run:inCorso(),id:S.currentTask}));if(c.run&&d.run)assert.equal(d.id,c.id)}
    else if(m===2){await sync(pg,rnd(2)?[E('e','Riunione','10:30','11:15'),E('i','Lettura','14:40','15:30')]:[],rnd(3)?[R('t','Toner')]:[]);if(c.run)assert.equal(await pg.evaluate(()=>S.currentTask),c.id)}
    else if(m===3){await pg.evaluate(n=>{const l=taskView().filter(todo);if(l.length)clicca(l[n%l.length])},rnd(9));if(c.run)assert.equal(await pg.evaluate(()=>S.currentTask),c.id)}
    else if(m===4){await pg.evaluate(([n,f])=>{const l=taskView().filter(t=>todo(t)&&t.at==null);if(l.length)moveTo(l[n%l.length],f)},[rnd(9),'mps'[rnd(3)]]);if(c.run)assert.equal(await pg.evaluate(()=>S.currentTask),c.id)}
    else if(m===5&&!c.run)await pg.evaluate(n=>setMode(['focus','short'][n]),rnd(2));
    else { const x=await pg.evaluate(()=>{const v={run:!!T.endAt,brk:T.mode!=='focus',nome:$('nNow').textContent,btn:$('goBtn').textContent,open:S.tasks.some(todo)};if(v.open)$('goBtn').click();v.dopo=S.tasks.find(t=>t.id===S.currentTask)?.name??null;v.parte=!!T.endAt;return v});
      if(!x.run&&!x.brk&&x.open&&x.btn!=='Inizia un pomodoro'){avvii++;assert.equal(x.parte,true,JSON.stringify(x));assert.equal(x.dopo,/«(.+)»/.exec(x.btn)?.[1]??x.nome,JSON.stringify(x))} }
  }
  await pg.close();
}
assert.ok(avvii>40,'avvii '+avvii);
assert.deepEqual(errs,[]);console.log('scelta ok, avvii '+avvii);await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
