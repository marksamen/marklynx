/* SEASONAL-MUSIC-PLAYER TEST REV10 — mobile bottom dock; dedicated Christmas TEST recordings. */
(function(){
  'use strict';
  if(!window.mlSeasonalMusicPlayer || document.getElementById('mlMusicPanel'))return;
  var root=document.documentElement, desktop=matchMedia('(min-width:900px) and (min-height:501px) and (pointer:fine)');
  var launch=document.createElement('button'); launch.id='mlMusicLaunch'; launch.type='button'; launch.hidden=true;
  launch.textContent='♫ Christmas Music (TEST)'; launch.setAttribute('aria-label','Play Christmas music');
  var panel=document.createElement('section'); panel.id='mlMusicPanel'; panel.hidden=true; panel.dataset.collapsed='false';
  panel.setAttribute('aria-label','Christmas music player');
  panel.innerHTML='<div class="ml-music-row"><span class="ml-music-heading">♫ Christmas Music — TEST</span><button type="button" id="mlMusicCollapse" aria-label="Minimize music player" aria-expanded="true" aria-controls="mlMusicBody">−</button><button type="button" id="mlMusicStop" aria-label="Stop music">■ Stop</button></div><div id="mlMusicBody" class="ml-music-body"><div id="mlMusicTrackRow"><div id="mlMusicTrack">Christmas music</div><a id="mlMusicCredits" href="https://marklynxmusic.github.io/christmas-test/music-credits_.html" target="_blank" rel="noopener noreferrer">Music credits</a></div><div class="ml-music-controls"><button type="button" id="mlMusicPrevious">Previous</button><button type="button" id="mlMusicPlay">Pause</button><button type="button" id="mlMusicNext">Next</button></div><div class="ml-music-row"><label for="mlMusicVolume">Volume</label><input id="mlMusicVolume" type="range" min="0" max="100" value="10"><output id="mlMusicPercent" for="mlMusicVolume">10%</output></div><div id="mlMusicStatus" role="status" aria-live="polite"></div></div>';
  document.body.appendChild(panel);
  var dockSpace=document.createElement('div');dockSpace.id='mlMusicDockSpace';dockSpace.setAttribute('aria-hidden','true');document.body.appendChild(dockSpace);
  var dockFrame=0;
  function measureDock(){
    dockFrame=0;
    var target=enabled&&layout==='mobile'?(active?panel:launch):null;
    if(target&&!target.hidden&&target.isConnected){
      var rect=target.getBoundingClientRect();
      var height=Math.ceil(rect.height+Math.max(8,window.innerHeight-rect.bottom)+8);
      root.setAttribute('data-ml-music-dock','');root.style.setProperty('--ml-music-dock-space',height+'px');
    }else{root.removeAttribute('data-ml-music-dock');root.style.removeProperty('--ml-music-dock-space');}
  }
  function scheduleDock(){if(!dockFrame)dockFrame=requestAnimationFrame(measureDock);}
  if(typeof ResizeObserver==='function'){var dockObserver=new ResizeObserver(scheduleDock);dockObserver.observe(panel);dockObserver.observe(launch);}
  window.addEventListener('resize',scheduleDock,{passive:true});
  var get=function(id){return document.getElementById(id);};
  var tracks=window.mlChristmasMusicTestCatalogue||[];
  var enabled=false, active=false, mount=null, last=null, layout=null;
  var control=window.mlMusicControlTest;
  var engine=window.mlSeasonalMusicPlayer.create({cache:window.mlSeasonalMusicCacheTest,onLoad:function(track){if(control)control.record(track.bytes);},github:{base:'https://marklynxmusic.github.io/christmas-test/',tracks:tracks}},render);
  function render(s){
    last=s;
    launch.hidden=!enabled||active;
    panel.hidden=!enabled||!active;
    get('mlMusicTrack').textContent=s.title||'Christmas music';
    get('mlMusicStatus').textContent=s.error||({loading:'Loading…',playing:'Playing',paused:'Paused',stopped:'Stopped',error:'Playback error'}[s.state]||'');
    var playing=s.state==='playing'||s.state==='loading';
    get('mlMusicPlay').textContent=playing?'Pause':'Play';
    get('mlMusicPlay').dataset.playing=String(playing);
    get('mlMusicPlay').setAttribute('aria-label',playing?'Pause':'Play');
    get('mlMusicVolume').value=Math.round(s.volume*100);
    get('mlMusicPercent').textContent=Math.round(s.volume*100)+'%';
    scheduleDock();
  }
  function collapse(value){panel.dataset.collapsed=String(value);get('mlMusicBody').hidden=value;var b=get('mlMusicCollapse');b.textContent=value?'+':'−';b.setAttribute('aria-expanded',String(!value));b.setAttribute('aria-label',value?'Expand music player':'Minimize music player');scheduleDock();}
  function sync(){
    var nextMount=document.querySelector('.site-preferences-inner');
    var next=!!nextMount&&root.getAttribute('data-seasonal-theme')==='christmas'&&!!control&&control.enabled();
    var nextLayout=next?(desktop.matches?'desktop':'mobile'):null;
    if(mount&&(!next||mount!==nextMount||layout!==nextLayout)){
      mount.classList.remove('ml-music-desktop');launch.remove();mount=null;
    }
    if(next&&!mount){
      mount=nextMount;layout=nextLayout;
      launch.dataset.layout=layout;panel.dataset.layout=layout;
      launch.textContent=layout==='desktop'?'♫ Christmas Music (TEST)':'♫ Music (TEST)';
      if(layout==='desktop'){mount.classList.add('ml-music-desktop');mount.appendChild(launch);}
      else document.body.appendChild(launch);
    }
    if(!next){layout=null;delete panel.dataset.layout;delete launch.dataset.layout;}
    if(next!==enabled){enabled=next;active=false;collapse(false);engine.setProvider(next?'github':'off');}
    // A viewport/orientation change moves the same controls without resetting the audio.
    scheduleDock();
    if(control)control.setActive(active);
  }
  launch.addEventListener('click',function(){if(!enabled)return;active=true;if(control)control.setActive(true);collapse(false);engine.play();get('mlMusicPlay').focus({preventScroll:true});});
  get('mlMusicPlay').addEventListener('click',function(){if(!enabled||!active)return;if(last&&(last.state==='playing'||last.state==='loading'))engine.pause();else engine.play();});
  get('mlMusicStop').addEventListener('click',function(){active=false;if(control)control.setActive(false);collapse(false);engine.stop();if(enabled)launch.focus({preventScroll:true});});
  get('mlMusicPrevious').addEventListener('click',function(){if(enabled&&active)engine.previous();});
  get('mlMusicNext').addEventListener('click',function(){if(enabled&&active)engine.next();});
  get('mlMusicCollapse').addEventListener('click',function(){collapse(panel.dataset.collapsed!=='true');});
  get('mlMusicVolume').addEventListener('input',function(e){engine.setVolume(Number(e.target.value)/100);});
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-seasonal-theme']});
  var main=document.getElementById('mainModuleMount');if(main)new MutationObserver(sync).observe(main,{childList:true,subtree:true});
  if(desktop.addEventListener)desktop.addEventListener('change',sync);else desktop.addListener(sync);
  window.addEventListener('pagehide',function(){active=false;if(control)control.setActive(false);engine.stop();});
  if(control)control.subscribe(sync);
  // TEST diagnostic only; read-only state, no exposed player controls.
  window.mlSeasonalMusicUIDiagnostics=function(){return {revision:'SEASONAL-MUSIC-PLAYER TEST REV10',layout:layout,enabled:enabled,active:active,collapsed:panel.dataset.collapsed==='true',engine:engine.snapshot()};};
  sync();
})();
