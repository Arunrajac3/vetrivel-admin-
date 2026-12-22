(function () {
'use strict';
const $=id=>document.getElementById(id), editor=()=>$('sm-editor'); let busy=false;
function setStatus(s,bad){const e=$('sm-status');if(e){e.textContent=s;e.style.color=bad?'#b42318':'var(--muted)';}}
function esc(v){return String(v||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function clean(input){
 const d=new DOMParser().parseFromString(String(input||''),'text/html'), allowed=new Set(['P','BR','DIV','H2','H3','H4','B','STRONG','I','EM','U','UL','OL','LI','BLOCKQUOTE','TABLE','THEAD','TBODY','TR','TH','TD','HR']);
 const walk=n=>[...n.childNodes].forEach(ch=>{if(ch.nodeType===1){if(!allowed.has(ch.tagName)){const f=d.createDocumentFragment();while(ch.firstChild)f.appendChild(ch.firstChild);ch.replaceWith(f);}else{[...ch.attributes].forEach(a=>ch.removeAttribute(a.name));walk(ch);}}else if(ch.nodeType!==3)ch.remove();});
 walk(d.body);return d.body.innerHTML;
}
function content(){return clean(editor().innerHTML);}
function preview(){
 $('sm-preview-title').textContent=$('sm-title').value.trim()||'Study Material Title';
 $('sm-preview-subtitle').textContent=[$('sm-subtitle').value.trim(),$('sm-topic').value.trim()].filter(Boolean).join(' · ');
 $('sm-preview-content').innerHTML=content()||'உங்கள் content இங்கே preview ஆகும்.';
}
function format(cmd,val){editor().focus();document.execCommand(cmd,false,val||null);preview();}
function table(){editor().focus();document.execCommand('insertHTML',false,'<table><tbody><tr><th>தலைப்பு</th><th>விவரம்</th></tr><tr><td>குறிப்பு 1</td><td>விளக்கம்</td></tr><tr><td>குறிப்பு 2</td><td>விளக்கம்</td></tr></tbody></table><p></p>');preview();}
async function libs(){
 const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('PDF library load ஆகவில்லை.'));document.head.appendChild(s);});
 if(!window.html2canvas)await load('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
 if(!window.jspdf||!window.jspdf.jsPDF)await load('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
}
const styles='<style>.sm-pdf-page{box-sizing:border-box;width:794px;height:1123px;background:#fff;color:#172b46;padding:42px 54px 54px;position:relative;overflow:hidden;font-family:"Noto Sans Tamil",sans-serif;font-size:13px;line-height:1.8}.sm-pdf-head{display:flex;align-items:center;gap:12px;border-bottom:3px solid #163b70;padding-bottom:12px}.sm-pdf-logo{width:46px;height:46px;object-fit:contain}.sm-pdf-brand{font-size:19px;font-weight:800;letter-spacing:.5px;color:#163b70}.sm-pdf-tag{font-size:10px;color:#9a7129;margin-left:auto}.sm-pdf-title{font-size:23px;line-height:1.4;color:#163b70;margin:23px 0 2px}.sm-pdf-subtitle{font-size:12px;color:#9a7129;font-weight:700}.sm-pdf-rule{border:0;border-top:1px solid #d8e2ee;margin:13px 0 18px}.sm-pdf-body{font-size:13px;line-height:1.85;overflow-wrap:anywhere}.sm-pdf-body h2{font-size:18px;color:#174b8b;margin:18px 0 7px}.sm-pdf-body h3{font-size:15px;color:#174b8b;margin:14px 0 6px}.sm-pdf-body h4{font-size:14px;color:#174b8b;margin:12px 0 5px}.sm-pdf-body p{margin:0 0 9px}.sm-pdf-body ul,.sm-pdf-body ol{padding-left:27px;margin:5px 0 12px}.sm-pdf-body li{margin:0 0 5px}.sm-pdf-body blockquote{margin:10px 0;padding:8px 12px;border-left:3px solid #b28a45;background:#f5f8fc}.sm-pdf-body table{width:100%;border-collapse:collapse;margin:12px 0;font-size:12px}.sm-pdf-body th{background:#eaf1fa;color:#163b70}.sm-pdf-body th,.sm-pdf-body td{border:1px solid #cbd8e7;padding:7px 8px;vertical-align:top}.sm-pdf-foot{position:absolute;bottom:20px;left:54px;right:54px;border-top:1px solid #d8e2ee;padding-top:8px;display:flex;justify-content:space-between;font-size:9px;color:#31577f}</style>';
function shell(title,sub,body,n,total,first){
 const head='<header class="sm-pdf-head"><img class="sm-pdf-logo" src="assets/logo.png" crossorigin="anonymous"><div class="sm-pdf-brand">VETRIVEL TNPSC</div><div class="sm-pdf-tag">வேலுடன் வெற்றியை நோக்கி.</div></header>';
 const cover=first?'<h1 class="sm-pdf-title">'+esc(title)+'</h1>'+(sub?'<div class="sm-pdf-subtitle">'+esc(sub)+'</div>':'')+'<hr class="sm-pdf-rule">':'';
 return styles+'<section class="sm-pdf-page">'+head+cover+'<main class="sm-pdf-body">'+body+'</main><footer class="sm-pdf-foot"><span>www.vetriveltnpsc.in · @vetriveltnpsc</span><span>'+n+' / '+total+'</span></footer></section>';
}
function paginate(html){
 const source=document.createElement('div');source.innerHTML=html;const blocks=[...source.children],pages=[];let cur=[],weight=0;
 blocks.forEach(block=>{const clone=block.cloneNode(true),w=Math.max(1,Math.ceil((clone.textContent||'').length/55)+clone.querySelectorAll('tr').length*2+clone.querySelectorAll('li').length);if(cur.length&&weight+w>820){pages.push(cur.join(''));cur=[];weight=0;}cur.push(clone.outerHTML);weight+=w;});
 if(cur.length||!pages.length)pages.push(cur.join(''));return pages;
}
async function generate(){
 if(busy)return;const title=$('sm-title').value.trim(),sub=[$('sm-subtitle').value.trim(),$('sm-topic').value.trim()].filter(Boolean).join(' · '),html=content();
 if(!title){setStatus('Study Material Title அவசியம்.',true);$('sm-title').focus();return;}
 if(!editor().innerText.trim()){setStatus('முதலில் Study Material content சேர்க்கவும்.',true);editor().focus();return;}
 busy=true;$('sm-generate').disabled=true;const root=document.createElement('div');root.style.cssText='position:fixed;left:0;top:0;width:794px;z-index:2147483647;pointer-events:none;background:#fff';document.body.appendChild(root);
 try{
  setStatus('⏳ PDF libraries load ஆகின்றன...');await libs();if(document.fonts&&document.fonts.ready)await document.fonts.ready;
  const pages=paginate(html),pdf=new window.jspdf.jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});
  for(let i=0;i<pages.length;i++){
   setStatus('⏳ Study Material PDF உருவாகிறது... '+(i+1)+' / '+pages.length+' pages');
   root.innerHTML=shell(title,sub,pages[i],i+1,pages.length,i===0);
   if(document.fonts&&document.fonts.load){await document.fonts.load('13px "Noto Sans Tamil"','தமிழ் கல்வி குறிப்புகள்');await document.fonts.ready;}
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const canvas=await window.html2canvas(root.querySelector('.sm-pdf-page'),{scale:1.5,backgroundColor:'#fff',useCORS:true,width:794,height:1123,windowWidth:794,logging:false});
   if(i)pdf.addPage();pdf.addImage(canvas.toDataURL('image/jpeg',.93),'JPEG',0,0,210,297,undefined,'FAST');canvas.width=1;canvas.height=1;
  }
  const slug=title.replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,80)||'study-material';
  pdf.save('vetrivel-study-material-'+slug+'.pdf');setStatus('✅ Study Material PDF download தொடங்கியது · '+pages.length+' pages.');
 }catch(e){setStatus('❌ PDF உருவாக்க முடியவில்லை: '+e.message,true);}
 finally{root.remove();busy=false;$('sm-generate').disabled=false;}
}
function init(){
 if(!editor())return;
 document.querySelectorAll('.sm-format').forEach(b=>{b.addEventListener('mousedown',e=>e.preventDefault());b.addEventListener('click',()=>format(b.dataset.block?'formatBlock':b.dataset.cmd,b.dataset.block||b.dataset.value));});
 $('sm-insert-table').addEventListener('click',table);
 ['sm-title','sm-subtitle','sm-topic'].forEach(id=>$(id).addEventListener('input',preview));
 editor().addEventListener('input',preview);
 editor().addEventListener('paste',e=>{e.preventDefault();document.execCommand('insertText',false,(e.clipboardData||window.clipboardData).getData('text/plain'));preview();});
 $('sm-preview-btn').addEventListener('click',preview);$('sm-generate').addEventListener('click',generate);
 $('sm-clear').addEventListener('click',()=>{if(!editor().innerText.trim()||confirm('Study Material content முழுவதையும் clear செய்யவா?')){editor().innerHTML='';preview();setStatus('Content clear செய்யப்பட்டது.');}});
 preview();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();