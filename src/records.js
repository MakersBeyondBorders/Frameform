// Measurements use the wearer’s side. Both drawings put the nasal edge on the left.
// Keep the stock list separate from the workspace and never store source images.
const FieldRecords=(()=>{
 const key='green-shoe.frameform.lens-stock.1',cap=400,limit=4*1024*1024;
 let session=[];
 const fail=msg=>{throw Error(msg)};
 const clean=(s,len,title)=>{
  if(typeof s!=='string'||s.length>len||/[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(s))fail('Check the '+title+'. Use up to '+len+' plain characters without angle brackets.');
  return s.trim();
 };
 function validate(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Array.isArray(raw.edges)||raw.edges.length!==4)fail('Record the thickness at all four edges.');
  const edges=Array.from(raw.edges,(x,i)=>{
   if(!Number.isFinite(x)||x<.8||x>6||Math.abs(Math.round(x*20)-x*20)>1e-6)fail(['Top','Temple','Bottom','Nose'][i]+' thickness must be 0.80–6.00 mm in 0.05 mm steps.');
   return +x.toFixed(2);
  });
  const {cx,cy,axis}=raw;
  if((cx===null)!==(cy===null))fail('Enter both center coordinates or leave both blank.');
  if(cx!==null&&(!Number.isFinite(cx)||cx<0||cx>60||!Number.isFinite(cy)||cy<0||cy>50))fail('Check the optical center coordinates in millimeters.');
  if(axis!==null&&(!Number.isFinite(axis)||axis<0||axis>180))fail('Use an orientation angle from 0° to 180°.');
  return {edges,note:clean(raw.note,90,'reference note'),cx,cy,axis,id:clean(raw.id,36,'stock ID')};
 }
 function checkMark(record,contour){
  if(record.cx===null)return;
  const x=record.cx,y=record.cy+LensLab.bounds(contour).y;
  let inside=false;
  for(let i=0;i<contour.length;i++){
   const [u,v]=contour[i],[a,b]=contour[(i+1)%contour.length];
   if((v>y)!==(b>y)&&x<(a-u)*(y-v)/(b-v)+u)inside=!inside;
  }
  if(!inside)fail('The marked center falls outside this outline. Check which edge you measured from.');
 }
 const pack=items=>({app:'Frameform lens stock',schema:1,units:'mm',items});
 function parse(text){
  if(typeof text!=='string'||text.length>limit)fail('Choose a lens stock file under 4 MB.');
  let data;try{data=JSON.parse(text)}catch{fail('Unreadable JSON. Choose a Frameform lens stock backup.')}
  if(data?.app!=='Frameform lens stock'||data.schema!==1||data.units!=='mm'||!Array.isArray(data.items))fail('Choose a Frameform lens stock backup in millimeters.');
  if(data.items.length>cap)fail('Use up to '+cap+' lenses per catalog.');
  const ids=new Set();
  return data.items.map(item=>{
   const record=validate(item?.record),side=item.side;
   if(!record.id||ids.has(record.id.toLowerCase())||!['left','right'].includes(side))fail('Every stock item needs a unique ID and a valid eye.');
   ids.add(record.id.toLowerCase());
   const contour=LensLab.checkLoop(item.contour);
   checkMark(record,contour);
   return {record,side,contour};
  });
 }
 const fmt=x=>String(+x.toFixed(2));
 const size=q=>{const {w,h}=LensLab.bounds(q);return fmt(w)+' × '+fmt(h)+' mm'};
 const name=side=>side==='left'?'Left':'Right';
 function open(side,browse=false){
  if(!['left','right'].includes(side)||!p.shape)return;
  const q=outline(p),current=LensLab.normalize(side==='left'?q.lens:flip(q.lensR));
  let contour=current,restored=false;
  const start=validate(p.field?.[side]||{edges:[2,2,2,2],note:'',cx:null,cy:null,axis:null,id:''});
  const id=s=>$('ffr-'+s);
  const btn=(k,label,cls='bordered')=>'<button type="button" class="'+cls+'" id="ffr-'+k+'">'+label+'</button>';
  const input=(k,label,props)=>'<label>'+label+'<input id="ffr-'+k+'" '+props+'></label>';
  const edgeNames=['Top','Temple','Bottom','Nose'];
  const safeNumber='type="number" inputmode="decimal" min="0" step="any"';
  // A flat front is at most 7 mm deep. Reserve 1.4 mm behind the pocket
  // and another 1.2 mm when both liners are present. Stock can exceed this.
  const liners=!!p.field?.liners,maxEdge=liners?4.4:5.6;
  const form='<div id="ffrecords">'+
   '<div id="ffr-storage" class="small"></div>'+
   '<details id="ffr-stock"><summary id="ffr-browse"><span id="ffr-summary">Lens stock</span><span class="fr-open">Browse saved lenses</span><span class="fr-return">Back to measurements</span></summary>'+
   '<p class="small">Preview a lens to check its shape and thickness before applying it to the '+side+' eye.</p>'+
   '<label>Find a lens<input type="search" id="ffr-find" autocomplete="off" placeholder="Stock ID or note"></label><div id="ffr-list"></div>'+
   '<div id="ffr-pending"></div><div class="fr-row fr-tools">'+btn('import','Import stock')+btn('export','Export stock')+'<input type="file" id="ffr-file" hidden accept=".json,application/json"></div></details>'+
   '<div id="ffr-measure"><div class="fr-columns">'+
   '<div class="fr-view"><b id="ffr-size"></b><div class="fr-diagram"><div id="ffr-svg"></div>'+
    edgeNames.map((s,i)=>'<span class="fr-pos'+i+'">'+s+'</span>').join('')+'</div></div>'+
   '<section><h3 id="ffr-thickness">Edge thickness · mm</h3>'+
   '<div class="fr-grid" role="group" aria-labelledby="ffr-thickness">'+edgeNames.map((s,i)=>input('e'+i,s,'type="number" inputmode="decimal" min="0.8" max="6" step="0.05" required aria-describedby="ffr-limit"')).join('')+'</div>'+
   '<div class="fr-row fr-uniform">'+btn('uniform','Use top for all')+'<span class="small" id="ffr-spread"></span></div>'+
   '<p class="small" id="ffr-limit">Use 0.05 mm steps. This frame accepts 0.80–'+maxEdge.toFixed(2)+' mm '+(liners?'with liners.':'without liners.')+'</p></section></div>'+
   '<p class="small" id="ffr-source"></p>'+
   '<details id="ffr-marks"><summary>Reference marks &amp; notes <span>Optional</span></summary>'+
   '<p class="small">Use verified marks only. Leave unknown measurements blank. The nose is on the left for either eye.</p>'+
   '<div class="fr-grid">'+input('cx','Center X · mm',safeNumber+' max="60" placeholder="From nose"')+input('cy','Center Y · mm',safeNumber+' max="50" placeholder="Up from base"')+
   input('axis','Orientation · degrees',safeNumber+' max="180" placeholder="Optional"')+
   input('note','Reference note','type="text" maxlength="90" autocomplete="off" placeholder="e.g. Blue dot at top"')+'</div>'+
   '<p class="small">Measure X from the nose and Y from the bottom. Angles run counterclockwise from the temple direction. These marks are for reference only.</p></details>'+
   '<div class="fr-save">'+input('id','Stock ID · optional','type="text" maxlength="36" autocomplete="off" placeholder="e.g. B-047"')+btn('save','Save to stock')+'</div>'+
   '<div role="status" id="ffr-valid"></div>'+
   '<div class="fr-row fr-primary">'+btn('back','Cancel','')+btn('use','Apply to '+side+' eye','action')+'</div></div>'+
   '<div role="status" id="ffr-status"></div>'+
   '<p class="small fr-privacy">Use anonymous IDs. Stock stays in this browser unless exported. Applied IDs, notes and measurements travel with the frame.</p></div>';
  dialog('Wearer’s '+side+' lens',form);
  const root=$('ffrecords');
  let items=[],raw=null,broken=false,volatile=false;
  const status=(msg,bad=false)=>{
   const el=id('status');el.textContent=msg;el.className=bad?'fr-error':'';
   if(msg)el.scrollIntoView({block:'nearest'});
  };
  const act=(el,fn,event='click')=>{
   (typeof el==='string'?id(el):el).addEventListener(event,async ev=>{
    try{await fn(ev)}catch(err){if(root.isConnected)status(err.message||'The action failed.',true)}
   });
  };
  function read(){
   const num=k=>{
    const el=id(k);
    if(el.validity.badInput)fail('Check the number in '+el.parentElement.textContent+'.');
    return el.value===''?null:+el.value;
   };
   const r=validate({edges:edgeNames.map((_,i)=>num('e'+i)),cx:num('cx'),cy:num('cy'),axis:num('axis'),id:id('id').value,note:id('note').value});
   checkMark(r,contour);return r;
  }
  function redraw(){
   let record=null;
   try{record=read();id('valid').textContent=''}catch(e){id('valid').textContent=e.message}
   const thick=record?Math.max(...record.edges):0;
   const oversize=thick>maxEdge;
   if(oversize)id('valid').textContent='The thickest edge is '+fmt(thick)+' mm. This frame allows up to '+maxEdge.toFixed(2)+' mm'+(liners?' with liners':'')+'. '+
     (liners&&thick<=5.6?'Remove the liners in Field or choose a thinner lens.':'Choose a thinner lens.')+(broken?'':' You can still save this lens to stock.');
   id('use').disabled=!record||oversize;
   id('save').disabled=!record||broken;
   const b=LensLab.bounds(contour),r=record;
   id('spread').textContent=r?'Max '+fmt(thick)+' mm':'';
   const center=r&&r.cx!==null;
   const x=center?r.cx:b.w/2,y=center?-r.cy-b.y:0;
   const outline=contour.map(([u,v])=>u+','+(-v)).join(' ');
   const mark=center?'<circle r="1.4" fill="#fff" stroke="#c64416" stroke-width=".35"/><path d="M-3 0H3M0-3V3" stroke="#c64416" stroke-width=".4"/>':'';
   const axis=r&&r.axis!==null?'<path transform="rotate('+(-r.axis)+')" d="M-95 0H95" stroke="#007666" stroke-width=".42" stroke-dasharray="1.5 1"/>':'';
   id('svg').innerHTML='<svg role="img" aria-label="Lens outline with optional center and orientation marks" viewBox="-3 '+(-b.h/2-3)+' '+(b.w+6)+' '+(b.h+6)+'"><defs><clipPath id="ffr-clip"><polygon points="'+outline+'"/></clipPath></defs><polygon fill="#dfefec" stroke="#267064" stroke-width=".5" points="'+outline+'"/><g clip-path="url(#ffr-clip)"><g transform="translate('+x+' '+y+')">'+axis+mark+'</g></g></svg>';
   id('size').textContent=size(contour);
  }
  function fill(r,source){
   for(const k of ['id','note','cx','cy','axis'])id(k).value=r[k]??'';
   r.edges.forEach((x,i)=>id('e'+i).value=x);
   id('source').textContent=source;
   id('marks').open=r.cx!==null||r.axis!==null||!!r.note;
   redraw();
  }
  const edit=()=>{status('');redraw()};
  for(const k of ['id','note','e0','e1','e2','e3','cx','cy','axis'])act(k,edit,'input');
  act('uniform',()=>{
   if(!id('e0').reportValidity())return;
   for(let i=1;i<4;i++)id('e'+i).value=id('e0').value;
   edit();
  });
  act('back',()=>fieldDialog(side));
  act('use',()=>{if(applyFieldRecord(side,read(),restored?LensLab.clone(contour):null)!==false)fieldDialog(side)});
  // Check the saved copy before every write. An import cannot partially replace stock.
  try{raw=localStorage.getItem(key)}catch{volatile=true;items=session}
  if(raw!==null)try{items=parse(raw)}catch{broken=true}
  function commit(next){
   if(broken)fail('Download a recovery copy first. Saved stock could not be read.');
   const text=JSON.stringify(pack(next));
   if(new Blob([text]).size>limit)fail('The catalog exceeds 4 MB. Back it up and remove unused stock.');
   const checked=parse(text);
   if(!volatile){
    if(localStorage.getItem(key)!==raw)fail('Stock changed in another tab. Reopen this record to see the latest list.');
    try{localStorage.setItem(key,text)}catch{fail('Could not save stock. Export a backup and check browser storage.')}
    raw=text;
   }
   if(volatile)session=checked;
   items=checked;id('pending').replaceChildren();id('find').value='';refresh();
  }
  function promptRow(node,label,action,run){
   node.replaceChildren();
   const t=document.createElement('div');t.textContent=label;t.className='fr-message';
   const b=document.createElement('button'),cancel=document.createElement('button');
   b.textContent=action;b.className='bordered';cancel.textContent='Cancel';
   act(b,run);act(cancel,()=>node.classList.contains('fr-entry')?refresh():node.replaceChildren());node.append(t,b,cancel);b.focus();
  }
  function refresh(){
   const list=id('list'),search=id('find').value.trim().toLowerCase();list.replaceChildren();
   id('summary').textContent='Lens stock · '+items.length;
   id('export').disabled=!items.length&&!broken;
   id('import').disabled=broken;
   id('find').disabled=broken;
   let visible=0;
   for(const [i,item] of items.entries()){
    const {record:r,contour:points,side:eye}=item;
    if(search&&!((r.id+' '+r.note).toLowerCase().includes(search)))continue;
    visible++;
    const row=document.createElement('div'),copy=document.createElement('div');
    row.className='fr-entry';
    const title=document.createElement('b'),d=document.createElement('div');
    title.textContent=r.id+' · '+name(eye)+' · '+size(points);
    d.textContent=fmt(Math.min(...r.edges))+'–'+fmt(Math.max(...r.edges))+' mm edge'+(r.note?' · '+r.note:'');d.className='small';
    copy.append(title,d);
    const load=document.createElement('button'),del=document.createElement('button');
    load.textContent='Preview';load.className='bordered';del.textContent='Delete';del.className='fr-delete';
    load.setAttribute('aria-label','Preview '+r.id);del.setAttribute('aria-label','Delete '+r.id);
    act(load,()=>{
     contour=LensLab.clone(points);restored=true;
     fill(r,'Stock '+r.id+' · '+name(eye)+' lens. Applying replaces the '+side+' outline and measurements.'+(side!==eye?' Check the side and all marks before using a mirrored contour.':''));
     id('stock').open=false;status('');$('dialog').scrollTop=0;
     id('e0').focus();
    });
    act(del,()=>promptRow(row,'Remove '+r.id+' from stock?', 'Remove',()=>{commit(items.filter((_,j)=>j!==i));status('Removed from stock.')} ));
    row.append(copy,load,del);list.append(row);
   }
   if(!visible&&!broken)list.textContent=items.length?'No matching lenses.':'Save a lens with its stock ID to keep the shape and measurements together.';
  }
  const focusStock=()=>id(broken?'export':'find').focus();
  act('browse',ev=>{
   ev.preventDefault();
   id('stock').open=!id('stock').open;
   status('');
   if(id('stock').open)focusStock();
  });
  act('find',refresh,'input');
  act('save',()=>{
   const r=read();
   if(!r.id){id('id').focus();fail('Enter a unique stock ID before saving.')}
   if(items.some(item=>item.record.id.toLowerCase()===r.id.toLowerCase()))fail('That stock ID is in use. Choose a new ID or remove the old entry.');
   let stored;
   try{stored=LensLab.checkLoop(contour)}catch{fail('This outline is outside the stock format. Use Lens lab to create a smooth convex contour first.')}
   commit([{record:r,side,contour:stored},...items]);status('Saved '+r.id+' to '+(volatile?'session stock. Export before closing.':'stock. Apply separately to update this frame.'));
  });
  act('export',()=>{
   saveFile(broken?'Lens-stock-recovery.json':'Frameform-lens-stock.json',broken?raw:JSON.stringify(pack(items)),'application/json');
   status('Download started. Check for personal information before sharing.');
   if(broken)promptRow(id('pending'),'Verify the recovery file before clearing damaged stock.','Clear damaged stock',()=>{
    if(localStorage.getItem(key)!==raw)fail('Stock changed in another tab. Reopen the record.');
    localStorage.removeItem(key);open(side);
   });
  });
  act('import',()=>id('file').click());
  act('file',async()=>{
   const file=id('file').files[0],snapshot=items;
   id('pending').replaceChildren();status('');
   if(!file)return;
   if(file.size>limit){id('file').value='';fail('Choose a lens stock file under 4 MB.')}
   const text=await file.text();
   if(!root.isConnected||id('file').files[0]!==file)return;
   id('file').value='';
   if(items!==snapshot)fail('Stock changed while reading this file. Choose it again.');
   const incoming=parse(text),existing=new Set(items.map(item=>item.record.id.toLowerCase()));
   const add=incoming.filter(item=>!existing.has(item.record.id.toLowerCase()));
   if(!add.length)fail('No new IDs found. Existing stock stayed unchanged.');
   if(items.length+add.length>cap)fail('This would exceed the '+cap+' lens limit.');
   promptRow(id('pending'),add.length+' new lenses · '+(incoming.length-add.length)+' existing IDs skipped.', 'Add to stock',()=>{
    commit([...add,...items]);status('Added '+add.length+' to stock.');
   });
  },'change');
  if(volatile||broken){
   id('storage').textContent=broken?'Stock is unreadable. Export a recovery copy before clearing it.':'Storage is unavailable. Export session stock before closing or reloading this page.';
   if(broken)id('export').textContent='Download recovery copy';
  }
  fill(start,(p.trace?'Lens lab outline.':'Frame style outline.')+' Check the actual lens against the drawing. The pocket uses the thickest edge.');
  refresh();
  if(browse||broken){id('stock').open=true;focusStock()}
 }
 return {validate,open,parse,checkMark};
})();
