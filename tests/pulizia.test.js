// Promemoria troppo vecchi e obiettivi generici fuori da Kairos, senza toccare l'app Promemoria.
const {chromium}=require('playwright');const assert=require('assert');const tmp=require('os').tmpdir();
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[];
const at=d=>new Date(d+'T00:00:00+01:00').getTime();
const pg=await b.newPage({viewport:{width:1280,height:900},timezoneId:'Europe/Rome',locale:'it-IT',deviceScaleFactor:2});pg.on('pageerror',e=>errs.push(e.stack));
await pg.clock.install({time:new Date('2026-12-28T09:30:00+01:00')});
const old={src:{kind:'rem',key:'rem:v@2025-6-1'},orig:'Vecchia confermata'};
await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify({day:'2026-12-28',life:[],tasks:[{id:'v',name:'Vecchia confermata',est:1,done:0,completed:false,...old}]}));
await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));
const rem=(id,title,due,x={})=>({key:`rem:${id}@${due}`,title,cal:'r',priority:0,notes:'',recurs:false,timed:false,due:at(due),...x});
const R=[rem('v','Vecchia confermata','2025-06-01'),rem('a','Rinnovare passaporto','2025-12-28'),rem('b','Chiamare banca','2025-12-29'),rem('c','Avere un fisico asciutto','2026-12-01'),rem('d','Imparare lo spagnolo','2026-12-01'),rem('e','Bolletta','2026-12-28'),rem('f','Innaffiare','2026-12-28',{recurs:true}),rem('g','Averna da comprare','2026-12-28')];
const sync=(l=R)=>pg.evaluate(x=>focusSync(x),{day:at('2026-12-28'),calOK:true,remOK:true,remDenied:false,sources:[{id:'r',title:'Da fare',kind:'rem',on:true}],events:[],done:[],reminders:l});
R[0].key='rem:v@2025-6-1';
const props=()=>pg.evaluate(()=>S.props.map(p=>p.name).sort());
await sync();
// un anno o più: fuori, anche se era già tra le attività; un giorno meno di un anno: resta
assert.deepEqual(await props(),['Avere un fisico asciutto','Averna da comprare','Bolletta','Chiamare banca','Imparare lo spagnolo','Innaffiare']);assert.equal(await pg.evaluate(()=>S.tasks.length),0);
await pg.screenshot({path:tmp+'/c0.png'});
// pulizia: gli obiettivi sono già segnati, il resto no
await pg.evaluate(()=>vai('attivita'));await pg.click('#cleanOpen');
const marked=()=>pg.locator('.crow').evaluateAll(l=>l.filter(x=>x.querySelector('input').checked).map(x=>x.querySelector('span').firstChild.data).sort());
assert.deepEqual(await marked(),['Avere un fisico asciutto','Imparare lo spagnolo']);await pg.screenshot({path:tmp+'/c1.png'});
await pg.locator('.crow',{hasText:'spagnolo'}).locator('input').uncheck();assert.equal(await pg.textContent('#cleanYes'),'Escludi 1 promemoria');await pg.click('#cleanYes');
assert(!(await props()).includes('Avere un fisico asciutto'));await sync();assert(!(await props()).includes('Avere un fisico asciutto'));
// anche con un'altra data resta fuori
await sync(R.map(r=>r.title.startsWith('Avere')?rem('c',r.title,'2026-12-28'):r));assert(!(await props()).includes('Avere un fisico asciutto'));
// Escludi e Annulla
const prop=n=>pg.locator('.prop',{hasText:n});await pg.addStyleTag({content:'.strum2{display:flex!important}'}); // i comandi si aprono con un clic: provato in fasce.test.js
await prop('Imparare').getByRole('button',{name:'Escludi'}).click();assert(!(await props()).includes('Imparare lo spagnolo'));
await pg.getByRole('button',{name:'Annulla'}).filter({visible:true}).click();assert((await props()).includes('Imparare lo spagnolo'));
// ripetuto: Salta vale solo per questa volta
await prop('Innaffiare').getByRole('button',{name:'Salta'}).click();await sync();assert(!(await props()).includes('Innaffiare'));
await sync([...R.filter(r=>!r.key.startsWith('rem:f')),rem('f','Innaffiare','2026-12-27',{recurs:true})]);assert((await props()).includes('Innaffiare'));
// × su un'attività nata da un promemoria
await prop('Bolletta').getByRole('button',{name:'Mattina'}).click();const li=pg.locator('#tasks li.task',{hasText:'Bolletta'});await li.getByRole('button',{name:'Elimina'}).click();await sync();assert(!(await props()).includes('Bolletta'));
// impostazioni: si rimette
await pg.evaluate(()=>vai('impostazioni'));await pg.click('#neverN');assert.equal(await pg.locator('.nrow').count(),2);await pg.locator('#neverBox').scrollIntoViewIfNeeded();await pg.screenshot({path:tmp+'/c2.png'});
await pg.getByRole('button',{name:'Rimetti Avere'}).click();await sync();assert((await props()).includes('Avere un fisico asciutto'));
await pg.selectOption('#pOld','0');await sync();assert((await props()).includes('Rinnovare passaporto'));
// Promemoria non viene mai modificato
assert(!await pg.evaluate(()=>sent.some(m=>m.type==='reminder')));
assert.deepEqual(errs,[]);console.log('pulizia ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
