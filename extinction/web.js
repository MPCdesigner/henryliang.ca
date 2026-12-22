// Web app only, loaded after app.js: the sideways notice, the install hint, and the offline copy with updates.
(() => {
  'use strict';
  const {icon,mark}=Art;
  const standalone=navigator.standalone===true || matchMedia('(display-mode: standalone)').matches;
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
  const busy=()=>typeof window.appBusy==='function' && window.appBusy();
  const share='<svg aria-hidden="true" class="share" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '+
    'stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4M8 10H6v11h12V10h-2"/></svg>';

  // An iPhone cannot lock a web app upright, so cover the board while the phone is sideways.
  const rotate=document.createElement('div');
  rotate.id='rotate';
  rotate.innerHTML=mark+'<h2>Turn your phone upright</h2><p>Extinction Chess plays in portrait.</p>';
  document.body.append(rotate);

  // No pinch zoom, as in the Android app.
  document.addEventListener('gesturestart',event=>event.preventDefault());

  // Install hint. iPhones install from the Share menu; Chrome on Android has its own prompt.
  const HINT='ec1.installHint';
  let banner=null, prompt=null;
  const dismissed=()=>{ try { return localStorage.getItem(HINT)==='dismissed'; } catch (_) { return false; } };
  function closeHint(remember) {
    banner?.remove(); banner=null;
    if(remember) try { localStorage.setItem(HINT,'dismissed'); } catch (_) { /* Storage is off. Show it again next time. */ }
  }
  function showHint(text,install=false) {
    if(standalone || banner || dismissed()) return;
    banner=document.createElement('div');
    banner.id='install';
    banner.setAttribute('role','region');
    banner.setAttribute('aria-label','Install the game');
    banner.innerHTML=mark+'<p><b>Install the game</b>'+text+'</p>'+
      (install?'<button type="button" class="primary" data-install="yes">Install</button>':'')+
      '<button type="button" class="plain" data-install="no" aria-label="Close">'+icon('close')+'</button>';
    banner.addEventListener('click',event=>{
      const choice=event.target.closest('[data-install]')?.dataset.install;
      if(choice==='no') closeHint(true);
      if(choice==='yes' && prompt) { prompt.prompt(); prompt=null; closeHint(false); }
    });
    document.body.append(banner);
  }
  if(ios) setTimeout(()=>showHint('Tap Share '+share+' (under \u22ef on newer iPhones), then Add to Home Screen.'),1200);
  addEventListener('beforeinstallprompt',event=>{
    if(ios || !matchMedia('(pointer:coarse)').matches) return;
    event.preventDefault();
    prompt=event;
    showHint('Add it to your home screen to play offline.',true);
  });
  addEventListener('appinstalled',()=>closeHint(true));

  // Offline copy. A new version reloads the page just after the app opens, and never during an online game.
  if(!('serviceWorker' in navigator) || !window.isSecureContext) return;
  const sw=navigator.serviceWorker;
  let controlled=!!sw.controller, waiting=false, shownAt=performance.now();
  const apply=()=>{ if(waiting && !busy()) { waiting=false; location.reload(); } };
  sw.addEventListener('controllerchange',()=>{
    // The first install takes over this page without changing it. Any later takeover is a new version.
    if(!controlled) { controlled=true; return; }
    waiting=true;
    if(performance.now()-shownAt<15000) apply();
  });
  addEventListener('load',()=>{
    sw.register('sw.js').then(registration=>{
      document.addEventListener('visibilitychange',()=>{
        if(!document.hidden) { shownAt=performance.now(); registration.update().catch(()=>{}); }
        apply();
      });
    }).catch(()=>{ /* The game still works online without the offline copy. */ });
  });
})();
