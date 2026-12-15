// Optional standalone unit test for the lens inventory. Requires jsdom.
const fs=require('fs'),assert=require('assert/strict'),{JSDOM}=require('jsdom');
const src=__dirname+'/../src/';
const file=x=>fs.readFileSync(src+x+'.js','utf-8');
const txt=file('records');
const w=new JSDOM('<dialog id="dialog"><h2 id="dialogTitle"></h2><div id="body"></div><div id="actions"></div></dialog>',{url:'https://example.test/',runScripts:'outside-only'}).window;
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
w.Element.prototype.scrollIntoView=function(){};
w.eval(['geometry','styles','model','reclaim','files'].map(file).join('\n')+'\n'+txt+'\nconst $=s=>document.getElementById(s),p={...defaults},applyFieldRecord=(side,obj,q)=>{window.apply={side,obj,q}},fieldDialog=side=>window.last=side;window.demo={p,FieldRecords};saveFile=(name,data)=>window.saved=data;');
const {FieldRecords:fr,p}=w.demo;
const id=k=>w.document.getElementById('ffr-'+k),get=k=>w.document.querySelector(k);
const type=(k,v)=>{id(k).value=v;id(k).dispatchEvent(new w.Event('input'))};
const schema={edges:[2,2,2,2],note:'',cx:null,cy:null,axis:null,id:''};
assert.equal(JSON.stringify(fr.validate(schema)),JSON.stringify(schema));
for(const o of [null,{},[],{edges:[2,2,2,undefined]},{edges:[2,2,1,2.51]},{edges:[2,2,2]},{cx:3},{cx:94,cy:6},{cx:'na',cy:'x'},{axis:181},{note:'<img src=x/>'},{id:'\u0000'}]){
 assert.throws(()=>fr.validate(o===null?null:Object.keys(o).length?{...schema,...o}:o));
}
fr.open('right');id('browse').click();assert(id('stock').open);
assert.equal(id('size').textContent,'51 × 39 mm');
type('e0',2.4);id('uniform').click();
assert.equal(id('e3').value,'2.4');
type('cx',59);assert(id('use').disabled);type('cy',29);assert(id('use').disabled);
type('cx',24);type('axis',135);assert(!id('use').disabled);
assert(id('svg').querySelector('circle'));
type('id','RK');type('note','Test inventory');
id('save').click();assert.equal(id('summary').textContent,'Lens stock · 1');
id('save').click();assert(id('status').textContent.includes('in use'));
id('export').click();assert.equal(fr.parse(w.saved)[0].side,'right');
const data=JSON.parse(w.saved);
for(const bad of ['','{}','[1]',JSON.stringify({...data,items:[...data.items,...data.items]}),w.saved.replace('Test inventory','<foo>'),w.saved.replace('2.4','3.14159'),w.saved.replace('"side":"right"','"side":"x"')])assert.throws(()=>fr.parse(bad));
id('use').click();assert.equal(w.apply.q,null);assert.equal(w.last,'right');
fr.open('left');assert.equal(id('summary').textContent,'Lens stock · 1');
get('button[aria-label="Preview RK"]').click();
assert.equal(id('id').value,'RK');assert(id('source').textContent.includes('mirrored'));
id('use').click();assert.equal(w.apply.side,'left');assert.equal(w.apply.obj.cx,24);assert.equal(w.apply.obj.cy,29);assert.equal(w.apply.obj.axis,135);assert(w.apply.q.length>=16);
get('button[aria-label="Delete RK"]').click();get('.fr-entry button:last-child').click();assert(get('button[aria-label="Delete RK"]'));
get('button[aria-label="Delete RK"]').click();get('.fr-entry button').click();assert.equal(id('summary').textContent,'Lens stock · 0');
Object.defineProperty(id('file'),'files',{value:[{size:w.saved.length,text:async()=>w.saved}]});
id('file').dispatchEvent(new w.Event('change'));
setImmediate(()=>{
 get('#ffr-pending button').click();assert.equal(id('summary').textContent,'Lens stock · 1');
 type('id','AA');w.localStorage.removeItem('green-shoe.frameform.lens-stock.1');id('save').click();assert(id('status').textContent.includes('another tab'));
 w.localStorage.setItem('green-shoe.frameform.lens-stock.1','malformed');fr.open('right');assert(id('save').disabled);assert(!id('export').disabled);id('export').click();assert.equal(w.saved,'malformed');
 Object.defineProperty(w,'localStorage',{configurable:true,get(){throw Error('blocked')}});fr.open('right');type('id','BB');id('save').click();fr.open('left');assert.equal(id('summary').textContent,'Lens stock · 1');
 console.log('Stock tests passed. Validation, center check, orientation preview, uniform thickness, save, reload, duplicate ID, cross-side contour transfer, deletion and cancel, export/import, damaged storage, stale-tab protection and session fallback.');
 w.close();
});
