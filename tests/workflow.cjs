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
w.requestAnimationFrame=()=>0;w.cancelAnimationFrame=()=>{};
w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;
const {createCanvas}=require('@napi-rs/canvas');
Object.defineProperty(w.Element.prototype,'clientWidth',{get(){return this.id==='ffm-pair'?670:this.parentElement?.id==='ffm-bake'?760:427}});
Object.defineProperty(w.Element.prototype,'clientHeight',{get(){return this.parentElement?.id==='ffm-bake'?405:500}});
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
w.eval(doc.querySelector('script').textContent);
const find=s=>doc.querySelector(s);
const click=s=>{assert(find(s),s);find(s).click();assert.deepEqual(errors,[])};
assert(find('footer').textContent.includes('Frameform v2.2.0'));
click('#collection');
const designs=['Workbench','Copper traces','Chip','Gear train'];
for(const [i,title] of designs.entries()){
 if(i)click('#collection');
 click('#ffg-sample'+i);
 assert.equal(find('#name').textContent,title);
 assert.equal(find('#export').disabled,false);
}
click('#collection');click('#ffg-save');click('#ffg-confirm');
assert(find('#ffg-info0'));click('#ffg-examples');click('#ffg-sample0');
assert.equal(find('#name').textContent,'Workbench');
click('#export');assert.equal(doc.querySelectorAll('.exportList .item').length,7);
click('#toFactory');assert(find('#fabStep'));click('#close');
click('#mirror');assert(find('#ffm-upload'));click('#close');
click('#decorate');assert(find('#mod-color'));click('#close');
click('[data-panel="build"]');click('#fresh');click('#actions .action');
assert(find('#export').disabled);assert(!find('#design').hidden);
click('#undo');assert.equal(find('#name').textContent,'Workbench');
assert.deepEqual(errors,[]);
console.log('Bundled DOM workflow passed. Four gallery demos, snapshot, manufacturing, portrait, accessories, new design and undo.');
w.close();
