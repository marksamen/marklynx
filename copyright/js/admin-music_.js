/* REV09 TEST — local settings only; optional read-only PROD usage. */
const PROD_USAGE='https://igmunmyxaskizltdvvti.supabase.co/functions/v1/music-usage-prod';
async function peerUsage(token,month){
 try{
  const r=await fetch(PROD_USAGE,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action:'get'}),cache:'no-store',signal:AbortSignal.timeout(4000),redirect:'error'});
  if(!r.ok)return null;const d=await r.json();
  if(d.ok!==true||d.environment!=='PROD'||d.month!==month||!Number.isSafeInteger(d.bytes)||d.bytes<0)return null;
  return d.bytes;
 }catch{return null;}
}
export function initMusicAdmin({auth,url}){
 if(url!=='https://aikifibkcjibubqegvmb.supabase.co')throw Error('Music TEST URL mismatch');
 const frame=document.getElementById('adminPageModalFrame'),modal=document.getElementById('adminPageModal');let busy=false;
 const active=e=>e.origin===location.origin&&e.source===frame.contentWindow&&modal.classList.contains('open')&&frame.getAttribute('src')?.startsWith('seasonal/index_.html');
 window.addEventListener('message',async e=>{
  if(!active(e)||e.data?.type!=='ml-music08-request'||!/^m8-[a-z0-9-]{1,100}$/.test(e.data.requestId||''))return;
  const {requestId,payload}=e.data;const send=d=>{if(active(e))e.source.postMessage({type:'ml-music08-response',requestId,...d},e.origin);};
  if(busy){send({ok:false,error:'Music request busy. Retry.'});return;}
  if(!payload||!['get','set'].includes(payload.action)||(payload.action==='set'&&(typeof payload.enabled!=='boolean'||typeof payload.expected!=='boolean'))){send({ok:false,error:'Invalid music request'});return;}
  busy=true;
  try{const user=auth.currentUser;if(!user)throw Error('Admin login required');const token=await user.getIdToken();if(auth.currentUser!==user||!active(e))throw Error('Admin session changed');
   const clean=payload.action==='get'?{action:'get'}:{action:'set',enabled:payload.enabled,expected:payload.expected};
   const r=await fetch(url+'/functions/v1/music-admin-test',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(clean),cache:'no-store'});const data=await r.json().catch(()=>({}));
   if(!r.ok||data.ok!==true||typeof data.enabled!=='boolean')throw Error(String(data.error||'Music backend unavailable').slice(0,200));
   if(auth.currentUser!==user||!active(e))throw Error('Admin session changed');
   const result={ok:true,enabled:data.enabled};if(clean.action==='get'){for(const k of ['bytes','loads','todayBytes','todayLoads']){if(!Number.isSafeInteger(data[k])||data[k]<0)throw Error('Invalid usage response');result[k]=data[k];}if(!/^\d{4}-\d{2}$/.test(data.month)||!/^\d{4}-\d{2}-\d{2}$/.test(data.today))throw Error('Invalid usage date');result.month=data.month;result.today=data.today;
    result.peerBytes=await peerUsage(token,data.month);
    if(auth.currentUser!==user||!active(e))throw Error('Admin session changed');
   }send(result);
  }catch(err){send({ok:false,error:err instanceof Error?err.message:'Music request failed'});}finally{busy=false;}
 });
}
