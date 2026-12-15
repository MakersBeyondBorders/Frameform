// Field Mode. Work locally with +X pointing toward the temple. Reflect once
// for the wearer's right. Z=0 is the hard stop. Positive Z faces away from
// the wearer. Each window is a through cut with a wider recess at the front.
const SnapRim=(()=>{
 const sides=['left','right'],eps=1e-7;
 const record=()=>({edges:[2,2,2,2],note:'',cx:null,cy:null,axis:null,id:''});
 const fresh=()=>({left:record(),right:record(),radial:.25,axial:.15,play:.25,liners:false});
 const rnd=x=>Math.round(x*1e5)/1e5;
 function validate(o){
   if(o==null)return null;
   if(!o||typeof o!=='object'||typeof o.liners!=='boolean')throw Error('Invalid field options.');
   const q=fresh();
   for(const [name,min,max] of [['radial',.1,.5],['axial',0,.4],['play',.15,.35]]){
     const a=o[name];
     if(!Number.isFinite(a)||a<min||a>max||Math.abs(a*20-Math.round(a*20))>eps)throw Error('Invalid retainer clearance.');
     q[name]=a;
   }
   if(![.15,.25,.35].includes(o.play))throw Error('Unknown catch clearance.');
   q.liners=o.liners;
   for(const side of sides)q[side]=FieldRecords.validate(o[side]);
   return q;
 }
 const thick=r=>Math.max(...r.edges);
 const seat=(f,side)=>rnd(thick(f[side])+(f.liners?1.2:0));
 const minDepth=f=>Math.max(5.5,Math.ceil((Math.max(...sides.map(s=>seat(f,s)))+1.4)*2-eps)/2);
 function limits(d){
   const f=d.field,arr=[];
   if(!f)return arr;
   if(d.rim!==6||d.wrap||d.split||d.groove||d.bevel||d.pad||d.mods)arr.push('Use a flat, 6 mm rim without a groove, split, integral pads or accessories.');
   if(d.depth<minDepth(f))arr.push('The back pocket needs '+minDepth(f)+' mm front depth. Reduce edge thickness only if remeasured, or remove liners.');
   return arr;
 }
 // These stations keep the latch, both hooks and the hinge socket separated.
 const shoulders=(x,b)=>[[x-6.3,-8.8],[x-6.3,8.8],[b+8.25,-5.1],[b+8.25,4.4],[b+6.85,-16.5],[b+2.7,-17.1]];
 function narrow(q,d){
   const {x0,x1,y0,y1,w,h}=frameBounds(q);
   return q.map(([x,y])=>[x-2*d*(x-(x0+x1)/2)/w,y-2*d*(y-(y0+y1)/2)/h]);
 }
 const rect=(x,y,r,t)=>[[x,y],[r,y],[r,t],[x,t]];
 function meshBuilder(){
   const v=[],f=[],ids=new Map();
   function pt(a){
     const key=a.map(rnd).join(',');
     if(!ids.has(key))ids.set(key,v.push(a)-1);
     return ids.get(key);
   }
   function tri(a,b,c,rev=false){
     if(rev)f.push([pt(a),pt(c),pt(b)]);else f.push([pt(a),pt(b),pt(c)]);
   }
   function face(loops,rev=false,axis=2){
     const flat=[],holes=[],pts=[];
     for(const loop of loops){
       if(pts.length)holes.push(pts.length);
       for(const a of loop){
         const x=a[0],y=a[axis===2?1:2];
         pts.push(a);flat.push(x-.219387*y,y+.219387*x);
       }
     }
     const faces=improveCaps(earcut(flat,holes,2),flat);
     for(let i=0;i<faces.length;i+=3)tri(pts[faces[i]],pts[faces[i+1]],pts[faces[i+2]],rev);
   }
   function cap(loops,z,rev=false){face(loops.map(q=>q.map(([x,y])=>[x,y,z])),rev)}
   function wall(a,lo,b,hi,inner=false){
     for(let i=0;i<a.length;i++){
       const j=(i+1)%a.length;
       const A=[...a[i],lo],B=[...a[j],lo],C=[...b[j],hi],D=[...b[i],hi];
       tri(A,B,C,inner);tri(A,C,D,inner);
     }
   }
   // XZ profile CCW. Leave the bottom open for the attachment plane.
   function bar(shape,y0,y1,cut=false){
     const p=shape.map(([x,z])=>[x,y0,z]),q=shape.map(([x,z])=>[x,y1,z]);
     face([p],cut,1);face([q],!cut,1);
     for(let i=1;i<p.length;i++){
       const j=(i+1)%p.length;
       if(cut&&shape[i][1]===shape[j][1]&&shape[i][1]===Math.max(...shape.map(a=>a[1])))continue;
       tri(p[i],q[i],q[j],cut);tri(p[i],q[j],p[j],cut);
     }
   }
   return {cap,wall,bar,mesh:{v,f}};
 }
 // One moving nose-to-temple direction for both fixed hooks. The narrow
 // rear part of each nose window gives 1.05 mm of lateral assembly travel.
 function hardware(x,b,z){
   return [-4.6,4.6,0].map((y,i)=>{
     const active=i===2,lo=active?b+4.12:x-3.6,hi=active?b+5.27:x-2.05;
     const a=active?b+2.65:x-3.8,c=active?b+5.47:x-.95;
     const A=active?a:x-4.85,C=active?b+6.45:c;
     return {active,lo,hi,y,z,lower:rect(a,y-1.8,c,y+1.8),upper:rect(A,y-1.8,C,y+1.8),base:rect(lo,y-1.45,hi,y+1.45)};
   });
 }
 function windowCut(obj,k,h,sgn){
   const u=k.lower,v=k.upper;
   // Walk around the open receiver with exactly one lateral step.
   const a=u[0][0],b=u[1][0],A=v[0][0],B=v[1][0];
   const shape=k.active?[[a,0],[b,0],[b,k.z],[B,k.z],[B,h],[a,h]]:
     [[a,0],[b,0],[b,h],[A,h],[A,k.z],[a,k.z]];
   // Top opening is edge 4 for the latch and 2 for the fixed hooks.
   // Reverse the right-eye profile after reflection to preserve winding.
   const l=u[0][1],r=u[2][1];
   const profile=sgn>0?shape:[shape[1],shape[0],...shape.slice(2).reverse()].map(([x,z])=>[-x,z]);
   obj.bar(profile,l,r,true);
 }
 function catchShape(obj,k,play){
   const {lo,hi,y,active}=k,h=rnd(k.z+play);
   // A lead-in ramp ends below the front surface, leaving an exposed
   // rectangular release pad. The horizontal shoulder engages the step.
   const path=active?[[lo,0],[hi,0],[hi,h],[hi+.8,h],[hi+.8,h+.32],[hi,h+1.12],[lo,h+1.12]]:
     [[lo,0],[hi,0],[hi,h+1.12],[lo,h+1.12],[lo-.8,h+.32],[lo-.8,h],[lo,h]];
   obj.bar(path,y-1.45,y+1.45);
 }
 function ringOutline(pts,x,b){
   // Long in-plane flexure. The curved slot root relieves the inside corner.
   const around=hull(offsetLoop(pts,2.15).concat([[x-4.55,-8],[x-4.55,8],[b+2.25,3.35],[b+2.25,-12.7],[b+5.45,-14.7],[b+5.45,2.15]]));
   const i=around.findIndex(([X,Y])=>Math.abs(X-b-5.45)<eps&&Y<0);
   if(i<0)throw Error('Cannot locate latch edge.');
   const arc=pointsOf(11,j=>[b+3.1+.85*Math.cos(j*Math.PI/10),-12.3-.85*Math.sin(j*Math.PI/10)]);
   const nose=around.slice(i+2).concat(around.slice(0,i+1)).filter(([X,Y])=>X<b+2.25+eps||Y<0);
   return [[b+5.45,2.15],[b+3.95,2.15],...arc,[b+2.25,3.35],...nose.filter(([X,Y])=>Math.abs(X-b-2.25)>eps||Y<0)];
 }
 function ring(e,play,axial){
   const obj=meshBuilder(),{q,x,b,hooks}=e;
   const outside=ringOutline(q,x,b),inside=narrow(q,1.55),step=offsetLoop(q,.64);
   const low=-1.85;
   // Permanent witness holes. One, two or three holes identify the
   // actual latch clearance even if all samples use the same filament.
   const n=[.15,.25,.35].indexOf(play)+1;
   const marks=pointsOf(n,i=>pointsOf(16,j=>[x-2.7+.55*Math.cos(j*Math.PI/8),1.65*(i-(n-1)/2)+.55*Math.sin(j*Math.PI/8)]));
   for(const q of marks)obj.wall(q,low,q,0,true);
   obj.cap([outside,inside,...marks],low,true);obj.wall(outside,low,outside,0);
   obj.wall(inside,low,inside,-axial,true);
   obj.cap([outside,axial?step:inside,...marks,...hooks.map(k=>k.base)],0);
   if(axial){obj.cap([step,inside],-axial);obj.wall(step,-axial,step,0,true)}
   for(const k of hooks)catchShape(obj,k,play);
   return obj.mesh;
 }
 function orient(a,side,color){
   const m=side==='left'?a:{v:a.v.map(([x,y,z])=>[-x,y,z]),f:a.f.map(([i,j,k])=>[i,k,j])};
   return {...m,color,print:{v:m.v.map(q=>q.slice()),f:m.f}};
 }
 function shift(a,z){return {v:a.v.map(([x,y,q])=>[x,y,q+z]),f:a.f}}
 const reverse=(q,side)=>side==='right'?flip(q):q;
 function eye(d,out,side){
   const q=side==='left'?out.lens:flip(out.lensR);
   const {x0:x,x1:b}=frameBounds(q),s=seat(d.field,side);
   const hooks=hardware(x,b,d.depth-1.8);
   const local=hull(offsetLoop(q,6).concat(shoulders(x,b)));
   return {q,x,b,side,s,hooks,local,opening:narrow(q,1.55),pocket:offsetLoop(q,d.field.radial)};
 }
 function front(d,outer,slots,eyes){
   const obj=meshBuilder(),h=d.depth,bottom=[outer,...slots],top=[outer,...slots];
   obj.wall(outer,0,outer,h);
   for(const a of slots)obj.wall(a,0,a,h,true);
   for(const e of eyes){
     const {s,side}=e,rev=a=>reverse(a,side);
     const lip=rev(e.opening),pocket=rev(e.pocket);
     bottom.push(pocket);top.push(lip);
     obj.wall(pocket,0,pocket,s,true);obj.cap([pocket,lip],s,true);obj.wall(lip,s,lip,h,true);
     for(const k of e.hooks){
       bottom.push(rev(k.lower));top.push(rev(k.upper));windowCut(obj,k,h,side==='left'?1:-1);
     }
   }
   obj.cap(bottom,0,true);obj.cap(top,h);
   return obj.mesh;
 }
 function inserts(d,e){
   const parts={},f=d.field,side=e.side,th=thick(f[side]);
   const color=d.color==='#226255'?'#ec531c':'#226255';
   parts[side+'-retainer']=orient(ring(e,f.play,f.axial),side,color);
   if(f.liners){
     const pad=solid([narrow(e.q,.05),narrow(e.q,1.35)],.6,0,0);
     for(const [tag,z] of [['rear',0],['front',th+.6]])parts[side+'-'+tag+'-liner']=orient(shift(pad,z),side,'#d19949');
   }
   return parts;
 }
 function blank(d,e){
   const t=thick(d.field[e.side]),z=d.field.liners?.6:0;
   return orient(shift(solid([e.q],t,0,0),z),e.side,'#77c6ce');
 }
 function build(d,out){
   const limitsFound=limits(d);if(limitsFound.length)throw Error(limitsFound.join(' '));
   const eyes=sides.map(side=>eye(d,out,side));
   const frame=front(d,out.outer,[out.slot,out.slotR],eyes);
   return {front:frame,...inserts(d,eyes[0]),...inserts(d,eyes[1])};
 }
 function sample(d,side,variants=true){
   const err=limits(d);if(err.length)throw Error(err.join(' '));
   const e=eye(d,outline(d),side);
   const body=front(d,reverse(e.local,side),[],[e]);
   const pieces={'pocket':body,...inserts(d,e),[side+'-blank']:blank(d,e)};
   return {pieces,options:(variants?[.15,.25,.35]:[]).map(gap=>orient(ring(e,gap,d.field.axial),side,'#226255'))};
 }
 return {fresh,validate,seat,thick,limits,minDepth,shoulders,eye,ring,ringOutline,blank,sample,build};
})();
