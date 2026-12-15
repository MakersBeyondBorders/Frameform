// Field mode reuses the main workspace, history and export paths.
let fieldSide='left',fieldView='apart';
const sideTitle=side=>side==='left'?'Left':'Right';
const fieldSingle=()=>!!(m&&p.field&&currentPanel==='field'&&fieldView!=='full'&&!measuring);
function fieldCamera(){
 if(!p.field||!m)return;
 stopPose();measuring=false;
 cam=fieldSingle()?{mode:'3D',yaw:fieldView==='apart'?2.21:3.09,pitch:fieldView==='apart'?.24:.07,zoom:1}:baseCam();
 requestDraw();
}
let fieldCache;
function fieldPose(){
 if(fieldCache?.model===m&&fieldCache.side===fieldSide&&fieldCache.view===fieldView)return fieldCache.pose;
 const e=SnapRim.eye(p,m,fieldSide),d=fieldView==='apart'?1:0;
 const move=(mesh,dz)=>({...mesh,bench:true,v:mesh.v.map(([x,y,z])=>[x-(e.x+e.b)/2*(fieldSide==='left'?1:-1),y,z+dz*d-8])});
 const a=SnapRim.sample(p,fieldSide,false).pieces,b={};
 for(const [k,u] of Object.entries(a)){
   const dz=k==='pocket'?54:k.endsWith('-retainer')?-54:k.endsWith('front-liner')?26:k.endsWith('rear-liner')?-26:0;
   b[k]=move(u,dz);
 }
 fieldCache={model:m,side:fieldSide,view:fieldView,pose:b};
 return b;
}
function fieldDialog(side=fieldSide){
 fieldSide=side;
 if($('dialog').open)$('dialog').close();
 activatePanel('field');
}
function fieldInput(d,f){
 const n={...d,field:SnapRim.validate(f),rim:6,depth:Math.max(d.depth,SnapRim.minDepth(f)),wrap:0,pad:0,split:false,groove:0,bevel:0,mods:null};
 if(n.depth>7)throw Error('That pocket needs more than 7 mm of frame depth. Try without liners, or use a different lens.');
 return n;
}
function applyFieldRecord(side,raw,contour){
 const record=FieldRecords.validate(raw);
 let trace=p.trace;
 if(contour){
   const other=side==='right'?'left':'right',q=outline(p);
   const mate=LensLab.normalize(other==='left'?q.lens:flip(q.lensR));
   let valid;
   try{valid=LensLab.checkLoop(mate)}catch{throw Error('The opposite rim needs a smooth convex profile. Choose a Wayfarer base or trace both lenses in Lens lab first.')}
   trace=validateTrace({[other]:valid,[side]:contour,linked:false,meta:{[other]:p.trace?.meta?.[other]}});
 }
 const n=fieldInput({...p,trace},{...(p.field||SnapRim.fresh()),[side]:record});
 const q=outline(n);FieldRecords.checkMark(record,LensLab.normalize(side==='left'?q.lens:flip(q.lensR)));
 if(change(n)===false)throw Error('The new shape cannot be used. Check the other eye and try again.');
 fieldView='apart';
}
function fieldWarnings(d){
 if(!d.field)return [];
 const a=[];
 for(const side of ['left','right']){
   const r=d.field[side],span=Math.max(...r.edges)-Math.min(...r.edges);
   if(r.cx!==null){
     const t=outline(d);
     try{FieldRecords.checkMark(r,LensLab.normalize(side==='left'?t.lens:flip(t.lensR)))}
     catch{a.push(sideTitle(side)+' center is outside this contour. Review the lens record.')}
   }
   if(span>.001)a.push(sideTitle(side)+' edge varies by '+Number(span.toFixed(2))+' mm. The flat pocket uses the maximum. Thin areas may move.');
 }
 return a;
}
function fieldDiagram(){
 return '<svg viewBox="0 0 304 109" role="img" aria-label="Green front pocket, blue test blank and orange retaining ring with two hooks and a latch">'+
 '<g transform="translate(1 12)"><path d="M9 11Q13 3 48 3T91 11Q98 26 86 54Q80 66 50 66T14 54Q3 26 9 11Z" fill="#0d493e"/>'+
 '<path d="M9 7Q13 0 48 0T91 7Q98 22 86 50Q80 62 50 62T14 50Q3 22 9 7Z" fill="#35836d"/>'+
 '<path d="M20 13Q27 8 49 8T80 13Q86 18 77 44Q73 54 50 54T23 44Q15 18 20 13Z" fill="white" stroke="#8dc1b5" stroke-width="4"/>'+
 '<path d="M14 17v9m2 7v9m70-18v12" stroke="#164639" stroke-width="4"/></g>'+
 '<path d="M117 23Q120 17 153 17T190 23Q196 29 187 54Q181 67 153 67T121 54Q111 29 117 23Z" fill="#ade0e8" stroke="#33808c" stroke-width="1.6"/>'+
 '<path d="M129 22l26 41m-11-41 25 39" stroke="#d5f3f7" stroke-width="5"/>'+
 '<g transform="translate(209 13)" fill="none" stroke="#ed622c" stroke-width="7"><path d="M10 10Q16 3 47 3T84 10Q90 19 80 47Q76 57 47 57T16 47Q4 17 10 10Z"/><path d="M3 17h9M5 38h9m67 2 9 1 1-22" stroke-width="5"/></g>'+
 '<g fill="#2e4541" font-size="13.5" font-weight="700" text-anchor="middle"><text x="49" y="96">Pocket</text><text x="153" y="96">Blank</text><text x="258" y="96">Retainer</text></g></svg>';
}
function fieldPanel(){
 const btn=(id,title,cls='bordered')=>'<button id="fd-'+id+'" class="'+cls+'">'+title+'</button>';
 const select=(id,title,values)=>'<label>'+title+'<select class="ffselect" id="fd-'+id+'">'+values.map(v=>'<option value="'+v+'">'+v.toFixed(2)+' mm</option>').join('')+'</select></label>';
 return '<section class="group"><div class="row"><h2>Snap-in lenses</h2><span class="fd-tag">Bench prototype</span></div>'+
 '<div id="fd-intro"><div class="fd-art">'+fieldDiagram()+'</div><p>Start with one pocket, a dummy lens and three replaceable rings. The spring latch sits on the ring.</p>'+
 '<p class="small">Uses your current outline. Switching sets a flat 6 mm rim, at least 5.5 mm depth, and removes grooves, split fronts, integral pads and accessories. Undo restores your previous design.</p>'+
 btn('start','Enable Field Mode','action')+'<p id="fd-first" class="small"></p></div>'+
 '<div id="fd-active"><div class="choice" aria-label="Select wearer’s eye">'+btn('left','Left eye','')+btn('right','Right eye','')+'</div>'+
 '<div class="fd-meta"><strong id="fd-title"></strong><span id="fd-spec"></span></div>'+
 '<div class="actions2">'+btn('record','Lens & stock')+btn('trace','Trace lens')+'</div>'+
 '<p class="small" id="fd-lens"></p><div class="choice" aria-label="Field preview">'+btn('apart','Exploded','')+btn('closed','Fitted','')+btn('full','Frame','')+'</div>'+
 '<p id="fd-note" class="small"></p></div></section>'+
 '<div id="fd-config"><section class="group"><div class="row"><h2>Test one eye</h2>'+btn('help','Assembly','muted')+'</div>'+
 '<p class="small">Print the pocket, blank and two-hole ring first. Compare the other rings if needed. No optical lens is printed.</p>'+
 btn('kit','Download test kit','action')+btn('ring','Replacement ring · STL')+
 '<p id="fd-problem" role="status"></p></section>'+
 '<section class="group"><div class="row"><h2>Fit settings</h2><span class="small">Both eyes</span></div><div class="fd-fields">'+
 select('radial','Side gap',[.1,.15,.2,.25,.3,.35,.4,.45,.5])+select('axial','Face gap',[0,.05,.1,.15,.2,.25,.3,.35,.4])+select('play','Catch gap',[.15,.25,.35])+'</div>'+
 '<label class="fd-check"><input type="checkbox" id="fd-liners">Flexible liners · 0.6 mm per face</label>'+
 '<p class="small">Side gap expands the pocket. Face gap sets the space above the edge. Catch gap sets latch travel after engagement.</p>'+
 '<details><summary>Limits and test procedure</summary><p class="small" id="fd-caution"></p></details>'+
 btn('off','Remove snap retainers','bordered')+'<p class="small">Keeps the current frame dimensions. Save your project first to keep its lens records.</p></section></div>';
}
const fd=id=>$('fd-'+id);
function updateField(){
 const active=!!p.field;
 fd('active').hidden=fd('config').hidden=!active;fd('intro').hidden=active;
 fd('start').disabled=!p.shape;fd('first').textContent=p.shape?'Use a non-optical test blank. No physical tests have been completed.':'Choose a shape in Design to start.';
 $('fieldTab').classList.toggle('is-field',active);
 for(const k of ['groove','wrap','rim','bevel','pad']){
   $(k).disabled=$('n-'+k).disabled=active;
   if(active)$('c-'+k).hidden=true;
   else if(k!=='bevel')$('c-'+k).hidden=false;
 }
 $('split').disabled=active;$('decorate').disabled=active||!m;
 $('rings').textContent=active?'Field Mode':'Test rims';
 $('depth').min=$('n-depth').min=active?Math.min(7,SnapRim.minDepth(p.field)):4;
 if(!active)return;
 $('rimHint').textContent='Field Mode uses a flat pocket and separate retaining rings. Set lens clearances under Field.';
 const f=p.field,side=fieldSide;
 for(const id of ['left','right'])fd(id).setAttribute('aria-pressed',id===side);
 for(const id of ['apart','closed','full'])fd(id).setAttribute('aria-pressed',id===fieldView);
 for(const key of ['radial','axial','play'])fd(key).value=f[key];
 fd('liners').checked=f.liners;
 for(const key of ['kit','ring','trace','record','closed','full','apart'])fd(key).disabled=!m;
 if(!m){fd('title').textContent='Review geometry';fd('spec').textContent='Undo or remove snap retainers.';return}
 const e=SnapRim.eye(p,m,side),a=frameBounds(e.q),r=f[side];
 fd('title').textContent=(r.id||sideTitle(side)+' lens')+' · '+(+a.w.toFixed(2))+' × '+(+a.h.toFixed(2))+' mm';
 fd('spec').textContent='Max edge '+SnapRim.thick(r)+' mm · Pocket '+e.s+' mm deep';
 fd('lens').textContent=r.cx===null?'Center unmarked. Enter measured references in Lens & stock.':'Reference '+r.cx+' mm from nose, '+r.cy+' mm up from base.'+(r.axis===null?'':' Mark '+r.axis+'°.');
 fd('note').textContent=fieldView==='full'?'Full frame with both rings. The blue test blanks are excluded.':'Blue is the dummy blank. The header export and footer totals cover the full frame.';
 fd('caution').textContent=fieldInstructions(p);
 fd('problem').textContent=fieldWarnings(p).join(' ');
}
function bindField(){
 $('field').innerHTML=fieldPanel();
 fd('start').onclick=()=>{
   if(!p.shape)return;
   const f=SnapRim.fresh();
   for(const side of ['left','right']){
     const t=p.trace?.meta?.[side]?.thickness;
     if(t>=.8&&t<=5.6&&Math.abs(Math.round(t*20)-t*20)<1e-6)f[side].edges.fill(t);
   }
   fieldView='apart';
   change(fieldInput(p,f));fieldCamera();
 };
 fd('off').onclick=()=>{change({...p,field:null});setView('3D');notify('Snap retainers removed. Undo restores the lens records.')};
 for(const s of ['left','right'])fd(s).onclick=()=>{fieldSide=s;updateField();fieldCamera()};
 for(const v of ['apart','closed','full'])fd(v).onclick=()=>{fieldView=v;updateField();fieldCamera()};
 fd('record').onclick=()=>FieldRecords.open(fieldSide);
 fd('trace').onclick=()=>reclaimDialog(fieldSide);
 fd('help').onclick=()=>dialog('Test the snap fit','<div class="fd-map">'+fieldMap(fieldSide)+'</div><p class="fieldGuide" id="fd-guide"></p>')||($('fd-guide').textContent=fieldInstructions(p));
 fd('kit').onclick=()=>{
   try{saveFile(baseName()+'-'+fieldSide+'-snap-test.zip',fieldKit(fieldSide),'application/zip');notify('One-eye test kit downloaded. Read START-HERE.txt first.')}
   catch(err){fd('problem').textContent='Export stopped. '+err.message}
 };
 fd('ring').onclick=()=>{
   try{runExport(fieldSide+'-retainer',getSolids())}catch(e){fd('problem').textContent=e.message}
 };
 for(const id of ['radial','axial','play','liners'])fd(id).onchange=()=>{
   try{change(fieldInput(p,{...p.field,[id]:id==='liners'?fd(id).checked:+fd(id).value}))}
   catch(err){updateField();fd('problem').textContent=err.message;notify(err.message)}
 };
}

function fieldInstructions(d){
 const f=d.field;
 if(!f)return '';
 return [
 'SNAP-IN RIM  /  BENCH TEST ONLY',
 '1. Print the pocket face down and the ring flat with its three projections up. Inspect slicer layers at the catch shoulders, window steps and spring slot. Remove support and sharp edges. Do not bond the lens or ring.',
 '2. Put the pocket face down on a soft support. Use the flat dummy blank first. '+(f.liners?'Place one flexible liner under the blank and another above it. ':'')+'The blank should drop into the pocket without pressure.',
 '3. With the ring tilted slightly, pass the two short hooks through the nose slots and shift toward the nose. Pinch the flexible tongue gently toward the nose as you lower the temple end. Release when the ring meets the frame. Press only the ring. Stop if force is needed.',
 '4. Check all three tips from the front. Each shoulder must overlap its step. Reject cracks, white stress marks, loose hooks, rotation or rattle. Check push-out both ways, twisting, repeated release, heat and creep on a bench. A click alone does not prove retention.',
 '5. To remove, support the ring and press the recessed temple catch toward the lens from the front. Lift the temple end first, slide away from the nose and withdraw the hooks. Stop if the latch binds.',
 'A hole count by the nose identifies catch clearance. One = 0.15 mm, two = 0.25 mm, three = 0.35 mm. Larger values allow more movement under the catch. Neither side gap nor face gap varies across this set.',
 'The pocket follows the 2D outline and the thickest recorded edge. It has flat seats. A real lens may have varying curvature and bevels. Round outlines do not lock lens rotation. Reference marks guide inspection only. Verify position, material, retention and optics with an optician before any prescription use.'
 ].join('\n\n');
}
function fieldSummary(d,side){
 const f=d.field,r=f[side],s=SnapRim.seat(f,side);
 return [sideTitle(side)+' eye as worn · '+(r.id||'No stock ID'),
 'Edge thickness in mm (top / temple / bottom / nose) = '+r.edges.join(' / '),
 'Pocket depth = '+s+' mm. Dummy blank = '+SnapRim.thick(r)+' mm. '+(f.liners?'Two 0.6 mm liners.':'No liners.'),
 'Side gap = '+f.radial+' mm. Face gap = '+f.axial+' mm. Selected catch gap = '+f.play+' mm.',
 'Center reference = '+(r.cx===null?'unmarked':r.cx+' mm from nose, '+r.cy+' mm up from base')+'. Orientation = '+(r.axis===null?'unmarked':r.axis+'° in the nose-left view')+'.',r.note].filter(Boolean).join('\n');
}
function fieldKit(side){
 const {pieces,options}=SnapRim.sample(p,side),files={},solids={};
 const place=(key,u)=>{
   const a=u.print||printMesh(u,'front'),lo=[0,1,2].map(j=>Math.min(...a.v.map(v=>v[j])));
   const obj={v:a.v.map(v=>v.map((x,i)=>x-lo[i])),f:a.f};
   files[key+'.stl']=binarySTL(obj);solids[key]=obj;
 };
 for(const [k,u] of Object.entries(pieces))if(!k.endsWith('retainer'))place(k,u);
 options.forEach((part,i)=>place('ring-'+(i+1)+'-'+[150,250,350][i]+'um',part));
 const s={...fabrication.config(),shrink:0};
 const plan=fabrication.plan(solids,s);
 if(!plan.oversize.length){
  plan.plates.forEach((a,i)=>{
    a.forEach(item=>item.color=item.key.includes('blank')?'#77C6CE':item.key.includes('liner')?'#D19949':item.key.startsWith('ring')?'#226255':'#EC531C');
    files['nominal-plate-'+(i+1)+'.3mf']=fabrication.mf(a,s);
  });
 }
 const q=SnapRim.eye(p,m,side);
 files['assembly-map.svg']=fieldMap(side);
 files['nominal-blank.svg']=LensLab.exportVector(LensLab.normalize(q.q),'svg');
 files['frame.frameform.json']=projectJSON();
 files['START-HERE.txt']=['Frameform v2.1.0  /  Green Shoe Garage','One-eye snap test  /  '+p.name,fieldSummary(p,side),
 'Use mm at 100%. All test files are nominal, including 3MF. Apply equivalent compensation in your slicer if the full frame uses shrinkage correction. Keep your printer, material and settings consistent.',
 'First print pocket.stl, '+side+'-blank.stl and ring-2-250um.stl.'+(p.field.liners?' Print both liners in flexible stock.':'')+' The two other rings let you compare latch gaps on the same pocket. The dummy blank is for mechanical tests only.',
 plan.oversize.length?'Some parts exceed your selected printer volume. Use a larger bed. No automatic 3MF provided.':'The 3MF set includes all three ring variants. Choose either 3MF or individual STLs.',
 'Measure the printed gaps. Use a layer height fine enough to distinguish 0.10 mm steps. A slicer can round consecutive heights to the same layer. Verify the toolpaths at the locking faces.',
 ...fieldWarnings(p),fieldInstructions(p),warning].join('\n\n');
 files['bench-log.csv']='Ring holes,Catch gap (mm),Measured gap (mm),Printer and material,Seated,Rotation,Rattle,Push both directions,Cycles,Heat and creep,Observations\r\n'+[.15,.25,.35].map((a,i)=>(i+1)+','+a+',,,Untested,Untested,Untested,Untested,,Untested,').join('\r\n')+'\r\n';
 return storeZip(files);
}

// Diagram uses the actual receiver window positions and the chosen contour.
// Normalize the eye to a nose-left view so the release direction is clear.
function fieldMap(side){
 const e=SnapRim.eye(p,m,side),b=frameBounds(e.local);
 const scale=Math.min(270/b.w,181/b.h);
 const X=x=>+(174+(x-(b.x0+b.x1)/2)*scale).toFixed(2),Y=y=>+(145-y*scale).toFixed(2);
 const path=q=>pathSVG(q.map(([x,y])=>[X(x),Y(y)]));
 const ring=SnapRim.ringOutline(e.q,e.x,e.b);
 const hookX=X(e.x-2.85),outer=X(e.b+4.65);
 const texts=(x,y,msg,sz=16,bold=false,col='#203b3b')=>'<text x="'+x+'" y="'+y+'" font-size="'+sz+'" font-weight="'+(bold?'700':'400')+'" fill="'+col+'">'+msg+'</text>';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 328" role="img" aria-label="Assembly map for the '+side+' eye, nose shown on the left" font-family="Arial,sans-serif">'+
 '<rect width="720" height="328" rx="13" fill="#f3f7f6"/>'+texts(20,30,sideTitle(side)+' eye   /   Snap fit',20,true)+texts(350,29,'Bench test with a non-optical blank',17,true)+
 '<path fill-rule="evenodd" d="'+[e.local,e.pocket,...e.hooks.map(k=>k.upper)].map(path).join('')+'" fill="#226255"/>'+
 '<path d="'+path(e.q)+'" fill="#b6e8ee" stroke="#287686" stroke-width=".8"/>'+
 '<path fill-rule="evenodd" d="'+path(ring)+path(e.opening)+'" fill="#ea612c"/>'+
 e.hooks.map(k=>'<path d="'+path(k.base)+'" fill="#702507" stroke="#fff" stroke-width="1.4"/>').join('')+
 '<g fill="none" stroke="#173b37" stroke-width="2.1" stroke-linejoin="round"><path d="M'+(hookX-4)+' '+Y(4.6)+' H18 V'+Y(-4.6)+' H'+(hookX-4)+'"/><path d="M'+(outer+34)+' 145 h-26 l8 -6 m-8 6 8 6"/></g>'+
 texts(22,263,'1   Nose hooks',15,true)+texts(190,263,'2   Spring latch',15,true)+
 texts(22,286,'Nose shown on the left for either eye.',14)+texts(22,307,'Diagram only. Print STL or 3MF at 100%.',14)+
 texts(350,66,'1   Seat the blank',17,true)+texts(350,89,'Set the frame face down on a soft support.',15)+
 texts(350,109,p.field.liners?'Place a liner on each side of the blank.':'Lower the blank into the pocket.',15)+
 texts(350,140,'2   Engage the catches',17,true)+texts(350,163,'Hook both tabs, then slide toward the nose.',15)+
 texts(350,183,'Pinch the spring inward. Seat the ring and',15)+texts(350,203,'release. Check all three tips from the front.',15)+
 texts(350,235,'3   Release from the front',17,true)+texts(350,257,'Push the recessed catch toward the lens.',15)+
 texts(350,277,'Lift the temple end and slide the hooks out.',15)+texts(350,304,'Stop if the parts bind. Never force a lens.',15,true,'#9b3913')+'</svg>';
}
