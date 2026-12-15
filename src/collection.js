// Snapshots are explicit and independent of the current design's autosave slot.
// All imports, including locally stored snapshots, pass the main project parser.
const ffCollection=(()=>{
 const starter=()=>parse(JSON.stringify(/*GREEN_SHOE_FRAMES*/null));
 const key='green-shoe.frameform.collection.1';
 const fitKeys=['width','height','bridge','bridgeStyle','span','temple','templeR','asym','drop','bend','tilt','splay','wrap','nose','pad','pd','pupilHeight'];
 const arr=x=>Array.isArray(x);
 const copy=obj=>JSON.parse(JSON.stringify(obj));
 const empty=()=>({app:'Frameform Collection',schema:1,units:'mm',frames:[],fits:[]});
 function clean(text,max=48,required=false){
   if(typeof text!=='string'||text.length>max||/[\x00-\x1F\x7F]/.test(text)||(required&&!text.trim()))throw Error('Check names and credits. Use plain text within the displayed limits.');
   return text.trim();
 }
 const validate=d=>parseProject(JSON.stringify({app:'Frameform',version:'2.2.0',schema:d.field?3:2,units:'mm',design:d}));
 function measures(d){
   return Object.fromEntries(fitKeys.filter(k=>Object.hasOwn(d,k)).map(k=>[k,d[k]]));
 }
 function validateFit(f){
   const source=f?.values;
   if(!source||typeof source!=='object'||arr(source))throw Error('Missing measurements in a fit profile.');
   const safe=measures(source);
   for(const k of Object.keys(measures(preset()))){
     if(!Object.hasOwn(safe,k))throw Error('A fit profile is missing '+k+'.');
   }
   const values=measures(validate({...preset(),...safe}));
   return {name:clean(f.name,48,true),values};
 }
 function parse(raw,project=false){
   const data=JSON.parse(raw);
   if(project&&data?.app==='Frameform'){
     const design=parseProject(raw);
     if(!design.shape)throw Error('Choose a project that has a frame shape.');
     return {...empty(),frames:[{name:design.name,group:'Imported',creator:'',license:'',favorite:false,revs:[{at:Date.now(),design}]}]};
   }
   if(data?.app!=='Frameform Collection'||data.schema!==1||data.units!=='mm'||!arr(data.frames)||!arr(data.fits))throw Error('Open a Frameform collection or project JSON file.');
   const frames=data.frames.map(f=>{
     if(!arr(f?.revs)||!f.revs.length||typeof f.favorite!=='boolean')throw Error('A saved frame is missing version history or favorite status.');
     const revs=f.revs.map(r=>{
       if(!Number.isSafeInteger(r?.at)||r.at<0||r.at>8640000000000000)throw Error('A snapshot has an invalid date.');
       const design=validate(r.design);
       if(!design.shape)throw Error('A saved version needs a frame shape.');
       return {at:r.at,design};
     });
     return {name:clean(f.name,48,true),group:clean(f.group,48,true),creator:clean(f.creator,64),license:clean(f.license,64),favorite:f.favorite,revs};
   });
   return {...empty(),frames,fits:data.fits.map(validateFit)};
 }
 const latest=f=>f.revs[f.revs.length-1];
 function designOf(frame,i=frame.revs.length-1,remix=false){
   const d=frame.revs[i].design, tag=[frame.creator,frame.license].filter(Boolean).join(' · ');
   const credits=[d.credit||''];
   if(tag&&!credits[0].includes(tag))credits.push(tag);
   if(remix)credits.push('From '+frame.name+' v'+(i+1));
   const credit=credits.filter(Boolean).join(' / ');
   if(credit.length>240)throw Error('These credits exceed the project’s 240-character limit. Export the full collection to retain its attribution history.');
   return {...d,name:remix?frame.name.slice(0,41)+' remix':frame.name,credit};
 }
 // If browser storage is blocked, preserve the current session and offer JSON transfer.
 let temporary=null;
 function read(){
   if(temporary)return {data:temporary,volatile:true};
   let raw;
   try{raw=localStorage.getItem(key)}
   catch{temporary=empty();return {data:temporary,volatile:true}}
   try{return {data:raw===null?empty():parse(raw),raw}}
   catch(error){return {data:empty(),broken:error,raw}}
 }
 function commit(state,next){
   if(state.broken)throw Error('Recover your saved collection before changing it.');
   if(state.volatile){temporary=next;state.data=next;return}
   const raw=JSON.stringify(next);
   if(localStorage.getItem(key)!==state.raw)throw Error('This collection changed in another tab. Reopen Collections to get its latest version.');
   try{localStorage.setItem(key,raw)}
   catch{throw Error('Collection save failed. Back up your gallery, free browser storage and try again. The existing collection was preserved.')}
   state.raw=raw;state.data=next;
 }
 function merge(existing,incoming){
   const result=copy(existing);
   for(const key of ['frames','fits']){
     const seen=new Set(existing[key].map(x=>JSON.stringify(x)));
     const names=new Set(result[key].map(x=>x.name)),counts=new Map();
     for(const item of incoming[key]){
       const fingerprint=JSON.stringify(item);
       if(seen.has(fingerprint))continue;
       seen.add(fingerprint);
       let name=item.name,i=counts.get(item.name)||1;
       while(names.has(name)){const suffix=' ('+(++i)+')';name=item.name.slice(0,48-suffix.length)+suffix}
       names.add(name);counts.set(item.name,i);result[key].push({...item,name});
     }
   }
   return result;
 }
 const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const opt=(v,t,active=false)=>'<option value="'+escape(v)+'"'+(active?' selected':'')+'>'+escape(t)+'</option>';
 const input=(id,name,val='',max=48,list='')=>'<label>'+name+'<input id="ffg-'+id+'" type="text" maxlength="'+max+'" value="'+escape(val)+'"'+(list?' list="'+list+'"':'')+'></label>';
 const btn=(id,name,cls='bordered',extra='')=>'<button type="button" id="ffg-'+id+'" class="'+cls+'" '+extra+'>'+name+'</button>';
 const check=(id,name,on,locked=false)=>'<label class="ffg-check"><input type="checkbox" id="ffg-'+id+'" '+(on?'checked ':'')+(locked?'disabled':'')+'>'+name+'</label>';
 const tool=body=>'<div class="ffg-toolbar">'+body+'</div>';
 const text=msg=>'<p class="small">'+escape(msg)+'</p>';
 const grids=(body,cls='')=>'<div class="ffg-grid '+cls+'">'+body+'</div>';
 const groupList=frames=>[...new Set(frames.map(f=>f.group))].sort((a,b)=>a.localeCompare(b));
 const date=t=>new Date(t).toLocaleString(undefined,{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
 const title=d=>d.trace?'Custom contour':d.shape;
 const reach=d=>d.asym?d.temple+' / '+d.templeR:d.temple;
 const size=d=>d.trace?'Bridge '+d.bridge+' mm · Reach '+reach(d)+' mm':d.width+' □ '+d.bridge+' – '+reach(d);
 function thumb(d){
   if(!d.shape)return '';
   const q=outline(d);
   const color=/^#[0-9a-f]{6}$/i.test(d.color)?d.color:'#333333';
   const arm=/^#[0-9a-f]{6}$/i.test(d.armColor)?d.armColor:color;
   const front=[q.outer,q.lens,q.lensR||flip(q.lens),q.slot,q.slotR||flip(q.slot)];
   const edge=Math.max(...q.outer.map(([x])=>Math.abs(x)))+7;
   return '<div class="ffg-art"><svg aria-hidden="true" viewBox="'+[-edge,-38,edge*2,76].join(' ')+'"><g transform="scale(1 -1)"><path fill-rule="evenodd" fill="'+color+'" stroke="#312820" stroke-opacity=".18" stroke-width=".45" d="'+front.map(pathSVG).join('')+'"/><path fill="'+arm+'" d="'+front.slice(3).map(pathSVG).join('')+'"/></g></svg><div class="ffg-chip" style="--front:'+color+';--arm:'+arm+'"></div></div>';
 }
 function shuffle(design,locks){
   const one=arr=>arr[Math.floor(Math.random()*arr.length)];
   const out={...design};
   if(!locks.shape&&!design.trace)out.shape=one(Object.keys(profiles).filter(k=>k!==design.shape))||design.shape;
   if(!locks.color)out.color=one(Object.values(palette).filter(c=>c!==design.color));
   if(!locks.armColor)out.armColor=one([...Object.values(palette),null].filter(c=>c!==design.armColor));
   for(const k of ['rim','depth']){
     if(locks[k]||design.field)continue;
     const [,lo,hi,step]=fields[k];
     const values=Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>+(lo+step*i).toFixed(3));
     out[k]=one(values.filter(v=>v!==design[k]))??design[k];
   }
   return validate(out);
 }
 const store=()=>read().data.frames.map(f=>{
   try{return designOf(f)}catch{return {...latest(f).design,name:f.name}}
 });
 function open(start='Gallery'){
   const state=read(), tabs=['Gallery','Fit profiles','Shuffle','Transfer'];
   let tab=tabs.includes(start)?start:tabs[0],filter='',liked=false,limit=6;
   const get=id=>$('ffg-'+id);
   dialog('Collections','<div id="ffg"><nav aria-label="Collection tools">'+tabs.map((k,i)=>btn('tab'+i,k,'')).join('')+'</nav><div id="ffg-storage"></div><div id="ffg-status" tabindex="-1" role="status"></div><div id="ffg-content"></div></div>');
   const root=$('ffg');
   function message(msg,bad=false){
     const status=get('status');status.textContent=msg;status.className=bad?'ffg-error':'';
     if(msg)status.scrollIntoView({block:'nearest'});
   }
   function act(id,fn,event='click'){
     const node=get(id);
     if(!node)return;
     node.addEventListener(event,async e=>{
       try{await fn(e)}catch(err){if(root.isConnected)message(err.message||'The action failed. Your saved collection has been preserved.',true)}
     });
   }
   function show(html,msg=''){
     get('content').innerHTML=html;
     tabs.forEach((name,i)=>get('tab'+i).setAttribute('aria-pressed',tab===name));
     $('dialog').scrollTop=0;message(msg);
   }
   function write(fn){
     const next=copy(state.data);fn(next);commit(state,next);
   }
   function use(d,fromGallery=false){
     const design=validate(d);
     if(design.shape)outline(design);
     if(change(design)===false)throw Error('The workspace could not apply this design. Check its settings.');
     if(fromGallery){if(design.field)showField();else if(currentPanel==='field')activatePanel('design')}
     $('dialog').close();notify('Workspace updated. Use Undo to return to your previous design.');
   }
   function download(json,name='Frameform-Collection'){
     saveFile(name+'.json',typeof json==='string'?json:JSON.stringify(json),'application/json');
     message('JSON download started. Keep a copy outside this browser.');
   }
   const frameLabels=(items,selected)=>items.map((d,i)=>opt(i,d,selected===i)).join('');
   const categories=()=>groupList(state.data.frames).map(name=>opt(name,name)).join('');
   function gallery(msg=''){
     tab=tabs[0];
     const frames=state.data.frames;
     if(!groupList(frames).includes(filter))filter='';
     const visible=frames.map((f,i)=>({f,i})).filter(({f})=>(!filter||f.group===filter)&&(!liked||f.favorite)).sort((a,b)=>latest(b.f).at-latest(a.f).at);
     const cards=visible.slice(0,limit);
     const canCompare=frames.length+(p.shape?1:0)>1||frames.some(f=>f.revs.length>1);
     const exampleGroup=()=>{
       const choices=starter().frames;
       return '<h3>Green Shoe Garage</h3>'+text('Choose an example to edit. Your saved frames stay in the gallery.')+
       grids(choices.map((f,i)=>{
        const d=latest(f).design;
        return '<article class="ffg-card"><button id="ffg-sample'+i+'">'+thumb(d)+'<b>'+escape(f.name)+'</b></button><div class="ffg-meta">'+escape(d.shape)+' · '+escape(['Printed pin','Circuit plaques','Chip & cord loops','Clip-on brow'][i])+'</div></article>';
       }).join(''),'ffg-pair');
     };
     const bindExamples=()=>starter().frames.forEach((f,i)=>act('sample'+i,()=>{use(designOf(f));setView('3D');activatePanel('design')}));
     show(tool(btn('save','Save current','action',p.shape?'':'disabled')+(frames.length?btn('examples','Examples'):'')+(frames.length?'<select aria-label="Filter by collection" id="ffg-filter">'+opt('','All collections')+categories()+'</select>'+btn('favorites','Favorites','bordered','aria-pressed="'+liked+'"')+(canCompare?btn('compare','Compare'):''):''))+
       (!p.shape?text('Choose a frame shape in the workspace to save a new design.'):'')+
       (!frames.length?exampleGroup():
       !visible.length?text('No frames match these filters. Select All collections or switch off Favorites.'):
       grids(cards.map(({f,i})=>{
         const d=latest(f).design;
         return '<article class="ffg-card"><button id="ffg-info'+i+'">'+thumb(d)+'<b>'+escape(f.name)+'</b></button>'+
           '<div class="ffg-meta">'+escape(f.group)+' · v'+f.revs.length+'<br>'+escape(title(d))+' · '+escape(size(d))+'</div>'+
           tool(btn('use'+i,'Open','bordered')+btn('details'+i,'Manage','')+btn('favorite'+i,f.favorite?'★':'☆','ffg-star','aria-label="Favorite '+escape(f.name)+'" aria-pressed="'+f.favorite+'"'))+'</article>';
       }).join(''))+(visible.length>limit?btn('more','Show more'):'')+text('Opening a frame updates the workspace. Saved versions stay unchanged until you add a snapshot.')),msg);
     if(!frames.length)bindExamples();
     act('examples',()=>{show(tool(btn('back','Back to gallery'))+exampleGroup());bindExamples();act('back',()=>gallery())});
     if(get('filter'))get('filter').value=filter;
     act('save',()=>edit(-1));act('compare',()=>compare());
     act('filter',e=>{filter=e.target.value;limit=6;gallery()},'change');
     act('favorites',()=>{liked=!liked;limit=6;gallery()});
     act('more',()=>{const y=$('dialog').scrollTop;limit+=6;gallery();$('dialog').scrollTop=y});
     for(const {i,f} of cards){
       act('use'+i,()=>use(designOf(f),true));
       act('details'+i,()=>manage(i));act('info'+i,()=>manage(i));
       act('favorite'+i,()=>{const y=$('dialog').scrollTop;write(d=>d.frames[i].favorite=!f.favorite);gallery();$('dialog').scrollTop=y;get('favorite'+i)?.focus({preventScroll:true})});
     }
   }
   function edit(i){
     const f=state.data.frames[i];
     show(tool(btn('back','Back','')+'<b>'+(f?'Frame details':'Save a snapshot')+'</b>')+
      (!f&&state.data.frames.length?'<label>Save to<select id="ffg-target">'+opt(-1,'New design')+state.data.frames.map((entry,n)=>opt(n,entry.name+' · '+entry.group+' · v'+entry.revs.length)).join('')+'</select></label>':'')+
      '<div id="ffg-edit">'+grids(input('name','Design name',f?.name||p.name)+input('group','Collection',f?.group||filter||'My frames',48,'ffg-groups')+input('creator','Creator (optional)',f?.creator||'',64)+input('license','License or reuse terms (optional)',f?.license||'',64), 'ffg-pair')+
      '<datalist id="ffg-groups">'+categories()+'</datalist></div><div id="ffg-caption"></div>'+
      (!f&&p.credit?text('Existing credit · '+p.credit):'')+tool(btn('confirm',f?'Save details':'Save design','action')));
     act('back',()=>f?manage(i):gallery());
     act('target',()=>{
       const adding=+get('target').value>=0;
       get('edit').hidden=adding;get('caption').textContent=adding?'The current workspace becomes the newest version. Older versions are retained.':'';
       get('confirm').textContent=adding?'Add version':'Save design';
     },'change');
     act('confirm',()=>{
       const target=+(get('target')?.value??-1);
       if(target>=0)return snapshot(target);
       const name=clean(get('name').value,48,true),group=clean(get('group').value,48,true);
       const creator=clean(get('creator').value,64),license=clean(get('license').value,64);
       if(state.data.frames.some((entry,k)=>k!==i&&entry.name===name&&entry.group===group))throw Error('This collection already has a frame with that name. Choose a different name or add a version.');
       const item={name,group,creator,license,favorite:f?.favorite||false,revs:f?.revs||[{at:Date.now(),design:validate({...p,name})}]};
       designOf(item);
       write(d=>{if(f)d.frames[i]=item;else d.frames.push(item)});
       filter=group;liked=false;gallery(f?'Details updated.':'Design saved in '+group+'.');
     });
   }
   function snapshot(i){
     const frame=state.data.frames[i];
     const d=validate({...p,name:frame.name});
     const next={...frame,revs:frame.revs.concat({at:Date.now(),design:d})};
     designOf(next);
     write(s=>s.frames[i]=next);
     manage(i,'Saved version '+next.revs.length+'.');
   }
   function remove(type,i){
     const item=state.data[type][i];
     show('<h3>Delete '+escape(item.name)+'?</h3>'+text(type==='frames'?'This deletes all saved versions in this browser. The current workspace will stay as it is.':'This removes the fit profile from this browser. The current workspace will stay as it is.')+
       tool(btn('no','Cancel')+btn('delete','Delete','action')));
     act('no',()=>type==='frames'?manage(i):fits());
     act('delete',()=>{write(db=>db[type].splice(i,1));type==='frames'?gallery('Design deleted.'):fits('Profile deleted.')});
   }
   function manage(i,msg=''){
     const frame=state.data.frames[i],version=frame.revs.length-1;

     show(tool(btn('back','Gallery')+btn('edit','Edit details')+btn('delete','Delete','ffg-delete'))+
       '<h3>'+escape(frame.name)+'</h3>'+text([frame.group,frame.creator,frame.license].filter(Boolean).join(' · '))+
       '<label>Version history<select id="ffg-rev">'+frame.revs.map((r,n)=>opt(n,'v'+(n+1)+' · '+date(r.at),n===version)).reverse().join('')+'</select></label>'+
       '<div id="ffg-review"></div>'+
       tool(btn('load','Open version','action')+btn('remix','Remix')+btn('copy','Duplicate')+btn('project','Download version')+btn('share','Export history'))+
       text('Open a version to edit it in the workspace. Remix creates a working copy with source credits. Save the copy separately to keep it in this gallery.')+
       (p.shape?tool(btn('append','Add current workspace as v'+(version+2))):''),msg);
     const rev=()=>+get('rev').value;
     function review(){
       const d=frame.revs[rev()].design;
       get('review').innerHTML=thumb(d)+text([title(d),size(d),d.credit].filter(Boolean).join(' · '));
     }
     review();act('rev',review,'change');act('back',()=>gallery());act('edit',()=>edit(i));act('delete',()=>remove('frames',i));
     act('append',()=>snapshot(i));
     act('load',()=>use(designOf(frame,rev()),true));act('remix',()=>use(designOf(frame,rev(),true),true));
     act('copy',()=>{
       let n=1,name;
       do{
         const suffix=n===1?' copy':' copy '+n;
         name=frame.name.slice(0,48-suffix.length)+suffix;
         n++;
       }while(state.data.frames.some(f=>f.name===name&&f.group===frame.group));
       const design=validate({...frame.revs[rev()].design,name});
       write(db=>db.frames.push({...frame,name,favorite:false,revs:[{at:Date.now(),design}]}));
       filter=frame.group;liked=false;gallery('Saved '+name+' as a separate frame.');
     });
     act('project',()=>download({app:'Frameform',version:'2.2.0',units:'mm',schema:designOf(frame,rev()).field?3:2,design:designOf(frame,rev())},'Frameform-v'+(rev()+1)+'.frameform'));
     act('share',()=>download({...empty(),frames:[frame]},'Frameform-History'));
   }
   function compare(){
     const designs=p.shape?[p]:[],names=p.shape?['Current workspace']:[];
     for(const entry of state.data.frames)entry.revs.forEach((rev,i)=>{designs.push(rev.design);names.push(entry.name+' · v'+(i+1)+' · '+entry.group)});
     show(tool(btn('back','Gallery')+'<b>Compare frames</b>')+grids(['First design','Second design'].map((label,i)=>'<label>'+label+'<select id="ffg-select'+i+'">'+frameLabels(names,i?designs.length-1:0)+'</select></label>').join(''),'ffg-pair')+'<div id="ffg-compare"></div>'+text('The front views share the same scale. Values that differ are highlighted.'));
     function renderCompare(){
       const list=[0,1].map(i=>designs[+get('select'+i).value]);
       const frontWidths=list.map(d=>overall(outline(d)));
       const pictures=list.map((d,i)=>'<div style="width:'+((frontWidths[i]+14)/(Math.max(...frontWidths)+14)*100)+'%;margin:auto">'+thumb(d)+'</div>');
       const rows=[['Style',title],['Width (mm)',d=>overall(outline(d)).toFixed(1)],['Front color',d=>d.color],['Arm color',d=>d.armColor||d.color],['Hinge',d=>d.hinge],['Bridge style',d=>d.bridgeStyle],['Reach L / R',d=>d.temple+' / '+(d.asym?d.templeR:d.temple)]];
       for(const [k,[label]] of Object.entries(fields)){
         if(!['temple','templeR'].includes(k))rows.push([label,d=>d.trace&&['width','height'].includes(k)?'Traced':d[k]]);
       }
       get('compare').innerHTML=grids(pictures.join(''),'ffg-pair ffg-photos')+'<table><thead><tr><th>Parameter</th><th>First</th><th>Second</th></tr></thead><tbody>'+rows.map(([label,fn])=>{
         const [a,b]=list.map(fn);return '<tr'+(a!==b?' class="ffg-diff"':'')+'><th scope="row">'+escape(label)+'</th><td>'+escape(a)+'</td><td>'+escape(b)+'</td></tr>';
       }).join('')+'</tbody></table>';
     }
     act('back',()=>gallery());act('select0',renderCompare,'change');act('select1',renderCompare,'change');renderCompare();
   }
   function fits(msg=''){
     tab=tabs[1];
     const list=state.data.fits;
     function info(d){
       return [size(d),'Height '+d.height,'Drop '+d.drop,'Bend '+d.bend,'Splay '+d.splay+'°','Tilt '+d.tilt+'°','Wrap '+d.wrap+'°',d.pd?'PD '+d.pd:''].filter(Boolean).join(' · ');
     }
     show(text('Reuse your fit settings on another design. Style, colors, accessories and print settings stay with the design. A traced lens keeps its own opening dimensions.')+
       '<div class="ffg-savefit">'+input('fitname','Profile name','','48')+btn('fit','Save current fit','action')+'</div>'+text(info(p))+
       grids(list.map((f,i)=>'<article class="ffg-card"><b>'+escape(f.name)+'</b>'+text(info(f.values))+tool(btn('apply'+i,'Apply')+btn('remove'+i,'Delete','ffg-delete'))+'</article>').join(''),'ffg-pair')+
       text('Profiles stay in this browser unless you make a full backup. Avoid including personal identifiers when sharing files.'),msg);
     act('fit',()=>{
       const item=validateFit({name:get('fitname').value,values:measures(p)});
       if(list.some(f=>f.name===item.name))throw Error('This profile name is taken. Choose a new name to keep both fits.');
       write(db=>db.fits.push(item));fits('Fit saved.');
     });
     list.forEach((f,i)=>{
       act('remove'+i,()=>remove('fits',i));
       act('apply'+i,()=>{
         const values={...f.values};
         if(p.field){delete values.wrap;delete values.pad}
         if(p.trace){delete values.width;delete values.height}
         use({...p,...values});
       });
     });
   }
   function ideas(){
     tab=tabs[2];
     const master=p.shape?p:{...p,shape:preset().shape};
     const options=[['shape','Shape'],['color','Front color'],['armColor','Arm color'],['rim','Rim width'],['depth','Depth']].filter(([k])=>!master.field||!['depth','rim'].includes(k));
     const locks={shape:!!master.trace,color:false,armColor:false,rim:true,depth:true};
     show('<h3>Lock what you like</h3>'+text('Checked settings stay fixed. Each shuffle creates new variations without changing your workspace.'+(master.trace?' Your custom lens contour stays locked.':'')+(!p.shape?' Starting with your current measurements.':''))+
       tool(options.map(([key,label])=>check('lock-'+key,label,locks[key],key==='shape'&&master.trace)).join(''))+
       '<div id="ffg-options"></div>'+tool(btn('shuffle','Shuffle again','action')));
     let variations=[];
     function generate(){
       if(Object.values(locks).every(Boolean)){get('options').innerHTML=text('Uncheck a setting to create new variations.');get('shuffle').disabled=true;return}
       get('shuffle').disabled=false;
       variations=[];
       const unique=new Set();
       for(let i=0;i<50&&variations.length<4;i++){
         const d=shuffle(master,locks),id=JSON.stringify(options.map(([k])=>d[k]));
         if(unique.has(id))continue;
         unique.add(id);variations.push(d);
       }
       get('options').innerHTML=grids(variations.map((d,i)=>'<article class="ffg-card">'+thumb(d)+'<b>'+escape(title(d))+'</b>'+text(d.rim+' mm rim · '+d.depth+' mm depth')+tool(btn('pick'+i,'Use style','bordered','aria-label="Use style '+(i+1)+'"'))+'</article>').join(''),'ffg-pair');
       variations.forEach((d,i)=>act('pick'+i,()=>use(d)));
     }
     options.forEach(([k])=>act('lock-'+k,e=>{locks[k]=e.target.checked;generate()},'change'));
     act('shuffle',generate);generate();
   }
   function transfer(){
     tab=tabs[3];
     const {frames,fits:savedFits}=state.data;
     show('<h3>Share designs</h3>'+text('A collection includes frame dimensions, applied lens records, traced contours, credits, favorite status and saved versions. Named fit profiles are only included in a full backup. Check personal measurements and reuse terms before sharing.')+
       '<label>Collection<select id="ffg-source">'+opt('','All collections')+categories()+'</select></label>'+
       tool(btn('download','Export frames','action',frames.length?'':'disabled')+btn('backup','Full backup','bordered',frames.length||savedFits.length?'':'disabled'))+
       '<h3>Import a collection or project</h3>'+text('Open a Frameform JSON file. Imported items are added alongside your saved designs. Name conflicts receive a number.')+
       '<label>Choose JSON<input id="ffg-upload" type="file" accept=".json,application/json"></label><div id="ffg-summary"></div>');
     act('download',()=>{
       const name=get('source').value;
       download({...empty(),frames:frames.filter(f=>!name||f.group===name)});
     });
     act('backup',()=>download(state.data,'Frameform-Backup'));
     act('upload',async e=>{
       const upload=e.target,file=upload.files[0],summary=get('summary');summary.replaceChildren();
       message('');
       if(!file)return;
       if(file.size>8*1024*1024)throw Error('Choose a smaller file. Export a single collection to keep it under 8 MB.');
       const raw=await file.text();
       if(!upload.isConnected||upload.files[0]!==file)return;
       let incoming;
       try{incoming=parse(raw,true)}catch(err){throw Error('Import stopped. '+(err instanceof SyntaxError?'Choose a readable Frameform JSON file.':err.message))}
       const next=merge(state.data,incoming);
       const additions=next.frames.length-frames.length,profilesAdded=next.fits.length-savedFits.length;
       if(!additions&&!profilesAdded){message('No new designs or profiles were found.');return}
       summary.innerHTML=text('Ready to add '+additions+' designs and '+profilesAdded+' fit profiles.')+
         tool(btn('merge','Add to collection','action')+btn('cancel','Cancel'));
       act('cancel',()=>transfer());
       act('merge',()=>{commit(state,next);filter='';liked=false;if(additions)gallery('Collection imported.');else fits('Profiles imported.')});
     },'change');
   }
   const renderPane=name=>{
     tab=name;
     [gallery,fits,ideas,transfer][tabs.indexOf(name)]();
   };
   if(state.broken){
     root.querySelector('nav').hidden=true;
     show('<h3>Collection unavailable</h3>'+text('The saved collection could not be read. Download a recovery copy before clearing it. Your current workspace stays intact.')+
       tool(btn('recover','Download recovery copy','action')+btn('clear','Clear damaged data','bordered','disabled')));
     act('recover',()=>{download(state.raw,'Frameform-Recovery');get('clear').disabled=false});
     act('clear',()=>{show(text('This permanently removes the damaged collection, including any saved versions and fit profiles.')+tool(btn('confirm','Clear collection','action')));
       act('confirm',()=>{if(localStorage.getItem(key)!==state.raw)throw Error('Collection changed. Reopen this window.');localStorage.removeItem(key);open()})});
     return;
   }
   if(state.volatile)get('storage').innerHTML='<p class="notice">Local storage is unavailable. This session will be lost on reload. Make a full backup in Transfer before leaving.</p>';
   tabs.forEach((name,i)=>act('tab'+i,()=>renderPane(name)));
   renderPane(tab);
 }
 return {open,store,starter};
})();
function collectionDialog(tab='Gallery'){ffCollection.open(tab)}
function galleryDesigns(){return ffCollection.store()}
