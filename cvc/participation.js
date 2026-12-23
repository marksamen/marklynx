(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const notice=["N/A","Advance notice","Late notice","No notice","Unknown"];
  const assist=["Not requested","No entries available","Helped","Unavailable / excused","Declined","No response","Unknown"];
  const permissionLabels={allocation:"Game allocation",archiveView:"View JPG history",archiveUpload:"Upload JPG history",resultsView:"View weekly results / member history",resultsRecord:"Enter results and finalize drafts",resultsEdit:"Correct finalized results"};
  let access=null, events=[], current=null, draft=[], admins=[], changed=false, busy=false, sortKey="name", sortDir=1, epoch=0, openMember=null, availableDates=[], datesBusy=false, datesRequest=0;
  const has=p=>Array.isArray(access?.permissions)&&access.permissions.some(x=>x===p);
  const el=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text!==null)n.textContent=text;Object.assign(n,attrs);return n;};
  const status=(id,msg)=>$(id).textContent=msg;
  const show=(id,yes)=>$(id).hidden=!yes;
  async function request(action,params={}){
    const token=await window.getCvcIdToken();
    const res=await fetch(CVC_HISTORY_ENDPOINT,{method:"POST",body:new URLSearchParams({action,token,...params})});
    const data=await res.json();
    if(!data.success)throw new Error(data.error||"Request failed.");
    return data;
  }
  window.cvcRequest=request;
  window.cvcSessionEpoch=()=>epoch;
  window.cvcCanDelete=()=>access?.owner===true;
  const input=(type,value,fn)=>{const n=el("input",null,{type,value:value??""});n.addEventListener("input",()=>{fn(n.value);changed=true;});return n;};
  const select=(values,value,fn)=>{const n=el("select",null);values.forEach(v=>n.add(el("option",v,{value:v})));n.value=value;n.onchange=()=>{fn(n.value);changed=true;};return n;};
  const td=(tr,value,cls)=>{const c=el("td",null);if(value instanceof Node)c.append(value);else c.textContent=String(value??"—");if(cls)c.className=cls;tr.append(c);return c;};
  function clearPrivate(){
    epoch++;access=null;events=[];current=null;draft=[];admins=[];changed=false;busy=false;openMember=null;availableDates=[];datesBusy=false;datesRequest++;
    $("resultsDate").replaceChildren(el("option","Select archived event date",{value:""}));
    ["allocationSection","archiveSection","weeklySection","memberSection","adminSection","accountSection"].forEach(id=>show(id,false));
    ["weeklyRows","memberRows","memberHead","memberDetail","versionOutput","cvcHistoryList"].forEach(id=>$(id).replaceChildren());
    $("adminSelect").replaceChildren(el("option","New administrator",{value:""}));
    $("adminForm").reset();$("passwordForm").reset();$("gatePasswordForm").reset();
    // Do not retain the previous user's allocation or private information on sign-out.
    players=[];renderTable();$("bulkInput").value="";$("username").value="";$("bonus").value="";
    ["weeklyStatus","memberStatus","adminStatus","cvcArchiveStatus","historyActionStatus","accountIdentity"].forEach(id=>status(id,""));
  }
  window.cvcReset=clearPrivate;
  window.cvcActivate=a=>{
    access=a;
    show("allocationSection",has("allocation"));
    show("archiveSection",has("archiveView"));
    show("archiveUploadControls",has("archiveUpload")&&has("allocation"));
    show("weeklySection",has("resultsView"));
    show("memberSection",has("resultsView"));
    show("adminSection",a.owner===true);
    show("accountSection",true);
    status("accountIdentity",a.email+(a.owner?" — Owner":" — Administrator"));
    renderWeekly();
    if(has("resultsView"))refreshDates();
  };
  // The date input for the existing export is retained; the archive upload button
  // is the only control that needs its own permission.
  const uploadControls=$("archiveUploadControls");
  const uploadButton=uploadControls.querySelector("button");
  uploadControls.id="archiveDateControls";
  uploadButton.id="archiveUploadControls";
  for(const section of document.querySelectorAll("details.player-manager")){
    const b=el("button","Collapse section",{type:"button",className:"cvc-collapse"});
    b.onclick=()=>{section.open=false;section.querySelector("summary").scrollIntoView({block:"nearest"});};
    section.append(b);
  }
  function mayEdit(){return access?.lockedResults===true && has("resultsView") && !!current && !busy && (current.finalized===true?has("resultsEdit"):has("resultsRecord"));}
  function blank(name="",assigned=0){return {name,assigned,played:null,notice:"Unknown",assist:"Unknown",available:null,notes:""};}
  function cleanRow(r){return {name:r.name,assigned:r.assigned,played:r.played??null,notice:r.notice||"Unknown",assist:r.assist||"Unknown",available:r.available??null,notes:r.notes||""};}
  function lockedRow(row){return !!current?.lockedNames?.has(row.name.toLowerCase()) && row.name!=="";}
  function manualBaseline(){return !!current?.legacy&&!current.version;}
  function renderWeekly(){
    const body=$("weeklyRows");body.replaceChildren();
    const edit=mayEdit();
    show("importAllocation",manualBaseline()&&edit&&has("allocation"));
    $("importAllocation").disabled=!edit||!has("allocation");
    show("addResult",edit);$("addResult").disabled=!edit;
    show("saveDraft",edit&&!current?.finalized);$("saveDraft").disabled=!edit||!!current?.finalized;
    show("finalizeResults",edit);$("finalizeResults").disabled=!edit;
    show("weeklyActions",edit);
    $("resultsDate").disabled=busy||datesBusy;
    $("refreshResultsDates").disabled=busy||datesBusy;
    show("versions",!!(access?.owner===true&&current?.version));
    for(const row of draft){
      const tr=el("tr",null);body.append(tr);
      const locked=lockedRow(row);
      td(tr,edit&&!locked?input("text",row.name,v=>row.name=v):row.name);
      let assigned=row.assigned,played=row.played;
      if(edit&&manualBaseline()&&!locked){
        assigned=input("number",row.assigned,v=>{row.assigned=v===""?null:Number(v);calc();});
        assigned.min=0;assigned.max=100;assigned.step=1;
      }
      if(edit){
        played=input("number",row.played,v=>{row.played=v===""?null:Number(v);calc();});
        played.min=0;played.max=100;played.step=1;
      }
      td(tr,assigned);td(tr,played);
      const extra=td(tr,"—","cvc-positive"),missed=td(tr,"—","cvc-negative");
      function calc(){extra.textContent=row.played===null||row.assigned===null?"—":Math.max(0,row.played-row.assigned);missed.textContent=row.played===null||row.assigned===null?"—":Math.max(0,row.assigned-row.played);}
      calc();
      td(tr,edit?select(notice,row.notice,v=>row.notice=v):row.notice);
      let available=row.available;
      if(edit){available=input("number",row.available,v=>row.available=v===""?null:Number(v));available.min=0;available.max=100;available.step=1;}
      td(tr,available);
      td(tr,edit?select(assist,row.assist,v=>row.assist=v):row.assist);
      if(edit){
        const notes=el("textarea",null,{value:row.notes,maxLength:2000});notes.oninput=()=>{row.notes=notes.value;changed=true;};td(tr,notes);
        if(!locked){
          const remove=el("button","Remove",{type:"button"});remove.onclick=()=>{if(!mayEdit()||lockedRow(row))return;draft=draft.filter(x=>x!==row);changed=true;renderWeekly();};td(tr,remove);
        }else td(tr,"");
      }else td(tr,row.notes);
    }
  }
  async function loadEvents(){
    const g=epoch;const result=await request("resultsList");if(g!==epoch)throw new Error("Session changed.");
    events=result.events;return events;
  }
  async function refreshDates(){
    if(!has("resultsView"))return;
    const g=epoch, ticket=++datesRequest;datesBusy=true;
    $("resultsDate").disabled=true;$("refreshResultsDates").disabled=true;
    if(!current)status("weeklyStatus","Loading archived event dates...");
    try{
      const result=await request("resultsDates");
      if(g!==epoch||ticket!==datesRequest)return;
      availableDates=result.dates;
      const dropdown=$("resultsDate"),selected=current?.date||"";
      dropdown.replaceChildren(el("option","Select archived event date",{value:""}));
      for(const d of availableDates){
        const label=d.date+(d.results?" — saved results":d.allocation?"":" — JPG only");
        dropdown.append(el("option",label,{value:d.date}));
      }
      // A refresh is not a navigation action; never replace a user's unsaved rows.
      if(selected&&!availableDates.some(d=>d.date===selected))dropdown.append(el("option",selected+" — no longer archived",{value:selected}));
      dropdown.value=selected;
      if(!current)status("weeklyStatus",availableDates.length?"Choose an archived event date.":"No archived events yet. Save an allocation first.");
    }catch(e){if(g===epoch&&ticket===datesRequest)status("weeklyStatus","Could not load archived dates: "+e.message);}
    finally{if(g===epoch&&ticket===datesRequest){datesBusy=false;$("resultsDate").disabled=busy;$("refreshResultsDates").disabled=busy;}}
  }
  window.cvcArchiveChanged=refreshDates;
  $("refreshResultsDates").onclick=refreshDates;
  $("resultsDate").onchange=async()=>{
    const date=$("resultsDate").value,old=current?.date||"";
    if(changed&&!confirm("Discard unsaved changes?")){$("resultsDate").value=old;return;}
    if(!date){
      current=null;draft=[];changed=false;$("versionOutput").replaceChildren();renderWeekly();
      status("weeklyStatus","Choose an archived event date.");return;
    }
    const g=epoch;busy=true;renderWeekly();status("weeklyStatus","Loading...");
    try{
      await loadEvents();if(g!==epoch)return;
      const found=events.find(e=>e.date===date);
      const result=await request("resultsAllocation",{date});if(g!==epoch)return;
      const allocation=result.allocation;
      const savedRows=(found?.rows||[]).map(cleanRow);
      const baseline=allocation?allocation.rows:(found?.rows||[]);
      const lockedNames=new Set(baseline.map(r=>r.name.toLowerCase()));
      let integrityWarning=false;
      let rows=savedRows;
      if(allocation){
        rows=allocation.rows.map(r=>{
          const prior=savedRows.find(x=>x.name.toLowerCase()===r.name.toLowerCase());
          if(found&&(!prior||prior.assigned!==r.assigned||prior.name!==r.name))integrityWarning=true;
          return prior?{...prior,name:r.name,assigned:r.assigned}:blank(r.name,r.assigned);
        });
        for(const r of savedRows.filter(r=>!lockedNames.has(r.name.toLowerCase()))){
          if(r.assigned!==0)integrityWarning=true;
          rows.push({...r,assigned:0});
        }
      }
      current={...(found||{date,version:0,finalized:false}),rows,legacy:!allocation,lockedNames};
      draft=rows.map(cleanRow);changed=false;
      $("resultsDate").value=date;$("versionOutput").replaceChildren();
      const label=found?date+" — "+(found.finalized?"Finalized":"Draft")+" — saved "+new Date(found.savedAt).toLocaleString()+" by "+found.savedBy:
        date+(current.legacy?" — JPG-only archive; add accounts or import the matching allocation.":" — Allocation loaded. Enter actual games after the event.");
      status("weeklyStatus",label+(integrityWarning?" — Saved assignments differed from the archive; archived values shown. Saved history changes only after an authorized correction.":"")+
        (access?.lockedResults!==true?" — Saving disabled: deploy the updated CVC backend.":!has("resultsRecord")&&!has("resultsEdit")?" — Read-only.":""));
    }catch(e){if(g===epoch){$("resultsDate").value=old;status("weeklyStatus",e.message);}}
    finally{if(g===epoch){busy=false;renderWeekly();}}
  };
  $("importAllocation").onclick=()=>{
    if(!mayEdit()||!has("allocation")||!manualBaseline())return;
    if($("cvcEventDate").value!==current.date){status("weeklyStatus","Set Game Allocation to the matching historical date before importing.");return;}
    const source=getExportRows();
    if(!source.length){status("weeklyStatus","No allocation rows to import.");return;}
    if(source.some(r=>!Number.isInteger(Number(r.games))||Number(r.games)<0)){status("weeklyStatus","Enter valid assigned games in the allocation first.");return;}
    // Merge existing records rather than erase played games and notes.
    for(const r of source){
      const old=draft.find(x=>x.name.trim().toLowerCase()===r.name.toLowerCase());
      if(old)old.assigned=Number(r.games);else {
        draft.push(blank(r.name,Number(r.games)));
      }
    }
    changed=true;renderWeekly();status("weeklyStatus","Allocation imported for "+current.date+". Enter actual games after the event.");
  };
  $("addResult").onclick=()=>{if(mayEdit()){draft.push(blank());changed=true;renderWeekly();}};
  async function save(finalized){
    if(!mayEdit())return;
    if($("resultsDate").value!==current.date){status("weeklyStatus","Date changed. Load the selected date before saving.");return;}
    if(!draft.length){status("weeklyStatus","Add at least one account.");return;}
    const rows=draft.map(r=>({...cleanRow(r),name:r.name.trim()}));
    if(rows.some(r=>!r.name||!Number.isInteger(r.assigned)||r.assigned<0||r.assigned>100||(r.played!==null&&(!Number.isInteger(r.played)||r.played<0||r.played>100)))){status("weeklyStatus","Enter account names and valid whole-number game counts.");return;}
    if(finalized&&rows.some(r=>r.played===null)){status("weeklyStatus","Enter actual games for all accounts, including zero where appropriate.");return;}
    if(new Set(rows.map(r=>r.name.toLowerCase())).size!==rows.length){status("weeklyStatus","Each account can appear only once per week.");return;}
    let reason="";
    if(current.finalized){reason=prompt("Reason for correcting finalized results:","");if(!reason?.trim())return;}
    else if(finalized&&!confirm("Finalize this event? It will be included in permanent member statistics."))return;
    const g=epoch;busy=true;renderWeekly();status("weeklyStatus","Saving...");
    try{
      const result=await request("resultsSaveLocked",{event:JSON.stringify({date:current.date,version:current.version,finalized,rows,reason})});
      if(g!==epoch)return;
      const lockedNames=current.legacy?new Set(result.event.rows.map(r=>r.name.toLowerCase())):current.lockedNames;
      current={...result.event,legacy:current.legacy,lockedNames};draft=current.rows.map(cleanRow);changed=false;
      events=[current,...events.filter(e=>e.date!==current.date)];
      status("weeklyStatus",current.date+" — "+(current.finalized?"Finalized":"Draft")+" saved successfully.");renderMembers();await refreshDates();
    }catch(e){if(g===epoch)status("weeklyStatus",e.message);}
    finally{if(g===epoch){busy=false;renderWeekly();}}
  }
  $("saveDraft").onclick=()=>save(false);$("finalizeResults").onclick=()=>save(true);
  const extra=r=>Math.max(0,r.played-r.assigned), missed=r=>Math.max(0,r.assigned-r.played);
  function detailsTable(records){
    const wrap=el("div",null,{className:"cvc-scroll"}),table=el("table",null),head=el("thead",null),tr=el("tr",null);
    ["Date","Account","Assigned","Played","Extra","Missed","Notification","Entries available","Assistance","Notes"].forEach(x=>tr.append(el("th",x)));head.append(tr);table.append(head);const b=el("tbody",null);table.append(b);
    for(const {date,row:r} of records){const t=el("tr",null);[date,r.name,r.assigned,r.played,r.played===null?"—":extra(r),r.played===null?"—":missed(r),r.notice,r.available,r.assist,r.notes].forEach(x=>td(t,x));b.append(t);}
    wrap.append(table);return wrap;
  }
  $("versions").onclick=async()=>{
    if(access?.owner!==true||!current?.version)return;
    const g=epoch,date=current.date;const out=$("versionOutput");out.textContent="Loading saved copies...";
    try{
      const result=await request("resultsVersions",{date});if(g!==epoch||current?.date!==date)return;out.replaceChildren();
      for(const event of result.events){
        const d=el("details",null);d.append(el("summary",new Date(event.savedAt).toLocaleString()+" — "+event.savedBy+" — "+(event.finalized?"Finalized":"Draft")+(event.reason?" — "+event.reason:"")));
        d.append(detailsTable(event.rows.map(row=>({date:event.date,row}))));out.append(d);
      }
    }catch(e){if(g===epoch)out.textContent=e.message;}
  };
  const columns=[["name","Account"],["weeks","Weeks"],["assigned","Assigned"],["played","Played"],["extra","Extra"],["missed","Missed"],["advance","Advance notice"],["late","Late notice"],["ghost","No notice"],["unknown","Notice unknown"],["helped","Helped"],["failed","Failed to help"],["excused","Excused"]];
  function aggregate(){
    const map=new Map();
    for(const event of events.filter(e=>e.finalized))for(const row of event.rows){
      const label=row.name,key=label.toLowerCase();
      if(!map.has(key))map.set(key,{key,name:label,dates:new Set(),assigned:0,played:0,extra:0,missed:0,advance:0,late:0,ghost:0,unknown:0,helped:0,failed:0,excused:0,records:[]});
      const m=map.get(key);m.dates.add(event.date);m.assigned+=row.assigned;m.played+=row.played;m.extra+=extra(row);m.missed+=missed(row);
      if(missed(row)>0){if(row.notice==="Advance notice")m.advance++;else if(row.notice==="Late notice")m.late++;else if(row.notice==="No notice")m.ghost++;else m.unknown++;}
      if(row.assist==="Helped")m.helped++;else if(["Declined","No response"].includes(row.assist)&&row.available>0)m.failed++;else if(row.assist==="Unavailable / excused")m.excused++;
      m.records.push({date:event.date,row});
    }
    return [...map.values()].map(m=>({...m,weeks:m.dates.size}));
  }
  function renderMembers(){
    if(!has("resultsView"))return;
    const list=aggregate(), search=$("memberSearch").value.trim().toLowerCase();
    const head=$("memberHead"), body=$("memberRows"), detail=$("memberDetail");head.replaceChildren();body.replaceChildren();detail.replaceChildren();
    const tr=el("tr",null);head.append(tr);
    for(const [key,label] of columns){
      const th=el("th",null),b=el("button",label+(sortKey===key?(sortDir===1?" ↑":" ↓"):""),{type:"button",className:"cvc-sort"});
      b.onclick=()=>{sortDir=sortKey===key?-sortDir:(key==="name"?1:-1);sortKey=key;renderMembers();};th.append(b);tr.append(th);
    }
    list.filter(m=>!search||m.name.toLowerCase().includes(search))
      .sort((a,b)=>sortDir*(sortKey==="name"?a.name.localeCompare(b.name):a[sortKey]-b[sortKey]))
      .forEach(m=>{
        const t=el("tr",null),b=el("button",m.name,{type:"button"});b.onclick=()=>{openMember=openMember===m.key?null:m.key;renderMembers();};td(t,b);
        columns.slice(1).forEach(([k])=>td(t,m[k],m[k]>0?(["missed","ghost","failed"].includes(k)?"cvc-negative":k==="extra"?"cvc-positive":""):""));body.append(t);
        if(openMember===m.key){detail.append(el("h3",m.name+" — Weekly History"));detail.append(detailsTable(m.records.sort((a,b)=>b.date.localeCompare(a.date))));}
      });
    status("memberStatus",events.filter(e=>e.finalized).length+" finalized events. Assistance failures count only Declined / No response with available entries recorded.");
  }
  $("refreshMembers").onclick=async()=>{const g=epoch;status("memberStatus","Loading...");try{await loadEvents();if(g===epoch)renderMembers();}catch(e){if(g===epoch)status("memberStatus",e.message);}};
  $("memberSearch").oninput=renderMembers;
  const permBox=$("adminPermissions");
  for(const [id,label] of Object.entries(permissionLabels)){
    const l=el("label",null),cb=el("input",null,{type:"checkbox",id:"perm_"+id});l.append(cb,document.createTextNode(label));permBox.append(l);
  }
  function selectAdmin(){
    const a=admins.find(x=>x.uid===$("adminSelect").value);
    $("adminUid").value=a?.uid||"";$("adminUid").readOnly=!!a;$("adminLabel").value=a?.label||"";
    $("adminEnabled").checked=a?a.enabled:true;$("adminForce").checked=!a;
    for(const key of Object.keys(permissionLabels))$("perm_"+key).checked=a?a.permissions.includes(key):["archiveView","resultsView"].includes(key);
  }
  $("adminSelect").onchange=selectAdmin;
  async function loadAdmins(selected=""){
    const g=epoch;const result=await request("adminsList");if(g!==epoch)return;
    admins=result.admins.sort((a,b)=>a.label.localeCompare(b.label));
    $("adminSelect").replaceChildren(el("option","New administrator",{value:""}));
    for(const a of admins)$("adminSelect").append(el("option",a.label+(a.enabled?"":" (disabled)"),{value:a.uid}));
    $("adminSelect").value=selected;selectAdmin();
  }
  $("loadAdmins").onclick=async()=>{try{await loadAdmins();status("adminStatus","Accounts loaded.");}catch(e){status("adminStatus",e.message);}};
  $("adminForm").onsubmit=async e=>{
    e.preventDefault();const g=epoch,button=e.currentTarget.querySelector("button[type=submit]");button.disabled=true;
    try{
      const a={uid:$("adminUid").value.trim(),label:$("adminLabel").value.trim(),enabled:$("adminEnabled").checked,forceChange:$("adminForce").checked,permissions:Object.keys(permissionLabels).filter(k=>$("perm_"+k).checked)};
      await request("adminSave",{admin:JSON.stringify(a)});if(g!==epoch)return;
      await loadAdmins(a.uid);if(g===epoch)status("adminStatus","Administrator saved.");
    }catch(e){if(g===epoch)status("adminStatus",e.message);}finally{button.disabled=false;}
  };
  selectAdmin();
  window.addEventListener("beforeunload",e=>{if(changed){e.preventDefault();e.returnValue="";}});
})();
