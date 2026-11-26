const TAU=Math.PI*2;
const PALETTE=['#264b91','#367fc0','#4cb3ce','#99d5c4','#f2b574'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normalize=p=>{const n=Math.hypot(...p)||1;return p.map(x=>x/n)};
const rgb=h=>{if(!h||h[0]!=='#')return[75,155,177];if(h.length===4)h='#'+h.slice(1).split('').map(c=>c+c).join('');return[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]};
const toColor=(a,k=1)=>`rgb(${a.map(v=>Math.round(clamp(v*k,0,255))).join(',')})`;
export function heatColor(t){const f=clamp(t,0,1)*(PALETTE.length-1),i=Math.min(PALETTE.length-2,Math.floor(f)),u=f-i,a=rgb(PALETTE[i]),b=rgb(PALETTE[i+1]);return a.map((v,j)=>v+(b[j]-v)*u)}
function sphereMesh(){
 const vertices=[[0,0,1]],faces=[],nu=40,nv=20;
 for(let j=1;j<nv;j++)for(let i=0;i<nu;i++){const t=j*Math.PI/nv,a=i*TAU/nu;vertices.push([Math.sin(t)*Math.cos(a),Math.sin(t)*Math.sin(a),Math.cos(t)])}
 const bottom=vertices.length;vertices.push([0,0,-1]);
 for(let i=0;i<nu;i++)faces.push([0,1+i,1+(i+1)%nu]);
 for(let j=0;j<nv-2;j++)for(let i=0;i<nu;i++){const a=1+j*nu+i,b=1+j*nu+(i+1)%nu,c=a+nu,d=b+nu;faces.push([a,c,b],[b,c,d])}
 for(let i=0;i<nu;i++)faces.push([bottom,1+(nv-2)*nu+(i+1)%nu,1+(nv-2)*nu+i]);
 return{vertices,faces};
}
const BASE=sphereMesh();
function pathRound(ctx,x,y,w,h,r=5){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}

export class GeometryRenderer{
 constructor(canvas,camera,onCamera){
  this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:true});this.camera=camera;this.onCamera=onCamera;this.panel=null;this.width=300;this.height=320;this.wire=true;
  let drag=null;
  canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{if(!drag)return;this.camera.yaw+=(e.clientX-drag.x)*.009;this.camera.pitch=clamp(this.camera.pitch-(e.clientY-drag.y)*.007,-1.3,1.3);drag={x:e.clientX,y:e.clientY};onCamera()});
  const end=()=>{drag=null};canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
  canvas.addEventListener('wheel',e=>{e.preventDefault();this.camera.zoom=clamp(this.camera.zoom*Math.exp(-e.deltaY*.001),.65,1.7);onCamera()},{passive:false});
  canvas.addEventListener('dblclick',()=>{this.camera.yaw=-.42;this.camera.pitch=.28;this.camera.zoom=1;onCamera()});
  canvas.setAttribute('tabindex','0');canvas.addEventListener('keydown',e=>{if(e.key==='+'||e.key==='='){this.camera.zoom=clamp(this.camera.zoom*1.1,.65,1.7);onCamera();e.preventDefault()}if(e.key==='-'){this.camera.zoom=clamp(this.camera.zoom/1.1,.65,1.7);onCamera();e.preventDefault()}});
 }
 resize(height){
  const width=Math.max(160,this.canvas.getBoundingClientRect().width);this.width=width;this.height=height;
  const dpr=Math.min(2,window.devicePixelRatio||1);this.canvas.width=Math.round(width*dpr);this.canvas.height=Math.round(height*dpr);this.canvas.style.height=height+'px';this.ctx.setTransform(dpr,0,0,dpr,0,0);this.dpr=dpr;
 }
 cameraPoint(p){const c=Math.cos(this.camera.yaw),s=Math.sin(this.camera.yaw),a=Math.cos(this.camera.pitch),b=Math.sin(this.camera.pitch),u=c*p[0]+s*p[1],v=-s*p[0]+c*p[1];return[u,a*p[2]-b*v,b*p[2]+a*v]}
 project(p){const v=this.cameraPoint(this.panel?.center?sub(p,this.panel.center):p);return[this.cx+this.scale*v[0],this.cy-this.scale*v[1],v[2]]}
 draw(panel,wire=true){
  this.panel=panel;this.wire=wire;const ctx=this.ctx,w=this.width,h=this.height;ctx.clearRect(0,0,w,h);
  this.cx=w/2;this.cy=h*.49;this.radius=panel.radius||1.34;this.scale=Math.min(w*.43,h*.44)/this.radius*this.camera.zoom;
  if(panel.kind==='bars'){this.drawBars(panel);return}
  this.drawFloor();
  let mesh=panel.mesh;
  if(!mesh&&panel.sphere&&panel.style!=='points'&&(!panel.points||panel.points.length<10))mesh={vertices:panel.map?BASE.vertices.map(panel.map):BASE.vertices,faces:BASE.faces};
  if(mesh&&mesh.vertices?.length&&mesh.faces?.length)this.drawMesh(mesh,panel);
  else if(panel.sphere)this.drawSphereGhost();
  if(panel.grid)this.drawGrid(panel.map);
  if(panel.lines)for(const line of panel.lines)this.drawLine(line);
  if(panel.points)this.drawPoints(panel.points);
  if(panel.vectors)for(const v of panel.vectors)this.drawVector(v);
  if(panel.markers)for(const m of panel.markers)this.drawMarker(m);
  this.drawAxes();
 }
 drawFloor(){
  const c=this.ctx,y=this.cy+this.scale*1.06;
  c.save();c.strokeStyle='#c4d3df';c.globalAlpha=.3;c.lineWidth=.65;
  for(let k=-2;k<=2;k++){const p0=this.project([-1.6,k*.55,-1.12]),p1=this.project([1.6,k*.55,-1.12]);c.beginPath();c.moveTo(p0[0],p0[1]);c.lineTo(p1[0],p1[1]);c.stroke();const q0=this.project([k*.55,-1.6,-1.12]),q1=this.project([k*.55,1.6,-1.12]);c.beginPath();c.moveTo(q0[0],q0[1]);c.lineTo(q1[0],q1[1]);c.stroke()}
  c.restore();
 }
 drawSphereGhost(){
  const c=this.ctx,r=this.scale;c.save();const grad=c.createRadialGradient(this.cx-r*.3,this.cy-r*.4,r*.1,this.cx,this.cy,r);grad.addColorStop(0,'rgba(255,255,255,.60)');grad.addColorStop(.75,'rgba(223,236,243,.25)');grad.addColorStop(1,'rgba(192,212,226,.18)');c.fillStyle=grad;c.strokeStyle='#b9cbd9';c.lineWidth=.8;c.beginPath();c.arc(this.cx,this.cy,r,0,TAU);c.fill();c.stroke();c.restore();
 }
 drawMesh(mesh,panel){
  const c=this.ctx,vertices=mesh.vertices,projected=vertices.map(p=>this.project(p)),rotated=vertices.map(p=>this.cameraPoint(p));
  let min=0,max=1;
  if(mesh.values?.length){const finite=mesh.values.filter(Number.isFinite);min=panel.heatRange?.[0]??Math.min(...finite);max=panel.heatRange?.[1]??Math.max(...finite);if(!Number.isFinite(min))min=0;if(!Number.isFinite(max)||max-min<1e-10)max=min+1}
  const faces=mesh.faces.map(face=>({face,z:face.reduce((s,i)=>s+projected[i][2],0)/face.length})).sort((a,b)=>a.z-b.z);
  const base=rgb(panel.baseColor||'#8bc9d4'),light=normalize([-.35,.7,1]);
  c.save();c.lineJoin='round';
  for(const {face} of faces){
   if(face.length<3)continue;const p=projected[face[0]],q=projected[face[1]],r=projected[face[2]];
   let n=cross(sub(rotated[face[1]],rotated[face[0]]),sub(rotated[face[2]],rotated[face[0]]));
   const mid=face.reduce((s,i)=>s.map((v,j)=>v+rotated[i][j]/face.length),[0,0,0]);if(dot(n,mid)<0)n=n.map(v=>-v);n=normalize(n);
   const diffuse=Math.max(0,dot(n,light)),shade=.55+.43*diffuse,gloss=Math.pow(Math.max(0,dot(n,normalize([-.16,.32,1]))),22)*.12;
   const value=mesh.values?face.reduce((s,i)=>s+(mesh.values[i]??0),0)/face.length:null;
   const color=value!==null?heatColor((value-min)/(max-min)):base;
   const lit=color.map(v=>Math.min(255,v*shade+255*gloss));
   c.beginPath();c.moveTo(p[0],p[1]);for(let k=1;k<face.length;k++)c.lineTo(projected[face[k]][0],projected[face[k]][1]);c.closePath();
   if(panel.style!=='wire'){c.fillStyle=toColor(lit);c.fill();c.strokeStyle=toColor(lit);c.lineWidth=.45;c.stroke()}
   if(this.wire||panel.style==='wire'){c.strokeStyle=panel.style==='wire'?'rgba(43,103,125,.42)':`rgba(21,64,92,${.08+diffuse*.11})`;c.lineWidth=panel.style==='wire'?.65:.48;c.stroke()}
  }
  c.restore();
 }
 drawGrid(map){
  const fn=map||((p)=>p),curves=[];
  for(let j=-3;j<=3;j++){const lat=j*Math.PI/8,points=[];for(let i=0;i<=100;i++){const a=i*TAU/100;points.push(fn([Math.cos(lat)*Math.cos(a),Math.cos(lat)*Math.sin(a),Math.sin(lat)]))}curves.push({points,strong:j===0})}
  for(let j=0;j<12;j++){const a=j*TAU/12,points=[];for(let i=0;i<=60;i++){const lat=-Math.PI/2+i*Math.PI/60;points.push(fn([Math.cos(lat)*Math.cos(a),Math.cos(lat)*Math.sin(a),Math.sin(lat)]))}curves.push({points,strong:false})}
  const c=this.ctx;c.save();
  for(const line of curves){const ps=line.points.map(p=>this.project(p));for(const front of [false,true]){c.beginPath();for(let i=1;i<ps.length;i++){const p=ps[i-1],q=ps[i];if(((p[2]+q[2])*.5>=0)!==front)continue;c.moveTo(p[0],p[1]);c.lineTo(q[0],q[1])}c.strokeStyle=line.strong?(front?'rgba(42,103,164,.85)':'rgba(75,126,164,.16)'):(front?'rgba(55,92,119,.35)':'rgba(68,103,134,.09)');c.lineWidth=line.strong?1.35:.65;c.stroke()}}
  c.restore();
 }
 drawLine(line){
  if(!line.points?.length)return;const c=this.ctx,ps=line.points.map(p=>this.project(p));c.save();c.globalAlpha=line.opacity??1;c.strokeStyle=line.color||'#377b92';c.lineWidth=line.width||1.5;if(line.dashed)c.setLineDash([4,4]);c.lineJoin='round';c.beginPath();c.moveTo(ps[0][0],ps[0][1]);for(let i=1;i<ps.length;i++)c.lineTo(ps[i][0],ps[i][1]);if(line.closed)c.closePath();c.stroke();c.restore();
 }
 drawPoints(points){
  const sorted=points.map(raw=>{const p=Array.isArray(raw)?{p:raw}:raw;return{...p,q:this.project(p.p)}}).sort((a,b)=>a.q[2]-b.q[2]);
  const c=this.ctx;c.save();
  for(const p of sorted){const depth=p.q[2],front=depth>=0,r=p.r??(p.weight?clamp(Math.sqrt(Math.abs(p.weight))*2.7,1.2,7):2.5);c.globalAlpha=front?.87:.2;c.fillStyle=p.color||'#39899a';c.beginPath();c.arc(p.q[0],p.q[1],r*(front?1:.8),0,TAU);c.fill();if(p.label)this.label(p.q,p.label,p.color)}
  c.restore();
 }
 drawMarker(m){const c=this.ctx,q=this.project(m.p);c.save();c.fillStyle=m.color||'#d87a55';c.strokeStyle='#fff';c.lineWidth=1.7;c.beginPath();c.arc(q[0],q[1],m.r||4.6,0,TAU);c.fill();c.stroke();if(m.label)this.label(q,m.label,m.color);c.restore()}
 label(q,text,color){
  const c=this.ctx;c.save();c.globalAlpha=1;c.font='500 12px "DM Sans",sans-serif';const tw=c.measureText(text).width;let x=q[0]+9,y=q[1]-9;if(x+tw+9>this.width)x=q[0]-tw-10;y=clamp(y,18,this.height-9);x=clamp(x,5,Math.max(5,this.width-tw-8));pathRound(c,x-4,y-12,tw+8,18,4);c.fillStyle='rgba(255,255,255,.88)';c.fill();c.fillStyle=color||'#31586c';c.fillText(text,x,y+1);c.restore();
 }
 drawVector(v){
  const a=this.project(v.from||[0,0,0]),b=this.project(v.to||[0,0,0]),dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len<.2)return;
  const c=this.ctx,col=v.color||'#d78560',angle=Math.atan2(dy,dx);c.save();c.strokeStyle=col;c.fillStyle=col;c.lineWidth=v.width||2.2;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();c.beginPath();c.moveTo(b[0],b[1]);c.lineTo(b[0]-8*Math.cos(angle-.4),b[1]-8*Math.sin(angle-.4));c.lineTo(b[0]-8*Math.cos(angle+.4),b[1]-8*Math.sin(angle+.4));c.closePath();c.fill();c.beginPath();c.arc(a[0],a[1],2.2,0,TAU);c.fill();if(v.label)this.label(b,v.label,col);c.restore();
 }
 drawAxes(){const c=this.ctx,origin=[24,this.height-25],colors=['#9ab2c4','#91b6af','#bcaa9e'];c.save();c.font='9px "DM Sans",sans-serif';for(let i=0;i<3;i++){const v=[0,0,0];v[i]=1;const p=this.cameraPoint(v),x=origin[0]+p[0]*15,y=origin[1]-p[1]*15;c.strokeStyle=colors[i];c.fillStyle=colors[i];c.lineWidth=1.1;c.beginPath();c.moveTo(...origin);c.lineTo(x,y);c.stroke();c.fillText(['x','y','z'][i],x+3,y-2)}c.restore()}
 drawBars(panel){const c=this.ctx,data=panel.data||[],max=Math.max(1,...data.map(d=>d.value)),left=60,right=this.width-35,top=35,row=(this.height-70)/Math.max(1,data.length);c.save();c.font='12px sans-serif';for(let i=0;i<data.length;i++){const d=data[i],y=top+i*row;c.fillStyle='#648192';c.fillText(d.label,6,y+12);c.fillStyle=d.color||'#6faaa8';pathRound(c,left,y,(right-left)*d.value/max,Math.min(18,row*.5),3);c.fill();c.fillStyle='#365465';c.fillText(String(d.value),left+(right-left)*d.value/max+5,y+13)}c.restore()}
}

const SVGNS='http://www.w3.org/2000/svg';
const se=(tag,attrs,text)=>{const n=document.createElementNS(SVGNS,tag);for(const[k,v]of Object.entries(attrs||{}))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n};
const nice=x=>{if(!Number.isFinite(x))return'—';if(x===0)return'0';const a=Math.abs(x);return(a>=1e4||a<.001)?x.toExponential(1):a>=100?x.toFixed(0):a>=10?x.toFixed(1):a>=1?x.toFixed(2):x.toFixed(3)};
export function drawChart(svg,chart,legend){
 svg.replaceChildren();legend.replaceChildren();if(!chart)return;
 const w=Math.max(260,svg.getBoundingClientRect().width),h=175,left=61,right=20,top=24,bottom=42,pw=w-left-right,ph=h-top-bottom;
 svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.setAttribute('aria-label',`${chart.yLabel||'Value'} by ${chart.xLabel||'Step'}`);
 const series=(chart.series||[]).map((s,i)=>({...s,color:s.color||['#397d91','#d78c66','#8399bd'][i%3],data:(s.data||[]).filter(p=>Array.isArray(p)&&p.every(Number.isFinite))}));
 const all=series.flatMap(s=>s.data);if(!all.length)return;
 let [xmin,xmax]=chart.domainX||[Math.min(...all.map(p=>p[0])),Math.max(...all.map(p=>p[0]))], [ymin,ymax]=chart.domainY||[Math.min(...all.map(p=>p[1])),Math.max(...all.map(p=>p[1]))];
 if(xmax-xmin<1e-10)xmax=xmin+1;if(ymax-ymin<1e-12){ymin-=.5;ymax+=.5}else if(!chart.domainY){const pad=(ymax-ymin)*.12;ymin=Math.min(0,ymin-pad);ymax+=pad}
 const X=x=>left+(x-xmin)/(xmax-xmin)*pw,Y=y=>top+ph-(y-ymin)/(ymax-ymin)*ph;
 for(let i=0;i<4;i++){const y=ymin+(ymax-ymin)*i/3,py=Y(y);svg.appendChild(se('line',{x1:left,y1:py,x2:w-right,y2:py,stroke:'#dee6ed','stroke-width':.8}));svg.appendChild(se('text',{x:left-9,y:py+4,'text-anchor':'end',fill:'#6b8091','font-size':12},nice(y)))}
 for(let i=0;i<5;i++){const x=xmin+(xmax-xmin)*i/4;svg.appendChild(se('text',{x:X(x),y:top+ph+19,'text-anchor':'middle',fill:'#6b8091','font-size':12},nice(x)))}
 svg.appendChild(se('text',{x:left,y:12,fill:'#526d80','font-size':12},chart.yLabel||'Value'));
 svg.appendChild(se('text',{x:w-right,y:h-2,'text-anchor':'end',fill:'#526d80','font-size':12},chart.xLabel||'Step'));
 for(const s of series){const d=s.data.map((p,i)=>(i?'L':'M')+X(p[0])+','+Y(p[1])).join('');if(s.data.length>1)svg.appendChild(se('path',{d,fill:'none',stroke:s.color,'stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'}));if(s.data.length<45)for(const p of s.data)svg.appendChild(se('circle',{cx:X(p[0]),cy:Y(p[1]),r:2.2,fill:s.color}));const item=document.createElement('span');item.className='legend-item';const sw=document.createElement('i');sw.className='legend-swatch';sw.style.background=s.color;item.append(sw,document.createTextNode(s.name||''));legend.appendChild(item)}
 if(Number.isFinite(chart.cursor)){const x=X(chart.cursor);svg.appendChild(se('line',{x1:x,x2:x,y1:top,y2:top+ph,stroke:'#203d50','stroke-width':1,'stroke-dasharray':'3 4',opacity:.55}))}
 const guide=se('line',{y1:top,y2:top+ph,stroke:'#5b7487','stroke-width':1,visibility:'hidden'}),box=se('g',{visibility:'hidden'}),overlay=se('rect',{x:left,y:top,width:pw,height:ph,fill:'transparent'});svg.append(guide,box,overlay);
 overlay.addEventListener('pointermove',e=>{
  const rect=svg.getBoundingClientRect(),px=clamp((e.clientX-rect.left)*w/rect.width,left,w-right),x=xmin+(px-left)/pw*(xmax-xmin);
  guide.setAttribute('x1',px);guide.setAttribute('x2',px);guide.setAttribute('visibility','visible');box.replaceChildren();box.setAttribute('visibility','visible');const lines=[`${chart.xLabel||'x'}: ${nice(x)}`];
  for(const s of series){let j=0;while(j<s.data.length-1&&s.data[j+1][0]<x)j++;const a=s.data[j],b=s.data[Math.min(j+1,s.data.length-1)],t=b[0]===a[0]?0:clamp((x-a[0])/(b[0]-a[0]),0,1),y=a[1]+t*(b[1]-a[1]);lines.push(`${s.name||'value'}: ${nice(y)}`);box.appendChild(se('circle',{cx:px,cy:Y(y),r:3.5,fill:s.color,stroke:'#fff','stroke-width':1}))}
  const bw=Math.min(300,w-20),bh=lines.length*19+13,bx=px+bw+12>w?w-bw-8:px+12,by=2;box.appendChild(se('rect',{x:bx,y:by,width:bw,height:bh,rx:5,fill:'#17394b',opacity:.96}));lines.forEach((t,i)=>box.appendChild(se('text',{x:bx+10,y:by+18+i*19,fill:'#f5fbff','font-size':12},t)));
 });overlay.addEventListener('pointerleave',()=>{guide.setAttribute('visibility','hidden');box.setAttribute('visibility','hidden')});
}
