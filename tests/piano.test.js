const {chromium}=require('playwright');
const assert=require('assert');const OUT=require('os').tmpdir();
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'}).catch(()=>chromium.launch());
const pg=await b.newPage({viewport:{width:1040,height:1100},timezoneId:'Europe/Rome'});
const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.clock.install({time:new Date('2026-12-23T08:58:00+01:00')});
await pg.addInitScript(()=>{window.sent=[];window.FocusHost={name:'Ignazio',data:JSON.stringify({day:'2026-12-23',tasks:[{id:'m1',name:'Inglese',est:1,done:1,completed:true}],log:Array.from({length:60},(_,i)=>({t:Date.now()-(i%27)*864e5,min:25}))}),post:m=>{window.sent.push(m)}}});
await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));
const D=(d,h,m=0)=>new Date(2026,11,d,h,m).getTime()-(new Date().getTimezoneOffset()===0?3600e3:0);
const src=[{id:'c',title:'Lavoro',kind:'cal',on:true},{id:'f',title:'Festività',kind:'cal',on:false},{id:'r',title:'Da fare',kind:'rem',on:true}];
const ev=(key,title,d,h1,h2,x={})=>({key,title,cal:'c',allDay:false,free:false,from:D(d,h1),to:D(d,h2),...x});
const mk=(d,events,reminders,x={})=>({day:D(d,0),calOK:true,remOK:true,remDenied:false,sources:src,events,reminders,...x});
const rem=(key,title,x={})=>({key,title,cal:'r',priority:0,notes:'',...x});
const sync=x=>pg.evaluate(x=>window.focusSync(x),x);
const st=()=>pg.evaluate(()=>({p:S.props.map(p=>({n:p.name,est:p.est,prio:p.prio,s:slots.get(p)})),t:S.tasks.map(t=>({n:t.name,c:t.completed,d:t.done,est:t.est,prio:t.prio,s:slots.get(t)}))}));
const tick=()=>pg.evaluate(()=>window.focusTick());
assert((await pg.evaluate(()=>sent.filter(m=>m.type=='sync').length))==1);
const E=[ev('cal:st@1','Riunione team',23,10,11),ev('cal:x','Cliente Rossi',23,14,15),ev('cal:h','Vigilia',23,0,0,{cal:'f',allDay:true,to:D(24,0)})];
const R=[rem('rem:a@2026-12-23','Preventivo 2 ore',{due:D(23,0),timed:false}),rem('rem:b@2026-12-20','Chiamare banca <b>x</b> 30 min',{due:D(20,0),timed:false,priority:1}),rem('rem:c','Senza data'),rem('rem:d@2026-12-23','Bollette',{due:D(23,16),timed:true})];
await sync(mk(23,E,R));
let s=await st();console.log(JSON.stringify(s,null,0));
assert.equal(s.p.length,5);
await pg.clock.setFixedTime(new Date('2026-12-23T09:00:10+01:00'));await tick();
assert(await pg.evaluate(()=>sent.filter(m=>m.type=='sync').length)==2);
await sync(mk(23,E,R));console.log(await pg.evaluate(()=>sent.filter(m=>m.type=='notify')));
await pg.screenshot({path:OUT+'/a.png'});
const act=(name,btn)=>pg.locator('.prop',{hasText:name}).getByRole('button',{name:btn,exact:true}).click();
const box=async s=>(await pg.locator(s).boundingBox()).y;
assert(await box('#tasks')<await box('#planCard')); // attività sopra, proposte sotto
await act('Riunione team','Conferma');s=await st();assert(s.t.some(t=>t.n=='Riunione team')&&!s.p.some(p=>p.n=='Riunione team'));
assert(await box('li.task:has-text("Riunione team")')<await box('#planCard'));await pg.screenshot({path:OUT+'/f.png'});
// sezioni richiudibili, stato ricordato
await pg.click('[data-fold=props]');assert(!await pg.isVisible('#props'));assert(await pg.evaluate(()=>JSON.parse(sent.filter(m=>m.type=='save').at(-1).data).ui.props===false));
await pg.click('#goProps');assert(await pg.isVisible('#props'));
await pg.click('[data-fold=tasks]');assert(!await pg.isVisible('#tasks'));await pg.click('[data-fold=tasks]');assert(await pg.isVisible('#tasks'));
await pg.locator('#heat i.now').hover();assert.match(await pg.textContent('#hInfo'),/Mercoledì 23 dicembre: 3 pomodori \(oggi\)/);await pg.locator('#heat').screenshot({path:OUT+'/heat0.png'});
await pg.click('[data-fold=day]');await pg.mouse.move(0,0);await pg.evaluate(()=>scrollTo(0,0));await pg.screenshot({path:OUT+'/g.png',fullPage:true});
await pg.click('[data-fold=day]');
await act('Bollette','Elimina');await act('Cliente Rossi','Domani');
await pg.click('#okAll');
await sync(mk(23,E,R));s=await st();assert.equal(s.p.length,0);assert.equal(s.t.length,4);
// priorità, orario fisso
await pg.locator('li.task',{hasText:'Preventivo'}).locator('.star').click();
await pg.locator('li.task',{hasText:'Preventivo'}).locator('.when').click();
await pg.locator('li.task input[type=time]').fill('17:00');
await sync(mk(23,E,R));assert(await pg.evaluate(()=>!!pending)); // non interrompe
await pg.keyboard.press('Enter');await tick();
await pg.locator('li.task',{hasText:'banca'}).locator('.chk').click();
await pg.click('#goBtn');assert.equal(await pg.textContent('#nState'),'In corso');await pg.screenshot({path:OUT+'/h.png'});await pg.click('#resetBtn');
await pg.click('#sortTime');
s=await st();console.log(JSON.stringify(s.t));
await pg.screenshot({path:OUT+'/b.png'});
await pg.clock.setFixedTime(new Date('2026-12-23T21:30:00+01:00'));await tick();
console.log('sera:',await pg.innerText('#panel'));await pg.screenshot({path:OUT+'/i.png'});
await pg.locator('li.task',{hasText:'banca'}).locator('.chk').click(); // riaperta: deve tornare domani
// giorno dopo: banca ancora aperta, Preventivo spostato, riunione ricorrente
await pg.clock.setFixedTime(new Date('2026-12-24T09:01:00+01:00'));await tick();
await sync(mk(24,[ev('cal:st@2','Riunione team',24,10,11)],[R[1]]));
s=await st();console.log(JSON.stringify(s));
assert.deepEqual(s.t.map(t=>t.n).sort(),['Chiamare banca <b>x</b> 30 min','Inglese','Riunione team']);
assert(s.t.every(t=>!t.c&&t.d===0));assert.deepEqual(s.p.map(p=>p.n),['Cliente Rossi']);
// permesso negato: niente viene perso
await sync(mk(24,[],[],{calOK:false,remOK:false,remDenied:true}));s=await st();assert.equal(s.t.length,3);
await pg.locator('#syncWarn button').first().click();
// completato in Promemoria
await sync(mk(24,[ev('cal:st@2','Riunione team',24,10,11)],[]));s=await st();assert.equal(s.t.length,2);
// durate
console.log(await pg.evaluate(()=>['1h30','2 ore','mezz\'ora','45 min','3 pomodori','1,5 ore','un\'ora','Alle 15 riunione','2 hotel','1 ora e 30 minuti','comprare 3 minuterie'].map(x=>x+' → '+readMinutes(x))));
await pg.emulateMedia({colorScheme:'dark'});await pg.setViewportSize({width:1040,height:1200});await pg.click('summary');await new Promise(r=>setTimeout(r,900));await pg.evaluate(()=>{for(let i=0;i<3;i++)S.log.push({t:Date.now(),min:25});render()});await new Promise(r=>setTimeout(r,900));await pg.screenshot({path:OUT+'/e.png',fullPage:true});await pg.click('summary');await pg.click('#verBtn');await pg.screenshot({path:OUT+'/d.png'});await pg.click('#verClose');await pg.setViewportSize({width:420,height:900});await pg.click('summary');await pg.screenshot({path:OUT+'/c.png',fullPage:true});
// aggiornamento
assert(await pg.evaluate(()=>sent.some(m=>m.type=='checkUpdate')));
await pg.evaluate(()=>focusUpdate('available','2.2.0'));await pg.screenshot({path:OUT+'/upd.png'});
await pg.click('#updBtn');await pg.click('#updYes');assert(await pg.evaluate(()=>sent.at(-1).type=='installUpdate'));
await pg.evaluate(()=>{focusUpdate('working','');focusUpdate('failed','Rete assente')});assert.equal(await pg.textContent('#updInfo'),'Rete assente');assert(await pg.isEnabled('#updBtn'));
console.log('errs',errs);assert.equal(errs.length,0);await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
