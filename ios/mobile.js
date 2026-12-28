// Adatta la pagina di Kairos a iPhone e iPad. Si carica dopo Kairos.html e usa le sue funzioni.
(() => {
  document.head.append(Object.assign(document.createElement('style'), {textContent: window.KairosCSS || ''}));
  document.querySelector('meta[name=viewport]').content = 'width=device-width, initial-scale=1, viewport-fit=cover';
  const card = id => $(id).closest('.card');

  // ----- schede in basso (solo iPhone: su iPad c'è posto per tutto) -----
  const TABS = [
    ['oggi', 'Oggi', '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', [document.querySelector('.hero'), card('startBtn')]],
    ['attivita', 'Attività', '<path d="M4 6.5l1.5 1.5L8 5M4 13l1.5 1.5L8 11.5M4 19.5l1.5 1.5L8 18M12 7h8M12 13h8M12 19.5h8"/>', [$('taskCard'), $('planCard')]],
    ['riepilogo', 'Riepilogo', '<path d="M5 20v-7M12 20V5M19 20v-10"/>', [$('weekCard'), card('bars')]],
    ['altro', 'Altro', '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>', [$('lifeCard'), card('dFocus')]]
  ];
  const bar = document.createElement('nav'); bar.className = 'tabbar';
  function show(tab){
    document.body.dataset.tab = tab;
    TABS.forEach(([id,,,parts], i) => {
      parts.forEach(p => p.classList.toggle('tab-on', id === tab));
      if(id === tab) bar.children[i].setAttribute('aria-current', 'page'); else bar.children[i].removeAttribute('aria-current');
    });
    scrollTo(0, 0);
  }
  TABS.forEach(([id, name, icon, parts]) => {
    parts.forEach(p => p.classList.add('tab-' + id));
    const b = document.createElement('button');
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span>${name}</span><i></i>`;
    b.onclick = () => show(id); bar.append(b);
  });
  document.body.append(bar);
  if(innerWidth <= 760) card('dFocus').open = true;
  const goProps = $('goProps').onclick;
  $('goProps').onclick = () => { show('attivita'); goProps(); };

  // ----- parole e comandi che valgono solo sul Mac -----
  $('login').closest('.set').classList.add('tab-none');
  $('pWrite').closest('.set').classList.add('tab-none'); // nel calendario «Kairos» scrive solo il Mac, altrimenti i due si cancellano le voci
  $('sortWrap').firstChild.data = 'Usa le frecce per cambiare l’ordine: gli orari si adattano. ';
  const here = [...document.querySelectorAll('.note')].find(n => n.textContent === 'I dati restano solo su questo Mac.');
  if(here) here.textContent = 'I dati restano solo su questo dispositivo.';
  const draw = window.render;
  window.render = () => {
    draw();
    bar.children[1].querySelector('i').textContent = S.props.length || '';
    document.querySelectorAll('#syncWarn button').forEach(b => { b.textContent = 'Apri le impostazioni'; });
  };

  // ----- fine del pomodoro -----
  // L'avviso è prenotato in iOS, che lo mostra anche a Kairos chiusa: la pagina non deve ripeterlo.
  let ending = null, last;
  const end = window.finish, say = window.notify, ring = window.playSound;
  window.finish = natural => {
    ending = natural ? {late: Date.now() - T.endAt > 3000} : null;
    try { end(natural); } finally { ending = null; }
  };
  window.notify = (title, body) => { if(!ending) say(title, body); };
  window.playSound = kind => { if(!ending?.late) ring(kind); }; // riaprendo Kairos molto dopo, il suono non serve più
  const post = HOST.post;
  HOST.post = m => {
    if(['menu', 'status', 'calendar', 'checkUpdate', 'installUpdate', 'login', 'loginState', 'loginSettings'].includes(m.type)) return;
    post(m);
    if(m.type === 'save') alarm();
  };
  function alarm(){
    const sig = T.endAt + T.mode; if(sig === last) return; last = sig;
    const focus = T.mode === 'focus', long = (T.count + 1) % S.settings.every === 0;
    post({type:'alarm', at:T.endAt, keep:!!ending, title:focus ? 'Pomodoro completato 🍅' : 'Pausa finita',
      body:focus ? `Ora una pausa di ${long ? S.settings.long : S.settings.short} minuti.` : 'Pronto per il prossimo pomodoro?'});
  }

  show(window.KairosTab || 'oggi'); alarm(); window.render();
})();
