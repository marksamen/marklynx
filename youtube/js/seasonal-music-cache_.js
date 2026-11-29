/* SEASONAL-MUSIC-PLAYER TEST REV10 — bounded, on-demand, TEST-only MP3 cache. */
(function(){
 'use strict';
 var BASE='https://marklynxmusic.github.io/christmas-test/', DB='marklynx-seasonal-music-test-v1', STORE='tracks';
 var LIMIT=64*1024*1024, COUNT=88, TTL=30*86400000, WAIT=2000, NETWORK_WAIT=20000;
 function valid(t){return t&&typeof t.url==='string'&&t.url.startsWith(BASE)&&Number.isSafeInteger(t.bytes)&&t.bytes>0&&t.bytes<=LIMIT;}
 function abortError(){return new DOMException('Cancelled','AbortError');}
 function check(signal){if(signal.aborted)throw abortError();}
 function open(){return new Promise(function(resolve,reject){
  var request,done=false,timer=setTimeout(function(){done=true;reject(Error('Cache open timeout'));},WAIT);
  function finish(err,db){if(done){if(db)db.close();return;}done=true;clearTimeout(timer);if(err)reject(err);else resolve(db);}
  try{request=window.indexedDB.open(DB,1);request.onupgradeneeded=function(){request.result.createObjectStore(STORE,{keyPath:'url'});};request.onsuccess=function(){finish(null,request.result);};request.onerror=request.onblocked=function(){finish(Error('Cache unavailable'));};}catch(e){finish(e);}
 });}
 // One readwrite transaction serializes all tabs. Only this environment's store is touched.
 function access(db,t,blob){return new Promise(function(resolve,reject){
  var tx,result=null,done=false,timer=setTimeout(function(){if(tx){try{tx.abort();}catch(e){}}finish(Error('Cache transaction timeout'));},WAIT);
  function finish(e){if(done)return;done=true;clearTimeout(timer);if(e)reject(e);else resolve(result);}
  try{tx=db.transaction(STORE,'readwrite');var s=tx.objectStore(STORE),req=s.getAll();
   tx.oncomplete=function(){finish();};tx.onabort=tx.onerror=function(){finish(Error('Cache transaction failed'));};
   req.onsuccess=function(){try{
    var now=Date.now(),rows=[],total=0;
    req.result.forEach(function(r){if(!valid(r)||!(r.blob instanceof Blob)||r.blob.size!==r.bytes||!Number.isFinite(r.used)||now-r.used>TTL){s.delete(r.url);return;}if(r.url===t.url){if(!blob&&r.bytes===t.bytes){result=r.blob;r.used=now;s.put(r);rows.push(r);total+=r.bytes;}else s.delete(r.url);return;}rows.push(r);total+=r.bytes;});
    if(blob){var entry={url:t.url,bytes:t.bytes,blob:blob,used:now};s.put(entry);rows.push(entry);total+=entry.bytes;}
    rows.sort(function(a,b){return a.used-b.used;});
    while(total>LIMIT||rows.length>COUNT){var old=rows.shift();s.delete(old.url);total-=old.bytes;}
   }catch(e){try{tx.abort();}catch(ignore){}finish(e);}};
  }catch(e){finish(e);}
 });}
 async function download(t,signal){
  var c=new AbortController(),timer=setTimeout(function(){c.abort();},NETWORK_WAIT),cancel=function(){c.abort();};signal.addEventListener('abort',cancel,{once:true});
  try{check(signal);var r=await fetch(t.url,{mode:'cors',credentials:'omit',redirect:'error',cache:'default',signal:c.signal});
   if(!r.ok||r.status!==200)throw Error('Full MP3 unavailable');
   var type=(r.headers.get('content-type')||'').split(';')[0].toLowerCase();if(!['audio/mpeg','audio/mp3','application/octet-stream'].includes(type))throw Error('Invalid MP3 response');
   var declared=r.headers.get('content-length');if(declared!==null&&Number(declared)!==t.bytes)throw Error('Unexpected MP3 size');
   var chunks=[],size=0;if(!r.body||!r.body.getReader)throw Error('Streaming response unavailable');var reader=r.body.getReader();
   while(true){var part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>t.bytes){await reader.cancel();throw Error('Unexpected MP3 size');}chunks.push(part.value);}
   if(size!==t.bytes)throw Error('Incomplete MP3');check(signal);return new Blob(chunks,{type:'audio/mpeg'});
  }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
 }
 async function prepare(t,signal,onNetwork){
  check(signal);if(!valid(t))return {kind:'direct'};
  var db;try{db=await open();}catch(e){check(signal);return {kind:'direct'};}
  try{
   var hit;try{hit=await access(db,t,null);}catch(e){check(signal);return {kind:'direct'};}
   check(signal);if(hit)return {kind:'hit',blob:hit};
   onNetwork();var blob;try{blob=await download(t,signal);}catch(e){check(signal);return {kind:'direct'};}
   check(signal);try{await access(db,t,blob);}catch(e){/* Quota or storage failure must not prevent playback. */}
   check(signal);return {kind:'miss',blob:blob};
  }finally{db.close();}
 }
 window.mlSeasonalMusicCacheTest=Object.freeze({prepare:prepare,limit:LIMIT,maxEntries:COUNT});
})();
