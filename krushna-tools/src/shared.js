export const $=(selector,root=document)=>root.querySelector(selector);
export const $$=(selector,root=document)=>[...root.querySelectorAll(selector)];
export const escapeHtml=(value='')=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const formatBytes=bytes=>{if(!Number.isFinite(bytes)||bytes<0)return '—';if(bytes<1024)return `${bytes} B`;const units=['KB','MB','GB'];let n=bytes/1024,i=0;while(n>=1024&&i<units.length-1){n/=1024;i++}return `${n.toFixed(n>=10?1:2)} ${units[i]}`};
export const formatTime=seconds=>{if(!Number.isFinite(seconds))return '0:00';const s=Math.max(0,Math.floor(seconds)),h=Math.floor(s/3600),m=Math.floor((s%3600)/60),r=s%60;return h?`${h}:${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`:`${m}:${String(r).padStart(2,'0')}`};
let toastTimer;
export function toast(message){const node=$('#toast');if(!node)return;node.textContent=message;node.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove('show'),2200)}
export function downloadBlob(blob,filename){const a=document.createElement('a');const url=URL.createObjectURL(blob);a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);toast(`Download started · ${filename}`)}
export function statusBox(text,type='info'){return `<div class="status ${type} show" role="status">${escapeHtml(text)}</div>`}
export function setStatus(node,text,type='info'){if(!node)return;node.className=`status show ${type}`;node.textContent=text}
export function fileDropzone(id,accept,multiple=false,copy='Choose a file or drop it here'){return `<label class="dropzone" for="${id}"><span><span class="upload-icon">↑</span><strong>${copy}</strong><p>${multiple?'Select multiple files':'Browse from your device'} · ${accept}</p></span></label><input class="file-picker" id="${id}" type="file" accept="${accept}" ${multiple?'multiple':''}>`}
export function connectDropzone(input,onFiles){const zone=input?.previousElementSibling;if(!zone||!input)return;input.addEventListener('change',()=>onFiles([...input.files]));for(const event of ['dragenter','dragover'])zone.addEventListener(event,e=>{e.preventDefault();zone.classList.add('dragover')});for(const event of ['dragleave','drop'])zone.addEventListener(event,e=>{e.preventDefault();zone.classList.remove('dragover')});zone.addEventListener('drop',e=>onFiles([...e.dataTransfer.files]))}
export function downloadText(text,name,type='text/plain'){downloadBlob(new Blob([text],{type}),name)}
