(function(){
  const REGION = "asia-south1";
  const PROJECT = "vetrivel-tnpsc";
  const FUNCTION_BASE = "https://" + REGION + "-" + PROJECT + ".cloudfunctions.net";
  let batches = [];
  let loadedRunIds = new Set();

  const el = id => document.getElementById(id);
  const message = (text, bad=false) => {
    const node=el("im-message");
    if(node){node.textContent=text;node.style.color=bad?"#c62828":"var(--muted)";}
  };
  const callable = name => firebase.app().functions(REGION).httpsCallable(name);
  const signedInToken = async () => {
    const user=firebase.auth().currentUser;
    if(!user) throw new Error("Please login again.");
    return user.getIdToken();
  };
  const artifactUrl = id => FUNCTION_BASE + "/downloadInstagramArtifact?artifactId=" + encodeURIComponent(id);
  const formatDate = value => {
    if(!value) return "—";
    const d=new Date(value);
    return Number.isNaN(d.getTime())?value:d.toLocaleString("en-IN");
  };
  const escapeHtml = value => String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const isActive = b => ["queued","in_progress","waiting","requested"].includes(b.status);
  const successful = b => b.conclusion==="success";
  const availableArtifact = b => (b.artifacts||[]).find(a=>!a.expired && a.name==="vetrivel-instagram-images");

  async function authorizedFetch(url){
    const token=await signedInToken();
    const response=await fetch(url,{headers:{Authorization:"Bearer "+token}});
    if(!response.ok) throw new Error("Download failed ("+response.status+"). Artifact may have expired.");
    return response;
  }
  async function downloadBlob(url, filename){
    const response=await authorizedFetch(url);
    const blob=await response.blob();
    const objectUrl=URL.createObjectURL(blob);
    const a=document.createElement("a");a.href=objectUrl;a.download=filename;
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(objectUrl),30000);
  }
  async function openZip(artifactId){
    const response=await authorizedFetch(artifactUrl(artifactId));
    const blob=await response.blob();
    return JSZip.loadAsync(blob);
  }
  function fileName(path){return path.split("/").pop();}
  async function saveZipFile(zip,path){
    const blob=await zip.file(path).async("blob");
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download=fileName(path);document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  async function copyText(text){
    if(navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
    const box=document.createElement("textarea");box.value=text;document.body.appendChild(box);box.select();
    document.execCommand("copy");box.remove();
  }
  async function updateBatch(runId, status, notes){
    await callable("updateInstagramBatch")({runId,batchStatus:status,notes});
    const b=batches.find(x=>x.id===runId);
    if(b){b.batchStatus=status;b.notes=notes;}
    updateStats();message("Batch details saved.");
  }
  function updateStats(){
    el("im-total").textContent=batches.length;
    el("im-pending").textContent=batches.filter(b=>b.batchStatus!=="Completed").length;
    el("im-completed").textContent=batches.filter(b=>b.batchStatus==="Completed").length;
    el("im-running").textContent=batches.filter(isActive).length;
    el("im-generate").disabled=batches.some(isActive);
  }
  function renderBatches(){
    const root=el("im-batches");
    if(!batches.length){root.innerHTML='<div class="empty">No workflow history found.</div>';return;}
    root.innerHTML=batches.map(b=>{
      const artifact=availableArtifact(b);
      const status=b.status==="completed"?(successful(b)?"Success":(b.conclusion||"Completed")):b.status;
      return '<section class="im-batch" data-run="'+escapeHtml(b.id)+'">'+
        '<div class="im-batch-head"><div><div class="im-batch-title">Batch #'+escapeHtml(b.runNumber)+' · '+escapeHtml(b.id)+'</div>'+
        '<div class="helptext">Started: '+escapeHtml(formatDate(b.createdAt))+' · Run: '+escapeHtml(status)+'</div>'+
        '<div class="helptext">Artifact: '+(artifact?('Available until '+escapeHtml(formatDate(artifact.expiresAt))):'Not available / expired')+'</div></div>'+
        '<span class="im-pill '+(b.batchStatus==="Completed"?"done":"")+'">'+escapeHtml(b.batchStatus)+'</span></div>'+
        '<div class="im-actions">'+
        '<button class="btn secondary im-preview" '+(!artifact?'disabled':'')+'>Preview images & audio</button>'+
        '<button class="btn secondary im-download" '+(!artifact?'disabled':'')+'>⬇ Download All ZIP</button>'+
        '<a class="btn secondary" href="'+escapeHtml(b.htmlUrl)+'" target="_blank" rel="noopener">GitHub Run ↗</a></div>'+
        '<div class="im-preview-area"></div>'+
        '<div class="row"><div class="field"><label>Batch status</label><select class="im-batch-status"><option '+(b.batchStatus==="Pending"?"selected":"")+' value="Pending">Pending</option><option '+(b.batchStatus==="Completed"?"selected":"")+' value="Completed">Completed</option></select></div></div>'+
        '<div class="field"><label>Notes</label><textarea class="im-notes" maxlength="3000" placeholder="இந்த batch பற்றிய குறிப்புகள்...">'+escapeHtml(b.notes||"")+'</textarea></div>'+
        '<button class="btn im-save">Save status & notes</button></section>';
    }).join("");
    root.querySelectorAll(".im-batch").forEach(card=>{
      const id=card.dataset.run,b=batches.find(x=>x.id===id),artifact=availableArtifact(b);
      card.querySelector(".im-save").addEventListener("click",async()=>{
        const btn=card.querySelector(".im-save");btn.disabled=true;
        try{await updateBatch(id,card.querySelector(".im-batch-status").value,card.querySelector(".im-notes").value);}
        catch(e){message(e.message,true);}finally{btn.disabled=false;}
      });
      card.querySelector(".im-download").addEventListener("click",async()=>{
        try{message("Preparing ZIP download...");await downloadBlob(artifactUrl(artifact.id),"vetrivel-batch-"+b.runNumber+".zip");message("ZIP download started.");}
        catch(e){message(e.message,true);}
      });
      card.querySelector(".im-preview").addEventListener("click",async()=>{
        const area=card.querySelector(".im-preview-area");area.innerHTML='<div class="im-status">Loading artifact preview...</div>';
        try{await renderArtifactPreview(artifact.id,area);}
        catch(e){area.innerHTML='<div class="im-status">'+escapeHtml(e.message)+'</div>';message(e.message,true);}
      });
    });
  }
  async function renderArtifactPreview(artifactId, area){
    const zip=await openZip(artifactId);
    const paths=Object.keys(zip.files).filter(p=>!zip.files[p].dir);
    const audioPath=paths.find(p=>p.endsWith("/audio_text.txt")||p==="audio_text.txt");
    const questions=paths.filter(p=>p.includes("/question_slides/")&&p.endsWith(".png")).sort();
    const answers=paths.filter(p=>p.includes("/answer_slides/")&&p.endsWith(".png")).sort();
    const imagePaths=[...questions,...answers];
    let markup='<div class="im-status">Question slides: '+questions.length+' · Answer slides: '+answers.length+'</div>';
    markup+='<div class="im-actions"><button class="btn secondary" data-kind="questions">Download question images</button><button class="btn secondary" data-kind="answers">Download answer images</button></div>';
    markup+='<div class="im-gallery">';
    for(const path of imagePaths){
      const blob=await zip.file(path).async("blob");
      const url=URL.createObjectURL(blob);
      markup+='<div class="im-thumb"><img src="'+url+'" alt="'+escapeHtml(fileName(path))+'"><small>'+escapeHtml(fileName(path))+'</small><button class="btn secondary" data-file="'+escapeHtml(path)+'" style="width:100%;margin-top:5px;padding:6px;font-size:.72rem;">Download</button></div>';
    }
    markup+='</div>';
    if(audioPath){
      const audio=await zip.file(audioPath).async("string");
      markup+='<div class="field"><label>Audio text (Question + Correct Answer only)</label><textarea readonly class="im-audio" style="min-height:180px;">'+escapeHtml(audio)+'</textarea></div>'+
      '<div class="im-actions"><button class="btn secondary" data-copy-audio>Copy audio text</button><button class="btn secondary" data-download-audio>Download TXT</button></div>';
    }else{
      markup+='<div class="im-status">Audio text file not found. It will be included in batches generated after the automation update is merged.</div>';
    }
    area.innerHTML=markup;
    area.querySelectorAll("[data-file]").forEach(btn=>btn.addEventListener("click",()=>saveZipFile(zip,btn.dataset.file)));
    area.querySelector('[data-kind="questions"]')?.addEventListener("click",()=>downloadSelectedZipFiles(zip,questions,"questions"));
    area.querySelector('[data-kind="answers"]')?.addEventListener("click",()=>downloadSelectedZipFiles(zip,answers,"answers"));
    area.querySelector("[data-copy-audio]")?.addEventListener("click",async()=>{
      try{await copyText(area.querySelector(".im-audio").value);message("Audio text copied.");}catch(e){message("Copy failed: "+e.message,true);}
    });
    area.querySelector("[data-download-audio]")?.addEventListener("click",()=>{
      const blob=new Blob([area.querySelector(".im-audio").value],{type:"text/plain;charset=utf-8"});
      const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="audio_text.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
    });
  }
  async function downloadSelectedZipFiles(zip,paths,label){
    const out=new JSZip();
    for(const p of paths) out.file(fileName(p),await zip.file(p).async("uint8array"));
    const blob=await out.generateAsync({type:"blob"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=label+".zip";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  async function load(){
    const root=el("im-batches");root.innerHTML='<div class="empty">Loading GitHub Actions history...</div>';
    message("Fetching recent workflow runs...");
    try{
      const response=await callable("listInstagramBatches")({});
      batches=response.data.runs||[];
      renderBatches();updateStats();message("History updated.");
    }catch(e){root.innerHTML='<div class="empty">Unable to load batch history.</div>';message(e.message||"Could not load history.",true);}
  }
  async function generate(){
    const btn=el("im-generate");btn.disabled=true;message("Checking current workflow status...");
    try{
      const response=await callable("triggerInstagramWorkflow")({});
      message(response.data.message||"Workflow trigger sent.");
      setTimeout(load,5000);
    }catch(e){message(e.message||"Generation could not be started.",true);btn.disabled=false;}
  }
  document.addEventListener("DOMContentLoaded",()=>{
    el("im-refresh")?.addEventListener("click",load);
    el("im-generate")?.addEventListener("click",generate);
  });
  window.loadInstagramManager=load;
})();