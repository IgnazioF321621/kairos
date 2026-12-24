// Aspetto e avvisi su iPhone e iPad (ios/mobile.js sopra Kairos.html).
const {chromium}=require('playwright');const assert=require('assert');const fs=require('fs'),path=require('path');
const dir=process.env.OUT||require('os').tmpdir(),root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,'ios',f),'utf8');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[];
const at=h=>new Date(`2026-12-28T${h}:00+01:00`).getTime(),T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,...x});
const data={day:'2026-12-28',currentTask:'a',tasks:[T('a','Relazione trimestrale',2),T('b','Rispondere alla posta',1,{prio:3})],
  props:[{name:'Chiamare il medico',orig:'Chiamare il medico',est:1,from:'Promemoria · Casa',src:{kind:'rem',key:'rem:x@2026-12-28'}}]};
async function open(h,size,d=data){
  const c=await b.newContext({viewport:size,timezoneId:'Europe/Rome',locale:'it-IT',deviceScaleFactor:1,hasTouch:true,isMobile:true}),pg=await c.newPage();
  pg.on('pageerror',e=>errs.push(e.message));await pg.clock.install({time:new Date(at(h))});
  await pg.addInitScript(([d,css])=>{window.sent=[];window.KairosCSS=css;window.FocusHost={name:'',data:d,post:m=>window.sent.push(m)}},[JSON.stringify(d),read('mobile.css')]);
  await pg.goto('file://'+path.join(root,'Sources/Kairos.html'));await pg.addScriptTag({content:read('mobile.js')});return pg;
}
const alarms=pg=>pg.evaluate(()=>window.sent.filter(m=>m.type==='alarm'));
let pg=await open('09:00',{width:390,height:844});
const seen=()=>pg.evaluate(()=>['panel','startBtn','taskCard','planCard','weekCard','bars','lifeCard','dFocus'].filter(i=>document.getElementById(i).offsetParent));
assert.deepEqual(await seen(),['panel','startBtn']);await pg.screenshot({path:dir+'/i-oggi.png'});
for(const [n,want] of [[1,['taskCard','planCard']],[2,['weekCard','bars']],[3,['lifeCard','dFocus']]]){
  await pg.locator('.tabbar button').nth(n).tap();assert.deepEqual(await seen(),want);
  assert.ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'la scheda '+n+' esce dallo schermo');
  await pg.screenshot({path:dir+`/i-${n}.png`});
}
assert.equal(await pg.locator('.tabbar i').nth(1).textContent(),'1');
assert.ok(!/questo Mac|accendo il Mac/.test(await pg.evaluate(()=>document.body.innerText)));
// le frecce cambiano l'ordine
await pg.locator('.tabbar button').nth(1).tap();
const names=()=>pg.locator('#tasks .nm').allTextContents();const first=await names();
await pg.locator('#tasks .down').first().tap();assert.deepEqual(await names(),[...first].reverse());
// avvio: un solo avviso prenotato per la fine; la pausa lo toglie
await pg.locator('.tabbar button').nth(0).tap();await pg.locator('#goBtn').tap();
let a=await alarms(pg);assert.ok(Math.abs(a.at(-1).at-at('09:25'))<30000);assert.equal(a.at(-1).keep,false);
await pg.locator('#goBtn').tap();a=await alarms(pg);assert.equal(a.at(-1).at,null);
await pg.locator('#goBtn').tap();
// fine con Kairos aperta: l'avviso non si ripete e resta quello prenotato, poi parte quello della pausa
await pg.clock.setSystemTime((await alarms(pg)).at(-1).at+200);await pg.evaluate(()=>{window.rang=0;window.tone=()=>window.rang++;focusTick()});
a=await alarms(pg);assert.equal(a.at(-1).keep,true);assert.equal(a.at(-1).title,'Pausa finita');
assert.ok(!(await pg.evaluate(()=>window.sent.some(m=>m.type==='notify'))));assert.ok(await pg.evaluate(()=>window.rang>0));
assert.equal(await pg.evaluate(()=>S.log.length),1);
// riaperta un'ora dopo: il tempo è registrato all'ora giusta, senza suono
pg=await open('10:30',{width:390,height:844},{...data,timer:{mode:'focus',endAt:at('09:40'),remaining:null,count:0}});
await pg.evaluate(()=>{window.rang=0;window.tone=()=>window.rang++;focusTick()});
assert.equal(await pg.evaluate(()=>S.log[0].t),at('09:40'));assert.equal(await pg.evaluate(()=>window.rang),0);
// iPad: tutto in una schermata, senza schede
pg=await open('09:00',{width:1180,height:820});assert.equal((await seen()).length,8-0);
assert.equal(await pg.locator('.tabbar').isVisible(),false);await pg.screenshot({path:dir+'/i-ipad.png'});
assert.deepEqual(errs,[]);await b.close();console.log('ok');
})().catch(e=>{console.error(e);process.exit(1)});
