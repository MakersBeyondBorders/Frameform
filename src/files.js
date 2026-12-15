function mass(q,r) {
 let value=0;
 for(const part of Object.values(q.parts)){
  const v=part.v;
  for(const [i,j,k] of part.f){
    const a=v[i],b=v[j],c=v[k];
    value+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);
  }
 }
 return value*r.density/6000;
}
function projectJSON(){return JSON.stringify({app:'Frameform',version:'2.3.0',schema:p.field?3:2,units:'mm',design:p},null,2)}
function parseProject(raw){
 if(typeof raw!=='string'||raw.length>1048576)throw Error('Choose a Frameform JSON file smaller than 1 MB.');
 let doc;
 try{doc=JSON.parse(raw)}catch{throw Error('This is not a readable JSON file. Try another project backup.')}
 if(doc?.app!=='Frameform'||![1,2,3].includes(doc.schema)||doc.units!=='mm'||!doc.design)throw Error('Open a Frameform schema 1, 2 or 3 project saved in millimeters.');
 const d=doc.schema===1?{...defaults,...doc.design,templeR:doc.design.temple}:doc.design;
 if(doc.schema===1&&['width','height','bridge','temple','depth','drop','gap','groove','rim','color','shape'].some(key=>!Object.hasOwn(doc.design,key)))throw Error('Incomplete legacy project.');
 if(typeof d.name!=='string'||!d.name.trim()||d.name.length>48||/[\x00-\x1F]/.test(d.name))throw Error('The frame needs a valid name of up to 48 characters.');
 if(d.shape!==null&&(typeof d.shape!=='string'||!Object.hasOwn(profiles,d.shape)))throw Error('This frame shape is not supported by v2.3.0.');
 if(typeof d.color!=='string'||!/^#[\da-f]{6}$/i.test(d.color))throw Error('Invalid frame color in this project.');
 const out={name:d.name.trim(),...defaults,shape:d.shape,color:d.color.toLowerCase()};
 if(!['Arch','Keyhole','Saddle'].includes(d.bridgeStyle))throw Error('Unsupported bridge shape.');
 if(d.hinge!=='fixed'&&(typeof d.hinge!=='string'||!Object.hasOwn(hingeModes,d.hinge)))throw Error('Unsupported joint.');
 if(typeof d.split!=='boolean'||typeof d.asym!=='boolean'||(d.armColor!==null&&(typeof d.armColor!=='string'||!/^#[0-9a-f]{6}$/i.test(d.armColor))))throw Error('Invalid fit or color options.');
 if(typeof d.credit!=='string'||d.credit.length>240||/[\x00-\x1f]/.test(d.credit))throw Error('Invalid design credit.');
 for(const k of ['bridgeStyle','credit','hinge','asym','armColor','split'])out[k]=d[k];
 out.trace=d.trace==null?null:validateTrace(d.trace);
 out.field=SnapRim.validate(d.field);
 if(doc.schema===3&&(!out.field||!out.shape))throw Error('Missing snap-in settings or base shape.');
 out.mods=d.mods==null?null:validateMods(d.mods);
 if(d.pd&&d.pd<50)throw Error('Pupil reference must be 0 or between 50 and 80 mm.');
 for(const [k,[label,min,max,step]] of Object.entries(fields)){
   const x=k==='pad'&&d[k]===undefined?0:d[k],n=(x-min)/step;
   if(!Number.isFinite(x)||x<min||x>max||Math.abs(n-Math.round(n))>1e-7)throw Error(label+' must be '+min+'–'+max+' mm in '+step+' mm steps.');
   out[k]=x;
 }
 if(out.field){
   const issues=SnapRim.limits(out);
   if(issues.length)throw Error(issues.join(' '));
 }
 return out;
}
function validRate(r){return Number.isFinite(r.price)&&r.price>=0&&r.price<=9999&&Number.isFinite(r.density)&&r.density>=.1&&r.density<=20}
function saveFile(name,data,mime){
 const file=new Blob([data],{type:mime});
 const link=document.createElement('a');
 link.href=URL.createObjectURL(file);link.download=name;
 document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
function baseName(){return p.name.trim().replace(/[^a-z0-9_-]+/ig,'-').replace(/^-+|-+$/g,'')||'Frameform'}
function saveDesign(){saveFile(baseName()+'.frameform.json',projectJSON(),'application/json');notify('Project download started. Open it again from File.')}
function dialog(title,html,actions=[]){
 const dlg=$('dialog');$('dialogTitle').textContent=title;
 $('body').innerHTML=html;$('actions').replaceChildren();
 for(const [name,fn,style='bordered'] of actions){
   const b=document.createElement('button');b.textContent=name;b.className=style;
   b.onclick=()=>{const body=$('body').firstChild;if(fn?.()!==false&&$('body').firstChild===body)dlg.close()};
   $('actions').append(b);
 }
 if(!dlg.open)dlg.showModal();
 dlg.scrollTop=0;
}
function problem(title,msg){
 dialog(title,'<p class="error" role="alert"></p><p>Your current design is unchanged.</p>',[['Close']]);
 $('body').firstElementChild.textContent=msg;
}
function replaceWith(next,msg){
 if(change(next)===false)return;if(next.field)showField();else if(!next.shape||currentPanel==='field')activatePanel('design');setView('3D');notify(msg+' You can undo this change.');
 if(document.body.classList.contains('expanded'))$('expand').click();
}
function loadFile(f){
 if(!f)return;
 if(f.size>1048576){problem('Cannot open project','Choose a Frameform JSON file smaller than 1 MB.');return}
 f.text().then(text=>{
   const design=parseProject(text);
   dialog('Open project?','<p>Open <strong id="uploaded"></strong> in this workspace? The current frame will be replaced in autosave. You can undo until the page reloads.</p>',
    [['Cancel'],['Open frame',()=>replaceWith(design,'Project opened.'),'action']]);
   $('uploaded').textContent=design.name;
 }).catch(e=>problem('Cannot open project',e.message));
}
function settings(){
 dialog('Filament estimate','<p>Set the price and density from your spool. These values stay in this browser.</p>'+
 '<label>Price per kg (USD)<input type="number" id="rate" required min="0" max="9999" step="any" value="'+rate.price+'"></label>'+
 '<label>Density (g/cm³)<input type="number" id="density" required min=".1" max="20" step="any" value="'+rate.density+'"></label>'+
 '<p class="small">Estimated mass uses the solid mesh volume. The actual amount depends on the slicer. Only the selected printed components are counted. Supports, waste, power, printer time, bonding materials and lenses are excluded.</p>',
 [['Cancel'],['Apply',()=>{
   if(!$('rate').reportValidity()||!$('density').reportValidity())return false;
   const next={price:+$('rate').value,density:+$('density').value};
   if(!validRate(next))return false;rate=next;updateStats();
   try{localStorage.setItem(costKey,JSON.stringify(rate))}catch{notify('Estimate updated for this session only.')}
 },'action']]);
}
const warning='These are untested frame prototypes. They provide no eye protection. Have an optician assess the printed frame, lens retention, fit and optical alignment before prescription use.';
function guide(){
 const dims=sizeLabel();
 dialog('Sizing & printing guide',
 '<h3>Start with a pair that fits</h3><p>Look inside an arm for three numbers. Use them as a starting point, then measure your pair in millimeters.</p>'+
 '<p><b>'+dims+'</b> here means opening width, gap between openings and straight reach from the rear face to the arm tip. A marked temple length can follow the bend, so check reach separately. A traced frame shows its independent openings in Lens lab. Measure opening height at its tallest point.</p>'+
 '<p>Choose <b>Measure</b> for the front dimensions. Check the full-size paper outline before printing. The bridge gap includes the rims and differs from nose clearance.</p>'+
 (m?'<p class="small">The mounting centers are '+(m.cx+m.cxR).toFixed(1)+' mm apart. Splay and tilt can change the actual tip positions.</p>':'')+
 '<h3>Check the joint first</h3><p>In Build, choose Test kit. Slice both samples in millimeters at 100%. The front lies face down. Print each arm on its broad side and check for support under the raised tab.</p>'+
 '<p>Try the tab in the slot without forcing it. Increase the per-side clearance if tight, reduce it if loose. Print the full set when the sample fits. Remove rough edges and insert the tabs from behind. A slip fit needs a material-compatible bond for retention.</p>'+
 (p.field?'<h3>Snap-in prototype</h3><p>In Field, select the wearer’s eye, trace its outline and set edge thickness. Test one pocket with a dummy blank. Download full frame gives you all the plates. Choose All frame files for STLs, guides and editable project data.</p>':'')+
 '<h3>Selected joints</h3><p>'+hingeHelp(p)+'</p><h3>Lens interface</h3><p>'+(p.field?'The pockets are flat. Check curvature, bevel and rotation separately.':'An optional V-groove is a starting profile for a lab discussion.')+' No lenses or prescription data are generated. Do not force existing lenses into the rim. Colors are saved in JSON and 3MF. STL carries geometry only.</p>'+
 '<p class="notice">'+warning+'</p><p class="small">Frameform v2.3.0 · Green Shoe Garage</p>',
 m?[['Close'],['Print fit sheet',()=>{setTimeout(printSheet,100)},'action']]:[['Close']]);
}
function outlineSVG(q){
 const wide=overall(q)+2,height=Math.max(...q.outer.map(a=>a[1]))-Math.min(...q.outer.map(a=>a[1]))+2;
 const y=Math.max(...q.outer.map(a=>a[1]))+1;
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+wide+'mm" height="'+height+'mm" viewBox="'+[Math.min(...q.outer.map(a=>a[0]))-1,-y,wide,height].join(' ')+'"><title>Frameform nominal front outline in millimeters</title><path fill="none" stroke="#222" stroke-width="0.18" transform="scale(1 -1)" d="'+[q.outer,q.lens,q.lensR,q.slot,q.slotR].map(pathSVG).join('')+'"/></svg>';
}
function printSheet(){if(m){prepareSheet();window.print()}}
function prepareSheet(){
 if(Easy.active){Easy.sheet($('sheet'));return}
 if(!m){$('sheet').textContent='Frameform · Choose a frame shape to print a fit sheet.';return}
 const info=$('sheet');
 info.innerHTML='<h2>Green Shoe Garage &nbsp; / &nbsp; Frameform v2.3.0 &nbsp; / &nbsp; Fit sheet</h2><h1></h1>'+
 '<p><b>'+(p.trace?'Traced':p.shape)+' · '+sizeLabel()+'</b> &nbsp; / &nbsp; Overall width '+overall(m).toFixed(1)+' mm &nbsp; / &nbsp; Color '+p.color+'</p>'+
 outlineSVG(m)+'<p>Print at actual size (100%) on portrait Letter or A4. Measure between the ruler end ticks before using the drawing. Rescale if needed.</p>'+
 '<svg width="54mm" height="12mm" viewBox="0 0 54 12"><path d="M2 2v5M2 5h50M52 2v5" fill="none" stroke="black" stroke-width=".25"/><text x="27" y="11" font-size="3.8" text-anchor="middle">50 mm</text></svg>'+
 '<h2>Nominal frame dimensions in millimeters</h2><p>'+openingLabel()+' · Bridge '+p.bridge+' · Rim '+p.rim+' · Depth '+p.depth+' · Groove '+p.groove+'<br>Temple reach '+p.temple+' · Ear drop '+p.drop+' · Mount centers '+(m.cx+m.cxR).toFixed(1)+' · Clearance per side '+p.gap+'</p>'+
 '<p>Use the outline to compare projected width and height against a known frame. The lines show nominal lens outlines. Check the actual seat in 3D. This paper check cannot establish lens compatibility or optical alignment.</p>'+
 '<h2>Prototype assembly</h2><p>Test the joint first. Check for support below each tab. Clean all rough edges. Seat tabs from the rear, with tips curving down. Check fit before choosing a compatible bond.</p><p>'+warning+'</p>';
 info.querySelector('h1').textContent=p.name;
}
function notes(output){
 return ['FRAMEFORM v2.3.0   /   GREEN SHOE GARAGE','',p.name+'   /   '+(p.trace?'Traced':p.shape)+'   /   '+p.color,p.credit,openingLabel(),
 'Dimensions in mm',...Object.entries(fields).filter(([k])=>!(p.trace&&['width','height'].includes(k))&&(k!=='templeR'||p.asym)).map(([k,[label,,,,unit]])=>label+' = '+p[k]+' '+(unit||'mm')),
 'Overall width = '+overall(m).toFixed(2),'Mount center spacing = '+(m.cx+m.cxR).toFixed(2),
 'Straight temple reach is measured from the rear of the front piece.',
 'The outer corners include broad mounting lugs. Rim width is nominal.',
 p.field?'The SVG shows nominal blank outlines. Use STL or STEP for the pocket and catch details.':'The SVG is a nominal fit outline only. Verify the groove and check its offset in the slicer.', 'Bridge type = '+p.bridgeStyle, 'Joint = '+p.hinge,hingeHelp(p), p.split?'Split rims meet at the groove. They have no integral fastener. Test the seat and confirm an appropriate joining method with a lab.':'Single-piece rim',p.mods?modularHelp(p):'',
 ...(p.field?['',fieldSummary(p,'left'),fieldSummary(p,'right'),...fieldWarnings(p),fieldInstructions(p)]:[]),
 '', 'SOLID MATERIAL ESTIMATE',mass(m,rate).toFixed(2)+' g at '+rate.density+' g/cm³, $'+rate.price+'/kg. Excludes supports, waste, time, power and lenses.',
 '','PRINT & ASSEMBLY   /   '+output,
 'Use mm at 100% scale. Left and right are as worn. Keep left and right parts in their labeled positions.',
 '1. Print the small test socket and tab first. Orient the socket on its broad face and the tab on its side, as exported.',
 '2. Check for tab support. The fixed sample has a 0.4 mm overhang. Inspect the chosen mount and arm orientations separately.',
 '3. Clear support and deburr. Try the tab from the back by hand. Do not force it. The shoulder should seat fully.',
 '4. Revise the per-side clearance in Build if tight or loose. Repeat the test using the same print settings.',
 '5. Use the exported orientations as starting points. Check the slicer for supports on bowed fronts and hinge parts. Inspect the groove, layer bonding, sockets and surface quality.',
 '6. Place the tabs into the back of the front with the ear tips pointing down. Each tab stops 0.15 mm short of flush on the front.',
 '7. Check the dimensions and fit before permanent assembly. The tab has no catch. A slip fit needs a suitable bond for the chosen material. Keep any bond clear of pivots.',
 '8. Review material and finish suitability for skin contact. Discard parts with sharp edges, cracks or loose joints.',
 '',warning,'Lenses are excluded. The groove is experimental. Consult the optical lab before ordering or reusing any lenses.',''].join('\n');
}
function nominalTestParts(){
 const t=fitTest(p);
 return {'test/socket.stl':binarySTL(printMesh(t.socket,'front')),'test/tab.stl':binarySTL(printMesh(t.arm,'left'))};
}
function bindFiles(){
 window.addEventListener('beforeprint',prepareSheet);
 const menu=on=>{$('filemenu').hidden=!on;$('file').setAttribute('aria-expanded',on)};
 $('file').onclick=()=>menu($('filemenu').hidden);
 document.addEventListener('click',e=>{if(!$('file').contains(e.target))menu(false)});
 $('close').onclick=()=>$('dialog').close();
 $('dialog').addEventListener('click',e=>{if(e.target===$('dialog')){const r=$('dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('dialog').close()}});
 $('fresh').onclick=()=>dialog('Start a new frame?','<p>This clears the current design and starts with no shape selected. Save a JSON copy to keep the previous design after reloading.</p>',[['Cancel'],['New frame',()=>replaceWith(blank(),'Empty design created.'),'action']]);
 $('open').onclick=()=>$('import').click();
 $('import').onchange=e=>{loadFile(e.target.files[0]);e.target.value=''};
 $('save').onclick=saveDesign;$('print').onclick=printSheet;
 $('saveInfo').onclick=()=>Easy.active?Easy.saved():dialog('Local workspace','<p>'+($('saveInfo').classList.contains('warn')?'Local storage may be unavailable or unreadable. Download your work before closing this page.':'This browser saves one active project on this device. Clearing browser data removes it.')+'</p><p>Use File to download a project as JSON and open it later or on another device. Your designs stay in this browser until you export them.</p>',[['Close'],['Save project JSON',saveDesign,'action']]);
 $('undo').onclick=()=>travel(past,future);$('redo').onclick=()=>travel(future,past);
 $('rename').onclick=()=>{
   dialog('Rename frame','<label>Frame name<input id="newName" type="text" maxlength="48" required></label>',[['Cancel'],['Rename',()=>{
    const name=$('newName').value.trim();
    if(!name){$('newName').focus();return false}
    change({...p,name});
   },'action']]);$('newName').value=p.name;$('newName').select();
   $('newName').onkeydown=e=>{if(e.key==='Enter')$('actions').lastElementChild.click()};
 };
 $('reset').onclick=()=>replaceWith({...preset(),name:p.name},'Default design restored.');
 $('sizing').onclick=$('guide').onclick=guide;
 $('cost').onclick=settings;$('export').onclick=exportModal;
 $('test').onclick=()=>runExport('test');

 document.addEventListener('keydown',e=>{
  if($('dialog').open)return;
  if(e.key==='Escape'){if(!$('filemenu').hidden){menu(false);$('file').focus()}else if(document.body.classList.contains('expanded'))$('expand').click()}
  if((e.ctrlKey||e.metaKey)&&!['INPUT','TEXTAREA'].includes(e.target.tagName)){
   const k=e.key.toLowerCase();if(!['z','y','s','o'].includes(k))return;e.preventDefault();
   if(k==='s'){if(!Easy.active||Easy.ready())saveDesign()}else if(k==='o'){if(Easy.active)Easy.saved();else $('open').click()}else if(k==='y'||e.shiftKey)$('redo').click();else $('undo').click();
  }
 });
 window.addEventListener('pagehide',()=>{if($('status').textContent==='Saving…')persist()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&$('status').textContent==='Saving…')persist()});
}
