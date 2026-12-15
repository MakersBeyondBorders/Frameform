// Field mode reuses the main workspace, history and export paths.
let fieldSide='left',fieldView='full';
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
 if(Easy.active){$('dialog').close();return}
 fieldSide=side;
 if($('dialog').open)$('dialog').close();
 activatePanel('field');fieldFocus();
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
 notify(sideTitle(side)+' lens measurements applied.');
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
 return '<svg viewBox="0 0 304 109" role="img" aria-label="Orange frame pocket, blue test blank and green retaining ring with two hooks and a latch">'+
 '<g transform="translate(1 12)"><path d="M9 11Q13 3 48 3T91 11Q98 26 86 54Q80 66 50 66T14 54Q3 26 9 11Z" fill="#9e330d"/>'+
 '<path d="M9 7Q13 0 48 0T91 7Q98 22 86 50Q80 62 50 62T14 50Q3 22 9 7Z" fill="#ed5b25"/>'+
 '<path d="M20 13Q27 8 49 8T80 13Q86 18 77 44Q73 54 50 54T23 44Q15 18 20 13Z" fill="white" stroke="#f8af89" stroke-width="4"/>'+
 '<path d="M14 17v9m2 7v9m70-18v12" stroke="#873011" stroke-width="4"/></g>'+
 '<path d="M117 23Q120 17 153 17T190 23Q196 29 187 54Q181 67 153 67T121 54Q111 29 117 23Z" fill="#ade0e8" stroke="#33808c" stroke-width="1.6"/>'+
 '<path d="M129 22l26 41m-11-41 25 39" stroke="#d5f3f7" stroke-width="5"/>'+
 '<g transform="translate(209 13)" fill="none" stroke="#19715c" stroke-width="7"><path d="M10 10Q16 3 47 3T84 10Q90 19 80 47Q76 57 47 57T16 47Q4 17 10 10Z"/><path d="M3 17h9M5 38h9m67 2 9 1 1-22" stroke-width="5"/></g>'+
 '<g fill="#2e4541" font-size="13.5" font-weight="700" text-anchor="middle"><text x="49" y="96">Pocket</text><text x="153" y="96">Test blank</text><text x="258" y="96">Snap ring</text></g></svg>';
}
const fd=id=>$('fd-'+id);
function fieldPanel(){
 const btn=(id,title,cls='bordered',symbol='')=>'<button type="button" id="fd-'+id+'" class="'+cls+'">'+(symbol?'<i>'+icon(symbol)+'</i>':'')+'<span>'+title+'</span></button>';
 const gaps=(id,title,values,detail)=>'<label><span>'+title+'<small>'+detail+'</small></span><select class="ffselect" id="fd-'+id+'">'+values.map(v=>'<option value="'+v+'">'+v.toFixed(2)+' mm</option>').join('')+'</select></label>';
 const eyes=['left','right'].map(s=>'<button id="fd-'+s+'" class="fd-eye" type="button">'+
  '<span class="fd-eye-top"><span id="fd-art-'+s+'"></span>'+sideTitle(s)+' eye<i>'+icon('check')+'</i></span>'+
  '<span class="fd-dims" id="fd-size-'+s+'"></span><small id="fd-edge-'+s+'"></small></button>').join('');
 return '<section id="fd-intro" class="group"><div class="row"><h2>Build a field frame</h2><span class="fd-tag">Prototype</span></div>'+
 '<p>Fit loose lenses with a removable ring on each side. Start with the current shape or trace each lens next.</p>'+
 '<div class="fd-art">'+fieldDiagram()+'</div>'+
 '<p class="small" id="fd-base"></p>'+btn('start','Enable Field Mode','action','snap')+
 btn('design','Choose a different shape','fd-link')+
 '<details id="fd-changes"><summary>What changes? <i>'+icon('down')+'</i></summary><p class="small">Field Mode uses a flat 6 mm rim at least 5.5 mm deep. It removes grooves, split fronts, wrap, pads and accessories. Undo restores the original design.</p></details>'+
 '<p class="small" id="fd-first" role="status"></p></section>'+
 '<div id="fd-active" hidden>'+
 '<section class="group" id="fd-lenses"><div class="row"><h2>Lenses</h2>'+btn('stock','Saved lenses','fd-link','library')+'</div>'+
 '<p class="small" id="fd-how">Select the wearer’s left or right eye.</p>'+
 '<div class="fd-pair" role="group" aria-labelledby="fd-how">'+eyes+'</div>'+
 '<div class="fd-pair fd-edit">'+btn('trace','Trace outline','bordered','trace')+btn('record','Set thickness','bordered','ruler')+'</div>'+
 '<p class="small" id="fd-summary" role="status"></p><p id="fd-problem" class="fd-warn" role="status"></p></section>'+
 '<details id="fd-adjust"><summary><i>'+icon('tune')+'</i>Ring fit<span>Both eyes</span><i>'+icon('down')+'</i></summary>'+
 '<div class="fd-fields">'+gaps('radial','Side gap',[.1,.15,.2,.25,.3,.35,.4,.45,.5],'Around the lens')+gaps('axial','Face gap',[0,.05,.1,.15,.2,.25,.3,.35,.4],'Above the edge')+gaps('play','Catch gap',[.15,.25,.35],'Play under the latch')+
 '<label><span>Flexible liners<small>0.6 mm on each face</small></span><input type="checkbox" id="fd-liners"></label></div>'+
 '<p class="fd-warn" id="fd-adjust-issue" role="alert"></p>'+btn('reset','Restore default gaps','fd-link')+
 '<div class="fd-end">'+btn('off','Remove snap rings','fd-link')+'</div></details>'+
 '<section class="group" id="fd-test"><div class="row"><h2 id="fd-side">Test one eye</h2>'+btn('help','Assembly','fd-link','help')+'</div>'+
 '<div class="choice" role="group" aria-label="Preview only">'+btn('full','Full frame','','glasses')+btn('apart','Exploded','')+btn('closed','Fitted','')+'</div>'+
 '<p class="small" id="fd-note"></p>'+
 '<div class="fd-pair fd-samples">'+btn('kit','Left test kit · ZIP','bordered')+btn('ring','Left ring · STL','bordered')+'</div>'+
 '<p class="fd-warn" id="fd-test-issue" role="alert"></p></section>'+
 '</div>';
}
function fieldTray(){
 return '<section id="fd-tray" hidden aria-label="Full frame export">'+
 '<div class="row"><h2>Full frame</h2><button class="fd-link" id="fd-setup"><i>'+icon('printer')+'</i>Print setup</button></div>'+
 '<p class="small" id="fd-parts"></p><p class="fd-warn" role="alert" id="fd-export-issue"></p>'+
 '<div id="fd-actions"><button id="fd-download" class="action"><i>'+icon('download')+'</i><span class="fd-wide">Download full frame · 3MF</span><span aria-hidden="true" class="fd-mini"></span></button>'+
 '<button id="fd-zip" class="fd-link" title="Includes individual STL files, assembly guides, project and 3MF plates when they fit">All frame files · ZIP</button></div></section>';
}
function showField(){
 fieldSide='left';fieldView='full';
 fd('adjust').open=false;activatePanel('field');
}
function fieldFocus(){
 const target=fd(p.field?fieldSide:'start');
 if(currentPanel==='field')target.focus({preventScroll:true});
}
function fieldModeOn(){
 const f=SnapRim.fresh();
 for(const side of ['left','right']){
   const t=p.trace?.meta?.[side]?.thickness;
   if(t>=.8&&t<=5.6&&Math.abs(Math.round(t*20)-t*20)<1e-6)f[side].edges.fill(t);
 }
 try{
   const n=fieldInput(p.shape?p:{...p,shape:defaults.shape},f);
   if(change(n)===false)return;
   showField();fieldFocus();
 }catch(e){fd('first').textContent=e.message}
}
function fieldDownloadLabel(q){
 return q.plates.length>1?'Download full frame · ZIP':'Download full frame · 3MF';
}
function fieldBedError(q){
 return 'Parts outside the bed include '+q.oversize.join(', ')+'. Choose a larger bed in Print setup or download the STL files.';
}
function updateFieldDownloads(){
 const tray=fd('tray');
 tray.hidden=!p.field||currentPanel!=='field';
 if(tray.hidden)return;
 const download=fd('download');
 const issue=fd('export-issue');
 issue.textContent='';
 download.disabled=true;
 fd('setup').disabled=fd('zip').disabled=!m;
 fd('parts').textContent='';
 if(!m){issue.textContent='No printable model. Undo your last change to try again.';return}
 try{
   const q=fabrication.layout(getSolids()),n=q.plates.length;
   fd('parts').textContent=Object.keys(m.parts).length+' parts · '+(q.oversize.length?'STL files only':n+(n===1?' plate':' 3MF plates')+' · '+q.s.x+' × '+q.s.y+' mm bed')+
     (q.s.shrink?' · '+q.s.shrink+'% compensation':'');
   download.querySelector('.fd-wide').textContent=fieldDownloadLabel(q);
   download.setAttribute('aria-label',fieldDownloadLabel(q));
   download.querySelector('.fd-mini').textContent=n>1?'Full frame · ZIP':'Full frame · 3MF';
   download.title=n>1?'ZIP with all '+n+' build plates in 3MF format':'Front, both arms, both rings and all selected hardware';
   if(q.oversize.length)issue.textContent=fieldBedError(q);
   else download.disabled=false;
   fd('zip').textContent=q.oversize.length?'STL files · ZIP':'All files · ZIP';
   if(q.oversize.length){
     download.setAttribute('aria-label','3MF unavailable');
     download.querySelector('.fd-wide').textContent=download.querySelector('.fd-mini').textContent='3MF unavailable';
     download.title='Select a larger bed in Print setup.';
   }
 }catch(e){issue.textContent=e.message}
}
function fieldDownload(format,issue=fd('export-issue')){
 issue.textContent='';
 try{
   if(!p.field||!m)throw Error('Select a field frame first.');
   const solids=getSolids();
   let data,ext,type;
   if(format==='all'){
     data=pack(true,solids);ext='-print-kit.zip';type='application/zip';
   }else{
     const q=fabrication.plan(solids);
     if(q.oversize.length)throw Error(fieldBedError(q));
     if(!q.plates.length)throw Error('No printable parts. Review Print setup.');
     const plates=fabrication.plateFiles(q);
     if(q.plates.length===1){data=Object.values(plates)[0];ext='-full-frame.3mf';type='model/3mf'}
     else{data=storeZip(plates);ext='-full-frame-plates.zip';type='application/zip'}
   }
   const file=baseName()+ext;
   saveFile(file,data,type);
   if($('dialog').open)$('dialog').close();
   notify('Download started · '+file);
 }catch(e){issue.textContent=e.message;return false}
}
function fieldLens(side){
 const left=side==='left',loop=left?m.lens:m.lensR,a=frameBounds(loop),r=p.field[side];
 const size=+a.w.toFixed(2)+' × '+(+a.h.toFixed(2))+' mm';
 const hi=SnapRim.thick(r),lo=Math.min(...r.edges);
 const thickness=(lo===hi?hi:lo+'–'+hi)+' mm edge';
 const cx=(a.x0+a.x1)/2,cy=(a.y0+a.y1)/2;
 // Align the pair as seen from the wearer's side.
 fd('art-'+side).innerHTML='<svg viewBox="-34 -28 68 56" aria-hidden="true"><path d="'+pathSVG(loop)+'" transform="scale(-1 -1) translate('+(-cx)+' '+(-cy)+')"/></svg>';
 fd('size-'+side).textContent=size;
 fd('edge-'+side).textContent=thickness;
 fd(side).setAttribute('aria-pressed',fieldSide===side);
}
function updateField(){
 const active=!!p.field;
 fd('active').hidden=!active;fd('intro').hidden=active;
 document.body.classList.toggle('fieldMode',active);
 $('fieldTab').classList.toggle('is-field',active);
 $('export').title=active?'Download the full frame or individual parts':'Export frame';
 for(const k of ['groove','wrap','rim','bevel','pad']){
   $(k).disabled=$('n-'+k).disabled=active;
   if(active)$('c-'+k).hidden=true;
   else if(k!=='bevel')$('c-'+k).hidden=false;
 }
 $('split').disabled=active;$('decorate').disabled=active||!m;
 $('snapEntry').hidden=active;
 $('rings').textContent=active?'Field Mode':'Test rims';
 $('depth').min=$('n-depth').min=active?Math.min(7,SnapRim.minDepth(p.field)):4;
 updateFieldDownloads();
 if(!active){
   fieldView='full';
   const changes=[p.wrap?'wrap':'',p.pad?'pads':'',p.groove?'the groove':'',p.split?'split rims':'',p.mods?'accessories':''].filter(Boolean);
   fd('base').textContent=p.shape?'Uses '+(p.trace?'your traced outlines':p.shape)+' with a flat 6 mm rim.'+(changes.length?' Removes '+changes.join(', ')+'.':'')+' You can undo this.':'Start with a Wayfarer or choose a shape in Design.';
   fd('start').querySelector('span').textContent=p.shape?'Enable Field Mode':'Start with Wayfarer';
   fd('design').querySelector('span').textContent=p.trace?'Edit lens outlines':'Choose a different shape';
   fd('first').textContent='Bench prototype. Test with a dummy blank before fitting a real lens.';
   return;
 }
 $('rimHint').textContent='Field Mode uses a flat pocket and removable rings. Adjust both in Field.';
 const f=p.field,side=fieldSide,title=sideTitle(side);
 for(const v of ['apart','closed','full'])fd(v).setAttribute('aria-pressed',v===fieldView);
 for(const key of ['radial','axial','play'])fd(key).value=f[key];
 fd('liners').checked=f.liners;
 for(const key of ['kit','ring','trace','record','stock','help','closed','full','apart','left','right'])fd(key).disabled=!m;
 for(const key of ['problem','test-issue','adjust-issue'])fd(key).textContent='';
 fd('lenses').hidden=fd('test').hidden=!m;
 if(!m){fd('adjust').open=true;return}
 for(const k of ['left','right'])fieldLens(k);
 const r=f[side],e=SnapRim.eye(p,m,side),notes=[];
 if(r.id)notes.push(r.id);
 notes.push((p.trace?'Custom outline':p.shape)+' · '+e.s+' mm pocket');
 if(r.cx!==null)notes.push('Center '+r.cx+', '+r.cy+' mm');
 if(r.axis!==null)notes.push('Mark '+r.axis+'°');
 fd('summary').textContent=title+' · '+notes.join(' · ');
 fd('trace').setAttribute('aria-label','Trace outline for '+side+' eye');
 fd('record').setAttribute('aria-label','Set thickness for '+side+' eye');
 fd('record').title='Enter the '+side+' lens edge thickness at four locations';
 fd('trace').title='Trace a photo, import a vector or edit the '+side+' outline';
 fd('stock').title='Choose a saved lens for the '+side+' eye';
 fd('side').textContent=title+' eye fit test';
 fd('kit').querySelector('span').textContent=title+' test kit · ZIP';
 fd('ring').querySelector('span').textContent=title+' ring · STL';
 fd('note').textContent=fieldView==='full'?'Use the test kit to try three rings with a dummy blank before printing the frame.':'Blue shows the dummy blank. '+(fieldView==='apart'?'The ring clips in behind it.':'Check both hooks and the spring latch.');
 fd('problem').textContent=fieldWarnings(p).join(' ');
}
function bindField(){
 $('field').innerHTML=fieldPanel();
 $('inspector').insertAdjacentHTML('beforeend',fieldTray());
 $('snapEntry').onclick=()=>{activatePanel('field');fieldFocus()};
 fd('start').onclick=fieldModeOn;
 fd('design').onclick=()=>p.trace?reclaimDialog():activatePanel('design');
 fd('off').onclick=()=>dialog('Remove snap rings?','<p>This removes both rings and the two lens records from this design. The rim dimensions and outlines stay in place. Your saved lens stock stays available.</p>',[
   ['Cancel'],['Remove rings',()=>{change({...p,field:null});setView('3D');$('scroll').scrollTop=0;notify('Snap rings removed. Undo restores the lens records.');$('dialog').close();fieldFocus()},'action']]);
 for(const s of ['left','right'])fd(s).onclick=()=>{
   fieldSide=s;updateField();
   if(fieldView!=='full')fieldCamera();
 };
 for(const v of ['apart','closed','full'])fd(v).onclick=()=>{fieldView=v;updateField();fieldCamera()};
 fd('record').onclick=()=>FieldRecords.open(fieldSide);
 fd('stock').onclick=()=>FieldRecords.open(fieldSide,true);
 fd('trace').onclick=()=>reclaimDialog(fieldSide);
 fd('help').onclick=()=>dialog('Test the '+fieldSide+' eye','<div class="fd-map">'+fieldMap(fieldSide)+'</div><p class="fieldGuide" id="fd-guide"></p>')||($('fd-guide').textContent=fieldInstructions(p));
 fd('setup').onclick=factoryDialog;
 fd('download').onclick=()=>fieldDownload('plate');
 fd('zip').onclick=()=>fieldDownload('all');
 fd('kit').onclick=()=>{
   try{saveFile(baseName()+'-'+fieldSide+'-snap-test.zip',fieldKit(fieldSide),'application/zip');notify(sideTitle(fieldSide)+' eye test kit · Read START-HERE.txt first.')}
   catch(err){fd('test-issue').textContent='Export stopped. '+err.message}
 };
 fd('ring').onclick=()=>{
   try{runExport(fieldSide+'-retainer',getSolids())}catch(e){fd('test-issue').textContent=e.message}
 };
 function adjust(values){
   try{change(fieldInput(p,{...p.field,...values}))}
   catch(err){updateField();fd('adjust-issue').textContent=err.message}
 }
 fd('reset').onclick=()=>{const {radial,axial,play}=SnapRim.fresh();adjust({radial,axial,play})};
 for(const id of ['radial','axial','play','liners'])fd(id).onchange=()=>adjust({[id]:id==='liners'?fd(id).checked:+fd(id).value});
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
 files['START-HERE.txt']=['Frameform v2.4.0  /  Green Shoe Garage','One-eye snap test  /  '+p.name,fieldSummary(p,side),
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
