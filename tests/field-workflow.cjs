// Optional DOM smoke test. Requires jsdom and @napi-rs/canvas. No camera required.
const {JSDOM}=require('jsdom'),assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync(__dirname+'/../dist/index.html','utf8');
const {window:w}=new JSDOM(html,{url:'https://test.invalid/',runScripts:'outside-only'});
const doc=w.document,errors=[];
w.addEventListener('error',e=>errors.push(e.message));
w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};
w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new w.Event('close'))};
w.HTMLElement.prototype.scrollIntoView=()=>{};
w.ResizeObserver=class{observe(){}disconnect(){}};
w.devicePixelRatio=1;let latest;w.requestAnimationFrame=fn=>{latest=fn;return 1};w.cancelAnimationFrame=()=>{};
w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;
const {createCanvas}=require('@napi-rs/canvas');
Object.defineProperty(w.Element.prototype,'clientWidth',{get(){return this.id==='ffm-pair'?670:this.parentElement?.id==='ffm-bake'?760:(process.argv[2]?850:390)}});
Object.defineProperty(w.Element.prototype,'clientHeight',{get(){return this.parentElement?.id==='ffm-bake'?405:(process.argv[2]?462:315)}});
const proto=w.HTMLCanvasElement.prototype;
const get=c=>{
 if(!c.native)c.native=createCanvas(c.width||1,c.height||1);
 return c.native;
};
for(const prop of ['width','height']){
 const desc=Object.getOwnPropertyDescriptor(proto,prop);
 Object.defineProperty(proto,prop,{set(v){desc.set.call(this,v);if(this.native)this.native[prop]=v||1},get:desc.get});
}
proto.getContext=function(){
 if(!this.ctx){
 const ctx=get(this).getContext('2d');
 const drawImage=ctx.drawImage.bind(ctx);ctx.drawImage=(img,...rest)=>drawImage(img.native||img,...rest);this.ctx=ctx;
 }
 return this.ctx;
};
const loaded=doc.querySelector('script').textContent;
w.eval(loaded+';window.qa={state:()=>p,model:()=>m,save:persist,restore:()=>{restore();refresh()},pose:fieldPose,projectJSON,logID:()=>fabrication.plan(getSolids()).ref,fieldCamera,quick:()=>fieldKit(fieldSide)};');
const api=w.qa;
function draw(name){
 if(!process.argv[2]){assert(Object.keys(api.pose()).length>=3);return}
 latest(1);assert.deepEqual(errors,[]);
 const cv=doc.querySelector('#preview');
 if(process.argv[2])fs.writeFileSync(process.argv[2]+'/'+name+'.png',cv.native.toBuffer('image/png'));
}
const find=s=>doc.querySelector(s);
const click=s=>{assert(find(s),s);find(s).click();assert.deepEqual(errors,[])};
assert(find('footer').textContent.includes('Frameform v2.4.0'));
const set=(key,v)=>{const el=find(key);el.value=v;el.dispatchEvent(new w.Event('change'));assert.deepEqual(errors,[])};
click('#fieldTab');click('#fd-start');
assert(api.state().field);
assert.equal(api.state().depth,5.5);
assert.equal(api.state().rim,6);
assert.equal(api.state().groove,0);
assert.equal(find('#fd-full').getAttribute('aria-pressed'),'true');
assert.equal(find('#fd-tray').hidden,false);
assert.equal(doc.activeElement,find('#fd-left'));
click('#fd-apart');draw('apart');
click('#fd-closed');draw('seated');
click('#fd-right');click('#fd-record');
set('#ffr-e0',2.25);click('#ffr-uniform');
set('#ffr-id','R12');set('#ffr-cx','26');set('#ffr-cy','19');set('#ffr-axis','86');
click('#ffr-save');click('#ffr-use');
assert.equal(api.state().field.right.id,'R12');
assert.equal(api.state().field.left.edges[0],2);
assert.equal(api.state().field.right.edges[2],2.25);
click('#fd-adjust summary');click('#fd-liners');assert(api.state().field.liners);
set('#fd-play','0.35');assert.equal(api.state().field.play,.35);
set('#fd-radial','0.4');assert.equal(api.state().field.radial,.4);
draw('liners');
click('#fd-full');draw('pair');
api.save();const before=api.projectJSON(),ref=api.logID();
click('#fd-off');click('#actions .action');assert.equal(api.state().field,null);click('#undo');assert.equal(api.projectJSON(),before);
api.restore();assert.equal(api.projectJSON(),before);assert.equal(api.logID(),ref);
click('#fd-record');
set('#ffr-e0',5.25);click('#ffr-uniform');
assert(find('#ffr-use').disabled);assert(!find('#ffr-save').disabled);
assert(find('#ffr-valid').textContent.includes('4.40'));
click('#close');
click('#fd-trace');assert.equal(find('#rlRight').getAttribute('aria-pressed'),'true');
click('#rlLeft');click('#actions .action');
assert.equal(find('#fd-left').getAttribute('aria-pressed'),'true');
assert.equal(find('#fd-kit').textContent,'Left test kit · ZIP');
click('#fd-right');click('#reclaim');assert.equal(find('#rlRight').getAttribute('aria-pressed'),'true');click('#close');
click('#fd-stock');assert(find('#ffr-stock').open);click('#close');
click('#fd-help');assert(find('#fd-guide').textContent.includes('shoulder'));click('#close');
click('#export');assert(find('#fd-modal-plate'));assert.equal(doc.querySelectorAll('.exportList .item').length,9);
click('#toFactory');assert(find('#fabStep'));click('#close');
click('#fd-off');click('#actions .action');assert(!find('#decorate').disabled);
click('#fresh');click('#actions .action');click('#fieldTab');
assert.equal(find('#fd-tray').hidden,true);
click('#fd-start');assert.equal(api.state().shape,'Wayfarer');assert(api.state().field);
click('#fd-off');click('#actions button');assert(api.state().field);
console.log('PASS Field Mode, 4 canvas poses, records, stock, measured right, liners, presets, undo, restore, trace, export, reports.');
w.close();
