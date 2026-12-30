// 5.0.0: striscia dei giorni, vista «3 giorni», cambio data (anche in Promemoria), attività divise in passi.
const {chromium}=require('playwright');const assert=require('assert');const tmp=process.env.SHOTS;
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const errs=[];
const D=n=>{const d=new Date('2026-12-28T12:00:00+01:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)},K=n=>D(n).split('-').map(Number).join('-'),at=(n,h='00:00')=>new Date(`${D(n)}T${h}:00+01:00`).getTime(),T=(id,name,est,x={})=>({id,name,est,done:0,completed:false,...x});
async function open(data,h='09:00',scale=1){const pg=await b.newPage({viewport:{width:1440,height:1900},timezoneId:'Europe/Rome',locale:'it-IT',deviceScaleFactor:scale});pg.setDefaultTimeout(6000);pg.on('pageerror',e=>errs.push(e.stack));await pg.clock.install({time:new Date(at(0,h))});
  await pg.addInitScript(d=>{window.sent=[];window.FocusHost={name:'Ignazio',data:d,post:m=>window.sent.push(m)}},JSON.stringify({day:K(0),life:[],v4:2,...data}));await pg.goto('file://'+require('path').resolve(__dirname,'../Sources/Kairos.html'));await pg.evaluate(()=>vai('oggi'));return pg}
const R=(id,n,title,x={})=>({key:`rem:${id}@${K(n)}`,title,cal:'r',priority:0,notes:'',due:at(n),timed:false,recurs:false,...x});
const E=(k,title,n,a,z,x={})=>({key:'cal:'+k,title,cal:'c',allDay:false,free:false,from:at(n,a),to:at(n,z),...x});
const src=[{id:'r',title:'Da fare',kind:'rem',on:true},{id:'c',title:'Casa',kind:'cal',on:true}];
const sync=(pg,x,n=0)=>pg.evaluate(x=>focusSync(x),{day:at(n),calOK:true,remOK:true,remDenied:false,sources:src,done:[],events:[],ahead:[],reminders:[],later:[],...x});
const day=async(pg,n,h='09:00')=>{await pg.clock.setFixedTime(new Date(at(n,h)));await pg.evaluate(()=>focusTick())};
const S=(pg,f,a)=>pg.evaluate(f,a),li=(pg,n)=>pg.locator('#tasks .att:not(.done)').filter({has:pg.locator('.nm',{hasText:n})}),resch=pg=>S(pg,()=>sent.filter(m=>m.type==='reschedule')),ban=pg=>pg.textContent('#banner');
const chip=(pg,n)=>pg.locator('#giorni .gg').nth(n);
// --- striscia: sposta una attività da promemoria, cambia la data, si annulla
let pg=await open({tasks:[T('a','Palestra',2,{f:'m'}),T('b','Chiamare Luca',1,{f:'p',once:true})]});
const A=R('a',0,'Preventivo cucina'),W=R('w',0,'Annaffiare',{recurs:true}),later=[R('c',2,'Bollo auto'),R('d',3,'Cena con Sara',{timed:true,due:at(3,'20:00')}),R('g',16,'Tesi di master')],ahead=[E('x','Riunione',1,'09:00','12:30'),E('y','Vacanza',2,'00:00','23:59',{allDay:true})];
await sync(pg,{reminders:[A,W],later,ahead});await pg.click('#okAll');assert.equal(await pg.locator('#giorni .gg').count(),7);
assert.match(await chip(pg,1).getAttribute('aria-label'),/^Martedì 29 dicembre: /);
await li(pg,'Preventivo').dragTo(chip(pg,3));assert.deepEqual(await resch(pg),[{type:'reschedule',key:A.key,day:K(3),to:`rem:a@${K(3)}`}]);
assert.match(await ban(pg),/«Preventivo cucina» è giovedì 31, in mattina\. Ho cambiato la data anche in Promemoria/);assert.equal(await li(pg,'Preventivo').count(),0);
// una sincronizzazione partita prima non la riporta indietro
await sync(pg,{reminders:[A,W],later,ahead});assert.deepEqual(await S(pg,()=>[S.props.length,S.futuro.map(t=>t.name)]),[0,['Preventivo cucina']]);
await pg.click('#banner button');assert.equal((await resch(pg)).at(-1).day,K(0));assert.equal((await resch(pg)).at(-1).to,A.key);assert.equal(await li(pg,'Preventivo').count(),1);assert.equal(await S(pg,()=>S.futuro.length),0);
// quello che si ripete non si tocca in Promemoria, e non torna tra le proposte
await li(pg,'Annaffiare').dragTo(chip(pg,1));assert.equal((await resch(pg)).length,2);assert.match(await ban(pg),/Si ripete/);await sync(pg,{reminders:[A,W],later,ahead});assert.equal(await S(pg,()=>S.props.length+S.tasks.filter(t=>t.name==='Annaffiare').length),0);
// se Promemoria non accetta, Kairos lo dice e tiene la data vecchia come riferimento
await li(pg,'Preventivo').dragTo(chip(pg,2));await S(pg,([a,b])=>focusRescheduled(a,b,false),[A.key,`rem:a@${K(2)}`]);assert.match(await ban(pg),/non sono riuscita/);assert.equal(await S(pg,()=>S.futuro.find(t=>t.name==='Preventivo cucina').src.key),A.key);
// ogni giorno: riprende da quel giorno; data dentro l'attività
await li(pg,'Chiamare').locator('.nm').click();await pg.getByLabel('Giorno di Chiamare Luca').fill(D(1));await pg.keyboard.press('Enter');assert.deepEqual(await S(pg,()=>S.futuro.find(t=>t.id==='b').day),K(1));
await li(pg,'Palestra').locator('.nm').click();await li(pg,'Palestra').getByRole('button',{name:'Domani'}).click();assert.match(await ban(pg),/riprende domani, poi ogni giorno/);
// --- vista «3 giorni»
await pg.locator('#giorni .scelta button',{hasText:'3 giorni'}).click();assert(!await pg.isVisible('#tasks'));const cella=(n,f)=>pg.locator(`#tre [data-k="${K(n)}"][data-f=${f}]`),testa=i=>pg.locator('#tre .gtesta').nth(i);
assert.match(await cella(1,'m').innerText(),/Riunione/);assert.match(await testa(2).innerText(),/Vacanza[\s\S]*Bollo auto/);
await testa(2).locator('.att',{hasText:'Bollo auto'}).dragTo(cella(1,'s'));assert.match(await cella(1,'s').innerText(),/Bollo auto/);assert.deepEqual((await resch(pg)).at(-1),{type:'reschedule',key:later[0].key,day:K(1),to:`rem:c@${K(1)}`});
await cella(1,'s').getByRole('button',{name:/^Aggiungi/}).click();await pg.keyboard.type('Leggere 50 min');await pg.keyboard.press('Enter');assert.match(await cella(1,'s').innerText(),/Leggere/);assert.equal(await S(pg,()=>S.futuro.at(-1).once),true);
// ordine dentro un giorno e ritorno a oggi
await cella(1,'s').locator('.att',{hasText:'Leggere'}).dragTo(cella(1,'s').locator('.att',{hasText:'Bollo'}),{targetPosition:{x:60,y:3}});assert.deepEqual(await S(pg,()=>S.futuro.filter(t=>t.f==='s').map(t=>t.name)),['Leggere 50 min','Bollo auto']);
await cella(1,'s').locator('.att',{hasText:'Leggere'}).dragTo(pg.locator('#tre .fascia[data-f=p]:not([data-k])'));assert.equal(await S(pg,()=>S.tasks.find(t=>/Leggere/.test(t.name))?.f),'p');
// giovedì: la striscia apre quel giorno; la cena delle 20 sta al suo posto
await chip(pg,3).click();assert.match(await testa(0).innerText(),/Giovedì/);assert.match(await cella(3,'s').innerText()+await testa(0).innerText(),/Cena con Sara/);
// il giorno dopo: tutto entra nella sua fascia, una volta sola
await sync(pg,{reminders:[],later:[{...later[0],key:`rem:c@${K(1)}`,due:at(1)},later[1],later[2],{...A,key:`rem:a@${K(2)}`,due:at(2)}],ahead});await pg.clock.fastForward(30000);
await day(pg,1);await sync(pg,{reminders:[{...later[0],key:`rem:c@${K(1)}`,due:at(1)}],later:[later[1],later[2],{...A,key:`rem:a@${K(2)}`,due:at(2)}],events:[ahead[0]],ahead:[ahead[1]]},1);
assert.deepEqual(await S(pg,()=>[S.tasks.map(t=>t.name).sort(),S.props.length,S.futuro.map(t=>t.name)]),[['Bollo auto','Chiamare Luca','Leggere 50 min','Palestra'],0,['Preventivo cucina']]);assert.equal(await S(pg,()=>S.tasks.find(t=>t.name==='Bollo auto').f),'s');
// data cambiata in Promemoria: segue; completato lì: esce
await sync(pg,{later:[{...A,key:`rem:a@${K(5)}`,due:at(5)}],reminders:[{...later[0],key:`rem:c@${K(1)}`,due:at(1)}]},1);assert.equal(await S(pg,()=>S.futuro[0].day),K(5));
await sync(pg,{reminders:[{...later[0],key:`rem:c@${K(1)}`,due:at(1)}]},1);assert.equal(await S(pg,()=>S.futuro.length),0);
// se la striscia non si vede più, compare mentre trascini
await S(pg,()=>{S.ui.tre=false;vai('oggi')});assert(!await pg.isVisible('#giorniSotto'));const r=pg.locator('#tasks .att',{hasText:'Chiamare'});await pg.setViewportSize({width:1440,height:700});await S(pg,()=>$('tasks').scrollIntoView());await r.hover();await pg.mouse.down();const q=await r.boundingBox();await pg.mouse.move(q.x+40,q.y+30,{steps:4});await pg.waitForSelector('#giorniSotto',{state:'visible'});
const g=await pg.locator('#giorniSotto .gg').nth(4).boundingBox();await pg.mouse.move(g.x+20,g.y+20,{steps:5});await pg.mouse.up();assert.equal(await S(pg,()=>S.futuro.find(t=>t.id==='b')?.day),K(5));assert(!await pg.isVisible('#giorniSotto'));
// un impegno con il pomodoro non cambia giorno
await pg.setViewportSize({width:1440,height:1900});await sync(pg,{events:[E('z','Lettura',1,'19:00','19:45')]},1);await S(pg,()=>{vai('oggi');pomOn('Lettura')});await li(pg,'Lettura').dragTo(chip(pg,2));assert.match(await ban(pg),/resta oggi alle 19:00/);
// --- passi
pg=await open({tasks:[T('a','Palestra',1,{f:'m'})]});await sync(pg,{reminders:[R('k',0,'Annaffiare',{recurs:true})],later:[R('g',10,'Tesi di master'),R('h',40,'Trasloco')]});
await pg.click('#avantiN');assert.equal(await pg.textContent('#avantiN'),'Più avanti (2)');const el=n=>pg.locator('#avantiList .att',{hasText:n});await el('Tesi').locator('.nm').click();await el('Tesi').getByRole('button',{name:'Dividi in passi'}).click();
assert(await pg.isDisabled('#passiYes'));for(const [n,e] of [['Indice',2],['Bozza',6],['Revisione',4]]){await pg.keyboard.type(n);await pg.locator('#passiList input[type=number]').nth(['Indice','Bozza','Revisione'].indexOf(n)).fill(String(e));await pg.locator('#passiList input[type=text]').last().focus();}
assert.match(await pg.textContent('#passiSay'),/3 passi, 12 pomodori/);await pg.click('#passiYes');
let P=await S(pg,()=>S.progetti[0]);assert.deepEqual(P.passi.map(x=>x.name),['Indice','Bozza','Revisione']);assert.equal(P.passi[0].dal,K(0));assert.equal(P.passi[2].al,K(9));
assert.deepEqual(await S(pg,()=>S.tasks.map(intero)),['Palestra','Tesi di master · Indice']);assert.match(await li(pg,'Tesi').innerText(),/Tesi di master\s+Passo 1 di 3: Indice/);assert.equal(await pg.locator('#tasks .gantt:visible').count(),0);await li(pg,'Tesi').locator('.nm').click();assert.equal(await pg.locator('#tasks .gantt:visible').count(),1);
// somma dei giorni = pomodori previsti
assert.equal(await S(pg,()=>{const p=S.progetti[0];return S.tasks.find(t=>t.prog).est+p.passi.reduce((a,x)=>a+Array.from({length:15},(_,i)=>quotaIl(x,i+1)).reduce((c,d)=>c+d,0),0)}),12);
// il promemoria non torna tra le proposte
await sync(pg,{later:[R('g',10,'Tesi di master')]});assert.equal(await S(pg,()=>S.props.length+remAvanti().length),0);
// completo il primo: il secondo aspetta il suo giorno, e nessun promemoria si completa
await li(pg,'Tesi').locator('.chk').click();const nx=(await S(pg,()=>S.progetti[0])).passi[1].dal;assert.equal(await S(pg,()=>S.tasks.some(t=>passoDi(t)?.name==='Bozza')),nx===K(0));assert(!await S(pg,()=>sent.some(m=>m.type==='reminder')));
// giorno dopo giorno, senza fare niente: si ridistribuisce e poi avvisa
await day(pg,3);await sync(pg,{later:[R('g',10,'Tesi di master')]},3);assert(await S(pg,()=>S.tasks.some(t=>passoDi(t)?.name==='Bozza')));await day(pg,7);assert.match(await S(pg,()=>avviso(S.progetti[0])),/servono 4 pomodori al giorno/);assert.equal(await S(pg,()=>S.progetti[0].passi.at(-1).al),K(9));
// un pomodoro fatto conta anche domani
await S(pg,()=>{const t=S.tasks.find(t=>passoDi(t)?.name==='Bozza');scegli(t);T.mode='focus';finish(true);setMode('focus')});await day(pg,8);assert.deepEqual(await S(pg,()=>[S.progetti[0].passi[1].fatti,S.tasks.filter(t=>passoDi(t)?.name==='Bozza').length]),[1,1]);
// sposto il passo: quelli dopo lo seguono, si annulla; un passo non scavalca quello prima
await S(pg,k=>portaA(S.tasks.find(t=>passoDi(t)?.name==='Bozza'),k),K(9));P=await S(pg,()=>S.progetti[0]);assert.equal(P.passi[1].dal,K(9));assert.equal(await S(pg,()=>S.tasks.some(t=>t.prog)),false);await pg.click('#banner button');assert.equal(await S(pg,()=>S.tasks.filter(t=>passoDi(t)?.name==='Bozza').length),1);
await S(pg,k=>portaPasso(S.progetti[0],S.progetti[0].passi[2].id,k),K(8));
// tutti finiti: si completa il promemoria; tolgo la spunta e si riapre
for(let i=0;i<3;i++)await S(pg,()=>{passiOggi();const x=S.progetti[0].passi.find(x=>!x.ok);if(!x)return;x.dal=S.day;passiOggi();setCompleted(S.tasks.find(t=>t.id===x.id),true)});
assert.deepEqual(await S(pg,()=>sent.filter(m=>m.type==='reminder').at(-1)),{type:'reminder',key:`rem:g@${K(10)}`,done:true});await S(pg,()=>setCompleted(S.tasks.find(t=>passoDi(t)?.name==='Revisione'),false));assert.equal(await S(pg,()=>sent.filter(m=>m.type==='reminder').at(-1).done),false);assert.equal(await S(pg,()=>S.progetti[0].fine),false);
// completato in Promemoria: i passi rimasti escono
await sync(pg,{later:[],done:[{key:`rem:g@${K(10)}`,title:'Tesi di master',at:at(8,'09:00')}]},8);assert.equal(await S(pg,()=>S.tasks.some(t=>passoDi(t)?.name==='Revisione')),false);await day(pg,9);assert.equal(await S(pg,()=>S.progetti.length),0);
// --- passi di un'attività scritta a mano: scadenza facoltativa, niente Promemoria, non riparte ogni giorno
pg=await open({tasks:[T('a','Sito nuovo',3,{f:'p'}),T('b','Palestra',1,{f:'m'})],rotta:[{id:'r1',name:'Sito nuovo'}]});await sync(pg,{events:[E('z','Riunione',0,'18:00','18:30')]});
const dividi=async(n,due)=>{await li(pg,n).locator('.nm').click();await li(pg,n).getByRole('button',{name:'Dividi in passi'}).click();assert(await pg.isVisible('#passiDue'));if(due)await pg.fill('#passiDue',due);await pg.locator('#passiList input[type=text]').last().fill('Testi');await pg.locator('#passiList input[type=text]').last().fill('Foto');};
await dividi('Sito nuovo',D(-1));await pg.click('#passiYes');assert.match(await pg.textContent('#passiSay'),/da oggi in poi/);await pg.fill('#passiDue',D(8));await pg.click('#passiYes');
P=await S(pg,()=>S.progetti[0]);assert.deepEqual([P.key,P.passi[0].dal,P.passi.length,new Date(P.due).toISOString().slice(0,10)],[null,K(0),2,D(8)]);assert.deepEqual(await S(pg,()=>S.tasks.map(intero)),['Sito nuovo · Testi','Palestra']);assert.equal(await S(pg,()=>goalOf(S.tasks[0])),'r1');
// la sincronizzazione non la tocca, e il giorno dopo non torna intera
await sync(pg,{});await day(pg,1);await sync(pg,{},1);assert.deepEqual(await S(pg,()=>[S.progetti.length,S.tasks.map(intero)]),[1,['Sito nuovo · Testi','Palestra']]);
// la scadenza si toglie e si cambia da «Modifica i passi»
await li(pg,'Sito nuovo').locator('.nm').click();await li(pg,'Sito nuovo').getByRole('button',{name:'Modifica i passi'}).click();assert.equal(await pg.inputValue('#passiDue'),D(8));await pg.fill('#passiDue','');await pg.click('#passiYes');assert.equal(await S(pg,()=>S.progetti[0].due),null);
// tolti i passi torna com'era; si annulla
await S(pg,()=>togliPassi(S.progetti[0]));assert.deepEqual(await S(pg,()=>S.tasks.map(t=>[t.id,t.name,t.est,!!t.once])),[['a','Sito nuovo',3,false],['b','Palestra',1,false]]);await pg.click('#banner button');assert.deepEqual(await S(pg,()=>[S.progetti.length,S.tasks.map(intero)]),[1,['Sito nuovo · Testi','Palestra']]);
// finita: nessun messaggio a Promemoria, domani non c'è più
for(const n of ['Testi','Foto'])await S(pg,n=>{const x=S.progetti[0].passi.find(x=>x.name===n);x.dal=S.day;passiOggi();setCompleted(S.tasks.find(t=>t.id===x.id),true)},n);assert.equal(await S(pg,()=>sent.filter(m=>m.type==='reminder').length),0);await day(pg,2);assert.deepEqual(await S(pg,()=>[S.progetti.length,S.tasks.map(t=>t.name)]),[0,['Palestra']]);
// --- 5.1.1: dividendo, l'attività tiene titolo, posto, ora e minuti; anche al passo dopo e il giorno dopo
const tre=x=>[T('a','Prima',1,{f:'p'}),T('b','Sito',2,{f:'p',...x}),T('c','Ultima',1,{f:'p'})],elenco=()=>S(pg,()=>inFascia('p').filter(t=>!t.completed).map(intero));
const passi2=async()=>{await li(pg,'Sito').locator('.nm').click();await li(pg,'Sito').getByRole('button',{name:'Dividi in passi'}).click();await pg.locator('#passiList input[type=text]').last().fill('Testi');await pg.locator('#passiList input[type=text]').last().fill('Foto');await pg.click('#passiYes')};
pg=await open({ordered:true,tasks:tre({focus:50,prio:3}),currentTask:'b'});await sync(pg,{});await passi2();
assert.deepEqual(await elenco(),['Prima','Sito · Testi','Ultima']);assert.deepEqual(await S(pg,()=>{const t=S.tasks.find(t=>t.prog);return [t.focus,t.prio,S.currentTask===t.id]}),[50,3,true]);
await S(pg,()=>{scegli(S.tasks.find(t=>t.prog),true);save();vai('oggi')});assert.equal(await pg.textContent('#nNow'),'Sito');assert.equal(await pg.textContent('#nPasso'),'Passo 1 di 2: Testi');assert.match(await pg.locator('#tasks .att',{hasText:'Sito'}).innerText(),/Sito\s+Passo 1 di 2: Testi/);
assert.deepEqual(await S(pg,()=>{const m=sent.filter(m=>m.type==='menu').at(-1);return [m.current,m.tasks.find(t=>t.on).name,m.tasks.find(t=>t.on).count]}),['Sito','Sito','Testi, 0 di 2']);assert(await S(pg,()=>calEntries(S.day,true).some(e=>e.title==='Sito · Testi')));
await S(pg,()=>{T.mode='focus';finish(true);setMode('focus')});assert.equal(await S(pg,()=>S.log.at(-1).name),'Sito');
await S(pg,()=>{S.progetti[0].passi[1].dal=S.day;setCompleted(S.tasks.find(t=>t.prog),true)});assert.deepEqual(await elenco(),['Prima','Sito · Foto','Ultima']);assert(await S(pg,()=>calEntries(S.day,true).some(e=>e.title==='✓ Sito · Testi')));
await day(pg,1);assert.deepEqual(await elenco(),['Prima','Sito · Foto','Ultima']);await S(pg,()=>moveTo(S.tasks.find(t=>t.prog),'p',S.tasks.find(t=>t.id==='a')));await day(pg,2);assert.deepEqual(await elenco(),['Sito · Foto','Prima','Ultima']);
await S(pg,()=>togliPassi(S.progetti[0]));assert.deepEqual(await elenco(),['Sito','Prima','Ultima']);
// con un'ora fissa
pg=await open({tasks:tre({at:16*60})});await sync(pg,{});await passi2();assert.equal(await S(pg,()=>S.tasks.find(t=>t.prog).at),960);assert.equal(await S(pg,()=>giornoN(1).righe.find(q=>q.tipo==='passo')?.at),960);await day(pg,1);assert.equal(await S(pg,()=>S.tasks.find(t=>t.prog).at),960);
// già divisa con la 5.1.0: titolo e posto si sistemano da soli
pg=await open({day:K(0),tasks:[T('a','Prima',1,{f:'p'}),T('c','Ultima',1,{f:'p'}),T('x','Testi',2,{f:'p',prog:'p',once:true})],order:['a','b','c','x'],posto:{a:'p',b:'p',c:'p',x:'p'},log:[{t:at(0,'09:00'),min:25,task:'x',name:'Testi'}],
  progetti:[{id:'p',key:null,orig:'Sito',name:'Sito',due:null,nato:K(0),sua:T('b','Sito',2,{f:'p'}),passi:[{id:'x',name:'Testi',est:2,fatti:0,ok:false,dal:K(0),al:K(0)},{id:'y',name:'Foto',est:2,fatti:0,ok:false,dal:K(1),al:K(1)}]}]});
await sync(pg,{});assert.deepEqual(await elenco(),['Prima','Sito · Testi','Ultima']);assert.equal(await S(pg,()=>S.log[0].name),'Sito');
assert.deepEqual(errs,[]);console.log('giorni ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
