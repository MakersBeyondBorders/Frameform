// Run with jsdom installed: node tests/field-downloads.cjs [optional-output-directory]
// Exercise the packaged editor. Only the final file save is intercepted.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const out=process.argv[2];
if(out)fs.mkdirSync(out,{recursive:true});
const html=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8');
const {window:w}=new JSDOM(html,{url:'https://test.invalid/',runScripts:'outside-only'});
const doc=w.document,errors=[],downloads=[];
w.addEventListener('error',e=>errors.push(e.message));
w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};
w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new w.Event('close'))};
w.HTMLElement.prototype.scrollIntoView=()=>{};
w.ResizeObserver=class{observe(){} disconnect(){}};
w.requestAnimationFrame=()=>1;
w.cancelAnimationFrame=()=>{};
w.TextEncoder=TextEncoder;
w.TextDecoder=TextDecoder;
w.captureFile=(name,data)=>downloads.push({name,bytes:Buffer.from(data)});
w.eval(doc.querySelector('script').textContent+'\n;saveFile=window.captureFile;');

function find(selector){
 const el=doc.querySelector(selector);
 assert(el,'Missing '+selector);
 return el;
}
function click(selector){
 const el=find(selector);
 assert(!el.disabled,'Disabled '+selector);
 el.click();
 assert.deepEqual(errors,[],selector);
}
function download(selector,ext,tag){
 assert.equal(downloads.length,0,'Unexpected earlier download');
 click(selector);
 assert.equal(downloads.length,1,selector+' should download one file');
 const {name,bytes}=downloads.pop();
 assert.equal(path.extname(name).toLowerCase(),'.'+ext,selector+' produced '+name);
 assert(bytes.length>0,name);
 if(out)fs.writeFileSync(path.join(out,tag+'.'+ext),bytes);
 return bytes;
}
// Read the stored entries produced by Frameform's classic ZIP writer, including nested plates.
function files(bytes,ext){
 assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50,'ZIP directory missing');
 const members=[];
 let pos=0,count=0;
 while(bytes.readUInt32LE(pos)===0x04034b50){
  assert.equal(bytes.readUInt16LE(pos+8),0,'Expected stored ZIP entries');
  const size=bytes.readUInt32LE(pos+18),len=bytes.readUInt16LE(pos+26);
  const filename=bytes.toString('utf8',pos+30,pos+30+len);
  const start=pos+30+len+bytes.readUInt16LE(pos+28);
  if(filename.toLowerCase().endsWith('.'+ext))members.push(bytes.subarray(start,start+size));
  pos=start+size;
  count++;
 }
 assert.equal(count,bytes.readUInt16LE(bytes.length-12));
 assert.equal(pos,bytes.readUInt32LE(bytes.length-6));
 return members;
}
function plateParts(bytes){
 const models=files(bytes,'model');
 assert.equal(models.length,1);
 const xml=models[0].toString();
 const objects=new Map(Array.from(xml.matchAll(/<object\b[^>]*\bid="(\d+)"[^>]*\bpartnumber="([^"]+)"/g),m=>[m[1],m[2]]));
 const built=Array.from(xml.matchAll(/<item\b[^>]*\bobjectid="(\d+)"/g),m=>objects.get(m[1]));
 assert(built.length>0&&built.every(Boolean),'3MF should reference printable objects');
 assert.equal(new Set(built).size,objects.size,'Missing or duplicate part');
 return built.sort();
}
function printerBed(size){
 click('[data-panel="build"]');
 click('#factory');
 click('#fab [data-section="1"]');
 for(const axis of ['x','y']){
  const input=find('#fab-'+axis);
  input.value=String(size);
  input.dispatchEvent(new w.Event('input',{bubbles:true}));
 }
 click('#fabForm [type="submit"]');
 assert(find('#fabIssue').hidden);
 assert.equal(find('#fabSec0').hidden,false,'Printer settings were not applied');
 click('#close');
 click('#fieldTab');
}
try{
 click('#fieldTab');
 click('#fd-start');
 const frame=['front','left','right','left-retainer','right-retainer'].sort();
 const plate=download('#fd-download','3mf','frame');
 assert.deepEqual(plateParts(plate),frame);
 click('#export');
 assert(!find('.fd-files').open);
 const secondary=download('#fd-modal-plate','3mf','header');
 assert.deepEqual(files(plate,'model'),files(secondary,'model'));
 assert(find('#fd-tray').hidden===false);

 const bundle=download('#fd-zip','zip','full-kit');
 const packaged=files(bundle,'3mf');
 assert.equal(packaged.length,1);
 assert.deepEqual(files(packaged[0],'model'),files(plate,'model'),'The two frame actions must agree');
 const solids=files(bundle,'stl');
 assert(solids.length>=frame.length);
 assert(files(bundle,'json').some(b=>JSON.parse(b.toString()).design?.field),'Missing editable field project');

 const rings=[];
 for(const side of ['left','right']){
  click('#fd-'+side);
  assert.equal(find('#fd-'+side).getAttribute('aria-pressed'),'true');
  const kit=download('#fd-kit','zip',side+'-test');
  const samples=files(kit,'3mf');
  assert.equal(samples.length,1);
  const parts=plateParts(samples[0]);
  assert.equal(parts.length,5);
  assert(parts.includes('pocket')&&parts.includes(side+'-blank'));
  assert.equal(parts.filter(k=>k.startsWith('ring-')).length,3);
  const ring=download('#fd-ring','stl',side+'-ring');
  assert.equal(ring.length,84+50*ring.readUInt32LE(80),'Expected binary STL');
  assert(solids.some(s=>s.equals(ring)),'Replacement ring missing from full kit');
  assert(files(kit,'stl').some(s=>s.equals(ring)),'Replacement ring differs from the default test ring');
  rings.push(ring);
 }
 assert(!rings[0].equals(rings[1]),'Side switch must change ring geometry');

 if(!find('#fd-adjust').open)click('#fd-adjust > summary');
 click('#fd-liners');
 assert.match(find('#fd-download').getAttribute('aria-label'),/ZIP/);
 const nested=files(download('#fd-download','zip','plates'),'3mf').map(plateParts);
 assert.equal(nested.length,2);
 const liners=['left-front-liner','left-rear-liner','right-front-liner','right-rear-liner'].sort();
 assert.deepEqual(nested.find(a=>a.includes('front')),frame);
 assert.deepEqual(nested.find(a=>a.includes(liners[0])),liners);

 // A 100 mm bed fits the retainers but cannot fit a complete frame.
 printerBed(100);
 if(!find('#fd-download').disabled){
  click('#fd-download');
  const error=find('#fd-export-issue');
  assert(!error.hidden&&error.textContent.trim(),'Explain why no full plate could be generated');
 }
 assert.equal(downloads.length,0,'Never download partial plates');
 assert(find('#fd-export-issue').textContent.includes('Print setup'));
 const noBed=download('#fd-zip','zip','too-small');
 assert.equal(files(noBed,'3mf').length,0);
 assert(files(noBed,'stl').length>=9);

 printerBed(220);
 assert(!find('#fd-download').disabled,'Restoring a usable bed should enable downloads');
 assert.equal(files(download('#fd-download','zip','restored-plates'),'3mf').length,2);
 console.log('PASS full frame, complete kit, both one-eye tests and rings, liner plates, partial-bed guard and recovery.');
}finally{w.close()}
