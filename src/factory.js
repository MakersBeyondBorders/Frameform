// Manufacturing and operator verification. All geometry is in mm. The CAD
// files retain nominal dimensions. Only the nested 3MF plates use calibration.
const fabrication = (() => {
 const id='green-shoe.frameform.factory.v2';
 const version='Frameform v2.3.0';
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const numeric=(x,d=2)=>Number(x.toFixed(d));
 const xmlNum=x=>String(numeric(x,9));
 const factoryColor=k=>/^#[0-9a-f]{6}$/i.test(partColor(k))?partColor(k).toUpperCase():'#808080';
 const label=k=>({left:'Left temple',right:'Right temple',front:'Frame front'})[k]||k.replace(/-/g,' ').replace(/^./,c=>c.toUpperCase());
 const polymer=['PLA','PETG','Nylon','PP','TPU','Other'];
 const machines={'Compact 180':[180,180,180],'Standard 220':[220,220,250],'Cube 256':[256,256,256],'Large 320':[320,320,340]};
 const settings={
  x:['Bed width (mm)',40,2000,220], y:['Bed depth (mm)',40,2000,220],z:['Max height (mm)',5,2000,250],
  nozzle:['Nozzle (mm)',0.1,2,0.4],layer:['Layer (mm)',0.03,1,0.2],angle:['Overhang limit (°)',10,85,45],
  shrink:['Shrinkage (%)',-5,5,0],edge:['Edge margin (mm)',0,50,5],gap:['Part gap (mm)',0.5,50,5],
  flow:['Average flow (mm³/s)',0.01,500,4],loss:['Extra material (%)',0,500,10],delay:['Overhead (min/plate)',0,600,5]
 };
 const checks=['Printed dimensions','Tab fit and retention','Hinge cycling','Temple flex','Lens retention','Heat exposure','Moisture and sweat','Finish and comfort','Material suitability','Second printer repeatability','Optician review','Applicable standards review'];
 const states=['Untested','Pass','Fail','N/A'];
 let memory=Object.create(null);
 function read(key){
  if(memory[key])return memory[key];
  try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
 }
 function write(key,value){
  memory[key]=value;
  try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}
 }
 function config(){
  const v=read(id), s={material:polymer.includes(v.material)?v.material:'PLA'};
  for(const [k,[,lo,hi,d]] of Object.entries(settings))s[k]=Number.isFinite(v[k])&&v[k]>=lo&&v[k]<=hi?v[k]:d;
  return s;
 }
 function mark(s){
  // UI revisions preserve existing physical test records for unchanged geometry.
  const raw=JSON.stringify(['Frameform v2.1.0',JSON.parse(projectJSON()).design,s,rate]);
  let r=2166136261,t=536870911;
  for(let i=0;i<raw.length;i++){r=Math.imul(r^raw.charCodeAt(i),16777619);t=Math.imul(t^raw.charCodeAt(i),65599)}
  return (r>>>0).toString(16).padStart(8,'0')+(t>>>0).toString(16).padStart(8,'0');
 }
 function record(ref){
  const saved=read(id+'.log.'+ref);
  return {results:checks.map((_,i)=>states.includes(saved.results?.[i])?saved.results[i]:'Untested'),
   notes:typeof saved.notes==='string'?saved.notes.slice(0,1600):'',date:typeof saved.date==='string'?saved.date.slice(0,25):''};
 }
 function loops(){
  return {FRAME:m.outer,LEFT_LENS:m.lens,RIGHT_LENS:m.lensR||flip(m.lens),LEFT_TAB:m.slot,RIGHT_TAB:m.slotR||flip(m.slot)};
 }
 function dxf(){
  const outlines=loops();
  if(p.field){
    for(const side of ['left','right']){
      const e=SnapRim.eye(p,m,side),prefix=side.toUpperCase()+'_';
      const cut=(name,q)=>outlines[prefix+name]=side==='right'?flip(q):q;
      cut('POCKET',e.pocket);cut('APERTURE',e.opening);
      e.hooks.forEach((k,i)=>{cut('SLOT_'+(i+1),k.lower);cut('RECESS_'+(i+1),k.upper)});
    }
  }
  const layers=Object.entries(outlines).filter(([,a])=>a?.length);
  let a=[];
  const emit=(...words)=>a.push(...words);
  emit(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,9,'$MEASUREMENT',70,1,0,'ENDSEC',
       0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',5,'A',100,'AcDbSymbolTable',70,layers.length);
  layers.forEach(([key],i)=>emit(0,'LAYER',5,(32+i).toString(16),330,'A',100,'AcDbSymbolTableRecord',100,'AcDbLayerTableRecord',2,key,70,0,62,[7,5,3,1,1,4,6][i%7],6,'CONTINUOUS'));
  emit(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES');
  layers.forEach(([name,pts],i)=>{
    emit(0,'LWPOLYLINE',5,(80+i).toString(16),100,'AcDbEntity',8,name,100,'AcDbPolyline',90,pts.length,70,1);
    for(const [x,y] of pts)emit(10,xmlNum(x),20,xmlNum(y));
  });
  emit(0,'ENDSEC',0,'EOF','');
  return a.join('\r\n');
 }
 function validate(k,mesh){
  const info=meshInfo(mesh);
  if(!info.valid)throw Error(label(k)+' failed the mesh check. '+info.error);
  return info;
 }
 function step(assembly){
  // AP214 faceted B-reps use planar face surfaces and polygon loops. Adjacent
  // faces share the same Cartesian point records. One shell per solid.
  const fmt=n=>{const val=n.toFixed(12).replace(/0+$/,'');return val==='-0.'?'0.':val};
  const date=new Date().toISOString().slice(0,19);
  const head=`ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('Frameform faceted solids in millimetres'),'2;1');
FILE_NAME('frameform.step','${date}',('Designer'),('Green Shoe Garage'),'${version}','Frameform','');
FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));
ENDSEC;
DATA;
#1=APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#2);
#2=APPLICATION_CONTEXT('core data for automotive mechanical design processes');
#3=SHAPE_DEFINITION_REPRESENTATION(#4,#10);
#4=PRODUCT_DEFINITION_SHAPE('','',#5);
#5=PRODUCT_DEFINITION('design','',#6,#9);
#6=PRODUCT_DEFINITION_FORMATION('','',#7);
#7=PRODUCT('Frameform','Assembled frame','',(#8));
#8=PRODUCT_CONTEXT('',#2,'mechanical');
#9=PRODUCT_DEFINITION_CONTEXT('part definition',#2,'design');
#11=AXIS2_PLACEMENT_3D('',#12,#13,#14);
#12=CARTESIAN_POINT('',(0.,0.,0.));
#13=DIRECTION('',(0.,0.,1.));
#14=DIRECTION('',(1.,0.,0.));
#15=(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#19)) GLOBAL_UNIT_ASSIGNED_CONTEXT((#16,#17,#18)) REPRESENTATION_CONTEXT('3D','mm'));
#16=(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.));
#17=(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.));
#18=(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT());
#19=UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-07),#16,'distance_accuracy_value','');
#20=PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(#7));`;
  const out=[head],bodies=['#11'];
  const entity=s=>{const ref='#'+(out.length+20);out.push(ref+'='+s+';');return ref};
  const direction=a=>{const h=Math.hypot(...a);return entity("DIRECTION('',("+a.map(q=>fmt(q/h)).join(',')+"))")};
  for(const [key,mesh] of Object.entries(assembly)){
    validate(key,mesh);
    const ids=new Map();
    const points=mesh.v.map(a=>{
      const s=a.map(fmt).join(',');
      if(!ids.has(s))ids.set(s,entity("CARTESIAN_POINT('',("+s+"))"));
      return ids.get(s);
    });
    const faces=mesh.f.map(([i,j,k])=>{
      const a=mesh.v[i],b=mesh.v[j],c=mesh.v[k];
      const poly=entity("POLY_LOOP('',("+[points[i],points[j],points[k]].join(',')+"))");
      const bound=entity("FACE_OUTER_BOUND('',"+poly+",.T.)");
      const n=direction(ffAreaVector(a,b,c)),u=direction(b.map((x,d)=>x-a[d]));
      const axis=entity("AXIS2_PLACEMENT_3D('',"+[points[i],n,u].join(',')+")");
      const plane=entity("PLANE('',"+axis+")");
      return entity("FACE_SURFACE('',("+bound+"),"+plane+",.T.)");
    });
    const shell=entity("CLOSED_SHELL('',("+faces.join(',').replace(/((?:#\d+,){22})/g,'$1\n')+"))");
    bodies.push(entity("FACETED_BREP('"+key.replace(/[^\w-]/g,'_')+"',"+shell+")"));
  }
  out.push("#10=FACETED_BREP_SHAPE_REPRESENTATION('',("+bodies.join(',')+"),#15);","ENDSEC;","END-ISO-10303-21;","");
  return out.join('\n');
 }
 function mf(plate,s){
  const XML='<?xml version="1.0" encoding="UTF-8"?>';
  const palette=[...new Set(plate.map(r=>r.color))];
  const materials=palette.map(c=>'<base name="'+plate[0].stock+' '+c+'" displaycolor="'+c+'"/>').join('');
  const objects=[],items=[];
  plate.forEach((q,i)=>{
   const mesh=q.mesh,id=i+2;
   const vertices=mesh.v.map(([x,y,z])=>'<vertex x="'+xmlNum(x)+'" y="'+xmlNum(y)+'" z="'+xmlNum(z)+'"/>').join('');
   const triangles=mesh.f.map(([a,b,c])=>'<triangle v1="'+a+'" v2="'+b+'" v3="'+c+'"/>').join('');
   const props='pid="1" pindex="'+palette.indexOf(q.color)+'"';
   objects.push('<object id="'+id+'" type="model" name="'+escape(label(q.key))+'" partnumber="'+escape(q.key)+'" '+props+'><mesh><vertices>'+vertices+'</vertices><triangles>'+triangles+'</triangles></mesh></object>');
   const rot=q.rot?'0 1 0 -1 0 0 0 0 1 ':'1 0 0 0 1 0 0 0 1 ';
   const shift=[q.x+(q.rot?q.w:0),q.y,0].map(xmlNum).join(' ');
   items.push('<item objectid="'+id+'" transform="'+rot+shift+'"/>');
  });
  return storeZip({
   '[Content_Types].xml':XML+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>',
   '_rels/.rels':XML+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>',
   '3D/3dmodel.model':XML+'<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Application">'+version+'</metadata><resources><basematerials id="1">'+materials+'</basematerials>'+objects.join('')+'</resources><build>'+items.join('')+'</build></model>'
  });
 }
 // Try right-angle rotations on each plate. Bounding boxes include a user
 // selected, positive keep-away distance. Do not shrink to force a fit.
 function nest(part,s){
  const plates=[],oversize=[];
  const sorted=part.slice().sort((a,b)=>b.size[0]*b.size[1]-a.size[0]*a.size[1]);
  for(const q of sorted){
   let found=false;
   for(let i=0;!found&&i<=plates.length;i++){
     const plate=plates[i]||[];
     if(plate.length&&plate[0].stock!==q.stock)continue;
     let best=null;
     const X=[s.edge,...plate.map(a=>a.x+a.w+s.gap)],Y=[s.edge,...plate.map(a=>a.y+a.h+s.gap)];
     for(const rot of [false,true])for(const x of X)for(const y of Y){
       const w=q.size[rot?1:0],h=q.size[rot?0:1];
       if(q.size[2]>s.z||x+w>s.x-s.edge+1e-7||y+h>s.y-s.edge+1e-7)continue;
       if(plate.some(a=>x<a.x+a.w+s.gap-1e-6&&a.x<x+w+s.gap-1e-6&&y<a.y+a.h+s.gap-1e-6&&a.y<y+h+s.gap-1e-6))continue;
       const score=(y+h)*10000+x+w;
       if(!best||best.score>score)best={rot,x,y,w,h,score};
     }
     if(best){Object.assign(q,best,{plate:i+1});plate.push(q);plates[i]=plate;found=true}
   }
   if(!found)oversize.push(label(q.key));
  }
  return {plates,oversize};
 }
 function hanging(mesh,s){
  const limit=Math.sin(s.angle*Math.PI/180);
  let area=0,bed=0;
  for(const t of mesh.f){
   const [a,b,c]=t.map(i=>mesh.v[i]),n=ffAreaVector(a,b,c);
   if(n[2]>=0)continue;
   if(Math.max(a[2],b[2],c[2])<=0.001)bed-=n[2]*.5;
   else if(-n[2]>Math.hypot(...n)*(limit+1e-7))area-=n[2]*.5;
  }
  return {area,bed};
 }
 function ligament(){
  const loops2=loops();
  let wall=Infinity;
  for(const aperture of [loops2.LEFT_LENS,loops2.RIGHT_LENS]){
   for(const other of [loops2.FRAME,loops2.LEFT_TAB,loops2.RIGHT_TAB]){
    if(!aperture||!other)continue;
    for(const [from,to] of [[aperture,other],[other,aperture]])for(const [x,y] of from)for(let j=0;j<to.length;j++){
     const a=to[j],b=to[(j+1)%to.length],dx=b[0]-a[0],dy=b[1]-a[1];
     const t=Math.min(1,Math.max(0,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));
     const d=(x-a[0]-t*dx)**2+(y-a[1]-t*dy)**2;
     if(d<wall)wall=d;
    }
   }
  }
  return Math.sqrt(wall)-(p.groove||0);
 }
 function partStock(key,s){
  const flexible=/(nose-pad|tip-cushion|liner)$/.test(key)||(p.hinge==='flexure'&&['left','right'].includes(key))||(p.hinge==='snap'&&key.endsWith('-pin'));
  return flexible?'Flexible stock':s.material;
 }
 // Fast dimensions for the preview. Print coordinates are based at zero.
 // Run the full validator and packing pass again at download time.
 function layout(solids,s=config()){
   const factor=100/(100-s.shrink);
   const parts=Object.entries(solids).map(([key,mesh])=>{
     const size=[0,0,0];
     for(const v of mesh.v)for(let i=0;i<3;i++)size[i]=Math.max(size[i],Math.fround(v[i]*factor));
     return {key,size,stock:partStock(key,s)};
   });
   return {...nest(parts,s),s};
 }
 function plan(solids,s=config()){
  const factor=100/(100-s.shrink),parts=[];
  for(const [key,raw] of Object.entries(solids)){
   const mesh=factor===1?raw:{v:raw.v.map(a=>a.map(x=>x*factor)),f:raw.f};
   const {size,volume}=validate(key,mesh);
   const overhang=hanging(mesh,s);
   const stock=partStock(key,s);
   parts.push({key,mesh,color:factoryColor(key),stock,size,volume,...overhang});
  }
  const {plates,oversize}=nest(parts,s);
  const volume=parts.reduce((x,a)=>x+a.volume,0),deposit=volume*(1+s.loss/100);
  const grams=deposit*rate.density/1000;
  const minutes=deposit/s.flow/60+s.delay*plates.length;
  const w=ligament()*factor,issues=[];
  if(p.field)issues.push('Snap-in prototype. Test a dummy blank first. The wall estimate excludes catch windows. Check each latch, the spring gap and the seat ledges separately.',...fieldWarnings(p));
  if(oversize.length)issues.push('No automatic placement for '+oversize.join(', ')+'. Use a larger bed or review the STL in your slicer.');
  if(parts.some(b=>b.stock==='Flexible stock'))issues.push('Flexible pieces are on a separate plate. Assign a suitable stock and check its own density, shrinkage and settings. Estimates use one reference spool throughout.');
  if(parts.some(b=>b.key.endsWith('-plaque'))&&s.nozzle>0.48)issues.push('The plaque design uses a 0.48 mm grid. Review the fine detail with a smaller nozzle.');
  if(w<s.nozzle*3)issues.push('The sampled rim at the groove is narrower than three nozzle diameters. Try a wider rim or shallower groove.');
  if(s.layer>=s.nozzle*.85)issues.push('Layer height is close to or above the nozzle diameter. Check your printer’s recommended range.');
  const elevated=parts.filter(q=>q.area>0.2).map(q=>label(q.key));
  if(elevated.length)issues.push('Check support and bridging in the slicer for '+elevated.join(', ')+'.');
  const low=parts.filter(q=>q.bed<Math.max(2,q.size[0]*q.size[1]*0.005)).map(q=>label(q.key));
  if(low.length)issues.push('Small first-layer contact on '+low.join(', ')+'. Check orientation or add a brim.');
  if(s.shrink!==0)issues.push('3MF scales all axes by '+numeric(factor*100,4)+'%. STL, STEP, fit gauges, DXF and drawings remain nominal. Match the compensation when testing.');
  return {s,parts,plates,oversize,grams,minutes,price:grams*rate.price/1000,w,issues,ref:mark(s),factor};
 }
 function extras(){
  const list=[['Assembly bond',1,'Temple tabs only, after dry fit']];
  if(p.mods?.tips==='ring')list.push(['Breakaway cord',1,'Supply separately, check attachment']);
  if(p.hinge==='screw')list.push(['M2 through bolt',2,'Choose length for lug stack and locknut'],['M2 locknut',2,'Check thread engagement']);
  if(p.hinge==='filament')list.push(['1.75 mm filament pivot',2,'Cut and confirm retention per hinge notes']);
  return list;
 }
 function csv(q){
  const a=[['Part','Count','Material or supply','Preview color','Plate','X mm','Y mm','Z mm','Solid grams','Overhang projection mm2','Bed contact mm2']];
  for(const b of q.parts)a.push([label(b.key),1,b.stock,b.color,b.plate||'Unplaced',...b.size.map(x=>numeric(x)),numeric(b.volume*rate.density/1000,3),numeric(b.area),numeric(b.bed)]);
  for(const e of extras())a.push([...e,...Array(8).fill('')]);
  return a.map(row=>row.map(x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n';
 }
 function drawing(){
  const L=loops(),a=L.FRAME;
  const bounds=loop=>[0,1].map(j=>[Math.min(...loop.map(z=>z[j])),Math.max(...loop.map(z=>z[j]))]);
  const [[xmin,xmax],[ymin,ymax]]=bounds(a),[[xl,xr],[yb,yt]]=bounds(L.LEFT_LENS),[[rl,rr],[rb,rt]]=bounds(L.RIGHT_LENS);
  const pt=loop=>loop.map(([x,y])=>numeric(x,4)+','+numeric(-y,4)).join(' ');
  const dim=(a,b,y,baseline,txt)=>{
   const c=(a+b)/2;
   return '<path d="M'+a+' '+baseline+' V'+(y-1)+' M'+b+' '+baseline+'V'+(y-1)+' M'+a+' '+y+'H'+b+'" stroke="#64716d" stroke-width=".2"/><text x="'+c+'" y="'+(y-1.5)+'" text-anchor="middle">'+txt+'</text>';
  };
  const width=xmax-xmin+8,height=ymax-ymin+21;
  return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Nominal front geometry" viewBox="'+[xmin-4,-ymax-11,width,height].join(' ')+'" width="'+width+'mm" height="'+height+'mm" font-family="Arial,sans-serif" font-size="3.3">'+
   Object.values(L).filter(q=>q?.length).map((q,i)=>'<polygon points="'+pt(q)+'" fill="'+(i?'white':'#e6eeec')+'" stroke="#162e2b" stroke-width=".22"/>').join('')+
   dim(xmin,xmax,-ymax-5,-ymax+3,numeric(xmax-xmin)+' mm')+
   dim(rl,rr,-ymin+6,-rb+2,'R '+numeric(rr-rl)+' × '+numeric(rt-rb))+
   dim(xl,xr,-ymin+6,-yb+2,'L '+numeric(xr-xl)+' × '+numeric(yt-yb))+
   dim(rr,xl,-ymin+6,-ymin+4,numeric(xl-rr))+'</svg>';
 }
 function assemblyDrawing(){
  // Orthographic wire silhouette of the actual meshes in exploded positions.
  const solids=getAssembly();
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  const data=Object.entries(solids).map(([key,mesh])=>{
   const side=key.startsWith('left')?1:key.startsWith('right')?-1:0;
   const pin=/pin/.test(key),arm=key==='left'||key==='right';
   const moveZ=side?(arm?32:13):0,moveY=pin?22:0;
   const uv=mesh.v.map(([x,y,z])=>{
     z-=moveZ;y+=moveY;
     const u=.86*x-.5*z,v=.2*x-.91*y+.365*z;
     x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);
     return numeric(u,3)+','+numeric(v,3);
   });
   const edges=new Map(),n=mesh.v.length;
   for(const [a,b,c] of mesh.f){
     const norm=ffAreaVector(mesh.v[a],mesh.v[b],mesh.v[c]);
     if(.455*norm[0]+.4139*norm[1]+.7826*norm[2]<=0)continue;
     for(const [i,j] of [[a,b],[b,c],[c,a]]){
      if(!edges.delete(j*n+i))edges.set(i*n+j,[i,j]);
     }
   }
   const path=Array.from(edges.values(),([i,j])=>'M'+uv[i]+'L'+uv[j]).join('');
   return '<path d="'+path+'" stroke="'+factoryColor(key)+'" stroke-width=".58"/><path d="'+path+'" stroke="#162e2b" stroke-width=".17"/>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Exploded assembly" viewBox="'+[x0-4,y0-4,x1-x0+8,y1-y0+8].join(' ')+'" fill="none" stroke-linecap="round">'+data+'</svg>';
 }
 function plateSVG(q,plate){
  const {x,y,edge}=q.s;
  const paths=plate.map(t=>{
   const name=label(t.key);
   const font=Math.min(7,t.h*.6,t.w/(name.length*.6));
   return '<g><title>'+escape(name)+'</title><rect x="'+t.x+'" y="'+(y-t.y-t.h)+'" width="'+t.w+'" height="'+t.h+'" rx=".5" fill="'+t.color+'" fill-opacity=".22" stroke="'+t.color+'" stroke-width=".65"/>'+
     (font>=3?'<text x="'+(t.x+t.w/2)+'" y="'+(y-t.y-t.h/2)+'" font-size="'+font+'" dominant-baseline="middle" text-anchor="middle" fill="#1e2a25">'+escape(name)+'</text>':'')+'</g>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Part footprints on the bed" viewBox="-2 -2 '+(x+4)+' '+(y+4)+'"><rect width="'+x+'" height="'+y+'" fill="#f8f8f6" stroke="#99a29c"/><rect x="'+edge+'" y="'+edge+'" width="'+Math.max(0,x-2*edge)+'" height="'+Math.max(0,y-2*edge)+'" fill="none" stroke="#afb6b0" stroke-dasharray="3 3" stroke-width=".6"/>'+paths+'</svg>';
 }
 function duration(q){const min=Math.ceil(q.minutes);return (min>=60?Math.floor(min/60)+' h ':'')+(min%60)+' min'}
 function testStatus(log){
  const checked=log.results.filter(r=>r==='Pass'||r==='Fail').length;
  return checked+' of '+checks.length+' evaluated · '+log.results.filter(r=>r==='Fail').length+' failed';
 }
 function report(q,includeLog=false){
  const s=q.s,r=includeLog?record(q.ref):{results:checks.map(()=>"Untested"),notes:"",date:""};
  const printView=q.oversize.length?'No complete plate set':q.plates.length+' plate'+(q.plates.length===1?'':'s');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(p.name)} · Frameform build sheet</title>
  <style>
  *{box-sizing:border-box}body{font:15px/1.45 Arial,sans-serif;overflow-wrap:anywhere;color:#243732;margin:auto;max-width:870px;padding:24px}header{border-bottom:2px solid #213a32;padding-bottom:7px;display:flex;justify-content:space-between;font-weight:bold;gap:18px;flex-wrap:wrap}
  h1{font-size:26px;letter-spacing:-1px;margin:14px 0 4px}h2{font-size:18px;margin:15px 0 5px;break-after:avoid}p{margin:5px 0 9px}small,footer{font-size:13px;color:#53695f}
  svg{display:block;max-width:100%;margin:auto;height:auto}table{border-collapse:collapse;width:100%;font-size:14px;font-variant-numeric:tabular-nums}tr{break-inside:avoid}td,th{padding:6px;text-align:left;border-bottom:1px solid #b4c3bd}th{background:#edf2f0}
  .figure{break-inside:avoid;margin:10px auto}.figure svg{max-height:78mm}.small{font-size:13px}section+section{margin-top:25px;break-before:page}
  .alert{border-left:3px solid #cf4b20;padding:5px 12px;margin:10px 0}.notes{white-space:pre-wrap;min-height:25mm;border:1px solid #aabbb4;padding:10px}.plates{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.plates svg{max-height:42mm}
  @media(max-width:540px){body{padding:12px}table{font-size:11px}td,th{padding:3px}}
  @media print{@page{margin:13mm}body{padding:0;font-size:10pt}table,.small,footer,small{font-size:9pt}td,th{padding:3pt}h1{font-size:17pt}h2{font-size:13pt}section+section{margin-top:0}.instructions{display:none}}
  </style></head><body><section><header><span>Green Shoe Garage · ${version}</span><span>Build ${q.ref}</span></header>
  <h1>${escape(p.name)}</h1><p class="instructions">Use the browser’s Print command to save this report as PDF.</p>
  <p>${escape(p.shape)} · ${escape(p.hinge||'fixed')} · ${new Date().toISOString().slice(0,10)} UTC</p>
  <h2>Nominal profile · mm</h2><div class="figure">${drawing()}</div>
  <p class="small">The flat pattern shows the total outline width, nominal lens outlines and the bridge. Left and right follow the wearer. Use the labeled dimensions. This drawing is not a lens template.</p>
  <p>Rim ${p.rim} mm · Front depth ${p.depth} mm · Groove ${p.groove} mm · Tab clearance ${p.gap} mm per side</p>
  <h2>Bill of materials · ${escape(s.material)}</h2>
  <table><thead><tr><th>Part · one each</th><th>Plate</th><th>Size on plate before rotation (mm)</th><th>Solid g</th></tr></thead><tbody>
  ${q.parts.map(t=>'<tr><td>'+escape(label(t.key))+' · '+t.color+' · '+escape(t.stock)+'</td><td>'+(t.plate||'—')+'</td><td>'+t.size.map(n=>numeric(n)).join(' × ')+'</td><td>'+numeric(t.volume*rate.density/1000,3)+'</td></tr>').join('')}
  </tbody></table><p>${extras().map(([key,count])=>count+' × '+escape(key)).join(' · ')}</p>
  <h2>Print budget</h2><p>${printView} · ${q.grams.toFixed(1)} g · $${q.price.toFixed(2)} ${q.oversize.length?'':'· about '+duration(q)}</p>
  <p class="small">Solid volume plus ${s.loss}% at ${rate.density} g/cm³ and $${rate.price}/kg. Time assumes ${s.flow} mm³/s average deposition and ${s.delay} minutes overhead per plate. Compare to actual slicer results. Hardware, labor, lenses and power are excluded.</p>
  <div class="alert">${escape(warning)}</div></section>
  <section><header><span>Assembly & print checks</span><span>${q.ref}</span></header>
  <div class="figure">${assemblyDrawing()}<p class="small">Exploded assembly · front facing the viewer · external hardware excluded</p></div>
  <h2>Fit and assembly</h2>
  <p>Print a joint sample first. Deburr rough surfaces and inspect layer bonding. Check alignment and free movement before bonding the stationary tabs to the front. Keep all adhesive away from optical surfaces.</p>
  ${p.field?'<h2>Snap-in retention</h2><div style="white-space:pre-line">'+escape(fieldSummary(p,'left')+'\n\n'+fieldSummary(p,'right')+'\n\n'+fieldInstructions(p))+'</div>':''}
  <p>${escape(hingeHelp(p))}</p>${p.mods&&typeof modularHelp==="function"?"<p>"+escape(modularHelp(p)).replaceAll("\n","<br>")+"</p>":""}
  <h2>Plate setup</h2><p>${s.x} × ${s.y} × ${s.z} mm · ${s.edge} mm edge · ${s.gap} mm spacing · ${s.nozzle} mm nozzle · ${s.layer} mm layers</p>
  ${q.oversize.length?'':'<div class="plates">'+q.plates.map((a,i)=>'<div>'+plateSVG(q,a)+'<small>Plate '+(i+1)+' · '+escape(a[0].stock)+' · bounding boxes</small></div>').join('')+'</div>'}
  <p class="small">3MF scale ${numeric(100*q.factor,4)}%. Other geometry is nominal. Confirm the material mapping, support, seam positions, bed exclusions and the first layer in the slicer. The files contain geometry rather than machine instructions.</p>
  <h2>Geometry checks</h2>
  <p>${q.parts.length} closed, oriented meshes. Estimated narrowest wall between the openings and the outer or tab boundaries, minus groove depth, is ${numeric(q.w)} mm. The flat-pattern sample omits bevels, curvature and attachments.</p>
  ${q.issues.map(t=>'<p class="alert">'+escape(t)+'</p>').join('')}
  <p class="small">Downward projected triangle area past ${s.angle}° from vertical excludes bed faces. Adjacent support and bridging are not inferred. Check individual part estimates in the BOM CSV.</p></section>
  <section><header><span>Physical acceptance record</span><span>${q.ref}</span></header><h1>${escape(p.name)}</h1>
  <p>Operator entries · ${testStatus(r)} · ${escape(r.date||'No test entries')}</p><table><thead><tr><th>Inspection</th><th>Operator result</th></tr></thead>
  <tbody>${checks.map((c,i)=>'<tr><td>'+c+'</td><td>'+r.results[i]+'</td></tr>').join('')}</tbody></table>
  <h2>Method and evidence</h2><p class="notes">${escape(r.notes||'Record tester, machine, material lot, method, acceptance limits, measured values and corrective actions.')}</p>
  <p>Reviewer _____________________________ &nbsp; Date ____________________</p><p class="alert">This log records observations only. Software does not certify mechanical performance, lens retention, optical alignment, material safety or standards compliance.</p>
  <footer>${version} · Green Shoe Garage · Print at actual size</footer></section></body></html>`;
 }
 function plateFiles(q){
  if(q.oversize.length)return {};
  return Object.fromEntries(q.plates.map((a,i)=>['plate-'+String(i+1).padStart(2,'0')+'.3mf',mf(a,q.s)]));
 }
 function files(solids){
  const q=plan(solids);
  const result={...plateFiles(q),'front-nominal.dxf':dxf(),'bill-of-materials.csv':csv(q),'build-sheet.html':report(q),
   'manufacturing.json':JSON.stringify({app:version,ref:q.ref,settings:q.s,rate,notes:q.issues,parts:q.parts.map(({mesh,...row})=>row)},null,2)};
  if(q.oversize.length)result['NO-3MF.txt']=q.issues.join('\n');
  return result;
 }
 function panel(){
  if(!m){notify('Choose a frame shape before configuring a build.');return}
  let solids,q;
  try{solids=getSolids();q=plan(solids)}
  catch(e){problem('Manufacturing check',e.message+' Review your dimensions and try again.');return}
  let s=q.s,log=record(q.ref);
  const field=(k,value)=>{
   const [name,min,max]=settings[k];
   return '<label>'+name+'<input id="fab-'+k+'" type="number" inputmode="decimal" required min="'+min+'" max="'+max+'" step="any" value="'+value+'"></label>';
  };
  const option=(a,b)=>'<option'+(a===b?' selected':'')+'>'+escape(a)+'</option>';
  const tabs=['Build','Printer','Test log'];
  const html=`<div class="ffFab" id="fab">
  <nav aria-label="Manufacturing sections">${tabs.map((t,i)=>'<button type="button" data-section="'+i+'" aria-pressed="'+(!i)+'">'+t+'</button>').join('')}</nav>
  <div class="ffFabError" id="fabIssue" role="alert" hidden></div>
  <section id="fabSec0"></section>
  <section id="fabSec1" hidden>
   <form id="fabForm">
    <div class="ffFabGrid">
     <label>Bed preset<select id="fabPreset"><option>Custom</option>${Object.keys(machines).map(k=>option(k,machines[k].join()===[s.x,s.y,s.z].join()?k:null)).join('')}</select></label>
     <label>Material<select id="fabMat">${polymer.map(a=>option(a,s.material)).join('')}</select></label>
    </div>
    <div class="ffFabGrid">${['x','y','z','nozzle','layer','angle','edge','gap'].map(k=>field(k,s[k])).join('')}</div>
    <p class="small">Use rectangular build dimensions in millimeters. Margin is measured from each edge. The overhang limit is measured from vertical.</p>
    <h3>Cost and time assumptions</h3>
    <div class="ffFabGrid"><label>Price (USD/kg)<input id="fab-price" type="number" min="0" max="9999" required step="any" inputmode="decimal" value="${rate.price}"></label>
    <label>Density (g/cm³)<input id="fab-density" type="number" min=".1" max="20" required step="any" inputmode="decimal" value="${rate.density}"></label>
    ${['flow','loss','delay','shrink'].map(k=>field(k,s[k])).join('')}</div>
    <p class="small">Enter the density and price from your spool. Use measured values for flow and shrinkage. If a 100 mm test measures 99.6 mm, enter 0.4% shrinkage. Compensation applies to every axis of 3MF only.</p>
    <button class="action" type="submit">Apply settings</button>
   </form>
  </section>
  <section id="fabSec2" hidden></section>
  <div id="fabStatus" role="status"></div>
  </div>`;
  dialog('Manufacturing',html);
  const issue=msg=>{$('fabIssue').textContent=msg;$('fabIssue').hidden=!msg;if(msg)$('fabIssue').scrollIntoView({block:'nearest'})};
  const status=t=>$('fabStatus').textContent=t;
  const nav=Array.from($('fab').querySelectorAll('nav button'));
  let dirty=false;
  function choose(i){
   if(dirty&&i!==1){if(!apply())return}
   issue('');status('');
   nav.forEach((b,j)=>{b.setAttribute('aria-pressed',i===j);$('fabSec'+j).hidden=i!==j});
   $('dialog').scrollTop=0;
  }
  nav.forEach((b,i)=>b.onclick=()=>choose(i));
  $('fabPreset').onchange=()=>{
    const preset=machines[$('fabPreset').value];
    if(preset)['x','y','z'].forEach((k,i)=>$('fab-'+k).value=preset[i]);
    dirty=true;
  };
  $('fabForm').oninput=e=>{
    dirty=true;
    if(['fab-x','fab-y','fab-z'].includes(e.target.id))$('fabPreset').value='Custom';
    status('Apply settings or switch sections to save. Closing discards unapplied changes.');
  };
  function apply(){
   if(!$('fabForm').reportValidity())return false;
   const next={material:$('fabMat').value};
   for(const k of Object.keys(settings))next[k]=$('fab-'+k).valueAsNumber;
   const newRate={price:$('fab-price').valueAsNumber,density:$('fab-density').valueAsNumber};
   if(!validRate(newRate)){issue('Check price and density.');return false}
   const old=rate;
   try{rate=newRate;q=plan(solids,next)}
   catch(e){rate=old;issue(e.message);return false}
   s=next;dirty=false;log=record(q.ref);updateStats();
   const saved=write(id,s)&&write(costKey,rate);
   if(p.field)updateFieldDownloads();
   drawBuild();drawLog();
   if(!saved)notify('Printer settings are available for this session only.');
   return true;
  }
  $('fabForm').onsubmit=e=>{e.preventDefault();if(apply()){choose(0);status('Settings applied.')}};
  function download(kind){
   issue('');status('');
   try{
    let data,ext,mime;
    switch(kind){
     case 'plate':{
      if(q.oversize.length)throw Error(q.issues[0]);
      const plates=plateFiles(q);
      if(q.plates.length===1){data=Object.values(plates)[0];ext='.3mf';mime='model/3mf'}
      else{data=storeZip(plates);ext='-plates.zip';mime='application/zip'}
      break;
     }
     case 'step':data=step(getAssembly());ext='-assembled.step';mime='model/step';break;
     case 'dxf':data=dxf();ext='-nominal.dxf';mime='image/vnd.dxf';break;
     case 'bom':data=csv(q);ext='-BOM.csv';mime='text/csv;charset=utf-8';break;
     case 'sheet':data=report(q);ext='-build-sheet.html';mime='text/html;charset=utf-8';break;
     case 'record':data=report(q,true);ext='-test-record.html';mime='text/html;charset=utf-8';break;
     default:return;
    }
    saveFile(baseName()+ext,data,mime);status('Download started · '+baseName()+ext);
   }catch(e){issue('Export stopped. '+e.message)}
  }
  function drawBuild(){
   const plates=q.plates.length;
   $('fabSec0').innerHTML=`
    <div class="fabSummary"><strong>${q.grams.toFixed(1)} g · $${q.price.toFixed(2)} ${q.oversize.length?'':'· '+duration(q)}</strong>
    <span>${escape(s.material)} · ${s.nozzle} mm nozzle · ${s.layer} mm layers</span></div>
    <p class="small">Estimate includes ${s.loss}% extra material. Confirm time, support, color assignments and placement in your slicer.</p>
    ${q.oversize.length?'':'<div class="fabBeds">'+q.plates.map((a,i)=>'<figure>'+plateSVG(q,a)+'<figcaption>Plate '+(i+1)+' · '+s.x+' × '+s.y+' mm<br>'+escape(a[0].stock)+'</figcaption></figure>').join('')+'</div><button class="action" id="fabPlate"><i>'+icon('download')+'</i>'+(plates===1?'Download 3MF':'Download '+plates+' plates · ZIP')+'</button>'}
    ${q.issues.map(i=>'<p class="notice">'+escape(i)+'</p>').join('')}
    <details><summary>Mesh and wall checks</summary>
    <p class="small">${q.parts.length} closed, oriented parts. Sampled rim wall ${numeric(q.w)} mm, about ${numeric(q.w/s.nozzle,1)} nozzle widths. This flat analysis subtracts the groove from aperture-to-boundary distances. It omits bevels, wrap and accessories.</p>
    <table><thead><tr><th>Part</th><th>Bed mm²</th><th>Overhang mm²</th></tr></thead><tbody>${q.parts.map(a=>'<tr><td>'+escape(label(a.key))+'</td><td>'+numeric(a.bed,1)+'</td><td>'+numeric(a.area,1)+'</td></tr>').join('')}</tbody></table>
    <p class="small">Bed contact uses coplanar faces. Overhang is downward projected area beyond ${s.angle}° from vertical, excluding bed faces. Bridges and supporting geometry need slicer review.</p>
    </details>
    <h3>Engineering exports</h3>
    <div class="ffFabGrid fabDownloads">
     <button class="bordered" id="fabStep">STEP assembly</button><button class="bordered" id="fabDxf">DXF outline</button>
     <button class="bordered" id="fabSheet">Build sheet</button><button class="bordered" id="fabBom">Parts CSV</button>
    </div><p class="small">STEP uses faceted solids in assembled position. DXF uses the nominal flat pattern. Open the HTML build sheet to print or save as PDF. Use Test log for a copy with your results.</p>`;
   for(const kind of ['plate','step','dxf','sheet','bom']){
    const b=$('fab'+kind[0].toUpperCase()+kind.slice(1));if(b)b.onclick=()=>download(kind);
   }
  }
  function drawLog(){
   $('fabSec2').innerHTML=`
    <h3 id="fabLogState">${testStatus(log)}</h3>
    <p class="small">Record your physical tests for build ${q.ref}. Design or setup changes open a separate record. Entries are saved in this browser. These observations are not certification.</p>
    ${checks.map((k,i)=>'<label class="fabCheck">'+k+'<select data-index="'+i+'">'+states.map(a=>option(a,log.results[i])).join('')+'</select></label>').join('')}
    <label>Methods and observations<textarea rows="4" maxlength="1600" id="fabNotes" placeholder="Record machine, material lot, acceptance limits, measurements and reviewer."></textarea></label>
    <button id="fabReport" class="action">Download test record</button>
    <p class="small">Only this report includes your test notes and results. The standard print kit carries a blank checklist.</p>`;
   const update=()=>{
     log.date=new Date().toISOString();
     $('fabLogState').textContent=testStatus(log);
     const saved=write(id+'.log.'+q.ref,log);
     status(saved?'Test log saved locally.':'Test log is in memory only. Download your record before closing.');
   };
   $('fabSec2').querySelectorAll('select').forEach(b=>b.onchange=()=>{log.results[+b.dataset.index]=b.value;update()});
   $('fabNotes').value=log.notes;
   $('fabNotes').oninput=e=>{log.notes=e.target.value;update()};
   $('fabReport').onclick=()=>download('record');
  }
  drawBuild();drawLog();
 }
 function setBed(x,y,z){
  const bed={x,y,z};
  for(const [k,a] of Object.entries(bed)){
   const [name,lo,hi]=settings[k];
   if(!Number.isFinite(a)||a<lo||a>hi)throw Error(name+' must be '+lo+'–'+hi+'.');
  }
  return write(id,{...config(),...bed});
 }
 return {mf,step,dxf,plan,config,files,panel,report,csv,layout,plateFiles,machines,setBed};
})();
function factoryDialog(){fabrication.panel()}
function factoryFiles(solids){return fabrication.files(solids)}
