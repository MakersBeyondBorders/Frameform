const fieldPlaces={
  span:'widthFit',wrap:'bridgeFit',nose:'bridgeFit',pad:'bridgeFit',templeR:'templeFit',bend:'armFit',drop:'armFit',tilt:'armFit',splay:'armFit',
  pd:'eyeFit',pupilHeight:'eyeFit',play:'pivotFit',gap:'pivotFit',rim:'rimBuild',depth:'rimBuild',brow:'rimBuild',groove:'rimBuild',bevel:'rimBuild'
};
let exploded=false,foldAngle=0,anim=null,motionToken=0,currentPanel='design';
function stopPose(){
 exploded=false;foldAngle=0;cancelAnimationFrame(anim);anim=null;motionToken++;
 $('explode').setAttribute('aria-pressed',false);
 $('angle').value=0;$('motion').textContent='';$('animate').innerHTML='<i>'+icon('play')+'</i>Fold';
}
function displayPose(){
 if(!m)return;
 if(fieldSingle())return fieldPose();
 if(foldAngle>0)return {...(p.field?m.parts:{front:m.front}),...armParts(p,m,foldAngle)};
 if(!exploded)return;
 const components={};
 for(const [key,part] of Object.entries(m.parts)){
   const side=key.startsWith('right')?-1:key.startsWith('left')?1:0;
   const pin=key.endsWith('-pin'),support=key.endsWith('-mount');
   const capture=key.endsWith('retainer')||key.endsWith('liner');
   const offset=capture?(key.endsWith('retainer')?-34:key.endsWith('rear-liner')?-24:-12):key==='front'||key==='front-rim'?0:key==='rear-rim'?-13:pin||support?-25:side?-52:22;
   components[key]={...part,v:part.v.map(([x,y,z])=>[x+side*(support||pin||capture?0:8),y+(pin?23:0),z+offset])};
 }
 return components;
}
function openingLabel(){
 if(!m)return '';
 const L=frameBounds(m.lens),R=frameBounds(m.lensR);
 return 'Left '+(+L.w.toFixed(2))+' × '+(+L.h.toFixed(2))+' · Right '+(+R.w.toFixed(2))+' × '+(+R.h.toFixed(2));
}
function sizeLabel(){
 return (p.trace?'Traced':p.width)+' □ '+p.bridge+' – '+p.temple+(p.asym?' / '+p.templeR:'');
}
function pickStyle(shape,fit=false){
 if(p.trace)return;
 change({...p,shape,...(fit?{height:suggestedHeight[shape],brow:shape==='Browline'?3.5:0}:{} )});
}
function makeTiles(){
 const choices=Object.keys(profiles).slice(0,6);
 if(p.shape&&!choices.includes(p.shape))choices[5]=p.shape;
 if($('shapes').dataset.last===choices[5])return;
 $('shapes').dataset.last=choices[5];$('shapes').replaceChildren();
 for(const shape of choices){
  const b=document.createElement('button');b.dataset.shape=shape;b.innerHTML=shapeTile(shape)+shape;
  b.onclick=()=>pickStyle(shape);$('shapes').append(b);
 }
}
function styleDialog(){
 const grid=Object.keys(profiles).map(shape=>'<button data-pick="'+shape+'" aria-pressed="'+(p.shape===shape)+'">'+shapeTile(shape)+shape+'</button>').join('');
 dialog('Frame styles','<div id="styleSheet"><label><input type="checkbox" id="suggested"> Use the suggested height and brow for each style</label><div id="allShapes">'+grid+'</div></div>');
 $('allShapes').querySelectorAll('button').forEach(b=>b.onclick=()=>{pickStyle(b.dataset.pick,$('suggested').checked);$('dialog').close()});
}
function activatePanel(name){
 const prev=currentPanel;currentPanel=name;
 for(const b of document.querySelectorAll('[data-panel]'))b.setAttribute('aria-pressed',b.dataset.panel===name);
 document.querySelectorAll('.toolPage').forEach(el=>el.hidden=el.id!==(name==='easy'?'ez-panel':name));
 if(name==='fit')$('templeFit').prepend($('c-temple'));else $('basic').append($('c-temple'));
 if(name!=='build'&&foldAngle){stopPose();requestDraw()}
 fd('tray').hidden=name!=='field'||!p.field;
 if(name==='field'&&p.field){updateField();fieldCamera()}
 else if(prev==='field'&&name!=='field'){stopPose();setView('3D')}
 $('scroll').scrollTop=0;
 if(innerWidth<=800)window.scrollTo(0,0);
}
function updateTools(){
 makeTiles();
 document.querySelectorAll('[data-shape]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.shape===p.shape));
 for(const k of ['mirror','reclaim','mob-mirror','mob-reclaim','explode','reference','gauge','rings','factory','decorate','mockup','paper','animate','quickcheck','angle','totalN','totalWidth'])$(k).disabled=!m;
 $('lock').hidden=!p.trace;$('showStyles').hidden=$('shapes').hidden=!!p.trace;
 $('c-width').hidden=$('c-height').hidden=!!p.trace;
 if(p.trace&&m)$('lock').querySelector('p').textContent=openingLabel()+' mm. Unlock in Lens lab to change styles.';
 $('dual').checked=!!p.armColor;$('armColor').hidden=!p.armColor;$('armColor').value=p.armColor||p.color;
 $('asym').checked=p.asym;$('split').checked=p.split;
 $('c-templeR').hidden=!p.asym;$('c-temple').querySelector('label').textContent=p.asym?'Left reach':'Temple reach';
 for(const b of $('bridgeStyle').children)b.setAttribute('aria-pressed',b.textContent===p.bridgeStyle);
 $('hinge').value=p.hinge;
 $('animation').hidden=p.hinge==='fixed';$('c-play').hidden=['fixed','flexure'].includes(p.hinge);
 $('c-bevel').hidden=!p.groove&&!p.split;
 if(!m)return;
 const w=overall(m),min=Math.round((w-2*p.span)*2)/2;
 for(const key of ['totalWidth','totalN']){const u=$(key);u.min=min;u.max=min+12;u.value=Math.round(w*2)/2}
 $('totalWidth').style.setProperty('--fill',p.span/6*100+'%');
 $('widthHint').textContent='Actual width '+w.toFixed(1)+' mm. Fine-tune between '+min+' and '+(min+12)+' mm using the endpieces. Change the lens or bridge size for a wider range.';
 $('rimHint').textContent='A 90° V-groove seats the lens edge. Zero depth leaves a plain opening.'+(p.split?' The two rim halves meet at the groove plane and need separate retention.':'')+(p.wrap?' Bowed fronts need support.':'');
 const issues=p.mods?modularIssues(p):[];
 if(m.modError)issues.push(m.modError);
 $('advice').hidden=!issues.length;$('advice').textContent=issues.join(' ');
}
function bindTools(){
 for(const [key,fn] of Object.entries({collection:()=>collectionDialog(),reclaim:reclaimDialog,mirror:mirrorDialog})){
    $(key).onclick=$('mob-'+key).onclick=fn;
 }
 $('advice').onclick=modularDialog;
 $('decorate').onclick=modularDialog;$('factory').onclick=factoryDialog;
 $('profilesBtn').onclick=()=>collectionDialog('Fit profiles');$('shuffle').onclick=()=>collectionDialog('Shuffle');
 $('showStyles').onclick=styleDialog;$('editLens').onclick=reclaimDialog;
 $('dual').onchange=e=>change({...p,armColor:e.target.checked?(p.color==='#242527'?'#ec531c':'#242527'):null});
 $('armColor').oninput=e=>change({...p,armColor:e.target.value},true);$('armColor').onchange=freeze;
 $('asym').onchange=e=>change({...p,asym:e.target.checked,templeR:p.asym?p.templeR:p.temple});
 $('split').onchange=e=>change({...p,split:e.target.checked});
 $('totalWidth').oninput=e=>change({...p,span:(+e.target.value- +e.target.min)/2},true);
 $('totalWidth').onchange=freeze;
 $('totalN').onchange=e=>{
  const el=e.target;
  if(!el.value||!el.validity.valid){notify('Choose a width between '+el.min+' and '+el.max+' mm in 0.5 mm steps.');updateTools();return}
  change({...p,span:(+el.value- +el.min)/2});
 };
 $('totalN').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
 for(const s of ['Arch','Keyhole','Saddle']){
  const b=document.createElement('button');b.textContent=s;b.onclick=()=>change({...p,bridgeStyle:s});$('bridgeStyle').append(b);
 }
 for(const [key,label] of Object.entries({fixed:'Fixed tab',...hingeModes})){
   const o=document.createElement('option');o.value=key;o.textContent=label;$('hinge').append(o);
 }
 $('hinge').onchange=e=>change({...p,hinge:e.target.value});
 document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>activatePanel(b.dataset.panel));
 $('reference').onclick=()=>{
   if(!p.pd){notify('Enter your measured pupil distance in millimeters first.');$('n-pd').focus();return}
   measuring=true;setView('Front',true);
 };
 $('paper').onclick=printSheet;
 for(const k of ['gauge','rings','mockup'])$(k).onclick=()=>k==='rings'&&p.field?fieldDialog():runExport(k);
 $('explode').onclick=()=>{
  const on=!exploded;stopPose();exploded=on;setView('3D');$('explode').setAttribute('aria-pressed',on);
 };
 $('assemblyHelp').onclick=()=>dialog('Assembly instructions','<h3>Joint</h3><p id="jointNotes"></p><p id="accessoryNotes"></p><p class="notice">'+warning+'</p>')||assemblyText();
 $('angle').oninput=e=>{
   const cur=+e.target.value;stopPose();measuring=false;foldAngle=cur;$('angle').value=cur;updatePose();requestDraw(true);
 };
 $('angle').onchange=checkPose;
 $('animate').onclick=animateHinge;$('quickcheck').onclick=sweepPoses;
}
function assemblyText(){
 $('jointNotes').textContent=hingeHelp(p);
 $('accessoryNotes').textContent=p.mods?modularHelp(p):'Test the slot before final assembly. Keep joint adhesive away from moving surfaces.';
}
function updatePose(){
 $('animate').innerHTML='<i>'+icon('play')+'</i>'+(foldAngle>90?'Open':'Fold');
 $('motion').textContent='Left '+Math.min(90,Math.round(foldAngle))+'° · Right '+Math.max(0,Math.round(foldAngle)-90)+'°'+(p.mods?' · Accessories hidden':'');
}
function animateHinge(){
 const start=foldAngle,dest=start>90?0:180;stopPose();measuring=false;
 const then=performance.now(),duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:2100;
 function tick(now){
  const r=duration?Math.min(1,(now-then)/duration):1;
  foldAngle=start+(dest-start)*(.5-.5*Math.cos(r*Math.PI));
  $('angle').value=foldAngle;updatePose();requestDraw(r<1);
  if(r<1)anim=requestAnimationFrame(tick);else checkPose();
 }
 anim=requestAnimationFrame(tick);
}
function collisionsAt(a){
 return foldCollision({...(p.field?m.parts:{front:m.front}),...armParts(p,m,a)});
}
function checkPose(){
 const collisions=collisionsAt(foldAngle);updatePose();
 $('motion').textContent+=collisions.length?' · Interference between '+collisions[0].join(' and ')+'. Try shorter arms or a wider front.':' · No crossing detected in this pose.';
}
async function sweepPoses(){
 stopPose();measuring=false;
 const token=motionToken;
 for(let a=0;a<=180;a+=10){
   if(token!==motionToken||!m)return;
   const hits=collisionsAt(a);
   if(hits.length){foldAngle=a;$('angle').value=a;checkPose();requestDraw();return}
   $('motion').textContent='Checking pose '+(a/10+1)+' of 19…';
   await new Promise(resolve=>setTimeout(resolve,0));
 }
 if(token!==motionToken)return;
 $('motion').textContent='No arm crossings in 19 sampled poses. Check the complete path on a physical sample.'+(p.mods?' Accessories excluded.':'');
 requestDraw();
}
