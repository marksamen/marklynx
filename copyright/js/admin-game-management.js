import {generateAllRecoveryFiles} from "./recovery-generator.js?v=4840d6d3";
let auth = null;
let verifyProdDatabaseIdentity = null;

const SUPABASE_PROD_URL="https://igmunmyxaskizltdvvti.supabase.co";
const SUPABASE_PROD_PUBLISHABLE_KEY="sb_publishable_FwiOj7IyowVx1pvzwXx-Rw_QN_QFRdE";
let completionTypeOptions=[];
export async function loadCompletionTypeOptions(){
  const response=await fetch(`${SUPABASE_PROD_URL}/rest/v1/completion_types?select=id,value,sort_order&order=value.asc`,{headers:{apikey:SUPABASE_PROD_PUBLISHABLE_KEY},cache:"no-store"});
  if(!response.ok)throw new Error(`Completion Types: Supabase PROD HTTP ${response.status}`);
  const rows=await response.json();
  if(!Array.isArray(rows))throw new Error("Invalid Completion Type options");
  completionTypeOptions=rows;
  const select=document.getElementById("gdCompletionType"),current=select.value;
  select.replaceChildren(new Option("None — optional",""),...rows.map(row=>new Option(String(row.value),String(row.value))));
  if(current&&rows.some(row=>row.value===current))select.value=current;
}


let textGuideOptions=[];
let genreOptions=[];

export async function loadGenreOptions(){
  const response=await fetch(`${SUPABASE_PROD_URL}/rest/v1/genre_options?select=id,value,sort_order&order=sort_order.asc,value.asc`,{
    headers:{"apikey":SUPABASE_PROD_PUBLISHABLE_KEY},cache:"no-store"
  });
  if(!response.ok) throw new Error(`Genres: Supabase PROD returned HTTP ${response.status}.`);
  const rows=await response.json();
  if(!Array.isArray(rows)) throw new Error("Supabase PROD returned an invalid Genre payload.");
  genreOptions=rows;
  const current=getChoices("gdTypeChoices");
  buildChoices("gdTypeChoices",genreOptions.map(row=>String(row.value||"").trim()).filter(Boolean));
  setChoices("gdTypeChoices",current);
}


export async function loadTextGuideOptions(){
  const response=await fetch(`${SUPABASE_PROD_URL}/rest/v1/text_guide_options?select=id,value,sort_order&order=sort_order.asc,value.asc`,{
    headers:{"apikey":SUPABASE_PROD_PUBLISHABLE_KEY},cache:"no-store"
  });
  if(!response.ok) throw new Error(`Text Guides: Supabase PROD returned HTTP ${response.status}.`);
  const rows=await response.json();
  if(!Array.isArray(rows)) throw new Error("Supabase PROD returned an invalid Text Guide payload.");
  textGuideOptions=rows;
  const select=document.getElementById("gdTextGuide");
  const current=select.value;
  select.innerHTML='<option value="">Select Text Guide…</option>';
  for(const row of textGuideOptions){
    const value=String(row.value||"").trim(); if(!value) continue;
    const option=document.createElement("option"); option.value=value; option.textContent=value; select.appendChild(option);
  }
  if(current && [...select.options].some(option=>option.value===current)) select.value=current;
}

const GAME_EXPORT_FIELDS=["id","n","p","g","t","completion_type","ty","tx","q","df","u","v","pl","kinect","adult","testContent","always_show_recent","developer_1","developer_2","developer_3","developer_4","developer_5","publisher_1","publisher_2","publisher_3"];

let resultYesAction=null;
let providedDeveloperCompanies=[];
let providedDeveloperByGame=new Map();
let providedDeveloperRefreshGeneration=0;
let qualityBadges=[];

let platformOptions=[];
export async function loadPlatformOptions(){
  const response=await fetch(`${SUPABASE_PROD_URL}/rest/v1/platform_options?select=id,value,sort_order&order=sort_order.asc,value.asc`,{
    headers:{"apikey":SUPABASE_PROD_PUBLISHABLE_KEY},cache:"no-store"
  });
  if(!response.ok) throw new Error(`Platforms: Supabase PROD returned HTTP ${response.status}.`);
  const rows=await response.json();
  if(!Array.isArray(rows)) throw new Error("Supabase PROD returned an invalid Platform payload.");
  platformOptions=rows;
  const current=getChoices("gdPlatformChoices");
  buildChoices("gdPlatformChoices",platformOptions.map(row=>String(row.value||"").trim()).filter(Boolean));
  setChoices("gdPlatformChoices",current);
}

export async function loadQualityBadges(){
  const response=await fetch(`${SUPABASE_PROD_URL}/rest/v1/quality_badges?select=code,display_name,sort_order&order=sort_order.asc`,{
    headers:{"apikey":SUPABASE_PROD_PUBLISHABLE_KEY},
    cache:"no-store"
  });
  if(!response.ok) throw new Error(`Quality badges: Supabase PROD returned HTTP ${response.status}.`);
  const rows=await response.json();
  if(!Array.isArray(rows)) throw new Error("Supabase PROD returned an invalid quality badge payload.");
  qualityBadges=rows;
  const select=document.getElementById("gdQuality");
  const current=select.value;
  select.innerHTML='<option value="">Select quality…</option>';
  for(const badge of qualityBadges){
    const code=String(badge.code||"").trim();
    if(!code) continue;
    const option=document.createElement("option");
    option.value=code;
    option.textContent=String(badge.display_name||code).trim()||code;
    select.appendChild(option);
  }
  if(current && [...select.options].some(option=>option.value===current)) select.value=current;
}


async function callGamesAdmin(action,payload={}){
  const user=auth?.currentUser;
  if(!user) throw new Error("Admin authentication is required.");
  const firebaseToken=await user.getIdToken();
  const response=await fetch(`${SUPABASE_PROD_URL}/functions/v1/games-admin`,{
    method:"POST",
    headers:{"Authorization":`Bearer ${firebaseToken}`,"Content-Type":"application/json"},
    body:JSON.stringify({action,...payload})
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(result.error || `Supabase PROD returned HTTP ${response.status}.`);
  return result;
}

async function loadProvidedDeveloperAdminData(){
  // Multiple Admin refresh triggers can overlap (save notification + modal close).
  // Build each refresh in local state and only let the newest refresh commit its result.
  const refreshGeneration=++providedDeveloperRefreshGeneration;
  const companyResult=await callGamesAdmin("list-companies");
  const nextCompanies=(Array.isArray(companyResult.companies)?companyResult.companies:[])
    .filter(company=>["ACTIVE_RELATIONSHIP","DO_NOT_CONTACT"].includes(String(company.relationship_status)))
    .sort((a,b)=>String(a.official_name||"").localeCompare(String(b.official_name||""),undefined,{sensitivity:"base"}));

  const nextByGame=new Map();
  for(const company of nextCompanies){
    const providedResult=await callGamesAdmin("list-provided-games",{id:Number(company.id)});
    for(const game of (Array.isArray(providedResult.games)?providedResult.games:[])){
      nextByGame.set(Number(game.id),Number(company.id));
    }
  }

  if(refreshGeneration!==providedDeveloperRefreshGeneration) return false;
  providedDeveloperCompanies=nextCompanies;
  providedDeveloperByGame=nextByGame;

  const select=document.getElementById("gdProvidedByDeveloper");
  const current=select.value;
  select.innerHTML='<option value="">None</option>';
  for(const company of providedDeveloperCompanies){
    const option=document.createElement("option");
    option.value=String(company.id);
    option.textContent=company.official_name;
    select.appendChild(option);
  }
  if(current && [...select.options].some(option=>option.value===current)) select.value=current;
  const currentGame=selectedGame();
  if(currentGame) setProvidedDeveloperForGame(currentGame.id);
  return true;
}
function setProvidedDeveloperForGame(gameId){
  const companyId=providedDeveloperByGame.get(Number(gameId));
  document.getElementById("gdProvidedByDeveloper").value=companyId?String(companyId):"";
}
function providedDeveloperCompanyId(){
  const value=document.getElementById("gdProvidedByDeveloper").value;
  return value?Number(value):null;
}

function firstEmptyRoleSelect(prefix){
  for(let i=1;i<=5;i++){
    const el=document.getElementById(`${prefix}${i}`);
    if(el && !el.value.trim()) return el;
  }
  return null;
}
function roleAlreadyContains(prefix,name){
  for(let i=1;i<=5;i++){
    const el=document.getElementById(`${prefix}${i}`);
    if(el && el.value.trim().toLowerCase()===name.trim().toLowerCase()) return true;
  }
  return false;
}
function addCompanyToRole(prefix,name){
  if(roleAlreadyContains(prefix,name)) return true;
  const target=firstEmptyRoleSelect(prefix);
  if(!target) return false;
  target.value=name;
  return true;
}
function chooseProvidedDeveloperRole(companyName){
  return new Promise(resolve=>{
    const modal=document.getElementById("gdProvidedRoleModal");
    const msg=document.getElementById("gdProvidedRoleMsg");
    const developer=document.getElementById("gdProvidedRoleDeveloper");
    const publisher=document.getElementById("gdProvidedRolePublisher");
    const both=document.getElementById("gdProvidedRoleBoth");
    if(!modal || !msg || !developer || !publisher || !both){ resolve(null); return; }
    msg.textContent=`What is ${companyName}'s role for this game?`;
    const finish=value=>{
      developer.onclick=null; publisher.onclick=null; both.onclick=null;
      modal.style.display="none";
      resolve(value);
    };
    developer.onclick=()=>finish("Developer");
    publisher.onclick=()=>finish("Publisher");
    both.onclick=()=>finish("Both");
    modal.style.display="flex";
  });
}
async function handleProvidedDeveloperSelection(){
  const select=document.getElementById("gdProvidedByDeveloper");
  const companyId=Number(select.value);
  if(!companyId) return;
  const company=providedDeveloperCompanies.find(item=>Number(item.id)===companyId);
  if(!company) return;
  const name=String(company.official_name||"").trim();
  if(!name) return;

  const hasDeveloper=roleAlreadyContains("gdDeveloper",name);
  const hasPublisher=roleAlreadyContains("gdPublisher",name);
  if(hasDeveloper || hasPublisher) return;

  const role=await chooseProvidedDeveloperRole(name);
  if(!role){ select.value=""; return; }

  if(role==="Developer" || role==="Both"){
    if(!addCompanyToRole("gdDeveloper",name)){
      showResultModal("No empty Developer field is available. Nothing was changed.",false);
      select.value="";
      return;
    }
  }
  if(role==="Publisher" || role==="Both"){
    if(!addCompanyToRole("gdPublisher",name)){
      // If Both partially populated Developer, undo only the field we just added.
      if(role==="Both"){
        for(let i=5;i>=1;i--){
          const el=document.getElementById(`gdDeveloper${i}`);
          if(el && el.value.trim().toLowerCase()===name.toLowerCase()){ el.value=""; break; }
        }
      }
      showResultModal("No empty Publisher field is available. Nothing was changed.",false);
      select.value="";
    }
  }
}
function wireProvidedDeveloperRolePrompt(){
  const select=document.getElementById("gdProvidedByDeveloper");
  if(!select || select.dataset.rolePromptWired==="1") return;
  select.dataset.rolePromptWired="1";
  select.addEventListener("change",handleProvidedDeveloperSelection);
}


function showProvidedRelationshipWarning(){
  const activeModal=document.getElementById("gameDevAddModal")?.classList.contains("open")
    ? document.getElementById("gameDevAddModal")
    : document.getElementById("gameDevEditModal");
  const card=activeModal?.querySelector(".gd-modal-card");
  if(!card) return;
  card.querySelector(".gd-validation-overlay")?.remove();
  const overlay=document.createElement("div");
  overlay.className="gd-validation-overlay";
  overlay.setAttribute("role","alertdialog");
  overlay.setAttribute("aria-modal","true");
  overlay.innerHTML=`<div class="gd-validation-card"><h2>Developer / Publisher Required</h2><p>This game is marked as “Provided by Developer.” The assigned developer or publisher cannot be removed while this option is selected. Please correct the Developer/Publisher assignment and try again.</p><div class="gd-result-actions gd-result-actions-single"><button type="button">OK</button></div></div>`;
  card.appendChild(overlay);
  const ok=overlay.querySelector("button");
  const close=()=>overlay.remove();
  ok.addEventListener("click",close,{once:true});
  ok.focus();
}

// Move focus out of a closing dialog before its controls are hidden or moved.
function releaseGameDialogFocus(modal,...returnIds){
  if(!modal.contains(document.activeElement))return;
  for(const id of returnIds){
    const target=document.getElementById(id);
    if(!target||modal.contains(target))continue;
    target.focus({preventScroll:true});
    if(!modal.contains(document.activeElement))return;
  }
  document.activeElement.blur();
}
function closeGameDevResult(){
  const modal=document.getElementById("gameDevResultModal");
  const underlyingClose=document.getElementById("gameDevDeleteModal").classList.contains("open")?"gameDevDeleteCancel":
    document.getElementById("gameDevEditModal").classList.contains("open")?"gameDevEditClose":
    document.getElementById("gameDevAddModal").classList.contains("open")?"gameDevAddClose":"gameDevList";
  releaseGameDialogFocus(modal,underlyingClose,"gameDevList");
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden","true");
  resultYesAction=null;
}
function showGameDevResult({title,message,question="",kind="success",offerRecovery=false,onYes=null}){
  const modal=document.getElementById("gameDevResultModal");
  const card=document.getElementById("gameDevResultCard");
  document.getElementById("gameDevResultTitle").textContent=title;
  document.getElementById("gameDevResultMessage").textContent=message;
  const questionEl=document.getElementById("gameDevResultQuestion");
  questionEl.textContent=question;
  questionEl.style.display=question?"block":"none";
  document.getElementById("gameDevResultRecoveryActions").style.display=offerRecovery?"grid":"none";
  document.getElementById("gameDevResultOkActions").style.display=offerRecovery?"none":"grid";
  card.classList.toggle("failure",kind==="failure");
  resultYesAction=offerRecovery?onYes:null;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden","false");
}
export function initGameManagement(deps){
  auth=deps.auth;
  verifyProdDatabaseIdentity=deps.verifyProdDatabaseIdentity;
}

export async function loadGamesProd(){
  const status=document.getElementById("gameDevStatus");
  const details=document.getElementById("gameDevDetails");
  const gameError=document.getElementById("gameDevError");
  status.textContent="Reading games from Supabase PROD…";
  details.textContent="";
  gameError.textContent="";

  try{
    const endpoint="https://igmunmyxaskizltdvvti.supabase.co/rest/v1/games?select=*&order=id.asc&limit=1000";
    const publishableKey="sb_publishable_FwiOj7IyowVx1pvzwXx-Rw_QN_QFRdE";
    const response=await fetch(endpoint,{
      headers:{"apikey":publishableKey},
      cache:"no-store"
    });
    if(!response.ok) throw new Error(`Supabase PROD returned HTTP ${response.status}.`);
    const rows=await response.json();
    if(!Array.isArray(rows)) throw new Error("Supabase PROD returned an invalid games payload.");

    const databaseIdentityVerified=await verifyProdDatabaseIdentity();

    const games=rows.map(row=>({
      ...row,
      id:String(Number(row.id)).padStart(4,"0"),
      order:Number(row.id),
      testContent:row.testContent===true || row.testContent==="true",
      always_show_recent:row.always_show_recent===true || row.always_show_recent==="true",
      adult:row.adult===true || row.adult==="true",
      kinect:row.kinect===true || row.kinect==="true"
    }));
    const first=games[0];
    const last=games[games.length-1];
    const passed=
      databaseIdentityVerified &&
      games.length>=320 &&
      first?.id==="0001" &&
      first?.n==="7 Days Of Rose" &&
      games.some(g=>g.id==="0320" && g.n==="Hole In Many");

    status.textContent=passed
      ?"PASS — Supabase PROD identity and GAMEDEV dataset verified."
      :databaseIdentityVerified
        ?"CHECK REQUIRED — Supabase PROD identity verified, but the dataset did not match the expected baseline."
        :"FAILED — database identity was not verified. GAMEDEV dataset is not trusted.";

    details.textContent=
      `Total records: ${games.length}\n`+
      `First: ${first?.id ?? "?"} — ${first?.n ?? "?"}\n`+
      `Last: ${last?.id ?? "?"} — ${last?.n ?? "?"}\n`+
      `Source: Supabase PROD`;

    status.style.color=passed?"#6dff8b":"#ffd36d";
    window.GAMEDEV_RAW=games;
    await loadProvidedDeveloperAdminData();
    await Promise.all([loadQualityBadges(),loadTextGuideOptions(),loadPlatformOptions(),loadGenreOptions(),loadCompletionTypeOptions()]);
    populateGameDev(games);
  }catch(e){
    status.textContent="FAILED — could not read Supabase PROD games.";
    status.style.color="#ff6d6d";
    gameError.textContent=e?.message || String(e);
    console.error("GAMEDEV Supabase PROD read failed:",e);
  }
}

function populateGameDev(games){
  const tools=document.getElementById("gameDevTools");
  tools.style.display="block";
  filterGameDevList();
}
function filterGameDevList(){
  const games=window.GAMEDEV_RAW||[];
  const list=document.getElementById("gameDevList");
  const search=document.getElementById("gameDevSearch");
  const previous=list.value;
  const q=(search.value||"").trim().toLowerCase();
  const filtered=!q?games:games.filter(g=>[
    g.id,g.n,g.pl,g.v
  ].some(v=>String(v??"").toLowerCase().includes(q)));
  list.innerHTML="";
  for(const g of filtered){
    const o=document.createElement("option");
    o.value=g.id;
    o.textContent=`${String(g.order ?? "?").padStart(4,"0")} — ${g.n || "(unnamed)"}${g.testContent===true?" [PRODUCTION]":""}`;
    list.appendChild(o);
  }
  if(previous && filtered.some(g=>g.id===previous)) list.value=previous;
  if(filtered.length){
    drawSelectedGame();
  }else{
    document.getElementById("gameDevWriteStatus").style.color="#ffd36d";
    document.getElementById("gameDevWriteStatus").textContent="No matching games.";
  }
}
function selectedGame(){
  const id=document.getElementById("gameDevList").value;
  return (window.GAMEDEV_RAW||[]).find(g=>g.id===id);
}
function splitMulti(v){return String(v||"").split("|").map(x=>x.trim()).filter(Boolean);}
function updateChoiceSummary(id){const checked=[...document.querySelectorAll(`#${id} input[type=checkbox]:checked`)].map(cb=>cb.value);const summary=document.getElementById(id==="gdTypeChoices"?"gdTypeSummary":"gdPlatformSummary");if(!summary)return;const noun=id==="gdTypeChoices"?"genres":"platforms";summary.textContent=checked.length?`${checked.length} selected`:`Select ${noun}…`;}
function buildChoices(id,values){const box=document.getElementById(id);box.innerHTML=values.map(v=>`<label><input type="checkbox" value="${v.replace(/&/g,"&amp;").replace(/"/g,"&quot;")}"> ${v}</label>`).join("");box.addEventListener("change",()=>updateChoiceSummary(id));updateChoiceSummary(id);}
function setChoices(id,value){const wanted=new Set(splitMulti(value));document.querySelectorAll(`#${id} input[type=checkbox]`).forEach(cb=>cb.checked=wanted.has(cb.value));updateChoiceSummary(id);}
function getChoices(id){return [...document.querySelectorAll(`#${id} input[type=checkbox]:checked`)].map(cb=>cb.value).join(" | ");}
function normalizeGamerscore(raw){const v=String(raw||"").trim();if(!v)return "";const digits=v.replace(/\s+Update$/i,"").replace(/,/g,"").replace(/G$/i,"").trim();if(!/^\d+$/.test(digits))return null;return Number(digits).toLocaleString("en-US")+"G";}
function gamerscoreValue(){const base=normalizeGamerscore(document.getElementById("gdGamerscore").value);if(!base)return base;return base+(document.getElementById("gdGamerscoreUpdate").checked?" Update":"");}
function validateGamerscore(format=false){const el=document.getElementById("gdGamerscore"),err=document.getElementById("gdGamerscoreError");const n=normalizeGamerscore(el.value);if(n===null){err.textContent="Enter numbers only, e.g. 2000. Or leave blank.";return false;}err.textContent="";if(format&&n)el.value=n;return true;}
function parseTrophyPoints(raw){
  const value=String(raw??"").trim();
  if(!value)return null;
  if(!/^\d+$/.test(value))return undefined;
  const number=Number(value);
  return Number.isInteger(number)&&number<=2147483647?number:undefined;
}
function trophyPointsValue(){return parseTrophyPoints(document.getElementById("gdTrophyPoints").value);}
function validateTrophyPoints(){
  const valid=trophyPointsValue()!==undefined;
  document.getElementById("gdTrophyPointsError").textContent=valid?"":"Enter a whole number from 0 to 2147483647, or leave blank.";
  return valid;
}
function setCompletionTime(value){const source=String(value||"").trim();const clean=source.replace(/(?:\s+Recompletion)+\s*$/i,"").trim();const m=clean.match(/^(.+?)\s+(Minutes|Hours)$/i);document.getElementById("gdTime").value=m?m[1]:clean;document.getElementById("gdTimeUnit").value=m&&/^hours$/i.test(m[2])?"Hours":"Minutes";}
function completionTimeValue(){const amount=document.getElementById("gdTime").value.trim();return amount?`${amount} ${document.getElementById("gdTimeUnit").value}`:"";}
function validateCompletionTime(addMode=false){const el=document.getElementById("gdTime"),v=el.value.trim(),unit=document.getElementById("gdTimeUnit").value,err=document.getElementById("gdTimeError");if(!v){err.textContent="";return true;}if(addMode){const m=v.match(/^(\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?))?$/);if(!m){err.textContent="Enter one number or a range such as 6-7, then choose Minutes or Hours.";return false;}const first=Number(m[1]),second=m[2]===undefined?null:Number(m[2]);if(!Number.isFinite(first)||first<=0||(second!==null&&(!Number.isFinite(second)||second<=0))){err.textContent="Completion time must be greater than 0.";return false;}if(second!==null&&second<=first){err.textContent="The end of the range must be greater than the start.";return false;}if(unit==="Minutes"&&(!Number.isInteger(first)||first<1||first>59||(second!==null&&(!Number.isInteger(second)||second<1||second>59)))){err.textContent="Minutes must be whole numbers from 1 to 59. Use Hours for 60 minutes or more.";return false;}}err.textContent="";return true;}
function setQualityValue(value){const sel=document.getElementById("gdQuality"),v=String(value||"").trim(),match=[...sel.options].find(option=>option.value.toLowerCase()===v.toLowerCase());sel.value=match?match.value:"";}
function qualityValue(){return document.getElementById("gdQuality").value;}
function setTextGuideValue(value){const sel=document.getElementById("gdTextGuide"),v=String(value||"").trim();let opt=[...sel.options].find(o=>o.value===v);if(!opt&&v){opt=new Option(v,v);opt.dataset.legacy="1";sel.add(opt);}sel.value=v;}
function parseYoutubeLink(raw){
  const value=String(raw||"").trim().replace(/\s+/g,""); if(!value)return null;
  let url; try{url=new URL(value);}catch(e){return null;}
  const host=url.hostname.toLowerCase().replace(/^www\./,"");
  if(!["youtube.com","m.youtube.com","youtu.be"].includes(host))return null;
  const list=url.searchParams.get("list");
  if(list && /^[A-Za-z0-9_-]{10,100}$/.test(list)) return {type:"playlist",id:list,url:`https://www.youtube.com/playlist?list=${list}`};
  let id="";
  if(host==="youtu.be") id=url.pathname.split("/").filter(Boolean)[0]||"";
  else if(url.pathname==="/watch") id=url.searchParams.get("v")||"";
  else {const parts=url.pathname.split("/").filter(Boolean);if(["shorts","embed","live"].includes(parts[0]))id=parts[1]||"";}
  if(/^[A-Za-z0-9_-]{11}$/.test(id)) return {type:"video",id,url:`https://www.youtube.com/watch?v=${id}`};
  return null;
}
function duplicateYoutubeGame(media,excludeId=null){
  if(!media)return null;
  return (window.GAMEDEV_RAW||[]).find(g=>{
    if(excludeId!==null && Number(g.id)===Number(excludeId))return false;
    return media.type==="video" ? String(g.v||"")===media.id : String(g.pl||"")===media.id;
  })||null;
}
function duplicateYoutubeMessage(media,game){
  const kind=media.type==="video"?"video":"playlist";
  return `This YouTube ${kind} is already assigned to ${game.id} — ${game.n}.`;
}
function validateYoutubeLink(addMode=false){
  const el=document.getElementById("gdYoutubeLink"),err=document.getElementById("gdYoutubeLinkError"); if(!el)return true;
  err.textContent=""; if(!addMode)return true;
  if(!el.value.trim()){err.textContent="YouTube Link is required.";return false;}
  if(!parseYoutubeLink(el.value)){err.textContent="Paste a valid YouTube video or playlist link.";return false;}
  return true;
}
function addFormIsValid(){return !!document.getElementById("gdName").value.trim()&&validateGamerscore(false)&&validateTrophyPoints()&&validateCompletionTime(true)&&validateYoutubeLink(true);}
function updateCreateButtonState(){const add=document.getElementById("gameDevAdd");if(!add||add.dataset.mode!=="confirm")return;add.disabled=!addFormIsValid();}
document.getElementById("gdGamerscore").addEventListener("blur",()=>{validateGamerscore(true);updateCreateButtonState();});
document.getElementById("gdGamerscore").addEventListener("input",()=>document.getElementById("gdGamerscoreError").textContent="");
document.getElementById("gdTrophyPoints").addEventListener("input",()=>{validateTrophyPoints();updateCreateButtonState();});
document.getElementById("gdTime").addEventListener("input",()=>document.getElementById("gdTimeError").textContent="");
document.getElementById("gdTime").addEventListener("input",()=>validateCompletionTime(true));
document.getElementById("gdTimeUnit").addEventListener("change",()=>validateCompletionTime(true));


document.addEventListener("click",e=>{
  document.querySelectorAll("details.multi-select[open]").forEach(d=>{
    if(!d.contains(e.target)) d.removeAttribute("open");
  });
});
["gdName","gdGamerscore","gdTime","gdYoutubeLink"].forEach(id=>{
  document.getElementById(id).addEventListener("input",()=>updateCreateButtonState());
});
document.getElementById("gdTimeUnit").addEventListener("change",()=>updateCreateButtonState());

function collapseDeveloperPublisherSections(){
  document.querySelectorAll("details.gd-collapsible").forEach(d=>d.open=false);
}

function setDeveloperPublisherFields(g={}){
  for(let i=1;i<=5;i++) document.getElementById(`gdDeveloper${i}`).value=g[`developer_${i}`]??"";
  for(let i=1;i<=3;i++) document.getElementById(`gdPublisher${i}`).value=g[`publisher_${i}`]??"";
}
function getDeveloperPublisherFields(){
  const fields={};
  for(let i=1;i<=5;i++) fields[`developer_${i}`]=document.getElementById(`gdDeveloper${i}`).value.trim()||null;
  for(let i=1;i<=3;i++) fields[`publisher_${i}`]=document.getElementById(`gdPublisher${i}`).value.trim()||null;
  return fields;
}
function validateProvidedDeveloperRelationship(){
  const companyId=providedDeveloperCompanyId();
  if(!companyId) return {ok:true};
  const company=providedDeveloperCompanies.find(item=>Number(item.id)===companyId);
  const name=String(company?.official_name||"").trim();
  if(!name) return {ok:false,message:"The selected Provided by Developer company could not be resolved."};
  if(roleAlreadyContains("gdDeveloper",name) || roleAlreadyContains("gdPublisher",name)) return {ok:true};
  return {
    ok:false,
    message:`${name} is selected as Provided by Developer and must also remain assigned as a Developer or Publisher for this game.`
  };
}
function friendlyDeveloperPublisherError(error){
  const message=error?.message||String(error);
  const prefix="Unknown developer/publisher:";
  if(!message.startsWith(prefix)) return null;
  const name=message.slice(prefix.length).trim();
  return `Cannot find “${name}” in the Developer / Publisher list. Check the spelling, or add the company first. Supabase PROD was not changed.`;
}

function drawSelectedGame(){
  const g=selectedGame(); if(!g)return;
  document.getElementById("gdId").value=g.id||"";
  document.getElementById("gdOrder").value=g.order??"";
  document.getElementById("gdName").value=g.n??"";
  document.getElementById("gdDifficulty").value=g.df??"";
  setChoices("gdTypeChoices",g.ty??"");
  document.getElementById("gdGamerscoreUpdate").checked=/\s+Update$/i.test(String(g.g||""));
  document.getElementById("gdGamerscore").value=normalizeGamerscore(g.g??"")??"";
  document.getElementById("gdTrophyPoints").value=g.tp??"";
  document.getElementById("gdTrophyPointsError").textContent="";
  setCompletionTime(g.t??"");
  document.getElementById("gdCompletionType").value=g.completion_type??"";
  setQualityValue(g.q??"");
  setTextGuideValue(g.tx??"");
  document.getElementById("gdAdult").value=g.adult===true?"true":"false";
  document.getElementById("gdKinect").value=g.kinect===true?"true":"false";
  setChoices("gdPlatformChoices",g.p??"");
  document.getElementById("gdTest").value=g.testContent===true?"true":"false";
  document.getElementById("gdAlwaysRecent").value=g.always_show_recent===true?"true":"false";
  setProvidedDeveloperForGame(g.id);
  setDeveloperPublisherFields(g);
  const mediaUrl=g.pl ? `https://www.youtube.com/playlist?list=${g.pl}` : (g.v ? `https://www.youtube.com/watch?v=${g.v}` : (g.u||""));
  document.getElementById("gdYoutubeLink").value=mediaUrl;
  document.getElementById("gdYoutubeLinkError").textContent="";
  document.getElementById("gdRaw").value=JSON.stringify(g);
  document.getElementById("gameDevWriteStatus").textContent="";
}

function nextGameDevIdentity(){
  const games=window.GAMEDEV_RAW||[];
  const maxOrder=games.reduce((m,g)=>Number.isInteger(Number(g.order))?Math.max(m,Number(g.order)):m,0);
  const usedIds=new Set(games.filter(g=>/^\d+$/.test(g.id||"")).map(g=>Number(g.id)));
  let nextId=1;
  while(usedIds.has(nextId)) nextId++;
  return {id:String(nextId).padStart(4,"0"),order:maxOrder+1};
}
const gameDevFormHome=document.createComment("gameDevForm home");
const gameDevActionsHome=document.createComment("gameDevActions home");
document.getElementById("gameDevForm").before(gameDevFormHome);
document.getElementById("gameDevActions").before(gameDevActionsHome);
function openEditModal(){
  const g=selectedGame(); if(!g)return;
  collapseDeveloperPublisherSections();
  drawSelectedGame();
  document.getElementById("gameDevEditTitle").textContent=`Edit ${g.id} — ${g.n||"(unnamed)"}`;
  document.getElementById("gameDevEditMount").append(document.getElementById("gameDevForm"),document.getElementById("gameDevActions"));
  document.getElementById("gameDevAdd").style.display="none";
  document.getElementById("gameDevCancel").style.display="none";
  document.getElementById("gameDevSave").style.display="block";
  document.getElementById("gameDevDelete").style.display="block";
  document.getElementById("gameDevReload").style.display="none";
  document.getElementById("gameDevEditModal").classList.add("open");
  document.getElementById("gameDevEditModal").setAttribute("aria-hidden","false");
  document.body.style.overflow="hidden";
}
function closeEditModal(){
  releaseGameDialogFocus(document.getElementById("gameDevEditModal"),"gameDevEditLauncher","gameDevList");
  gameDevFormHome.after(document.getElementById("gameDevForm"));
  gameDevActionsHome.after(document.getElementById("gameDevActions"));
  document.getElementById("gameDevAdd").style.display="block";
  document.getElementById("gameDevEditModal").classList.remove("open");
  document.getElementById("gameDevEditModal").setAttribute("aria-hidden","true");
  document.body.style.overflow="";
  document.querySelectorAll(".multi-select").forEach(d=>d.open=false);
}
let pendingDeleteGame=null;
function openDeleteConfirm(){
  const g=selectedGame(); if(!g)return;
  pendingDeleteGame={id:g.id,n:g.n||"(unnamed)"};
  document.getElementById("gameDevDeleteTarget").textContent=`${pendingDeleteGame.id} — ${pendingDeleteGame.n}`;
  document.getElementById("gameDevDeleteModal").classList.add("open");
  document.getElementById("gameDevDeleteModal").setAttribute("aria-hidden","false");
}
function closeDeleteConfirm(){
  releaseGameDialogFocus(document.getElementById("gameDevDeleteModal"),"gameDevDelete","gameDevEditClose","gameDevList");
  pendingDeleteGame=null;
  document.getElementById("gameDevDeleteModal").classList.remove("open");
  document.getElementById("gameDevDeleteModal").setAttribute("aria-hidden","true");
}
function openAddModal(){
  collapseDeveloperPublisherSections();
  const mount=document.getElementById("gameDevAddMount");
  mount.append(document.getElementById("gameDevForm"),document.getElementById("gameDevActions"));
  document.getElementById("gameDevAddModal").classList.add("open");
  document.getElementById("gameDevAddModal").setAttribute("aria-hidden","false");
  document.body.style.overflow="hidden";
}
function closeAddModal(){
  releaseGameDialogFocus(document.getElementById("gameDevAddModal"),"gameDevAddLauncher","gameDevList");
  gameDevFormHome.after(document.getElementById("gameDevForm"));
  gameDevActionsHome.after(document.getElementById("gameDevActions"));
  document.getElementById("gameDevAddModal").classList.remove("open");
  document.getElementById("gameDevAddModal").setAttribute("aria-hidden","true");
  document.body.style.overflow="";
  document.querySelectorAll(".multi-select").forEach(d=>d.open=false);
}
function beginAddGame(){
  const next=nextGameDevIdentity();
  openAddModal();
  document.getElementById("gdId").value=next.id;
  document.getElementById("gdOrder").value=next.order;
  document.getElementById("gdName").value="";
  document.getElementById("gdDifficulty").value="";
  setChoices("gdTypeChoices","");
  document.getElementById("gdGamerscore").value="";
  document.getElementById("gdTrophyPoints").value="";
  document.getElementById("gdTrophyPointsError").textContent="";
  document.getElementById("gdGamerscoreUpdate").checked=false;
  document.getElementById("gdCompletionType").value="";
  document.getElementById("gdGamerscoreError").textContent="";
  document.getElementById("gdTime").value="";
  document.getElementById("gdTimeUnit").value="Minutes";
  document.getElementById("gdTimeError").textContent="";
  setQualityValue("");
  setTextGuideValue("No");
  document.getElementById("gdAdult").value="false";
  document.getElementById("gdKinect").value="false";
  document.getElementById("gdYoutubeLink").value="";
  document.getElementById("gdYoutubeLinkError").textContent="";
  setChoices("gdPlatformChoices","");
  document.getElementById("gdTest").value="false";
  document.getElementById("gdAlwaysRecent").value="false";
  document.getElementById("gdProvidedByDeveloper").value="";
  setDeveloperPublisherFields({});
  document.getElementById("gdRaw").value="NEW games record";
  document.getElementById("gameDevSave").style.display="none";
  document.getElementById("gameDevDelete").style.display="none";
  document.getElementById("gameDevReload").style.display="none";
  const status=document.getElementById("gameDevWriteStatus");
  status.style.color="#ffd36d";
  status.textContent=`NEW RECORD — ${next.id}. Test Content defaults to true. Nothing is written until Create New Game is clicked.`;
  document.getElementById("gameDevAdd").dataset.mode="confirm";
  document.getElementById("gameDevAdd").textContent="Create New Game";
  document.getElementById("gameDevCancel").style.display="block";  updateCreateButtonState();
}
function cancelAddMode(){
  closeAddModal();
  const add=document.getElementById("gameDevAdd"); add.disabled=false;
  add.dataset.mode="";
  add.textContent="Add New Game";
  document.getElementById("gameDevSave").style.display="block";
  document.getElementById("gameDevDelete").style.display="block";
  document.getElementById("gameDevReload").style.display="block";
  document.getElementById("gameDevCancel").style.display="none";
}
async function createGameDev(){
  const writeStatus=document.getElementById("gameDevWriteStatus");
  const id=document.getElementById("gdId").value.trim();
  const order=Number(document.getElementById("gdOrder").value);
  const name=document.getElementById("gdName").value.trim();
  if(!/^\d{4}$/.test(id)){writeStatus.style.color="#ff6d6d";writeStatus.textContent="New ID must be four digits.";return;}
  if(!Number.isInteger(order)){writeStatus.style.color="#ff6d6d";writeStatus.textContent="Order must be an integer.";return;}
  if(!name){writeStatus.style.color="#ff6d6d";writeStatus.textContent="Name is required.";return;}
  if((window.GAMEDEV_RAW||[]).some(g=>g.id===id)){writeStatus.style.color="#ff6d6d";writeStatus.textContent=`CREATE BLOCKED — ${id} already exists.`;return;}
  if((window.GAMEDEV_RAW||[]).some(g=>Number(g.order)===order)){writeStatus.style.color="#ff6d6d";writeStatus.textContent=`CREATE BLOCKED — order ${order} already exists.`;return;}
  if(!validateGamerscore(true)||!validateTrophyPoints()||!validateCompletionTime(true)||!validateYoutubeLink(true)){writeStatus.style.color="#ff6d6d";writeStatus.textContent="CREATE BLOCKED — fix the highlighted field(s).";updateCreateButtonState();return;}
  const providedRelationshipValidation=validateProvidedDeveloperRelationship();
  if(!providedRelationshipValidation.ok){writeStatus.style.color="#ff6d6d";writeStatus.textContent=`CREATE BLOCKED — ${providedRelationshipValidation.message}`;showProvidedRelationshipWarning();return;}
  const record={
    order, n:name,
    p:getChoices("gdPlatformChoices"),
    ty:getChoices("gdTypeChoices"),
    tx:document.getElementById("gdTextGuide").value,
    completion_type:document.getElementById("gdCompletionType").value||null,
    df:document.getElementById("gdDifficulty").value.trim(),
    testContent:document.getElementById("gdTest").value==="true",
    always_show_recent:document.getElementById("gdAlwaysRecent").value==="true"
  };
  const gs=gamerscoreValue(); if(gs) record.g=gs;
  const ct=completionTimeValue(); if(ct) record.t=ct;
  const qv=qualityValue(); if(qv) record.q=qv;
  const media=parseYoutubeLink(document.getElementById("gdYoutubeLink").value);
  if(!media){writeStatus.style.color="#ff6d6d";writeStatus.textContent="CREATE BLOCKED — paste a valid YouTube video or playlist link.";updateCreateButtonState();return;}
  const duplicateMediaGame=duplicateYoutubeGame(media);
  if(duplicateMediaGame){
    const message=duplicateYoutubeMessage(media,duplicateMediaGame);
    document.getElementById("gdYoutubeLinkError").textContent=message;
    writeStatus.style.color="#ff6d6d";writeStatus.textContent=`CREATE BLOCKED — ${message}`;
    return;
  }
  if(media.type==="playlist")record.pl=media.id;else record.v=media.id;
  record.u=media.url;
  if(document.getElementById("gdAdult").value==="true") record.adult=true;
  if(document.getElementById("gdKinect").value==="true") record.kinect=true;
  writeStatus.style.color="#ffd36d";writeStatus.textContent=`Creating ${id} in Supabase PROD…`;
  try{
    const user=auth.currentUser;
    if(!user) throw new Error("Admin authentication is required.");
    const firebaseToken=await user.getIdToken();
    const supabaseRecord={
      id:Number(id),
      n:record.n ?? null,
      p:record.p || null,
      g:record.g || null,
      tp:trophyPointsValue(),
      t:record.t || null,
      ty:record.ty || null,
      tx:record.tx || null,
      q:record.q || null,
      df:record.df || null,
      u:record.u || null,
      v:record.v || null,
      pl:record.pl || null,
      kinect:record.kinect===true ? "true" : null,
      adult:record.adult===true ? "true" : null,
      testContent:record.testContent===true ? "true" : "false",
      always_show_recent:record.always_show_recent===true,
      provided_company_id:providedDeveloperCompanyId(),
      ...getDeveloperPublisherFields()
    };
    const response=await fetch("https://igmunmyxaskizltdvvti.supabase.co/functions/v1/games-admin",{
      method:"POST",
      headers:{
        "Authorization":`Bearer ${firebaseToken}`,
        "Content-Type":"application/json"
      },
      body:JSON.stringify({action:"add",game:supabaseRecord})
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(result.error || `Supabase PROD returned HTTP ${response.status}.`);
    cancelAddMode();
    await loadGamesProd();
    const refreshedList=document.getElementById("gameDevList");
    if([...refreshedList.options].some(option=>option.value===id)){
      refreshedList.value=id;
      drawSelectedGame();
    }
    writeStatus.style.color="#6dff8b";
    writeStatus.textContent=`✓ CREATED — ${id} ${name} added to Supabase PROD. List refreshed automatically.`;
    showGameDevResult({title:"Game Added Successfully",message:`${id} — ${name} was added to Supabase PROD.`,question:"Download updated recovery files now?",offerRecovery:true,onYes:downloadRecoveryJson});
  }catch(e){
    const friendlyError=friendlyDeveloperPublisherError(e);
    writeStatus.style.color="#ff6d6d";
    writeStatus.textContent=friendlyError?`CREATE FAILED — ${friendlyError}`:`CREATE FAILED — Supabase PROD was not changed. ${e?.message||e}`;
    showGameDevResult({title:"GAME NOT SAVED",message:friendlyError||`Create failed. Supabase PROD was not changed. ${e?.message||e}`,kind:"failure"});
    console.error(e);
  }
}

document.getElementById("gameDevAddLauncher").addEventListener("click",beginAddGame);
document.getElementById("gameDevEditLauncher").addEventListener("click",openEditModal);
document.getElementById("gameDevReloadLauncher").addEventListener("click",()=>loadGamesProd());
document.getElementById("gameDevEditClose").addEventListener("click",closeEditModal);
document.getElementById("gameDevAdd").addEventListener("click",()=>{
  const add=document.getElementById("gameDevAdd");
  if(add.dataset.mode==="confirm") createGameDev(); else beginAddGame();
});
document.getElementById("gameDevCancel").addEventListener("click",()=>{cancelAddMode();drawSelectedGame();document.getElementById("gameDevWriteStatus").textContent="";});
document.getElementById("gameDevAddClose").addEventListener("click",()=>{cancelAddMode();drawSelectedGame();document.getElementById("gameDevWriteStatus").textContent="";});
document.addEventListener("keydown",e=>{
  if(e.key!=="Escape")return;
  if(document.getElementById("gameDevDeleteModal").classList.contains("open")){closeDeleteConfirm();return;}
  if(document.getElementById("gameDevEditModal").classList.contains("open")){closeEditModal();return;}
  if(document.getElementById("gameDevAddModal").classList.contains("open")){cancelAddMode();document.getElementById("gameDevWriteStatus").textContent="";}
});
document.getElementById("gameDevSearch").addEventListener("input",filterGameDevList);
document.getElementById("gameDevList").addEventListener("change",()=>{document.getElementById("gameDevWriteStatus").textContent="";});
document.getElementById("gameDevReload").addEventListener("click",()=>{cancelAddMode();loadGamesProd();});
document.getElementById("gameDevDelete").addEventListener("click",openDeleteConfirm);
document.getElementById("gameDevDeleteConfirm").addEventListener("click",async()=>{
  if(!pendingDeleteGame)return;
  const target={...pendingDeleteGame};
  const writeStatus=document.getElementById("gameDevWriteStatus");
  document.getElementById("gameDevDeleteConfirm").disabled=true;
  writeStatus.style.color="#ffd36d";
  writeStatus.textContent=`Deleting ${target.id} from Supabase PROD…`;
  try{
    const user=auth.currentUser;
    if(!user) throw new Error("Admin authentication is required.");
    const firebaseToken=await user.getIdToken();
    const response=await fetch("https://igmunmyxaskizltdvvti.supabase.co/functions/v1/games-admin",{
      method:"POST",
      headers:{
        "Authorization":`Bearer ${firebaseToken}`,
        "Content-Type":"application/json"
      },
      body:JSON.stringify({action:"delete",id:Number(target.id)})
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(result.error || `Supabase PROD returned HTTP ${response.status}.`);
    closeDeleteConfirm();
    closeEditModal();
    await loadGamesProd();
    writeStatus.style.color="#6dff8b";
    writeStatus.textContent=`DELETED — ${target.id} — ${target.n} removed from Supabase PROD. List refreshed automatically.`;
    showGameDevResult({title:"Game Deleted Successfully",message:`${target.id} — ${target.n} was deleted from Supabase PROD.`,question:"Download updated recovery files now?",offerRecovery:true,onYes:downloadRecoveryJson});
  }catch(e){
    writeStatus.style.color="#ff6d6d";
    writeStatus.textContent=`DELETE FAILED — Supabase PROD was not changed. ${e?.message||e}`;
    showGameDevResult({title:"GAME NOT DELETED",message:`Delete failed. Supabase PROD was not changed. ${e?.message||e}`,kind:"failure"});
    console.error(e);
  }finally{
    document.getElementById("gameDevDeleteConfirm").disabled=false;
  }
});
document.getElementById("gameDevDeleteCancel").addEventListener("click",closeDeleteConfirm);
document.getElementById("gameDevDeleteClose").addEventListener("click",closeDeleteConfirm);

document.getElementById("gameDevSave").addEventListener("click",async()=>{
  const g=selectedGame(); if(!g)return;
  const writeStatus=document.getElementById("gameDevWriteStatus");
  if(!validateGamerscore(true)||!validateTrophyPoints()||!validateCompletionTime(true)){writeStatus.style.color="#ff6d6d";writeStatus.textContent="SAVE BLOCKED — fix the highlighted field(s).";return;}
  const providedRelationshipValidation=validateProvidedDeveloperRelationship();
  if(!providedRelationshipValidation.ok){writeStatus.style.color="#ff6d6d";writeStatus.textContent=`SAVE BLOCKED — ${providedRelationshipValidation.message}`;showProvidedRelationshipWarning();return;}
  if(!Object.hasOwn(g,"tp")){writeStatus.textContent="SAVE BLOCKED — TP column missing from loaded record. Reload PROD games.";return;}
  const patch={
    id:Number(g.id),
    n:document.getElementById("gdName").value.trim(),
    p:getChoices("gdPlatformChoices") || null,
    g:gamerscoreValue() || null,
    tp:trophyPointsValue(),
    t:completionTimeValue() || null,
    ty:getChoices("gdTypeChoices") || null,
    tx:document.getElementById("gdTextGuide").value || null,
    completion_type:document.getElementById("gdCompletionType").value||null,
    q:qualityValue() || null,
    df:document.getElementById("gdDifficulty").value.trim() || null,
    adult:document.getElementById("gdAdult").value==="true",
    kinect:document.getElementById("gdKinect").value==="true",
    testContent:document.getElementById("gdTest").value==="true" ? "true" : "false",
    always_show_recent:document.getElementById("gdAlwaysRecent").value==="true",
    provided_company_id:providedDeveloperCompanyId(),
    ...getDeveloperPublisherFields()
  };
  const media=parseYoutubeLink(document.getElementById("gdYoutubeLink").value);
  if(!media){
    document.getElementById("gdYoutubeLinkError").textContent="Paste a valid YouTube video or playlist link.";
    writeStatus.style.color="#ff6d6d";
    writeStatus.textContent="SAVE BLOCKED — paste a valid YouTube video or playlist link.";
    return;
  }
  const duplicateMediaGame=duplicateYoutubeGame(media,g.id);
  if(duplicateMediaGame){
    const message=duplicateYoutubeMessage(media,duplicateMediaGame);
    document.getElementById("gdYoutubeLinkError").textContent=message;
    writeStatus.style.color="#ff6d6d";writeStatus.textContent=`SAVE BLOCKED — ${message}`;
    return;
  }
  patch.u=media.url;
  patch.v=media.type==="video" ? media.id : null;
  patch.pl=media.type==="playlist" ? media.id : null;
  writeStatus.style.color="#ffd36d";writeStatus.textContent=`Saving ${g.id} to Supabase PROD…`;
  try{
    const user=auth.currentUser;
    if(!user) throw new Error("Admin authentication is required.");
    const firebaseToken=await user.getIdToken();
    const response=await fetch(`${SUPABASE_PROD_URL}/functions/v1/games-admin`,{
      method:"POST",
      headers:{"Authorization":`Bearer ${firebaseToken}`,"Content-Type":"application/json"},
      body:JSON.stringify({action:"update",game:patch})
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(result.error || `Supabase PROD returned HTTP ${response.status}.`);
    closeEditModal();
    await loadGamesProd();
    document.getElementById("gameDevList").value=g.id;
    drawSelectedGame();
    writeStatus.style.color="#6dff8b";
    writeStatus.textContent=`SAVED — ${g.id} updated in Supabase PROD. List refreshed automatically.`;
    showGameDevResult({title:"Game Updated Successfully",message:`${g.id} — ${patch.n} was updated in Supabase PROD.`,question:"Download updated recovery files now?",offerRecovery:true,onYes:downloadRecoveryJson});
  }catch(e){
    const friendlyError=friendlyDeveloperPublisherError(e);
    writeStatus.style.color="#ff6d6d";
    writeStatus.textContent=friendlyError?`SAVE FAILED — ${friendlyError}`:`SAVE FAILED — Supabase PROD was not changed. ${e?.message||e}`;
    showGameDevResult({title:"GAME NOT SAVED",message:friendlyError||`Update failed. Supabase PROD was not changed. ${e?.message||e}`,kind:"failure"});
    console.error(e);
  }
});



async function fetchAllSupabaseTestGames(){
  const pageSize=1000;
  const all=[];
  for(let from=0;;from+=pageSize){
    const to=from+pageSize-1;
    const response=await fetch(`${SUPABASE_PROD_URL}/rest/v1/games?select=*&order=id.asc`,{
      headers:{
        apikey:SUPABASE_PROD_PUBLISHABLE_KEY,
        Range:`${from}-${to}`
      }
    });
    if(!response.ok)throw new Error(`Supabase PROD read failed (${response.status}).`);
    const page=await response.json();
    all.push(...page);
    if(page.length<pageSize)break;
  }
  return all;
}

function cleanGameForJson(game){
  const clean={};
  for(const field of GAME_EXPORT_FIELDS)clean[field]=game[field]??null;
  return clean;
}

async function fetchQualityBadgeRecoveryData(){
  const response=await fetch(`${SUPABASE_PROD_URL}/rest/v1/quality_badges?select=code,display_name,asset_key,sort_order&order=sort_order.asc`,{
    headers:{apikey:SUPABASE_PROD_PUBLISHABLE_KEY},
    cache:"no-store"
  });
  if(!response.ok)throw new Error(`Quality Badge recovery read failed (${response.status}).`);
  const rows=await response.json();
  if(!Array.isArray(rows))throw new Error("Quality Badge recovery data returned an invalid response.");
  return rows.map(row=>{
    const code=String(row?.code||"").trim();
    const assetKey=String(row?.asset_key||"").trim();
    return {
      code,
      display_name:String(row?.display_name||code).trim()||code,
      image_path:assetKey?`${assetKey}.png`:"",
      sort_order:row?.sort_order??null
    };
  }).filter(row=>row.code&&row.image_path);
}

async function fetchPublicDeveloperRecoveryData(){
  const headers={apikey:SUPABASE_PROD_PUBLISHABLE_KEY};
  const showcaseSelect="company_id,public_display_name,public_description,public_display_order,game_id,game_name,gamerscore,completion_time,quality,youtube_url,video_id,playlist_id";
  const [showcaseResponse,providedResponse,railSettingsResponse,providedRecencyResponse]=await Promise.all([
    fetch(`${SUPABASE_PROD_URL}/rest/v1/public_developer_showcase?select=${showcaseSelect}`,{headers,cache:"no-store"}),
    fetch(`${SUPABASE_PROD_URL}/rest/v1/public_developer_provided_games?select=game_id,provided_by&order=game_id.asc`,{headers,cache:"no-store"}),
    fetch(`${SUPABASE_PROD_URL}/rest/v1/developer_public_settings?id=eq.1&select=video_limit,video_sort`,{headers,cache:"no-store"}),
    fetch(`${SUPABASE_PROD_URL}/rest/v1/public_developer_provided_recency?select=game_id,provided_at`,{headers,cache:"no-store"})
  ]);
  if(!showcaseResponse.ok)throw new Error(`Public Developer Showcase read failed (${showcaseResponse.status}).`);
  if(!providedResponse.ok)throw new Error(`Developer Provided read failed (${providedResponse.status}).`);
  if(!railSettingsResponse.ok)throw new Error(`Developer rail settings read failed (${railSettingsResponse.status}).`);
  if(!providedRecencyResponse.ok)throw new Error(`Developer provided recency read failed (${providedRecencyResponse.status}).`);
  const showcase=await showcaseResponse.json();
  const providedRows=await providedResponse.json();
  const railSettingRows=await railSettingsResponse.json();
  const providedRecencyRows=await providedRecencyResponse.json();
  const providedAtByGame=new Map((Array.isArray(providedRecencyRows)?providedRecencyRows:[]).map(row=>[Number(row.game_id),String(row.provided_at||"")]));
  if(!Array.isArray(showcase)||!Array.isArray(providedRows))throw new Error("Public developer recovery data returned an invalid response.");
  const railSetting=Array.isArray(railSettingRows)&&railSettingRows.length?railSettingRows[0]:{};
  const railLimit=Number(railSetting.video_limit);
  return {
    showcase,
    railSettings:{sort:["RECENT","GAME_NAME","DEVELOPER"].includes(String(railSetting.video_sort||"").toUpperCase())?String(railSetting.video_sort).toUpperCase():"RECENT",limit:Number.isInteger(railLimit)&&railLimit>0?railLimit:null},
    providedGameIds:providedRows.map(row=>Number(row.game_id)).filter(Number.isInteger),
    providedGames:providedRows
      .map(row=>({game_id:Number(row.game_id),provided_by:String(row.provided_by||"").trim(),provided_at:providedAtByGame.get(Number(row.game_id))||""}))
      .filter(row=>Number.isInteger(row.game_id)&&row.provided_by)
  };
}

function downloadJsonFile(filename,data){
  const blob=new Blob([JSON.stringify(data,null,2)+"\n"],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;
  a.download=filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function downloadRecoveryJson(){
  const button=document.getElementById("gameDevExportSupabase");
  const writeStatus=document.getElementById("gameDevWriteStatus");
  button.disabled=true;
  writeStatus.style.color="#ffd36d";
  writeStatus.textContent="Reading Supabase PROD and generating complete recovery files…";
  try{
    const files=await generateAllRecoveryFiles(auth?.currentUser);
    writeStatus.style.color="#6dff8b";
    writeStatus.textContent="GENERATED — "+files.join(" + ")+". Upload to PROD recovery data paths.";
  }catch(e){
    writeStatus.style.color="#ff6d6d";
    writeStatus.textContent="EXPORT FAILED — "+(e.message||e);
    console.error("PROD recovery export failed:",e);
  }finally{button.disabled=false;}
}

document.getElementById("gameDevExportSupabase").addEventListener("click",downloadRecoveryJson);
document.getElementById("gameDevResultYes").addEventListener("click",async()=>{
  const action=resultYesAction;
  closeGameDevResult();
  if(action)await action();
});
document.getElementById("gameDevResultNo").addEventListener("click",closeGameDevResult);
document.getElementById("gameDevResultOk").addEventListener("click",closeGameDevResult);

let skipNextDeveloperPublishersCloseRefresh=false;

window.addEventListener("message",event=>{
  if(event.origin!==window.location.origin || event.data?.type!=="developer-publishers-data-changed") return;
  const companyId=Number(event.data?.company_id);
  const gameIds=Array.isArray(event.data?.game_ids)
    ? event.data.game_ids.map(Number).filter(Number.isInteger)
    : null;

  // Set-provided-games has already completed successfully before this message.
  // Its returned/saved checkbox set is authoritative for this company. Apply it
  // immediately and do not let the modal-close reread overwrite it with an older view.
  if(Number.isInteger(companyId) && gameIds!==null){
    for(const [gameId,mappedCompanyId] of [...providedDeveloperByGame.entries()]){
      if(Number(mappedCompanyId)===companyId) providedDeveloperByGame.delete(gameId);
    }
    for(const gameId of gameIds) providedDeveloperByGame.set(gameId,companyId);
    skipNextDeveloperPublishersCloseRefresh=true;
    const currentGame=selectedGame();
    if(currentGame) setProvidedDeveloperForGame(currentGame.id);
    return;
  }

  // Compatibility fallback only for an older sender without the saved relationship set.
  loadProvidedDeveloperAdminData().catch(error=>{
    console.error("Developer / Publisher Admin live data refresh failed:",error);
  });
});

window.addEventListener("developer-publishers-modal-closed",async()=>{
  if(skipNextDeveloperPublishersCloseRefresh){
    skipNextDeveloperPublishersCloseRefresh=false;
    return;
  }
  try{
    await loadProvidedDeveloperAdminData();
  }catch(error){
    console.error("Developer / Publisher Admin data refresh failed:",error);
  }
});

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",wireProvidedDeveloperRolePrompt,{once:true});
}else{
  wireProvidedDeveloperRolePrompt();
}
