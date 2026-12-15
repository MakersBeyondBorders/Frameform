// Exercise the production bundle, write the exact one-eye kit and example.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(__dirname+'/../dist/index.html','utf8');
const js=html.split('<script>')[1].split('</script>')[0];
const src=js.slice(js.indexOf('// Frameform geometry.'),js.indexOf('controls();bindCamera();restore();'));
const fn=new Function('earcut','document','localStorage',src+`
return {
 fixture:()=>fieldInput({...preset(),name:'Field trial 01'},SnapRim.fresh()),
 mount(d){p=d;m=buildModel(d);return m}, round:()=>parseProject(projectJSON()),parse:parseProject,
 kit:fieldKit,projectJSON,exportAll:()=>pack(true),
 getSolids,measure:meshInfo,fold:collisionsAt,
 mock:side=>SnapRim.sample(p,side).pieces,
 stock:side=>LensLab.normalize(side==='left'?m.lens:flip(m.lensR)),
 solid:()=>mass(m,rate),
 trial:()=>{const s=SnapRim.sample(p,'left');return Object.entries(s.pieces).map(([k,v])=>[k,meshInfo(v).volume])}
}`);
const a=fn(require('../src/vendor/earcut.min.js'),{createElement:()=>({}),querySelectorAll:()=>[]},{getItem:()=>null});
const d=a.fixture(),m=a.mount(d);
assert.equal(d.depth,5.5);assert.equal(d.rim,6);assert.equal(Object.keys(m.parts).length,5);
assert.deepEqual(d,a.round());
assert.equal(JSON.parse(a.projectJSON()).schema,3);
const side=a.stock('left'),file=a.projectJSON();
for(const bad of [{play:.27},{liners:0},{axial:5},{radial:-1},{left:{edges:[2,1]}}]){
 const obj=JSON.parse(file);Object.assign(obj.design.field,bad);assert.throws(()=>a.parse(JSON.stringify(obj)));
}
for(const bad of [{pad:1},{rim:4},{depth:4},{wrap:5},{groove:.6},{split:true}]){
 const obj=JSON.parse(file);Object.assign(obj.design,bad);assert.throws(()=>a.parse(JSON.stringify(obj)));
}
const sample=a.kit('left'),full=a.exportAll();
console.log('Nominal parts',a.trial(),'solid frame mass',a.solid());
if(process.argv[2]){
 fs.mkdirSync(process.argv[2],{recursive:true});
 for(const [n,data] of Object.entries({'Frameform-Snap-Test-v2.2.0.zip':sample,'Frameform-Field-Frame-v2.2.0.zip':full,'Field-trial.frameform.json':file}))fs.writeFileSync(path.join(process.argv[2],n),data);
}
const right=side.map(([x,y])=>[x*.92,y*1.12]);
const raw=JSON.parse(file);
raw.design.trace={left:side,right,linked:false};
Object.assign(raw.design,{depth:6,hinge:'printed'});
Object.assign(raw.design.field,{liners:true});
Object.assign(raw.design.field.right,{edges:[2.1,2.35,2,2.2],cx:24,cy:17,id:'B014',axis:47});
const test=a.parse(JSON.stringify(raw));
a.mount(test);assert.deepEqual(test,a.round());
assert.equal(Object.keys(a.getSolids()).length,13);
for(const [k,v] of Object.entries({...a.getSolids(),...a.mock('right')}))assert(a.measure(v).valid,k);
const b=a.kit('right');
assert(b.length>10000);
if(process.argv[2])fs.writeFileSync(path.join(process.argv[2],'liners-check.zip'),b);
console.log('PASS field kit, full kit, scratch migration, asymmetric trace, liner, center, hinge and bad data checks.');
