// Durata del pomodoro diversa per ogni attività.
const {chromium}=require('playwright');const assert=require('assert');const tmp=require('os').tmpdir();
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[];
const at=h=>new Date(`2026-12-28T${h}:00+01:00`).getTime(),T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,...x});
const pg=await b.newPage({viewport:{width:1040,height:1500},timezoneId:'Europe/Rome',locale:'it-IT',deviceScaleFactor:2});pg.on('pageerror',e=>errs.push(e.stack));
await pg.clock.install({time:new Date(at('09:00'))});
await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify({day:'2026-12-28',life:[],v4:2,currentTask:'w',tasks:[T('w','Workout',2),T('p','Posta',1)]}));
await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));await pg.addStyleTag({content:'.vista{display:flex!important;flex-direction:column}.duecol{display:grid!important}.strum2{display:flex!important}'}); /* tutte le sezioni insieme: la navigazione si prova in dashboard.test.js */
const li=n=>pg.locator('#tasks li.task',{hasText:n}),clock=async()=>{const [m,s]=(await pg.textContent('#clock')).split(':');return s==='59'?String(+m+1).padStart(2,'0')+':00':m+':'+s}; // l'orologio finto scorre: un secondo in meno va bene
const task=n=>pg.evaluate(n=>{const t=S.tasks.find(t=>t.name===n);return {est:t.est,done:t.done,focus:t.focus,s:slots.get(t)&&slots.get(t).segs.map(g=>g.map(hm).join('-')).join(' ')}},n);
const len=async(n,v)=>{await li(n).locator('.len').click();await pg.locator('.lenin').fill(String(v));await pg.keyboard.press('Enter')};
const go=async m=>{await pg.clock.fastForward(m*60000);await pg.evaluate(()=>focusTick())};
assert.equal(await clock(),'25:00');
// 2 da 25 diventano 1 da 50
await len('Workout',50);assert.deepEqual(await task('Workout'),{est:1,done:0,focus:50,s:'09:00-09:50'});assert.equal(await clock(),'50:00');assert.equal((await task('Posta')).s,'09:55-10:20');
await pg.click('#goBtn');await go(30);assert.equal(await clock(),'20:00');assert.equal((await task('Workout')).s,'09:00-09:50');
// cambiare attività a metà non cambia il pomodoro avviato
await go(19);assert.equal((await task('Workout')).done,0);await go(1);assert.equal((await task('Workout')).done,1);
assert.deepEqual(await pg.evaluate(()=>S.log.map(l=>[l.name,l.min])),[['Workout',50]]);
assert.match(await pg.textContent('#gPom'),/^2 su/);assert.equal(await pg.textContent('#sWeek'),'2');assert.equal(await pg.textContent('#bars .today em'),'2');assert.equal(await pg.textContent('#wkTime'),'50 min');
await li('Workout').getByRole('button',{name:'Completata'}).click();assert.match(await pg.innerText('#tasks .att.done'),/50 min/);
// l'attività normale resta da 25; allungarla mentre corre allunga subito il timer
await pg.evaluate(()=>setMode('focus'));assert.equal(await clock(),'25:00');await pg.click('#goBtn');await go(10);await len('Posta',40);assert.equal(await clock(),'30:00');
await pg.click('#goBtn');await len('Posta',60);assert.equal(await clock(),'50:00');await len('Posta',5);assert.equal(await clock(),'50:00');await pg.click('#resetBtn');assert.equal(await clock(),'05:00');
// nuova attività con la sua durata, e durata ricordata per promemoria e calendario
await pg.locator('#tasks [data-f=p] .agg button').click();await pg.fill('#tasks .agg input','Yoga');await pg.keyboard.press('Enter');await len('Yoga',45);assert.equal((await task('Yoga')).focus,45);
await pg.evaluate(x=>focusSync(x),{day:at('00:00'),calOK:true,remOK:true,remDenied:false,sources:[],events:[],done:[],reminders:[{key:'rem:w',title:'workout',cal:'q',priority:0,recurs:false,due:at('00:00')},{key:'rem:z',title:'Bolletta 50 min',cal:'q',priority:0,recurs:false,due:at('00:00')}]});
assert.deepEqual(await pg.evaluate(()=>S.props.map(p=>[p.name,p.est,p.focus??null])),[['workout',1,50],['Bolletta 50 min',2,null]]);
// partenza dalla barra dei menu e clic sull'elenco: vale la durata dell'attività scelta
await pg.evaluate(()=>{setMode('focus');focusMenu('task',S.tasks.find(t=>t.name==='Yoga').id)});assert.equal(await clock(),'45:00');await pg.click('#resetBtn');
const scelgo=n=>pg.evaluate(n=>(scegli(S.tasks.find(t=>t.name===n)),save(),render()),n);await scelgo('Posta');assert.equal(await clock(),'05:00');await scelgo('Yoga');assert.equal(await clock(),'45:00');
// il giorno dopo la durata resta
await pg.clock.setFixedTime(new Date('2026-12-29T09:00:00+01:00'));await pg.evaluate(()=>focusTick());assert.deepEqual([(await task('Workout')).est,(await task('Workout')).focus],[1,50]);
await len('Workout',25);assert.deepEqual([(await task('Workout')).est,(await task('Workout')).focus],[2,undefined]);
assert.deepEqual(errs,[]);console.log('durata ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
