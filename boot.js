const statusEl=document.getElementById("boot-status"),detailEl=document.getElementById("boot-detail"),bar=document.getElementById("boot-progress");
function progress(n,status,detail){bar.style.width=n+"%";statusEl.textContent=status;detailEl.textContent=detail}
async function boot(){
  progress(25,"Loading application resources…","Interface ready");
  if("serviceWorker" in navigator){try{await navigator.serviceWorker.register("/sw.js");}catch(e){console.warn("Offline cache registration failed",e)}}
  progress(70,"Preparing local solver…","Core JavaScript engine ready");
  await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,160)));
  progress(100,"Workspace ready","Advanced Python engine loads only when required");
  await new Promise(r=>setTimeout(r,250));
  document.getElementById("boot-screen").remove();
  document.getElementById("app").hidden=false;
}
boot();
