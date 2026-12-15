// Small CPU rasterizer. A depth buffer keeps the exact printable solids visible
// on devices with or without WebGL. No photographs or external environment map.
const renderCache=new WeakMap();
function prepared(m){
  if(renderCache.has(m))return renderCache.get(m);
  const n=m.v.map(()=>[0,0,0]);
  const faceNormals=m.f.map(([a,b,c])=>{
    const v=ffAreaVector(m.v[a],m.v[b],m.v[c]),s=1/(Math.hypot(...v)||1);
    for(let k=0;k<3;k++){
      v[k]*=s;n[a][k]+=v[k];n[b][k]+=v[k];n[c][k]+=v[k];
    }
    return v;
  });
  for(const a of n){const h=Math.hypot(...a)||1;for(let k=0;k<3;k++)a[k]/=h}
  // On broad planar caps, preserve the normal exactly to avoid radiating
  // highlights from long, thin triangles along the bridge and side faces.
  const axis=m.bench||m.f.length>6000?2:0;
  faceNormals.forEach((a,i)=>{
    if(Math.abs(a[axis])>.999999)for(const k of m.f[i])n[k]=a;
  });
  const sharp=m.f.map((tri,i)=>{
    const a=faceNormals[i];
    return tri.some(k=>a[0]*n[k][0]+a[1]*n[k][1]+a[2]*n[k][2]<0.84);
  });
  const info={n,faceNormals,sharp};
  renderCache.set(m,info); return info;
}
const layer=document.createElement('canvas');
function render(canvas,m,p,cam,moving){
  const ctx=canvas.getContext('2d');
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const dpr=moving?Math.min(1,950/w):Math.min(2.35,2300/w,2100/h);
  const W=Math.round(w*dpr),H=Math.round(h*dpr);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  ctx.clearRect(0,0,W,H);
  if(!m)return;
  const sin=Math.sin(cam.yaw),cos=Math.cos(cam.yaw),sp=Math.sin(cam.pitch),cp=Math.cos(cam.pitch);
  function rotate(x,y,z){
    const a=x*cos-z*sin,b=x*sin+z*cos;
    return [a,y*cp-b*sp,y*sp+b*cp];
  }
  const len=cam.mode==='3D'?425:1e9;
  const posed=cam.frontOnly?{front:m.front}:cam.pose||m.parts||{front:m.front,left:m.left,right:m.right};
  const meshes=Object.values(posed),keys=Object.keys(posed);
  let x0=1e5,y0=1e5,x1=-1e5,y1=-1e5;
  function plane(x,y,z){
    const [a,b,c]=rotate(x,y,z+p.temple*0.37);
    const s=len/(len-c);return [a*s,-b*s,c];
  }
  const view=meshes.map(mesh=>mesh.v.map(pt=>{
    const q=plane(...pt);x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]);
    return q;
  }));
  const inset=innerWidth<=800?58:h<525?67:114;
  const maxW=W*(w<520?0.91:0.855),maxH=Math.max(H*0.48,H-2*inset*dpr);
  const scale=Math.min(maxW/(x1-x0),maxH/(y1-y0))*cam.zoom;
  const dx=(W-scale*(x1+x0))/2,dy=(H-scale*(y1+y0))/2;
  function screen(q){
    q[0]=q[0]*scale+dx;q[1]=q[1]*scale+dy;return q;
  }
  const project=(x,y,z)=>screen(plane(x,y,z));
  const rgb=p.color.slice(1).match(/../g).map(c=>parseInt(c,16));
  const shadows=!cam.pose&&cam.mode==='3D' && cam.pitch>0 && cam.pitch<1.45;
  if(shadows){
    // Soft floor shadows at the two rims and under each temple.
    const ground=Math.min(...m.outer.map(a=>a[1]),m.cy-p.drop-3.3)-1.2;
    function shade(x,z,rx,ry,alpha,angle=0) {
      const a=project(x,ground,z);
      ctx.save();ctx.translate(a[0]+scale*2,a[1]);ctx.rotate(angle);ctx.scale(rx*scale,ry*scale);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      for(const [t,v] of [[0,1],[.2,.83],[.5,.39],[.75,.105],[1,0]])g.addColorStop(t,'rgba(47,32,25,'+(alpha*v)+')');
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    const along=(x,z,tx,tz,r,a)=>{
      const u=project(x,ground,z),v=project(tx,ground,tz);
      shade((x+tx)/2,(z+tz)/2,Math.hypot(u[0]-v[0],u[1]-v[1])/(2*scale),r,a,Math.atan2(v[1]-u[1],v[0]-u[0]));
    };
    const intensity=Math.min(1,sp*5)*(1-sp*0.65);
    along(-110,2,110,2,11,.17*intensity);
    for(const side of [-1,1]){
      const x=side*(p.width+p.bridge)/2;
      const a=Math.exp(-Math.max(0,-ground-p.height/2-p.rim-2)/6);
      along(x-p.width*.8,3,x+p.width*.8,3,3.1,.26*intensity*a);
      along(x-p.width*.58,3,x+p.width*.58,3,1.4,.13*intensity*a);
      along(side*m.cx,-5,side*m.cx,-p.temple-30,8,.11*intensity);
      shade(side*m.cx,-p.temple+4,16,4,.14*intensity*Math.min(1,12/(m.cy-p.drop-ground)));
    }
  }
  const minX=Math.max(0,Math.floor(x0*scale+dx)-1),minY=Math.max(0,Math.floor(y0*scale+dy)-1);
  const rw=Math.min(W,Math.ceil(x1*scale+dx)+1)-minX,rh=Math.min(H,Math.ceil(y1*scale+dy)+1)-minY;
  if(rw<1||rh<1)return;
  if(layer.width!==rw||layer.height!==rh){layer.width=rw;layer.height=rh}
  const g=layer.getContext('2d'),im=g.createImageData(rw,rh),dst=im.data;
  const zbuf=new Float32Array(rw*rh).fill(-1e7);
  const inv=1/(scale*len);
  let [R,G,B]=rgb;
  function paint(u,v,x,y,z,i,depth,part){
    const nl=1/Math.sqrt(x*x+y*y+z*z);
    x*=nl;y*=nl;z*=nl;
    const vx=(W/2-u)*inv,vy=(v-H/2)*inv,vz=1-.5*(vx*vx+vy*vy);
    const dot=Math.max(0,x*vx+y*vy+z*vz);
    const rx=2*x*dot-vx,ry=2*y*dot-vy,rz=2*z*dot-vz;
    const t=(u-W/2)/(scale*125),j=(v-H/2)/(scale*100);
    const lum=Math.max(0,0.42*y-.35*x+.56*z);
    const light=.56+.56*lum+.105*Math.max(0,-y)+.07*(depth/110)-.035*t;
    // Softbox strips on the clear coat, and a soft edge reflection.
    const band=ry+.18*rx-.045*t;
    let spec=16*Math.max(0,ry+0.48)+12*(1-dot)**3;
    spec+=Math.max(0,1-Math.abs(band-.76)*7)*134;
    spec+=Math.max(0,1-Math.abs(band-.556)*28)*86;
    spec+=Math.max(0,1-Math.abs(ry-.09*rx+.86)*11)*102;
    spec+=Math.max(0,1-Math.abs(rx+0.89)*16)*Math.max(0,1-Math.abs(ry)*1.6)*95;
    spec+=Math.max(0,1-(rx+.67)**2*6-(ry-.18)**2*4)*28;
    spec+=Math.max(0,1-Math.abs(rx-.59)*9)*Math.max(0,1-Math.abs(ry+.18)*5)*55;
    spec+=Math.max(0,1-Math.abs(rz+.88)*12)*15;
    const shadow=(part?0.95:1)*(1-.08*j);
    const d=meshes[part].bench?Math.max(.85,light*shadow):light*shadow;
    dst[i]=R*d+spec; dst[i+1]=G*d*d+spec*.99; dst[i+2]=B*d*d+spec*.96;dst[i+3]=255;
  }
  for(let part=0;part<meshes.length;part++){
    [R,G,B]=styleColor(keys[part],p,meshes[part]).slice(1).match(/../g).map(c=>parseInt(c,16));
    const mesh=meshes[part],{n,faceNormals,sharp}=prepared(mesh);
    const pts=view[part];
    for(const a of pts){screen(a);a[0]-=minX;a[1]-=minY}
    const normals=n.map(v=>rotate(...v));
    for(let fi=0;fi<mesh.f.length;fi++){
      const tri=mesh.f[fi],ia=tri[0],ib=tri[1],ic=tri[2];
      const A=pts[ia],B=pts[ib],C=pts[ic];
      const bx=B[0]-A[0],by=B[1]-A[1],cx=C[0]-A[0],cy=C[1]-A[1];
      const det=bx*cy-by*cx;
      if(det>=-1e-8)continue;
      const xMin=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0]))),xMax=Math.min(rw-1,Math.floor(Math.max(A[0],B[0],C[0])));
      const yMin=Math.max(0,Math.ceil(Math.min(A[1],B[1],C[1]))),yMax=Math.min(rh-1,Math.floor(Math.max(A[1],B[1],C[1])));
      if(xMax<xMin||yMax<yMin)continue;
      let a=normals[ia],b=normals[ib],c=normals[ic];
      if(sharp[fi])a=b=c=rotate(...faceNormals[fi]);
      const r=1/det;
      for(let y=yMin;y<=yMax;y++){
        const yy=y-A[1],tb=yy*cx,tc=yy*bx;
        let lo=xMin,hi=xMax;
        if(xMax-xMin>12){
          // Clip the scanline to the triangle before per-pixel interpolation.
          if(cy>0)hi=Math.min(hi,Math.ceil(A[0]+tb/cy));
          if(cy<0)lo=Math.max(lo,Math.floor(A[0]+tb/cy));
          if(by>0)lo=Math.max(lo,Math.floor(A[0]+tc/by));
          if(by<0)hi=Math.min(hi,Math.ceil(A[0]+tc/by));
          if(cy>by)lo=Math.max(lo,Math.floor(A[0]+(det+tb-tc)/(cy-by)));
          if(cy<by)hi=Math.min(hi,Math.ceil(A[0]+(det+tb-tc)/(cy-by)));
        }
        for(let x=lo;x<=hi;x++){
          const xx=x-A[0],s=(xx*cy-tb)*r,t=(tc-xx*by)*r,o=1-s-t;
          if(s< -1e-7||t< -1e-7||o< -1e-7)continue;
          const k=y*rw+x,depth=o*A[2]+s*B[2]+t*C[2];
          if(depth<=zbuf[k])continue;
          zbuf[k]=depth;
          paint(x+minX,y+minY,o*a[0]+s*b[0]+t*c[0],o*a[1]+s*b[1]+t*c[1],o*a[2]+s*b[2]+t*c[2],k*4,depth,part);
        }
      }
    }
  }
  g.putImageData(im,0,0);ctx.drawImage(layer,minX,minY);
  return {project,scale,dpr};
}
