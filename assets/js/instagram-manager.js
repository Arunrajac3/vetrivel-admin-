(function(){
  const OWNER="Arunrajac3",REPO="vetrivel-insta-automation",WORKFLOW="main.yml";
  const ACTIONS_URL="https://github.com/"+OWNER+"/"+REPO+"/actions/workflows/"+WORKFLOW;
  const COLLECTION="instagramBatches";
  let batches=[];
  const el=id=>document.getElementById(id);
  const msg=(text,bad=false)=>{const n=el("im-message");if(n){n.textContent=text;n.style.color=bad?"#c62828":"var(--muted)";}};
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const date=v=>{if(!v)return "—";const d=v.toDate?v.toDate():new Date(v);return isNaN(d)?"—":d.toLocaleString("en-IN");};
  const active=b=>["queued","in_progress","waiting","requested"].includes(b.runStatus);
  const runUrl=id=>"https://github.com/"+OWNER+"/"+REPO+"/actions/runs/"+encodeURIComponent(id);
  const db=()=>firebase.firestore();
  async function readSaved(){
    const snap=await db().collection(COLLECTION).get();
    const result={};
    snap.forEach(doc=>result[doc.id]={...doc.data(),id:doc.id});
    return result;
  }
  async function load(){
    const root=el("im-batches");root.innerHTML='<div class="empty">Loading recent GitHub runs...</div>';msg("Loading GitHub runs and synced batch notes...");
    try{
      const saved=await readSaved();
      let runs=[];
      try{
        const response=await fetch("https://api.github.com/repos/"+OWNER+"/"+REPO+"/actions/workflows/"+WORKFLOW+"/runs?per_page=20",{headers:{Accept:"application/vnd.github+json"}});
        if(!response.ok)throw new Error(response.status===404?"Repository/workflow not publicly readable. Use manual Run ID entry.":"GitHub API request failed ("+response.status+").");
        const data=await response.json();runs=data.workflow_runs||[];
      }catch(apiError){msg("GitHub history unavailable: "+apiError.message+" Saved Firestore batches are shown.",true);}
      batches=runs.map(r=>{const meta=saved[String(r.id)]||{};return {id:String(r.id),runNumber:r.run_number,runStatus:r.status,conclusion:r.conclusion,createdAt:r.created_at,updatedAt:r.updated_at,htmlUrl:r.html_url,batchStatus:meta.batchStatus||"Pending",notes:meta.notes||""};});
      Object.entries(saved).forEach(([id,n])=>{if(!batches.some(b=>b.id===id))batches.push({id,runNumber:n.runNumber||"—",runStatus:"history",conclusion:"",createdAt:n.createdAt||n.updatedAt,htmlUrl:runUrl(id),batchStatus:n.batchStatus||"Pending",notes:n.notes||""});});
      render();stats();msg("History refreshed. Notes/status sync through Firestore across devices signed in with the admin account. GitHub artifacts expire after 7 days.");
    }catch(e){
      batches=[];render();stats();
      msg("Firestore access failed: "+(e.code==="permission-denied"?"Rules-ல் admin access allow செய்ய வேண்டும்.":e.message),true);
    }
  }
  function stats(){el("im-total").textContent=batches.length;el("im-pending").textContent=batches.filter(b=>b.batchStatus!=="Completed").length;el("im-completed").textContent=batches.filter(b=>b.batchStatus==="Completed").length;el("im-running").textContent=batches.filter(active).length;}
  function render(){
    const root=el("im-batches");
    if(!batches.length){root.innerHTML='<div class="empty">No batches found. Start a workflow on GitHub Actions, then refresh this page.</div>';return;}
    root.innerHTML=batches.sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0)).map(b=>{
      const state=b.runStatus==="completed"?(b.conclusion||"completed"):b.runStatus;
      return '<section class="im-batch" data-run="'+esc(b.id)+'"><div class="im-batch-head"><div><div class="im-batch-title">Batch #'+esc(b.runNumber)+' · Run ID '+esc(b.id)+'</div><div class="helptext">Started: '+esc(date(b.createdAt))+' · GitHub status: '+esc(state||"history")+'</div></div><span class="im-pill '+(b.batchStatus==="Completed"?"done":"")+'">'+esc(b.batchStatus)+'</span></div>'+
      '<div class="im-actions"><a class="btn secondary" href="'+esc(b.htmlUrl||runUrl(b.id))+'" target="_blank" rel="noopener">Open run & download images ↗</a></div>'+
      '<div class="helptext">Run page → Artifacts → vetrivel-instagram-images ZIP. Download and extract it to access question_slides, answer_slides and audio_text.txt. Artifact expires after 7 days.</div>'+
      '<div class="row"><div class="field"><label>Batch status</label><select class="im-batch-status"><option value="Pending" '+(b.batchStatus!=="Completed"?"selected":"")+'>Pending</option><option value="Completed" '+(b.batchStatus==="Completed"?"selected":"")+'>Completed</option></select></div></div>'+
      '<div class="field"><label>Notes</label><textarea class="im-notes" maxlength="1500" placeholder="இந்த batch பற்றிய குறிப்புகள்...">'+esc(b.notes||"")+'</textarea></div><button class="btn im-save">Save status & notes</button></section>';
    }).join("");
    root.querySelectorAll(".im-batch").forEach(card=>card.querySelector(".im-save").addEventListener("click",()=>save(card)));
  }
  async function save(card){
    const id=card.dataset.run,b=batches.find(x=>x.id===id),status=card.querySelector(".im-batch-status").value,notes=card.querySelector(".im-notes").value.trim(),button=card.querySelector(".im-save");
    button.disabled=true;
    try{
      await db().collection(COLLECTION).doc(id).set({
        runId:id,runNumber:b?.runNumber||null,batchStatus:status,notes,
        createdAt:b?.createdAt||null,runUrl:b?.htmlUrl||runUrl(id),
        updatedAt:firebase.firestore.FieldValue.serverTimestamp()
      },{merge:true});
      if(b){b.batchStatus=status;b.notes=notes;}
      stats();const pill=card.querySelector(".im-pill");pill.textContent=status;pill.classList.toggle("done",status==="Completed");
      msg("Saved to Firestore. Other devices can see this after signing in with the same admin account.");
    }catch(e){msg("Save failed: "+(e.code==="permission-denied"?"Firestore rules permission denied. Admin rule setup is required.":e.message),true);}
    finally{button.disabled=false;}
  }
  async function addManual(){
    const id=el("im-run-id").value.trim();
    if(!/^\d{5,20}$/.test(id)){msg("Valid GitHub Actions Run ID enter pannunga.",true);return;}
    try{
      await db().collection(COLLECTION).doc(id).set({runId:id,batchStatus:"Pending",notes:"",runUrl:runUrl(id),updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
      el("im-run-id").value="";msg("Batch ID Firestore-ல் save ஆனது. Devices எல்லாவற்றிலும் sync ஆகும்.");await load();
    }catch(e){msg("Batch add failed: "+e.message,true);}
  }
  document.addEventListener("DOMContentLoaded",()=>{
    el("im-refresh")?.addEventListener("click",load);
    el("im-open-actions")?.addEventListener("click",()=>window.open(ACTIONS_URL,"_blank","noopener"));
    el("im-add-run")?.addEventListener("click",addManual);
  });
  window.loadInstagramManager=load;
})();