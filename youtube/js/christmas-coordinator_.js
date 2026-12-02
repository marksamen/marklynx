/* single foreground event scheduler. */
(function(){
 'use strict';
 var root=document.documentElement,motion=matchMedia('(prefers-reduced-motion: reduce)'),mount=document.getElementById('mainModuleMount');
 var waiting=new Map(),served=new Set(),active=null,launching=false,last=null,timer=null,due=null,printing=false,hiddenPage=false,modal=null;
 var counts={attempts:0,launches:0,ended:0,skips:0,errors:0},lastError=null;
  function trace(kind,detail){try{if(window.mlChristmasScrollTrace)window.mlChristmasScrollTrace.record(kind,detail);}catch(_){}}

 function blocked(){
  var v=document.getElementById('videoModalOverlay');
  return root.getAttribute('data-seasonal-theme')!=='christmas'||motion.matches||document.hidden||printing||hiddenPage||!document.body||!!(v&&v.classList.contains('open'));
 }
 function enabled(key){var f=window.mlChristmasEffectEnabled;return !f||(key==='santa'?(f('santa')||f('delivery')):f(key));}
 function stopTimer(){if(timer!==null)clearTimeout(timer);timer=null;due=null;}
 function arm(){
  if(blocked()||!waiting.size){stopTimer();return;}
  if(active||launching||timer!==null)return;
  var delay=Math.round(3000+Math.random()*5000);
  due=Date.now()+delay;timer=setTimeout(function(){timer=null;due=null;pick();},delay);
 }
 function pick(){
  if(blocked()||active||launching||!waiting.size){arm();return;}
  var candidates=Array.from(waiting.keys()).filter(function(k){return !served.has(k);});
  if(!candidates.length){served.clear();candidates=Array.from(waiting.keys());}
  if(candidates.length>1)candidates=candidates.filter(function(k){return k!==last;});
  // At the boundary of a round, avoid repeating the previous event even if a
  // newly available candidate is the only unserved one.
  if(candidates.length===1&&candidates[0]===last&&waiting.size>1){
   served.clear();candidates=Array.from(waiting.keys()).filter(function(k){return k!==last;});
  }
  var key=candidates[Math.floor(Math.random()*candidates.length)];
  launchEntry(key);
 }
 function launchEntry(key,variant){
  var entry=waiting.get(key);
  waiting.delete(key);served.add(key);last=key;active=entry;launching=true;counts.attempts++;
  trace('launch-start',{key:key,id:entry.id,variant:variant||null});
  try{entry.launch(variant);}catch(e){counts.errors++;lastError=String(e&&e.message||e);}
  launching=false;
  // Launches are synchronous. A geometry skip must not reserve the screen.
  // An existing node retains the lock even if its launch threw an exception.
  if(document.getElementById(entry.id)){counts.launches++;}
  else{active=null;counts.skips++;}
  var launched=!!document.getElementById(entry.id);
  trace('launch-result',{key:key,id:entry.id,launched:launched,variant:variant||null});
  arm();return launched;
 }
 function request(key,id,launch,recover){
  if(blocked()||!enabled(key)||typeof launch!=='function')return;
  if(!waiting.has(key))waiting.set(key,{key:key,id:id,launch:launch,recover:recover});
  arm();
 }
 function cancel(key){waiting.delete(key);arm();}
 function done(key){
  if(!active||active.key!==key||document.getElementById(active.id)||launching)return;
  trace('ended',{key:key,id:active.id});
  active=null;counts.ended++;arm();
 }
 // Recover from unexpected removal (e.g. an application DOM rebuild). Normal
 // completion calls done() synchronously after cancelling sound and removing DOM.
 if(document.body)new MutationObserver(function(){
  if(active&&!launching&&!document.getElementById(active.id)){
   var old=active;trace('unexpected-removal',{key:old.key,id:old.id});done(old.key);if(typeof old.recover==='function')old.recover();
  }
 }).observe(document.body,{childList:true});
 function reconcile(){waiting.forEach(function(entry,key){if(!enabled(key))waiting.delete(key);});if(blocked())stopTimer();else arm();}
 var modalObserver=new MutationObserver(reconcile);
 function bindModal(){var n=document.getElementById('videoModalOverlay');if(n!==modal){modalObserver.disconnect();modal=n;if(n)modalObserver.observe(n,{attributes:true,attributeFilter:['class']});}reconcile();}
 if(mount)new MutationObserver(bindModal).observe(mount,{childList:true,subtree:true});
 new MutationObserver(reconcile).observe(root,{attributes:true,attributeFilter:['data-ml-effects-off','data-seasonal-theme']});
 if(motion.addEventListener)motion.addEventListener('change',reconcile);else if(motion.addListener)motion.addListener(reconcile);
 document.addEventListener('visibilitychange',reconcile);
 window.addEventListener('beforeprint',function(){printing=true;reconcile();});window.addEventListener('afterprint',function(){printing=false;reconcile();});
 window.addEventListener('pagehide',function(){hiddenPage=true;reconcile();});window.addEventListener('pageshow',function(){hiddenPage=false;reconcile();});
 // Manual requests use the same lock and launch path as scheduled events.
 var manualLast=null,manualCount=0;
 function manualStatus(effect){
  var key=effect==='delivery'?'santa':effect;
  if(!['santa','delivery','train','star','elf','footprints','gingerbread','fireworks','confetti','toast'].includes(effect))return 'Unknown effect';
  if(window.mlChristmasEffectEnabled&&!window.mlChristmasEffectEnabled(effect))return 'Disabled / settings pending';
  if(blocked())return 'Blocked by page state';
  var mode=root.getAttribute('data-ml-celebration-mode'),ny=['fireworks','confetti','toast'].includes(effect);
  if(ny&&mode!=='new_year')return 'Requires New Year mode';
  if(!ny&&['santa','delivery','train','footprints'].includes(effect)&&['new_year','pending'].includes(mode))return 'Blocked by celebration mode';
  if(active||launching){var node=active&&document.getElementById(active.id);return active&&active.key===key&&(key!=='santa'||node&&node.dataset.santaMode===(effect==='delivery'?'delivery':'flyby'))?'Running':'Another effect running';}
  if(key==='santa'&&typeof window.mlChristmasSantaDiagnostics==='function'){
   var d=window.mlChristmasSantaDiagnostics();if(effect==='delivery'&&d.deliveryAsset!=='ready'||effect==='santa'&&d.asset!=='ready')return 'Artwork not ready';
  }
  return waiting.has(key)?'Ready':'Not queued / actor blocked';
 }
 function trigger(effect){
  var state=manualStatus(effect),key=effect==='delivery'?'santa':effect;
  if(state==='Ready'){stopTimer();state=launchEntry(key,key==='santa'?(effect==='delivery'?'delivery':'flyby'):undefined)?'Started':'Launch skipped (check geometry / actor diagnostics)';}
  manualCount++;manualLast={effect:effect,result:state,at:new Date().toISOString()};return state;
 }
 window.mlChristmasTestTriggers=Object.freeze({status:manualStatus,trigger:trigger,diagnostics:function(){return {count:manualCount,last:manualLast};}});
 window.mlChristmasCoordinator=Object.freeze({request:request,cancel:cancel,done:done});
 window.mlChristmasCoordinatorDiagnostics=function(){return {revision:'03bd93c9',blocked:blocked(),active:active?active.key:null,waiting:Array.from(waiting.keys()),last:last,nextInMs:due===null?null:Math.max(0,due-Date.now()),counts:Object.assign({},counts),lastError:lastError};};
 bindModal();
})();
