// Face alignment runs on a downsampled grayscale copy of the *current* frame.
// No matching across sessions. Only the static detector weights are cached.
const ffMirrorDetect = (() => {
  let treeBytes, words;
  function classify(gray,stride,x,y,size) {
    // The PICO facefinder stream stores a four-word header followed by 468
    // depth-six trees. Each tree has 63 pixel tests, 64 leaves and a rejection threshold.
    let score=0;
    for(let base=4;base<words.length;base+=128) {
      let node=0;
      for(let k=0;k<6;k++){
        const j=(base+node)*4;
        const i1=(y+((size*treeBytes[j])>>8))*stride+x+((size*treeBytes[j+1])>>8);
        const i2=(y+((size*treeBytes[j+2])>>8))*stride+x+((size*treeBytes[j+3])>>8);
        node=2*node+1+(gray[i1]<=gray[i2]);
      }
      score+=words[base+node];
      if(score<=words[base+127])return 0;
    }
    return score-words[words.length-1];
  }
  function estimateEyes(gray,w,h,box) {
    // Score small dark discs with lighter sclera and balanced circular gradients
    // near each expected eye. Pair candidates to avoid brows and frame edges.
    const {x,y,s}=box;
    function eye(side){
      const ex=x+side*.185*s,ey=y-.09*s,step=Math.max(1,Math.floor(s/138));
      const best=[];
      for(let j=Math.round(ey-.115*s);j<=ey+.11*s;j+=step){
        for(let i=Math.round(ex-.105*s);i<=ex+.105*s;i+=step){
          const center=j*w+i,deltaX=(i-ex)/s,deltaY=(j-ey)/s;
          const penalty=1150*deltaX*deltaX+1080*deltaY*deltaY;
          let score=-1e6;
          for(const size of [.024,.035,.048]){
            const a=Math.max(1,Math.round(size*s*.48)), b=Math.max(a+1,Math.round(size*s*1.35));
            const t=b*w;
            const inner=(gray[center]*2+gray[center-a]+gray[center+a]+gray[center-a*w]+gray[center+a*w])/6;
            const left=(gray[center-b]+gray[center-b-a*w]+gray[center-b+a*w])/3;
            const right=(gray[center+b]+gray[center+b-a*w]+gray[center+b+a*w])/3;
            const below=(gray[center+t]+gray[center+t-a]+gray[center+t+a])/3;
            const above=(gray[center-t]+gray[center-t-a]+gray[center-t+a])/3;
            const disc=(left+right)*.29+below*.27+above*.15-inner;
            const balance=Math.abs(left-right)*.19+Math.abs(above-below)*.10;
            score=Math.max(score,disc-balance-inner*.10-penalty);
          }
          if(best.length<12||score>best[best.length-1].score){
            best.push({x:i,y:j,score});best.sort((a,b)=>b.score-a.score);
            if(best.length>12)best.pop();
          }
        }
      }
      return best;
    }
    const L=eye(-1),R=eye(1);
    let pair,score=-Infinity;
    for(const a of L)for(const b of R){
      const test=a.score+b.score-1280*((b.x-a.x)/s-.37)**2-1680*((b.y-a.y)/s)**2;
      if(test>score){pair=[[a.x,a.y],[b.x,b.y]];score=test}
    }
    return pair;
  }
  return function(gray,w,h,live=false,prior=null) {
    if(!words){
      treeBytes=Int8Array.from(atob(ffMirrorModel),c=>c.charCodeAt(0));
      words=new Float32Array(treeBytes.buffer);
    }
    const hits=[],limit=Math.min(w,h);
    const begin=prior?prior.s*.84:limit*(live?.24:.13),end=prior?Math.min(limit-2,prior.s*1.18):limit-2;
    for(let s=Math.max(36,Math.round(begin));s<=end;s=Math.ceil(s*(live?1.13:1.095))){
      const pad=Math.ceil(s/2),step=Math.max(2,Math.floor(s*(live?.074:.051)));
      const tx=prior?Math.max(pad,Math.round(prior.x-2*step)):pad,ty=prior?Math.max(pad,Math.round(prior.y-2*step)):pad;
      const ex=prior?Math.min(w-pad,tx+5*step):w-pad,ey=prior?Math.min(h-pad,ty+5*step):h-pad;
      for(let y=ty;y<ey;y+=step)for(let x=tx;x<ex;x+=step){
        const q=classify(gray,w,x,y,s);
        if(q>0)hits.push({x,y,s,q});
      }
    }
    hits.sort((a,b)=>b.q-a.q);
    let chosen,maximum=0;
    for(const a of hits.slice(0,20)){
      let x=0,y=0,s=0,total=0,n=0;
      for(const b of hits)if(Math.abs(b.s-a.s)<a.s*.44&&Math.hypot(b.x-a.x,b.y-a.y)<a.s*.24){
        x+=b.q*b.x;y+=b.q*b.y;s+=b.q*b.s;total+=b.q;n++;
      }
      const score=total*(a.s/limit)**.8;
      if(n>=2&&total>=(live?9:16)&&score>maximum){
        maximum=score;chosen={x:x/total,y:y/total,s:s/total};
      }
    }
    if(!chosen)return null;
    return {box:chosen,eyes:estimateEyes(gray,w,h,chosen)};
  };
})();

// The estimate below propagates a chosen two-pixel placement tolerance per
// endpoint. Perspective, head pose and lens distortion are outside this bound.
function ffMirrorEstimate(length,ref,mm,displayRatio) {
  const error=4/displayRatio;
  if(!(ref>error&&length>0&&mm>0))return null;
  const nominal=length*mm/ref;
  return {nominal,low:Math.max(0,length-error)*mm/(ref+error),high:(length+error)*mm/(ref-error)};
}

function mirrorDialog(){
  if(!m){notify('Choose a frame shape to try on.');return}
  const dlg=$('dialog'),u=id=>$('ffm-'+id);
  const title='Virtual try-on';
  const measuredPD=Number.isFinite(p.pd)&&p.pd>=40&&p.pd<=90;
  const slider=(id,name,min,max,value,unit)=>'<label class="ffm-slide"><span>'+name+'</span><output id="ffm-v'+id+'"></output><input type="range" id="ffm-'+id+'" min="'+min+'" max="'+max+'" value="'+value+'" step="1" data-default="'+value+'" data-unit="'+unit+'"></label>';
  dialog(title,`
   <section id="ffm-main">
    <input type="file" id="ffm-file" accept="image/png,image/jpeg,image/webp,image/avif" hidden>
    <video id="ffm-video" autoplay playsinline muted aria-hidden="true"></video>
    <div id="ffm-bake" aria-hidden="true"></div>
    <div id="ffm-start">
      <div id="ffm-welcome" aria-hidden="true"></div>
      <h3>See your frame on you</h3>
      <p>Look straight ahead in good light, with your eyes and the sides of your face visible. Take off any glasses.</p>
      <div class="ffm-flex"><button id="ffm-upload" class="action">Choose photo</button><button class="bordered" id="ffm-camera">Use camera</button></div>
      <p class="small">Your portrait stays on this device. Close the mirror to clear the image and stop the camera.</p>
    </div>
    <div id="ffm-space" hidden>
      <div id="ffm-scene">
        <div class="ffm-flex ffm-bar">
          <button id="ffm-replace" class="bordered">Change photo</button>
          <button id="ffm-live" class="bordered">Use camera</button>
          <button id="ffm-capture" class="action" hidden>Freeze camera</button>
          <button id="ffm-track" class="bordered">Find eyes</button>
        </div>
        <div id="ffm-pair">
          <div class="ffm-pane">
            <div id="ffm-hot">
              <canvas id="ffm-a" aria-label="Current frame on portrait"></canvas>
              <button id="ffm-pin0" class="ffm-handle" hidden></button>
              <button id="ffm-pin1" class="ffm-handle" hidden></button>
            </div>
            <b id="ffm-caption"></b>
          </div>
          <div id="ffm-other" class="ffm-pane" hidden>
            <canvas id="ffm-b" aria-label="Alternative frame on portrait"></canvas>
            <b id="ffm-captionB"></b>
          </div>
        </div>
        <div class="ffm-flex ffm-markers" id="ffm-points" role="group" aria-label="Position points on the first portrait">
          <button data-mark="none">Hide points</button>
          <button data-mark="eyes">Eyes</button>
          <button data-mark="rule">Ruler</button>
          <button data-mark="face">Face</button>
          <button data-mark="bridge">Bridge</button>
        </div>
        <p id="ffm-tip" class="small"></p>
        <div id="ffm-scale">
          <label>Set scale with<select id="ffm-reference"><option value="none">Visual estimate</option><option value="pd">Known pupil distance</option><option value="ruler">Ruler in photo</option></select></label>
          <label id="ffm-mmLabel" hidden><span id="ffm-mmName">Distance (mm)</span><input type="number" id="ffm-mm" inputmode="decimal" step="0.1"></label>
        </div>
        <p id="ffm-reading" class="small"></p>
      </div>
      <div id="ffm-tools">
        <label>Compare with<select id="ffm-compare"><option value="">Current frame only</option></select></label>
        <label>Lens preview<select id="ffm-tint">
          <option value="">Clear</option><option value="#1e2934">Smoke</option>
          <option value="#883d0a">Amber</option><option value="#156356">Green</option>
          <option value="#a92a58">Rose</option><option value="#234fa2">Blue</option>
        </select></label>
        ${slider('opacity','Tint strength',5,90,50,'%')}
        <div class="ffm-flex ffm-heading"><b>Adjust preview</b><button id="ffm-reset">Reset</button></div>
        ${slider('zoom','Size',65,145,100,'%')}
        ${slider('vertical','Lower frame',-20,25,5,'%')}
        ${slider('horizontal','Move right',-25,25,0,'%')}
        ${slider('roll','Rotate',-24,24,0,'°')}
        ${slider('turn','Turn',-20,20,0,'°')}
        <button class="action" id="ffm-png"><i>${icon('download')}</i>Save PNG</button>
        <p class="small">Preview only. Scale and position changes do not edit printable geometry. The photo and markers are never added to a project.</p>
      </div>
    </div>
    <p id="ffm-status" role="status"></p>
   </section>`);
  const root=u('main'),photo=document.createElement('canvas'),scan=document.createElement('canvas');
  const photoCtx=photo.getContext('2d',{alpha:false}),scanCtx=scan.getContext('2d',{willReadFrequently:true});
  const camera=u('video'),status=u('status'),first=u('a'),second=u('b'),controls=[...root.querySelectorAll('input[type=range]')];
  const models=[{design:p,mesh:m}],choices=[];
  let guide='none',marks={},loaded=false,disposed=false,stream=null,waiting=false,tracking=false,prior=null,last=0,scanned=0,seen=false,request=0,raf=0,resizeJob=0,bakeJob=0;
  let pd=measuredPD?p.pd:0,ruler=50,reference='none',adjusted={};
  const say=msg=>{if(!disposed&&status.textContent!==msg)status.textContent=msg};
  const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x));
  const dist=pair=>Math.hypot(pair[1][0]-pair[0][0],pair[1][1]-pair[0][1]);
  const limit=(a,b)=>[clamp(a,0,photo.width-1),clamp(b,0,photo.height-1)];
  const midpoint=pair=>[(pair[0][0]+pair[1][0])/2,(pair[0][1]+pair[1][1])/2];
  const width=overall(m);
  const addChoice=(name,design,mesh)=>{
    const option=document.createElement('option');option.textContent=name;option.value=String(choices.push({name,design,mesh}));u('compare').append(option);
  };
  for(const [name,color] of [['Ink','#242527'],['Ember','#ec531c'],['Cobalt','#3054b3']])if(color!==p.color)addChoice('Same frame · '+name,{...p,color},m);
  for(const d of galleryDesigns())if(d&&d.shape)addChoice(d.name+' · '+d.shape,d,null);
  u('caption').textContent=p.name+' · '+p.shape;
  function cancelCamera(){
    cancelAnimationFrame(raf);
    if(stream)stream.getTracks().forEach(t=>{t.onended=null;t.stop()});
    stream=null;tracking=false;waiting=false;camera.srcObject=null;
    if(disposed)return;
    u('capture').hidden=true;u('live').hidden=false;
    u('camera').disabled=u('live').disabled=false;
    u('track').textContent='Find eyes';
    u('reference').disabled=false;u('reference').querySelector('option[value=ruler]').disabled=false;
    guideButtons();
  }
  const onHide=()=>{if(document.hidden&&(waiting||stream)){request++;cancelCamera();say('Camera stopped when you left the page.')}};
  function dispose(){
    if(disposed)return;
    request++;disposed=true;cancelCamera();
    cancelAnimationFrame(resizeJob);cancelAnimationFrame(bakeJob);
    document.removeEventListener('visibilitychange',onHide);
    window.removeEventListener('pagehide',dispose);
    observer.disconnect();
    for(const c of [photo,scan,...root.querySelectorAll('canvas')])c.width=c.height=0;
    root.querySelector('input[type=file]').value='';root.remove();
  }
  const observer=new ResizeObserver(()=>{
    cancelAnimationFrame(resizeJob);
    resizeJob=requestAnimationFrame(()=>{if(!disposed&&loaded){layout();draw()}});
  });
  observer.observe(u('scene'));
  dlg.addEventListener('close',dispose,{once:true});
  document.addEventListener('visibilitychange',onHide);
  window.addEventListener('pagehide',dispose,{once:true});

  // Render the front mesh once per viewpoint. Composite its texture at the
  // current landmark position, so camera feedback need not re-render 3D.
  function bake(item,coarse=false){
    if(!item.image){item.image=document.createElement('canvas');u('bake').append(item.image)}
    const cam={yaw:+u('turn').value*Math.PI/180,pitch:0,mode:'Front',zoom:1,frontOnly:true};
    const q=render(item.image,item.mesh,item.design,cam,coarse);
    if(!q)throw Error('Could not draw this frame.');
    item.cx=q.project(0,0,0)[0];item.cy=q.project(0,0,0)[1];item.scale=q.scale;
    const g=item.image.getContext('2d');
    g.save();g.globalCompositeOperation='destination-over';
    for(const lens of [item.mesh.lens,item.mesh.lensR||flip(item.mesh.lens)]){
      g.beginPath();
      lens.forEach(([x,y],i)=>{
        const pt=q.project(x,y,item.design.depth*.5);
        if(i)g.lineTo(pt[0],pt[1]);else g.moveTo(pt[0],pt[1]);
      });
      g.closePath();
      const line=g.createLinearGradient(0,0,0,item.image.height);
      line.addColorStop(0,'rgba(255,255,255,.27)');line.addColorStop(.47,'rgba(255,255,255,.04)');line.addColorStop(1,'rgba(255,255,255,.09)');
      g.fillStyle=line;g.fill();
      if(u('tint').value){
        g.globalAlpha=+u('opacity').value/100;g.fillStyle=u('tint').value;g.fill();g.globalAlpha=1;
      }
    }
    g.restore();
  }
  function repaint(coarse=false){
    cancelAnimationFrame(bakeJob);
    bakeJob=requestAnimationFrame(()=>{if(!disposed){for(const i of models)bake(i,coarse);draw()}});
  }
  function syncSliders(){
    for(const r of controls){
      r.style.setProperty('--fill',(100*(+r.value-r.min)/(r.max-r.min))+'%');
      u('v'+r.id.slice(4)).textContent=r.value+r.dataset.unit;
    }
    u('opacity').parentElement.hidden=!u('tint').value;
  }
  function scaleData(){
    const pair=reference==='pd'?marks.eyes:marks.rule;
    const length=dist(pair),mm=reference==='pd'?pd:ruler;
    const valid=reference!=='none'&&mm>=+u('mm').min&&mm<=+u('mm').max&&
      (reference==='pd'||adjusted.rule===3)&&length>7;
    const pixels=valid?length/mm:dist(marks.eyes)*2.2/width;
    return {valid,pixels,length,mm};
  }
  function readout(){
    const s=scaleData(),output=u('reading');
    if(!s.valid){
      output.textContent=reference==='none'?'Visual scale only. Add a known distance to compare widths.':
        reference==='ruler'&&adjusted.rule!==3?'Place both ruler points to set the photo scale.':
        'Check the distance and marker spacing. Showing visual scale only.';
      return;
    }
    if((guide==='face'||guide==='bridge')&&adjusted[guide]!==3){
      output.textContent='Place both '+guide+' markers to see an estimate. Marker starting positions are guides only.';
      return;
    }
    if(guide==='face'||guide==='bridge'||(guide==='eyes'&&reference==='ruler')){
      const region={face:'Face span',bridge:'Nose span',eyes:'Eye span'}[guide];
      const estimate=ffMirrorEstimate(dist(marks[guide]),s.length,s.mm,first.clientWidth/photo.width);
      if(!estimate){output.textContent='Spread the points farther apart for a useful estimate.';return}
      const v=estimate.nominal;
      let text=region+' ≈ '+v.toFixed(1)+' mm. With ±2 px per point, '+estimate.low.toFixed(1)+'–'+estimate.high.toFixed(1)+' mm. Perspective adds error.';
      if(guide==='face'){
        const diff=width-v;
        text+=' The '+width.toFixed(1)+' mm front is '+Math.abs(diff).toFixed(1)+' mm '+(diff>=0?'wider.':'narrower.');
      }
      if(guide==='bridge')text+=' Check nose clearance on the physical frame.';
      output.textContent=text+' For visual comparison only.';
    }else{
      output.textContent='Scale set with '+s.mm+' mm. Choose Face or Bridge to compare spans. Use professionally measured values for lens fitting.';
    }
  }
  function toggleScale(value){
    reference=u('reference').value=value;
    u('mmLabel').hidden=value==='none';
    u('mmName').textContent=value==='pd'?'Known PD (mm)':'Ruler span (mm)';
    u('mm').required=value!=='none';u('mm').min=value==='pd'?'40':'10';u('mm').max=value==='pd'?'90':'250';
    u('mm').value=value==='pd'?(pd||''):(ruler||'');
    if(value==='ruler')setGuide('rule');
    else if(value==='pd'&&!stream)setGuide('eyes');
    else draw();
  }
  function seed(eyes){
    const [x,y]=midpoint(eyes),d=dist(eyes);
    const line=(k,t)=>[limit(x-k*d,y+t*d),limit(x+k*d,y+t*d)];
    marks={eyes,face:line(1.08,.015),bridge:line(.16,.18),rule:line(.4,-.51)};
    adjusted={};
  }
  function initialize(w,h,live){
    const f=Math.min(1,(live?1152:1600)/Math.max(w,h));
    photo.width=Math.round(w*f);photo.height=Math.round(h*f);
    const ratio=Math.min(1,(live?360:540)/Math.max(w,h));
    scan.width=Math.max(1,Math.round(w*ratio));scan.height=Math.max(1,Math.round(h*ratio));
    for(const c of [first,second]){c.width=photo.width;c.height=photo.height}
    const cx=photo.width/2,cy=photo.height*.43,d=Math.min(photo.width*.155,photo.height*.185);
    seed([[cx-d,cy],[cx+d,cy]]);
    loaded=true;prior=null;seen=false;
    u('start').hidden=true;u('space').hidden=false;
    u('reference').querySelector('option[value=ruler]').disabled=live;
    u('reference').disabled=false;
    layout();
    toggleScale(pd?'pd':'none');
    setGuide(live?'none':'eyes');
  }
  function layout(){
    const width=u('pair').clientWidth;
    const available=models.length>1?(width-10)/2:width;
    const size=Math.max(1,Math.min(available,Math.max(200,window.innerHeight*.49)*photo.width/photo.height));
    for(const pane of root.querySelectorAll('.ffm-pane'))pane.style.width=size+'px';
  }
  function guideButtons(){
    for(const button of root.querySelectorAll('[data-mark]')){
      button.setAttribute('aria-pressed',guide===button.dataset.mark);
      button.disabled=!!stream&&!['none','eyes'].includes(button.dataset.mark);
    }
  }
  function setGuide(id){
    guide=id;guideButtons();
    const hints={
      none:stream?'Look straight ahead. Freeze the camera before measuring.':'Choose a pair of points to refine alignment or check widths.',
      eyes:'Drag both circles over the pupil centers. Focus a marker to adjust with arrow keys.',
      face:'Drag to the outside edges of your face at temple height.',
      rule:'Place both markers on known ruler ticks held at the same depth as your eyes.',
      bridge:'Place the circles on the two sides of your nose where the frame would rest.'
    };
    u('tip').textContent=hints[id];
    for(let i=0;i<2;i++){
      const b=u('pin'+i);b.hidden=id==='none';
      b.setAttribute('aria-label',id+' marker '+(i+1)+'. Adjust with arrow keys.');
    }
    draw();
  }
  function overlay(out,item){
    const ctx=out.getContext('2d'),[a,b]=marks.eyes,[x,y]=midpoint(marks.eyes),d=dist(marks.eyes);
    ctx.drawImage(photo,0,0);
    const factor=scaleData().pixels/item.scale*(+u('zoom').value/100);
    ctx.save();ctx.translate(x,y);
    ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0])+Math.PI/180*(+u('roll').value));
    ctx.translate(d*(+u('horizontal').value)/100,d*(+u('vertical').value)/100);
    ctx.scale(factor,factor);
    ctx.drawImage(item.image,-item.cx,-item.cy);
    ctx.restore();
  }
  function draw(){
    if(!loaded||disposed)return;
    overlay(first,models[0]);
    if(models[1])overlay(second,models[1]);
    if(guide!=='none')marks[guide].forEach(([x,y],i)=>{
      const point=u('pin'+i);
      point.style.left=100*x/photo.width+'%';point.style.top=100*y/photo.height+'%';
    });
    if(!stream)readout();
  }
  function align(live=false){
    const w=scan.width,h=scan.height;
    scanCtx.drawImage(photo,0,0,w,h);
    const data=scanCtx.getImageData(0,0,w,h).data,gray=new Uint8Array(w*h);
    for(let i=0;i<gray.length;i++)gray[i]=(77*data[i*4]+150*data[i*4+1]+29*data[i*4+2])>>8;
    const found=ffMirrorDetect(gray,w,h,live,live?prior:null);
    prior=found?.box||null;
    if(!found){
      say(live?'Looking for a face. Center your eyes or freeze to adjust.':'No clear match. Place the two eye points manually.');
      return;
    }
    const eyes=found.eyes.map(([x,y])=>limit(x*photo.width/w,y*photo.height/h));
    if(live&&seen)for(let i=0;i<2;i++)eyes[i]=mixPt(marks.eyes[i],eyes[i],.48);
    if(live||(!seen&&Object.keys(adjusted).length===0))seed(eyes);else marks.eyes=eyes;
    seen=true;
    say(live?'Camera tracking · Freeze to adjust.':'Eye points estimated locally. Verify and adjust them.');
    draw();
  }
  function manual(){
    if(stream&&tracking){
      tracking=false;say('Tracking paused. Choose Find eyes to resume.');
      u('track').textContent='Find eyes';
    }
  }
  function movePoint(i,x,y){
    if(guide==='none')return;
    manual();
    const a=limit(x,y),other=marks[guide][1-i];
    if(guide==='eyes'&&((i===0?other[0]-a[0]:a[0]-other[0])<5))return;
    marks[guide][i]=a;
    adjusted[guide]=(adjusted[guide]||0)|(1<<i);
    draw();
  }
  for(let i=0;i<2;i++){
    const b=u('pin'+i);
    const drag=e=>{
      if(!b.hasPointerCapture(e.pointerId))return;
      const r=first.getBoundingClientRect();
      movePoint(i,photo.width*(e.clientX-r.left)/r.width,photo.height*(e.clientY-r.top)/r.height);
    };
    b.onpointerdown=e=>{if(e.button!==0)return;manual();b.setPointerCapture(e.pointerId);drag(e)};
    b.onpointermove=drag;
    b.onkeydown=e=>{
      if(!e.key.startsWith('Arrow')||guide==='none')return;
      e.preventDefault();
      const [x,y]=marks[guide][i],step=e.shiftKey?5:1;
      movePoint(i,x+step*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),y+step*((e.key==='ArrowDown')-(e.key==='ArrowUp')));
    };
  }
  for(const button of root.querySelectorAll('[data-mark]'))button.onclick=()=>{
    if(button.dataset.mark==='rule'&&reference!=='ruler')toggleScale('ruler');
    else setGuide(button.dataset.mark);
  };
  u('reference').onchange=e=>toggleScale(e.target.value);
  u('mm').oninput=()=>{
    const value=u('mm').validity.valid?+u('mm').value:0;
    if(reference==='pd')pd=value;else ruler=value;
    draw();
  };
  u('mm').onchange=()=>u('mm').reportValidity();
  u('track').onclick=()=>{
    if(stream){tracking=!tracking;prior=null;seen=false;u('track').textContent=tracking?'Pause tracking':'Find eyes';if(!tracking)setGuide('eyes');say(tracking?'Looking for eyes…':'Tracking paused. Drag the circles to adjust.');return}
    setGuide('eyes');align();
  };
  u('compare').onchange=()=>{
    models.splice(1).forEach(item=>item.image.remove());
    const option=choices[+u('compare').value-1];
    if(option){
      try{
        const item={...option,mesh:option.mesh||buildModel(option.design)};
        bake(item);models.push(item);u('captionB').textContent=option.name;
      }catch{u('compare').value='';say('That frame cannot be previewed. Try a different design.')}
    }
    u('other').hidden=models.length===1;layout();draw();
  };
  u('tint').onchange=()=>{syncSliders();repaint()};
  for(const r of controls){
    r.oninput=()=>{syncSliders();if([u('opacity'),u('turn')].includes(r))repaint(true);else draw()};
    r.onchange=()=>repaint();
  }
  u('reset').onclick=()=>{for(const r of controls)r.value=r.dataset.default;u('tint').value='';syncSliders();repaint()};
  u('png').onclick=()=>{
    if(!loaded)return;
    const temp=document.createElement('canvas'),g=temp.getContext('2d');
    temp.width=photo.width*models.length;temp.height=photo.height;g.drawImage(first,0,0);
    if(models[1])g.drawImage(second,photo.width,0);
    temp.toBlob(blob=>{
      if(disposed)return;
      if(!blob){say('Cannot create a PNG here. Try a smaller photo.');return}
      saveFile(baseName()+'-try-on.png',blob,'image/png');say('PNG download started without markers.');
      temp.width=temp.height=0;
    },'image/png');
  };
  u('upload').onclick=u('replace').onclick=()=>u('file').click();
  u('file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file)return;
    if(!/^image\/(png|jpeg|webp|avif)$/i.test(file.type)||file.size>25*1024*1024){say('Choose a JPG, PNG, WebP or AVIF file under 25 MB.');return}
    const token=++request;cancelCamera();
    const img=new Image(),url=URL.createObjectURL(file);
    try{
      img.src=url;await img.decode();
      if(disposed||token!==request)return;
      if(Math.min(img.naturalWidth,img.naturalHeight)<80||Math.max(img.naturalWidth/img.naturalHeight,img.naturalHeight/img.naturalWidth)>4)throw Error();
      initialize(img.naturalWidth,img.naturalHeight,false);
      photoCtx.drawImage(img,0,0,photo.width,photo.height);draw();align();
    }catch{if(token===request)say('Cannot use that photo. Try a larger, upright JPG or PNG portrait.')}
    finally{URL.revokeObjectURL(url)}
  };
  function tick(now){
    if(!stream||disposed)return;
    if(now-last>40&&camera.readyState>=2&&camera.videoWidth>0&&camera.videoHeight>0){
      last=now;
      if(!loaded||!u('live').hidden){
        initialize(camera.videoWidth,camera.videoHeight,true);
        u('capture').hidden=false;u('live').hidden=true;
        u('track').textContent='Pause tracking';
      }
      photoCtx.drawImage(camera,0,0,photo.width,photo.height);
      if(tracking&&now-scanned>(prior?95:300)){scanned=now;align(true)}
      draw();
    }
    raf=requestAnimationFrame(tick);
  }
  async function useCamera(){
    if(waiting||stream||disposed)return;
    if(!navigator.mediaDevices?.getUserMedia){say('Camera unavailable here. Open over HTTPS or choose a local portrait.');return}
    const token=++request;waiting=true;
    u('camera').disabled=u('live').disabled=true;say('Waiting for camera permission…');
    try{
      const input=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1280}},audio:false});
      if(disposed||token!==request){input.getTracks().forEach(t=>t.stop());return}
      stream=input;camera.srcObject=stream;await camera.play();
      if(disposed||token!==request)return;
      for(const track of stream.getVideoTracks())track.onended=()=>{if(stream===input){cancelCamera();say('Camera disconnected. Choose a photo or reconnect.')}};
      waiting=false;tracking=true;
      u('reading').textContent='Live preview. Freeze the camera to check the fit.';
      raf=requestAnimationFrame(tick);
    }catch{
      if(token!==request)return;
      cancelCamera();say('Camera unavailable. Check browser permissions or choose a local photo.');
    }
  }
  u('camera').onclick=u('live').onclick=useCamera;
  u('capture').onclick=()=>{
    cancelCamera();u('reference').querySelector('option[value=ruler]').disabled=false;
    setGuide('eyes');say('Camera stopped. Check the eye points before adjusting fit.');
  };
  syncSliders();bake(models[0]);
  const welcome=document.createElement('canvas'),source=models[0].image;
  welcome.width=source.width;welcome.height=source.height;
  welcome.getContext('2d').drawImage(source,0,0);
  u('welcome').append(welcome);
}
