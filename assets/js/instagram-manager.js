(function(){
  const OWNER="Arunrajac3";
  const REPO="vetrivel-insta-automation";
  const WORKFLOW="main.yml";
  const ACTIONS_URL="https://github.com/"+OWNER+"/"+REPO+"/actions/workflows/"+WORKFLOW;
  let batches=[];
  const el=id=>document.getElementById(id);
  const msg=(text,bad=false)=>{const n=el("im-message");if(n){n.textContent=text;n.style.color=bad?"#c62828":"var(--muted)";}};
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const date=v=>{if(!v)return "—";const d=v.toDate?v.toDate():new Date(v);return isNaN(d)?"—":d.toLocaleString("en-IN");};
  const active=b=>["queued","in_progress","waiting","requested"].includes(b.runStatus);
  const db=()=>firebase.firestore().collection("instagramBatches");
  const runUrl=id=>"https://github.com/"+OWNER+"/"+REPO+"/actions/runs/"+encodeURIComponent(id);

  async function load(){
    const root=el("im-batches");
    root.innerHTML='<div class="empty">Loading recent GitHub runs and saved batch notes...</div>';
    msg("Loading recent workflow runs...");
    try{
      const [api,meta]=await Promise.all([
        fetch("https://api.github.com/repos/"+OWNER+"/"+REPO+"/actions/workflows/"+WORKFLOW+"/runs?per_page=20",{headers:{Accept:"application/vnd.github+json"}}),
        db().orderBy("updatedAt","desc").limit(30).get()
      ]);
      if(!api.ok) throw new Error(api.status===404?"GitHub repository or workflow is not publicly readable. Use the manual batch entry below.":"GitHub API request failed ("+api.status+").");
      const data=await api.json();
      const saved={};
      meta.forEach(doc=>saved[doc.id]=doc.data());
      batches=(data.workflow_runs||[]).map(r=>({
        id:String(r.id),runNumber:r.run_number,runStatus:r.status,conclusion:r.conclusion,
        createdAt:r.created_at,updatedAt:r.updated_at,htmlUrl:r.html_url,
        batchStatus:saved[String(r.id)]?.batchStatus||"Pending",
        notes:saved[String(r.id)]?.notes||""
      }));
      // Retain saved entries for runs that have moved beyond the latest 20.
      meta.forEach(doc=>{if(!batches.some(b=>b.id===doc.id)){const d=doc.data();batches.push({id:doc.id,runNumber:d.runNumber||"—",runStatus:"history",conclusion:"",createdAt:d.createdAt,htmlUrl:d.htmlUrl||runUrl(doc.id),batchStatus:d.batchStatus||"Pending",notes:d.notes||""});}});
      render();stats();
      msg("History refreshed. GitHub artifacts are downloaded directly from the Actions run page (7-day expiry).");
    }catch(e){
      root.innerHTML='<div class="empty">'+esc(e.message)+'</div>';
      msg("Could not fully load history. You can still add a batch manually below.",true);
      try{
        const meta=await db().orderBy("updatedAt","desc").limit(30).get();
        batches=meta.docs.map(doc=>({id:doc.id,...doc.data(),runStatus:"history",htmlUrl:doc.data().htmlUrl||runUrl(doc.id)}));
        render();stats();
      }catch(err){msg("Firestore access failed: "+err.message,true);}
    }
  }
  function stats(){
    el("im-total").textContent=batches.length;
    el("im-pending").textContent=batches.filter(b=>b.batchStatus!=="Completed").length;
    el("im-completed").textContent=batches.filter(b=>b.batchStatus==="Completed").length;
    el("im-running").textContent=batches.filter(active).length;
  }
  function render(){
    const root=el("im-batches");
    if(!batches.length){root.innerHTML='<div class="empty">No batches found yet. Generate a batch from GitHub Actions, then add its Run ID below.</div>';return;}
    root.innerHTML=batches.sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0)).map(b=>{
      const runState=b.runStatus==="completed"?(b.conclusion||"completed"):b.runStatus;
      return '<section class="im-batch" data-run="'+esc(b.id)+'">'+
        '<div class="im-batch-head"><div><div class="im-batch-title">Batch #'+esc(b.runNumber||"—")+' · Run ID '+esc(b.id)+'</div>'+
        '<div class="helptext">Started: '+esc(date(b.createdAt))+' · GitHub status: '+esc(runState||"history")+'</div></div>'+
        '<span class="im-pill '+(b.batchStatus==="Completed"?"done":"")+'">'+esc(b.batchStatus||"Pending")+'</span></div>'+
        '<div class="im-actions"><a class="btn secondary" href="'+esc(b.htmlUrl||runUrl(b.id))+'" target="_blank" rel="noopener">Open run & download images ↗</a></div>'+
        '<div class="helptext">GitHub Actions → Artifacts பகுதியில் vetrivel-instagram-images ZIP-ஐ download செய்யவும். Artifact 7 நாட்களில் expire ஆகும். ZIP-ஐ extract செய்து question_slides, answer_slides மற்றும் audio_text.txt பயன்படுத்தலாம்.</div>'+
        '<div class="row"><div class="field"><label>Batch status</label><select class="im-batch-status"><option value="Pending" '+((b.batchStatus||"Pending")==="Pending"?"selected":"")+'>Pending</option><option value="Completed" '+(b.batchStatus==="Completed"?"selected":"")+'>Completed</option></select></div></div>'+
        '<div class="field"><label>Notes</label><textarea class="im-notes" maxlength="1500" placeholder="இந்த batch பற்றிய குறிப்புகள்...">'+esc(b.notes||"")+'</textarea></div>'+
        '<button class="btn im-save">Save status & notes</button></section>';
    }).join("");
    root.querySelectorAll(".im-batch").forEach(card=>card.querySelector(".im-save").addEventListener("click",()=>save(card)));
  }
  async function save(card){
    const id=card.dataset.run, b=batches.find(x=>x.id===id);
    const status=card.querySelector(".im-batch-status").value;
    const notes=card.querySelector(".im-notes").value.trim();
    const button=card.querySelector(".im-save");button.disabled=true;
    try{
      const user=firebase.auth().currentUser;if(!user)throw new Error("Please login again.");
      await db().doc(id).set({
        runId:id,runNumber:b?.runNumber||null,htmlUrl:b?.htmlUrl||runUrl(id),
        batchStatus:status,notes,createdAt:b?.createdAt||firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:user.email||user.uid
      },{merge:true});
      if(b){b.batchStatus=status;b.notes=notes;}
      stats();card.querySelector(".im-pill").textContent=status;
      card.querySelector(".im-pill").classList.toggle("done",status==="Completed");
      msg("Batch status and notes saved in Firestore.");
    }catch(e){msg("Save failed: "+e.message,true);}
    finally{button.disabled=false;}
  }
  async function addManual(){
    const input=el("im-run-id"),id=input.value.trim();
    if(!/^\d{5,20}$/.test(id)){msg("Valid GitHub Actions Run ID enter pannunga.",true);return;}
    const user=firebase.auth().currentUser;if(!user){msg("Please login again.",true);return;}
    try{
      await db().doc(id).set({runId:id,runNumber:null,htmlUrl:runUrl(id),batchStatus:"Pending",notes:"",createdAt:firebase.firestore.FieldValue.serverTimestamp(),updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:user.email||user.uid},{merge:true});
      input.value="";msg("Batch added. Refresh to load its GitHub details.");await load();
    }catch(e){msg("Could not add batch: "+e.message,true);}
  }
  document.addEventListener("DOMContentLoaded",()=>{
    el("im-refresh")?.addEventListener("click",load);
    el("im-open-actions")?.addEventListener("click",()=>window.open(ACTIONS_URL,"_blank","noopener"));
    el("im-add-run")?.addEventListener("click",addManual);
  });
  window.loadInstagramManager=load;
})();