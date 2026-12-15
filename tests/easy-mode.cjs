// Run with jsdom and @napi-rs/canvas. Use the real bundled editor, model and exporters.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const {createCanvas}=require('@napi-rs/canvas');
const html=fs.readFileSync(__dirname+'/../dist/index.html','utf8');
const fullKey='green-shoe.frameform.v2.1',easyKey='green-shoe.frameform.easy.1';
const parts=['front','left','left-retainer','right','right-retainer'];

function launch(hash='',saved={}){
 const {window:w}=new JSDOM(html,{url:'https://test.invalid/'+hash,runScripts:'outside-only'});
 const doc=w.document,errors=[],files=[];
 for(const key in saved)w.localStorage.setItem(key,saved[key]);
 w.addEventListener('error',e=>errors.push(e.message));
 w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};
 w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new w.Event('close'))};
 w.HTMLElement.prototype.scrollIntoView=w.scrollTo=()=>{};
 w.ResizeObserver=class{observe(){}disconnect(){}};
 w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;
 let draw;
 w.requestAnimationFrame=fn=>{draw=fn;return 1};
 w.cancelAnimationFrame=()=>{};
 Object.defineProperty(w.Element.prototype,'clientWidth',{get:()=>390});
 Object.defineProperty(w.Element.prototype,'clientHeight',{get:()=>315});
 const proto=w.HTMLCanvasElement.prototype;
 for(const k of ['width','height']){
  const desc=Object.getOwnPropertyDescriptor(proto,k);
  Object.defineProperty(proto,k,{get:desc.get,set(v){desc.set.call(this,v);if(this.native)this.native[k]=v||1}});
 }
 proto.getContext=function(){
  if(!this.native){
   this.native=createCanvas(this.width||1,this.height||1);
   const ctx=this.ctx=this.native.getContext('2d'),paint=ctx.drawImage.bind(ctx);
   ctx.drawImage=(image,...args)=>paint(image.native||image,...args);
  }
  return this.ctx;
 };
 w.captureFile=(name,data)=>files.push({name,bytes:Buffer.from(data)});
 w.eval(doc.querySelector('script').textContent+
  '\n;saveFile=(...args)=>window.captureFile(...args);window.inspect={projectJSON,prepareSheet,panel:()=>currentPanel,keys:()=>Object.keys(m.parts)}');
 const get=s=>{const el=doc.querySelector(s);assert(el,'Missing '+s);return el};
 const click=s=>{
  const el=get(s);assert(!el.disabled,'Disabled '+s);el.click();
  assert.deepEqual(errors,[],s);
 };
 const set=(s,value)=>{
  const el=get(s);assert(!el.disabled&&!el.readOnly,'Uneditable '+s);
  el.focus();el.value=String(value);
  for(const type of ['input','change'])el.dispatchEvent(new w.Event(type,{bubbles:true}));
  el.blur();assert.deepEqual(errors,[],s);
 };
 const download=(s,ext)=>{
  assert.equal(files.length,0);
  click(s);
  assert.equal(files.length,1,'Expected exactly one download from '+s);
  const {name,bytes}=files.pop();
  assert(name.endsWith(ext),name);
  return unpack(bytes);
 };
 function checkEasy(){
  assert.equal(w.location.hash,'#easy');
  assert(doc.body.classList.contains('easyMode'));
  assert.equal(w.inspect.panel(),'easy');
  assert.deepEqual([...w.inspect.keys()].sort(),parts);
  assert.deepEqual(errors,[]);
 }
 return {w,get,click,set,download,checkEasy,draw:()=>draw(1),state:()=>JSON.parse(w.inspect.projectJSON()).design};
}

// Both 3MF and the complete kit use the app's stored ZIP format.
function unpack(bytes){
 assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
 const files=new Map();
 let pos=0;
 while(bytes.readUInt32LE(pos)===0x04034b50){
  assert.equal(bytes.readUInt16LE(pos+8),0);
  const len=bytes.readUInt16LE(pos+26),size=bytes.readUInt32LE(pos+18);
  const name=bytes.toString('utf8',pos+30,pos+30+len);
  const start=pos+30+len+bytes.readUInt16LE(pos+28);
  files.set(name,bytes.subarray(start,start+size));
  pos=start+size;
 }
 assert.equal(files.size,bytes.readUInt16LE(bytes.length-12));
 return files;
}
function checkLens(d,eye,width,height,edge){
 const loop=d.trace[eye];
 assert.equal(loop.length,120);
 for(const [x,y] of loop){
  const radius=Math.hypot((x-width/2)/(width/2),y/(height/2));
  assert(Math.abs(radius-1)<1e-6,eye+' does not match the requested ellipse');
 }
 assert.equal(Math.max(...d.field[eye].edges),edge);
}
function main(){
 const {w,get,click,set,download,checkEasy,draw,state}=launch();
 let saved,expected,editor;
 try{
  const original=state();
  set('#n-bridge',21);
  editor=state();
  assert.equal(editor.bridge,21);
  click('#easyStart');checkEasy();
  assert.equal(state().name,'Field pair 01');
  assert.equal(state().hinge,'fixed');
  for(const eye of ['left','right'])checkLens(state(),eye,48,48,2);
  for(const [id,bad,ok] of [['width','',47.5],['edge',5.65,2.25],['bridge',14,18.5],['temple',180,138]]){
   set('#ez-'+id,bad);
   for(const s of ['#ez-download','#ez-zip'])assert(get(s).disabled,'Invalid '+id+' still allows '+s);
   set('#ez-'+id,ok);
   for(const s of ['#ez-download','#ez-zip'])assert(!get(s).disabled,'Corrected '+id+' still blocks '+s);
  }
  for(const eye of ['left','right'])checkLens(state(),eye,47.5,47.5,2.25);
  assert.equal(state().bridge,18.5);assert.equal(state().temple,138);
  click('#ez-oval');
  set('#ez-width',51.2);set('#ez-height',38.6);
  for(const eye of ['left','right'])checkLens(state(),eye,51.2,38.6,2.25);
  click('#ez-right');
  set('#ez-width',49.7);set('#ez-edge',2.75);
  expected=state();
  checkLens(expected,'left',51.2,38.6,2.25);
  checkLens(expected,'right',49.7,38.6,2.75);
  click('#undo');assert.equal(Math.max(...state().field.right.edges),2.25);
  click('#redo');assert.deepEqual(state(),expected);
  click('#ez-left');assert.equal(+get('#ez-width').value,51.2);
  click('#ez-right');assert.equal(+get('#ez-width').value,49.7);
  draw();
  w.inspect.prepareSheet();
  assert(get('#sheet').textContent.includes(expected.name));
  const svg=[...w.document.querySelectorAll('#sheet svg')].find(el=>el.textContent.includes('49.7 × 38.6'));
  assert(svg,'Missing right lens dimensions on fit sheet');
  assert(svg.textContent.includes('51.2 × 38.6'));
  const [,,viewWidth,viewHeight]=svg.getAttribute('viewBox').split(/\s+/).map(Number);
  assert.equal(svg.getAttribute('width'),viewWidth+'mm','Print one SVG unit per millimeter');
  assert.equal(svg.getAttribute('height'),viewHeight+'mm');
  const plate=download('#ez-download','.3mf');
  const model=[...plate.keys()].find(name=>name.endsWith('.model'));
  assert(model,'3MF has no model');
  const xml=plate.get(model).toString();
  assert.deepEqual(Array.from(xml.matchAll(/partnumber="([^"]+)"/g),m=>m[1]).sort(),parts);
  assert.equal((xml.match(/<item\b/g)||[]).length,5);
  const kit=download('#ez-zip','.zip');
  for(const key of parts)assert(kit.has(key+'.stl'),key);
  assert.deepEqual(unpack(kit.get('plate-01.3mf')).get(model),plate.get(model));
  assert.deepEqual(JSON.parse(kit.get('frame.frameform.json')).design,expected);

  // A page switch must flush pending changes into the correct project.
  w.dispatchEvent(new w.Event('pagehide'));
  saved=Object.fromEntries(Object.entries(w.localStorage));
  assert.deepEqual(JSON.parse(saved[easyKey]).design,expected);
  assert.deepEqual(JSON.parse(saved[fullKey]).design,editor);
  click('#ez-exit');
  assert(!w.document.body.classList.contains('easyMode'));
  assert.deepEqual(state(),editor);
  click('#undo');assert.deepEqual(state(),original);
  click('#redo');assert.deepEqual(state(),editor);
  click('#easyStart');checkEasy();
  assert.deepEqual(state(),expected);
 }finally{w.close()}

 const app=launch('#easy',saved);
 try{
  app.checkEasy();assert.deepEqual(app.state(),expected);
  app.click('#ez-new');assert(app.get('#dialog').open);
  app.click('#close');assert.deepEqual(app.state(),expected);
  app.click('#ez-new');app.click('#actions button:last-child');
  app.checkEasy();
  const fresh=app.state();
  assert.notEqual(fresh.name,expected.name);
  for(const eye of ['left','right'])checkLens(fresh,eye,48,48,2);
  app.click('#ez-exit');assert.deepEqual(app.state(),editor);
 }finally{app.w.close()}
 console.log('PASS Easy Mode measurements, error recovery, 1:1 sheet, complete exports, isolated history, reload and new pair.');
}
main();

// Cover real printer switches, assembly samples and an outline from stock.
function extras(){
 const temp=launch('#easy');
 const initial=temp.state();temp.w.close();
 const stockKey='green-shoe.frameform.lens-stock.1';
 const loop=initial.trace.left.map(([x,y])=>[x*.95,y*.8]);
 const record={...initial.field.left,id:'B-47',edges:[2.2,2.1,2.35,1.9]};
 const stock={app:'Frameform lens stock',schema:1,units:'mm',items:[{side:'left',contour:loop,record}]};
 const {w,get,click,set,download,checkEasy,state}=launch('#easy',{[stockKey]:JSON.stringify(stock)});
 const saveDir=process.argv[2];
 try{
  checkEasy();
  if(saveDir){
   fs.mkdirSync(saveDir,{recursive:true});
   w.captureFile=(name,bytes)=>fs.writeFileSync(require('node:path').join(saveDir,name),Buffer.from(bytes));
   for(const id of ['#ez-download','#ez-zip','#ez-help','#ez-test-left'])click(id);
   assert(fs.existsSync(saveDir+'/Field-pair-01-full-frame.3mf'));
  }
  click('#ez-bed');click('[data-bed="Compact 180"]');click('#actions button:last-child');
  assert.match(get('#ez-parts').textContent,/2 plates/);
  if(saveDir)click('#ez-download');
  else{
   const plates=download('#ez-download','.zip');
   assert.equal(plates.size,2);
   const items=Array.from(plates.values()).map(bytes=>[...unpack(bytes)].find(([n])=>n.endsWith('.model'))[1].toString()).join('');
   assert.deepEqual([...items.matchAll(/partnumber="([^"]+)"/g)].map(m=>m[1]).sort(),parts);
  }
  click('#ez-bed');set('#ez-bed-0',150);set('#ez-bed-1',150);click('#actions button:last-child');
  assert(get('#ez-download').disabled);assert(!get('#ez-zip').disabled);
  click('#ez-bed');click('[data-bed="Standard 220"]');click('#actions button:last-child');
  assert(!get('#ez-download').disabled);
  if(!saveDir){
   click('#ez-help');
   const kit=download('#ez-test-left','.zip');
   assert(kit.has('pocket.stl')&&kit.has('left-blank.stl'));
  }
  set('#ez-edge',6);click('#ez-restore');
  assert.equal(get('#ez-edge').value,'2');
  click('#ez-stock');click('#actions button:nth-child(2)');
  click('.fr-entry .bordered');click('#ffr-use');checkEasy();
  assert.deepEqual(state().field.left,record);
  assert.deepEqual(state().trace.left,loop);
  assert.deepEqual(state().field.right,initial.field.right);
  assert.equal(get('#ez-edge').value,'2.35');assert(get('#ez-edge').readOnly);
  click('#ez-both');click('#actions button:last-child');checkEasy();
  assert.deepEqual(state().trace.left,state().trace.right);
  click('#ez-trace');assert(get('#rlLinked').checked);assert(!get('#rlGroove').valueAsNumber);
  click('#actions button:last-child');checkEasy();
  const before=state();
  click('#saveInfo');click('#actions button:nth-child(2)');
  assert.equal(w.inspect.panel(),'field');
  assert.deepEqual(state(),before);
  click('#easyStart');checkEasy();
  assert.deepEqual(state(),before);
 }finally{w.close()}
 console.log('PASS compact and oversized plates, fit kit, recovery, lens stock, mirrored trace and copy to editor.');
}
extras();

// Hold lens dimensions constant so differences come from the selected profile.
function standardOutlines(){
 const {w,click,set,state,get,draw,checkEasy,download}=launch('#easy');
 const ids=['rectangle','square','wayfarer','aviator'];
 const frontMeshes=new Set(),paperPaths=new Set(),contours=new Set();
 const selected=(get,id)=>assert.equal(get('#ez-'+id).getAttribute('aria-pressed'),'true',id);
 const saveDir=process.argv[2],capture=w.captureFile;
 let saved,expected;
 try{
  set('#ez-edge',2.45);
  for(const id of ids){
   click('#ez-'+id);selected(get,id);
   assert(!get('#ez-wrap-width').hidden&&!get('#ez-wrap-height').hidden);
   set('#ez-width',51.23);set('#ez-height',38.67);
   selected(get,id);draw();checkEasy();
   const d=state(),loop=d.trace.left;
   assert.deepEqual(loop,d.trace.right);
   assert.deepEqual(d.field.left.edges,[2.45,2.45,2.45,2.45]);
   const span=i=>Math.max(...loop.map(p=>p[i]))-Math.min(...loop.map(p=>p[i]));
   assert(Math.abs(span(0)-51.23)<1e-5&&Math.abs(span(1)-38.67)<1e-5,id);
   contours.add(JSON.stringify(loop));
   w.inspect.prepareSheet();
   const outline=get('#sheet svg path[d*="ZM"]');
   assert(outline.closest('svg').textContent.includes('51.23 × 38.67'));
   paperPaths.add(outline.getAttribute('d'));
   if(saveDir)w.captureFile=(name,bytes)=>{
    fs.writeFileSync(require('node:path').join(saveDir,id+'.3mf'),Buffer.from(bytes));
    capture(name,bytes);
   };
   const plate=download('#ez-download','.3mf');
   const xml=[...plate].find(([key])=>key.endsWith('.model'))[1].toString();
   assert.deepEqual([...xml.matchAll(/partnumber="([^"]+)"/g)].map(m=>m[1]).sort(),parts);
   const front=xml.match(/partnumber="front"[^>]*><mesh><vertices>([\s\S]+?)<\/vertices>/);
   assert(front,'Missing front geometry for '+id);frontMeshes.add(front[1]);
  }
  for(const set of [contours,paperPaths,frontMeshes])assert.equal(set.size,ids.length);
  const left=state().trace.left;
  click('#ez-right');click('#ez-rectangle');set('#ez-height',35.1);
  expected=state();
  assert.deepEqual(expected.trace.left,left);
  assert.notDeepEqual(expected.trace.right,left);
  click('#undo');click('#redo');assert.deepEqual(state(),expected);
  w.dispatchEvent(new w.Event('pagehide'));saved=w.localStorage.getItem(easyKey);
 }finally{w.close()}
 const restored=launch('#easy',{[easyKey]:saved});
 try{
  restored.checkEasy();assert.deepEqual(restored.state(),expected);
  restored.click('#ez-left');selected(restored.get,'aviator');
  restored.click('#ez-right');selected(restored.get,'rectangle');
 }finally{restored.w.close()}

 // Protect a custom, sheared contour and an independently saved stock entry.
 const job=JSON.parse(saved),d=job.design;
 const skew=d.trace.left.map(([x,y])=>[x+.05*y,y]);
 const minX=Math.min(...skew.map(([x])=>x));
 d.trace.left=skew.map(([x,y])=>[x-minX,y]);
 d.field.right.id='STOCK-8';
 const custom=launch('#easy',{[easyKey]:JSON.stringify(job)});
 try{
  for(const [side,kind] of [['left','trace'],['right','stock']]){
   custom.click('#ez-'+side);selected(custom.get,kind);
   const before=custom.state();
   custom.click('#ez-square');assert(custom.get('#dialog').open);
   custom.click('#actions button:first-child');assert.deepEqual(custom.state(),before);
  }
 }finally{custom.w.close()}
 console.log('PASS four standard outlines, fractional dimensions, independent eyes, reload, trace and stock protection, distinct fit sheets and 3MF meshes.');
}
standardOutlines();
