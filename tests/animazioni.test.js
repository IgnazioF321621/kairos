// 6.1.0: animazioni. Dove scorrono, che finiscano pulite, Riduci movimento, schermi piccoli. BROWSER=webkit per il motore di Safari.
const pw=require('playwright'),{devices}=pw,nome=process.env.BROWSER||'chromium';const assert=require('assert');
(async()=>{
const b=await pw[nome].launch({executablePath:process.env.CHROME||undefined});const errs=[];
const T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,...x}),G='2026-12-28';
const DATI={day:G,life:[],v4:2,plan:{brief:G,every:0},ui:{props:true,aspetto:'giorno'},tasks:[T('a','Relazione',2,{f:'m'}),T('b','Posta',1,{f:'m'}),T('c','Telefonate',1,{f:'m'}),T('d','Libro',1,{f:'p'}),T('e','Spesa',1,{f:'s'})]};
async function open(o,fisso=true){const cx=await b.newContext({viewport:{width:1062,height:1004},timezoneId:'Europe/Rome',locale:'it-IT',...o}),pg=await cx.newPage();pg.setDefaultTimeout(6000);pg.on('pageerror',e=>errs.push(e.stack));if(fisso)await pg.clock.setFixedTime(new Date(G+'T08:00:00+01:00'));
  await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify(DATI));await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));await pg.evaluate(()=>document.fonts.ready);return pg}
// quali voci si stanno muovendo in questo momento, e con quali proprietà
const moto=(pg,run)=>pg.evaluate(run=>{(0,eval)(run);return document.getAnimations().filter(a=>a.effect.target?.dataset?.mk).map(a=>a.effect.target.dataset.mk+' '+Object.keys(a.effect.getKeyframes()[0]).filter(k=>!['offset','easing','composite','computedOffset'].includes(k))).sort()},run);
const quieto=async pg=>{await pg.waitForFunction(()=>!document.getAnimations().length);assert.equal(await pg.evaluate(()=>inMoto.size+[...document.querySelectorAll('[data-mk],.fascia,.banco,.vista,#nNow,#gTasks')].filter(e=>/transform|clip|opacity/.test(e.getAttribute('style')||'')).length),0,'non resta niente addosso')};
const largo=async pg=>assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'niente scorrimento di lato');

for(const [chi,o] of [['Mac',{}],['iPhone',devices['iPhone 15']],['iPad',devices['iPad Pro 11']]]){
  const {defaultBrowserType,...opz}=o,pg=await open(opz),tocca=l=>opz.hasTouch?l.tap():l.click(),riga=n=>pg.locator('#tasks .att').filter({has:pg.locator('.nm',{hasText:n})});await quieto(pg);await largo(pg);
  await pg.evaluate(()=>document.querySelector('#tasks').scrollIntoView()); // fuori dallo schermo non si anima
  // cambiare fascia e ordine: scivola quella spostata e le altre fanno posto
  let m=await moto(pg,"moveTo(S.tasks[0],'p')");assert(m.includes('t:a transform')&&m.includes('t:b transform'),chi+' '+JSON.stringify(m));await quieto(pg);
  // la voce parte da dov'era: nel primo istante non salta
  const salto=await pg.evaluate(()=>{const y=()=>{const r=document.querySelector('[data-mk="t:a"]').getBoundingClientRect();return [r.left+scrollX,r.top+scrollY]},p=y();moveTo(S.tasks[0],'m',S.tasks[1]);document.getAnimations().forEach(a=>{a.pause();a.currentTime=0});const q=y();document.getAnimations().forEach(a=>a.play());return Math.hypot(p[0]-q[0],p[1]-q[1])});assert(salto<2,chi+' salto '+salto);await quieto(pg);
  // aprire una voce la svela, chiuderla rimette a posto
  await tocca(riga('Relazione').locator('.nm'));assert.equal(await pg.locator('#tasks .strum2:visible').count(),1);await quieto(pg);await pg.evaluate(()=>document.querySelector('[data-mk="t:b"]').scrollIntoView({block:'center'}));m=await moto(pg,"document.querySelector('[data-mk=\"t:b\"]').click()");assert(m.includes('t:b clipPath'),chi+' '+JSON.stringify(m));await quieto(pg);await largo(pg);await pg.evaluate(()=>document.querySelector('[data-mk="t:b"]').click());await quieto(pg);
  // completare: diventa fatta, scivola e la spunta scatta; Annulla è a portata e non sposta la pagina
  const y=await pg.evaluate(()=>document.querySelector('.testa').getBoundingClientRect().top+scrollY);await tocca(riga('Posta').locator('.chk'));assert(await pg.locator('[data-mk="t:b"].done').count());
  const t=await pg.locator('#banner').boundingBox(),v=await pg.evaluate(()=>innerHeight);assert(t.y>0&&t.y+t.height<=v,chi+' avviso fuori');assert.equal(await pg.evaluate(()=>document.querySelector('.testa').getBoundingClientRect().top+scrollY),y);await quieto(pg);await tocca(pg.locator('#banner button'));assert.equal(await pg.locator('[data-mk="t:b"].done').count(),0);await quieto(pg);
  // sezioni e pausa
  await tocca(pg.locator('[data-vai=settimana]'));assert(await pg.isVisible('.settimana'));await quieto(pg);await largo(pg);await tocca(pg.locator('[data-vai=oggi]'));await tocca(pg.locator('[data-m=short]'));await quieto(pg);
  const pil=await pg.evaluate(()=>['.testa nav','.modes'].map(q=>{const n=document.querySelector(q),a=n.querySelector('[aria-current=page],.on');return [parseFloat(n.style.getPropertyValue('--sl')),a.offsetLeft]}));for(const [x,z] of pil)assert.equal(x,z);
  await tocca(pg.locator('#fbBtn'));await quieto(pg);await tocca(pg.locator('#fbNo'));await pg.waitForSelector('#fb',{state:'hidden'});await tocca(pg.locator('#verBtn'));await quieto(pg);await tocca(pg.locator('#verClose'));
  // mentre il pomodoro va non si muove niente
  await pg.evaluate(()=>{setMode('focus');start()});await quieto(pg);assert.deepEqual(await pg.evaluate(()=>{focusTick();return document.getAnimations().map(a=>[a.constructor.name,a.transitionProperty||a.animationName||'',a.effect.target.id||a.effect.target.className||a.effect.target.tagName].join(' '))}),[]);
  // tante modifiche di fila: finisce tutto al posto giusto
  await pg.evaluate(()=>{for(let i=0;i<12;i++){moveTo(S.tasks[i%5],'mps'[i%3]);render()}});await quieto(pg);await pg.context().close();
}
// giornata piena: quanto costa preparare un'animazione
let pg=await open({},false);const ms=await pg.evaluate(()=>{for(let i=0;i<40;i++)S.tasks.push({id:'x'+i,name:'Voce '+i,est:1,done:0,completed:false,f:'mps'[i%3]});render();const l=[];for(let i=0;i<20;i++){const a=performance.now();muovi(foto());l.push(performance.now()-a)}return l.sort((a,b)=>a-b)[10]});console.log(nome,'45 voci, ms per preparare il movimento:',ms.toFixed(1));
// Riduci movimento: tutto subito
pg=await open({reducedMotion:'reduce'});assert.deepEqual(await pg.evaluate(()=>{moveTo(S.tasks[0],'p');setCompleted(S.tasks[1],true);toast('Prova');vai('settimana');vai('oggi');setMode('short');document.getElementById('verBox').showModal();return document.getAnimations().map(a=>[a.constructor.name,a.transitionProperty||a.animationName||'',a.effect.target.id||a.effect.target.className,a.effect.pseudoElement||''].join(' '))}),[]);
assert.deepEqual(errs,[]);console.log('ok animazioni',nome);await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
