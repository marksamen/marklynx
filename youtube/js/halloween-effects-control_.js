/* Public read-only Halloween effect settings. No changes to theme, music or celebration mode. */
(function(){
 'use strict';
 const root=document.documentElement, keys=["webs","spiders","pumpkins","fog","bats","ghosts","eyes","ribbons","sounds","creature_sounds","bat_sound","ui_chimes"], pollMs=15000;
 const url="https://aikifibkcjibubqegvmb.supabase.co/rest/v1/halloween_effect_settings?id=eq.primary&select=id,webs,spiders,pumpkins,fog,bats,ghosts,eyes,ribbons,sounds,creature_sounds,bat_sound,ui_chimes";
 const headers={apikey:"sb_publishable_AMeGQySg9vDaKqkZRz_7HQ_yveiHHV_"};
 let settings=null, status='idle', lastRead=null, lastError=null, timer=null, controller=null, stopped=false, initialSettled=false;
 const active=()=>!stopped&&root.getAttribute('data-seasonal-theme')==='halloween';
 function enabled(k){return initialSettled?!(settings&&settings[k]===false):!keys.includes(k);}
 function publish(){const off=keys.filter(k=>!enabled(k)).join(' ');if(root.getAttribute('data-ml-halloween-off')!==off)root.setAttribute('data-ml-halloween-off',off);}
 function valid(rows){return Array.isArray(rows)&&rows.length===1&&rows[0]?.id==='primary'&&keys.every(k=>typeof rows[0][k]==='boolean');}
 async function refresh(){
  if(!active()||document.hidden||controller)return;
  const current=new AbortController();controller=current;status='loading';const timeout=setTimeout(()=>current.abort(),8000);
  try{const r=await fetch(url,{headers,cache:'no-store',signal:current.signal});if(!r.ok)throw new Error('HTTP '+r.status);const rows=await r.json();if(controller!==current||!active())return;if(!valid(rows))throw new Error('Invalid Halloween effects settings');settings=Object.fromEntries(keys.map(k=>[k,rows[0][k]]));lastRead=new Date().toISOString();lastError=null;status='ready';initialSettled=true;publish();}
  catch(e){if(controller===current&&active()){status='error';lastError=e.name==='AbortError'?'Settings request timed out':String(e.message||e);initialSettled=true;publish();}}
  finally{clearTimeout(timeout);if(controller===current)controller=null;}
 }
 function stop(){if(timer!==null)clearInterval(timer);timer=null;if(controller){controller.abort();controller=null;}status='idle';}
 function reconcile(){if(!active()){stop();return;}if(timer===null){timer=setInterval(refresh,pollMs);refresh();}}
 function resume(){if(active()&&!document.hidden)refresh();}
 window.mlHalloweenEffectEnabled=enabled;
 window.mlHalloweenEffectsDiagnostics=()=>({status,lastRead,lastError,pollMs,source:settings?'saved settings':initialSettled?'default ON':'awaiting initial settings',disabled:keys.filter(k=>!enabled(k))});
 publish();new MutationObserver(reconcile).observe(root,{attributes:true,attributeFilter:['data-seasonal-theme']});document.addEventListener('visibilitychange',resume);window.addEventListener('pageshow',()=>{stopped=false;reconcile();resume();});window.addEventListener('pagehide',()=>{stopped=true;stop();});reconcile();
})();
