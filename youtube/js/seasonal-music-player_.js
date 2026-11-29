/* SEASONAL-MUSIC-PLAYER TEST REV10 — gain-controlled playback engine; isolated external music host. */
(function () {
  'use strict';
  // No requests or audio are created until the caller explicitly starts playback.
  // The caller supplies validated environment-specific configuration; no automatic fallback.
  function create(config, notify) {
    var provider = 'off', tracks = [], remaining = [], history = [], position = -1;
    var media = null, token = 0, attempt = 0, state = 'stopped', error = '', volume = 0.10;
    var lastId = null, disposed = false;
    var context = null, sourceNode = null, gainNode = null;
    var pending = null, objectUrl = null, cacheKind = "idle", prepared = false;
    notify = typeof notify === 'function' ? notify : function () {};
    function snapshot() {
      var track = history[position];
      return { provider: provider, state: state, title: track ? track.title : '',
        id: track ? track.id : null, volume: volume, error: error, cache:cacheKind,
        elapsed: media ? media.currentTime || 0 : 0 };
    }
    function emit() { try { notify(snapshot()); } catch (e) { /* UI cannot break playback. */ } }
    function release() {
      token++;
      if(pending){pending.abort();pending=null;} prepared=false;cacheKind="idle";
      if (sourceNode) { sourceNode.disconnect(); sourceNode = null; }
      if (gainNode) { gainNode.disconnect(); gainNode = null; }
      if (media) {
        var old = media; media = null;
        old.pause(); old.removeAttribute('src'); old.load();
      }
      if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}
    }
    function stop() { release(); state = 'stopped'; error = ''; emit(); }
    function setProvider(name) {
      if (disposed) return false;
      if (['github', 'kong', 'off'].indexOf(name) < 0) return false;
      release(); provider = 'off'; tracks = []; remaining = []; history = []; position = -1; lastId = null; error = ''; state = 'stopped';
      if (name === 'off') { emit(); return true; }
      try {
        var source = config[name];
        if (!source || !Array.isArray(source.tracks) || !source.tracks.length) throw Error('Source not configured');
        var base = new URL(source.base, document.baseURI);
        // HTTP is restricted to a local QA loopback. HTTPS required for a real host.
        if (base.protocol !== 'https:' && !(base.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].indexOf(base.hostname)>=0)) throw Error('HTTPS required');
        if (base.username || base.password || base.search || base.hash || !base.pathname.endsWith('/')) throw Error('Invalid base URL');
        var ids = new Set();
        var dedicatedTestHost = base.href === 'https://marklynxmusic.github.io/christmas-test/';
        tracks = source.tracks.map(function (t) {
          if (!t || typeof t.id !== 'string' || !t.id || ids.has(t.id) || typeof t.title !== 'string' || !t.title || typeof t.file !== 'string' || !(dedicatedTestHost ? /^[a-zA-Z0-9_,() .&\'!-]+\.mp3$/.test(t.file) : /^[a-zA-Z0-9_-]+_\.mp3$/.test(t.file))) throw Error('Invalid TEST track');
          ids.add(t.id); return {id:t.id, title:t.title, bytes:t.bytes, url:new URL(encodeURIComponent(t.file),base).href};
        });
        provider = name; emit(); return true;
      } catch (e) { tracks = []; error = e.message; state = 'error'; emit(); return false; }
    }
    function pick() {
      if (!remaining.length) {
        remaining = tracks.slice();
        for (var i=remaining.length-1; i>0; i--) { var j=Math.floor(Math.random()*(i+1)); var x=remaining[i]; remaining[i]=remaining[j]; remaining[j]=x; }
        if (remaining.length>1 && remaining[0].id===lastId) { var a=remaining[0]; remaining[0]=remaining[1]; remaining[1]=a; }
      }
      var next = remaining.shift(); if (next) lastId=next.id; return next;
    }
    function fail(message) { release(); state='error'; error=message; emit(); }
    function begin(m, t) {
      var run=++attempt; state='loading'; error=''; emit();
      try {
        // Resume within the same user gesture as play; never use a direct-audio fallback.
        var ready=context.state==='running'?Promise.resolve():context.resume();
        var promise=m.play();
        Promise.all([ready,Promise.resolve(promise)]).then(function(){if(token===t && media===m && attempt===run && state==='loading'){if(context.state!=='running'){fail('Audio output unavailable. Press Play to retry.');return;}state='playing';emit();}}).catch(function(e){if(token===t && media===m && attempt===run && state==='loading'){if(e.name==='NotAllowedError'&&prepared){m.pause();state='paused';error='Press Play to allow audio.';emit();}else fail('Unable to play this track.');}});
      } catch(e) { if(token===t && media===m)fail('Unable to play this track.'); }
    }
    function load(track) {
      if (!track || provider==='off' || disposed) return;
      release(); var t=token, m=new Audio(); media=m; m.preload='none';
      m.loop=false;
      // Cross-origin music hosts must explicitly allow anonymous CORS for Web Audio.
      m.crossOrigin='anonymous';
      try {
        if (!context || context.state==='closed') {
          var AudioContextClass=window.AudioContext||window.webkitAudioContext;
          if (!AudioContextClass) throw Error('Web Audio unavailable');
          context=new AudioContextClass();
        }
        // Set attenuation BEFORE attaching the source to the destination.
        gainNode=context.createGain(); gainNode.gain.value=volume;
        sourceNode=context.createMediaElementSource(m);
        sourceNode.connect(gainNode); gainNode.connect(context.destination);
      } catch(e) { fail('Volume control unavailable. Audio not started.'); return; }
      m.addEventListener('ended',function(){if(token===t && media===m && state==='playing')next();});
      m.addEventListener('error',function(){if(token===t && media===m)fail('Track unavailable. Retry or select another source.');});
      function report(){if(typeof config.onLoad==='function'){try{config.onLoad(track);}catch(e){/* Telemetry must not interrupt playback. */}}}
      function ready(result){
        if(token!==t||media!==m)return;pending=null;cacheKind=result.kind;
        if(result.blob){objectUrl=URL.createObjectURL(result.blob);m.src=objectUrl;}else{m.src=track.url;report();}
        prepared=true;if(state==='loading')begin(m,t);else emit();
      }
      if(config.cache&&typeof config.cache.prepare==='function'){
        pending=new AbortController();var signal=pending.signal;state='loading';error='';cacheKind='checking';emit();
        // Resume Web Audio synchronously within the original user gesture; a browser may still require a second Play for media after an async cache read.
        try{Promise.resolve(context.resume()).catch(function(){});}catch(e){}
        Promise.resolve().then(function(){return config.cache.prepare(track,signal,report);}).then(ready).catch(function(e){if(token===t&&media===m&&!signal.aborted){try{ready({kind:'direct'});}catch(err){fail('Unable to prepare this track.');}}});
      }else{state='loading';ready({kind:'direct'});}
    }
    function play() {
      if (disposed || provider==='off' || !tracks.length || state==='playing' || state==='loading') return;
      if (media && state==='paused') { if(pending){state='loading';error='';emit();try{Promise.resolve(context.resume()).catch(function(){});}catch(e){}}else begin(media,token); return; }
      if(position<0){ history.push(pick());position=0; }
      load(history[position]);
    }
    function pause() { if(media && (state==='playing'||state==='loading')){attempt++;state='paused';media.pause();emit();} }
    function next() {
      if(disposed || provider==='off' || !tracks.length)return;
      if(position+1<history.length)position++;
      else {history.push(pick());position=history.length-1;if(history.length>500){history.shift();position--;}}
      load(history[position]);
    }
    function previous() {if(disposed || provider==='off' || position<0)return;if(position>0)position--;load(history[position]);}
    function setVolume(value) { if(typeof value!=='number'||!Number.isFinite(value))return false;volume=Math.max(0,Math.min(1,value));if(gainNode)gainNode.gain.value=volume;emit();return true; }
    function destroy() {stop();if(context&&context.state!=='closed'){try{Promise.resolve(context.close()).catch(function(){});}catch(e){}}context=null;disposed=true;provider='off';tracks=[];remaining=[];history=[];position=-1;emit();}
    return Object.freeze({setProvider:setProvider,play:play,pause:pause,stop:stop,next:next,previous:previous,setVolume:setVolume,snapshot:snapshot,destroy:destroy});
  }
  window.mlSeasonalMusicPlayer=Object.freeze({create:create,revision:'SEASONAL-MUSIC-PLAYER TEST REV10'});
})();
