import { tools, categories } from './tools.js';
import { $, $$, escapeHtml } from './shared.js';
import { renderPdfTool, initPdfTool } from './pdf-tools.js';
import { renderTextTool, initTextTool } from './text-editor.js';
import { renderUtility, initUtility } from './audio-utilities.js';
import { renderMediaTool, initRecorder } from './media-tools.js';
import { renderImageTool, initImageTool } from './image-tools.js';

const view=$('#view'),search=$('#globalSearch'),sidebar=$('#sidebar'),palette=$('#commandPalette'),paletteSearch=$('#paletteSearch'),paletteResults=$('#paletteResults');
let category='All',activeTool=null,query='',paletteIndex=0,cleanupTool=null;
const categoriesInOrder=['PDF Tools','Text Editor','Audio & Media','Image Tools','Utilities'];
const suiteTone={'PDF Tools':'rose','Text Editor':'blue','Audio & Media':'violet','Image Tools':'emerald','Utilities':'amber'};
const readIds=key=>{try{const value=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(value)?value.filter(id=>tools.some(t=>t.id===id)):[]}catch{return[]}};
let favorites=readIds('krushna-tools-favorites'),recent=readIds('krushna-tools-recent');
function saveIds(key,list){try{localStorage.setItem(key,JSON.stringify(list))}catch{}}
function filtered(){return tools.filter(t=>(category==='All'||t.category===category)&&`${t.name} ${t.description} ${t.category}`.toLowerCase().includes(query.trim().toLowerCase()))}

function sectionTitle(title,meta,tone){return `<div class="section-title"><h2>${tone?`<span class="suite-dot tone-${tone}"></span>`:''}${escapeHtml(title)}</h2><span>${meta}</span></div>`}
function quickSection(title,meta,body){return `<section class="quick-section">${sectionTitle(title,meta)}<div class="tool-grid">${body}</div></section>`}

function renderHome(){
  cleanupTool?.();cleanupTool=null;activeTool=null;
  $('#breadcrumbs').innerHTML=`<span>Workspace</span><i>/</i><b>${escapeHtml(category==='All'?'All tools':category)}</b>`;
  const found=filtered();
  const tabs=categories.map(item=>`<button class="tab ${category===item?'active':''}" data-tab="${escapeHtml(item)}">${escapeHtml(item)}</button>`).join('');
  let content='';
  if(!found.length){
    content=`<div class="no-results"><strong>No tools found</strong>Try another search or choose a different category.</div>`;
  }else if(category==='All'&&!query.trim()){
    const pinned=tools.filter(t=>favorites.includes(t.id)),recentTools=recent.map(id=>tools.find(t=>t.id===id)).filter(Boolean);
    content+=quickSection('Quick access','Pin the tools you use most',pinned.length?pinned.map(card).join(''):`<div class="quick-empty"><span>☆</span><strong>No favorites yet</strong><p>Tap the star on any tool to pin it here.</p></div>`);
    content+=quickSection('Recently used',`Your last ${recentTools.length||'few'} tools`,recentTools.length?recentTools.map(card).join(''):`<div class="quick-empty"><span>◷</span><strong>Your recent tools will appear here</strong><p>Open any tool and it will be easy to find next time.</p></div>`);
    for(const group of categoriesInOrder){
      const groupTools=found.filter(t=>t.category===group);
      if(groupTools.length)content+=`<section class="tool-section">${sectionTitle(group,`${groupTools.length} ${groupTools.length===1?'tool':'tools'}`,suiteTone[group])}<div class="tool-grid">${groupTools.map(card).join('')}</div></section>`;
    }
  }else{
    const tone=category==='All'?null:suiteTone[category];
    content=`<section class="tool-section">${sectionTitle(category==='All'?'Search results':category,`${found.length} ${found.length===1?'tool':'tools'}`,tone)}<div class="tool-grid">${found.map(card).join('')}</div></section>`;
  }
  view.innerHTML=`<div class="welcome-row"><div><div class="eyebrow">A little more done, every day</div><h1>Good tools. Clear mind.</h1><p>Useful little tools for the work in front of you.</p></div><span class="date-chip"><i></i>Private by design</span></div><div class="category-tabs" role="tablist" aria-label="Filter by category">${tabs}</div><div id="toolContent">${content}</div>`;
  $$('[data-tab]',view).forEach(btn=>btn.onclick=()=>{category=btn.dataset.tab;syncNav();renderHome()});
  $$('[data-tool]',view).forEach(btn=>btn.onclick=()=>openTool(btn.dataset.tool));
  $$('[data-fav]',view).forEach(btn=>btn.onclick=e=>{e.stopPropagation();toggleFavorite(btn.dataset.fav)});
}

function card(tool){
  const pinned=favorites.includes(tool.id);
  return `<article class="tool-card tone-${tool.tone}"><button class="tool-card-open" type="button" data-tool="${tool.id}" aria-label="Open ${escapeHtml(tool.name)}"><span class="tool-top"><span class="tool-icon tone-${tool.tone}">${tool.icon}</span><span class="tool-arrow">→</span></span><h3>${escapeHtml(tool.name)}</h3><p>${escapeHtml(tool.description)}</p><span class="tool-tag">${tool.tag}</span></button><button type="button" class="favorite-btn ${pinned?'is-favorite':''}" data-fav="${tool.id}" aria-label="${pinned?'Unpin':'Pin'} ${escapeHtml(tool.name)}" title="${pinned?'Remove from':'Add to'} favorites">${pinned?'★':'☆'}</button></article>`;
}

function toggleFavorite(id){favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[id,...favorites];saveIds('krushna-tools-favorites',favorites);renderHome()}

function openTool(id){
  const tool=tools.find(t=>t.id===id);if(!tool)return;
  cleanupTool?.();cleanupTool=null;activeTool=id;
  recent=[id,...recent.filter(x=>x!==id)].slice(0,5);saveIds('krushna-tools-recent',recent);
  $('#breadcrumbs').innerHTML=`<span>Workspace</span><i>/</i><b>${escapeHtml(tool.category)}</b><i>/</i><b>${escapeHtml(tool.name)}</b>`;
  const selector=tools.map(t=>`<option value="${t.id}" ${t.id===id?'selected':''}>${escapeHtml(t.name)}</option>`).join('');
  let body;
  if(tool.category==='PDF Tools')body=renderPdfTool(id);
  else if(tool.category==='Text Editor')body=renderTextTool(id);
  else if(tool.category==='Audio & Media')body=id==='audio-record'?renderMediaTool():renderUtility(id);
  else if(tool.category==='Image Tools')body=renderImageTool(id);
  else body=renderUtility(id);
  view.innerHTML=`<div class="workspace-head"><button class="back-link" id="goBack">← &nbsp;Back to tools</button><div class="eyebrow">${escapeHtml(tool.category)}</div><h1>${escapeHtml(tool.name)}</h1><p>${escapeHtml(tool.description)}</p></div><section class="workspace tone-${tool.tone}" aria-label="${escapeHtml(tool.name)} workspace">${body}</section><div class="workspace-switch"><label class="helper-text" for="switchTool">Want another tool?</label><select class="select-input" id="switchTool" style="max-width:290px;margin-top:6px">${selector}</select></div>`;
  $('#goBack').onclick=renderHome;
  $('#switchTool').onchange=e=>openTool(e.target.value);
  if(tool.category==='PDF Tools')initPdfTool(id);
  else if(tool.category==='Text Editor')initTextTool(id);
  else if(tool.category==='Audio & Media')cleanupTool=id==='audio-record'?initRecorder():initUtility(id);
  else if(tool.category==='Image Tools')cleanupTool=initImageTool(id);
  else initUtility(id);
  view.focus({preventScroll:true});window.scrollTo({top:0,behavior:'smooth'});
}

function syncNav(){$$('.nav-item').forEach(button=>{const selected=button.dataset.category===category;button.classList.toggle('active',selected);button.setAttribute('aria-current',selected?'page':'false')})}

function showPalette(){palette.classList.remove('hidden');paletteSearch.value='';paletteIndex=0;renderPalette();requestAnimationFrame(()=>paletteSearch.focus())}
function hidePalette(){palette.classList.add('hidden');search.focus()}
function renderPalette(){
  const term=paletteSearch.value.trim().toLowerCase(),results=tools.filter(t=>`${t.name} ${t.category} ${t.description}`.toLowerCase().includes(term)).slice(0,12);
  paletteIndex=Math.min(paletteIndex,Math.max(0,results.length-1));
  paletteResults.innerHTML=results.length?results.map((tool,index)=>`<button class="palette-item ${index===paletteIndex?'selected':''}" data-palette-tool="${tool.id}"><span class="tool-icon tone-${tool.tone}">${tool.icon}</span><span><b>${escapeHtml(tool.name)}</b><small>${escapeHtml(tool.category)}</small></span><kbd>↵</kbd></button>`).join(''):`<div class="palette-empty">No matching tools</div>`;
  $$('[data-palette-tool]',paletteResults).forEach(btn=>btn.onclick=()=>{hidePalette();openTool(btn.dataset.paletteTool)});
}

function applyTheme(dark){
  document.body.classList.toggle('dark',dark);
  $('#themeToggle').textContent=dark?'☼':'☾';
  $('#themeToggle').setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#0B0F19':'#F8FAFC');
}
let savedTheme=null;try{savedTheme=localStorage.getItem('krushna-tools-theme')}catch{}
applyTheme(savedTheme?savedTheme==='dark':!!window.matchMedia?.('(prefers-color-scheme: dark)').matches);
$('#themeToggle').onclick=()=>{const dark=!document.body.classList.contains('dark');applyTheme(dark);try{localStorage.setItem('krushna-tools-theme',dark?'dark':'light')}catch{}};

$$('.nav-item').forEach(button=>button.addEventListener('click',()=>{category=button.dataset.category;search.value='';query='';syncNav();sidebar.classList.remove('open');renderHome()}));
search.addEventListener('input',()=>{query=search.value;renderHome()});
paletteSearch.addEventListener('input',()=>{paletteIndex=0;renderPalette()});
$('#openPalette').onclick=showPalette;
palette.addEventListener('click',e=>{if(e.target===palette)hidePalette()});
$('#mobileMenu').onclick=()=>sidebar.classList.toggle('open');
document.addEventListener('click',e=>{if(window.innerWidth<=820&&!sidebar.contains(e.target)&&!$('#mobileMenu').contains(e.target))sidebar.classList.remove('open')});
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();palette.classList.contains('hidden')?showPalette():hidePalette();return}
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)&&!document.activeElement?.isContentEditable){e.preventDefault();search.focus()}
  if(!palette.classList.contains('hidden')){
    if(e.key==='Escape'){e.preventDefault();hidePalette()}
    else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const count=paletteResults.querySelectorAll('[data-palette-tool]').length;if(count)paletteIndex=(paletteIndex+(e.key==='ArrowDown'?1:-1)+count)%count;renderPalette()}
    else if(e.key==='Enter'){e.preventDefault();paletteResults.querySelector('.palette-item.selected')?.click()}
  }else if(e.key==='Escape'&&document.activeElement===search){search.value='';query='';renderHome();search.blur()}
});
renderHome();
