const palette={'Ink':'#242527','Ember':'#ec531c','Honey':'#d19949','Pine':'#226255','Cobalt':'#3054b3','Mulberry':'#81334c','Lilac':'#b297cf'};
const designKey='green-shoe.frameform.v2.1',legacyKey='green-shoe.frameform.v1',costKey=legacyKey+'.filament';
const blank=()=>({name:'Untitled frame',...defaults,shape:null});
const preset=()=>({...blank(),shape:defaults.shape});
const baseCam=()=>({yaw:0.49,pitch:0.325,zoom:1,mode:'3D'});
let p=preset(),m,rate={price:20,density:1.24},cam=baseCam(),measuring=false;
let past=[],future=[],pending,saveTimer,drawing,idle,noticeTimer,corrupt=false;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function setStatus(s,warn=false){$('status').textContent=s;$('saveInfo').title=s;$('saveInfo').classList.toggle('warn',warn);$('saveInfo').setAttribute('aria-label',s)}
function notify(msg){const t=$('toast');t.textContent=msg;t.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>t.hidden=true,4300)}
function persist(){
  const key=Easy.active?Easy.key:designKey;
  clearTimeout(saveTimer);
  try{
    if(corrupt){const prev=localStorage.getItem(key);if(prev)localStorage.setItem(key+'.recovery',prev);corrupt=false}
    localStorage.setItem(key,projectJSON());setStatus('Saved locally');
  }catch{setStatus('Unsaved · save file',true)}
}
function queueSave(){
  setStatus('Saving…');clearTimeout(saveTimer);saveTimer=setTimeout(persist,320);
}
function restore(){
  try{
    const file=localStorage.getItem(designKey)??localStorage.getItem('green-shoe.frameform.v2')??localStorage.getItem(legacyKey);
    if(file)p=parseProject(file);
    const r=JSON.parse(localStorage.getItem(costKey));
    if(r&&validRate(r))rate=r;
    if(!localStorage.getItem(designKey))persist();
  }catch{corrupt=true;setStatus('Check local save',true);notify('Local data was unavailable. Save a JSON copy from File.')}
}
function freeze(){
  if(pending&&!same(pending,p)){past.push(pending);if(past.length>75)past.shift();future=[]}
  pending=null;historyState();
}
function historyState(){$('undo').disabled=!past.length&&!pending;$('redo').disabled=!future.length}
function change(next,live=false){
  if(next.field){
   const errors=SnapRim.limits(next);
   if(errors.length){notify(errors.join(' '));refresh(false);return false}
 }
 if(!live)freeze();
  if(same(p,next))return;
  pending??=p;
  const rebuild=Object.keys(next).some(k=>!['name','credit','color','armColor'].includes(k)&&next[k]!==p[k])||!!next.mods;
  p=next;queueSave();if(!live)freeze();refresh(rebuild,live);
}
function travel(src,dst){
  freeze();if(!src.length)return;
  dst.push(p);p=src.pop();queueSave();refresh();
}
function pathSVG(pts){return 'M'+pts.map(a=>a.map(x=>+x.toFixed(3)).join(',')).join('L')+'Z'}
function shapeTile(shape){
  const ht=suggestedHeight;
  const {outer,lens}=outline({...defaults,shape,rim:5.7,height:ht[shape]});
  return '<svg viewBox="-74 -34 148 68" aria-hidden="true"><path fill-rule="evenodd" d="'+[outer,lens,flip(lens)].map(pathSVG).join('')+'" transform="scale(1 -1)"/></svg>';
}
function controls(){
 makeTiles();
 for(const [name,color] of Object.entries(palette)){
  const b=document.createElement('button');b.style.setProperty('--color',color);b.title=name;b.setAttribute('aria-label',name);
  b.dataset.color=color;b.innerHTML='<i>'+icon('check')+'</i>';b.onclick=()=>change({...p,color});$('colors').append(b);
 }
 $('colors').insertAdjacentHTML('beforeend','<label class="picker" title="Custom color"><i>'+icon('plus')+'</i><input type="color" id="custom" aria-label="Custom frame color"></label>');
 $('custom').oninput=e=>change({...p,color:e.target.value},true);$('custom').onchange=freeze;
 for(const [i,[key,[label,min,max,step]]] of Object.entries(fields).entries()){
  const unit=fields[key][4]||'mm';
  const html='<div id="c-'+key+'" class="control"><label for="'+key+'">'+label+'</label><input id="'+key+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'"><div class="number"><input id="n-'+key+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'" inputmode="decimal" aria-label="'+label+' in '+(unit==='mm'?'millimeters':'degrees')+'"><span>'+unit+'</span></div></div>';
  $(fieldPlaces[key]||'basic').insertAdjacentHTML('beforeend',html);
  const slider=$(key),num=$('n-'+key);
  slider.oninput=()=>change({...p,[key]:key==='pd'&&+slider.value>0&&+slider.value<50?(p.pd>=50?0:50):+slider.value},true);
  slider.onchange=freeze;
  num.onfocus=()=>num.select();
  num.onkeydown=e=>{if(e.key==='Enter')num.blur();if(e.key==='Escape'){num.value=p[key];num.blur()}};
  num.onchange=()=>{
   if(key==='pd'&&+num.value>0&&+num.value<50){num.value=p.pd;notify('Use 50–80 mm or enter 0 to hide pupil markers.');return}
   if(!num.value||!num.validity.valid){num.value=p[key];notify(label+' must be '+min+'–'+max+' '+unit+' in '+step+' '+unit+' steps.');return}
   change({...p,[key]:+num.value});
  };
 }
}
function refresh(rebuild=true,live=false){
 if(rebuild){stopPose();try{m=p.shape?buildModel(p):null}catch(error){m=null;notify('Could not build this combination. Undo or reset. '+error.message)}}
 $('name').textContent=p.name;
 const width=m?overall(m):0;
 $('sizes').innerHTML=m?'<b>'+sizeLabel()+'</b><em></em>'+width.toFixed(1)+' mm wide':'New design';
 $('empty').hidden=!!m;
 for(const id of ['export','measure','test','print','zoomIn','zoomOut','home'])$(id).disabled=!m;
 for(const b of document.querySelectorAll('[data-shape]'))b.setAttribute('aria-pressed',b.dataset.shape===p.shape);
 for(const b of document.querySelectorAll('[data-color]'))b.setAttribute('aria-pressed',b.dataset.color===p.color);
 const colorName=Object.keys(palette).find(k=>palette[k]===p.color);
 $('custom').value=p.color;$('custom').parentElement.setAttribute('aria-pressed',!colorName);
 $('shade').textContent=colorName||p.color.toUpperCase();
 for(const [key,[,min,max]] of Object.entries(fields)){
   const s=$(key);s.value=p[key];s.style.setProperty('--fill',100*(p[key]-min)/(max-min)+'%');
   $('n-'+key).value=p[key];
 }
 updateTools();updateField();historyState();updateStats();if(Easy.active)Easy.sync();requestDraw(live);
}
function overall(q){return Math.max(...q.outer.map(a=>a[0]))-Math.min(...q.outer.map(a=>a[0]))}
function updateStats(){
 const grams=m?mass(m,rate):0;
 $('parts').innerHTML='<i>'+icon('cube')+'</i>'+(m?Object.keys(m.parts).length+' parts':'0 parts');
 $('mass').innerHTML='<i>'+icon('weight')+'</i>'+grams.toFixed(1)+' g';
 $('cost').innerHTML='<i>'+icon('spool')+'</i>~$'+(grams*rate.price/1000).toFixed(2)+' filament <i>'+icon('info')+'</i>';
}
function setView(mode,keepMeasure=false){
 cam=baseCam();cam.mode=mode;
 if(keepMeasure)stopPose();
 if(mode!=='3D'){cam.yaw=mode==='Side'?Math.PI/2:0;cam.pitch=mode==='Top'?Math.PI/2:0}
 if(!keepMeasure)measuring=false;requestDraw();
}
function requestDraw(fast=false){
 cancelAnimationFrame(drawing);clearTimeout(idle);
 drawing=requestAnimationFrame(()=>{
   if(!m)measuring=false;
   document.body.classList.toggle('fieldSingle',fieldSingle());
   $('sizes').innerHTML=fieldSingle()?'<b>'+sideTitle(fieldSide)+' eye · '+(fieldView==='apart'?'Exploded':'Fitted')+'</b><em></em>'+SnapRim.seat(p.field,fieldSide)+' mm pocket':m?'<b>'+sizeLabel()+'</b><em></em>'+overall(m).toFixed(1)+' mm wide':'New design';
   if(Easy.active&&m)$('sizes').textContent=overall(m).toFixed(1)+' mm wide · Fixed arms';
   $('measure').setAttribute('aria-pressed',measuring);
   for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===cam.mode);
   $('hint').innerHTML='<i>'+icon(measuring?'ruler':'orbit')+'</i>'+(measuring?'Measurements in mm':'Drag to rotate');
   const cv=$('preview'),q=render(cv,m,p,{...cam,pose:displayPose()},fast);
   if(measuring&&q)dimensions(cv,q);
   axes();
   if(fast)idle=setTimeout(()=>requestDraw(),105);
 });
}
function axes(){
 const {yaw:a,pitch:b}=cam,s=Math.sin(a),c=Math.cos(a),h=Math.sin(b),k=Math.cos(b);
 const axes=[[c,s*h,s*k,'X','#d7634d'],[0,-k,h,'Y','#559274'],[-s,c*h,c*k,'Z','#547cbb']];
 $('origin').innerHTML='<svg viewBox="-43 -43 86 86">'+axes.sort((a,b)=>a[2]-b[2]).map(([x,y,z,l,color])=>Math.hypot(x,y)<.28?'':'<path d="M0 0L'+x*23+' '+y*23+'" stroke="'+color+'" stroke-width="1.75"/><text x="'+x*33+'" y="'+(y*33+4)+'" font-size="12" font-weight="700" fill="'+color+'" text-anchor="middle">'+l+'</text>').join('')+'<circle r="3.6" fill="#72736e"/></svg>';
}
function dimensions(cv,q){
 const {project,dpr}=q,ctx=cv.getContext('2d'),w=cv.clientWidth;
 ctx.save();ctx.lineWidth=dpr;ctx.font='bold '+(w<500?12:14)*dpr+'px DM, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 function ruler(a,b,label,ox=0,oy=0){
   const [x,y]=project(...a,0),[X,Y]=project(...b,0);
   const dx=ox*dpr,dy=oy*dpr,u=x+dx,v=y+dy,U=X+dx,V=Y+dy;
   ctx.strokeStyle='#535955';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.lineTo(U,V);ctx.lineTo(X,Y);
   const m=x===X?4*dpr:0,n=y===Y?4*dpr:0;
   for(const [i,j] of [[u,v],[U,V]]){ctx.moveTo(i-m,j-n);ctx.lineTo(i+m,j+n)}
   ctx.stroke();const cx=(u+U)/2,cy=(v+V)/2,tw=ctx.measureText(label).width+9*dpr;
   ctx.fillStyle='#f7f7f5';ctx.fillRect(cx-tw/2,cy-10*dpr,tw,20*dpr);ctx.fillStyle='#222';ctx.fillText(label,cx,cy);
 }
 const L=frameBounds(m.lens),R=frameBounds(m.lensR),F=frameBounds(m.outer);
 ruler([F.x0,F.y1],[F.x1,F.y1],F.w.toFixed(1)+' mm',0,-21);
 ruler([R.x0,0],[R.x1,0],+R.w.toFixed(2));
 ruler([R.x1,-5],[L.x0,-5],p.bridge,0,w<500?19:26);
 ruler([L.x0+L.w/2,L.y0],[L.x0+L.w/2,L.y1],+L.h.toFixed(2));
 if(p.pd){
   for(const sign of [1,-1]){
    const [x,y]=project(sign*p.pd/2,p.pupilHeight,0);
    ctx.beginPath();ctx.arc(x,y,dpr*6,0,Math.PI*2);ctx.fillStyle='#fffe';ctx.fill();ctx.strokeStyle='#0063b4';ctx.lineWidth=2*dpr;ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,dpr*2.3,0,Math.PI*2);ctx.fillStyle='#0063b4';ctx.fill();
   }
 }
 ctx.restore();
}
function orbit(dx,dy){
 if(cam.mode==='Front'||cam.mode==='Top'||cam.mode==='Side')cam.mode='3D';
 measuring=false;cam.yaw+=dx;cam.pitch=Math.max(-1.57,Math.min(1.57,cam.pitch+dy));requestDraw(true)
}
function zoom(f){cam.zoom=Math.max(.5,Math.min(3,cam.zoom*f));requestDraw(true)}
function bindCamera(){
 const cv=$('preview'),pointers=new Map();
 const separation=()=>distance(...pointers.values());
 cv.onpointerdown=e=>{if(e.button!==0)return;cv.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])};
 cv.onpointermove=e=>{
   if(!pointers.has(e.pointerId))return;
   const [x,y]=pointers.get(e.pointerId),d=pointers.size===2?separation():0;
   pointers.set(e.pointerId,[e.clientX,e.clientY]);
   if(d>0)zoom(separation()/d);else if(pointers.size===1)orbit(-(e.clientX-x)*.009,(e.clientY-y)*.009);
 };
 cv.onlostpointercapture=cv.onpointercancel=cv.onpointerup=e=>pointers.delete(e.pointerId);
 cv.addEventListener('wheel',e=>{if(innerWidth<=800&&!e.ctrlKey)return;e.preventDefault();zoom(Math.exp(-e.deltaY*.0016))},{passive:false});
 cv.onkeydown=e=>{
  const k=e.key;
  if(k.startsWith('Arrow')){e.preventDefault();orbit(k==='ArrowLeft'?.15:k==='ArrowRight'?-.15:0,k==='ArrowUp'?-.15:k==='ArrowDown'?.15:0)}
  if(k==='+'||k==='=')zoom(1.15);if(k==='-')zoom(1/1.15);if(k==='Home')fieldSingle()?fieldCamera():setView('3D');
 };
 $('zoomIn').onclick=()=>zoom(1.16);$('zoomOut').onclick=()=>zoom(1/1.16);$('home').onclick=()=>fieldSingle()?fieldCamera():setView('3D');
 $('measure').onclick=()=>{measuring=!measuring;setView(measuring?'Front':'3D',true)};
 $('expand').onclick=()=>{
   const on=document.body.classList.toggle('expanded');$('expand').setAttribute('aria-pressed',on);
   $('expand').innerHTML='<i>'+icon(on?'collapse':'expand')+'</i>';
   $('expand').title=on?'Show controls':'Expand preview';$('expand').setAttribute('aria-label',$('expand').title);
 };
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
 new ResizeObserver(()=>requestDraw()).observe(cv);
}
controls();bindCamera();restore();bindFiles();bindTools();bindField();refresh();
if(p.field||location.hash==='#field-mode')showField();
Easy.bind();
window.addEventListener('hashchange',Easy.route);
