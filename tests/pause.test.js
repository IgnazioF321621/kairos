// Orari con le pause e tempo per sé.
const {chromium}=require('playwright');const assert=require('assert');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
const pg=await b.newPage({viewport:{width:1040,height:1500},locale:'it-IT',deviceScaleFactor:2,timezoneId:'Europe/Rome'});const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.clock.install({time:new Date('2026-12-28T09:00:00+01:00')});
await pg.addInitScript(()=>{window.sent=[];window.FocusHost={name:'Ignazio',data:JSON.stringify({v4:2,tasks:[{id:'a',name:'Relazione',est:5,done:0,completed:false},{id:'b',name:'Posta',est:1,done:0,completed:false},{id:'c',name:'Progetto',est:6,done:0,completed:false}],currentTask:'a'}),post:m=>window.sent.push(m)}});
await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));await pg.addStyleTag({content:'.vista{display:flex!important;flex-direction:column}.duecol{display:grid!important}.strum2{display:flex!important}'}); /* tutte le sezioni insieme: la navigazione si prova in dashboard.test.js */
const plan=()=>pg.evaluate(()=>({t:Object.fromEntries(S.tasks.map(t=>[t.name,(slots.get(t)?.segs||[]).map(g=>g.map(hm).join('-')).join(' ')])),l:lifeToday.map(l=>l.name+' '+hm(l.a)+'-'+hm(l.b)),p:longBreaks.map(p=>hm(p.a)+'-'+hm(p.b))}));
let p=await plan();console.log(JSON.stringify(p));
// 4 pomodori con pause brevi, pausa lunga di 15, il quinto alle 11:10
assert.equal(p.t.Relazione,'09:00-11:35');assert.equal(p.t.Posta,'11:40-12:05');assert.deepEqual(p.p,['10:55-11:10']);
assert.deepEqual(p.l,['Pranzo 13:00-14:00','Passeggiata 16:30-17:00']);
// nessun lavoro dentro i momenti protetti
const clash=()=>pg.evaluate(()=>S.tasks.some(t=>(slots.get(t)?.segs||[]).some(([a,b])=>lifeToday.some(l=>a<l.b&&b>l.a))));assert.equal(await clash(),false);
await pg.click('[data-fold=day]');
assert.deepEqual(await pg.evaluate(()=>slots.get(S.tasks[0]).segs.map(([a,b])=>cutAtBreaks({a,b}).map(x=>hm(x.a)+'-'+hm(x.b))).flat()),['09:00-10:55','11:10-11:35']);
await pg.screenshot({path:require('os').tmpdir()+'/p1.png',clip:{x:0,y:0,width:1040,height:1590},fullPage:true});
// riunione a pranzo: il pranzo si sposta, e dopo la riunione c'è respiro
await pg.evaluate(()=>{S.busy=[{key:'x',name:'Riunione',from:780,to:840}];render()});p=await plan();console.log(JSON.stringify(p));
assert.equal(p.l[0],'Pranzo 14:00-15:00');assert.equal(await clash(),false);
// salta oggi, poi rimetti
await pg.locator('#life .lrow').first().getByText('Salta oggi').click();assert.equal((await plan()).l.length,1);await pg.locator('#life .lrow').first().getByText('Rimetti oggi').click();
await pg.evaluate(()=>{S.busy=[];render()});
// cambia l'inizio del pranzo: la durata resta di un'ora
await pg.locator('#life .lrow input[type=time]').first().fill('12:30');await pg.keyboard.press('Enter');await pg.waitForTimeout(50);await pg.clock.runFor(50);assert.equal((await plan()).l[0],'Pranzo 12:30-13:30');
// togli il lunedì
await pg.locator('#life .lrow').first().getByTitle('lunedì').click();assert.equal((await plan()).l.length,1);await pg.locator('#life .lrow').first().getByTitle('lunedì').click();
await pg.click('#lifeAdd');await pg.keyboard.type('Palestra');await pg.keyboard.press('Enter');await pg.clock.runFor(50);assert.equal(await pg.evaluate(()=>S.life.at(-1).name),'Palestra');
// avviso all'inizio del momento, una volta sola
await pg.clock.setFixedTime(new Date('2026-12-28T12:30:20+01:00'));await pg.evaluate(()=>{focusTick();focusTick()});
assert.equal(await pg.evaluate(()=>sent.filter(m=>m.type==='notify'&&m.title==='È il tuo momento').length),1);assert.equal(await pg.textContent('#nNow'),'Pranzo');
assert.deepEqual(errs,[]);console.log('pause ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
