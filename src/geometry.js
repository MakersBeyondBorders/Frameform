// Frameform geometry. All distances use mm. X increases toward the wearer's
// left, Y goes up, and the front is the plane Z=depth. No optical surfaces.
const profiles = {
  Wayfarer: [[0,75],[5,25],[16,3],[44,-2],[79,0],[91,16],[102,66],[99,94],[74,101],[25,100],[3,94]],
  Round: Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)]),
  'Cat eye': [[0,55],[4,25],[21,0],[56,-4],[81,12],[98,68],[101,101],[95,101],[53,94],[9,80]],
  Square: [[0,91],[1,21],[3,4],[18,0],[86,0],[96,4],[99,15],[100,89],[97,98],[83,100],[14,100],[2,98]],
  Aviator: [[0,68],[12,36],[47,2],[76,-3],[97,7],[103,41],[98,85],[80,100],[32,101],[2,94]],
  Hexagon: [[-1,57],[1,43],[18,5],[24,0],[76,0],[82,5],[99,43],[101,57],[82,95],[76,100],[24,100],[18,95]]
};
const defaults = {shape:'Wayfarer',color:'#ec531c',width:51,height:39,bridge:19,temple:140,rim:4.5,depth:5,drop:24,gap:0.15,groove:0.6};
const fields = {
  width:['Lens width',42,60,0.5], height:['Lens height',30,50,0.5],
  bridge:['Bridge width',15,26,0.5], temple:['Temple reach',120,160,1],
  rim:['Rim width',3,6,0.25], depth:['Frame depth',4,7,0.25],
  drop:['Ear drop',12,32,1], gap:['Tab clearance per side',0.05,0.4,0.05],
  groove:['Groove depth',0,0.8,0.1]
};
const pointsOf = (n,f)=>Array.from({length:n},(_,i)=>f(i));
const flip = pts => pts.map(([x,y])=>[-x,y]).reverse();
const mixPt = (a,b,t) => a.map((x,i)=>x+(b[i]-x)*t);
const distance = (a,b) => Math.hypot(b[0]-a[0],b[1]-a[1]);
function aperture(p) {
  const c=profiles[p.shape], n=c.length;
  // Periodic uniform cubic spline, scaled to the requested boxing dimensions.
  const pts=pointsOf(n*10,i=>{
    const k=Math.floor(i/10),t=(i%10)/10;
    return [0,1].map(j=>((1-t)**3*c[k][j]+(3*t**3-6*t*t+4)*c[(k+1)%n][j]+
      (-3*t**3+3*t*t+3*t+1)*c[(k+2)%n][j]+t**3*c[(k+3)%n][j])/6);
  });
  for(let j=0;j<2;j++){
    const a=pts.map(q=>q[j]),min=Math.min(...a),span=Math.max(...a)-min;
    for(const q of pts) q[j]=(q[j]-min)/span*(j?p.height:p.width)+(j?-p.height/2:p.bridge/2);
  }
  return pts;
}
function offsetLoop(pts,d) {
  if(!d)return pts;
  const normal=pts.map((a,i)=>{
    const b=pts[(i+1)%pts.length],len=distance(a,b);
    return [(b[1]-a[1])/len,(a[0]-b[0])/len];
  });
  return pts.map((q,i)=>{
    const a=normal[(i+pts.length-1)%pts.length],b=normal[i],s=d/(1+a[0]*b[0]+a[1]*b[1]);
    return [q[0]+s*(a[0]+b[0]),q[1]+s*(a[1]+b[1])];
  });
}
function hull(pts) {
  function half(qs){
    const h=[];
    for(const c of qs) {
      while(h.length>1) {
        const b=h.at(-1),a=h.at(-2);
        if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>1e-8) break;
        h.pop();
      }
      h.push(c);
    }
    h.pop(); return h;
  }
  const order=pts.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  return half(order).concat(half(order.reverse()));
}
function resample(pts,spacing){
  const n=pts.length, lens=pts.map((a,i)=>distance(a,pts[(i+1)%n]));
  const total=lens.reduce((a,b)=>a+b,0),num=Math.ceil(total/spacing);
  let k=0,pos=0;
  return pointsOf(num,i=>{
    const s=total*i/num;
    while(pos+lens[k]<s)pos+=lens[k++];
    return mixPt(pts[k],pts[(k+1)%n],(s-pos)/lens[k]);
  });
}
function fair(pts,passes) {
  const n=pts.length;
  for(let j=0;j<passes;j++)pts=pts.map((b,i)=>mixPt(b,mixPt(pts[(i+n-1)%n],pts[(i+1)%n],0.5),0.5));
  return pts;
}
function reduceFlat(pts) {
  const a=pts.slice();
  // Eliminate long, almost-straight runs before triangulating flat caps.
  for(let i=a.length-1;i>=0;i--){
    const b=a[i],l=a[(i+a.length-1)%a.length],r=a[(i+1)%a.length];
    if(Math.abs((r[0]-l[0])*(b[1]-l[1])-(r[1]-l[1])*(b[0]-l[0]))<0.002*distance(l,r))a.splice(i,1);
  }
  return a;
}
function outlineV1(p) {
  const lens=aperture(p),h=p.height/2;
  const cx=p.bridge/2+p.width+p.rim+1,cy=h*0.52;
  const tip=cx+3.9;
  const wing=[[tip-5,cy+6.5],[tip,cy+6.5],[tip,cy-6.5],[tip-5,cy-6.5]];
  const shell=fair(resample(hull(offsetLoop(lens,p.rim).concat(wing)),0.56),25);
  // Trim the nose side of each rim. Join them with a curved bridge.
  const lower=shell.findIndex(([x,y])=>x<cx-p.width/2 && y<h*0.015);
  const rim=shell.slice(lower).concat(shell.slice(0,lower));
  let stop=rim.length-1;
  while(stop>0 && rim[stop][1]<h*0.67)stop--;
  rim.splice(stop+1);
  const [xb,yb]=rim[0], [xt,yt]=rim.at(-1);
  const top=pointsOf(29,i=>{
    const t=1-(i+1)/15;return [t*xt,yt-(1-t*t)*h*0.16];
  });
  const nose=pointsOf(39,i=>{
    const t=(i+1)/40*Math.PI;return [-xb*Math.cos(t),yb+Math.sin(t)*h*0.286];
  });
  const outer=reduceFlat(fair(resample([...rim,...top,...flip(rim),...nose],0.72),7));
  const x=1.6+p.gap,y=2.6+p.gap;
  const slot=[[cx-x,cy-y],[cx+x,cy-y],[cx+x,cy+y],[cx-x,cy+y]];
  return {lens,outer,slot,cx,cy};
}
function solid(loops,depth,groove=0,bevel=0.65,shift=0,half=0) {
  const v=[],f=[], bottom=[],top=[],flat=[],holes=[];
  for(let l=0;l<loops.length;l++){
    // Each contour is CCW, hole strips run in reverse. Keep sockets square.
    const q=loops[l],n=q.length,inner=l>0;
    if(inner)holes.push(flat.length/2);
    const r=l===0?bevel:l<3?bevel*0.64:0;
    const edges=r?pointsOf(6,i=>[r*(1-Math.sin(i*Math.PI/10)),r*(1-Math.cos(i*Math.PI/10))]):[[0,0]];
    const cut=depth/2+shift,g=inner&&l<3?groove:0;
    const lo=g?[[0,cut-g]]:[],hi=g?[[0,cut+g]]:[];
    const topEdges=edges.slice().reverse().map(([d,z])=>[d,depth-z]);
    const profile=half===1?[[g,cut],...hi,...topEdges]:half===-1?[...edges,...lo,[g,cut]]:
      [...edges,...lo,...(g?[[g,cut]]:[]),...hi,...topEdges];
    let prev;
    for(const [d,z] of profile){
      const coords=offsetLoop(q,inner?d:-d);
      const row=coords.map(([x,y])=>v.push([x,y,z])-1);
      if(!prev){
        bottom.push(...row);
        // Rotate the cap projection so opposite socket edges don't share scanlines.
        for(const [x,y] of coords)flat.push(x-0.2173*y,y+0.2173*x);
      }else{
        for(let i=0;i<n;i++){
          const j=(i+1)%n, a=prev[i],b=prev[j],c=row[j],e=row[i];
          if(inner)f.push([a,c,b],[a,e,c]);else f.push([a,b,c],[a,c,e]);
        }
      }
      prev=row;
    }
    top.push(...prev);
  }
  const rawIds=earcut(flat,holes,2),ids=improveCaps(rawIds,flat);
  for(let i=0;i<ids.length;i+=3){
    const a=ids[i],b=ids[i+1],c=ids[i+2];
    f.push([top[a],top[b],top[c]],[bottom[c],bottom[b],bottom[a]]);
  }
  return {v,f};
}
function fitTest(p) {
  // Duplicate the exact opening and cut a short representative shoulder.
  const d=1.6+p.gap,h=2.6+p.gap;
  const socket=solid([[[-6,-7],[6,-7],[6,7],[-6,7]],[[-d,-h],[d,-h],[d,h],[-d,h]]],p.depth,0,0);
  const arm=makeTemple(p,1,0,0);
  const v=[],f=[],map=new Map();
  function idx(i) {
    if(!map.has(i))map.set(i,v.push(arm.v[i])-1);
    return map.get(i);
  }
  for(const tri of arm.f)if(tri.every(i=>arm.v[i][2]>=-14))f.push(tri.map(idx));
  const z=Math.min(...v.map(a=>a[2]));
  const cap=pointsOf(v.length,i=>i).filter(i=>v[i][2]===z)
    .sort((a,b)=>Math.atan2(v[b][1],v[b][0])-Math.atan2(v[a][1],v[a][0]));
  const k=v.push([0,0,z])-1;
  cap.forEach((a,i)=>f.push([k,a,cap[(i+1)%cap.length]]));
  return {socket,arm:{v,f}};
}

// Earcut may connect three points almost in line along a cap. Replace
// only a shared, unconstrained diagonal when the resulting convex pair
// has a larger minimum area. This avoids slivers after bow subdivision.
function improveCaps(ids,coords){
 const tris=[];
 for(let i=0;i<ids.length;i+=3)tris.push(ids.slice(i,i+3));
 const n=coords.length/2,area=(a,b,c)=>(coords[2*b]-coords[2*a])*(coords[2*c+1]-coords[2*a+1])-(coords[2*b+1]-coords[2*a+1])*(coords[2*c]-coords[2*a]);
 for(let pass=0;pass<16;pass++){
  const index=new Map(),done=new Set();
  tris.forEach((t,i)=>{for(let j=0;j<3;j++)index.set(t[j]*n+t[(j+1)%3],i)});
  for(let i=0;i<tris.length;i++){
   if(done.has(i))continue;
   const t=tris[i],ab=area(...t);
   if(ab>.16)continue;
   for(let j=0;j<3;j++){
    const a=t[j],b=t[(j+1)%3],c=t[(j+2)%3],k=index.get(b*n+a);
    if(k===undefined||done.has(k))continue;
    const d=tris[k].find(v=>v!==a&&v!==b);
    if(Math.min(area(c,d,b),area(d,c,a))<=ab*1.1)continue;
    tris[i]=[c,d,b];tris[k]=[d,c,a];done.add(k);done.add(i);break;
   }
  }
  if(!done.size)break;
 }
 return tris.flat();
}
