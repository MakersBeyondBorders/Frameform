// Fast field work has its own draft and undo stack. The model, stock catalog,
// 3D view, test fixtures and print pipeline are shared with the full editor.
const Easy=(()=>{
 const key='green-shoe.frameform.easy.1',el=k=>$('ez-'+k);
 const sides=['left','right'];
 let active=false,previous,draft,eye='both',typing='',invalid='',ovalOverride=false;
 const target=()=>eye==='both'?'left':eye;
 const targets=()=>eye==='both'?sides:[eye];
 const eqPair=()=>same(p.trace.left,p.trace.right)&&same(p.field.left,p.field.right)&&same(p.trace.meta.left,p.trace.meta.right);
 const fmt=n=>String(+n.toFixed(3));
 const ellipse=(w,h)=>LensLab.normalize(pointsOf(120,i=>[w/2*Math.cos(i*Math.PI/60),h/2*Math.sin(i*Math.PI/60)]));
 // Keep the saved contour authoritative, including old 2.3 projects. No project
 // migration or new template ID is required. Width and height are in millimeters.
 const presets={
   round:{label:'Round',height:48},
   oval:{label:'Oval',height:38},
   rectangle:{label:'Rectangle',profile:'Square',height:35},
   square:{label:'Square',profile:'Soft square',height:44},
   wayfarer:{label:'Wayfarer',profile:'Wayfarer',height:39},
   aviator:{label:'Aviator',profile:'Aviator',height:46}
 };
 const kinds=Object.keys(presets);
 const known=new WeakMap(),suggested=new WeakSet();
 function contour(kind,w,h){
   const shape=presets[kind].profile;
   return shape?LensLab.normalize(aperture({shape,width:w,height:h,bridge:0})):ellipse(w,h);
 }
 function identify(q,w,h){
   if(known.has(q))return known.get(q);
   // A hand trace can have the same bounding box as a preset. Match every point.
   const kind=kinds.find(k=>{
    const shape=presets[k].profile;
    if(!shape&&((k==='round')!==(w===h)))return false;
    if(q.length!==(shape?profiles[shape].length*10:120))return false;
    const generated=contour(k,w,h);
    return generated.every(([x,y],i)=>x===q[i][0]&&y===q[i][1]);
   })||'trace';
   known.set(q,kind);
   return kind;
 }
 function fresh(num=1){
  const loop=ellipse(48,48),name='Field pair '+String(num).padStart(2,'0');
  const trace=validateTrace({left:loop,right:loop,linked:true});
  return fieldInput({...preset(),shape:'Round',name,width:48,height:48,trace},SnapRim.fresh());
 }
 function state(){
  freeze();
  if($('status').textContent==='Saving…')persist();
  return {p,past,future,corrupt,cam,panel:currentPanel,fieldSide,fieldView,status:$('status').textContent,warn:$('saveInfo').classList.contains('warn')};
 }
 function use(saved){
  p=saved.p;past=saved.past;future=saved.future;corrupt=saved.corrupt;pending=null;
  setStatus(saved.status,saved.warn);
  fieldSide=saved.fieldSide||'left';fieldView=saved.fieldView||'full';
  measuring=false;stopPose();
  document.body.classList.toggle('easyMode',active);
  if(document.body.classList.contains('expanded'))$('expand').click();
  $('inspector').setAttribute('aria-label',active?'Easy Mode field frame':'Customize your frame');
  // Change panels before presenting the model so old plate counts never carry over.
  currentPanel=active?'easy':saved.panel;
  refresh();
  activatePanel(currentPanel);cam=saved.cam||baseCam();requestDraw();
 }
 function editable(d){
  if(!d.field||!d.trace||d.hinge!=='fixed'||d.asym||d.field.liners)throw Error('Choose a fixed-arm Easy Mode project without liners. Open other designs in the full editor.');
  return d;
 }
 function start(){
  const base={p:fresh(),past:[],future:[],status:'Saved locally',warn:false,corrupt:false};
  try{
    const raw=localStorage.getItem(key);
    if(raw)base.p=editable(parseProject(raw));
    else localStorage.setItem(key,JSON.stringify({app:'Frameform',version:'2.4.0',schema:3,units:'mm',design:base.p}));
  }catch{
   base.corrupt=true;base.warn=true;base.status='Check local save';
   notify('Could not restore the Easy Mode draft. Use the save icon to keep a file copy.');
  }
  return base;
 }
 function jump(hash){
  try{history.replaceState(null,'',hash)}catch{/* Some file viewers disallow history updates. */}
 }
 function enter(){
  if(active)return;
  previous=state();active=true;eye='both';ovalOverride=false;
  use(draft||start());jump('#easy');
  el('title').focus({preventScroll:true});
 }
 function exit(copy=false){
  if(!active)return;
  draft=state();active=false;invalid='';typing='';
  use(previous);previous=null;
  if(copy)replaceWith(draft.p,'Field pair copied into the full editor.');
  jump(currentPanel==='field'?'#field-mode':'#editor');
  $('easyStart').focus({preventScroll:true});
 }
 function route(){
  const quick=location.hash==='#easy'||(!location.hash&&document.documentElement.dataset.start==='easy');
  if($('dialog').open)$('dialog').close();
  if(quick)enter();
  else{
   const field=location.hash==='#field-mode';
   if(active)exit();
   if(field){activatePanel('field');jump('#field-mode')}
  }
 }
 const specs={
  width:['Diameter',42,50,.01],height:['Height',30,50,.01],
  edge:['Thickest edge',.8,5.6,.05],bridge:['Lens gap',15,26,.5],temple:['Arm reach',120,160,1]
 };
 function num(k){
  const [label,min,max,step]=specs[k];
  return '<label id="ez-wrap-'+k+'"><span id="ez-label-'+k+'">'+label+'</span><span class="ez-box"><input id="ez-'+k+'" type="number" inputmode="decimal" min="'+min+'" max="'+max+'" step="'+step+'" aria-describedby="ez-error" required><span>mm</span></span></label>';
 }
 function button(k,label,image='',cls=''){
  return '<button type="button" id="ez-'+k+'" class="'+cls+'">'+(image?'<i>'+icon(image)+'</i>':'')+'<span>'+label+'</span></button>';
 }
 function shape(k){
  const {label,height}=presets[k],w=48;
  const path=pathSVG(contour(k,w,height));
  return '<button type="button" id="ez-'+k+'"><svg viewBox="-3 -'+(height/2+3)+' 54 '+(height+6)+'" aria-hidden="true"><path d="'+path+'" transform="scale(1 -1)" vector-effect="non-scaling-stroke"/></svg><span>'+label+'</span></button>';
 }
 function buildUI(){
  $('ez-panel').innerHTML=
   '<section class="ez-section"><div class="ez-row"><h2 id="ez-title" tabindex="-1">Lens measurements</h2>'+button('measure','How to measure','help','ez-link')+'</div>'+
   '<div class="ez-eyes" role="group" aria-label="Lenses to edit">'+button('both','Both lenses')+button('left','Left')+button('right','Right')+'</div>'+
   '<div class="ez-shapes" role="group" aria-label="Lens outline">'+kinds.map(shape).join('')+button('trace','Trace','trace')+button('stock','Saved','library')+'</div>'+
   '<p id="ez-outline" hidden></p><div class="ez-inputs" id="ez-size">'+num('width')+num('height')+num('edge')+'</div>'+
   '<p class="ez-note" id="ez-description"></p><button id="ez-record" class="ez-link" type="button" hidden>Edit lens record</button></section>'+
   '<section class="ez-section"><div class="ez-row"><h2>Frame fit</h2>'+button('paper','1:1 fit sheet','printer','ez-link')+'</div>'+
   '<div class="ez-inputs">'+num('bridge')+num('temple')+'</div>'+
   '<p class="ez-note">Measure the gap and straight arm reach on a frame that fits.</p></section>'+
   '<div class="ez-section ez-bottom"><div class="ez-row"><h2>Bench check</h2>'+button('help','Test & assembly','snap','ez-link')+'</div>'+
   '<p class="ez-note">Test a dummy blank first. Bond fixed arms after testing. Get an optician’s review before prescription use.</p></div>';
  el('tray').innerHTML='<div class="ez-print">'+
   '<div class="ez-row"><span id="ez-parts" role="status"></span>'+button('bed','Printer bed','printer','ez-link')+'</div>'+
   '<div role="alert" class="fd-warn" id="ez-error"></div><div class="fd-warn" role="alert" id="ez-issue"></div>'+
   '<div class="ez-actions">'+button('download','Download frame · 3MF','download','action')+button('zip','All files · ZIP','','ez-link')+'</div></div>';
  el('measure').setAttribute('aria-label','How to measure');
  el('zip').title='Includes individual STLs, the project, assembly guides and all plates that fit';
  el('bed').title='Change printer bed size';
  el('trace').title='Trace a photo or import a lens outline';
  el('stock').title='Use a saved lens from local stock';
 }
 function lens(side){
   const q=p.trace[side],{w,h}=LensLab.bounds(q),r=p.field[side];
   const stored=!!r.id;
   let kind=stored?'stock':identify(q,w,h);
   if(kind==='round'&&ovalOverride&&targets().includes(side))kind='oval';
   const multi=new Set(r.edges).size>1;
   return {kind,w,h,edge:SnapRim.thick(r),multi,stored,id:r.id};
 }
 function blocked(text,which=''){
  invalid=which;el('error').textContent=text;
  for(const k of Object.keys(specs))el(k).setAttribute('aria-invalid',String(which===k));
  for(const k of ['download','zip','paper','help','trace','stock','record','both','left','right',...kinds])el(k).disabled=!!text;
  for(const k of Object.keys(specs))el(k).disabled=!!which&&which!==k;
  if(text){
    el('parts').textContent='Check measurements';
    el('issue').textContent='';
    const restore=document.createElement('button');
    restore.type='button';restore.id='ez-restore';restore.textContent='Restore';
    restore.onclick=()=>{const k=invalid;freeze();sync();el(k).focus()};
    el('error').append(restore);
  }
 }
 function plan(){
  if(invalid)return;
  const btn=el('download'),issue=el('issue'),zip=el('zip'),s=fabrication.config();
  el('bed').querySelector('span').textContent=s.x+' × '+s.y+' mm bed';
  btn.disabled=zip.disabled=true;
  el('parts').textContent='Check frame';
  try{
    const q=fabrication.layout(getSolids(),s),n=q.plates.length,bad=q.oversize.length>0;
    const comp=s.shrink?' · '+s.shrink+'% compensation':'';
    el('parts').textContent=Object.keys(m.parts).length+' parts · '+(bad?'STL only':n+(n===1?' plate':' plates'))+comp;
    btn.disabled=bad;zip.disabled=false;
    btn.querySelector('span').textContent=bad?'3MF unavailable':'Download frame · '+(n===1?'3MF':'ZIP');
    zip.querySelector('span').textContent=bad?'STL files · ZIP':'All files · ZIP';
    issue.textContent=bad?'Some parts exceed this bed. Check the bed size or choose STL files.':'';
    btn.title=bad?'Check bed dimensions':n===1?'One 3MF with the front, both arms and both rings':'All '+n+' plates in one ZIP';
  }catch(e){issue.textContent=e.message+' Check dimensions or use Undo.'}
 }
 function sync(){
  if(!active)return;
  blocked('');
  if(eye==='both'&&!eqPair())eye='left';
  if(!typing)ovalOverride=false;
  const side=target(),a=lens(side),custom=a.stored||a.kind==='trace';
  for(const k of ['both',...sides])el(k).setAttribute('aria-pressed',eye===k);
  const twoAxes=!custom&&a.kind!=='round';
  for(const k of [...kinds,'trace','stock'])el(k).setAttribute('aria-pressed',a.kind===k);
  el('wrap-height').hidden=!twoAxes;
  el('wrap-width').hidden=custom;
  el('outline').hidden=!custom;
  el('outline').textContent=(a.stored?a.id:'Traced outline')+' · '+fmt(a.w)+' × '+fmt(a.h)+' mm';
  el('width').max=a.kind==='round'?50:60;
  el('label-width').textContent=a.kind==='round'?'Diameter':'Width';
  el('size').classList.toggle('ez-three',twoAxes);
  el('size').classList.toggle('ez-custom',custom);
  for(const [k,v] of Object.entries({width:a.w,height:a.h,edge:a.edge,bridge:p.bridge,temple:p.temple})){
    if(typing!==k)el(k).value=fmt(v);
  }
  el('edge').readOnly=a.multi||a.stored;
  el('record').hidden=eye==='both'&&!el('edge').readOnly;
  el('record').textContent='Edit '+side+' lens record';
  const other=side==='left'?'right':'left',b=lens(other);
  const sample=a.kind==='round'&&a.w===48&&a.edge===2;
  const note=eye==='both'?(sample?'Example sizes. Enter your measurements.':
    presets[a.kind]?.profile?'Check the 1:1 outline against each lens. Trace if it differs.':'Measure both lenses. Trace other shapes.'):
    sideTitle(other)+' · '+(presets[b.kind]?.label||(b.stored?'Saved':'Traced'))+' · '+fmt(b.w)+' × '+fmt(b.h)+' mm · '+fmt(b.edge)+' mm edge';
  el('description').textContent=note+(a.multi?' Edge varies. Check for movement.':'')+
   (a.kind==='round'?' Round lenses can rotate.':'');
  plan();
 }
 function ready(){
  if(!invalid&&m)return true;
  if(invalid)el(invalid).focus();
  else notify('Check dimensions or use Undo.');
  return false;
 }
 function sheet(info){
  if(!m||invalid){info.textContent='Check all measurements before printing the fit sheet.';return}
  easyFitSheet(info,side=>presets[lens(side).kind]?.label||'');
 }
 function setLens(n,eyes,w,h,edge,kind,replace=false){
  const trace={...n.trace,meta:{...n.trace.meta}},f={...n.field};
  for(const s of eyes){
   if(w!==null){
    trace[s]=contour(kind,w,h);trace.meta[s]={};
    f[s]={...(replace?SnapRim.fresh()[s]:n.field[s]),edges:n.field[s].edges.slice()};
   }
   if(edge!=null)f[s]={...f[s],edges:Array(4).fill(edge)};
   FieldRecords.checkMark(f[s],trace[s]);
  }
  trace.linked=eyes.length===2;
  return fieldInput({...n,trace:validateTrace(trace),depth:5.5},f);
 }
 function edit(k){
  const input=el(k),v=input.valueAsNumber,label=el('label-'+k).textContent;
  if(!input.validity.valid||!Number.isFinite(v)){
   blocked(label+' needs '+input.min+'–'+input.max+' mm in '+input.step+' mm steps.',k);return;
  }
  const a=lens(target());
  typing=k;
  try{
   let next=p;
   if(k==='bridge'||k==='temple')next={...p,[k]:v,...(k==='temple'?{templeR:v}:{})};
   else if(k==='edge')next=setLens(p,targets(),null,null,v);
   else next=setLens(p,targets(),k==='width'?v:a.w,a.kind==='round'?v:k==='height'?v:a.h,null,a.kind);
   blocked('');
   if(same(p,next))sync();else change(next,true);
  }catch(e){blocked(e.message,k)}
  finally{typing=''}
 }
 function selectEye(side){
  ovalOverride=false;
  if(side!=='both'||eqPair()){eye=side;sync();return}
  function match(from){
    const to=from==='left'?'right':'left',trace=p.trace;
    // Copy the geometry, not the stock ID, reference marks, or notes of a different lens.
    const record={...SnapRim.fresh()[to],edges:p.field[from].edges.slice()};
    const t=validateTrace({...trace,[to]:trace[from],linked:true,meta:{}});
    eye='both';
    change(fieldInput({...p,trace:t,depth:5.5},{...p.field,left:record,right:record}));
  }
  dialog('Match both lenses?','<p>Choose the outline and edge thickness to use on both sides. This clears individual marks and stock IDs on this pair. Saved stock stays intact.</p>',[
   ['Cancel'],['Use left',()=>match('left')],['Use right',()=>match('right'),'action']]);
 }
 function choose(kind){
  const a=lens(target());
  if(kind===a.kind)return;
  // Offer starter heights while browsing from a circle. After the operator
  // enters dimensions, preserve both across non-round shape changes.
  const round=kind==='round',start=a.kind==='round'||suggested.has(p.trace[target()]);
  const w=round&&a.w>50?48:+a.w.toFixed(2);
  const h=round?w:start||kind==='oval'&&w===+a.h.toFixed(2)?presets[kind].height:+a.h.toFixed(2);
  function replace(){
    try{
     const next=setLens(p,targets(),w,h,null,kind,true);
     if(!round&&start)for(const side of targets())suggested.add(next.trace[side]);
     ovalOverride=false;
     change(next);
     if(round&&a.w>50)notify('Round lenses take 42–50 mm. Enter the actual diameter in place of 48 mm.');
    }catch(e){notify(e.message);return false}
  }
  if(['stock','trace'].includes(a.kind)||targets().some(s=>p.field[s].cx!==null||p.field[s].axis!==null||p.field[s].note||p.trace.meta[s].reference)){
   dialog('Replace the outline?','<p>Use '+presets[kind].label+' at '+w+' × '+h+' mm and clear marks on the selected lens or lenses? Edge thickness is kept. Saved stock stays intact.</p>',[['Cancel'],['Replace',replace,'action']]);
  }else replace();
 }
 function traceEdited(next,side){
  ovalOverride=false;eye=next.trace.linked?'both':side;
  const f={...next.field};
  for(const s of sides){
   if(!same(p.trace[s],next.trace[s]))f[s]={...SnapRim.fresh()[s],edges:f[s].edges.slice()};
  }
  next.field=f;
 }
 function bed(){
  const s=fabrication.config(),machines=fabrication.machines;
  const entries=Object.entries(machines);
  const html='<div class="ez-bed-presets">'+entries.map(([name,values])=>'<button class="bordered" data-bed="'+name+'">'+values[0]+' mm</button>').join('')+'</div>'+
    '<div class="ez-bed-grid">'+['Width','Depth','Height'].map((n,i)=>'<label>'+n+' (mm)<input id="ez-bed-'+i+'" type="number" required inputmode="decimal" min="'+(i===2?5:40)+'" max="2000" step="any" value="'+s['xyz'[i]]+'"></label>').join('')+'</div>'+
    '<p class="small">Both editors use this bed. Edge margin '+s.edge+' mm · Part gap '+s.gap+' mm · Compensation '+s.shrink+'%.</p><p id="ez-bed-error" class="error" role="alert"></p>';
  dialog('Printer bed',html,[['Cancel'],['Apply bed',()=>{
   try{
    const values=[0,1,2].map(i=>el('bed-'+i).valueAsNumber);
    if(!fabrication.setBed(...values))notify('Bed size saved for this session only.');
    plan();
   }catch(e){el('bed-error').textContent=e.message;return false}
  },'action']]);
  const buttons=Array.from(document.querySelectorAll('[data-bed]'));
  const match=()=>buttons.forEach(b=>b.setAttribute('aria-pressed',machines[b.dataset.bed].every((v,i)=>v===el('bed-'+i).valueAsNumber)));
  for(const b of buttons)b.onclick=()=>{machines[b.dataset.bed].forEach((v,i)=>el('bed-'+i).value=v);match()};
  for(let i=0;i<3;i++)el('bed-'+i).oninput=match;
  match();
 }
 function measuringHelp(){
  dialog('How to measure','<svg class="ez-diagram" role="img" aria-label="Lens width and height from the front, thickest edge from the side" viewBox="0 0 340 138">'+
    '<g fill="#daede8" stroke="#196653" stroke-width="2"><ellipse cx="102" cy="74" rx="70" ry="41"/><path d="M249 31Q235 76 249 114H268Q241 74 268 31Z"/></g>'+
    '<path fill="none" stroke="#213832" stroke-width="1.2" d="M32 17v12m0-6h140m0-6v12M182 33h12m-6 0v82m-6 0h12M249 17v12m0-6h19m0-6v12"/>'+
    '<g fill="#162d28" font-size="13" font-weight="700" text-anchor="middle"><text x="102" y="14">Width</text><text x="258" y="14">Thickest edge</text><text transform="translate(204 74) rotate(-90)">Height</text><text x="102" y="132">Front</text><text x="258" y="132">Side</text></g></svg>'+
    '<p>Measure each loose lens in millimeters. Keep the top up. Select <b>Both lenses</b> only when the outlines and edge measurements match. Left and right are as worn.</p>'+
    '<p><b>Round</b> uses a diameter of 42–50 mm. For <b>Oval, Rectangle, Square, Wayfarer</b> or <b>Aviator</b>, enter the full width (42–60 mm) and height (30–50 mm). These shapes are starting points. Compare the entire edge to the 1:1 fit sheet. Use <b>Trace</b> if the contour differs.</p>'+
    '<p>Measure the edge at the top, bottom, nose and outer side. Enter the thickest measurement, 0.8–5.6 mm. If the edge varies, use each side’s lens record. The flat pocket may allow movement.</p>'+
    '<p><b>Lens gap</b> is the distance between the two inside lens edges. Measure <b>arm reach</b> straight back from the rear of the front to the tip.</p>'+
    '<p class="notice">Check the 50 mm scale on the fit sheet. A 2D outline cannot verify lens curvature, bevel, retention or optical alignment.</p>',[['Close']]);
 }
 function help(){
  dialog('Test & assembly','<div class="ez-diagram">'+fieldDiagram()+'</div>'+
    '<p>Try a small test before printing the frame. The single-eye ZIP includes a dummy blank, a pocket, three rings and the assembly guide.</p>'+
    '<div class="ez-test">'+button('test-left','Left test · ZIP','','bordered')+button('test-right','Right test · ZIP','','bordered')+'</div>'+
    '<p id="ez-test-error" class="error" role="alert"></p><h3>Print the full frame</h3><p>Open every 3MF plate in your slicer at 100% in millimeters. Check the support and the catch layers. The five pieces are the front, two fixed arms and two snap rings.</p>'+
    '<p>Test the arm tabs from the rear with the tips down. They need a material-compatible bond after testing. Keep adhesive off lenses and rings.</p>'+
    '<details><summary>How to seat and release a ring <i>'+icon('down')+'</i></summary><p id="ez-guide"></p></details>'+
    '<p class="notice">'+warning+'</p>',[['Close']]);
  el('guide').textContent=fieldInstructions(p);
  for(const s of sides)el('test-'+s).onclick=()=>{
   try{
    saveFile(baseName()+'-'+s+'-snap-test.zip',fieldKit(s),'application/zip');
    $('dialog').close();notify(sideTitle(s)+' test download started.');
   }catch(e){el('test-error').textContent=e.message}
  };
 }
 function saved(){
  const warn=$('saveInfo').classList.contains('warn');
  dialog('Easy Mode draft','<p>'+(warn?'Local storage is unavailable or could not be read. Keep a project file before leaving.':'This browser keeps one Easy Mode pair separately from your full editor design.')+'</p>'+
   '<p>Download a project JSON file to keep this pair. Open it from File in the full editor on any device. Copying the pair to the full editor replaces that editor’s current design. You can undo the replacement.</p>'+
   '<p class="small">Use anonymous pair numbers. The project can include lens records and notes.</p>',[['Cancel'],['Copy to editor',()=>exit(true)],['Save JSON',saveDesign,'action']]);
  if(invalid||!m)for(const b of Array.from($('actions').children).slice(1))b.disabled=true;
 }
 function next(){
  dialog('Start the next pair?','<p>New lenses start at 48 mm round with a 2 mm edge. Frame fit resets to 19 mm gap and 140 mm reach. The printer bed and saved lens stock stay the same.</p>'+
    '<p>Save this pair first if you need it later. Undo works until you reload.</p>',[['Cancel'],['Save this pair',saveDesign],['New pair',()=>{
      const n=Number(/^Field pair (\d{1,6})$/.exec(p.name)?.[1]||1)+1;
      eye='both';ovalOverride=false;
      change(fresh(n));setView('3D');$('scroll').scrollTop=0;
      if(innerWidth<=800)window.scrollTo(0,0);
    },'action']]);
  $('actions').children[1].disabled=!!invalid||!m;
 }
 function stock(){
  const open=side=>{selectEye(side);FieldRecords.open(side,true)};
  if(eye==='both'){
   dialog('Choose a saved lens','<p>Which side do you want to load? Use the wearer’s left and right. Stock records apply to one side at a time.</p>',
    [['Cancel'],['Left lens',()=>{open('left');return false}],['Right lens',()=>{open('right');return false}]]);
  }else open(eye);
 }
 function bind(){
  buildUI();
  $('easyStart').onclick=enter;
  el('exit').onclick=()=>exit();
  el('new').onclick=next;
  el('bed').onclick=bed;el('help').onclick=help;el('measure').onclick=measuringHelp;
  el('stock').onclick=stock;
  el('record').onclick=()=>FieldRecords.open(target());
  el('trace').onclick=()=>reclaimDialog(target());
  el('paper').onclick=()=>{if(ready())printSheet()};
  for(const k of ['both',...sides])el(k).onclick=()=>selectEye(k);
  for(const k of kinds)el(k).onclick=()=>choose(k);
  for(const k of Object.keys(specs)){
   const input=el(k);
   input.onfocus=()=>input.select();
   input.oninput=()=>{if(k==='width'||k==='height')ovalOverride=lens(target()).kind==='oval';edit(k)};
   input.onchange=()=>{if(!invalid)freeze()};
   input.onblur=freeze;
   input.onkeydown=e=>{
     if(e.key==='Enter')input.blur();
     if(e.key==='Escape'){freeze();sync();input.blur()}
   };
  }
  el('download').onclick=()=>{if(ready())fieldDownload('plate',el('issue'))};
  el('zip').onclick=()=>{if(ready())fieldDownload('all',el('issue'))};
  route();
 }
 return {bind,sync,sheet,route,saved,ready,traceEdited,key,get active(){return active},get paired(){return eye==='both'}};
})();
