// Frameform v2.1.0. All model-space dimensions are in mm. Keep the v1
// path for unchanged designs. More complex fronts use independent apertures.
Object.assign(defaults,{
  templeR:140,asym:false,span:0,splay:0,tilt:0,bend:44,nose:0,pad:0,wrap:0,bridgeStyle:'Arch',
  pd:0,pupilHeight:0,armColor:null,hinge:'fixed',play:.25,split:false,bevel:0,trace:null,mods:null,
  brow:0,credit:'',field:null
});
Object.assign(fields,{
  span:['Endpiece extension',0,6,.25],templeR:['Right reach',120,160,1],
  splay:['Outward splay',0,7,.5,'°'],tilt:['Pantoscopic tilt',-4,12,.5,'°'],
  bend:['Ear bend length',34,52,1],nose:['Nose arch lift',-2,2,.25],pad:['Integrated pad depth',0,3,.25],wrap:['Front bow',0,8,.5],
  pd:['Pupil distance',0,80,.5],pupilHeight:['Pupil height offset',-10,10,.5],
  bevel:['Groove offset',-.5,.5,.1],play:['Pivot clearance',.15,.4,.05],brow:['Brow build-up',0,4,.25]
});
const degree=Math.PI/180;
const frameBounds=points=>{
  const x=points.map(a=>a[0]),y=points.map(a=>a[1]);
  const x0=Math.min(...x),x1=Math.max(...x),y0=Math.min(...y),y1=Math.max(...y);
  return {x0,x1,y0,y1,w:x1-x0,h:y1-y0};
};
function frameHalf(p,side){
 const pts=p.trace?p.trace[side===1?'left':'right'].map(([x,y])=>[x+p.bridge/2,y]):aperture(p);
 const {w,h:height}=frameBounds(pts),h=height/2;
 const cx=p.bridge/2+w+p.rim+1+p.span,cy=h*.52,tip=cx+3.9;
 const wing=[[tip-5,cy+6.5],[tip,cy+6.5],[tip,cy-6.5],[tip-5,cy-6.5]];
 if(p.field)wing.push(...SnapRim.shoulders(p.bridge/2,p.bridge/2+w));
 const edge=offsetLoop(pts,p.rim).map(([x,y])=>[x,y+p.brow*Math.max(0,y/(h+p.rim))**2]);
 const shell=fair(resample(hull(edge.concat(wing)),.56),25);
 const lower=shell.findIndex(([x,y])=>x<p.bridge/2+w/2 && y<h*.015);
 const rim=shell.slice(lower).concat(shell.slice(0,lower));
 let stop=rim.length-1;
 while(stop>0&&rim[stop][1]<h*.67)stop--;
 rim.splice(stop+1);
 const x=1.6+p.gap,y=2.6+p.gap;
 const slot=[[cx-x,cy-y],[cx+x,cy-y],[cx+x,cy+y],[cx-x,cy+y]];
 return {pts,w,h,cx,cy,rim,slot};
}
function outline(p){
 if(!p.field&&!p.trace&&!p.brow&&!p.nose&&!p.span&&p.bridgeStyle==='Arch'){
  const q=outlineV1(p);
  return {...q,lensR:flip(q.lens),slotR:flip(q.slot),cxR:q.cx,cyR:q.cy};
 }
 const a=frameHalf(p,1),b=p.trace?frameHalf(p,-1):a;
 const A=a.rim.at(-1),B=b.rim.at(-1),C=b.rim[0],D=a.rim[0],h=Math.min(a.h,b.h);
 const top=pointsOf(29,i=>{
  const t=(i+1)/30,arch=4*t*(1-t);
  return [A[0]*(1-t)-B[0]*t,A[1]*(1-t)+B[1]*t-arch*h*.16];
 });
 const nose=pointsOf(39,i=>{
  const t=(i+1)/40*Math.PI,s=Math.sin(t),u=(1-Math.cos(t))/2;
  const dx=p.bridgeStyle==='Keyhole'?-.78*Math.sin(t*2)*s:p.bridgeStyle==='Saddle'?.64*Math.sin(t*2):0;
  return [-C[0]*(1-u)+D[0]*u+dx,C[1]*(1-u)+D[1]*u+s*(h*.286+p.nose)];
 });
 const outer=reduceFlat(fair(resample([...a.rim,...top,...flip(b.rim),...nose],.72),7));
 return {outer,lens:a.pts,lensR:flip(b.pts),slot:a.slot,slotR:flip(b.slot),cx:a.cx,cy:a.cy,cxR:b.cx,cyR:b.cy};
}
// Split triangles into matching strips before a nonlinear bow, including
// the large triangles on each cap. Edge intersection IDs are shared.
function bowMesh(mesh,p,q){
 if(!p.wrap)return mesh;
 const lim=Math.min(q.cx,q.cxR)-3.3;
 const v=mesh.v.slice();
 let polys=mesh.f;
 for(let i=-10;i<=10;i++){
   let plane=lim*i/10;
   for(let t=0;t<45&&mesh.v.some(v=>Math.abs(v[0]-plane)<.006);t++)plane+=.013;
   const cut=new Map(),out=[];
   function mid(a,b){
     const key=Math.min(a,b)*10000000+Math.max(a,b);
     if(!cut.has(key))cut.set(key,v.push(mixPt(v[a],v[b],(plane-v[a][0])/(v[b][0]-v[a][0])))-1);
     return cut.get(key);
   }
   for(const poly of polys){
     const first=v[poly[0]][0]<plane;
     if(poly.every(a=>(v[a][0]<plane)===first)){out.push(poly);continue}
     const lo=[],hi=[];
     for(let j=0;j<poly.length;j++){
       const a=poly[j],b=poly[(j+1)%poly.length];
       (v[a][0]<plane?lo:hi).push(a);
       if((v[a][0]<plane)!==(v[b][0]<plane)){
         const id=mid(a,b);lo.push(id);hi.push(id);
       }
     }
     out.push(lo,hi);
   }
   polys=out;
 }
 const f=[];
 for(const poly of polys)for(let j=2;j<poly.length;j++)f.push([poly[0],poly[j-1],poly[j]]);
 return {v:v.map(([x,y,z])=>[x,y,z+p.wrap*Math.max(0,1-(x/lim)**2)]),f};
}
function armSettings(p,side){return {...p,temple:p.asym&&side===-1?p.templeR:p.temple}}
function moveArm(mesh,p,side){
 if(!p.tilt&&!p.splay)return mesh;
 // A shear leaves all tip, shoulder and tab stations at their exact reaches.
 const v=mesh.v.map(([x,y,z])=>{
   const reach=Math.max(0,-z-4);
   return [x+side*Math.tan(p.splay*degree)*reach,y+Math.tan(p.tilt*degree)*reach,z];
 });
 const m={...mesh,v};
 m.print=printMesh(m,side===1?'left':'right');
 return m;
}
function armParts(p,q,angle=0){
 const out={};
 for(const side of [1,-1]){
   const l=side===1,key=l?'left':'right',cx=l?q.cx:q.cxR,cy=l?q.cy:q.cyR,par=armSettings(p,side);
   if(p.hinge==='fixed'){
     const arm=makeTemple(par,side,cx,cy);
     out[key]=moveArm(arm,par,side);
   }else{
     const set=foldParts(par,side,cx,cy,l?Math.min(90,angle):Math.max(0,angle-90));
     for(const [id,mesh] of Object.entries(set))out[id]=mesh;
   }
 }
 return out;
}
function styleColor(id,p,part){
 if(part?.color)return part.color;
 if(/pin|screw/.test(id))return '#77746b';
 if(/^(left|right)/.test(id))return p.armColor||p.color;
 return p.color;
}
function partColor(id){return styleColor(id,p,m?.parts?.[id])}
function buildModel(p){
 const q=outline(p),loops=[q.outer,q.lens,q.lensR,q.slot,q.slotR];
 const create=half=>{
   const raw=solid(loops,p.depth,p.groove,.65,p.bevel,half);
   if(p.pad&&half!==1){
     // Extend only the rear bevel and land on the nasal edge of each rim.
     // The socket shoulders and the V groove keep their original planes.
     for(const a of raw.v){
       const [x,y,z]=a;
       if(z>.66||Math.abs(y+3)>=9||Math.abs(x)>p.bridge/2+7)continue;
       const dy=(1+Math.cos(Math.PI*(y+3)/9))/2;
       const dx=(1+Math.cos(Math.PI*Math.max(0,Math.abs(x)-p.bridge/2)/7))/2;
       a[2]-=p.pad*dy*dx*Math.min(1,(.66-z)/.23);
     }
   }
   return bowMesh(raw,p,q);
 };
 if(p.field){
   const parts=SnapRim.build(p,q);
   Object.assign(parts,armParts(p,q));
   return {...q,front:parts.front,left:parts.left,right:parts.right,parts};
 }
 const front=create(0),parts=p.split?{'front-rim':create(1),'rear-rim':create(-1)}:{front};
 Object.assign(parts,armParts(p,q));
 const model={...q,front,left:parts.left,right:parts.right,parts};
 if(p.mods&&!modularIssues(p).length){
   try{Object.assign(parts,modularParts(p,model,parts))}catch(err){model.modError=err.message}
 }
 return model;
}
function getAssembly(){return m.parts}
function getSolids(){
 const out={};
 if(!m)throw Error('Choose a frame first.');
 if(m.modError)throw Error(m.modError);
 if(p.mods&&modularIssues(p).length)throw Error(modularIssues(p).join(' '));
 for(const [key,mesh] of Object.entries(m.parts)){
   const up=mesh.print||(key==='rear-rim'?mesh:printMesh(mesh,key==='left'||key==='right'?key:'front'));
   const mins=[0,1,2].map(i=>up.v.reduce((t,v)=>Math.min(t,v[i]),Infinity));
   out[key]={v:up.v.map(a=>a.map((x,i)=>x-mins[i])),f:up.f};
 }
 return out;
}
function makeRim(p,m,right=false){
 const loop=right?m.lensR:m.lens;
 return bowMesh(solid([offsetLoop(loop,p.rim),loop],p.depth,p.groove,.65,p.bevel),p,m);
}
// Use the actual lower contact curve, not an approximation based on DBL.
function noseGauge(p,m) {
 const a=m.outer,lower=a.findIndex(([x,y])=>Math.abs(x)<1.5&&y<Math.min(m.cy,m.cyR)*.95);
 if(lower<0)throw Error('Cannot isolate bridge. Try a different arch lift.');
 const n=a.length,at=k=>a[(k+n)%n];
 let i=lower,j=lower;
 while(i>lower-n/2&&at(i)[1]>-10)i--;
 while(j<lower+n/2&&at(j)[1]>-10)j++;
 const curve=pointsOf(j-i+1,k=>at(k+i));
 const {x0,x1,y1}=frameBounds(curve);
 if(x1-x0>65||x1-x0<2)throw Error('Choose a wider nose opening.');
 const edge=reduceFlat([...curve,[x1+4,curve.at(-1)[1]],[x1+4,y1+5],[x0-4,y1+5],[x0-4,curve[0][1]]]);
 return solid([edge],p.depth,0,0);
}
function checkWalls(q,d){
 const tests=[q.lens,q.lensR].map(loop=>{
   let dist=1e8;
   for(const [x,y] of loop)for(const a of [q.outer,x>0?q.slot:q.slotR]){
    for(let i=0;i<a.length;i++){
     const [u,v]=a[i],[r,s]=a[(i+1)%a.length],dx=r-u,dy=s-v;
     const t=Math.min(1,Math.max(0,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy)));
     dist=Math.min(dist,(u+t*dx-x)**2+(v+t*dy-y)**2);
    }
   }
   return Math.sqrt(dist)-d.groove;
 });
 return Math.min(...tests);
}
