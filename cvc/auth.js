import { initializeApp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-app.js";
import { getAuth, setPersistence, browserLocalPersistence, signInWithEmailAndPassword, signOut, onAuthStateChanged, EmailAuthProvider, reauthenticateWithCredential, updatePassword, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-auth.js";

const app = initializeApp({
  apiKey: "AIzaSyC_knWS5iN8x4qXsAiR_kbYsDgkR1Gpz4o",
  authDomain: "mark-lynx-cvc.firebaseapp.com",
  projectId: "mark-lynx-cvc",
  storageBucket: "mark-lynx-cvc.firebasestorage.app",
  messagingSenderId: "689256897423",
  appId: "1:689256897423:web:f12d56b0aafd0190a509fa"
}, "mark-lynx-cvc");
const auth = getAuth(app);
const $ = id => document.getElementById(id);
window.getCvcIdToken = async () => {
  if (!auth.currentUser) throw new Error("CVC authentication is not ready.");
  return auth.currentUser.getIdToken();
};
let generation = 0;
async function checkSession(user) {
  const g=++generation;
  $("cvcApp").style.display="none";
  $("passwordGate").style.display="none";
  window.cvcReset();
  if (!user) { $("login").style.display="block"; return; }
  $("login").style.display="none";
  try {
    const result=await window.cvcRequest("session");
    if(g!==generation) return;
    if(result.access.changeRequired) {
      $("passwordGate").style.display="block";
      return;
    }
    window.cvcActivate(result.access);
    $("loginForm").reset();
    $("error").textContent="";
    $("cvcApp").style.display="block";
  } catch(e) {
    if(g!==generation) return;
    await signOut(auth);
    $("error").textContent=e.message;
  }
}
await setPersistence(auth,browserLocalPersistence);
onAuthStateChanged(auth,checkSession);
$("loginForm").addEventListener("submit",async event=>{
  event.preventDefault(); $("error").textContent="";
  try {await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value);}
  catch(e){$("error").textContent="Invalid email or password.";}
});
$("resetPassword").onclick=async()=>{
  const email=$("email").value.trim();
  if(!email) {$("error").textContent="Enter your email first.";return;}
  try {await sendPasswordResetEmail(auth,email); $("error").textContent="If the account exists, a reset email will be sent.";}
  catch(e){$("error").textContent="Unable to request a reset. Check your email or contact the owner.";}
};
for(const id of ["logout","gateLogout"]) $(id).onclick=()=>signOut(auth);
for(const id of ["passwordForm","gatePasswordForm"]) {
  $(id).addEventListener("submit",async e=>{
    e.preventDefault();
    const form=e.currentTarget, status=form.querySelector("[role=status]"), button=form.querySelector("button[type=submit]");
    const old=form.elements.current.value, next=form.elements.next.value;
    if(next!==form.elements.confirm.value||next===old||next.length<8) {
      status.textContent="Use a different password of at least 8 characters and confirm it.";return;
    }
    button.disabled=true;
    try {
      const user=auth.currentUser;
      await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,old));
      await updatePassword(user,next);
      form.reset();
      await user.getIdToken(true);
      if(id==="gatePasswordForm") await checkSession(user);
      else status.textContent="Password changed.";
    } catch(e) {status.textContent="Could not change password: "+(e.code||e.message);}
    finally{button.disabled=false;}
  });
}
