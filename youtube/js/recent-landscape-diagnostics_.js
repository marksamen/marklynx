/* TEST-only diagnostic overlay. */
(function () {
  'use strict';
  if (document.getElementById('ml-recent-diag')) return;
  var panel = document.createElement('div');
  panel.id = 'ml-recent-diag';
  panel.setAttribute('role', 'status');
  panel.style.cssText = 'position:fixed!important;bottom:8px!important;right:8px!important;left:auto!important;top:auto!important;z-index:2147483647!important;width:290px!important;max-width:calc(100vw - 16px)!important;max-height:65vh!important;overflow:auto!important;padding:10px!important;background:rgba(0,0,0,.93)!important;color:#fff!important;border:2px solid #ffcc00!important;border-radius:8px!important;font:12px/1.35 monospace!important;white-space:pre-wrap!important;box-sizing:border-box!important;box-shadow:0 2px 14px #0009!important';
  var head = document.createElement('div');
  head.style.cssText='display:flex;justify-content:space-between;gap:8px;margin-bottom:6px;font-weight:bold';
  var label=document.createElement('span'); label.textContent='YouTube TEST · '+(matchMedia('(orientation: portrait)').matches?'PORTRAIT':'LANDSCAPE');
  var btn=document.createElement('button'); btn.type='button';btn.textContent='Hide';
  btn.style.cssText='color:#000;background:#ffcc00;border:0;padding:3px 8px;cursor:pointer';
  head.appendChild(label);
  var refreshBtn=document.createElement('button');refreshBtn.type='button';refreshBtn.textContent='Inspect';
  refreshBtn.style.cssText=btn.style.cssText;
  head.appendChild(refreshBtn);head.appendChild(btn);
  var body=document.createElement('div');
  panel.appendChild(head);panel.appendChild(body);
  var minimized=false;
  btn.addEventListener('click',function(){minimized=!minimized;body.hidden=minimized;btn.textContent=minimized?'Show':'Hide';});
  // Compact, read-only mobile filter trace. Copy action is user initiated.
  var ids=['typeFilter','diffFilter','platformFilter','qualityFilter','featuresFilter','sortSelect'];
  var trace=[];var previous='';
  var copyBtn=document.createElement('button');
  copyBtn.type='button';copyBtn.textContent='Copy';copyBtn.style.cssText=btn.style.cssText;
  head.insertBefore(copyBtn,btn);
  var exportRow=document.createElement('div');
  exportRow.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px';
  var downloadBtn=document.createElement('button');downloadBtn.type='button';downloadBtn.textContent='Save log';downloadBtn.style.cssText=btn.style.cssText;
  var copyStatus=document.createElement('span');copyStatus.setAttribute('aria-live','polite');
  var manual=document.createElement('textarea');manual.hidden=true;manual.readOnly=true;manual.setAttribute('aria-label','Diagnostic report for manual copy');manual.style.cssText='width:100%;height:100px;box-sizing:border-box';
  exportRow.appendChild(downloadBtn);exportRow.appendChild(copyStatus);panel.insertBefore(exportRow,body);panel.insertBefore(manual,body);
  // TEST-only Turnstile trace: bounded, local, no tokens, form values, widget IDs or full remote URLs.
  var cfEvents=[], cfCounts=Object.create(null), cfLastState='', cfStarted=performance.now();
  var cfOwners=['developer','suggest','page'];
  var cfRegistration={developer:'not observed',suggest:'not observed'};
  var cfTypes=['api-request','api-already-ready','api-existing-script','api-load','api-error','render-request','render-start','render-return','verified','expired','widget-error','render-or-load-failed','open','close','submit-check','submit-success','submit-failed','reset','media-suspend','media-restore','state','resource','resource-error','parent-csp','visibility'];
  function cfRecord(owner,event,detail){
    if(cfOwners.indexOf(owner)<0||cfTypes.indexOf(event)<0)return;
    var safe='';
    if(typeof detail==='boolean')safe=String(detail);
    else if(event==='widget-error'&&/^\d{1,9}$/.test(String(detail)))safe=String(detail);
    else if(owner==='page'&&typeof detail==='string')safe=detail.slice(0,450);
    if(owner!=='page'&&event==='render-return')cfRegistration[owner]=detail===true?'returned':'not returned';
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
    var root=document.documentElement; label.textContent='YouTube TEST · '+(matchMedia('(orientation: portrait)').matches?'PORTRAIT':'LANDSCAPE');
    var lines=['YouTube TEST GRID OVERLAYS ('+reason+') t='+Math.round(performance.now())+'ms',
      'viewport='+innerWidth+'x'+innerHeight+' '+(matchMedia('(orientation:portrait)').matches?'P':'L')+
      ' seasonal='+root.getAttribute('data-seasonal-theme')+' theme='+root.getAttribute('data-theme')];

    lines.push(turnstileReport());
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
    var report=capture(reason);
    var state=report.split('\n').slice(1).join('\n');
    if(state!==previous){previous=state;trace.push(report);if(trace.length>3)trace.shift();}
    body.textContent=trace.join('\n---\n');
  }
  var copySequence=0;
  copyBtn.addEventListener('click',function(){
    var sequence=++copySequence;
    var value=capture('Copy snapshot');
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
  });
  downloadBtn.addEventListener('click',function(){
    var value=capture('Save snapshot');
    var url=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}));
    var link=document.createElement('a');link.href=url;link.download='marklynx-test-diagnostics-'+Date.now()+'.txt';
    document.body.appendChild(link);
    try{link.click();copyStatus.textContent='Log export requested';}finally{link.remove();setTimeout(function(){URL.revokeObjectURL(url);},30000);}
  });
  refreshBtn.addEventListener('click',function(){render('Inspect');});
  // TEST-only collision avoidance. Never promote this diagnostic adjustment.
  function positionBackToTop(){
    var control=document.getElementById('mlBackToTop');
    if(!control || !panel.isConnected)return;
    // Mobile music preview is bottom-docked; keep this TEST-only overlay above it.
    var musicMobile=document.documentElement.getAttribute('data-seasonal-theme')==='christmas' &&
      !matchMedia('(min-width:900px) and (min-height:501px) and (pointer:fine)').matches;
    panel.style.setProperty('top',musicMobile?'8px':'auto','important');
    panel.style.setProperty('bottom',musicMobile?'auto':'8px','important');
    panel.style.setProperty('max-height',musicMobile?'25vh':'65vh','important');
    if(musicMobile){control.style.right='';control.style.bottom='';return;}
    var rect=panel.getBoundingClientRect();
    if(rect.left >= 72){
      control.style.right=Math.ceil(window.innerWidth-rect.left+8)+'px';
      control.style.bottom='';
    }else{
      control.style.right='';
      control.style.bottom=Math.ceil(window.innerHeight-rect.top+8)+'px';
    }
  }
  function mount(){
    if(!document.body)return;document.body.appendChild(panel);render('initial');
    positionBackToTop();
    if(typeof ResizeObserver==='function')new ResizeObserver(positionBackToTop).observe(panel);
    window.addEventListener('resize',positionBackToTop);
    new MutationObserver(positionBackToTop).observe(document.documentElement,{attributes:true,attributeFilter:['data-seasonal-theme']});
    [100,500,1500,3500].forEach(function(ms){setTimeout(function(){render('+'+ms+'ms');},ms);});
    setInterval(function(){render('poll');},1500);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);
  else mount();
  window.addEventListener('resize',function(){render('resize');});
  window.addEventListener('orientationchange',function(){render('orientation');});
})();
