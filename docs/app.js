import {sections,createState,applyPreset,advance,getView} from './scenes.js';
import {GeometryRenderer,drawChart} from './render.js';

const $=id=>document.getElementById(id);
const camera={yaw:-.42,pitch:.28,zoom:1};
let assets=null,currentId=2,state=null,view=null,renderers=[],playing=false,lastTime=0,accumulator=0,toastTimer=0,presenting=false,activePreset=null;
const states=new Map();
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2600)}
function setPlaying(value){playing=value;$('play-button').setAttribute('aria-pressed',String(value));$('play-button').querySelector('span').textContent=value?'Pause':'Animate';$('play-icon').innerHTML=value?'<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>':'<path d="m8 5 11 7-11 7z"/>';lastTime=performance.now()}
function section(){return sections.find(s=>s.id===currentId)||sections[0]}
function formatValue(value,control){
 if(typeof value==='string')return value;
 if(!Number.isFinite(value))return'—';
 const step=Number(control.step||.01),decimals=Math.min(4,(String(step).split('.')[1]||'').length);let text=step>=1?Math.round(value).toString():value.toFixed(decimals);
 if(control.unit==='°')return text+'°';if(control.unit==='%')return text+'%';return text+(control.unit?' '+control.unit:'');
}
function buildNavigation(){
 const nav=$('chapter-nav');nav.replaceChildren();
 for(const s of sections){const a=document.createElement('a');a.className='chapter-link';a.dataset.id=s.id;a.href='#'+s.id;const index=document.createElement('span');index.className='chapter-index';index.textContent=String(s.id).padStart(2,'0');const name=document.createElement('span');name.className='chapter-name';name.textContent=s.navTitle||(s.id===10?'Conformalized flow':s.title);a.append(index,name);a.addEventListener('click',()=>closeMenu());nav.appendChild(a)}
}
function buildControls(){
 const s=section(),presets=$('presets'),controls=$('controls');presets.replaceChildren();controls.replaceChildren();
 for(const preset of s.presets||[]){const b=document.createElement('button');b.type='button';b.className='preset-button';b.dataset.preset=preset.id;b.textContent=preset.label;b.classList.toggle('active',activePreset===preset.id);b.setAttribute('aria-pressed',String(activePreset===preset.id));b.addEventListener('click',()=>{setPlaying(false);applyPreset(currentId,state,preset.id,assets);activePreset=preset.id;buildControls();update()});presets.appendChild(b)}
 for(const control of s.controls||[]){
  const field=document.createElement('div');field.className='control-field';const label=document.createElement('label');label.className='control-label';label.htmlFor='control-'+control.key;const name=document.createElement('span');name.textContent=control.label;const output=document.createElement('output');output.className='control-value';output.dataset.key=control.key;output.htmlFor='control-'+control.key;
  label.append(name,output);field.appendChild(label);
  let input;
  if(control.type==='select'){
   input=document.createElement('select');for(const option of control.options||[]){const o=document.createElement('option');o.value=option.value??option.id??option;o.textContent=option.label??option.name??option;input.appendChild(o)}input.value=String(state[control.key]??control.default);output.hidden=true;
  }else{
   input=document.createElement('input');input.type='range';input.min=control.min;input.max=control.max;input.step=control.step??.01;input.value=state[control.key]??control.default??control.min;output.textContent=formatValue(Number(input.value),control);
  }
  input.id='control-'+control.key;input.dataset.key=control.key;input.setAttribute('aria-label',control.label);
  input.addEventListener(control.type==='select'?'change':'input',()=>{setPlaying(false);state[control.key]=control.type==='select'?input.value:Number(input.value);activePreset=null;for(const b of presets.children){b.classList.remove('active');b.setAttribute('aria-pressed','false')}output.textContent=formatValue(state[control.key],control);update()});
  field.appendChild(input);
  if(control.type!=='select'){const extents=document.createElement('div');extents.className='range-extents';const l=document.createElement('span'),r=document.createElement('span');l.textContent=control.minLabel??formatValue(control.min,control);r.textContent=control.maxLabel??formatValue(control.max,control);extents.append(l,r);field.appendChild(extents)}
  const hint=document.createElement('div');hint.className='control-hint';hint.id='hint-'+control.key;hint.hidden=true;field.appendChild(hint);controls.appendChild(field);
 }
}
function syncControls(){for(const c of section().controls||[]){
 const input=$('control-'+c.key),output=document.querySelector(`output[data-key="${c.key}"]`);if(!input)continue;
 if(document.activeElement!==input)input.value=state[c.key];if(output)output.textContent=formatValue(state[c.key],c);
 const field=input.closest('.control-field'),hint=$('hint-'+c.key);let hidden=false,disabled=false,message='';
 if(currentId===5){if(c.key==='strength')hidden=state.mode==='rotation';if(c.key==='rotation')hidden=state.mode!=='rotation';if(c.key==='atomMass')hidden=state.mode!=='atom'}
 if(currentId===12){const stage=Math.min(4,Math.max(0,Math.round(Number(state.stage)||0)));if(c.key==='bias'&&stage!==1){disabled=true;message='Adjust at stage 1: spherical coordinates.'}if(c.key==='rotation'&&stage!==1&&stage!==2){disabled=true;message='Adjust at stage 1 or 2, before alignment.'}}
 field.hidden=hidden;input.disabled=disabled;field.classList.toggle('inactive',disabled);hint.hidden=!message;hint.textContent=message;
 if(message)input.setAttribute('aria-describedby',hint.id);else input.removeAttribute('aria-describedby');
}}
function panelHeight(){
 const count=view?.panels?.length||1,w=$('panel-grid').getBoundingClientRect().width;
 if(window.innerWidth<=480)return Math.min(340,w*.96);
 if(count===1)return presenting?465:410;
 const per=w/count;
 return Math.max(250,Math.min(presenting?465:395,per*1.03));
}
function ensurePanels(panels){
 const grid=$('panel-grid');grid.className='panel-grid'+(panels.length===1?' single':panels.length>=3?' triple':'');
 if(renderers.length!==panels.length){
  renderers=[];grid.replaceChildren();
  for(const p of panels){const box=document.createElement('div');box.className='geometry-panel';const head=document.createElement('div');head.className='panel-head';const title=document.createElement('div');title.className='panel-title';const sub=document.createElement('div');sub.className='panel-subtitle';head.append(title,sub);const canvas=document.createElement('canvas');canvas.setAttribute('role','img');box.append(head,canvas);grid.appendChild(box);renderers.push(new GeometryRenderer(canvas,camera,redrawGeometry))}
 }
 const h=panelHeight();panels.forEach((p,i)=>{const r=renderers[i],box=r.canvas.parentElement;box.querySelector('.panel-title').textContent=p.title||'';box.querySelector('.panel-subtitle').textContent=p.subtitle||'';r.canvas.setAttribute('aria-label',(p.title||'3D geometry')+'. '+(p.subtitle||'')+' Drag to orbit, scroll to zoom.');if(Math.abs(r.width-r.canvas.getBoundingClientRect().width)>.5||Math.abs(r.height-h)>.5||!r.canvas.width)r.resize(h)});
}
function redrawGeometry(){if(!view)return;ensurePanels(view.panels||[]);view.panels.forEach((p,i)=>renderers[i].draw(p,$('wireframe').checked))}
function renderMetrics(metrics){
 const parent=$('metrics');if(parent.children.length!==metrics.length){parent.replaceChildren();for(const m of metrics){const n=document.createElement('div');n.className='metric';const label=document.createElement('div');label.className='metric-label';const value=document.createElement('div');value.className='metric-value';n.append(label,value);parent.appendChild(n)}}
 metrics.forEach((m,i)=>{const n=parent.children[i];n.dataset.tone=m.tone||'';n.querySelector('.metric-label').textContent=m.label;const value=n.querySelector('.metric-value');value.replaceChildren(document.createTextNode(typeof m.value==='number'?(Math.abs(m.value)>0&&Math.abs(m.value)<.001?m.value.toExponential(2):Number.isInteger(m.value)?String(m.value):m.value.toFixed(3)):String(m.value??'—')));if(m.unit){const unit=document.createElement('span');unit.className='metric-unit';unit.textContent=m.unit;value.appendChild(unit)}});
}
function renderLegend(items){
 const el=$('legend');el.replaceChildren();
 if(!items?.length){const a=document.createElement('span');a.className='legend-item';a.textContent=view.panels?.some(p=>p.mesh?.values)?'Low':'Shared camera';el.appendChild(a);if(view.panels?.some(p=>p.mesh?.values)){const ramp=document.createElement('span');ramp.className='heat-ramp';el.appendChild(ramp);const b=document.createElement('span');b.textContent='High';el.appendChild(b)}return}
 for(const raw of items){const item=typeof raw==='string'?{label:raw}:raw;const span=document.createElement('span');span.className='legend-item';if(item.color){const sw=document.createElement('i');sw.className='legend-swatch';sw.style.background=item.color;span.appendChild(sw)}span.appendChild(document.createTextNode(item.label||item.name||''));el.appendChild(span)}
}
function update(){
 if(!assets||!state)return;
 try{view=getView(currentId,state,assets);if(!view.panels?.length)throw new Error('This experiment did not return a visual.');redrawGeometry();renderMetrics(view.metrics||[]);renderLegend(view.legend);$('equation').textContent=view.equation||section().equation||'';$('insight').textContent=view.insight||'';$('method-tag').textContent=view.method||view.note||section().method||((currentId===10)?'Computed synthetic cMCF · area normalized':currentId===11?'Proposed workflow · analytic surrogate, not a trained model':currentId===8?'Synthetic signal · one-axis slice of SO(3)':'Interactive mathematical example');$('section-source').textContent=view.source||section().source||'Möbius Registration · Baden, Crane & Kazhdan (2018)';$('chart-block').hidden=!view.chart;if(view.chart){$('chart-heading').textContent=view.chart.title||'NUMERICAL TRACE';drawChart($('chart'),view.chart,$('chart-legend'))}syncControls();$('loading-state').hidden=true;
 }catch(error){console.error('Experiment rendering failed',currentId,error);setPlaying(false);$('loading-state').hidden=false;$('loading-state').textContent='This experiment could not be displayed. Try Reset.';toast('An experiment error occurred. Please try Reset.');}
}
function loadSection(id){
 const s=sections.find(s=>s.id===id);if(!s)return;setPlaying(false);currentId=id;activePreset=null;
 if(!states.has(id))states.set(id,createState(id,assets));state=states.get(id);view=null;
 $('section-eyebrow').textContent=s.eyebrow||'INTERACTIVE GEOMETRY';$('section-title').textContent=s.title;$('section-subtitle').textContent=s.description||'';$('chapter-counter').textContent=String(id).padStart(2,'0')+' / '+String(sections.length).padStart(2,'0');
 document.title=s.title+' — Möbius Atlas';for(const a of $('chapter-nav').children){const active=Number(a.dataset.id)===id;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 $('previous-section').disabled=id===sections[0].id;$('next-section').disabled=id===sections.at(-1).id;buildControls();update();window.scrollTo({top:0,behavior:'instant'});
}
function navigate(delta){const i=sections.findIndex(s=>s.id===currentId),s=sections[i+delta];if(s)location.hash=String(s.id)}
function closeMenu(){$('sidebar').classList.remove('open');$('menu-toggle').setAttribute('aria-expanded','false')}
function togglePresent(){presenting=!presenting;document.body.classList.toggle('presenting',presenting);$('present-button').querySelector('span').textContent=presenting?'Exit presentation':'Present';if(presenting){document.documentElement.requestFullscreen?.().catch(()=>{})}else if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});requestAnimationFrame(()=>{redrawGeometry();if(view?.chart)drawChart($('chart'),view.chart,$('chart-legend'))})}
function capture(){
 if(!renderers.length)return;const w=Math.min(2100,Math.max(1200,renderers.reduce((s,r)=>s+r.canvas.width,0))),pad=60,h=850,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#f8fbfd';x.fillRect(0,0,w,h);x.fillStyle='#244655';x.font='500 18px sans-serif';x.fillText('MÖBIUS ATLAS  /  '+String(currentId).padStart(2,'0'),pad,58);x.fillStyle='#172d40';x.font='500 43px sans-serif';x.fillText(section().title,pad,118);x.fillStyle='#66808f';x.font='20px sans-serif';x.fillText(section().description||'',pad,155);const cw=(w-pad*2)/renderers.length;
 renderers.forEach((r,i)=>{const ix=pad+i*cw,ratio=Math.min(cw/r.canvas.width,490/r.canvas.height),dw=r.canvas.width*ratio,dh=r.canvas.height*ratio;x.font='500 18px sans-serif';x.fillStyle='#365a6f';x.textAlign='center';x.fillText(view.panels[i].title||'',ix+cw/2,207);x.drawImage(r.canvas,ix+(cw-dw)/2,235,dw,dh)});x.textAlign='left';x.font='19px serif';x.fillStyle='#476778';x.fillText(view.equation||'',pad,760);x.font='14px sans-serif';x.fillStyle='#8293a0';x.fillText(view.method||$('method-tag').textContent,pad,803);const a=document.createElement('a');a.download='mobius-atlas-'+String(currentId).padStart(2,'0')+'.png';a.href=c.toDataURL('image/png');a.click();toast('The current view was saved as an image.');
}

$('previous-section').addEventListener('click',()=>navigate(-1));$('next-section').addEventListener('click',()=>navigate(1));
$('play-button').addEventListener('click',()=>{if(!assets)return;setPlaying(!playing)});
$('reset-experiment').addEventListener('click',()=>{if(!assets)return;setPlaying(false);state=createState(currentId,assets);states.set(currentId,state);activePreset=null;buildControls();update()});
$('wireframe').addEventListener('change',redrawGeometry);
$('reset-view').addEventListener('click',()=>{Object.assign(camera,{yaw:-.42,pitch:.28,zoom:1});redrawGeometry()});
$('menu-toggle').addEventListener('click',()=>{const open=$('sidebar').classList.toggle('open');$('menu-toggle').setAttribute('aria-expanded',String(open))});$('sidebar-scrim').addEventListener('click',closeMenu);
$('present-button').addEventListener('click',togglePresent);$('save-image').addEventListener('click',capture);
$('source-button').addEventListener('click',()=>{closeMenu();$('sources-dialog').showModal()});$('close-sources').addEventListener('click',()=>$('sources-dialog').close());$('sources-dialog').addEventListener('click',e=>{if(e.target===$('sources-dialog')){const r=$('sources-dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('sources-dialog').close()}});
window.addEventListener('hashchange',()=>{if(assets)loadSection(Number(location.hash.slice(1))||2)});
document.addEventListener('keydown',e=>{if($('sources-dialog').open)return;const tag=e.target.tagName;if(['INPUT','SELECT','TEXTAREA'].includes(tag))return;if(e.key==='ArrowRight'){e.preventDefault();navigate(1)}else if(e.key==='ArrowLeft'){e.preventDefault();navigate(-1)}else if(e.code==='Space'&&!['BUTTON','A'].includes(tag)){e.preventDefault();setPlaying(!playing)}else if(e.key.toLowerCase()==='p'){e.preventDefault();togglePresent()}else if(e.key==='Escape')closeMenu()});
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&presenting){presenting=false;document.body.classList.remove('presenting');$('present-button').querySelector('span').textContent='Present';redrawGeometry()}});
let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{redrawGeometry();if(view?.chart)drawChart($('chart'),view.chart,$('chart-legend'))},70)});
document.addEventListener('visibilitychange',()=>{if(document.hidden)setPlaying(false)});
function frame(now){const dt=lastTime?Math.min(.1,(now-lastTime)/1000):0;lastTime=now;if(playing&&assets){accumulator+=dt;if(accumulator>=1/24){try{advance(currentId,state,assets,accumulator);update()}catch(e){console.error(e);setPlaying(false)}accumulator=0}}requestAnimationFrame(frame)}
requestAnimationFrame(frame);
buildNavigation();
try{
 const response=await fetch('./assets/cmcf.json');if(!response.ok)throw new Error('Geometry data could not be loaded.');assets={cmcf:await response.json()};const id=Number(location.hash.slice(1))||2;loadSection(id);window.__atlas={sections,assets,get currentId(){return currentId},get state(){return state},get view(){return view},loadSection,update,applyPreset:(preset)=>{applyPreset(currentId,state,preset,assets);buildControls();update()}};
}catch(error){console.error('Atlas initialization failed',error);$('loading-state').textContent='The geometry could not be loaded. Refresh to try again.';$('play-button').disabled=true;}
