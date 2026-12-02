/* TEST-only diagnostic overlay. */
(function () {
  'use strict';
  if (document.getElementById('ml-recent-diag')) return;
  var diagnosticResource=document.currentScript?document.currentScript.src:'unknown';
  var projectRevision='CHRISTMAS SCROLL CANCELLATION — REV02';
  // Bounded, local-only trace. No event handlers alter animation state.
  var scrollTrace=[],scrollSequence=0,scrollRun=null,scrollRunId=0,scrollDropped=0,scrollLast={};
  function scrollViewport(){
    var v=window.visualViewport,r=document.documentElement,m=document.getElementById('videoModalOverlay');
    return {inner:[innerWidth,innerHeight],client:[r.clientWidth,r.clientHeight],page:[window.scrollX,window.scrollY],
      visual:v?{width:v.width,height:v.height,offsetLeft:v.offsetLeft,offsetTop:v.offsetTop,pageLeft:v.pageLeft,pageTop:v.pageTop,scale:v.scale}:null,
      orientation:matchMedia('(orientation:portrait)').matches?'portrait':'landscape',hidden:document.hidden,
      theme:r.getAttribute('data-seasonal-theme'),celebration:r.getAttribute('data-ml-celebration-mode'),effectsOff:r.getAttribute('data-ml-effects-off'),videoOpen:!!(m&&m.classList.contains('open'))};
  }
  function recordScroll(kind,detail){
    try{
      if(kind==='launch-start'){scrollRun={id:++scrollRunId,key:detail.key,started:performance.now()};scrollLast={};}
      if(!scrollRun)return;
      var now=performance.now();
      if(kind==='viewport-event'&&detail.type==='scroll'&&now-(scrollLast[detail.source]??-Infinity)<100)return;
      if(kind==='viewport-event')scrollLast[detail.source]=now;
      var entry={seq:++scrollSequence,ms:Math.round(now),run:scrollRun.id,effect:scrollRun.key,elapsedMs:Math.round(now-scrollRun.started),event:kind,detail:detail,viewport:scrollViewport()};
      if(kind==='ended'||kind==='unexpected-removal')entry.stack=String(new Error().stack||'unavailable').split('\n').slice(0,12).join('\n');
      scrollTrace.push(entry);if(scrollTrace.length>160){scrollTrace.shift();scrollDropped++;}
      if(kind==='ended'||kind==='launch-result'&&!detail.launched)scrollRun=null;
    }catch(_){/* Diagnostics must not interfere with animation execution. */}
  }
  function recordViewport(source,e){
    if(source==='window'&&e.type==='scroll'&&e.target!==window&&e.target!==document&&e.target!==document.documentElement&&e.target!==document.body)return;
    recordScroll('viewport-event',{source:source,type:e.type,trusted:e.isTrusted});
  }
  ['scroll','resize','orientationchange','pagehide','pageshow'].forEach(function(type){window.addEventListener(type,function(e){recordViewport('window',e);},{capture:true,passive:true});});
  if(window.visualViewport)['scroll','resize'].forEach(function(type){window.visualViewport.addEventListener(type,function(e){recordViewport('visualViewport',e);},{capture:true,passive:true});});
  document.addEventListener('visibilitychange',function(e){recordViewport('document',e);},true);
  function scrollReport(){
    var resources=Array.from(document.querySelectorAll('script[src]')).map(function(s){return s.getAttribute('src');}).filter(function(s){return /christmas-(safe-area|coordinator|santa-flight|shooting-star|elf|train|footprints|gingerbread|fireworks|confetti|toast)_|recent-landscape-diagnostics_/.test(s);});
    return ['Development: '+projectRevision,'CHRISTMAS SCROLL TRACE — local session, '+scrollTrace.length+' records, '+scrollDropped+' dropped',
      'Resources: '+resources.join(' | '),'Current viewport: '+JSON.stringify(scrollViewport())].concat(scrollTrace.map(function(e){return JSON.stringify(e);})).join('\n');
  }
  window.mlChristmasScrollTrace=Object.freeze({record:recordScroll,report:scrollReport});

  var panel = document.createElement('div');
  panel.id = 'ml-recent-diag';
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label','YouTube TEST diagnostics');
  panel.style.cssText = 'position:fixed!important;bottom:auto!important;right:auto!important;left:8px!important;top:8px!important;z-index:2147483647!important;width:290px!important;max-width:calc(100vw - 16px)!important;max-height:65vh!important;overflow:hidden!important;padding:8px!important;background:rgba(0,0,0,.93)!important;color:#fff!important;border:2px solid #ffcc00!important;border-radius:8px!important;font:12px/1.35 monospace!important;white-space:pre-wrap!important;box-sizing:border-box!important;box-shadow:0 2px 14px #0009!important';
  var head=document.createElement('div');
  head.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:5px;min-width:0';
  var grip=document.createElement('div');
  grip.setAttribute('title','Drag to move diagnostics');
  grip.style.cssText='flex:1;min-width:0;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;font-weight:bold;padding:4px 0;color:#ffcc00;overflow-wrap:anywhere';
  var label=document.createElement('span');
  label.textContent='YouTube TEST';
  var revisionLabel=document.createElement('div');revisionLabel.textContent=projectRevision;
  revisionLabel.style.cssText='font-size:11px;line-height:1.2;color:#fff';
  grip.appendChild(label);grip.appendChild(revisionLabel);head.appendChild(grip);
  function button(text){var b=document.createElement('button');b.type='button';b.textContent=text;b.style.cssText='color:#000;background:#ffcc00;border:0;padding:5px 7px;cursor:pointer;touch-action:manipulation;font:inherit;white-space:nowrap;min-height:26px';return b;}
  var btn=button('Hide');btn.setAttribute('aria-expanded','true');head.appendChild(btn);panel.appendChild(head);
  var content=document.createElement('div');content.style.cssText='overflow:auto;overscroll-behavior:contain;margin-top:5px;min-height:0';panel.appendChild(content);
  var controls=document.createElement('div');controls.style.cssText='display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:5px';content.appendChild(controls);
  var refreshBtn=button('Inspect'),copyBtn=button('Copy'),downloadBtn=button('Save log'),resetBtn=button('Reset position');
  [refreshBtn,copyBtn,downloadBtn,resetBtn].forEach(function(b){controls.appendChild(b);});
  var copyStatus=document.createElement('span');copyStatus.setAttribute('aria-live','polite');controls.appendChild(copyStatus);
  var manual=document.createElement('textarea');manual.hidden=true;manual.readOnly=true;manual.setAttribute('aria-label','Diagnostic report for manual copy');manual.style.cssText='width:100%;height:100px;box-sizing:border-box';content.appendChild(manual);
  var triggerPanel=document.createElement('details');triggerPanel.style.cssText='margin:6px 0;border:1px solid #ffcc00;padding:5px';
  var triggerSummary=document.createElement('summary');triggerSummary.textContent='Christmas animation testing';triggerSummary.style.cursor='pointer';triggerPanel.appendChild(triggerSummary);
  var triggerFeedback=document.createElement('div');triggerFeedback.setAttribute('aria-live','polite');triggerFeedback.textContent='Requests respect settings and the normal animation lock.';triggerPanel.appendChild(triggerFeedback);
  var scrollTools=document.createElement('div');scrollTools.style.cssText='display:flex;flex-wrap:wrap;gap:4px;margin:5px 0';
  var copyScrollBtn=button('Copy scroll trace'),clearScrollBtn=button('Clear scroll trace');
  scrollTools.appendChild(copyScrollBtn);scrollTools.appendChild(clearScrollBtn);triggerPanel.appendChild(scrollTools);
  copyScrollBtn.addEventListener('click',function(){copyValue(scrollReport());});
  clearScrollBtn.addEventListener('click',function(){scrollTrace=[];scrollDropped=0;scrollLast={};if(scrollRun)recordScroll('trace-cleared',{active:true});triggerFeedback.textContent='Scroll trace cleared. Trigger an effect, scroll, then copy the trace.';});
  var triggerRows=[];
  [['santa','Santa flyby'],['delivery','Chimney delivery'],['train','Train'],['star','Shooting star'],['elf','Peeking elf'],['footprints','Footprints'],['gingerbread','Gingerbread man'],['fireworks','Fireworks'],['confetti','Confetti'],['toast','Celebration toast']].forEach(function(pair){
    var row=document.createElement('div');row.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:5px 0';
    var b=button(pair[1]+' — trigger');b.style.whiteSpace='normal';b.setAttribute('aria-label','Trigger '+pair[1]);var state=document.createElement('span');state.style.flex='1';row.appendChild(b);row.appendChild(state);triggerPanel.appendChild(row);triggerRows.push({key:pair[0],state:state});
    b.addEventListener('click',function(){var api=window.mlChristmasTestTriggers;triggerFeedback.textContent=pair[1]+': '+(api?api.trigger(pair[0]):'Coordinator not loaded');render('Manual trigger');});
  });content.appendChild(triggerPanel);
  function updateTriggerStates(){if(!triggerPanel.open)return;var api=window.mlChristmasTestTriggers;triggerRows.forEach(function(r){r.state.textContent=api?api.status(r.key):'Not loaded';});}
  triggerPanel.addEventListener('toggle',updateTriggerStates);
  var hwPanel=document.createElement('details');hwPanel.style.cssText='margin:6px 0;border:1px solid #ffcc00;padding:5px';
  var hwSummary=document.createElement('summary');hwSummary.textContent='Halloween animation testing';hwSummary.style.cursor='pointer';hwPanel.appendChild(hwSummary);
  var hwFeedback=document.createElement('div');hwFeedback.setAttribute('aria-live','polite');hwFeedback.textContent='Requests respect settings and existing animation gates.';hwPanel.appendChild(hwFeedback);
  var hwRows=[];
  [['bats','Flying bats'],['ghosts','Ghosts'],['eyes','Glowing eyes']].forEach(function(pair){
    var row=document.createElement('div');row.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:5px 0';
    var b=button(pair[1]+' — trigger');b.style.whiteSpace='normal';b.setAttribute('aria-label','Trigger '+pair[1]);var state=document.createElement('span');state.style.flex='1';row.appendChild(b);row.appendChild(state);hwPanel.appendChild(row);hwRows.push({key:pair[0],state:state});
    b.addEventListener('click',function(){var api=window.mlHalloweenTestTriggers;hwFeedback.textContent=pair[1]+': '+(api?api.trigger(pair[0]):'Halloween effects not loaded');render('Manual trigger');});
  });content.appendChild(hwPanel);
  function updateHwStates(){if(!hwPanel.open)return;var api=window.mlHalloweenTestTriggers;hwRows.forEach(function(r){r.state.textContent=api?api.status(r.key):'Not loaded';});}
  hwPanel.addEventListener('toggle',updateHwStates);
  var body=document.createElement('div');content.appendChild(body);
  var minimized=false;
  // The stored coordinates are normalized across available travel, separately for each layout.
  var storageKey='ml-test-diagnostics-position';
  var positions={};
  try{var stored=JSON.parse(localStorage.getItem(storageKey)||'{}');['desktop','portrait','landscape'].forEach(function(k){var p=stored&&stored[k];if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1)positions[k]={x:p.x,y:p.y};});}catch(e){}
  function savePositions(){try{localStorage.setItem(storageKey,JSON.stringify(positions));}catch(e){}}
  function layoutKey(){return matchMedia('(pointer:coarse), (max-width:900px), (max-height:500px)').matches?(matchMedia('(orientation:portrait)').matches?'portrait':'landscape'):'desktop';}
  function viewport(){var v=window.visualViewport;return {x:v?v.offsetLeft:0,y:v?v.offsetTop:0,w:v?v.width:innerWidth,h:v?v.height:innerHeight};}
  function musicMobile(){return document.documentElement.getAttribute('data-seasonal-theme')==='christmas'&&!matchMedia('(min-width:900px) and (min-height:501px) and (pointer:fine)').matches;}
  function clamp(n,min,max){return Math.max(min,Math.min(max,n));}
  function bounds(){var v=viewport(),r=panel.getBoundingClientRect();return {minX:v.x+8,minY:v.y+8,maxX:Math.max(v.x+8,v.x+v.w-8-r.width),maxY:Math.max(v.y+8,v.y+v.h-8-r.height)};}
  var drag=null;
  function fitPanel(){var v=viewport();var maxHeight=Math.max(44,Math.min(v.h-16,Math.round(v.h*(musicMobile()?.35:.65))));
    panel.style.setProperty('width',minimized?'194px':'290px','important');
    panel.style.setProperty('max-width',Math.max(1,v.w-16)+'px','important');
    panel.style.setProperty('max-height',maxHeight+'px','important');
    content.style.maxHeight=Math.max(0,maxHeight-head.getBoundingClientRect().height-25)+'px';
  }
  function place(x,y){var b=bounds();panel.style.setProperty('left',clamp(x,b.minX,b.maxX)+'px','important');panel.style.setProperty('top',clamp(y,b.minY,b.maxY)+'px','important');positionBackToTop();}
  function reflow(){if(!panel.isConnected)return;fitPanel();var b=bounds(),p=positions[layoutKey()];
    if(drag){var r=panel.getBoundingClientRect();place(r.left,r.top);return;}
    place(p?b.minX+p.x*(b.maxX-b.minX):b.maxX,p?b.minY+p.y*(b.maxY-b.minY):(musicMobile()?b.minY:b.maxY));
  }
  function remember(key){var b=bounds(),r=panel.getBoundingClientRect();positions[key]={x:b.maxX===b.minX?0:clamp((r.left-b.minX)/(b.maxX-b.minX),0,1),y:b.maxY===b.minY?0:clamp((r.top-b.minY)/(b.maxY-b.minY),0,1)};savePositions();}
  grip.addEventListener('pointerdown',function(e){if(drag||!e.isPrimary||e.button!==0)return;var r=panel.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top,key:layoutKey()};grip.setPointerCapture(e.pointerId);grip.style.cursor='grabbing';e.preventDefault();});
  grip.addEventListener('pointermove',function(e){if(drag&&drag.id===e.pointerId)place(e.clientX-drag.x,e.clientY-drag.y);});
  function finishDrag(e){if(!drag||drag.id!==e.pointerId)return;var key=drag.key;drag=null;grip.style.cursor='grab';if(key===layoutKey())remember(key);if(grip.hasPointerCapture(e.pointerId))grip.releasePointerCapture(e.pointerId);reflow();}
  ['pointerup','pointercancel','lostpointercapture'].forEach(function(type){grip.addEventListener(type,finishDrag);});
  btn.addEventListener('click',function(){minimized=!minimized;content.hidden=minimized;btn.textContent=minimized?'Show':'Hide';btn.setAttribute('aria-expanded',String(!minimized));reflow();});
  resetBtn.addEventListener('click',function(){delete positions[layoutKey()];savePositions();reflow();});
  // Compact, read-only mobile filter trace. Copy action is user initiated.
  var ids=['typeFilter','diffFilter','platformFilter','qualityFilter','featuresFilter','sortSelect'];
  var trace=[];var previous='';
  // TEST-only Turnstile trace: bounded, local, no tokens, form values, widget IDs or full remote URLs.
  var cfEvents=[], cfCounts=Object.create(null), cfLastState='', cfStarted=performance.now();
  var cfOwners=['developer','suggest','page'];
  var cfRegistration={developer:'not observed',suggest:'not observed'};
  var cfTypes=['api-request','api-already-ready','api-existing-script','api-load','api-error','api-timeout','render-request','render-start','render-return','verified','expired','widget-error','render-or-load-failed','render-cancelled','removed','remove-failed','widget-timeout','open','close','submit-check','submit-success','submit-failed','reset','media-suspend','media-restore','state','resource','resource-error','parent-csp','visibility'];
  function cfRecord(owner,event,detail){
    if(cfOwners.indexOf(owner)<0||cfTypes.indexOf(event)<0)return;
    var safe='';
    if(typeof detail==='boolean')safe=String(detail);
    else if(event==='widget-error'&&/^\d{1,9}$/.test(String(detail)))safe=String(detail);
    else if(owner==='page'&&typeof detail==='string')safe=detail.slice(0,450);
    if(owner!=='page'&&event==='render-return')cfRegistration[owner]=detail===true?'returned':'not returned';
    if(owner!=='page'&&event==='removed')cfRegistration[owner]='removed';
    if(owner!=='page'&&event==='remove-failed')cfRegistration[owner]='remove failed';
    if(owner!=='page'&&event==='render-or-load-failed'&&cfRegistration[owner]!=='returned')cfRegistration[owner]='failed';
    var key=owner+'/'+event;cfCounts[key]=(cfCounts[key]||0)+1;
    cfEvents.push(Math.round(performance.now()-cfStarted)+'ms '+key+(safe?' '+safe:''));
    if(cfEvents.length>80)cfEvents.shift();
  }
  window.mlTurnstileTrace=function(owner,event,detail){
    if(owner==='developer'||owner==='suggest')cfRecord(owner,event,detail);
  };
  function cfHost(url){try{return new URL(url,location.href).hostname==='challenges.cloudflare.com';}catch(_){return false;}}
  function cfState(){
    function form(prefix,overlayId,owner){
      var overlay=document.getElementById(overlayId), mount=document.getElementById(prefix+'Turnstile'), stage=document.getElementById(prefix+'FormStage'), success=document.getElementById(prefix+'SuccessPanel');
      var light=mount?mount.querySelectorAll('iframe').length:0, shadow=0, roots=0;
      function scan(node){
        if(!node)return;
        if(node.shadowRoot){roots++;shadow+=node.shadowRoot.querySelectorAll('iframe').length;scan(node.shadowRoot);}
        Array.from(node.children||[]).forEach(scan);
      }
      scan(mount);
      return (overlay?(overlay.classList.contains('open')?'open':'closed'):'missing')+' render='+cfRegistration[owner]+' lightFrames='+light+' openShadowFrames='+shadow+' openShadowRoots='+roots+' stage='+(stage?(stage.hidden?'hidden':'shown'):'missing')+' success='+(success?!success.hidden:false);
    }
    return 'api='+!!window.turnstile+' scripts='+document.querySelectorAll('script[data-marklynx-turnstile]').length+' Developer: '+form('developer','developerShowcaseOverlay','developer')+' | Suggest: '+form('suggestGame','suggestGameOverlay','suggest');
  }
  function cfSample(){var state=cfState();if(state!==cfLastState){cfLastState=state;cfRecord('page','state',state);}}
  if(typeof PerformanceObserver==='function'){
    try{new PerformanceObserver(function(list){list.getEntries().forEach(function(entry){if(cfHost(entry.name))cfRecord('page','resource','type='+entry.initiatorType+' duration='+Math.round(entry.duration)+'ms');});}).observe({type:'resource',buffered:true});}catch(_){}
  }
  window.addEventListener('error',function(e){var t=e.target;if(t&&cfHost(t.src||''))cfRecord('page','resource-error',t.tagName||'resource');},true);
  document.addEventListener('securitypolicyviolation',function(e){
    var blocked=e.blockedURI||'';
    if(cfHost(blocked)||blocked==='data'||blocked.indexOf('data:')===0)cfRecord('page','parent-csp',String(e.effectiveDirective||'unknown')+' blocked='+(cfHost(blocked)?'Cloudflare':'data:'));
  });
  document.addEventListener('visibilitychange',function(){cfRecord('page','visibility',document.visibilityState);});
  // Watch only the two widget containers and their ancestors' visibility via periodic snapshots.
  // This is read-only; no iframe contents, API hooks, retry/reset/remove, or security overrides.
  setInterval(cfSample,500);
  function turnstileReport(){
    cfSample();return 'TURNSTILE TRACE (parent page only; last 80 events)\nRender=last observed API render result, not a live widget count. Closed shadow roots and iframe internals are unobservable.\n'+cfLastState+'\nCounts: '+JSON.stringify(cfCounts)+'\n'+(cfEvents.join('\n')||'No events');
  }

  function capture(reason){
    var root=document.documentElement; label.textContent='YouTube TEST · '+(layoutKey()==='desktop'?'DESKTOP':layoutKey().toUpperCase());
    var lines=['YouTube TEST GRID OVERLAYS ('+reason+') t='+Math.round(performance.now())+'ms',
      'Development: '+projectRevision,
      'Diagnostics resource='+diagnosticResource,
      'viewport='+innerWidth+'x'+innerHeight+' '+(matchMedia('(orientation:portrait)').matches?'P':'L')+
      ' seasonal='+root.getAttribute('data-seasonal-theme')+' theme='+root.getAttribute('data-theme')];

    lines.push(turnstileReport());
    lines.push(reason==='Copy snapshot'||reason==='Save snapshot'?scrollReport():'CHRISTMAS SCROLL TRACE: '+scrollTrace.length+' records, '+scrollDropped+' dropped; latest: '+scrollTrace.slice(-4).map(function(e){return e.effect+'/'+e.event+' @'+e.ms+'ms';}).join(' | '));
    lines.push('MANUAL CHRISTMAS TRIGGERS: '+(window.mlChristmasTestTriggers?JSON.stringify(window.mlChristmasTestTriggers.diagnostics()):'not loaded'));
    lines.push('HALLOWEEN EFFECTS: '+(window.mlHalloweenEffectsDiagnostics?JSON.stringify(window.mlHalloweenEffectsDiagnostics()):'not loaded'));
    lines.push('MANUAL HALLOWEEN TRIGGERS: '+(window.mlHalloweenTestTriggers?JSON.stringify(window.mlHalloweenTestTriggers.diagnostics()):'not loaded'));
    lines.push('CHRISTMAS EFFECTS: '+(typeof window.mlChristmasEffectsDiagnostics==='function'?JSON.stringify(window.mlChristmasEffectsDiagnostics()):'not loaded'));
    lines.push('CHRISTMAS CSS fingerprint='+getComputedStyle(root).getPropertyValue('--ml-christmas-test-revision').trim());
    lines.push('SANTA: '+(typeof window.mlChristmasSantaDiagnostics==='function'?JSON.stringify(window.mlChristmasSantaDiagnostics()):'scheduler not loaded'));
    lines.push('TRAIN: '+(typeof window.mlChristmasTrainDiagnostics==='function'?JSON.stringify(window.mlChristmasTrainDiagnostics()):'not loaded'));
    lines.push('COORDINATOR: '+(typeof window.mlChristmasCoordinatorDiagnostics==='function'?JSON.stringify(window.mlChristmasCoordinatorDiagnostics()):'not loaded'));
    lines.push('FOOTPRINTS: '+(typeof window.mlChristmasFootprintsDiagnostics==='function'?JSON.stringify(window.mlChristmasFootprintsDiagnostics()):'not loaded'));
    lines.push('GINGERBREAD: '+(typeof window.mlChristmasGingerbreadDiagnostics==='function'?JSON.stringify(window.mlChristmasGingerbreadDiagnostics()):'not loaded'));
    lines.push('CELEBRATION: '+(typeof window.mlChristmasCelebrationDiagnostics==='function'?JSON.stringify(window.mlChristmasCelebrationDiagnostics()):'not loaded'));
    lines.push('FIREWORKS: '+(typeof window.mlChristmasFireworksDiagnostics==='function'?JSON.stringify(window.mlChristmasFireworksDiagnostics()):'not loaded'));
    lines.push('CONFETTI: '+(typeof window.mlChristmasConfettiDiagnostics==='function'?JSON.stringify(window.mlChristmasConfettiDiagnostics()):'not loaded'));
    lines.push('TOAST: '+(typeof window.mlChristmasToastDiagnostics==='function'?JSON.stringify(window.mlChristmasToastDiagnostics()):'not loaded'));
    lines.push('MUSIC UI: '+(typeof window.mlSeasonalMusicUIDiagnostics==='function'?JSON.stringify(window.mlSeasonalMusicUIDiagnostics()):'not loaded'));
    lines.push('CHRISTMAS AUDIO: '+(typeof window.mlChristmasSoundDiagnostics==='function'?JSON.stringify(window.mlChristmasSoundDiagnostics()):'not loaded'));
    lines.push('TP CSS fingerprint='+getComputedStyle(root).getPropertyValue('--ml-tp-test-revision').trim());
    lines.push('stylesheet='+Array.from(document.querySelectorAll('link[rel=stylesheet]')).filter(function(l){return l.href.indexOf('/styles_.css?')!==-1;}).map(function(l){return l.href+' loaded='+!!l.sheet;}).join(' '));
    ['(orientation:landscape)','(max-width:900px)','(max-height:500px)','(hover:none)','(pointer:coarse)'].forEach(function(q){lines.push(q+'='+matchMedia(q).matches);});
    function describe(el){if(!el)return 'none';var c=getComputedStyle(el),r=el.getBoundingClientRect();return el.className+' display='+c.display+' marginTop='+c.marginTop+' marginBottom='+c.marginBottom+' rowGap='+c.rowGap+' columnGap='+c.columnGap+' order='+c.order+' rect='+[r.x,r.y,r.width,r.height].map(function(n){return n.toFixed(1);}).join(',');}
    lines.push('HTML fingerprint='+((document.querySelector('meta[name="ml-test-revision"]')||{}).content||'missing')+' URL='+location.href);
    function visible(el){if(!el)return false;var c=getComputedStyle(el),r=el.getBoundingClientRect();return c.display!=='none'&&c.visibility!=='hidden'&&r.width>0&&r.height>0;}
    function preceding(el){var p=el.previousElementSibling;while(p&&!visible(p))p=p.previousElementSibling;return p;}
    function gap(a,b){return (b.getBoundingClientRect().top-a.getBoundingClientRect().bottom).toFixed(1);}
    document.querySelectorAll('#recentUploadsSection .recent-upload-card').forEach(function(card,i){
      if(!visible(card))return;
      var metric=Array.from(card.querySelectorAll('.recent-upload-meta.gs')).find(function(el){return visible(el)&&(!el.parentElement.closest('.recent-points-stack'));});
      if(!metric)return;
      var stack=metric.classList.contains('recent-points-stack'), first=stack?metric.firstElementChild:metric, last=stack?metric.lastElementChild:metric;
      var prev=preceding(metric);
      lines.push('CARD '+i+' '+(stack?'DUAL':'SINGLE')+' '+describe(card));
      lines.push('METRIC '+describe(metric));lines.push('PREV VISIBLE '+describe(prev));lines.push('FIRST '+describe(first));
      if(prev&&first){lines.push('visible sibling-to-first vertical gap='+gap(prev,first)); var badges=Array.from(prev.querySelectorAll('.text-guide-badge,.kinect-badge,.developer-provided-badge,.recent-upload-platform,.recent-upload-title,.ml-recent-episode-details')).filter(visible); badges.sort(function(a,b){return b.getBoundingClientRect().bottom-a.getBoundingClientRect().bottom;}); if(badges.length){lines.push('LAST TITLE BADGE '+describe(badges[0]));lines.push('last title badge-to-first gap='+gap(badges[0],first));}}
      if(stack&&first&&last&&first!==last)lines.push('internal vertical gap='+gap(first,last));
      Array.from(card.children).filter(visible).forEach(function(child,j){lines.push('VISIBLE CHILD '+j+' '+describe(child));});
    });
    ids.forEach(function(id){
      var select=document.getElementById(id);
      if(!select){lines.push(id+': MISSING');return;}
      var anchor=select.closest('.ml-filter-popup-anchor');
      var trigger=anchor&&anchor.querySelector('.ml-filter-popup-trigger');
      var el=trigger||select,cs=getComputedStyle(el),r=el.getBoundingClientRect();
      lines.push(id+': '+(trigger?'TRIGGER':'SELECT')+' '+(r.width&&r.height?'shown':'hidden')+
        ' bg='+cs.backgroundColor+' fg='+cs.color+' border='+cs.borderTopColor+
        ' shadow='+cs.boxShadow+' appearance='+cs.appearance+
        ' css='+JSON.stringify(el.getAttribute('style')||''));
    });
    var msg=document.getElementById('markLynxMessagePublicBtn');
    lines.push('MESSAGE FROM MARK LYNX: '+(msg?(msg.dataset.messageDiagnostic||'loading'):'not mounted'));
    return lines.join('\n');
  }
  function render(reason){
    updateTriggerStates();updateHwStates();var report=capture(reason);
    var state=report.split('\n').slice(1).join('\n');
    if(state!==previous){previous=state;trace.push(report);if(trace.length>3)trace.shift();}
    body.textContent=trace.join('\n---\n');
  }
  var copySequence=0;
  function copyValue(value){
    var sequence=++copySequence;
    manual.hidden=true;copyStatus.textContent='Copying…';
    function fallback(){
      if(sequence!==copySequence)return;
      manual.value=value;manual.hidden=false;manual.focus();manual.select();manual.setSelectionRange(0,manual.value.length);
      var ok=false;try{ok=document.execCommand('copy');}catch(e){}
      if(ok){manual.hidden=true;copyBtn.focus();copyStatus.textContent='Copied at '+Math.round(performance.now())+'ms';}
      else{copyStatus.textContent='Clipboard blocked: select and copy the text, or Save log.';}
    }
    function success(){if(sequence===copySequence)copyStatus.textContent='Copied at '+Math.round(performance.now())+'ms';}
    try{
      if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(value).then(success,fallback);}
      else fallback();
    }catch(e){fallback();}
  }
  copyBtn.addEventListener('click',function(){copyValue(capture('Copy snapshot'));});
  downloadBtn.addEventListener('click',function(){
    var value=capture('Save snapshot');
    var url=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}));
    var link=document.createElement('a');link.href=url;link.download='marklynx-test-diagnostics-'+Date.now()+'.txt';
    document.body.appendChild(link);
    try{link.click();copyStatus.textContent='Log export requested';}finally{link.remove();setTimeout(function(){URL.revokeObjectURL(url);},30000);}
  });
  refreshBtn.addEventListener('click',function(){render('Inspect');});
  // Only move Back to Top when the diagnostics actually overlap its default position.
  function positionBackToTop(){
    var control=document.getElementById('mlBackToTop');
    if(!control||!panel.isConnected)return;
    control.style.right='';control.style.bottom='';
    // A hidden button has no geometry; use its normal CSS dimensions/offsets as fallback.
    var p=panel.getBoundingClientRect(),v=viewport(),c=control.getBoundingClientRect();
    var cs=getComputedStyle(control),w=c.width||parseFloat(cs.width)||48,h=c.height||parseFloat(cs.height)||48;
    var right=parseFloat(cs.right)||16,bottom=parseFloat(cs.bottom)||16;
    var r=c.width?c:{left:innerWidth-right-w,right:innerWidth-right,top:innerHeight-bottom-h,bottom:innerHeight-bottom};
    if(p.left<r.right+8&&p.right>r.left-8&&p.top<r.bottom+8&&p.bottom>r.top-8){
      if(p.left-8-w>=v.x+8)control.style.right=Math.ceil(innerWidth-p.left+8)+'px';
      else if(p.top-8-h>=v.y+8)control.style.bottom=Math.ceil(innerHeight-p.top+8)+'px';
      else if(p.bottom+8+h<=v.y+v.h-8)control.style.bottom=Math.floor(innerHeight-p.bottom-8-h)+'px';
      else if(p.right+8+w<=v.x+v.w-8)control.style.right=Math.floor(innerWidth-p.right-8-w)+'px';
    }
  }
  function mount(){
    if(!document.body)return;document.body.appendChild(panel);render('initial');
    reflow();
    if(typeof ResizeObserver==='function')new ResizeObserver(reflow).observe(panel);
    window.addEventListener('resize',reflow);
    window.addEventListener('orientationchange',reflow);
    if(window.visualViewport){window.visualViewport.addEventListener('resize',reflow);window.visualViewport.addEventListener('scroll',reflow);}
    new MutationObserver(reflow).observe(document.documentElement,{attributes:true,attributeFilter:['data-seasonal-theme']});
    [100,500,1500,3500].forEach(function(ms){setTimeout(function(){render('+'+ms+'ms');},ms);});
    setInterval(function(){render('poll');},1500);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);
  else mount();
  window.addEventListener('resize',function(){render('resize');});
  window.addEventListener('orientationchange',function(){render('orientation');});
})();
