// Pivot kit, dimensions in mm. Local x points outwards, y towards the ear,
// z upwards. The assembled camera always receives a rigid copy of each pivot
// part. Every printable mesh stays in the neutral manufacturing orientation.
const hingeModes=Object.freeze({
  printed:'Printed pin', filament:'1.75 mm filament', screw:'M2 screw',
  snap:'Snap pin · experimental', flexure:'Flexure · experimental'
});
const ffPivot=(()=>{
  const tau=2*Math.PI, rad=Math.PI/180;
  const R=3.1, stop=4.7, web=2.15, H=5, inner=-1.5, outer=R, flatEdge=inner+.7;
  const pivotY=side=>side>0?8:15.5;
  const pinR={printed:1.3,filament:0.875,screw:1,snap:1.35};
  const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const circle=(r,n=40)=>range(n,i=>[r*Math.cos(i*tau/n),r*Math.sin(i*tau/n)]);
  const placeZ=(q,z)=>q.map(([x,y])=>[x,y,z]);
  const reverse=f=>f.map(([a,b,c])=>[b,a,c]);
  const transform=(m,fn,mirror=false)=>({v:m.v.map(fn),f:mirror?reverse(m.f):m.f});
  function geometry(){
    const v=[],f=[],ids=new Map();
    function id(p){
      const key=p.map(t=>Math.round(t*1e7)).join(',');
      if(!ids.has(key))ids.set(key,v.push(p)-1);
      return ids.get(key);
    }
    function face(a,b,c){f.push([id(a),id(b),id(c)])}
    function quad(a,b,c,d){face(a,b,c);face(c,d,a)}
    // Triangulate an arbitrary planar face. The usable planes are X,Y,Z.
    function cap(loops,axis,sign){
      const uv=[],idx=[],holes=[],split=[],faces=[];
      const u=(axis+1)%3,w=(axis+2)%3;
      for(const polygon of loops){
        const q=polygon.slice();
        // Earcut can omit collinear corners. Remove them, then explicitly
        // break the resulting cap edges to match their adjacent strips.
        for(let i=q.length-1;i>=0;i--){
          const l=q[(i+q.length-1)%q.length],pt=q[i],r=q[(i+1)%q.length];
          if(Math.abs((r[u]-l[u])*(pt[w]-l[w])-(r[w]-l[w])*(pt[u]-l[u]))<1e-9){
            split.push([id(l),id(pt),id(r)]);q.splice(i,1);
          }
        }
        if(idx.length)holes.push(idx.length);
        for(const pt of q){
          idx.push(id(pt));uv.push(pt[u]-.238457*pt[w],pt[w]+.238457*pt[u]);
        }
      }
      const tris=earcut(uv,holes,2);
      for(let i=0;i<tris.length;i+=3){
        const a=idx[tris[i]],b=idx[tris[i+1]],c=idx[tris[i+2]];
        faces.push(sign>0?[a,b,c]:[a,c,b]);
      }
      for(const [a,m,b] of split.reverse()){
        const tri=faces.find(t=>t.includes(a)&&t.includes(b));
        const k=tri.findIndex((x,i)=>(x===a&&tri[(i+1)%3]===b)||(x===b&&tri[(i+1)%3]===a));
        faces.push([m,tri[(k+1)%3],tri[(k+2)%3]]);
        tri[(k+1)%3]=m;
      }
      f.push(...faces);
    }
    function skirt(a,b,skip=-1,reverse=false){
      for(let i=0;i<a.length;i++)if(i!==skip){
        const k=(i+1)%a.length;
        if(reverse)quad(a[i],b[i],b[k],a[k]);else quad(a[i],a[k],b[k],b[i]);
      }
    }
    function socket(faceLoop,D,depth){
      const tab=(s)=>[[-1.6,s,-2.6],[1.6,s,-2.6],[1.6,s,2.6],[-1.6,s,2.6]];
      const root=tab(-D),tip=tab(-D-depth+.15);
      cap([faceLoop,root],1,-1);
      skirt(root,tip);cap([tip],1,-1);
    }
    return {v,f,face,quad,cap,skirt,socket,finish:()=>({v,f})};
  }
  function fork(p,D,hole,splay){
    // A clevis with two bearing lugs. Raised pads on their outer edges
    // meet the moving shoulder at the opening limit. On closing, the
    // shoulder follows the clear side of the circular bearing.
    const g=geometry(),h=web+p.play,junction=-R-p.play;
    const back=[[-R,-D],[R,-D]],body=[[R,junction],[-R,junction]];
    const ystop=x=>(stop-.09)/Math.cos(splay)-x*Math.tan(splay);
    const limit=1.18, t=Math.acos(limit/R);
    const wing=[[R,ystop(R)],[limit,ystop(limit)],
      ...range(15,i=>[R*Math.cos(t+(Math.PI-t)*i/14),R*Math.sin(t+(Math.PI-t)*i/14)])];
    const ring=circle(hole);
    const lug=[...back,body[0],...wing,body[1]],ledge=[body[0],...wing,body[1]];
    for(const [low,high] of [[-H,-h],[h,H]]){
      g.skirt(placeZ(lug,low),placeZ(lug,high),0);
      g.skirt(placeZ(ring,low),placeZ(ring,high),-1,true);
      // Include y=junction break points to preserve edge connectivity.
      g.cap([placeZ(low===-H?lug:ledge,low),placeZ(ring,low)],2,-1);
      g.cap([placeZ(high===H?lug:ledge,high),placeZ(ring,high)],2,1);
    }
    g.skirt(placeZ(back.concat(body),-h),placeZ(back.concat(body),h),0);
    const levels=[-H,-h,h,H];
    g.socket([...levels.map(z=>[-R,-D,z]),...levels.reverse().map(z=>[R,-D,z])],D,p.depth);
    return g.finish();
  }
  // Rear arm: a radiused shank and a smooth dipping paddle. The two flat
  // side faces are joined to the knuckle, with the opening stop on the shoulder.
  function shank(g,p,start,end,short=false,join=true){
    const {quad,face}=g, bevel=.7,steps=4;
    const shoulder=3.65, radius=3.3;
    const profile=range(steps+1,i=>{
      const a=Math.PI*.5*i/steps;
      return [inner+bevel*(1-Math.cos(a)),bevel*(1-Math.sin(a))];
    });
    profile.push(...profile.slice().reverse().map(([x,d])=>[outer+inner-x,d]));
    const last=profile.length-1;
    function arc(s,z,r,a){
      // Pitch only the shank. The bearing, stops and mounting plane stay rigid.
      return profile.map(([x,d])=>{
        const reach=s+(r-d)*Math.sin(a);
        return [x,reach,z+(r-d)*Math.cos(a)+Math.tan((p.tilt||0)*rad)*Math.max(0,reach-start-2)];
      });
    }
    const T=[],B=[];
    function station(s,z,r,a=0){
      T.push(arc(s,z,r,-a));B.push(arc(s,z,r,Math.PI-a));
    }
    const ease=t=>t*t*t*(10+t*(6*t-15));
    station(start,0,shoulder);station(start+2,0,shoulder);
    if(!short){
      const bend=end-p.bend, length=p.bend-radius, fall=p.drop-1.4;
      for(let i=1;i<=16;i++){
        const t=i/16;
        station(start+2+(bend-start-2)*t,-1.4*ease(t),shoulder-(shoulder-2.2)*ease(t));
      }
      for(let i=1;i<=26;i++){
        const t=i/26,disp=t*t*t*(6+t*(3*t-8)),slope=-fall*t*t*(18+t*(15*t-32))/length;
        station(bend+t*length,-1.4-fall*disp,2.2+(radius-2.2)*ease(t),Math.atan(slope));
      }
      const tip=[T.at(-1)],a=Math.atan(fall/length);
      for(const [lo,hi,n,omit] of [[a,Math.PI/2,6,0],[Math.PI/2,Math.PI,9,0],[Math.PI,Math.PI+a,4,1]]){
        for(let i=1;i<=n-omit;i++)tip.push(arc(end-radius,-p.drop,radius,lo+(hi-lo)*i/n));
      }
      tip.push(B.at(-1));
      for(let i=1;i<tip.length;i++){
        strip(tip[i-1],tip[i]);
        if(i>1){
          face(tip[0][0],tip[i-1][0],tip[i][0]);
          face(tip[0][last],tip[i][last],tip[i-1][last]);
        }
      }
    }else{
      g.cap([[...T.at(-1),...B.at(-1).slice().reverse()]],1,1);
    }
    const leftLow=[inner,start,-web],leftTop=[inner,start,web],
          rightLow=[outer,start,-web],rightTop=[outer,start,web];
    if(join){
      g.cap([[...T[0],rightTop,leftTop]],1,-1);
      g.cap([[...B[0],rightLow,leftLow]],1,-1);
    }
    function strip(a,b){
      for(let j=0;j<last;j++)quad(a[j],a[j+1],b[j+1],b[j]);
    }
    for(let i=1;i<T.length;i++){
      const a=T[i-1],b=T[i],c=B[i-1],d=B[i];
      strip(a,b);strip(d,c);
      if(i===1&&join){
        g.cap([[a[0],b[0],d[0],c[0],leftLow,leftTop]],0,-1);
        g.cap([[a[last],b[last],d[last],c[last],rightLow,rightTop]],0,1);
      }else{
        quad(a[0],b[0],d[0],c[0]);quad(c[last],d[last],b[last],a[last]);
      }
    }
    return [...T[0],...B[0].slice().reverse()];
  }
  function arm(p,hole,end,short){
    const g=geometry(),a=Math.acos(inner/R);
    const neck=[[outer,stop],[inner,stop],...range(33,i=>[R*Math.cos(a+(tau-a)*i/32),R*Math.sin(a+(tau-a)*i/32)])];
    const ring=circle(hole);
    g.skirt(placeZ(neck,-web),placeZ(neck,web),0);
    g.skirt(placeZ(ring,-web),placeZ(ring,web),-1,true);
    for(const z of [-web,web])g.cap([placeZ(neck,z),placeZ(ring,z)],2,z);
    shank(g,p,stop,end,short);
    return g.finish();
  }
  function pin(p,r){
    const g=geometry(),head=circle(2.25),start=H+.18,top=start+1.25;
    g.skirt(placeZ(head,start),placeZ(head,top));
    g.cap([placeZ(head,top)],2,1);
    if(p.hinge==='snap'){
      // Two split prongs end in a tapered retaining lip. The flat on each
      // tang leaves room for both to flex inward while the pin is inserted.
      const notch=.45,profile=(sign,dx=0)=>{
        const a=Math.acos(notch/r);
        return range(21,i=>{
          const t=-a+2*a*i/20;
          return [sign*(r*Math.cos(t)+dx),r*Math.sin(t)];
        });
      };
      const prongs=[];
      for(const s of [-1,1]){
        const rings=[[-H-1.8,-.08],[-H-.7,p.play+.18],[-H-.24,0],[H-2.2,0]]
          .map(([z,d])=>placeZ(profile(s,d),z));
        for(let i=1;i<rings.length;i++)g.skirt(rings[i-1],rings[i],-1,s<0);
        g.cap([rings[0]],2,-1);prongs.push(rings.at(-1));
      }
      const root=placeZ(circle(r+.09),H-2.2),base=placeZ(circle(r+.09),start);
      g.cap([root,...prongs],2,-1);g.skirt(root,base);g.cap([placeZ(head,start),base],2,-1);
    }else{
      const q=circle(r),bottom=placeZ(q,-H-.2),base=placeZ(q,start);
      g.cap([bottom],2,-1);g.skirt(bottom,base);
      g.cap([placeZ(head,start),base],2,-1);
    }
    return g.finish();
  }
  // A one-piece alternative for flexible material only. The fold preview is
  // a constant-curvature kinematic approximation, not a stress prediction.
  function flexure(p,side,angle,short){
    const g=geometry(),L=side>0?12.8:22.8,start=4.4,finish=start+L;
    const t=p.splay*rad,theta=-t+(Math.PI/2+t)*angle/90;
    const end=finish+(p.temple-(start+L*(t?Math.sin(t)/t:1))+flatEdge*Math.sin(t))/Math.cos(t);
    const front=[[-R,0,-4.45],[R,0,-4.45],[R,0,4.45],[-R,0,4.45]];
    g.socket(front,0,p.depth);
    function box(y,r,h){return [[-r,y,-h],[r,y,-h],[r,y,h],[-r,y,h]]}
    const waist=box(start,.65,3),tail=box(finish,.65,3);
    const neck=box(1.65,R,4.45);
    g.skirt(front,neck,-1,true);g.skirt(neck,waist,-1,true);
    let prev=waist;
    for(let i=1;i<=20;i++){
      const next=i===20?tail:box(start+L*i/20,.65,3);
      g.skirt(prev,next,-1,true);prev=next;
    }
    const A=finish+3;
    const loop=shank(g,p,A,end,short,false),n=loop.length/2;
    // Stitch the rectangular waist to the rounded arm without a hidden cap.
    const top=loop.slice(0,n),bottom=loop.slice(n).reverse();
    for(let i=0;i<n-1;i++){
      const j=i<n/2-1?0:1;
      g.face(tail[3-j],top[i+1],top[i]);
      g.face(tail[j],bottom[i],bottom[i+1]);
      if(i===n/2-1){
        g.face(tail[3],tail[2],top[i]);
        g.face(tail[0],bottom[i],tail[1]);
      }
    }
    g.quad(tail[3],top[0],bottom[0],tail[0]);g.quad(tail[1],bottom.at(-1),top.at(-1),tail[2]);
    const k=theta/L;
    return transform(g.finish(),([x,y,z])=>{
      if(y<=start||Math.abs(k)<1e-12)return [x,y,z];
      const s=Math.min(L,y-start),d=y-start-s,phi=s*k;
      return [x*Math.cos(phi)+(Math.cos(phi)-1)/k-d*Math.sin(phi),
        start+x*Math.sin(phi)+Math.sin(phi)/k+d*Math.cos(phi),z];
    });
  }
  const orientArm=mesh=>transform(mesh,([x,y,z])=>[y,-z,-x]);
  const upright=mesh=>transform(mesh,([x,y,z])=>[x,-y,-z]);
  function parts(p,side,cx,cy,angle=0,short=false){
    const name=side>0?'left':'right',D=pivotY(side),A=p.splay*rad;
    const pose=(mesh,d=0,theta=0)=>transform(mesh,([x,y,z])=>
      [side*(cx+x*Math.cos(theta)-y*Math.sin(theta)),cy+z,-d-y*Math.cos(theta)-x*Math.sin(theta)],side<0);
    if(p.hinge==='flexure'){
      const flex=flexure(p,side,angle,short),neutral=angle?flexure(p,side,0,short):flex;
      // Rotate the print so the straight shank lies parallel to the bed.
      // Choose the side requiring the least support under that wide face.
      const c=Math.cos(A),s=Math.sin(A);
      const flat=transform(neutral,([x,y,z])=>[x*c-y*s,x*s+y*c,z]);
      const min=Math.min(...flat.v.map(q=>q[0])),max=Math.max(...flat.v.map(q=>q[0]));
      const len=side>0?12.8:22.8;
      const lateral=-(A?(1-c)*len/A:0)-4.4*s;
      const print=max-outer-lateral<inner+lateral-min
        ?orientArm(flat):transform(flat,([x,y,z])=>[y,z,x]);
      return {[name]:{...pose(flex),print}};
    }
    const r=pinR[p.hinge],hole=r+p.play;
    const end=(p.temple-D+flatEdge*Math.sin(A))/Math.cos(A);
    const theta=-A+(Math.PI/2+A)*angle/90;
    const stat=fork(p,D,hole,A),armMesh=arm(p,hole,end,short);
    const group={
      [name]:{...pose(armMesh,D,theta),print:orientArm(armMesh)},
      [name+'-mount']:{...pose(stat,D),print:stat}
    };
    if(p.hinge==='printed'||p.hinge==='snap'){
      const spindle=pin(p,r);
      group[name+'-pin']={...pose(spindle,D),print:upright(spindle)};
    }
    return group;
  }
  return {parts,pinR};
})();
function foldParts(p,side,cx,cy,angle=0){return ffPivot.parts(p,side,cx,cy,angle)}
function hingeTest(p){
  if(!Object.hasOwn(hingeModes,p.hinge))return {};
  const samples={};
  if(p.hinge==='flexure'){
    for(const side of [1,-1]){
      const name=side>0?'left':'right';
      samples['flex-'+name]=ffPivot.parts(p,side,0,0,0,true)[name].print;
    }
  }else{
    for(const step of [-.05,0,.05]){
      const play=+(p.play+step).toFixed(3);
      const label=String(Math.round(play*1000))+'um';
      const kit=ffPivot.parts({...p,play},1,0,0,0,true);
      for(const [key,m] of Object.entries(kit)){
        if(key==='left-pin'&&step&&p.hinge==='printed')continue;
        samples[label+'-'+(key==='left'?'leaf':key.slice(5))]=m.print;
      }
    }
  }
  return samples;
}
function hingeHelp(p){
  if(!Object.hasOwn(hingeModes,p.hinge))return 'Fixed arms. Test the tab fit before assembly.';
  if(p.hinge==='flexure')return 'Experimental one-piece flexure. Print the two bend samples in flexible stock first. The 1.3 mm web bends elastically and has no latch or hard stop. The preview approximates constant curvature and cannot establish strain limits. Use support where needed under the web and tabs. Do not force rigid material to bend. Left folds first, then right.';
  const detail={
    printed:'Print the headed 2.6 mm pin head down. Retain its end in the lower stationary lug with a small amount of compatible adhesive. Keep adhesive off the moving leaf.',
    screw:'Provide two M2 through bolts and matching locknuts. Select a length for the 10 mm stack plus nut and thread engagement. Leave the center leaf free to move.',
    filament:'Provide two straight 1.75 mm filament pivots. Cut to the 10 mm lug stack and secure only to the stationary lugs using compatible adhesive. Keep the leaf free to turn.',
    snap:'Experimental split pin. Print head down in tough flexible stock and test the prongs in a sample first. Stop if they need excessive force or show stress whitening. Check that both lips emerge and retain below the lower lug.'
  };
  return 'Test the short leaf and fork first. Coupon labels show radial clearance in micrometers. The nominal bore is '+(2*(ffPivot.pinR[p.hinge]+p.play)).toFixed(2)+' mm. Inspect support under the fork, in the slot and through the bores. Fit each tab from behind and bond to the frame after checking alignment. Use the short mount on the wearer’s left. Place the moving leaf between the lugs with the ear tip down. Insert the pivot from above. '+detail[p.hinge]+' Close the left arm first, then the right. Open in reverse. Check the raised shoulder stops, free rotation and retention before use.';
}
// Surface crossings for the displayed pose. The broad phase reduces a pair
// to the few triangles in its overlap box. Coplanar contact at a shoulder
// is intentional. This is not a continuous sweep or a tolerance guarantee.
function foldCollision(parts){
  const tol=.00001,pairs=[];
  const names=Object.keys(parts).filter(k=>parts[k]?.v?.length&&parts[k]?.f?.length);
  const bounds={};
  function box(pts){
    let a=1e7,b=1e7,c=1e7,d=-1e7,e=-1e7,f=-1e7;
    for(const p of pts){
      if(p[0]<a)a=p[0];if(p[1]<b)b=p[1];if(p[2]<c)c=p[2];
      if(p[0]>d)d=p[0];if(p[1]>e)e=p[1];if(p[2]>f)f=p[2];
    }
    return [a,b,c,d,e,f];
  }
  function contact(a,b){
    return a[0]<=b[3]&&a[1]<=b[4]&&a[2]<=b[5]&&a[3]>=b[0]&&a[4]>=b[1]&&a[5]>=b[2];
  }
  function candidates(mesh,common){
    const out=[],v=mesh.v;
    for(const f of mesh.f){
      const a=v[f[0]],b=v[f[1]],c=v[f[2]];
      if(a[0]<common[0]&&b[0]<common[0]&&c[0]<common[0]||a[0]>common[3]&&b[0]>common[3]&&c[0]>common[3]||
         a[1]<common[1]&&b[1]<common[1]&&c[1]<common[1]||a[1]>common[4]&&b[1]>common[4]&&c[1]>common[4]||
         a[2]<common[2]&&b[2]<common[2]&&c[2]<common[2]||a[2]>common[5]&&b[2]>common[5]&&c[2]>common[5])continue;
      out.push({a,b,c,bounds:box([a,b,c])});
    }
    return out;
  }
  function pierces(a,b,t){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
    const u=t.b[0]-t.a[0],v=t.b[1]-t.a[1],w=t.b[2]-t.a[2];
    const i=t.c[0]-t.a[0],j=t.c[1]-t.a[1],k=t.c[2]-t.a[2];
    const X=y*k-z*j,Y=z*i-x*k,Z=x*j-y*i;
    const det=u*X+v*Y+w*Z;
    if(Math.abs(det)<1e-10)return false;
    const l=a[0]-t.a[0],m=a[1]-t.a[1],n=a[2]-t.a[2];
    const s=(l*X+m*Y+n*Z)/det;
    if(s<tol||s>1-tol)return false;
    const U=m*w-n*v,V=n*u-l*w,W=l*v-m*u;
    const r=(x*U+y*V+z*W)/det;
    if(r<tol||r+s>1-tol)return false;
    const d=(i*U+j*V+k*W)/det;
    return d>tol&&d<1-tol;
  }
  function cross(a,b){return pierces(a.a,a.b,b)||pierces(a.b,a.c,b)||pierces(a.c,a.a,b)}
  function crosses(a,b){
    const A=bounds[a],B=bounds[b];
    if(!contact(A,B))return false;
    const common=[Math.max(A[0],B[0]),Math.max(A[1],B[1]),Math.max(A[2],B[2]),
      Math.min(A[3],B[3]),Math.min(A[4],B[4]),Math.min(A[5],B[5])];
    if(common.some((x,i)=>i<3&&x+tol>=common[i+3]))return false;
    const as=candidates(parts[a],common),bs=candidates(parts[b],common);
    for(const x of as)for(const y of bs)
      if(contact(x.bounds,y.bounds)&&(cross(x,y)||cross(y,x)))return true;
    return false;
  }
  for(const k of names)bounds[k]=box(parts[k].v);
  for(const a of ['left','right'])if(bounds[a])for(const b of names){
    if(b===a||b==='left'||[a+'-plaque',a+'-cord-eyelet',a+'-tip-cushion'].includes(b))continue;
    if(crosses(a,b))pairs.push([a,b]);
  }
  return pairs;
}
