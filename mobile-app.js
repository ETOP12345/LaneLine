(function(){
  'use strict';
  const media=matchMedia('(max-width:760px)');
  const systemAppearance=matchMedia('(prefers-color-scheme:dark)');
  let appearance='system';
  try{appearance=localStorage.getItem('laneline-appearance')||'system';}catch{}
  if(!['system','light','dark'].includes(appearance))appearance='system';
  let preference='auto',installPrompt;
  try{preference=localStorage.getItem('laneline-layout')||'auto';}catch{}
  if(!['auto','phone','desktop'].includes(preference))preference='auto';
  const footer=document.createElement('footer');footer.className='app-layout-footer';
  footer.innerHTML='<div role="group" aria-label="Page layout"><button data-layout="auto">Auto</button><button data-layout="phone">Phone</button><button data-layout="desktop">Desktop</button></div><button id="install-laneline" type="button">Install app</button><p id="app-install-status" role="status"></p>';
  document.body.append(footer);
  const nav=document.createElement('nav');nav.className='phone-nav';nav.setAttribute('aria-label','Phone navigation');
  const sheet=document.createElement('dialog');sheet.className='phone-more';sheet.setAttribute('aria-label','More pages');
  sheet.innerHTML='<header><h2>More</h2><button type="button" aria-label="Close more pages">&times;</button></header><div class="phone-more-pages"></div>';
  document.body.append(sheet,nav);
  const appearanceMarkup='<div class="appearance-controls" role="group" aria-label="Appearance"><button type="button" data-appearance="system">System</button><button type="button" data-appearance="light">Light</button><button type="button" data-appearance="dark">Dark</button></div>';
  footer.insertAdjacentHTML('beforeend',appearanceMarkup);
  sheet.insertAdjacentHTML('beforeend','<h3 class="phone-appearance-label">Appearance</h3>'+appearanceMarkup);
  function applyAppearance(){
    const dark=appearance==='dark'||appearance==='system'&&systemAppearance.matches;
    document.documentElement.dataset.theme=dark?'dark':'light';
    document.documentElement.style.colorScheme=dark?'dark':'light';
    document.querySelector('meta[name="theme-color"]').content=dark?'#101e2b':'#0b1f3a';
    document.querySelectorAll('[data-appearance]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.appearance===appearance)));
    publishAppearance();
  }
  function publishAppearance(){
    const theme=document.documentElement.dataset.theme;
    document.getElementById('ranking-dashboard-frame')?.contentWindow?.postMessage({type:'laneline-appearance',theme},location.origin);
    window.dispatchEvent(new CustomEvent('laneline:appearance',{detail:theme}));
  }
  window.addEventListener('message',event=>{
    const frame=document.getElementById('ranking-dashboard-frame');
    if(event.origin===location.origin&&event.source===frame?.contentWindow&&event.data?.type==='laneline-ranking-ready')publishAppearance();
  });
  document.querySelectorAll('[data-appearance]').forEach(b=>b.addEventListener('click',()=>{appearance=b.dataset.appearance;try{localStorage.setItem('laneline-appearance',appearance);}catch{}applyAppearance();}));
  systemAppearance.addEventListener('change',applyAppearance);applyAppearance();
  function pageButton(page,label){
    const original=document.getElementById('ptab-'+page),button=document.createElement('button');
    button.type='button';button.dataset.page=page;button.title=label;
    const icon=original?.querySelector('svg');if(icon)button.append(icon.cloneNode(true));
    const text=document.createElement('span');text.textContent=label;button.append(text);
    button.addEventListener('click',()=>{window.showPage(page);if(sheet.open)sheet.close();document.querySelector('.main')?.scrollIntoView({block:'start',behavior:'instant'});});return button;
  }
  for(const [page,label] of [['best','Times'],['growth','Growth'],['zone','Rankings'],['profiles','Swimmers']])nav.append(pageButton(page,label));
  const more=document.createElement('button');more.type='button';more.className='phone-more-trigger';more.innerHTML='<span aria-hidden="true" class="more-dots">&bull;&bull;&bull;</span><span>More</span>';more.setAttribute('aria-haspopup','dialog');more.setAttribute('aria-expanded','false');
  more.addEventListener('click',()=>{sheet.showModal();document.body.classList.add('phone-sheet-open');more.setAttribute('aria-expanded','true');});nav.append(more);
  for(const [page,label] of [['strengths','Strengths'],['imx','IMX / IMR'],['goals','Goals'],['training','Tests / Training'],['analysis','Video analysis'],['standards','Time standards']])sheet.querySelector('.phone-more-pages').append(pageButton(page,label));
  sheet.querySelector('header button').addEventListener('click',()=>sheet.close());
  sheet.addEventListener('click',e=>{if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close();}});
  sheet.addEventListener('close',()=>{document.body.classList.remove('phone-sheet-open');more.setAttribute('aria-expanded','false');more.focus({preventScroll:true});});
  function apply(){
    document.body.classList.toggle('phone-layout',preference==='phone'||preference==='auto'&&media.matches);
    document.body.classList.toggle('desktop-layout',preference==='desktop');
    footer.querySelectorAll('[data-layout]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layout===preference)));
    if(!document.body.classList.contains('phone-layout')&&sheet.open)sheet.close();
    const phone=document.body.classList.contains('phone-layout');
    document.querySelectorAll('.phone-fold').forEach(fold=>{if(fold.dataset.phone!==String(phone)){fold.open=!phone;fold.dataset.phone=String(phone);}});
  }
  for(const [selector,label] of [['.growth-calendar','Race calendar'],['.growth-log','Race log'],['.growth-advice','Suggestions']]){
    const section=document.querySelector(selector);if(!section)continue;
    const fold=document.createElement('details');fold.className='phone-fold';
    const summary=document.createElement('summary');summary.textContent=label;
    section.before(fold);fold.append(summary,section);
  }
  footer.querySelectorAll('[data-layout]').forEach(b=>b.addEventListener('click',()=>{preference=b.dataset.layout;try{localStorage.setItem('laneline-layout',preference);}catch{}apply();}));
  media.addEventListener('change',apply);apply();
  function sync(page){
    document.querySelectorAll('.phone-nav [data-page],.phone-more [data-page]').forEach(b=>{if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    const extra=!['best','growth','zone','profiles'].includes(page);if(extra)more.setAttribute('aria-current','page');else more.removeAttribute('aria-current');
  }
  window.addEventListener('laneline:page',e=>sync(e.detail));
  sync(document.querySelector('.page-tab.active')?.id.replace('ptab-','')||'best');
  const install=footer.querySelector('#install-laneline'),status=footer.querySelector('#app-install-status');
  function installed(){return matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;}
  install.hidden=installed();
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;install.hidden=false;});
  window.addEventListener('appinstalled',()=>{install.hidden=true;installPrompt=null;status.textContent='LaneLine installed.';});
  install.addEventListener('click',async()=>{
    if(installPrompt){const prompt=installPrompt;installPrompt=null;await prompt.prompt();const choice=await prompt.userChoice;status.textContent=choice.outcome==='accepted'?'Installing LaneLine.':'';}
    else status.textContent=/iPhone|iPad|iPod/.test(navigator.userAgent)?'In Safari, tap Share, then Add to Home Screen.':'Open your browser menu and choose Install app or Add to Home Screen.';
  });
  if('serviceWorker' in navigator&&window.isSecureContext)window.addEventListener('load',()=>navigator.serviceWorker.register('./app-sw.js',{scope:'./'}).then(registration=>{
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')registration.update().catch(()=>{});});
  }).catch(()=>{}));
})();
