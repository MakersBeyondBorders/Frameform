// Frameform accessories. Local parts use a flat XY bed and positive Z.
// Every mesh has a separate rigid installation transform. No overlapping shells.
const ffMods = (()=>{
  const defaults = {face:'off',mark:'off',lettering:'GSG',relief:'up',color:'#3054b3',
    tips:'off',pads:0,slip:0.15,bitmap:null};
  const faceNames={off:'None',halo:'Full frame overlay',wing:'Upswept overlay',brow:'Brow bar',sun:'Recessed shade carrier'};
  const marks={off:'None',type:'Lettering',circuit:'Copper traces',gear:'Gear train',chip:'Chip the Robot',steps:'Herringbone',art:'Import SVG'};
  const tipNames={off:'None',soft:'Soft tip cushions',ring:'Cord eyelets'};
  const cols=43,rows=9,delta=0.48;
  const enabled=a=>a&&(a.face!=='off'||a.tips!=='off'||a.pads>0||a.mark!=='off');
  function validate(raw){
    if(raw==null)return null;
    if(typeof raw!=='object'||Array.isArray(raw))throw Error('The accessory settings are invalid.');
    const a={...defaults};
    for(const k of Object.keys(a))if(Object.hasOwn(raw,k))a[k]=raw[k];
    const check=(b,s)=>{if(!b)throw Error('Check the '+s+' in the accessory settings.')};
    for(const [k,allowed] of Object.entries({face:faceNames,mark:marks,tips:tipNames,relief:{up:1,down:1}}))
      check(typeof a[k]==='string'&&Object.hasOwn(allowed,a[k]),k);
    check(typeof a.lettering==='string'&&/^[A-Z0-9 .-]{0,7}$/.test(a.lettering)&&(a.mark!=='type'||a.lettering.trim()),'lettering');
    check(typeof a.color==='string'&&/^#[0-9a-f]{6}$/i.test(a.color),'color');
    check([0,1,1.5,2,2.5,3,3.5].includes(a.pads),'pad thickness');
    check([0,0.05,0.1,0.15,0.2,0.25,0.3,0.35,0.4,0.45,0.5].includes(a.slip),'clip allowance');
    const bits=a.bitmap;
    check((a.mark!=='art'&&bits===null)||(typeof bits==='string'&&bits.length===cols*rows&&/^[01]+$/.test(bits)&&bits.includes('1')),'logo');
    return enabled(a)?a:null;
  }
  function issues(p){
    const a=p.mods,r=[];
    if(!enabled(a))return r;
    if(a.pads&&p.pad)r.push('Use either integrated or removable pads. Set one pad depth to zero.');
    if((a.face!=='off'||a.pads)&&p.wrap)r.push('Set front bow to 0 mm for a flat overlay or adhesive nose pads.');
    if(a.face!=='off'&&p.split)r.push('Use a continuous frame front for sliding clips.');
    return r;
  }
  const pts=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const circle=(x,y,r,n=32)=>pts(n,i=>[x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n)]);
  const glyph={
    A:[126,9,9,9,126], B:[127,73,73,73,54],C:[62,65,65,65,34],D:[127,65,65,34,28],
    E:[127,73,73,73,65],F:[127,9,9,9,1],G:[62,65,73,73,122],H:[127,8,8,8,127],
    I:[65,65,127,65,65],J:[32,64,65,63,1],K:[127,8,20,34,65],L:[127,64,64,64,64],
    M:[127,2,12,2,127],N:[127,4,8,16,127],O:[62,65,65,65,62],P:[127,9,9,9,6],
    Q:[62,65,81,33,94],R:[127,9,25,41,70],S:[38,73,73,73,50],T:[1,1,127,1,1],
    U:[63,64,64,64,63],V:[15,48,64,48,15],W:[63,64,56,64,63],X:[99,20,8,20,99],
    Y:[7,8,112,8,7],Z:[97,81,73,69,67],0:[62,81,73,69,62],1:[0,66,127,64,0],
    2:[66,97,81,73,70],3:[34,65,73,73,54],4:[24,20,18,127,16],5:[39,69,69,69,57],
    6:[62,73,73,73,50],7:[1,113,9,5,3],8:[54,73,73,73,54],9:[38,73,73,73,62],
    '.':[0,0,96,96,0],'-':[8,8,8,8,8],' ':[0,0,0,0,0]
  };
  function pixels(a){
    const bits=pts(rows*cols,()=>0);
    function stamp(x,y){if(x>=0&&x<cols&&y>=0&&y<rows)bits[y*cols+x]=1}
    function label(s,ox){for(const [i,ch] of [...s].entries())glyph[ch]?.forEach((v,x)=>{for(let y=0;y<7;y++)if(v&(1<<y))stamp(ox+6*i+x,y+1)})}
    if(a.mark==='art')return a.bitmap;
    if(a.mark==='type')label(a.lettering,Math.floor((cols+1-a.lettering.length*6)/2));
    if(a.mark==='chip'){
      const robot=['0000010000','0000010000','0111111110','1100000011','1101001011','1100000011','0101111010','0111111110','0001001000'];
      robot.forEach((row,y)=>[...row].forEach((bit,x)=>{if(bit==='1')stamp(x+2,y)}));label('CHIP',16);
    }
    if(a.mark==='gear')for(let x=0;x<cols;x++)for(let y=0;y<rows;y++){
      const i=Math.floor((x+1)/11),u=x-(4+11*i),v=y-4,r=Math.hypot(u,v);
      if(r>1.4&&r<(3.85+0.7*Math.cos(8*Math.atan2(v,u)+Math.PI*(i%2))))stamp(x,y);
    }
    if(a.mark==='steps')for(let x=0;x<cols;x++)for(let y=0;y<rows;y++)if((x+Math.abs(y-4))%6<2)stamp(x,y);
    if(a.mark==='circuit'){
      for(let flip=0;flip<2;flip++){
        const dot=(x,y)=>stamp(flip?42-x:x,flip?8-y:y);
        for(let x=0;x<=34;x++)dot(x,x<14?0:x<=16?x-14:2);
        for(let x=0;x<=12;x++)dot(x,2);
        for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)dot(x+35,y+2);
      }
      for(let x=0;x<43;x++)stamp(x,4);for(let i=0;i<3;i++)for(let j=0;j<3;j++)stamp(20+i,3+j);
    }
    return bits.join('');
  }
  // Sample alphanumeric and vector art on an XY relief grid. Flat pixel
  // shoulders meet via narrow ramps, including at diagonal corners.
  function plaque(a){
    const bits=pixels(a),v=[],f=[],axis=n=>[-n*delta/2-.52,...pts(n,i=>[(i-n/2)*delta+.046,(i-n/2+1)*delta-.046]).flat(),n*delta/2+.52];
    const xs=axis(cols),ys=axis(rows),w=xs.length,h=ys.length;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const pixel=(j>0&&j<h-1&&i>0&&i<w-1&&bits[(rows-1-Math.floor((j-1)/2))*cols+Math.floor((i-1)/2)]==='1');
      const z=a.relief==='up'?(pixel?1.6:1.0):(pixel?0.85:1.45);
      const t=v.push([xs[i],ys[j],z])-1;
      if(i&&j)f.push([t-w-1,t-w,t],[t-w-1,t,t-1]);
    }
    const rim=[...pts(w-1,i=>i),...pts(h-1,j=>w-1+j*w),...pts(w-1,i=>w*h-1-i),...pts(h-1,j=>(h-j-1)*w)];
    const bottom=rim.map(i=>v.push([v[i][0],v[i][1],0])-1),k=v.push([0,0,0])-1;
    rim.forEach((a,i)=>{const j=(i+1)%rim.length,b=rim[j],c=bottom[i],d=bottom[j];f.push([c,d,b],[c,b,a],[k,d,c])});
    return {v,f};
  }
  function ccw(q){
    let a=0;for(let i=0;i<q.length;i++){const p=q[i],b=q[(i+1)%q.length];a+=p[0]*b[1]-p[1]*b[0]}
    return a>0?q:q.slice().reverse();
  }
  function part(mesh,placement,color,reverse=false){
    const v=mesh.v.map(x=>placement(...x)),f=reverse?mesh.f.map(([a,b,c])=>[a,c,b]):mesh.f;
    const low=[Infinity,Infinity,Infinity];
    for(const point of mesh.v)for(let j=0;j<3;j++)low[j]=Math.min(low[j],point[j]);
    const print={v:mesh.v.map(q=>q.map((v,i)=>v-low[i])),f:mesh.f};
    return {v,f,color,print};
  }
  function pad(width,rise){
    const v=[],f=[],n=40;
    const pro=[[0,.90],[.09,.99],[.28,1],[.51,.97],[.73,.87],[.90,.64],[.98,.32]];
    for(const [level,r] of pro)for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n;
      const j=v.push([Math.cos(a)*width/2*r,Math.sin(a)*4.8*r,level*rise])-1;
      if(j>=n){const b=i<n-1?j+1:j+1-n;f.push([j-n,b-n,b],[j-n,b,j])}
    }
    const top=v.push([0,0,rise])-1,base=v.push([0,0,0])-1;
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([base,j,i],[top,top-n+i,top-n+j])}
    return {v,f};
  }
  function plate(p,m,a){
    const out={};
    const sun=a.face==='sun',thick=sun?2.8:1.65;
    const lensL=ccw(m.lens),lensR=ccw(m.lensR||flip(m.lens));
    const edges=[Math.min(...m.outer.map(q=>q[0])),Math.max(...m.outer.map(q=>q[0]))];
    let outer=ccw(m.outer);
    if(a.face==='wing'){
      outer=outer.map(([x,y])=>{
        const c=x>0?m.cx:(m.cxR||m.cx),r=Math.min(1,Math.abs(x)/c);
        const lift=Math.max(0,Math.min(1,(y-3)/14));
        return [x,y+5.5*r**3*lift*lift*(3-2*lift)];
      });
    }
    let mesh,coverLoop=outer;
    if(a.face==='brow'){
      // Vertical sections follow the actual top edge and cover both lugs.
      const [lo,hi]=edges,n=Math.ceil(hi-lo),top=[],bottom=[];
      for(let i=0;i<=n;i++){
        const x=lo+(hi-lo)*i/n,u=Math.max(lo+3,Math.min(hi-3,x));
        let y=-Infinity;
        for(let j=0;j<outer.length;j++){
          const [x0,y0]=outer[j],[x1,y1]=outer[(j+1)%outer.length];
          if((x0<=u&&u<x1)||(x1<=u&&u<x0))y=Math.max(y,y0+(u-x0)*(y1-y0)/(x1-x0));
        }
        const w=Math.max(0,Math.min(1,(8-Math.min(x-lo,hi-x))/5));
        const k=w*w*(3-2*w),cy=x>0?m.cy:(m.cyR??m.cy);
        top.push([x,y+2.2]);
        bottom.push([x,(1-k)*(y-Math.min(1.7,p.rim/2))+k*(cy-3.7)]);
      }
      coverLoop=reduceFlat(ccw([...top.reverse(),...bottom]));
      mesh=solid([coverLoop],thick,0,0);
    }else{
      // A 1.4 mm ledge supports the front-entry insert in shade mode.
      mesh=sun?rebated(outer,[lensL,lensR],thick):solid([outer,lensL,lensR],thick,0,0);
    }
    const z=p.depth;
    out[sun?'shade-carrier':a.face==='brow'?'brow-bar':'face-overlay']=part(mesh,(x,y,t)=>[x,y,z+t],a.color);
    for(const side of [1,-1]){
      const lens=side===1?lensL:lensR;
      const x0=Math.min(...lens.map(q=>q[0])),x1=Math.max(...lens.map(q=>q[0]));
      const x=Math.min(x1-9,Math.max(x0+9,lens.reduce((a,b)=>a[1]>b[1]?a:b)[0]));
      // Exact crest under the clip. Include intersections where the contour
      // was simplified to a long segment without any vertices under the clip.
      function crest(path){
        let high=-Infinity;
        for(let i=0;i<path.length;i++){
          const [u,v]=path[i],[a,b]=path[(i+1)%path.length];
          if(Math.abs(u-x)<=2.8)high=Math.max(high,v);
          for(const z of [x-2.8,x+2.8]){
            if((a<z&&z<u)||(u<z&&z<a))high=Math.max(high,v+(b-v)*(z-u)/(a-u));
          }
        }
        return high;
      }
      const frame=crest(m.outer),cover=crest(coverLoop),peak=Math.max(frame,cover);
      const clearance=a.slip/2,top=z+thick+clearance,base=-clearance;
      const wall=1.35,r=peak-frame+2.3,f=peak-cover+2.3;
      const outline=ccw([[-r,base-wall],[1.5,base-wall],[1.5,top+wall],[-f,top+wall],[-f,top],[.12,top],[.12,base],[-r,base]]);
      const clip=solid([outline],5.6,0,0);
      out[(side===1?'left':'right')+'-clip']=part(clip,(u,v,w)=>[x+w-2.8,peak+u,v],a.color);
    }
    return out;
  }
  function rebated(outer,lenses,thick){
    const v=[],f=[];
    function row(q,z){return q.map(([x,y])=>v.push([x,y,z])-1)}
    function band(a,b){
      for(let i=0;i<a.length;i++){const j=(i+1)%a.length;f.push([a[i],a[j],b[j]],[a[i],b[j],b[i]])}
    }
    function cap(loops,up){
      const ids=loops.flat(),coords=ids.flatMap(i=>[v[i][0]-.137*v[i][1],v[i][1]+.137*v[i][0]]);
      const tri=earcut(coords,[loops[0].length,loops[0].length+loops[1].length],2);
      for(let i=0;i<tri.length;i+=3){const a=ids[tri[i]],b=ids[tri[i+1]],c=ids[tri[i+2]];f.push(up?[a,b,c]:[a,c,b])}
    }
    const bottom=[row(outer,0)],top=[row(outer,thick)];band(bottom[0],top[0]);
    for(const lens of lenses){
      const large=offsetLoop(lens,.86);
      const a=row(lens,0),b=row(lens,1.4),c=row(large,1.4),d=row(large,thick);
      band(b,a);band(c,b);band(d,c);bottom.push(a);top.push(d);
    }
    cap(bottom,false);cap(top,true);return {v,f};
  }
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const r=Math.hypot(...a);return a.map(x=>x/r)};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function armPlane(arm,side,cx,cy){
    // Infer the flat shoulder from the actual assembled part, so a rotated,
    // asymmetric arm cannot silently detach the plaque or cord eyelet.
    let mx=0,normal;
    for(const [i,j,k] of arm.f){
      const a=arm.v[i],b=arm.v[j],c=arm.v[k],z=(a[2]+b[2]+c[2])/3;
      if(z> -29||z< -68)continue;
      const n=ffAreaVector(a,b,c);
      if(side*n[0]>mx){mx=side*n[0];normal=unit(n)}
    }
    if(!normal||normal[0]*side<.84)throw Error('No flat mounting face on this temple.');
    const ex=unit([normal[2],0,-normal[0]]),ey=cross(normal,ex),ref=dot(ex,[side*cx,cy,0])*side;
    const q=arm.v.map(a=>[dot(ex,a)*side-ref,dot(ey,a),dot(normal,a)]);
    const tail=Math.max(...q.map(a=>a[0]));
    function center(t){
      let lo=Infinity,hi=-Infinity;
      for(const tri of arm.f)for(let j=0;j<3;j++){
        const a=q[tri[j]],b=q[tri[(j+1)%3]];
        if(a[0]<=t&&t<b[0]||b[0]<=t&&t<a[0]){
          const y=a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0]);
          lo=Math.min(lo,y);hi=Math.max(hi,y);
        }
      }
      if(!Number.isFinite(lo))throw Error('Check the placement of the temple accessory.');
      return (lo+hi)/2;
    }
    function local(t1,t2){
      const t=(t1+t2)/2,y1=center(t1),y2=center(t2),y=(y1+y2)/2;
      const angle=Math.atan2(y2-y1,t2-t1),c=Math.cos(angle),s=Math.sin(angle);
      const offset=Math.max(...q.filter(q=>q[0]>=t1-4&&q[0]<=t2+15).map(q=>q[2]))+.035;
      return {u:(tail+2.8-t)/c,place:(dx,dy,dz)=>{
        const a=side*(ref+t+c*dx-s*dy),b=y+s*dx+c*dy;
        return [0,1,2].map(i=>a*ex[i]+b*ey[i]+normal[i]*(offset+dz));
      }};
    }
    return {tail,local};
  }
  function parts(p,m,arms){
    const a=p.mods;
    if(!enabled(a)||issues(p).length)return {};
    const out=a.face!=='off'?plate(p,m,a):{};
    const badge=a.mark==='off'?null:plaque(a);
    for(const side of [1,-1]){
      const key=side===1?'left':'right';
      if(a.pads){
        const lens=side===1?m.lens:(m.lensR||flip(m.lens));
        const nasal=lens.filter(c=>c[0]*side<p.bridge/2+10);
        const ns=nasal.length?nasal:lens;
        const nasalX=y=>ns.reduce((r,c)=>Math.abs(c[1]-y)<Math.abs(r[1]-y)?c:r)[0];
        const x1=nasalX(-7),x2=nasalX(1),x=(x1+x2)/2-side*p.rim/2;
        const angle=Math.atan2(x2-x1,8),c=Math.cos(angle),s=Math.sin(angle);
        out[key+'-nose-pad']=part(pad(Math.min(3.8,p.rim-.65),a.pads),(u,v,w)=>[x-u*c+v*s,-3+u*s+v*c,-w],a.color);
      }
      if(!badge&&a.tips==='off')continue;
      const arm=arms[key],cx=side===1?m.cx:(m.cxR||m.cx),cy=side===1?m.cy:(m.cyR??m.cy);
      const {local,tail}=armPlane(arm,side,cx,cy);
      if(badge){
        const start=p.hinge==='flexure'?34:p.hinge&&p.hinge!=='fixed'?24:16;
        const {place}=local(start,start+20);
        out[key+'-plaque']=part(badge,(x,y,z)=>place(side*x,y,z),a.color);
      }
      if(a.tips!=='off'){
        const {u,place}=local(tail-10.5,tail-3.8);
        if(a.tips==='ring'){
          const shape=hull([...circle(-4.6,0,2.4),...circle(u,0,3.55)]);
          const eyelet=solid([shape,circle(u,0,1.8)],2.25,0,.25);
          out[key+'-cord-eyelet']=part(eyelet,place,a.color,side<0);
        }else{
          const cushion=pad(4.8,1.7);
          out[key+'-tip-cushion']=part(cushion,(x,y,z)=>place(y,-x,z),a.color,side<0);
        }
      }
    }
    return out;
  }
  function notes(p){
    const a=p.mods;
    if(!enabled(a))return '';
    const d=['ACCESSORIES   /   '+a.color,'All attachments are experimental. Check clearance, retention and skin-contact materials before fitting. Remove accessories before folding.'];
    if(a.face!=='off'){
      d.push(faceNames[a.face]+' • Seat the overlay against the flat front and line up both openings. Slide the two clips down from the top, one at each upper rim crest. Their nominal channel is '+(p.depth+(a.face==='sun'?2.8:1.65)+a.slip).toFixed(2)+' mm high. Trial fit and add a thin removable non-slip shim as needed. Do not use loose clips.');
      if(a.face==='sun')d.push('The carrier has a 0.86 mm radial ledge and 1.4 mm deep front recess for lab-cut tinted inserts. No tinted material, UV protection or fastening is provided. Have an optician verify and secure the inserts and check clearance before use.');
    }
    if(a.mark!=='off')d.push('Plaques • Attach each flat side to the broad outer arm with a thin material-compatible bonding film. Center the badge about '+(p.hinge==='flexure'?44:p.hinge==='fixed'?26:34)+' mm behind the frame. Align the relief upright. Grid pitch 0.48 mm, relief height 0.6 mm. Inspect toolpaths with a fine nozzle.');
    if(a.pads)d.push('Nose pads • Pad height '+a.pads+' mm. Print in a suitable flexible material, dome up. Attach the flat side to the rear nasal rim with a removable pad adhesive. Keep the lens edges unobstructed.');
    if(a.tips==='soft')d.push('Tip cushions • Print in a suitable flexible material. Bond the flat back to the side of the paddle, well clear of the eyelet region.');
    if(a.tips==='ring')d.push('Cord eyelets • Bond each narrow end to the outer side of the paddle. Verify the 3.6 mm bore is clear before threading a breakaway eyewear cord. Cord and adhesive are separate. No strength or sports protection rating.');
    return d.join('\n');
  }
  // Parse only geometry attributes. No imported DOM node is added to the page,
  // and no URL, script, font, data-URI image or external resource is loaded.
  function sample(text){
    if(text.length>131072||/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('Use a plain SVG under 128 KB without declarations or entities.');
    const doc=new DOMParser().parseFromString(text,'image/svg+xml'),root=doc.documentElement;
    if(root.localName!=='svg'||doc.querySelector('parsererror'))throw Error('Choose a readable vector SVG file.');
    const nodes=Array.from(root.querySelectorAll('*'));
    if(nodes.length>500)throw Error('Simplify this logo to fewer than 500 elements.');
    if(nodes.some(n=>!['path','rect','ellipse','circle','line','polyline','polygon','g','title','desc','metadata'].includes(n.localName)))
      throw Error('Convert text and symbols to plain SVG paths. Omit images, filters and stylesheets.');
    const data=x=>String(x||'').trim().split(/[,\s]+/).map(Number);
    const view=root.hasAttribute('viewBox')?data(root.getAttribute('viewBox')):[0,0,parseFloat(root.getAttribute('width')),parseFloat(root.getAttribute('height'))];
    if(view.length!==4||!view.every(Number.isFinite)||view[2]<=0||view[3]<=0)throw Error('Include a valid SVG viewBox.');
    const canvas=document.createElement('canvas'),ss=12;
    canvas.width=cols*ss;canvas.height=rows*ss;
    const ctx=canvas.getContext('2d'),s=Math.min(canvas.width/view[2],canvas.height/view[3]);
    ctx.translate((canvas.width-view[2]*s)/2,(canvas.height-view[3]*s)/2);
    ctx.scale(s,s);ctx.translate(-view[0],-view[1]);
    function traverse(el,inherit,level){
      if(level>12)throw Error('Simplify nested groups first.');
      const num=k=>{const value=Number(el.getAttribute(k)||0);if(!Number.isFinite(value))throw Error('Use plain numeric SVG units.');return value};
      const name=el.localName;
      if(['title','desc','metadata'].includes(name))return;
      ctx.save();
      if(el.hasAttribute('transform')){
        const spec=el.getAttribute('transform'),re=/([A-Za-z]+)\(([^)]*)\)/g;
        if(spec.replace(re,'').trim().replace(/,/g,''))throw Error('Flatten SVG transforms first.');
        for(const [,command,value] of spec.matchAll(re)){
          const v=data(value);
          if(!v.every(Number.isFinite))throw Error('Check the SVG transform values.');
          if(command==='translate')ctx.translate(v[0],v[1]??0);
          else if(command==='scale')ctx.scale(v[0],v[1]??v[0]);
          else if(command==='matrix'&&v.length===6)ctx.transform(...v);
          else if(command==='rotate'){const x=v[1]||0,y=v[2]||0;ctx.translate(x,y);ctx.rotate(v[0]*Math.PI/180);ctx.translate(-x,-y)}
          else throw Error('Flatten the SVG transforms before importing.');
        }
      }
      const style={...inherit};
      for(const attr of ['fill','stroke','stroke-width','fill-rule'])if(el.hasAttribute(attr))style[attr]=el.getAttribute(attr);
      for(const rule of (el.getAttribute('style')||'').split(';')){
        const [k,v]=rule.split(':').map(s=>s.trim());
        if(['fill','stroke','stroke-width','fill-rule'].includes(k))style[k]=v;
      }
      if(name==='svg'||name==='g')for(const child of el.children)traverse(child,style,level+1);
      else{
        let q=new Path2D();
        if(name==='path')q=new Path2D(el.getAttribute('d')||'');
        if(name==='rect')q.rect(num('x'),num('y'),num('width'),num('height'));
        if(name==='line'){q.moveTo(num('x1'),num('y1'));q.lineTo(num('x2'),num('y2'))}
        if(name==='circle')q.arc(num('cx'),num('cy'),num('r'),0,2*Math.PI);
        if(name==='ellipse')q.ellipse(num('cx'),num('cy'),num('rx'),num('ry'),0,0,2*Math.PI);
        if(name==='polygon'||name==='polyline'){
          const points=data(el.getAttribute('points'));if(points.length%2||!points.every(Number.isFinite))throw Error('Check the SVG polygon coordinates.');
          for(let i=0;i<points.length;i+=2)i?q.lineTo(points[i],points[i+1]):q.moveTo(points[0],points[1]);
          if(name==='polygon')q.closePath();
        }
        if(style.fill!=='none')ctx.fill(q,style['fill-rule']==='evenodd'?'evenodd':'nonzero');
        if(style.stroke&&style.stroke!=='none'){ctx.lineWidth=parseFloat(style['stroke-width'])||1;ctx.stroke(q)}
      }
      ctx.restore();
    }
    traverse(root,{},0);
    const dataRGBA=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const bits=pts(cols*rows,i=>{
      let total=0;
      for(let y=Math.floor(i/cols)*ss,j=0;j<ss;j++)for(let x=i%cols*ss,k=0;k<ss;k++)total+=dataRGBA[((y+j)*canvas.width+x+k)*4+3];
      return total>.33*ss*ss*255?1:0;
    }).join('');
    if(!bits.includes('1')||!bits.includes('0'))throw Error('Use a bold logo on a transparent background.');
    return bits;
  }
  function edit(){
    if(!m){notify('Choose a frame shape before adding accessories.');return}
    const draft={...defaults,...p.mods};
    const options=(o,value)=>Object.entries(o).map(([k,v])=>'<option value="'+k+'"'+(String(value)===k?' selected':'')+'>'+v+'</option>').join('');
    const select=(id,label,o)=>'<label>'+label+'<select id="mod-'+id+'">'+options(o,draft[id])+'</select></label>';
    dialog('Accessories',
      '<section id="ffmods">'+
      '<div class="mRow">'+select('face','Clip-on front',faceNames)+
      '<label>Accent color<input type="color" id="mod-color" aria-label="Accessory color"></label></div>'+
      '<div id="mod-facebox">'+select('slip','Total clip allowance',Object.fromEntries(pts(11,i=>[i/20,(i/20).toFixed(2)+' mm'])))+
      '<p id="mod-frontnote" class="small"></p></div>'+
      '<div class="mRow">'+select('mark','Temple plaques',marks)+select('relief','Detail', {up:'Embossed',down:'Engraved'})+'</div>'+
      '<div id="mod-markbox"><label id="mod-type">Up to 7 characters<input id="mod-letters" autocomplete="off" maxlength="7" aria-label="Plaque text"></label>'+
      '<label id="mod-art">Monochrome artwork<input type="file" id="mod-svg" accept=".svg,image/svg+xml"></label>'+
      '<div id="mod-preview" role="img" aria-label="Plaque relief preview"></div><p class="small" id="mod-marknote"></p></div>'+
      '<div class="mRow">'+select('pads','Nose pads',{0:'None',1:'1 mm',1.5:'1.5 mm',2:'2 mm',2.5:'2.5 mm',3:'3 mm',3.5:'3.5 mm'})+select('tips','Temple ends',tipNames)+'</div>'+
      '<p class="small" id="mod-note"></p><p id="mod-error" role="alert" hidden></p></section>',
      [['Remove all',()=>{change({...p,mods:null})}],['Cancel'],['Apply',()=>{
        try{
          const mods=validate(read()),q={...p,mods},bad=issues(q);
          if(bad.length)throw Error(bad.join(' '));
          change(q);
        }catch(e){report(e.message);return false}
      },'action']]);
    const id=k=>$('mod-'+k),check=$('actions').lastElementChild;
    id('color').value=draft.color;id('letters').value=draft.lettering;
    function read(){
      for(const k of ['face','color','mark','relief','tips'])draft[k]=id(k).value;
      for(const k of ['pads','slip'])draft[k]=Number(id(k).value);
      draft.lettering=id('letters').value.toUpperCase();
      return {...draft,lettering:draft.mark==='type'?draft.lettering:draft.lettering.replace(/[^A-Z0-9 .-]/g,'').slice(0,7),bitmap:draft.mark==='art'?draft.bitmap:null};
    }
    function report(msg){
      id('error').textContent=msg;id('error').hidden=!msg;check.disabled=!!msg;
    }
    function refresh(){
      const a=read(),hasFace=a.face!=='off',hasBadge=a.mark!=='off';
      id('facebox').hidden=!hasFace;id('markbox').hidden=!hasBadge;
      id('relief').disabled=!hasBadge;id('type').hidden=a.mark!=='type';id('art').hidden=a.mark!=='art';
      id('frontnote').textContent=a.face==='sun'?'Includes two sliding top clips and a recessed seat for lab-cut inserts. No lenses, fastening or UV protection are included.':'Two clips slide over the top rims. Check retention on a test print. Allow for thin grip shims.';
      id('marknote').textContent=(a.mark==='art'?'Plain SVG paths on a transparent background are sampled at 43 × 9 pixels. ':'')+'21.68 × 5.36 mm badge with 0.6 mm relief. Inspect fine details in the slicer.';
      const b=pixels(a);
      id('preview').innerHTML='<svg viewBox="-1 -1 45 11" aria-hidden="true"><rect x="-1" y="-1" width="45" height="11" fill="'+a.color+'"/><path fill="'+(a.relief==='up'?'white':'black')+'" opacity=".95" d="'+[...(b||'')].map((v,i)=>v==='1'?'M'+(i%cols)+' '+Math.floor(i/cols)+'h1v1h-1z':'').join('')+'"/></svg>';
      let count=(hasFace?3:0)+(hasBadge?2:0)+(a.pads?2:0)+(a.tips!=='off'?2:0);
      id('note').textContent=count?count+' separate printable parts. '+(a.pads||hasBadge||a.tips!=='off'?'Plaques, cushions, eyelets and pads require compatible adhesive. ':'')+'Remove before folding. Check fit and retention.':'Choose an accessory to include separate parts in the print kit.';
      let msg=issues({...p,mods:a}).join(' ');
      if(a.mark==='art'&&!a.bitmap)msg='Choose an SVG logo to sample.';
      if(a.mark==='type'&&(!a.lettering.trim()||!/^[A-Z0-9 .-]{1,7}$/.test(a.lettering)))msg='Use letters A–Z, numbers, spaces, periods or hyphens.';
      report(msg);
    }
    for(const k of ['face','slip','color','mark','relief','letters','pads','tips'])id(k).oninput=refresh;
    id('svg').onchange=async e=>{
      const f=e.target.files?.[0],input=e.target;if(!f)return;
      try{
        if(f.size>131072)throw Error('Choose a logo smaller than 128 KB.');
        const raw=await f.text();
        if(!input.isConnected)return;
        draft.bitmap=sample(raw);refresh();
      }catch(e){draft.bitmap=null;refresh();report(e.message)}
      input.value='';
    };
    refresh();
  }
  return {validate,issues,parts,notes,edit};
})();
function validateMods(raw){return ffMods.validate(raw)}
function modularIssues(p){return ffMods.issues(p)}
function modularParts(p,m,parts){return ffMods.parts(p,m,parts)}
function modularHelp(p){return ffMods.notes(p)}
function modularDialog(){ffMods.edit()}
