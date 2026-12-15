// Reclaim keeps each outline in the same local coordinate system. X increases
// from nose to temple. Angles are counterclockwise here, for either eye.
const LensLab=(()=>{
  const fail=message=>{throw new Error(message)};
  const range=(x,min,max,name)=>{
    if(!Number.isFinite(x)||x<min||x>max)fail(name+' must be between '+min+' and '+max+'.');
    return x;
  };
  const round=n=>+n.toFixed(6)||0;
  const clone=q=>q.map(([x,y])=>[x,y]);
  function bounds(q){
    const xs=q.map(a=>a[0]),ys=q.map(a=>a[1]);
    const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
    return {x,y,w,h};
  }
  function ccw(q){
    let area=0;
    q.forEach(([x,y],i)=>{const a=q[(i+1)%q.length];area+=x*a[1]-y*a[0]});
    return area<0?q.slice().reverse():q;
  }
  function normalize(q){
    const {x,y,h}=bounds(q);
    return ccw(q.map(([u,v])=>[round(u-x),round(v-y-h/2)]));
  }
  function checkLoop(q){
    if(!Array.isArray(q)||q.length<16||q.length>200)fail('Each lens needs 16–200 contour points.');
    q=q.map(a=>{
      if(!Array.isArray(a)||a.length!==2||!a.every(x=>Number.isFinite(x)&&Math.abs(x)<100))fail('Invalid lens coordinates.');
      return a.slice();
    });
    const {x,y,w,h}=bounds(q);
    if(Math.abs(x)>1e-4||Math.abs(y+h/2)>1e-4)fail('The contour origin is invalid.');
    if(w<42-1e-5||w>60+1e-5||h<30-1e-5||h>50+1e-5)fail('Set the final width to 42–60 mm and height to 30–50 mm.');
    let sum=0,area=0;
    for(let i=0;i<q.length;i++){
      const a=q[i],b=q[(i+1)%q.length],c=q[(i+2)%q.length];
      const s=distance(a,b),t=distance(b,c);
      if(s<.08||s>10)fail('The outline has uneven edges. Refit the curve and check its size.');
      const cross=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
      const turn=Math.atan2(cross,(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]));
      if(turn< -1e-5||turn>.94||turn>.41*(s+t))fail('The curve turns inward or too sharply. Undo this change or use Refit curve.');
      sum+=turn;area+=a[0]*b[1]-a[1]*b[0];
    }
    if(Math.abs(sum-2*Math.PI)>.001||area<1.12*w*h)fail('Use a simple convex curve without narrow corners or crossing edges.');
    return q;
  }
  function validate(t){
    if(t==null)return null;
    if(typeof t!=='object'||Array.isArray(t))fail('Invalid lens project.');
    const out={left:checkLoop(t.left),right:checkLoop(t.right),linked:t.linked===true,meta:{}};
    for(const side of ['left','right']){
      const v=t.meta?.[side]||{},note=v.reference??'';
      if(typeof note!=='string'||note.length>80||/[<>\x00-\x1f]/.test(note))fail('Shorten the lens reference or remove angle brackets.');
      const data={thickness:range(v.thickness??0,0,20,'Edge thickness'),rotation:range(v.rotation??0,-180,180,'Rotation'),
        offset:range(v.offset??0,-1,1,'Radial allowance'),reference:note};
      if(v.knots!=null){
        if(!Array.isArray(v.knots)||v.knots.length<6||v.knots.length>32)fail('Invalid number of curve controls.');
        data.knots=v.knots.map(a=>{
          if(!Array.isArray(a)||a.length!==2||!a.every(x=>Number.isFinite(x)&&Math.abs(x)<=100))fail('Invalid curve controls.');
          return a.slice();
        });
      }
      out.meta[side]=data;
    }
    if(out.linked&&JSON.stringify(out.left)!==JSON.stringify(out.right))fail('Linked outlines must match.');
    return out;
  }
  // Each span of the periodic cubic spline converted to a cubic Bézier.
  // Smoothness at the closing seam matches the other joins.
  function curve(q){
    const n=q.length,steps=Math.floor(144/n),res=[];
    q.forEach((a,i)=>{
      const b=q[(i+1)%n],c=q[(i+2)%n],d=q[(i+3)%n];
      const s=[0,1].map(j=>(a[j]+4*b[j]+c[j])/6),e=[0,1].map(j=>(b[j]+4*c[j]+d[j])/6);
      const f=mixPt(b,c,1/3),g=mixPt(b,c,2/3);
      for(let k=0;k<steps;k++){
        const t=k/steps,u=1-t;
        res.push([0,1].map(j=>u**3*s[j]+3*u*u*t*f[j]+3*u*t*t*g[j]+t**3*e[j]));
      }
    });
    return res;
  }
  function fit(q,n=18){
    const poly=hull(q),box=bounds(q);
    if(poly.length<4||box.w<1||box.h<1||!Number.isFinite(box.w+box.h))fail('Select a closed, convex outline with a measurable area.');
    const per=poly.reduce((a,pt,i)=>a+distance(pt,poly[(i+1)%poly.length]),0);
    const pts=resample(poly,per/(n-.1));
    const b=bounds(curve(pts));
    return pts.map(([x,y])=>[box.x+box.w*(x-b.x)/b.w,box.y+box.h*(y-b.y)/b.h]);
  }
  function rotate(q,degrees){
    const theta=Math.PI*degrees/180,C=Math.cos(theta),S=Math.sin(theta),b=bounds(q);
    const cx=b.x+b.w/2,cy=b.y+b.h/2;
    return q.map(([x,y])=>[cx+C*(x-cx)-S*(y-cy),cy+S*(x-cx)+C*(y-cy)]);
  }
  function radial(q,d){
    if(!d)return q;
    const shifted=offsetLoop(q,d);
    for(let i=0;i<q.length;i++){
      const j=(i+1)%q.length;
      if(!shifted[i].every(Number.isFinite)||(q[j][0]-q[i][0])*(shifted[j][0]-shifted[i][0])+
        (q[j][1]-q[i][1])*(shifted[j][1]-shifted[i][1])<=0)fail('The allowance collapses a corner. Reduce it or smooth the shape.');
    }
    return shifted;
  }
  // Solve inverse projective mapping from the reference rectangle to the photograph.
  function projective(q){
    for(let i=0;i<4;i++){
      const [a,b,c]=[0,1,2].map(j=>q[(i+j)%4]);
      if((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])<60)fail('Mark the four corners clockwise, beginning at the upper left.');
    }
    const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q;
    const a=x1-x2,b=x3-x2,c=x0-x1+x2-x3,d=y1-y2,e=y3-y2,f=y0-y1+y2-y3;
    const g=(c*e-b*f)/(a*e-b*d),h=(a*f-c*d)/(a*e-b*d);
    return (u,v)=>{
      const z=1+g*u+h*v;
      return [((x1-x0+g*x1)*u+(x3-x0+h*x3)*v+x0)/z,((y1-y0+g*y1)*u+(y3-y0+h*y3)*v+y0)/z];
    };
  }
  function rectify(image,marks,width,height){
    if(width/height>4||height/width>4)fail('Use a reference rectangle with a less extreme aspect ratio.');
    const map=projective(marks),s=1300/Math.max(width,height);
    const c=document.createElement('canvas');
    c.width=Math.round(width*s);c.height=Math.round(height*s);
    const ctx=c.getContext('2d'),out=ctx.createImageData(c.width,c.height);
    const src=image.getContext('2d').getImageData(0,0,image.width,image.height);
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
      const [u,v]=map((x+.5)/c.width,(y+.5)/c.height);
      const i=4*(y*c.width+x),j=4*(Math.min(image.height-1,Math.max(0,Math.floor(v)))*image.width+Math.min(image.width-1,Math.max(0,Math.floor(u))));
      for(let k=0;k<4;k++)out.data[i+k]=src.data[j+k];
    }
    return {image:c,scale:s,finish:()=>ctx.putImageData(out,0,0)};
  }
  // Sample high-contrast transitions along radial rays, then reject outliers.
  function edges(src,center,scale){
    const {width:w,height:h,data}=src;
    const at=(x,y)=>{const i=(y*w+x)*4;return .299*data[i]+.587*data[i+1]+.114*data[i+2]};
    const found=[];
    for(let i=0;i<100;i++){
      const theta=i*Math.PI/50,u=Math.cos(theta),v=Math.sin(theta);
      let best=0,point=null;
      const gradients=[];
      const r0=Math.ceil(9*scale),r1=Math.min(Math.floor(36*scale),w+h);
      for(let r=r0;r<=r1;r++){
        const x=Math.round(center[0]+u*r),y=Math.round(center[1]+v*r);
        if(x<2||y<2||x>=w-2||y>=h-2)break;
        const score=Math.max(Math.abs(at(x+1,y)-at(x-1,y)),Math.abs(at(x,y+1)-at(x,y-1)),
          Math.abs(at(x+2,y)-at(x-2,y)),Math.abs(at(x,y+2)-at(x,y-2)));
        gradients.push([x,y,r,score]);
        if(score>best){best=score;point=[x,y,r]}
      }
      // Average both flanks of a pen stroke. A first-hit edge detector
      // systematically shrinks the resulting opening by the stroke width.
      if(best>=24){
        const near=gradients.filter(a=>a[3]>=.72*best&&Math.abs(a[2]-point[2])<=Math.max(3,.9*scale));
        const R=near.reduce((s,a)=>s+a[2],0)/near.length;
        found.push([center[0]+u*R,center[1]+v*R,R]);
      }else found.push(null);
    }
    const outline=[];
    found.forEach((a,i)=>{
      if(!a)return;
      const rs=[-3,-2,-1,1,2,3].map(k=>found[(i+k+100)%100]?.[2]).filter(Boolean).sort((a,b)=>a-b);
      if(rs.length>=3&&Math.abs(a[2]-rs[Math.floor(rs.length/2)])<scale*2.6)outline.push(a.slice(0,2));
    });
    if(outline.length<65)fail('No clear edge around the center. Use a dark outlined silhouette on white paper, or trace it manually.');
    return outline;
  }
  function dxf(text){
    const tokens=text.trim().split(/\r?\n/).map(v=>v.trim());
    if(tokens.length%2)fail('Incomplete DXF. Use one closed polyline in millimeters.');
    let mode='',count=0,units=false,closed=false,x=null;
    const out=[];
    for(let i=0;i<tokens.length;i+=2){
      const tag=+tokens[i],v=tokens[i+1];
      if(tag===9&&v==='$INSUNITS')units=true;
      if(units&&tag===70){if(![0,4].includes(+v))fail('Export the DXF in millimeters.');units=false}
      if(tag===0){
        mode=v;if(['LWPOLYLINE','POLYLINE'].includes(v))count++;
        if(['ARC','CIRCLE','SPLINE','ELLIPSE','INSERT','LINE'].includes(v))fail('Convert DXF entities to one closed polyline.');
      }
      if(['LWPOLYLINE','POLYLINE','VERTEX'].includes(mode)){
        if(tag===70&&mode!=='VERTEX')closed=!!(+v&1);
        if(tag===42&&+v!==0)fail('Flatten DXF bulge arcs to straight segments before import.');
        if(mode==='POLYLINE')continue;
        if(tag===10)x=+v;
        if(tag===20){if(x==null)fail('Incomplete DXF coordinate pair.');out.push([x,+v]);x=null}
      }
    }
    if(count!==1||out.length<4||(!closed&&distance(out[0],out.at(-1))>.01))fail('Use one closed DXF polyline.');
    return out;
  }
  function svg(text){
    if(/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text))fail('Remove XML declarations for entities or stylesheets.');
    const doc=new DOMParser().parseFromString(text,'image/svg+xml'),root=doc.documentElement;
    if(root.localName!=='svg'||doc.querySelector('parsererror,script,style,foreignObject,use,image,[transform],[style]'))fail('Use plain SVG with transforms flattened and no embedded content.');
    const paths=doc.querySelectorAll('path,polygon,polyline,rect,ellipse,circle,line');
    if(paths.length!==1)fail('Use one closed SVG path, ellipse or polygon.');
    const node=paths[0],vb=(root.getAttribute('viewBox')||'').trim().split(/[\s,]+/).map(Number);
    function units(key,index){
      const val=root.getAttribute(key);
      if(!val||vb.length!==4)return null;
      const m=/^([\d.]+)(mm|cm|in|px)?$/i.exec(val);
      if(!m||!m[2]||!vb[index])return null;
      return Number(m[1])*({mm:1,cm:10,in:25.4,px:25.4/96})[m[2].toLowerCase()]/vb[index];
    }
    const sx=units('width',2)??units('height',3)??1,sy=units('height',3)??sx;
    const q=[];
    if(['polygon','polyline'].includes(node.localName)){
      const vals=(node.getAttribute('points')||'').trim().split(/[\s,]+/).map(Number);
      for(let i=0;i<vals.length;i+=2)q.push([vals[i],vals[i+1]]);
      if(node.localName==='polyline'&&distance(q[0],q.at(-1))>.01)fail('Close the polyline before importing.');
    }else if(['circle','ellipse'].includes(node.localName)){
      const get=k=>+(node.getAttribute(k)||0);
      for(let i=0;i<128;i++)q.push([get('cx')+(get('rx')||get('r'))*Math.cos(i*Math.PI/64),get('cy')+(get('ry')||get('r'))*Math.sin(i*Math.PI/64)]);
    }else{
      const data=node.getAttribute('d')||'';
      if(/[^\s,.\d+\-eEmMLlQqCcHhVvZz]/.test(data))fail('Flatten arcs and smooth shorthand. Use SVG M, L, H, V, Q, C and Z commands.');
      const t=data.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g)||[];
      if(!/^[Mm]$/.test(t[0])||!/^z$/i.test(t.at(-1)))fail('Close the SVG path with Z.');
      t.pop();
      let i=0,cmd='',a=[0,0];
      const num=()=>{const v=Number(t[i++]);if(!Number.isFinite(v))fail('Malformed SVG path.');return v};
      while(i<t.length){
        if(q.length>4096)fail('Simplify the SVG to fewer than 4,096 points.');
        if(/^[A-Za-z]$/.test(t[i]))cmd=t[i++];
        const k=cmd.toUpperCase(),rel=k!==cmd;
        const pt=()=>[num()+(rel?a[0]:0),num()+(rel?a[1]:0)];
        if(k==='M'||k==='L'){
          if(k==='M'&&q.length)fail('Select a single SVG contour.');
          q.push(pt());cmd=rel?'l':'L';
        }else if(k==='H')q.push([num()+(rel?a[0]:0),a[1]]);
        else if(k==='V')q.push([a[0],num()+(rel?a[1]:0)]);
        else if(k==='C'||k==='Q'){
          const b=pt(),c=pt(),d=k==='C'?pt():null;
          for(let j=1;j<=16;j++){
            const u=j/16,A=mixPt(a,b,u),B=mixPt(b,c,u);
            q.push(d?mixPt(mixPt(A,B,u),mixPt(B,mixPt(c,d,u),u),u):mixPt(A,B,u));
          }
        }else fail('Use one simple SVG path.');
        a=q.at(-1);
      }
    }
    return q.map(([x,y])=>[x*sx,-y*sy]);
  }
  function vector(q){
    if(q.length<4||q.length>4096||!q.every(a=>a.every(x=>Number.isFinite(x)&&Math.abs(x)<1e6)))fail('Choose a single finite outline with 4–4,096 points.');
    const {w,h}=bounds(q);
    if(w<10||w>200||h<10||h>200)fail('Check the vector units. Import a lens outline in millimeters.');
    const poly=hull(q),area=pts=>Math.abs(pts.reduce((s,[x,y],i)=>{const a=pts[(i+1)%pts.length];return s+x*a[1]-y*a[0]},0));
    if(poly.length<4||Math.abs(area(poly)-area(q))>.003*area(poly))fail('Only simple convex lens outlines can be imported. Remove holes and concavities.');
    return normalize(q);
  }
  function exportVector(q,type){
    const {w,h}=bounds(q);
    if(type==='dxf')return ['0','SECTION','2','HEADER','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','ENTITIES','0','LWPOLYLINE','100','AcDbEntity','8','LENS','100','AcDbPolyline','90',q.length,'70','1',...q.flatMap(([x,y])=>['10',x,'20',y]),'0','ENDSEC','0','EOF',''].join('\n');
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+(w+2)+'mm" height="'+(h+2)+'mm" viewBox="-1 '+(-h/2-1)+' '+(w+2)+' '+(h+2)+'"><title>Frameform opening · nasal edge at left</title><polygon points="'+q.map(([x,y])=>x+','+(-y)).join(' ')+'" fill="none" stroke="black" stroke-width=".15"/></svg>';
  }
  return {validate,fit,curve,normalize,ccw,checkLoop,bounds,radial,rotate,projective,rectify,edges,dxf,svg,vector,exportVector,clone,range,round};
})();
function validateTrace(trace){return LensLab.validate(trace)}
function reclaimDialog(selectedEye){
 if(!m){notify('Choose a frame shape before editing its openings.');return}
 if(p.field&&!['left','right'].includes(selectedEye))selectedEye=fieldSide;
 const L=LensLab, root=$('dialog'), id=s=>$('rl'+s), err=msg=>{throw Error(msg)};
 const make=(side,q)=>{
   const v=p.trace?.meta?.[side]||{}, offset=v.offset||0;
   const raw=L.normalize(p.trace?.[side]||q);
   const basic=L.normalize(L.radial(raw,-offset));
   const knots=v.knots?L.clone(v.knots):L.fit(basic);
   const modeled=L.normalize(L.radial(L.curve(knots),offset));
   const exact=v.knots&&modeled.length===raw.length&&raw.every((a,i)=>distance(a,modeled[i])<.0005);
   // Preserve the original sampled curve until the user edits it.
   return {raw:exact?null:basic,exact:raw,knots,offset,rotation:v.rotation||0,thickness:v.thickness||0,reference:v.reference||''};
 };
 let left,right;
 try{
   left=make('left',m.lens);
   right=make('right',m.lensR?flip(m.lensR):m.lens);
 }catch(e){problem('Cannot load curve',e.message);return}
 const start={left,right};
 let state=JSON.parse(JSON.stringify(start)),side=selectedEye==='right'?'right':'left',selected=0,linked=Easy.active?Easy.paired:p.field?false:p.trace?p.trace.linked:true;
 let photo=null,drag=null,pendingImage=0,graphMap=null,undo=[],isOpen=true;
 const d=()=>state[side],other=()=>side==='left'?'right':'left';
 const copy=x=>JSON.parse(JSON.stringify(x));
 function sync(){
   if(linked){
     const {thickness,reference}=state[other()];
     state[other()]={...copy(d()),thickness,reference};
   }
 }
 function snapshot(){
   undo.push(copy({state,side,selected,linked}));
   if(undo.length>50)undo.shift();
 }
 function undoEdit(){
   if(!undo.length)return;
   ({state,side,selected,linked}=undo.pop());redraw();
 }
 const chosen=(eye=d())=>eye.raw||L.curve(eye.knots);
 function final(eye=d()){
   return eye.exact||L.normalize(L.radial(chosen(eye),eye.offset));
 }
 function read(idName,label,min,max){
   const el=id(idName);
   if(!el.value||!el.validity.valid)err(label+' must be '+min+' to '+max+' in '+el.step+' steps.');
   return L.range(+el.value,min,max,label);
 }
 const labelNum=(key,title,val,min,max,step=0.1)=>'<label>'+title+'<input type="number" inputmode="decimal" id="rl'+key+'" required min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'"></label>';
 const btn=(key,title,cls='bordered')=>'<button class="'+cls+'" type="button" id="rl'+key+'">'+title+'</button>';
 const two=(a,b)=>'<div class="rlPair">'+a+b+'</div>';
 const content='<div id="rlLab"><div class="rlTools" id="rlTabs">'+
    '<div class="rlSwitch" role="group" aria-label="Wearer’s eye">'+btn('Left','Left lens','')+btn('Right','Right lens','')+'</div>'+
    '<label class="rlMirror"><input type="checkbox" id="rlLinked">Mirror shape</label>'+
    '<span class="rlSpring"></span>'+btn('Undo','Undo')+btn('Reset','Reset eye')+'</div>'+
    '<div id="rlEditor"><div class="rlCol">'+
      '<div class="rlBoard"><canvas id="rlCanvas" aria-label="Contour control points. Use left and right brackets to select a point, and arrow keys to move it." tabindex="0"></canvas></div>'+
      '<div class="rlFoot"><span>Nose</span><b id="rlSize"></b><span>Temple</span></div>'+
      '<div class="rlTools" id="rlPoints">'+btn('Back','Previous')+'<span id="rlCurrent"></span>'+btn('Next','Next')+btn('Plus','Insert')+btn('Minus','Delete')+'</div>'+
      '<p class="small" id="rlHint">Drag a control to reshape the cubic curve. Use the arrow keys for 0.1 mm steps. The first edit fits a smooth curve to the existing outline.</p>'+
      '<div class="rlTools" id="rlImports">'+btn('Photo','Trace photo')+btn('Vector','Import SVG / DXF')+btn('Card','Scale card')+'</div>'+
      '<input hidden type="file" id="rlPhotoFile" accept="image/png,image/jpeg,image/webp"><input hidden type="file" id="rlVectorFile" accept=".svg,.dxf">'+
      '<div id="rlImageUI" hidden>'+
        '<div class="rlTools" id="rlPhotoActions">'+btn('Scale','2-point scale')+btn('Rect','4 corners')+btn('Detect','Find edge')+btn('Manual','Trace points')+'</div>'+
        '<div class="rlTools">'+btn('PhotoUndo','Undo point')+btn('PhotoFit','Fit points')+btn('PhotoUse','Use curve','action')+btn('PhotoClose','Discard photo')+'</div>'+
      '</div></div>'+
      '<div class="rlControls" id="rlConfig">'+
        '<h3>Final opening <span>mm</span></h3>'+
        two(labelNum('Width','Width',51,42,60,.01),labelNum('Height','Height',39,30,50,.01))+
        two(labelNum('Offset','Allowance',0,-1,1,.01),labelNum('Angle','Rotation °',0,-180,180,.1))+
        '<div class="rlTools">'+btn('Flip','Flip horizontally')+btn('Refit','Refit curve')+'</div>'+
        (p.field?'<p class="small">For an actual-size trace, leave allowance at zero. Ring fit adds the side gap separately. Both drawings show the nose at left.</p>':'<p class="small">Positive allowance expands the opening on each side. Both eyes are shown with the nose at left.</p>')+
        '<div '+(p.field?'hidden':'')+'><h3>Rim groove <span>both eyes · mm</span></h3>'+
        two(labelNum('Groove','Depth',p.groove,0,.8,.1),labelNum('Bevel','Center shift',p.bevel||0,-.5,.5,.1))+
        '<p class="small">Positive shift moves the V toward the front face.</p></div>'+
        '<details><summary>'+(p.field?'Reference &amp; files':'Lens record &amp; files')+'</summary><div '+(p.field?'hidden':'')+'>'+
        labelNum('Edge','Edge thickness, mm',0,0,20,.01)+'</div>'+
        '<label>Reference mark<input type="text" maxlength="80" id="rlNote" placeholder="e.g. notch at top, left eye"></label>'+
        (p.field?'<p class="small">Check edge thickness after applying the outline.</p>':'<p class="small">This note stays with the eye. Field Mode can use thickness as a starting value.</p>')+
        '<div class="rlTools">'+btn('Svg','Save SVG')+btn('Dxf','Save DXF')+'</div></details>'+
      '</div><div class="rlControls" id="rlPhotoGuide" hidden>'+
       '<h3>Photo scale <span>mm</span></h3>'+
       '<div id="rlLineSize">'+labelNum('Span','Known length',50,5,300,.1)+'</div>'+
       '<div id="rlRectSize" hidden>'+two(labelNum('Wide','Card width',90,45,300,.1),labelNum('Tall','Card height',65,35,300,.1))+'</div>'+
       '<p class="small" id="rlSteps"></p>'+
       '<p class="small">Use the printed scale card or a ruler in the same plane. Photograph one lens outline at a time. Put the nose edge on the left and the top edge up.</p>'+
       '<p class="small">For best contrast, photograph a dark tracing on white paper. Perspective correction applies only to the marked plane.</p>'+
       '<p class="small">Photos stay in this editor and are discarded when you leave it.</p>'+
      '</div></div>'+
      '<div id="rlMessage" role="status"></div>'+
      '<p class="small rlSafety">A 2D contour cannot establish edge curvature, lens retention or optical alignment. Check a single rim first and have an optician verify the fit.</p></div>';
 const actions=[['Cancel']];
 if(p.trace&&!Easy.active)actions.push(['Unlock shape',()=>{change({...p,trace:null});notify('Preset dimensions restored. Undo to recover your trace.')}]);
 actions.push([p.field?'Apply outlines':'Apply & lock',()=>{
   try{
     if(photo)err('Use the traced curve or discard the photo before applying.');
     if(root.querySelector('#rlConfig input:invalid'))err('Complete the highlighted fields or reset this eye.');
     const trace={linked,meta:{}};
     sync();
     for(const key of ['left','right']){
       const eye=state[key];
       try{trace[key]=L.checkLoop(final(eye))}catch(e){err((key==='left'?'Left':'Right')+' eye · '+e.message)}
       const {thickness,rotation,reference,offset}=eye;
       const raw=L.curve(eye.knots),{x,y,h}=L.bounds(raw);
       const knots=eye.knots.map(([u,v])=>[L.round(u-x),L.round(v-y-h/2)]);
       trace.meta[key]={thickness,rotation,reference,offset,...(!eye.raw?{knots}:{})};
     }
     const groove=read('Groove','Groove depth',0,.8),bevel=read('Bevel','Center shift',-.5,.5);
     const updated={...p,trace:validateTrace(trace),groove,bevel};
     if(Easy.active)Easy.traceEdited(updated,side);
     if(change(updated)===false)return false;
     if(p.field){fieldSide=side;updateField();if(currentPanel==='field')fieldCamera()}
     notify(Easy.active?'Outline applied. Verify the thickest edge.':p.field?sideTitle(side)+' outline applied. Check its thickness in Field.':'Custom openings locked. Check each eye with a test rim.');
   }catch(e){message(e.message,true);return false}
 },'action']);
 dialog(p.field?'Trace lens outlines':'Lens outlines',content,actions);
 if(p.field){
   // Keep the same editor and camera workflow. Lead with the source options.
   id('Lab').querySelector('.rlCol').prepend(id('Imports'));
   id('Imports').insertAdjacentHTML('afterbegin','<p class="small">Start with a photo or file, or adjust the outline below.</p>');
 }
 const canvas=id('Canvas'),ctx=canvas.getContext('2d'),host=id('Lab'),applyButton=$('actions').lastElementChild;
 function msgReset(){message('')}
 function message(s,bad=false){if(!isOpen||!id('Message'))return;id('Message').textContent=s;id('Message').classList.toggle('error',bad)}
 function point(x,y,r,color,fill='#fff'){
   ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();ctx.lineWidth=1.7;ctx.strokeStyle=color;ctx.stroke();
 }
 function line(q,stroke,width=1,fill=null,closed=true,dash=[]){
   if(q.length<2)return;
   ctx.beginPath();ctx.moveTo(...q[0]);for(const xy of q.slice(1))ctx.lineTo(...xy);
   if(closed)ctx.closePath();
   ctx.setLineDash(dash);ctx.strokeStyle=stroke;ctx.lineWidth=width;
   if(fill){ctx.fillStyle=fill;ctx.fill()}
   ctx.stroke();ctx.setLineDash([]);
 }
 function draw(){
   if(!isOpen||!host.isConnected)return;
   const w=canvas.clientWidth,h=canvas.clientHeight;
   if(w<5||h<5)return;
   const dpi=Math.min(window.devicePixelRatio||1,2);
   canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi);ctx.scale(dpi,dpi);
   if(photo){drawPhoto(w,h);return}
   const k=d().knots,q=chosen(),b=L.bounds(q);
   let visible;
   try{visible=L.radial(q,d().offset)}catch{visible=q}
   const dims=L.bounds(visible);
   const map=drag?.map||{s:Math.min((w-32)/Math.max(66,dims.w+6),(h-30)/Math.max(54,dims.h+6)),cx:b.x+b.w/2,cy:b.y+b.h/2,w,h};
   graphMap=map;
   const s=map.s,pt=([x,y])=>[w/2+(x-map.cx)*s,h/2-(y-map.cy)*s];
   for(let i=-20;i<=20;i++){
     const col=i===0?'#bcbdb6':'#dfdfda',x=w/2+5*i*s,y=h/2+5*i*s;
     line([[x,0],[x,h]],col,1,null,false);line([[0,y],[w,y]],col,1,null,false);
   }
   line(visible.map(pt),'#292923',2.5,'#fb693118');
   if(d().offset)line(q.map(pt),'#777871',1,null,true,[3,3]);
   line(k.map(pt),'#aa8e7e',1,null,true,[3,4]);
   k.forEach((a,i)=>point(...pt(a),i===selected?6.2:4.1,i===selected?'#b53708':'#514f4b',i===selected?'#ff652c':'#fff'));
   id('Size').textContent=dims.w.toFixed(2)+' × '+dims.h.toFixed(2)+' mm';
   id('Width').value=dims.w.toFixed(2);id('Height').value=dims.h.toFixed(2);
   id('Current').textContent=(selected+1)+' / '+k.length;
   let error='';
   try{L.checkLoop(final())}catch(e){error=e.message}
   message(error,!!error);
 }
 function redraw(){
   if(!isOpen||!host.isConnected)return;
   const inPhoto=!!photo;
   for(const k of ['Tabs','Config','Points','Imports','Hint'])id(k).hidden=inPhoto;
   for(const k of ['PhotoGuide','ImageUI'])id(k).hidden=!inPhoto;
   id('PhotoUse').disabled=!photo?.knots;applyButton.disabled=inPhoto;
   if(p.trace)$('actions').children[1].disabled=inPhoto;
   id('Left').setAttribute('aria-pressed',side==='left');id('Right').setAttribute('aria-pressed',side==='right');
   id('Linked').checked=linked;id('Undo').disabled=!undo.length;
   id('Minus').disabled=d().knots.length<=6;id('Plus').disabled=d().knots.length>=32;
   id('Edge').value=d().thickness;id('Note').value=d().reference;
   id('Offset').value=d().offset;id('Angle').value=d().rotation;
   draw();
 }
 function edit(fn,curveEdit=true){
   try{
     const next=copy(d());fn(next);
     if(curveEdit)next.raw=null;
     next.exact=null;
     if(!next.knots.every(a=>a.every(n=>Number.isFinite(n)&&Math.abs(n)<300)))err('Use a smaller change.');
     snapshot();state[side]=next;sync();redraw();
   }catch(e){redraw();message(e.message,true)}
 }
 function local(e){
   const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];
 }
 function unproject([x,y],map){return [map.cx+(x-map.w/2)/map.s,map.cy-(y-map.h/2)/map.s]}
 function nearest(k,a){
   let idx=0;for(let i=1;i<k.length;i++)if(distance(k[i],a)<distance(k[idx],a))idx=i;return idx;
 }
 canvas.onpointerdown=e=>{
   if(e.button!==0)return;
   canvas.focus({preventScroll:true});
   if(photo){photoDown(e);return}
   if(!graphMap)return;
   const a=unproject(local(e),graphMap),k=d().knots,i=nearest(k,a);
   if(distance(a,k[i])*graphMap.s>20)return;
   selected=i;drag={map:graphMap,start:a,orig:k[i].slice(),id:e.pointerId};
   canvas.setPointerCapture(e.pointerId);draw();
 };
 canvas.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(drag.photo){photoMove(e);return}
   const a=unproject(local(e),drag.map);
   if(!drag.moved){snapshot();drag.moved=true;d().raw=null;d().exact=null}
   d().knots[selected]=a.map((x,i)=>Math.max(-75,Math.min(95,drag.orig[i]+x-drag.start[i])));
   sync();draw();
 };
 canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=e=>{
   if(!drag||drag.id!==e.pointerId)return;drag=null;redraw();
 };
 canvas.onkeydown=e=>{
   if(photo)return;
   const step=e.shiftKey?1:.1;
   if(e.key==='['||e.key===']'){e.preventDefault();id(e.key==='['?'Back':'Next').click();return}
   if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
   e.preventDefault();edit(v=>{
     const a=v.knots[selected],j=['ArrowLeft','ArrowRight'].includes(e.key)?0:1;
     a[j]+=step*(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1);
   });
 };
 for(const k of ['Left','Right'])id(k).onclick=()=>{side=k.toLowerCase();selected=0;redraw()};
 id('Linked').onchange=()=>{snapshot();linked=id('Linked').checked;sync();redraw();message(linked?'Both openings now follow this eye. Undo restores independent shapes.':'Each eye can now be edited separately.')};
 id('Undo').onclick=undoEdit;
 id('Reset').onclick=()=>{snapshot();state[side]=copy(start[side]);selected=0;sync();redraw()};
 for(const k of ['Back','Next'])id(k).onclick=()=>{
   const n=d().knots.length;selected=(selected+n+(k==='Back'?-1:1))%n;redraw();canvas.focus({preventScroll:true});
 };
 id('Plus').onclick=()=>edit(v=>{const a=v.knots; a.splice(selected+1,0,mixPt(a[selected],a[(selected+1)%a.length],.5))});
 id('Minus').onclick=()=>{edit(v=>v.knots.splice(selected,1));selected=Math.min(selected,d().knots.length-1);redraw()};
 id('Refit').onclick=()=>{selected=0;edit(v=>{v.knots=L.fit(chosen(v),v.knots.length)})};
 id('Flip').onclick=()=>{selected=0;edit(v=>{const b=L.bounds(chosen(v));const fn=q=>q.map(([x,y])=>[b.x*2+b.w-x,y]).reverse();v.knots=fn(v.knots);if(v.raw)v.raw=fn(v.raw);v.rotation=-v.rotation},false)};
 for(const [j,key] of ['Width','Height'].entries())id(key).onchange=()=>edit(v=>{
   const to=read(key,key,j?30:42,j?50:60);
   for(let loop=0;loop<4;loop++){
     const dims=L.bounds(L.radial(chosen(v),v.offset)),span=j?dims.h:dims.w;
     const f=to/span;
     const fn=q=>q.map(a=>a.map((x,i)=>i===j?x*f:x));
     v.knots=fn(v.knots);if(v.raw)v.raw=fn(v.raw);
   }
 },false);
 id('Offset').onchange=()=>edit(v=>{v.offset=read('Offset','Allowance',-1,1)},false);
 id('Angle').onchange=()=>edit(v=>{
   const angle=read('Angle','Rotation',-180,180),delta=angle-v.rotation;
   v.knots=L.rotate(v.knots,delta);if(v.raw)v.raw=L.rotate(v.raw,delta);v.rotation=angle;
 },false);
 id('Note').onchange=()=>{snapshot();d().reference=id('Note').value;redraw()};
 id('Edge').onchange=()=>{try{const n=read('Edge','Thickness',0,20);snapshot();d().thickness=n;redraw()}catch(e){redraw();message(e.message,true)}};
 for(const key of ['Svg','Dxf'])id(key).onclick=()=>{
   try{const type=key.toLowerCase();saveFile(baseName()+'-'+side+'-opening.'+type,L.exportVector(L.checkLoop(final()),type),type==='svg'?'image/svg+xml':'application/dxf');message(key.toUpperCase()+' download started.')}
   catch(e){message(e.message,true)}
 };
 id('Vector').onclick=()=>id('VectorFile').click();
 function importKnots(knots,raw=null){
   selected=0;edit(v=>{v.knots=knots;v.raw=raw;v.rotation=0;v.offset=0},false);
 }
 id('VectorFile').onchange=async e=>{
   const f=e.target.files[0];e.target.value='';
   if(!f)return;
   const ticket=++pendingImage;
   try{
     if(f.size>512000)err('Use an SVG or DXF no larger than 500 KB.');
     const raw=await f.text();if(!isOpen||ticket!==pendingImage)return;
     const q=L.vector(/\.dxf$/i.test(f.name)?L.dxf(raw):L.svg(raw));
     let direct=false;
     try{L.checkLoop(q);direct=true}catch{}
     importKnots(L.fit(q),direct?q:null);
     if(!id('Message').textContent)message(direct?'Imported one contour. Verify the scale and nose direction.':'Fitted a smooth convex curve. Check its size and orientation.');
   }catch(e){message(e.message,true)}
 };
 id('Card').onclick=()=>{
   const card='<svg xmlns="http://www.w3.org/2000/svg" width="110mm" height="100mm" viewBox="0 0 110 100">'+
     '<rect width="110" height="100" fill="white"/><g stroke="black" stroke-width=".25" fill="none">'+
     '<rect x="10" y="15" width="90" height="65"/><path d="M30 91v-4m50 4v-4M30 89h50"/></g>'+
     '<g fill="black" font-family="sans-serif" font-size="3.3" text-anchor="middle">'+
     '<text x="55" y="6">Frameform · Nose left · Top up</text><text x="55" y="11">90 × 65 mm reference rectangle</text>'+
     '<text x="55" y="96">Print at 100% and verify 50 mm between ticks</text></g></svg>';
   saveFile('Frameform-scale-card.svg',card,'image/svg+xml');message('Print at 100% and verify the 50 mm scale bar with a ruler.');
 };
 // The photo and calibration marks live only for this modal's lifetime.
 id('Photo').onclick=()=>id('PhotoFile').click();
 id('PhotoFile').onchange=async e=>{
   const f=e.target.files[0];e.target.value='';
   if(!f)return;
   const ticket=++pendingImage;
   let url;
   try{
     if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>20*1024*1024)err('Choose a PNG, JPEG or WebP up to 20 MB.');
     url=URL.createObjectURL(f);
     const img=new Image();img.src=url;await img.decode();
     if(!isOpen||ticket!==pendingImage)return;
     const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
     const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale);
     if(c.width<120||c.height<120)err('The image is too small to trace. Try a close-up with a visible ruler.');
     const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
     photo={original:c,image:c,mode:'Scale',marks:[],samples:[],scale:0,knots:null};
     msgReset();redraw();
   }catch(e){message(e.name==='EncodingError'?'This image could not be decoded. Try a PNG or JPEG.':e.message,true)}
   finally{if(url)URL.revokeObjectURL(url)}
 };
 const toMM=([x,y])=>[x/photo.scale,-y/photo.scale];
 const toPixels=([x,y])=>[x*photo.scale,-y*photo.scale];
 function drawPhoto(w,h){
   const {mode,image,scale,marks,knots,samples}=photo;
   const s=Math.min((w-8)/image.width,(h-8)/image.height);
   const x=(w-image.width*s)/2,y=(h-image.height*s)/2;
   const pt=a=>[x+a[0]*s,y+a[1]*s];
   photo.map={x,y,s};
   ctx.drawImage(image,x,y,image.width*s,image.height*s);
   line(marks.map(pt),'#2a669a',2,null,false);
   marks.forEach((a,i)=>{
     const [u,v]=pt(a);point(u,v,4,'#075790','#fff');ctx.fillStyle='#003e74';ctx.font='bold 15px sans-serif';ctx.fillText(String(i+1),u+5,v-4);
   });
   if(samples.length){
     const pts=samples.map(pt);line(pts,'#255b98',1.5,null,false);
     for(const a of pts)point(...a,3,'#185994');
   }
   if(knots){
     const q=L.curve(knots),box=L.bounds(q);
     const screen=a=>pt(toPixels(a));
     line(q.map(screen),'#df480e',2.6,'#fe501116');
     line(knots.map(screen),'#9e370c',1,null,true,[3,3]);
     for(const a of knots)point(...screen(a),4.5,'#ab350d');
     id('Size').textContent=box.w.toFixed(2)+' × '+box.h.toFixed(2)+' mm';
   }else id('Size').textContent=scale?scale.toFixed(2)+' px/mm':mode==='Rect'?'Mark corners':'Set scale';
   for(const k of ['Scale','Rect','Detect','Manual'])id(k).setAttribute('aria-pressed',mode===k);
   for(const k of ['Detect','Manual'])id(k).disabled=!scale;
   id('RectSize').hidden=mode!=='Rect';id('LineSize').hidden=mode!=='Scale';
   id('PhotoUndo').disabled=!(marks.length||samples.length||knots);
   id('PhotoFit').disabled=samples.length<6||!!knots;
   id('PhotoUse').disabled=!knots;
   let step='';
   if(mode==='Scale')step='Set the exact length above. Tap the '+(marks.length?'second':'first')+' ruler tick. Use 4 corners instead for a tilted photograph.';
   if(mode==='Rect')step='Enter the rectangle size and tap its '+['upper left','upper right','lower right','lower left'][marks.length]+' corner. The image is cropped and straightened at the fourth tap.';
   if(mode==='Manual')step='Tap around the edge in order. Add at least six points and choose Fit points. More points help at the corners. '+samples.length+' marked.';
   if(mode==='Detect')step='Tap the center of the opening to find a high-contrast edge. Alternatively choose Trace points to mark the edge by hand.';
   if(knots)step='Check the orange contour against the edge. Drag the white handles to refine it. Use curve returns to the dimension editor.';
   id('Steps').textContent=step;
 }
 function beginPhotoMode(mode){
   if(!photo)return;
   if(['Scale','Rect'].includes(mode)){photo.image=photo.original;photo.scale=0}
   photo.mode=mode;photo.marks=[];photo.samples=[];photo.knots=null;msgReset();draw();
 }
 for(const key of ['Scale','Rect','Detect','Manual'])id(key).onclick=()=>beginPhotoMode(key);
 function photoDown(e){
   const P=photo,{map:{x,y,s}}=P;
   const u=local(e),a=[(u[0]-x)/s,(u[1]-y)/s];
   if(P.knots){
     const v=toMM(a),i=nearest(P.knots,v);
     if(distance(v,P.knots[i])*s*P.scale>21)return;
     drag={photo:true,id:e.pointerId,i};canvas.setPointerCapture(e.pointerId);return;
   }
   if(a[0]<0||a[0]>=P.image.width||a[1]<0||a[1]>=P.image.height)return;
   msgReset();
   try{
     if(P.mode==='Scale'||P.mode==='Rect'){
       P.marks.push(a);
       if(P.mode==='Scale'&&P.marks.length===2){
         const span=read('Span','Known scale',5,300),sep=distance(...P.marks);
         if(sep<20||sep/span<1)err('Choose two points farther apart or a higher resolution photo.');
         P.scale=sep/span;beginPhotoMode('Detect');
       }else if(P.mode==='Rect'&&P.marks.length===4){
         const w=read('Wide','Card width',45,300),h=read('Tall','Card height',35,300);
         const result=L.rectify(P.image,P.marks,w,h);
         result.finish();P.image=result.image;P.scale=result.scale;beginPhotoMode('Detect');
       }
     }else if(P.mode==='Detect'){
       const g=P.image.getContext('2d');
       P.knots=L.fit(L.edges(g.getImageData(0,0,P.image.width,P.image.height),a,P.scale).map(toMM));
     }else{
       if(P.samples.length>=200)err('Fit the marked points before adding more.');
       P.samples.push(a);
     }
   }catch(e){
     if(P.mode==='Scale'||P.mode==='Rect')P.marks.pop();
     message(e.message,true);
   }
   draw();
 }
 function photoMove(e){
   const {map:{x,y,s}}=photo,u=local(e);
   photo.knots[drag.i]=toMM([Math.max(0,Math.min(photo.image.width,(u[0]-x)/s)),Math.max(0,Math.min(photo.image.height,(u[1]-y)/s))]);
   draw();
 }
 id('PhotoUndo').onclick=()=>{
   if(photo.knots)photo.knots=null;
   else if(photo.samples.length)photo.samples.pop();
   else photo.marks.pop();
   msgReset();draw();
 };
 id('PhotoFit').onclick=()=>{
   try{photo.knots=L.fit(photo.samples.map(toMM));msgReset();draw()}
   catch(e){message(e.message,true)}
 };
 id('PhotoClose').onclick=()=>{photo=null;redraw()};
 id('PhotoUse').onclick=()=>{
   try{
     const knots=photo.knots,b=L.bounds(L.curve(knots));
     if(b.w<15||b.w>90||b.h<12||b.h>80)err('This outline is outside the expected size. Recheck the calibration and trace.');
     photo=null;
     importKnots(knots.map(([x,y])=>[x-b.x,y-b.y-b.h/2]));
   }catch(e){message(e.message,true)}
 };
 const observer=new ResizeObserver(()=>draw());observer.observe(canvas);
 root.addEventListener('close',()=>{
   isOpen=false;pendingImage++;observer.disconnect();photo=null;
   if(host.isConnected)host.remove();
 },{once:true});
 redraw();
}
