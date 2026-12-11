(function(){
  const OWNER="Arunrajac3",REPO="vetrivel-insta-automation",WORKFLOW="main.yml";
  const ACTIONS_URL="https://github.com/"+OWNER+"/"+REPO+"/actions/workflows/"+WORKFLOW;
  const COLLECTION="instagramBatches";
  let batches=[];
  const el=id=>document.getElementById(id);
  if(!document.getElementById("im-media-styles")){
    const style=document.createElement("style");style.id="im-media-styles";
    style.textContent=".im-question-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px;margin:16px 0}.im-media-card{border:1px solid #dce7f2;border-radius:14px;padding:10px;background:#f8fbff;min-width:0}.im-media-card img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:9px;display:block}.im-media-card a{display:block;text-decoration:none;color:#1555a5;font-weight:700}.im-media-card .im-media-label{font-size:13px;margin:7px 0}.im-copy-question{display:block;width:100%;border:1px solid #cbd9e8;background:#fff;border-radius:10px;padding:10px;text-align:left;color:#183653;line-height:1.5;white-space:normal;cursor:pointer;margin-top:8px}.im-copy-hint{font-size:12px;color:#64748b;margin-top:5px}.im-question-item{margin:14px 0;padding:14px;border:1px solid #e1eaf4;border-radius:14px}.im-question-item h4{margin:0 0 8px;color:#24517d}";
    document.head.appendChild(style);
  }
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
      batches=runs.map(r=>{const meta=saved[String(r.id)]||{};return {id:String(r.id),runNumber:r.run_number||meta.runNumber,runStatus:r.status||meta.runStatus,conclusion:r.conclusion||meta.conclusion,createdAt:r.created_at||meta.createdAt,updatedAt:r.updated_at||meta.updatedAt,htmlUrl:r.html_url||meta.runUrl||runUrl(r.id),batchStatus:meta.batchStatus||"Pending",notes:meta.notes||"",questions:meta.questions||[]};});
      Object.entries(saved).forEach(([id,n])=>{if(!batches.some(b=>b.id===id))batches.push({id,runNumber:n.runNumber||"—",runStatus:n.runStatus||"completed",conclusion:n.conclusion||"success",createdAt:n.createdAt||n.updatedAt,htmlUrl:n.runUrl||runUrl(id),batchStatus:n.batchStatus||"Pending",notes:n.notes||"",questions:n.questions||[]});});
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
      const mediaHtml=(b.questions||[]).map((q,i)=>{
        const qUrl=q.questionImageUrl||"",aUrl=q.answerImageUrl||"";
        const download=u=>u?u.replace("/image/upload/","/image/upload/fl_attachment/"):"";
        const image=(u,label)=>u?'<div class="im-media-card"><a href="'+esc(download(u))+'" title="Click to download '+esc(label)+'"><img src="'+esc(u)+'" loading="lazy" alt="'+esc(label)+'"><div class="im-media-label">⬇️ '+esc(label)+' · Download</div></a></div>':'';
        return '<div class="im-question-item"><h4>Question '+(i+1)+'</h4><div class="im-question-grid">'+image(qUrl,"Question slide")+image(aUrl,"Answer slide")+'</div><button type="button" class="im-copy-question" data-copy="'+esc(q.questionText||"")+'">'+esc(q.questionText||"Question text unavailable")+'</button><div class="im-copy-hint">Tap the question text to copy it.</div>'+(q.answerText?'<button type="button" class="im-copy-question" data-copy="'+esc(q.answerText)+'">Correct answer: '+esc(q.answerText)+'</button>':'')+'</div>';
      }).join("");
      const mediaSection=mediaHtml?'<div class="im-media-section"><h4>🖼️ Images & Copyable Question Text</h4>'+mediaHtml+'</div>':'<div class="helptext">Image previews and copyable question text will appear here after a new workflow run is synced. Older batches do not have this dashboard data.</div>';
      return '<section class="im-batch" data-run="'+esc(b.id)+'"><div class="im-batch-head"><div><div class="im-batch-title">Batch #'+esc(b.runNumber)+' · Run ID '+esc(b.id)+'</div><div class="helptext">Started: '+esc(date(b.createdAt))+' · GitHub status: '+esc(state||"history")+'</div></div><span class="im-pill '+(b.batchStatus==="Completed"?"done":"")+'">'+esc(b.batchStatus)+'</span></div>'+
      '<div class="im-actions"><a class="btn secondary" href="'+esc(b.htmlUrl||runUrl(b.id))+'" target="_blank" rel="noopener">Open run & download images ↗</a></div>'+
      '<div class="helptext">Images can be downloaded directly below. GitHub ZIP artifact remains available for 7 days.</div>'+mediaSection+
      '<div class="row"><div class="field"><label>Batch status</label><select class="im-batch-status"><option value="Pending" '+(b.batchStatus!=="Completed"?"selected":"")+'>Pending</option><option value="Completed" '+(b.batchStatus==="Completed"?"selected":"")+'>Completed</option></select></div></div>'+
      '<div class="field"><label>Notes</label><textarea class="im-notes" maxlength="1500" placeholder="இந்த batch பற்றிய குறிப்புகள்...">'+esc(b.notes||"")+'</textarea></div><button class="btn im-save">Save status & notes</button></section>';
    }).join("");
    root.querySelectorAll(".im-batch").forEach(card=>{
      card.querySelector(".im-save").addEventListener("click",()=>save(card));
      card.querySelectorAll(".im-copy-question").forEach(button=>button.addEventListener("click",async()=>{
        const value=button.getAttribute("data-copy")||"";
        try{await navigator.clipboard.writeText(value);msg("Question text copied!");button.dataset.original=button.dataset.original||button.textContent;button.textContent="✓ Copied";setTimeout(()=>button.textContent=button.dataset.original,1200);}
        catch(e){const area=document.createElement("textarea");area.value=value;document.body.appendChild(area);area.select();const ok=document.execCommand("copy");area.remove();msg(ok?"Question text copied!":"Copy failed. Please select and copy manually.",!ok);}
      }));
    });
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