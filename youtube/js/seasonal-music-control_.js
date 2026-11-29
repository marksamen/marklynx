/* SEASONAL-MUSIC-PLAYER TEST REV08 — fail-closed master control and approximate usage. */
(function(){
 'use strict';
 var db='https://aikifibkcjibubqegvmb.supabase.co/rest/v1/',key='sb_publishable_AMeGQySg9vDaKqkZRz_7HQ_yveiHHV_';
 var root=document.documentElement, listeners=[],allowed=false,active=false,season=false,poll=0,gen=0,loads=0,bytes=0,reportTimer=0,controller=null;
 function publish(value){if(allowed===value)return;allowed=value;listeners.forEach(function(fn){try{fn();}catch(e){console.error('Music control listener failed',e);}});}
 function schedule(){clearTimeout(poll);if(season&&(!document.hidden||active))poll=setTimeout(refresh,active?60000:300000);}
 async function refresh(){
  clearTimeout(poll);if(!season||(document.hidden&&!active))return;
  var id=++gen;if(controller)controller.abort();var c=new AbortController();controller=c;var timeout=setTimeout(function(){c.abort();},8000);
  try{var r=await fetch(db+'ml_music_control_test?id=eq.1&select=enabled',{headers:{apikey:key},cache:'no-store',signal:c.signal});if(!r.ok)throw Error('Control unavailable');var data=await r.json();if(!Array.isArray(data)||data.length!==1||typeof data[0].enabled!=='boolean')throw Error('Invalid setting');if(id===gen&&season)publish(data[0].enabled);}
  catch(e){if(id===gen&&season)publish(false);}
  finally{clearTimeout(timeout);if(id===gen){controller=null;schedule();}}
 }
 function updateSeason(){var now=root.getAttribute('data-seasonal-theme')==='christmas';if(now===season)return;season=now;if(!season){gen++;if(controller)controller.abort();controller=null;clearTimeout(poll);publish(false);flush();}else refresh();}
 function flush(){clearTimeout(reportTimer);reportTimer=0;if(!loads)return;var payload={p_loads:loads,p_bytes:bytes};loads=0;bytes=0;
  // Never retry uncertain delivery: duplicate accounting is worse than a lost estimate.
  try{fetch(db+'rpc/ml_music_report_test',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(payload),keepalive:true}).catch(function(){});}catch(e){}
 }
 function record(size){if(!season||!allowed||!Number.isSafeInteger(size)||size<197023||size>4696658)return;loads++;bytes+=size;if(loads>=64)flush();else if(!reportTimer)reportTimer=setTimeout(flush,60000);}
 function setActive(value){if(active===!!value)return;active=!!value;schedule();if(!active)flush();}
 new MutationObserver(updateSeason).observe(root,{attributes:true,attributeFilter:['data-seasonal-theme']});
 document.addEventListener('visibilitychange',function(){if(document.hidden){flush();schedule();}else if(season)refresh();});
 window.addEventListener('pagehide',function(){gen++;if(controller)controller.abort();controller=null;clearTimeout(poll);flush();});
 window.addEventListener('pageshow',function(e){if(e.persisted&&season){publish(false);refresh();}});
 window.mlMusicControlTest=Object.freeze({enabled:function(){return allowed;},subscribe:function(fn){listeners.push(fn);},record:record,setActive:setActive});updateSeason();
})();
