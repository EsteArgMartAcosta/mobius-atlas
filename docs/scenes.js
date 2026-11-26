/** Interactive mathematical scenes. Synthetic examples are labelled at the point of use. */
import * as M from './math.js';
const PI=Math.PI, TAU=2*PI, DEG=PI/180;
const C={blue:'#3979b8',mesh:'#79b7d4',cyan:'#288c8e',gold:'#c58436',pink:'#b46591',white:'#47697e',muted:'#8298a8',red:'#c9675b'};
const add=M.add, sub=M.sub, mul=M.scale, dot=M.dot, cross=M.cross, norm=M.norm, unit=M.normalize;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,Number(x)||0));
const f=(x,n=3)=>Number.isFinite(x)?Number(x).toFixed(n):'—';
const sci=x=>Number.isFinite(x)?(Math.abs(x)<1e-12?'≈ 0':x.toExponential(2)):'—';
const rad=x=>x*DEG;
const rot=(p,a,axis='z')=>M.rotate(p,axis,a);
const metric=(label,value,unit='',tone='')=>({label,value,unit,tone});
const range=(key,label,min,max,step,value,unit='')=>({key,label,min,max,step,default:value,unit,type:'range'});
const select=(key,label,value,options)=>({key,label,default:value,type:'select',options:options.map(([value,label])=>({value,label}))});
const preset=(id,label)=>({id,label});
const src=(s)=>`Möbius Registration · ${s} · Baden, Crane & Kazhdan, 2018`;

export const sections=[
 {id:1,title:'Surface coordinates',eyebrow:'01 / LOCAL GEOMETRY',description:'Watch angle preservation and area distortion separate under a map.',source:src('§1, §4'),equation:'Conformal ⇔ f* gM = λ gS²    ·    length × √λ    ·    area × λ',presets:[preset('conformal','Conformal scale'),preset('anisotropic','Stretch one direction'),preset('reset','Reset')],controls:[range('scale','Uniform scale',.6,1.6,.01,1.15,'×'),range('anisotropy','Directional stretch',1,2.5,.01,1,'×'),range('latitude','Inspect latitude',-60,60,1,25,'°')]},
 {id:2,title:'Möbius ambiguity',eyebrow:'02 / SIX DEGREES OF FREEDOM',description:'One sphere, infinitely many conformal coordinate systems.',source:src('§3.2'),equation:'ηc(x) = (1 − |c|²)(x + c)/|x + c|² + c',presets:[preset('identity','Identity'),preset('rotate','Rotation of 60°'),preset('north','Möbius north')],controls:[range('strength','Möbius strength |c|',0,.92,.005,.5),range('rotation','Rotation about y',-180,180,1,0,'°')]},
 {id:3,title:'Area becomes mass',eyebrow:'03 / FIRST MOMENT',description:'Move spherical coordinates while every original area weight stays fixed.',source:src('§4, Eq. 1–2'),equation:'μ = ∫S² x λ(x) dA    ·    μ(c) = ∫S² ηc(x) λ(x) dA',presets:[preset('uniform','Uniform'),preset('unbalanced','Unbalanced'),preset('balanced','Balanced ≠ uniform')],controls:[select('density','Area density','dipole',[['uniform','Uniform'],['dipole','North-heavy'],['quadrupole','Two heavy poles']]),range('contrast','Density contrast',0,2.5,.025,1.5),range('strength','Move mass north',-.8,.8,.01,0)]},
 {id:4,title:'Energy & Jacobian',eyebrow:'04 / A THREE-VARIABLE SOLVE',description:'Follow actual safeguarded Newton steps and their measured energy.',source:src('§4, §6.1'),equation:'E = ½|μ|²    ·    Jμ = 2∑wᵢ(I − xᵢxᵢᵀ)    ·    c = −Jμ⁻¹μ',presets:[preset('step','Next iteration'),preset('solve','Center'),preset('reset','Restart')],controls:[range('strength','Initial Möbius drift',.1,.92,.01,.73),range('iteration','Newton iteration',0,8,1,0)]},
 {id:5,title:'Existence & uniqueness',eyebrow:'05 / WHAT THE THEOREM NEEDS',description:'Explore boundary concentration, rotational freedom, and a discrete counterexample.',source:src('§4.1'),equation:'Smooth positive density: one centered Möbius representative, up to rotation.',presets:[preset('boundary','Approach the boundary'),preset('rotation','Rotate a centered map'),preset('atom','Heavy-atom exception')],controls:[select('mode','Experiment','boundary',[['boundary','Boundary concentration'],['rotation','Rotational freedom'],['atom','Discrete heavy atom']]),range('strength','Inversion radius |c|',0,.995,.005,.65),range('rotation','Rotation',0,180,1,45,'°'),range('atomMass','One atom’s mass fraction',.3,.85,.01,.65)]},
 {id:6,title:'Center a triangle mesh',eyebrow:'06 / ALGORITHM 1',description:'Recompute face centers, preserve original areas, and iterate on the unit sphere.',source:src('§6.1, Algorithm 1'),equation:'μ ≈ ∑τ Aτ Cτ    ·    Jμ ≈ 2∑τ Aτ(I − CτCτᵀ)',presets:[preset('step','Next iteration'),preset('solve','Center mesh'),preset('reset','Restart')],controls:[select('caseId','Original surface','lobed',[['ellipsoid','Ellipsoid'],['dumbbell','Dumbbell'],['lobed','Lobed surface']]),range('strength','Initial coordinate drift',.1,.85,.01,.65),range('iteration','Mesh iteration',0,8,1,0)]},
 {id:7,title:'Beyond conformal centering',eyebrow:'07 / GRADIENT FLOWS',description:'Remove additional harmonic moments while measuring the price in angle distortion.',source:src('§5, Figure 5'),equation:'Jij = ∫S² ⟨∇ei, ∇ej⟩ ω    ·    X = ∑j cj ∇ej',presets:[preset('degree1','Degree 1'),preset('degree2','Degrees 1 + 2'),preset('degree3','Degrees 1 + 2 + 3'),preset('step','Next step')],controls:[select('degree','Harmonic degrees','1',[['1','1 · conformal'],['2','1 + 2'],['3','1 + 2 + 3']]),range('iteration','Advection step',0,16,1,0),range('contrast','Initial area contrast',.4,1.7,.05,1.1)]},
 {id:8,title:'Rotational alignment',eyebrow:'08 / A SLICE THROUGH SO(3)',description:'Find a sampled correlation maximum; reveal ambiguity when symmetry is present.',source:src('§6.2'),equation:'C(θ) = ∫S² λ₁(Rz(−θ)x) λ₂(x) dA    ·    one-axis slice of SO(3)',presets:[preset('align','Find grid maximum'),preset('asymmetric','Distinctive signal'),preset('symmetric','Ambiguous symmetry')],controls:[range('rotation','Trial rotation',-180,180,1,0,'°'),range('targetAngle','Target rotation',-150,150,1,73,'°'),range('samples','Angular samples',24,180,12,72)]},
 {id:9,title:'Experiments & limits',eyebrow:'09 / SMALL REGIONS, LARGE ERRORS',description:'A tiny spherical mismatch can amplify on a long surface feature.',source:src('§7, Figures 8–10, Table 1'),equation:'A small displacement on S² can become a large displacement on M.',presets:[preset('feature','Feature sensitivity'),preset('timings','Reported 2018 timings'),preset('narrow','Narrow the feature')],controls:[range('errorDegrees','Spherical mismatch',0,8,.1,2,'°'),range('width','Feature angular width',.07,.3,.005,.15,'rad'),range('height','Feature length',1,4,.05,2.5)]},
 {id:10,title:'Conformalized mean-curvature flow',eyebrow:'10 / ACTUAL DISCRETE cMCF',description:'Inspect computed flow states, then distinguish radial projection from the flow.',source:'Kazhdan, Solomon & Ben-Chen, 2012 · real numerical solves on synthetic meshes',equation:'(Dk + Δt K₀) Xk+1 = Dk Xk    ·    K₀ fixed; Dk updated',presets:[preset('start','Initial surface'),preset('finish','Final flow state'),preset('project','Add sphere projection')],controls:[select('caseId','Computed example','dumbbell',[['ellipsoid','Ellipsoid'],['dumbbell','Dumbbell'],['lobed','Lobed surface']]),range('frame','Saved flow state',0,30,1,0),select('projection','Display','flow',[['flow','Flow only'],['project','Flow + radial projection']])]},
 {id:11,title:'Our project',eyebrow:'11 / A PROPOSED LEARNING OBJECTIVE',description:'Compare a cMCF reference with an explicitly synthetic, untrained field surrogate.',source:'Project proposal · cMCF reference + original-area centering + P1 finite-element H¹ residual',equation:'LH¹ = ∫M (|Fθ − Fref|² + |∇(Fθ − Fref)|²) dA',presets:[preset('reference','Exact reference'),preset('bias','Coordinate bias'),preset('warp','Nonconformal error'),preset('center','Center the surrogate')],controls:[select('caseId','Reference surface','ellipsoid',[['ellipsoid','Ellipsoid'],['dumbbell','Dumbbell'],['lobed','Lobed surface']]),range('bias','Möbius coordinate bias',0,.7,.01,.35),range('warp','Nonconformal perturbation',0,.5,.01,0)]},
 {id:12,title:'The complete walkthrough',eyebrow:'12 / FROM SURFACES TO CORRESPONDENCE',description:'Scrub the entire construction, with each transformation visible.',source:'Synthetic known-transform walkthrough · computed cMCF reference · Möbius Registration §§4–7',equation:'M₁ → S² → centered S² → aligned S² → M₂',presets:[preset('next','Next stage'),preset('start','Start again'),preset('end','Correspondence')],controls:[range('stage','Pipeline stage',0,4,1,0),range('rotation','Known rotation',15,150,1,65,'°'),range('bias','Known Möbius drift',0,.8,.01,.55)]}
];

function uvSphere(rows=18,cols=32){
 const vertices=[[0,0,1]],faces=[];
 for(let j=1;j<rows;j++){let t=PI*j/rows;for(let i=0;i<cols;i++){let a=TAU*i/cols;vertices.push([Math.sin(t)*Math.cos(a),Math.sin(t)*Math.sin(a),Math.cos(t)]);}}
 const bottom=vertices.length;vertices.push([0,0,-1]);
 for(let i=0;i<cols;i++)faces.push([0,1+i,1+(i+1)%cols]);
 for(let j=0;j<rows-2;j++)for(let i=0;i<cols;i++){let a=1+j*cols+i,b=1+j*cols+(i+1)%cols,c=a+cols,d=b+cols;faces.push([a,c,b],[b,c,d]);}
 for(let i=0;i<cols;i++)faces.push([bottom,1+(rows-2)*cols+(i+1)%cols,1+(rows-2)*cols+i]);
 return{vertices,faces};
}
const fallback=uvSphere();
function base(assets){return assets?.cmcf?.base||fallback;}
function caseData(assets,id){return assets?.cmcf?.cases?.find(c=>c.id===id)||assets?.cmcf?.cases?.[0]||null;}
function faceAreas(v,f){return f.map(([a,b,c])=>.5*norm(cross(sub(v[b],v[a]),sub(v[c],v[a]))));}
function lumpAreas(v,f,areas=null){let w=v.map(()=>0);(areas||faceAreas(v,f)).forEach((a,i)=>{for(const k of f[i])w[k]+=a/3;});return w;}
function normalized(w){let sum=w.reduce((a,b)=>a+b,0)||1;return w.map(x=>x/sum);}
function centers(v,f){return f.map(([a,b,c])=>unit(add(add(v[a],v[b]),v[c])));}
function meshMoment(v,f,a){return M.weightedMoment(centers(v,f),a);}
function samplePoints(v,w,color=C.cyan,max=220){const stride=Math.max(1,Math.floor(v.length/max));let mean=w?w.reduce((a,b)=>a+b,0)/w.length:1;return v.filter((_,i)=>i%stride===0).map((p,j)=>{const k=j*stride;return{p,weight:w?w[k]/mean:1,r:w?.[k]?2.2+2.1*Math.sqrt(w[k]/mean):3.3,color};});}
function momentArrow(mu,color=C.gold){return[{from:[0,0,0],to:mu,color,label:'μ'}];}
function meshPanel(title,v,f,values=null,extra={}){return{title,mesh:{vertices:v,faces:f,...(values?{values}:{})},baseColor:C.mesh,...extra};}
function geometryValues(v){return v.map(p=>.5+.35*p[2]+.15*p[0]);}
function areaValues(orig,v,f){const a=lumpAreas(orig,f),b=lumpAreas(v,f);return a.map((x,i)=>x/Math.max(b[i],1e-12));}
function densityCV(values,weights){const w=normalized(weights||values.map(()=>1));let mean=0,m2=0;values.forEach((x,i)=>{mean+=w[i]*x;m2+=w[i]*x*x;});return Math.sqrt(Math.max(0,m2-mean*mean))/Math.max(mean,1e-12);}
function tangentBasis(p){let u=unit(cross(Math.abs(p[2])<.9?[0,0,1]:[1,0,0],p));return[u,cross(p,u)];}
function sphereArc(p,t,size=.25,n=21){return Array.from({length:n},(_,i)=>{let a=size*(2*i/(n-1)-1);return add(mul(p,Math.cos(a)),mul(t,Math.sin(a)));});}
function patchLines(p,u,v,map=x=>x){return[{points:sphereArc(p,u).map(map),color:C.gold,width:3},{points:sphereArc(p,v).map(map),color:C.pink,width:3}];}
function localStats(a,b){const aa=dot(a,a),bb=dot(b,b),ab=dot(a,b),tr=aa+bb,disc=Math.sqrt((aa-bb)**2+4*ab*ab);return{angle:Math.acos(clamp(ab/Math.sqrt(aa*bb),-1,1))/DEG,ratio:Math.sqrt((tr+disc)/Math.max(1e-14,tr-disc)),area:norm(cross(a,b))};}
function eigenvalues3(A){let B=A.map(r=>r.slice());for(let k=0;k<15;k++){let p=0,q=1;for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)if(Math.abs(B[i][j])>Math.abs(B[p][q])){p=i;q=j;}if(Math.abs(B[p][q])<1e-13)break;const angle=.5*Math.atan2(2*B[p][q],B[q][q]-B[p][p]),c=Math.cos(angle),s=Math.sin(angle);let T=B.map(r=>r.slice());for(let i=0;i<3;i++){T[i][p]=c*B[i][p]-s*B[i][q];T[i][q]=s*B[i][p]+c*B[i][q];}B=T.map(r=>r.slice());for(let j=0;j<3;j++){B[p][j]=c*T[p][j]-s*T[q][j];B[q][j]=s*T[p][j]+c*T[q][j];}}return[0,1,2].map(i=>B[i][i]).sort((a,b)=>a-b);}
function stepMesh(v,faces,a){
 const pts=centers(v,faces),mu=M.weightedMoment(pts,a),e=.5*dot(mu,mu),J=M.momentJacobian(pts,a);let c=M.solve3(J,mul(mu,-1));
 if(!c||norm(mu)<1e-12)return{vertices:v,mu,energy:e,center:[0,0,0],accepted:false};
 let alpha=Math.min(1,.95/Math.max(norm(c),1e-12));
 for(let i=0;i<25;i++){const cc=mul(c,alpha),vv=v.map(p=>M.eta(p,cc)),mm=meshMoment(vv,faces,a),ee=.5*dot(mm,mm);if(ee<e)return{vertices:vv,mu:mm,energy:ee,center:cc,accepted:true};alpha*=.5;}
 return{vertices:v,mu,energy:e,center:[0,0,0],accepted:false};
}
function meshSequence(v,faces,a,count=8){let mu=meshMoment(v,faces,a),frames=[{vertices:v,mu,energy:.5*dot(mu,mu),center:[0,0,0]}];for(let i=0;i<count;i++)frames.push(stepMesh(frames.at(-1).vertices,faces,a));return frames;}
function massData(b,kind,contrast=1){const weights=lumpAreas(b.vertices,b.faces);return weights.map((w,i)=>{const p=b.vertices[i];return w*(kind==='uniform'?1:kind==='dipole'?Math.exp(contrast*p[2]):Math.exp(contrast*(3*p[2]*p[2]-1)));});}
function centeringCache(state,assets,mesh=false){
 const b=base(assets),key=`${mesh?'mesh':'point'}:${state.strength}:${state.caseId||''}`;
 if(state._centering?.key===key)return state._centering;
 const d=caseData(assets,state.caseId),original=mesh&&d?d.frames[0].vertices:b.vertices;
 const areas=faceAreas(original,b.faces),w=mesh?lumpAreas(original,b.faces,areas):massData(b,'quadrupole',.65);
 const c=mul(unit([.18,-.25,1]),state.strength),initial=(mesh&&d?d.sphereMap:b.vertices).map(p=>M.eta(unit(p),c));
 let frames=mesh?meshSequence(initial,b.faces,areas,8):M.centerSequence(initial,w,8).map(x=>({vertices:x.points,mu:M.weightedMoment(x.points,w),energy:.5*norm(M.weightedMoment(x.points,w))**2,center:x.center||[0,0,0]}));
 while(frames.length<9)frames.push(frames.at(-1));
 return state._centering={key,b,original,areas,w,initial,frames};
}
function generalizedCache(state,assets){
 const b=base(assets),degree=Number(state.degree),key=`${degree}:${state.contrast}`;
 if(state._generalized?.key===key)return state._generalized;
 const a=lumpAreas(b.vertices,b.faces),weights=a.map((w,i)=>{let[x,y,z]=b.vertices[i];return w*Math.exp(state.contrast*(.55*z+1.1*(3*z*z-1)/2+.55*x*y*z+1.4*(x*x*x-3*x*y*y)));});
 let points=b.vertices.map(x=>unit(x)),frames=[];
 for(let step=0;step<=16;step++){
  const residuals=M.harmonicResiduals(points,weights),dist=M.meshDistortion(b.vertices,points,b.faces),energy=Object.keys(residuals).filter(k=>Number(k)<=degree).reduce((s,k)=>s+residuals[k]**2,0)/2;
  frames.push({vertices:points,residuals,dist,energy});
  if(step<16){let result=degree===1?M.centerStep(points,weights):M.generalizedStep(points,weights,degree,.12);points=result.points;}
 }
 return state._generalized={key,b,weights,frames};
}
function signal(p,symmetric=false){if(symmetric)return 1+.78*(p[0]*p[0]-p[1]*p[1]);const directions=[unit([1,.25,.5]),unit([-.35,1,-.25]),unit([.2,-.5,1])];let value=.25;directions.forEach((d,i)=>{const t=dot(p,d);value+=[1.4,.9,.55][i]*(Math.exp(12*(t-1))+Math.exp(12*(-t-1)));});return value;}
function correlationCache(state,assets){
 const b=base(assets),key=`${state.symmetric}:${state.targetAngle}:${state.samples}`;
 if(state._correlation?.key===key)return state._correlation;
 const w=normalized(lumpAreas(b.vertices,b.faces)),target=b.vertices.map(p=>signal(rot(p,-rad(state.targetAngle)),state.symmetric));
 const evaluate=angle=>b.vertices.reduce((s,p,i)=>s+w[i]*signal(rot(p,-rad(angle)),state.symmetric)*target[i],0);
 const n=Math.max(24,Number(state.samples)),data=Array.from({length:n+1},(_,i)=>{let a=-180+360*i/n;return[a,evaluate(a)];});
 const best=data.reduce((a,b)=>b[1]>a[1]?b:a,data[0]);
 return state._correlation={key,b,w,target,evaluate,data,best};
}
function projectData(state,assets){
 const b=base(assets),d=caseData(assets,state.caseId);if(!d)return null;
 const key=`${state.caseId}:${state.bias}:${state.warp}:${state.centered}`;if(state._project?.key===key)return state._project;
 const reference=d.centeringFrames.at(-1).vertices.map(p=>unit(p)),original=d.frames[0].vertices;
 let predicted=reference.map(p=>{let q=M.eta(p,[0,0,state.bias]);return unit([q[0]+state.warp*q[1]*q[2],q[1]-.6*state.warp*q[0]*q[2],q[2]+.5*state.warp*q[0]*q[1]]);});
 const before=norm(meshMoment(predicted,b.faces,d.originalAreas));
 if(state.centered)predicted=meshSequence(predicted,b.faces,d.originalAreas,8).at(-1).vertices;
 const after=norm(meshMoment(predicted,b.faces,d.originalAreas));
 const error=predicted.map((p,i)=>norm(sub(p,reference[i]))),h1=M.energyH1(reference,predicted,original,b.faces);
 return state._project={key,b,d,reference,original,predicted,before,after,error,h1};
}
export function createState(id,assets){const section=sections.find(x=>x.id===Number(id)),state={_time:0,_lastStep:0};section.controls.forEach(c=>state[c.key]=c.default);if(id===8)state.symmetric=false;if(id===9)state.mode='feature';if(id===11)state.centered=false;return state;}
export function applyPreset(id,state,presetId,assets){
 if(id===1){if(presetId==='conformal'){state.scale=1.3;state.anisotropy=1;}else if(presetId==='anisotropic'){state.anisotropy=2.1;}else Object.assign(state,createState(id,assets));}
 if(id===2){state.rotation=presetId==='rotate'?60:0;state.strength=presetId==='north'?.5:0;}
 if(id===3){state.density={uniform:'uniform',unbalanced:'dipole',balanced:'quadrupole'}[presetId]||state.density;state.strength=0;state.contrast=presetId==='balanced'?2:1.5;}
 if(id===4||id===6){state.iteration=presetId==='step'?Math.min(8,Math.floor(state.iteration)+1):presetId==='solve'?8:0;}
 if(id===5){state.mode=presetId;state.strength=presetId==='boundary'?.95:0;state.atomMass=.65;state.rotation=60;}
 if(id===7){if(presetId==='step')state.iteration=Math.min(16,Math.floor(state.iteration)+1);else{state.degree=presetId.replace('degree','');state.iteration=16;}}
 if(id===8){if(presetId==='align')state.rotation=correlationCache(state,assets).best[0];else{state.symmetric=presetId==='symmetric';state.rotation=0;}}
 if(id===9){state.mode=presetId==='timings'?'timings':'feature';if(presetId==='narrow')state.width=.075;}
 if(id===10){state.frame=presetId==='start'?0:30;state.projection=presetId==='project'?'project':'flow';}
 if(id===11){if(presetId==='center')state.centered=!state.centered;else{state.centered=false;state.bias=presetId==='reference'?0:.45;state.warp=presetId==='warp'?.35:0;}}
 if(id===12)state.stage=presetId==='next'?(Math.floor(state.stage)+1)%5:presetId==='end'?4:0;
 state._lastStep=state._time||0;
}
export function advance(id,state,assets,dt){
 const seconds=Number(dt)||.035;state._time=(state._time||0)+seconds;
 if([4,6,7,10,12].includes(id)){
  if(seconds>=.9||state._time-(state._lastStep||0)>.7){state._lastStep=state._time;const key=id===10?'frame':id===12?'stage':'iteration',limit=id===7?16:id===10?30:id===12?4:8;state[key]=(Math.floor(state[key])+1)%(limit+1);}return;
 }
 if(id===1)state.anisotropy=1+.7*(1+Math.sin(state._time*.7));
 if(id===2)state.rotation=((state.rotation+seconds*18+180)%360)-180;
 if(id===3)state.strength=.55*Math.sin(state._time*.7);
 if(id===5){if(state.mode==='rotation')state.rotation=(state.rotation+seconds*24)%180;else state.strength=.49+.49*Math.sin(state._time*.45);}
 if(id===8)state.rotation=((state.rotation+seconds*22+180)%360)-180;
 if(id===9)state.errorDegrees=4*(1+Math.sin(state._time*.7));
 if(id===11)state.warp=.23*(1+Math.sin(state._time*.6));
}

function view1(s,a){
 const b=base(a),stretch=[s.scale*s.anisotropy,s.scale,s.scale],map=p=>p.map((x,i)=>x*stretch[i]),commonRadius=Math.max(1.3,s.scale*s.anisotropy*1.08);
 const lat=rad(s.latitude),az=.72,p=[Math.cos(lat)*Math.cos(az),Math.cos(lat)*Math.sin(az),Math.sin(lat)],[e1,e2]=tangentBasis(p),u=mul(add(e1,e2),Math.SQRT1_2),v=mul(sub(e1,e2),Math.SQRT1_2),stats=localStats(map(u),map(v));
 const values=b.vertices.map(q=>{let[t1,t2]=tangentBasis(q);return localStats(map(t1),map(t2)).ratio;});
 return{panels:[meshPanel('Domain · unit sphere',b.vertices,b.faces,geometryValues(b.vertices),{lines:patchLines(p,u,v),markers:[{p,label:'90°',color:C.white}],radius:commonRadius}),meshPanel('Image · local tangent patch',b.vertices.map(map),b.faces,values,{lines:patchLines(p,u,v,map),markers:[{p:map(p),label:`${f(stats.angle,1)}°`,color:C.white}],heatRange:[1,2.5],radius:commonRadius})],metrics:[metric('Tangent angle',f(stats.angle,1),'°'),metric('Local length ratio',f(stats.ratio),'σmax / σmin',stats.ratio<1.001?'good':'warn'),metric('Local area scale',f(stats.area),'×'),metric('Conformal',stats.ratio<1.001?'YES':'NO')],equation:sections[0].equation,insight:s.anisotropy<1.001?'Uniform scaling changes lengths and areas while preserving every tangent angle.':'Directional stretching changes tangent angles; its two local singular values disagree.',legend:[{label:'First tangent direction',color:C.gold},{label:'Second tangent direction',color:C.pink}]};
}
function view2(s,a){
 const b=base(a),c=[0,0,s.strength],map=p=>rot(M.eta(p,c),rad(s.rotation),'y');
 const marks=[{p:[0,0,1],label:'N',color:C.gold},{p:[0,0,-1],label:'S',color:C.pink},{p:[1,0,0],label:'A',color:C.cyan}],scaleValues=b.vertices.map(p=>Math.log2(M.localAreaScale(p,c)));
 return{panels:[{title:'One coordinate system',sphere:true,grid:true,markers:marks,points:samplePoints(b.vertices,null,C.muted,100),radius:1.25},{title:'Another conformal coordinate system',sphere:true,grid:true,map,markers:marks.map(x=>({...x,p:map(x.p)})),points:samplePoints(b.vertices,null,C.cyan,100).map(x=>({...x,p:map(x.p)})),radius:1.25}],metrics:[metric('Möbius center radius',f(s.strength)),metric('North length factor',f(M.localLengthScale([0,0,1],c)),'×'),metric('South length factor',f(M.localLengthScale([0,0,-1],c)),'×'),metric('Angle distortion','0','continuous map')],equation:sections[1].equation,insight:'A Möbius map preserves angles, yet can redistribute spherical area dramatically.',chart:{xLabel:'Original latitude (°)',yLabel:'Local area factor',series:[{name:'Area Jacobian',color:C.cyan,data:Array.from({length:61},(_,i)=>{let lat=-90+3*i;return[lat,M.localAreaScale([Math.cos(rad(lat)),0,Math.sin(rad(lat))],c)];})}],domainX:[-90,90]},legend:[{label:'Exact Möbius + rotation',color:C.cyan}]};
}
function view3(s,a){
 const b=base(a),w=massData(b,s.density,s.contrast),c=[0,0,s.strength],v=b.vertices.map(p=>M.eta(p,c)),mu=M.weightedMoment(v,w),before=M.weightedMoment(b.vertices,w),lump=lumpAreas(b.vertices,b.faces),density=w.map((x,i)=>x/lump[i]);
 const cv=densityCV(density,lump),colors=density.map(x=>x>1?C.gold:C.cyan),points=samplePoints(b.vertices,w,C.cyan,200).map((p,i)=>({...p,color:colors[Math.min(colors.length-1,i*Math.max(1,Math.floor(b.vertices.length/200)))]}));
 return{panels:[{title:'Original area weights',subtitle:'Point size records fixed original mass',sphere:true,grid:true,points,vectors:momentArrow(before),radius:1.2},{title:'Same masses · moved coordinates',sphere:true,grid:true,points:points.map(p=>({...p,p:M.eta(p.p,c)})),vectors:momentArrow(mu),markers:[{p:mu,label:`|μ| ${f(norm(mu))}`,color:C.gold}],radius:1.2}],metrics:[metric('Normalized first moment',sci(norm(mu))),metric('Original density variation',f(cv),'CV'),metric('Mass conserved','100','%'),metric('Centered',norm(mu)<1e-8?'YES':'NO')],equation:sections[2].equation,insight:s.density==='quadrupole'&&Math.abs(s.strength)<1e-8?'Two heavy poles balance exactly. Zero first moment does not mean uniform area.':'The arrow is a weighted first moment; its weights come from the original surface.',legend:[{label:'Original mass carried by a point',color:C.gold},{label:'Lighter mass',color:C.cyan}]};
}
function view4(s,a){
 const cache=centeringCache(s,a),k=clamp(Math.round(s.iteration),0,8),frame=cache.frames[k],J=M.momentJacobian(frame.vertices,cache.w),eigen=eigenvalues3(J),step=M.solve3(J,mul(frame.mu,-1))||[0,0,0];
 return{panels:[{title:'Initial drift',sphere:true,grid:true,points:samplePoints(cache.initial,cache.w,C.muted),vectors:momentArrow(cache.frames[0].mu),radius:1.2},{title:`Newton iterate ${k}`,sphere:true,grid:true,points:samplePoints(frame.vertices,cache.w,C.cyan),vectors:[...momentArrow(frame.mu),{from:[0,0,0],to:step,color:C.pink,label:'−J⁻¹μ'}],radius:1.2}],metrics:[metric('Moment norm',sci(norm(frame.mu))),metric('Energy',sci(frame.energy)),metric('Smallest eigenvalue of J',f(eigen[0])),metric('Newton step norm',sci(norm(step)))],equation:sections[3].equation,insight:'The displayed steps use backtracking and |c| < 1. Positive definiteness gives a descent direction.',chart:{xLabel:'Iteration',yLabel:'log₁₀ energy',series:[{name:'Measured centering energy',color:C.cyan,data:cache.frames.map((x,i)=>[i,Math.log10(Math.max(x.energy,1e-30))])}],cursor:k,domainX:[0,8]},legend:[{label:'First moment μ',color:C.gold},{label:'Proposed Newton center',color:C.pink}],progress:k/8};
}
function view5(s,a){
 const b=base(a),axis=unit([.19,.31,1]),c=mul(axis,s.strength),w=lumpAreas(b.vertices,b.faces);let original=b.vertices,v,weights=w,extraPoints=[],mu,lower=0,title,subtitle,insight,chart;
 if(s.mode==='rotation'){
  weights=massData(b,'quadrupole',1.8);v=original.map(p=>rot(p,rad(s.rotation),[.35,1,.2]));mu=M.weightedMoment(v,weights);title='Centered, with a different orientation';subtitle='Rotations leave |μ| unchanged';insight='The centered representative is unique only up to rotation; its density need not be constant.';
  chart={xLabel:'Rotation (°)',yLabel:'Moment norm',series:[{name:'Centered orbit',color:C.cyan,data:Array.from({length:37},(_,i)=>[i*5,norm(M.weightedMoment(original.map(p=>rot(p,rad(i*5),[.35,1,.2])),weights))])}],cursor:s.rotation};
 }else if(s.mode==='atom'){
  const rest=normalized(w).map(x=>x*(1-s.atomMass));weights=[...rest,s.atomMass];original=[...original,[0,0,1]];v=original.map(p=>M.eta(p,c));mu=M.weightedMoment(v,weights);lower=Math.max(0,2*s.atomMass-1);title='Discrete mass · outside smooth-density assumptions';subtitle=s.atomMass>.5?'One atom has more than half the total mass':s.atomMass===.5?'The >½ test does not decide the threshold case':'No atom exceeds half the total mass';insight=s.atomMass>.5?'If one atom has mass m > ½, then |μ| ≥ 2m − 1 under every spherical map: centering is impossible.':s.atomMass===.5?'At mass exactly ½, this strict heavy-atom lower bound alone does not decide whether a center exists.':'No atom exceeds half the mass here. This particular obstruction to centering no longer applies.';
  const data=Array.from({length:31},(_,i)=>{let r=.995*i/30;return[r,norm(M.weightedMoment(original.map(p=>M.eta(p,mul(axis,r))),weights))];});chart={xLabel:'Inversion radius',yLabel:'Moment norm',series:[{name:'Sampled moment',color:C.cyan,data},{name:'Universal lower bound',color:C.gold,data:[[0,lower],[.995,lower]]}],cursor:s.strength};
 }else{
  v=original.map(p=>M.eta(p,c));mu=M.weightedMoment(v,weights);title='Toward the boundary of the open ball';subtitle='Smooth uniform density approximated by area-weighted samples';insight='For smooth mass of total one, |μ| → 1 and E → ½ as the inversion center approaches the boundary.';
  chart={xLabel:'Inversion radius',yLabel:'Normalized energy',series:[{name:'Sampled E',color:C.cyan,data:Array.from({length:41},(_,i)=>{let r=.995*i/40,m=M.weightedMoment(original.map(p=>M.eta(p,mul(axis,r))),weights);return[r,.5*dot(m,m)];})},{name:'Boundary limit',color:C.gold,data:[[0,.5],[.995,.5]]}],cursor:s.strength,domainY:[0,.52]};
 }
 const points=samplePoints(s.mode==='atom'?original.slice(0,-1):original,s.mode==='atom'?weights.slice(0,-1):weights,C.cyan,210),moved=points.map(p=>({...p,p:s.mode==='rotation'?rot(p.p,rad(s.rotation),[.35,1,.2]):M.eta(p.p,c)}));if(s.mode==='atom'){points.push({p:[0,0,1],r:12,color:C.gold,label:`m = ${f(s.atomMass,2)}`});moved.push({p:M.eta([0,0,1],c),r:12,color:C.gold,label:`m = ${f(s.atomMass,2)}`});}
 return{panels:[{title:'Reference configuration',sphere:true,grid:true,points,radius:1.2},{title,subtitle,sphere:true,grid:true,points:moved,vectors:momentArrow(mu),radius:1.2}],metrics:[metric('Moment norm',sci(norm(mu))),metric('Energy',f(.5*dot(mu,mu),4)),metric(s.mode==='atom'?'Necessary lower bound':'Inversion radius',f(s.mode==='atom'?lower:s.mode==='rotation'?0:s.strength)),metric('Remaining freedom',s.mode==='rotation'?'ROTATION':s.mode==='atom'?(s.atomMass>.5?'MASS OBSTRUCTION':'NO HEAVY ATOM'):'3 ROTATIONS')],equation:s.mode==='atom'?'For any atom of mass m: |μ| ≥ max(0, 2m − 1).':sections[4].equation,insight,chart};
}
function view6(s,a){
 const cache=centeringCache(s,a,true),k=clamp(Math.round(s.iteration),0,8),frame=cache.frames[k],values=areaValues(cache.original,frame.vertices,cache.b.faces),actualIterations=cache.frames.slice(1,k+1).filter(x=>x.accepted).length;
 return{panels:[meshPanel('Original surface · fixed face areas',cache.original,cache.b.faces,geometryValues(cache.b.vertices),{style:'solid',radius:1.8}),meshPanel(`Spherical mesh · iteration ${k}`,frame.vertices,cache.b.faces,values,{style:'wire',vectors:momentArrow(frame.mu),heatRange:[0,4],radius:1.2})],metrics:[metric('Original-area moment',sci(norm(frame.mu))),metric('Accepted updates',actualIterations),metric('Faces',cache.b.faces.length),metric('Original area sum',f(cache.areas.reduce((a,b)=>a+b,0)),'fixed')],equation:sections[5].equation,insight:'The original triangle areas stay fixed. Current spherical face centers and the Jacobian are recomputed.',chart:{xLabel:'Mesh iteration',yLabel:'log₁₀ energy',series:[{name:'Recomputed triangle quadrature',color:C.cyan,data:cache.frames.map((x,i)=>[i,Math.log10(Math.max(x.energy,1e-30))])}],cursor:k,domainX:[0,8]},progress:k/8,legend:[{label:'Original / spherical area ratio',color:C.gold}]};
}
function view7(s,a){
 const cache=generalizedCache(s,a),k=clamp(Math.round(s.iteration),0,16),frame=cache.frames[k],currentAreas=lumpAreas(frame.vertices,cache.b.faces),initialAreas=lumpAreas(cache.b.vertices,cache.b.faces),values=cache.weights.map((w,i)=>w/Math.max(currentAreas[i],1e-12));
 const degree=Number(s.degree),angle=frame.dist.angleRMSDegrees;
 return{panels:[meshPanel('Initial spherical density',cache.b.vertices,cache.b.faces,cache.weights.map((w,i)=>w/Math.max(initialAreas[i],1e-12)),{points:samplePoints(cache.b.vertices,cache.weights,C.gold,90),radius:1.2}),meshPanel(`Degrees 1${degree>1?' + 2':''}${degree>2?' + 3':''} · step ${k}`,frame.vertices,cache.b.faces,values,{style:'wire',radius:1.2})],metrics:[metric('Degree-1 residual',sci(frame.residuals[1])),metric('Degree-2 residual',sci(frame.residuals[2])),metric('Degree-3 residual',sci(frame.residuals[3])),metric('Mesh angle RMS',f(angle,2),'°',angle>.5?'warn':'')],equation:sections[6].equation,insight:degree===1?'Degree 1 uses exact Möbius updates; the displayed mesh-angle error includes finite-triangle approximation.':'Higher-degree gradients reduce more moments but introduce nonconformal deformation; no global theorem is implied.',chart:{xLabel:'Step',yLabel:'Harmonic moment norm',series:[1,2,3].map((d,i)=>({name:`Degree ${d}`,color:[C.cyan,C.gold,C.pink][i],data:cache.frames.map((q,j)=>[j,q.residuals[d]])})),cursor:k,domainX:[0,16]},progress:k/16};
}
function view8(s,a){
 const cache=correlationCache(s,a),b=cache.b,source=b.vertices.map(p=>signal(rot(p,-rad(s.rotation)),s.symmetric));
 const signalMesh=values=>b.vertices.map((p,i)=>mul(p,1+.22*values[i]));
 const max=cache.best[1],corr=cache.evaluate(s.rotation),delta=Math.abs((((s.rotation-s.targetAngle)+180)%360+360)%360-180),error=s.symmetric?Math.min(delta,Math.abs(180-delta)):delta;
 return{panels:[meshPanel('Source signal · trial z rotation',signalMesh(source),b.faces,source,{heatRange:[0,1.8],radius:1.65}),meshPanel('Target signal · fixed',signalMesh(cache.target),b.faces,cache.target,{heatRange:[0,1.8],radius:1.65})],metrics:[metric('Sampled correlation',f(corr,5)),metric('Best sampled angle',f(cache.best[0],1),'°'),metric('Angle error modulo symmetry',f(error,1),'°'),metric('Search domain','ONE AXIS','slice of SO(3)')],equation:sections[7].equation,insight:s.symmetric?'This signal has a 180° rotational symmetry. Two equally valid maxima survive perfect numerical accuracy.':'This is an actual sampled one-axis correlation sweep, not a full SO(3) FFT implementation.',chart:{xLabel:'Trial z rotation (°)',yLabel:'Correlation',series:[{name:'Sampled correlation',color:C.cyan,data:cache.data}],cursor:s.rotation,domainX:[-180,180]},legend:[{label:'Synthetic positive spherical signal',color:C.cyan},{label:'Grid maximum; continuous optimum may lie between samples',color:C.gold}]};
}
function view9(s,a){
 const b=uvSphere(32,64),width=s.width,h=s.height,map=p=>mul(p,1+h*Math.exp((p[2]-1)/(width*width))),q=[Math.sin(width),0,Math.cos(width)],q2=rot(q,rad(s.errorDegrees),'y'),x=map(q),x2=map(q2),sphereError=Math.acos(clamp(dot(q,q2),-1,1)),surfaceError=norm(sub(x,x2)),amplification=sphereError>1e-8?surfaceError/sphereError:0;
 const data=Array.from({length:41},(_,i)=>{let angle=.2*i,p2=rot(q,rad(angle),'y');return[angle,norm(sub(map(p2),x))];});
 const chart=s.mode==='timings'?{xLabel:'Spherical grid resolution N',yLabel:'Reported seconds · cat model',series:[{name:'Correlation · Table 1',color:C.cyan,data:[[128,.3],[256,2.2],[512,30]]},{name:'Tessellation · Table 1',color:C.gold,data:[[128,.3],[256,.6],[512,1.5]]}],domainX:[128,512]}:{xLabel:'Spherical angular mismatch (°)',yLabel:'Distance on synthetic surface',series:[{name:'Feature amplification',color:C.cyan,data}],cursor:s.errorDegrees};
 return{panels:[{title:'Small spherical mismatch',subtitle:'Synthetic sensitivity illustration',sphere:true,grid:true,markers:[{p:q,label:'Reference',color:C.cyan},{p:q2,label:'Perturbed',color:C.gold}],lines:[{points:[q,q2],color:C.gold,width:4}],radius:1.18},meshPanel('Long feature · amplified displacement',b.vertices.map(map),b.faces,b.vertices.map(p=>Math.exp((p[2]-1)/(width*width))),{markers:[{p:x,label:'Reference',color:C.cyan},{p:x2,label:'Perturbed',color:C.gold}],lines:[{points:[x,x2],color:C.gold,width:4}],radius:1.35+s.height*.5,center:[0,0,s.height*.5]})],metrics:[metric('Spherical separation',f(sphereError,4),'rad'),metric('Surface displacement',f(surfaceError,3)),metric('Displacement / angle',f(amplification,2)),metric(s.mode==='timings'?'Reported runtime includes':'Example type',s.mode==='timings'?'REGISTRATION ONLY':'SYNTHETIC')],equation:sections[8].equation,insight:s.mode==='timings'?'Table 1: cat model, 28K vertices, 2018 i7-6600 hardware. Initial spherical parameterization time is excluded.':'The radial feature map is synthetic and nonconformal; it illustrates sensitivity, not a TOSCA accuracy result.',chart,legend:[{label:s.mode==='timings'?'Reported measurement from the paper':'Known reference',color:C.cyan},{label:'Perturbed correspondence',color:C.gold}]};
}
function view10(s,a){
 const d=caseData(a,s.caseId),b=base(a);if(!d)return{panels:[],metrics:[],equation:sections[9].equation,insight:'Computed cMCF data are loading.'};
 const k=clamp(Math.round(s.frame),0,d.frames.length-1),frame=d.frames[k],initial=d.frames[0],projection=frame.vertices.map(p=>unit(p)),panels=[meshPanel('Initial surface',initial.vertices,b.faces,geometryValues(b.vertices),{radius:1.85}),meshPanel(`cMCF · computed iteration ${frame.iteration}`,frame.vertices,b.faces,frame.vertices.map(p=>norm(p)),{heatRange:[.6,1.4],radius:1.85})];
 if(s.projection==='project')panels.push(meshPanel('Additional radial projection',projection,b.faces,areaValues(initial.vertices,projection,b.faces),{heatRange:[0,4],style:'wire',radius:1.25}));
 return{panels,metrics:[metric('Computed flow iteration',frame.iteration),metric('Radius variation',f(100*frame.radiusCV,2),'% CV'),metric('Mean conformal distortion',f(frame.angleDistortion,3),'σmax / σmin'),metric('Linear solve residual',sci(frame.solveRelativeResidual))],equation:sections[9].equation,insight:s.projection==='project'?'Radial projection is a separate operation. A finite cMCF iterate is only approximately spherical.':'Actual semi-implicit solves; after each solve, recenter and normalize surface area to 4π.',chart:{xLabel:'Computed cMCF iteration',yLabel:'Radius coefficient of variation',series:[{name:d.name,color:C.cyan,data:d.frames.map(x=>[x.iteration,x.radiusCV])}],cursor:frame.iteration,domainX:[0,120]},progress:k/(d.frames.length-1),legend:[{label:'Fixed initial cotangent stiffness K₀',color:C.cyan},{label:'Updated lumped mass Dk',color:C.gold},{label:'Synthetic genus-zero mesh · 642 vertices',color:C.muted}]};
}
function view11(s,a){
 const data=projectData(s,a);if(!data)return{panels:[],metrics:[],equation:sections[10].equation,insight:'Computed cMCF reference is loading.'};
 const{b,reference,predicted,error,h1}=data,mu=meshMoment(predicted,b.faces,data.d.originalAreas);
 const values=geometryValues(b.vertices),sourcePoint=unit(reference[Math.floor(reference.length*.29)]),idx=Math.floor(reference.length*.29);
 return{panels:[meshPanel('Reference map · M → S²',reference,b.faces,values,{markers:[{p:sourcePoint,label:'Shared vertex',color:C.gold}],radius:1.2}),meshPanel('Synthetic surrogate · NOT TRAINED',predicted,b.faces,error,{style:'wire',vectors:momentArrow(mu),markers:[{p:predicted[idx],label:'Same input vertex',color:C.gold}],heatRange:[0,.8],radius:1.2})],metrics:[metric('Original-area moment',sci(data.after)),metric('Position residual',f(h1.rmsL2,4),'RMS L²'),metric('Derivative residual',f(h1.rmsGradient,4),'RMS gradient'),metric('Gauge centering',s.centered?'APPLIED':'OFF')],equation:sections[10].equation,insight:'Proposed diagnostic on M: compare positions and tangential derivatives. This surrogate has no trained weights.',legend:[{label:'Real cMCF-derived reference, followed by sphere projection and centering',color:C.cyan},{label:'Synthetic coordinate bias + explicit perturbation',color:C.gold}]};
}
function view12(s,a){
 const d=caseData(a,'lobed'),b=base(a);if(!d)return{panels:[],metrics:[],equation:sections[11].equation,insight:'Computed reference is loading.'};
 const stage=clamp(Math.round(s.stage),0,4),orig=d.frames[0].vertices,canonical=d.centeringFrames.at(-1).vertices.map(p=>unit(p)),spherical=d.sphereMap.map(p=>unit(p)),rotation=rad(s.rotation),c=[0,0,s.bias],values=geometryValues(b.vertices),targetPhysical=orig.map(p=>rot(p,.6,'z'));
 let v1,v2,title1,title2;
 if(stage===0||stage===4){v1=orig;v2=targetPhysical;title1=stage===0?'Source surface':'Source · matched vertices';title2=stage===0?'Target · rigidly posed copy':'Target · corresponding vertices';}
 else if(stage===1){v1=spherical;v2=spherical.map(p=>M.eta(rot(p,rotation),c));title1='Computed spherical coordinates';title2='Known Möbius + rotation ambiguity';}
 else if(stage===2){v1=canonical;v2=canonical.map(p=>rot(p,rotation));title1='Centered source';title2='Centered target · rotation remains';}
 else{v1=canonical;v2=canonical;title1='Centered source';title2='Rotation removed · aligned coordinates';}
 const indices=[43,167,333,505],colors=[C.gold,C.pink,C.cyan,C.white],markers1=indices.map((idx,i)=>({p:v1[idx],label:String(i+1),color:colors[i]})),markers2=indices.map((idx,i)=>({p:v2[idx],label:String(i+1),color:colors[i]}));
 const stages=['Surface pair','Spherical parameterization','Original-area centering','Rotational alignment','Dense correspondence'],sourceMu=stage>0&&stage<4?norm(meshMoment(v1,b.faces,d.originalAreas)):0,targetMu=stage>0&&stage<4?norm(meshMoment(v2,b.faces,d.originalAreas)):0;
 return{panels:[meshPanel(title1,v1,b.faces,values,{markers:markers1,radius:stage===0||stage===4?1.85:1.2}),meshPanel(title2,v2,b.faces,values,{markers:markers2,radius:stage===0||stage===4?1.85:1.2})],metrics:[metric('Stage',`${stage+1} / 5`),metric('Current operation',stages[stage]),metric('Target area moment',stage>0&&stage<4?sci(targetMu):'—'),metric('Synthetic rotation remaining',stage<3?`${s.rotation}°`:'0°')],equation:sections[11].equation,insight:'Real cMCF reference, known synthetic transforms. Matching vertex labels make the composition explicit.',progress:stage/4,legend:[{label:'1  Parameterize',color:C.muted},{label:'2  Center',color:C.cyan},{label:'3  Align',color:C.gold},{label:'4  Transfer correspondence',color:C.pink}]};
}
const views={1:view1,2:view2,3:view3,4:view4,5:view5,6:view6,7:view7,8:view8,9:view9,10:view10,11:view11,12:view12};
export function getView(id,state,assets){const result=views[Number(id)](state,assets);return{...result,source:sections.find(x=>x.id===Number(id)).source};}
