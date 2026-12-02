/* shared viewport clearance for occasional events. */
(function(){
  'use strict';
  var root=document.documentElement, gap=12;
  function trace(kind,detail){try{if(window.mlChristmasScrollTrace)window.mlChristmasScrollTrace.record(kind,detail);}catch(_){}}

  var reservations=new WeakMap();
  var mobile=window.matchMedia('(hover: none) and (pointer: coarse)');
  var portrait=window.matchMedia('(orientation: portrait)');
  function layout(){
    var orientation=window.screen&&window.screen.orientation;
    return {innerWidth:window.innerWidth,clientWidth:root.clientWidth,portrait:portrait.matches,
      angle:orientation&&typeof orientation.angle==='number'?orientation.angle:typeof window.orientation==='number'?window.orientation:null};
  }
  function layoutChanged(initial){
    var current=layout();
    return current.innerWidth!==initial.innerWidth||current.clientWidth!==initial.clientWidth||current.portrait!==initial.portrait||current.angle!==initial.angle;
  }
  // Mobile browser chrome changes height during scroll. Keep only a reserved,
  // same-width, same-orientation actor; the watcher still checks its full bounds.
  function preserveOnResize(node){
    var initial=reservations.get(node);
    var keep=!!(initial&&initial.mobile&&mobile.matches&&!layoutChanged(initial));
    trace('resize-decision',{id:node.id,keep:keep,reason:keep?'mobile-same-layout':!initial?'no-reservation':!initial.mobile||!mobile.matches?'non-mobile':'layout-changed',initial:initial||null,current:layout()});
    return keep;
  }

  function measure(){
    var toolbar=document.querySelector('.toolbar');
    var vw=root.clientWidth, vh=Math.min(root.clientHeight,window.innerHeight);
    var vv=window.visualViewport;
    // Fixed-position coordinates at normal zoom; pause rather than guess when pinched.
    if(vv){if(Math.abs(vv.scale-1)>.02||Math.abs(vv.offsetTop)>1||Math.abs(vv.offsetLeft)>1)return null;vh=Math.min(vh,vv.height);vw=Math.min(vw,vv.width);}
    if(!toolbar||!toolbar.isConnected||!toolbar.getClientRects().length||vw<80||vh<100)return null;
    var bottom=toolbar.getBoundingClientRect().bottom;
    // Include visible overflowing controls, if any, rather than just the outer box.
    toolbar.querySelectorAll('.toolbar-inner,.view-toggle,#gridBtn,#listBtn,#clearFiltersBtn').forEach(function(e){
      if(e.getClientRects().length)bottom=Math.max(bottom,e.getBoundingClientRect().bottom);
    });
    var top=Math.max(gap,Math.ceil(bottom)+gap), end=Math.floor(vh)-gap;
    if(!Number.isFinite(top)||end<=top)return null;
    return {width:Math.floor(vw),height:Math.floor(vh),top:top,bottom:end,toolbarBottom:bottom,available:end-top};
  }
  // Reserve the full vertical extent of the whole animation, not just its current frame.
  // On the same mobile layout, move the active artwork inside the current clearance.
  // Cancel only when a safe fit is impossible; keep rotation and zoom protection.
  function watch(node,minY,maxY,onUnsafe){
    var raf=null,stopped=false;
    var vv=window.visualViewport,orientation=window.screen&&window.screen.orientation;
    var initial=layout();initial.mobile=mobile.matches;reservations.set(node,initial);
    var art=node.firstElementChild, canvas=node.tagName==='CANVAS';
    var extent=maxY-minY, launchArea=measure(), lastShift=0,lastScale=1;
    var canTranslate=!!(art&&window.CSS&&CSS.supports('translate','0px 1px'));
    var svgArt=art&&art.namespaceURI==='http://www.w3.org/2000/svg';
    // Footprints use launch-pixel SVG coordinates. Prevent the CSS 100% height
    // from stretching the reserved bounds when the mobile toolbar moves.
    if(initial.mobile&&svgArt&&launchArea){
      art.style.width=launchArea.width+'px';art.style.height=launchArea.height+'px';
    }
    function fit(b){
      var low=b.top-minY,high=b.bottom-maxY,shift=0,scale=1;
      if(canvas){
        // Preserve the canvas drawing and its clock; uniformly fit its CSS box
        // when the entire original stage no longer fits. No bitmap reset.
        if(!launchArea||b.available<120||!Number.isFinite(extent)||extent<=0)return false;
        scale=Math.min(1,b.available/extent,b.width/launchArea.width);
        if(launchArea.width*scale<150)return false;
        high=b.bottom-minY-extent*scale;
      }
      if(!Number.isFinite(low)||!Number.isFinite(high)||low>high+1e-7)return false;
      shift=Math.max(low,Math.min(0,high));
      if(canvas){
        if(shift!==lastShift||scale!==lastScale){
          node.style.top=(minY+shift)+'px';
          node.style.left=((b.width-launchArea.width*scale)/2)+'px';
          node.style.width=(launchArea.width*scale)+'px';node.style.height=(extent*scale)+'px';
        }
      }else if(shift!==lastShift){
        if(!canTranslate)return false;
        // Independent of the keyframed transform; do not restart the actor.
        art.style.translate=shift===0?'none':'0px '+shift+'px';
      }
      if(shift!==lastShift||scale!==lastScale){
        trace('safe-area-adjust',{id:node.id,variant:node.dataset.santaMode||null,reserved:[minY,maxY],adjusted:[minY+shift,minY+shift+extent*scale],measured:b,shift:shift,scale:scale});
        lastShift=shift;lastScale=scale;
      }
      return true;
    }
    function stop(){
      if(stopped)return;stopped=true;reservations.delete(node);
      if(raf!==null)window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll',check,true);window.removeEventListener('resize',check);
      if(vv){vv.removeEventListener('scroll',check);vv.removeEventListener('resize',check);}
      window.removeEventListener('orientationchange',check);
      if(orientation&&orientation.removeEventListener)orientation.removeEventListener('change',check);
    }
    function check(event){
      if(stopped)return false;
      if(!node.isConnected){stop();return false;}
      var rotated=event&&(event.type==='orientationchange'||event.target===orientation&&event.type==='change');
      var changed=rotated||layoutChanged(initial);
      var b=measure();
      var adaptive=initial.mobile&&mobile.matches&&!changed&&!!b;
      var fits=!!b&&(adaptive?fit(b):minY>=b.top-.01&&maxY<=b.bottom+.01);
      if(changed||!fits){
        trace('safe-area-cancel',{id:node.id,variant:node.dataset.santaMode||null,source:typeof event==='string'?event:event&&event.type||'unknown',target:event&&event.target===vv?'visualViewport':event&&event.target===window?'window':event&&event.target===document?'document':null,reserved:[minY,maxY],measured:b,reason:changed?'layout-changed':!b?'measurement-null':adaptive?'cannot-fit-safe-area':minY<b.top-.01?'above-safe-top':'below-safe-bottom'});
        node.style.setProperty('visibility','hidden','important');stop();onUnsafe();return false;
      }
      return true;
    }
    function tick(){raf=null;if(check('frame'))raf=window.requestAnimationFrame(tick);}
    window.addEventListener('scroll',check,{capture:true,passive:true});window.addEventListener('resize',check,{passive:true});
    if(vv){vv.addEventListener('scroll',check,{passive:true});vv.addEventListener('resize',check,{passive:true});}
    window.addEventListener('orientationchange',check,{passive:true});
    if(orientation&&orientation.addEventListener)orientation.addEventListener('change',check);
    trace('safe-area-watch',{id:node.id,variant:node.dataset.santaMode||null,reserved:[minY,maxY]});
    if(check('initial'))raf=window.requestAnimationFrame(tick);
    return stop;
  }
  window.mlChristmasSafeArea=Object.freeze({measure:measure,watch:watch,preserveOnResize:preserveOnResize});
})();
