/* REV09 TEST — standard Admin dialog and combined estimates. */
import {dialog} from './seasonal_.js?v=SEASONAL-MUSIC-PLAYER-TEST-REV09';
const $=id=>document.getElementById(id), session=crypto.randomUUID();let seq=0,saved=null,draft=false,busy=false;const pending=new Map();
function request(payload){return new Promise((resolve,reject)=>{if(parent===window){reject(Error('Open from authenticated TEST Admin.'));return;}const requestId=`m8-${session}-${++seq}`,timer=setTimeout(()=>{pending.delete(requestId);reject(Error('Music request timed out. Refresh before retrying.'));},30000);pending.set(requestId,{resolve,reject,timer});parent.postMessage({type:'ml-music08-request',requestId,payload},location.origin);});}
window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent||e.data?.type!=='ml-music08-response')return;const p=pending.get(e.data.requestId);if(!p)return;pending.delete(e.data.requestId);clearTimeout(p.timer);if(e.data.ok===true)p.resolve(e.data);else p.reject(Error(e.data.error||'Music request failed'));});
function status(s,state=''){$('musicStatus').textContent=s;$('musicStatus').dataset.state=state;}
function render(){$('musicSwitch').textContent=saved===null?'—':draft?'ON':'OFF';$('musicSwitch').setAttribute('aria-checked',String(saved!==null&&draft));$('musicSwitch').disabled=busy||saved===null;$('musicSave').disabled=busy||saved===null||saved===draft;$('musicReload').disabled=busy;}
function gb(n){return (n/1e9).toFixed(3)+' GB';}
function clearStats(){for(const id of ['musicBytes','musicToday','musicLoads','musicRemaining','musicPercent','musicPeer','musicCombined'])$(id).textContent='—';$('musicMonth').textContent='UTC calendar month';$('musicProgress').value=0;$('musicCombinedStatus').textContent='Both environments must report the same UTC month.';}
function display(r){
 saved=r.enabled;draft=saved;$('musicMonth').textContent=r.month+' (UTC)';$('musicBytes').textContent=gb(r.bytes);$('musicToday').textContent=gb(r.todayBytes);$('musicLoads').textContent=r.loads.toLocaleString('en-US');
 const available=Number.isSafeInteger(r.peerBytes)&&r.peerBytes>=0;const sum=available?r.bytes+r.peerBytes:null;
 $('musicPeer').textContent=available?gb(r.peerBytes):'Unavailable';
 if(available&&Number.isSafeInteger(sum)){
  $('musicCombined').textContent=gb(sum)+' / 100 GB';$('musicCombinedStatus').textContent='TEST + PROD, same UTC month.';$('musicPercent').textContent=(sum/1e9).toFixed(3)+'% estimated combined';$('musicProgress').value=Math.min(100,sum/1e9);$('musicRemaining').textContent=gb(Math.max(0,100e9-sum));
 }else{
  $('musicCombined').textContent='Unavailable';$('musicCombinedStatus').textContent='Combined total unavailable; TEST estimate only. PROD reporting may not be deployed or reachable.';$('musicPercent').textContent=(r.bytes/1e9).toFixed(3)+'% estimated TEST only';$('musicProgress').value=Math.min(100,r.bytes/1e9);$('musicRemaining').textContent='—';
 }
 status('Saved TEST setting: '+(saved?'ON':'OFF'),'ok');
}
async function load(){if(busy)return;busy=true;saved=null;clearStats();render();status('Reading TEST music settings…');try{display(await request({action:'get'}));}catch(e){status(e.message,'error');}finally{busy=false;render();}}
$('musicSwitch').onclick=()=>{if(!busy&&saved!==null){draft=!draft;render();}};$('musicReload').onclick=load;
$('musicSave').onclick=async()=>{
 if(busy||saved===null||draft===saved)return;const value={action:'set',enabled:draft,expected:saved};busy=true;render();
 try{
  if(!await dialog('Save Music Setting?',`Apply public TEST music ${value.enabled?'ON':'OFF'}?`,true))return;
  status('Saving TEST music setting…');const r=await request(value);saved=r.enabled;draft=saved;status('Saved TEST setting: '+(saved?'ON':'OFF'),'ok');
  await dialog('Music Setting Saved',`Public TEST music: ${saved?'ON':'OFF'}.`);
 }catch(e){saved=null;status(e.message+' Refresh before retrying.','error');await dialog('Music Setting Save Failed',e.message,false,true);}finally{busy=false;render();}
};
render();load();
