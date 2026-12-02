/* Christmas — configuration only; parent Admin owns Firebase authentication. */
const $=id=>document.getElementById(id);
let theme=null,saved=null,draft="none",busy=false,dialogActive=false,sequence=0;
const session=crypto.randomUUID(), pending=new Map();
const effectKeys=["trees","snowman","lights","ribbons","snow","santa","delivery","train","star","elf","footprints","gingerbread","fireworks","confetti","toast","garland"];
const validEffects=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===effectKeys.length&&effectKeys.every(k=>Object.prototype.hasOwnProperty.call(v,k)&&typeof v[k]==='boolean');
let effectsSaved=null,effectsDraft=null,effectsVersion=null;
const hwKeys=["webs","spiders","pumpkins","fog","bats","ghosts","eyes","ribbons","sounds","creature_sounds","bat_sound","ui_chimes"];
const validHwEffects=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===hwKeys.length&&hwKeys.every(k=>Object.prototype.hasOwnProperty.call(v,k)&&typeof v[k]==='boolean');
let hwSaved=null,hwDraft=null,hwVersion=null;
const validYear=y=>Number.isInteger(y)&&y>=2000&&y<=9999;
const label=m=>({none:"OFF",christmas:"Christmas",new_year:"New Year",halloween:"Halloween"}[m]);
function status(id,message,state=""){ $(id).textContent=message;$(id).dataset.state=state; }
function request(payload){
 return new Promise((resolve,reject)=>{
  if(parent===window){reject(new Error("Open Seasonal Configuration from the authenticated PROD Admin."));return;}
  const requestId=`s55-${session}-${++sequence}`;
  const timer=setTimeout(()=>{pending.delete(requestId);reject(new Error("Request timed out. Reload settings before retrying."));},30000);
  pending.set(requestId,{resolve,reject,timer});parent.postMessage({type:"seasonal55-request",requestId,payload},location.origin);
 });
}
window.addEventListener("message",e=>{
 if(e.origin!==location.origin||e.source!==parent||e.data?.type!=="seasonal55-response")return;
 const p=pending.get(e.data.requestId);if(!p)return;pending.delete(e.data.requestId);clearTimeout(p.timer);
 if(e.data.ok===true)p.resolve(e.data);else p.reject(new Error(e.data.error||"Request failed"));
});
function render(){
 const locked=busy||dialogActive;
 const effectsLocked=locked||!effectsSaved;
 for(const k of effectKeys){const b=$("effect-"+k);const on=effectsDraft?.[k]===true;b.textContent=effectsDraft?(on?"ON":"OFF"):"—";b.setAttribute("aria-checked",String(on));b.disabled=effectsLocked;}
 $("effectsOn").disabled=effectsLocked;$("effectsOff").disabled=effectsLocked;$("effectsReload").disabled=locked;
 $("effectsSave").disabled=effectsLocked||!effectKeys.some(k=>effectsSaved[k]!==effectsDraft[k]);
 const hwLocked=locked||!hwSaved;
 for(const k of hwKeys){const b=$("hw-effect-"+k);const on=hwDraft?.[k]===true;b.textContent=hwDraft?(on?"ON":"OFF"):"—";b.setAttribute("aria-checked",String(on));b.disabled=hwLocked;}
 $("hwEffectsOn").disabled=hwLocked;$("hwEffectsOff").disabled=hwLocked;$("hwEffectsReload").disabled=locked;
 $("hwEffectsSave").disabled=hwLocked||!hwKeys.some(k=>hwSaved[k]!==hwDraft[k]);
 const celebrationLocked=locked||theme!=="christmas"||saved===null;
 $("theme").disabled=locked||theme===null;$("themeSave").disabled=locked||theme===null||$("theme").value===theme;
 for(const [id,mode] of [["christmas","christmas"],["newYear","new_year"]]){
  const on=draft===mode;$(id).textContent=on?"ON":"OFF";$(id).setAttribute("aria-checked",String(on));
  // Both the draft and the stored value must permit enabling the other mode.
  $(id).disabled=celebrationLocked||(draft!=="none"&&!on)||(saved!==null&&saved.mode!=="none"&&saved.mode!==mode);
 }
 const y=$("year").valueAsNumber;
 $("year").disabled=celebrationLocked;$("reload").disabled=locked;
 $("celebrationSave").disabled=celebrationLocked||!validYear(y)||(saved.mode===draft&&saved.year===y);
}
// Share the existing standard Admin dialog with music, serializing requests.
let dialogTail=Promise.resolve();
export function dialog(title,message,confirm=false,error=false){
 const result=dialogTail.then(()=>showDialog(title,message,confirm,error));
 dialogTail=result.catch(()=>{});return result;
}
function showDialog(title,message,confirm=false,error=false){
 dialogActive=true;const prev=document.activeElement;$("dialogTitle").textContent=title;$("dialogMessage").textContent=message;$("card").classList.toggle("error",error);$("no").hidden=!confirm;$("yes").textContent=confirm?"Yes":"OK";$("dialog").classList.add("open");$("dialog").setAttribute("aria-hidden","false");$("content").inert=true;render();
 return new Promise(resolve=>{
  function done(v){$("yes").onclick=null;$("no").onclick=null;$("dialog").classList.remove("open");$("dialog").setAttribute("aria-hidden","true");$("content").inert=false;dialogActive=false;render();if(prev?.isConnected&&!prev.disabled)prev.focus();resolve(v);}
  $("yes").onclick=()=>done(true);$("no").onclick=()=>done(false);(confirm?$("no"):$("yes")).focus();
 });
}
function adoptTheme(r){theme=r.theme;$("theme").value=theme;status("themeStatus","Saved PROD theme: "+label(theme),"ok");}
function adoptCelebration(r){saved={mode:r.mode,year:r.year};draft=r.mode;$("year").value=String(r.year);status("celebrationStatus",`Saved PROD celebration: ${label(r.mode)} · New Year ${r.year}`,"ok");}
function adoptEffects(r){
 if(!validEffects(r.effects)||!Number.isInteger(r.version)||r.version<1||r.version>2147483647)throw new Error("Invalid saved effects response");
 effectsSaved={...r.effects};effectsDraft={...r.effects};effectsVersion=r.version;
 status("effectsStatus",`Saved PROD effects: ${effectKeys.filter(k=>effectsSaved[k]).length}/${effectKeys.length} enabled`,"ok");
}
async function readEffects(){
 effectsSaved=effectsDraft=effectsVersion=null;render();status("effectsStatus","Reading PROD Christmas effects…");
 try{adoptEffects(await request({action:"get-christmas-effects"}));}catch(e){status("effectsStatus",e.message,"error");}
}
function adoptHwEffects(r){
 if(!validHwEffects(r.effects)||!Number.isInteger(r.version)||r.version<1||r.version>2147483647)throw new Error("Invalid saved effects response");
 hwSaved={...r.effects};hwDraft={...r.effects};hwVersion=r.version;
 status("hwEffectsStatus",`Saved PROD effects: ${hwKeys.filter(k=>hwSaved[k]).length}/${hwKeys.length} enabled`,"ok");
}
async function readHwEffects(){
 hwSaved=hwDraft=hwVersion=null;render();status("hwEffectsStatus","Reading PROD Halloween effects…");
 try{adoptHwEffects(await request({action:"get-halloween-effects"}));}catch(e){status("hwEffectsStatus",e.message,"error");}
}
async function load(){
 if(busy||dialogActive)return;busy=true;theme=null;saved=null;draft="none";$("year").value="";render();
 status("themeStatus","Reading PROD theme…");status("celebrationStatus","Reading PROD celebration settings…");
 try{adoptTheme(await request({action:"get-seasonal-theme"}));}catch(e){status("themeStatus",e.message,"error");}
 try{adoptCelebration(await request({action:"get-seasonal-celebration"}));}catch(e){status("celebrationStatus",e.message,"error");}
 await readEffects();await readHwEffects();busy=false;render();
}
$("theme").onchange=render;$("year").oninput=render;$("reload").onclick=load;
for(const [id,mode] of [["christmas","christmas"],["newYear","new_year"]])$(id).onclick=()=>{if($(id).disabled)return;draft=draft===mode?"none":mode;render();};
$("themeSave").onclick=async()=>{
 if($("themeSave").disabled)return;const value=$("theme").value;
 if(!await dialog("Save Seasonal Theme?",`Apply ${label(value)} to the PROD seasonal theme?`,true))return;
 busy=true;render();status("themeStatus","Saving PROD theme…");
 try{adoptTheme(await request({action:"set-seasonal-theme",theme:value}));busy=false;await dialog("Seasonal Theme Saved",`PROD theme: ${label(theme)}.`);}
 catch(e){theme=null;status("themeStatus",e.message+" Reload Settings before retrying.","error");busy=false;await dialog("Theme Save Failed",e.message,false,true);}finally{busy=false;render();}
};
$("celebrationSave").onclick=async()=>{
 if($("celebrationSave").disabled)return;const value={mode:draft,year:$("year").valueAsNumber,expected_mode:saved.mode,expected_year:saved.year};
 if(!await dialog("Save Celebration Settings?",`Apply ${label(value.mode)} and New Year celebration year ${value.year} to PROD?`,true))return;
 busy=true;render();status("celebrationStatus","Saving PROD celebration settings…");
 try{adoptCelebration(await request({action:"set-seasonal-celebration",...value}));busy=false;await dialog("Celebration Settings Saved",`PROD celebration: ${label(saved.mode)}. New Year ${saved.year}.`);}
 catch(e){saved=null;draft="none";status("celebrationStatus",e.message+" Reload Settings before retrying.","error");busy=false;await dialog("Celebration Save Failed",e.message,false,true);}finally{busy=false;render();}
};
for(const k of effectKeys)$("effect-"+k).onclick=()=>{if($("effect-"+k).disabled)return;effectsDraft[k]=!effectsDraft[k];render();};
for(const [id,on] of [["effectsOn",true],["effectsOff",false]])$(id).onclick=()=>{if($(id).disabled)return;effectsDraft=Object.fromEntries(effectKeys.map(k=>[k,on]));render();};
$("effectsReload").onclick=async()=>{if(busy||dialogActive)return;busy=true;try{await readEffects();}finally{busy=false;render();}};
$("effectsSave").onclick=async()=>{
 if($("effectsSave").disabled)return;
 const value={effects:{...effectsDraft},expected_version:effectsVersion};
 if(!await dialog("Save Christmas Effects?",`Apply ${effectKeys.filter(k=>value.effects[k]).length}/${effectKeys.length} enabled effects to PROD?`,true))return;
 busy=true;render();status("effectsStatus","Saving PROD Christmas effects…");
 try{adoptEffects(await request({action:"set-christmas-effects",...value}));busy=false;await dialog("Christmas Effects Saved","Open public PROD pages apply the new settings on their next check.");}
 catch(e){effectsSaved=effectsDraft=effectsVersion=null;status("effectsStatus",e.message+" Reload Effects before retrying.","error");busy=false;await dialog("Effects Save Failed",e.message,false,true);}finally{busy=false;render();}
};
for(const k of hwKeys)$("hw-effect-"+k).onclick=()=>{if($("hw-effect-"+k).disabled)return;hwDraft[k]=!hwDraft[k];render();};
for(const [id,on] of [["hwEffectsOn",true],["hwEffectsOff",false]])$(id).onclick=()=>{if($(id).disabled)return;hwDraft=Object.fromEntries(hwKeys.map(k=>[k,on]));render();};
$("hwEffectsReload").onclick=async()=>{if(busy||dialogActive)return;busy=true;try{await readHwEffects();}finally{busy=false;render();}};
$("hwEffectsSave").onclick=async()=>{
 if($("hwEffectsSave").disabled)return;
 const value={effects:{...hwDraft},expected_version:hwVersion};
 if(!await dialog("Save Halloween Effects?",`Apply ${hwKeys.filter(k=>value.effects[k]).length}/${hwKeys.length} enabled effects to PROD?`,true))return;
 busy=true;render();status("hwEffectsStatus","Saving PROD Halloween effects…");
 try{adoptHwEffects(await request({action:"set-halloween-effects",...value}));busy=false;await dialog("Halloween Effects Saved","Open public PROD pages apply the new settings on their next check.");}
 catch(e){hwSaved=hwDraft=hwVersion=null;status("hwEffectsStatus",e.message+" Reload Effects before retrying.","error");busy=false;await dialog("Effects Save Failed",e.message,false,true);}finally{busy=false;render();}
};
render();load();
