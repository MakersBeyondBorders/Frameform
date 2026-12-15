// Exercise the packaged app's own geometry, parser, and exports in Node.
const fs=require('node:fs'), assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2]||__dirname+'/../dist/index.html','utf8');
const script=html.split('<script>')[1].split('</script>')[0];
assert(html.includes('Frameform v2.4.0'));
assert(!/(<script [^>]*src=|<link rel="stylesheet"|fetch\(|XMLHttpRequest)/.test(html));
new Function(script);
const code=script.slice(script.indexOf('// Frameform geometry.'),script.indexOf('controls();bindCamera();restore();'));
const api=new Function('earcut','localStorage','document',code+`
 return {
   get:()=>p, set:x=>{p=x;m=buildModel(p)},defaults,fields,profiles,buildModel,overall,meshInfo,
   preset,blank,parseProject,projectJSON,validateTrace,validateMods,
   kit:()=>pack(true),getSolids,sampleKit, mass:()=>mass(m,rate),gauge:()=>printMesh(noseGauge(p,m),'front'),
   curves:shape=>LensLab.normalize(LensLab.curve(LensLab.fit(LensLab.normalize(aperture({...defaults,shape}))))),
   verifyDXF:q=>LensLab.vector(LensLab.dxf(LensLab.exportVector(q,'dxf'))),
   stl:binarySTL, zip:storeZip, fold:collisionsAt, count:()=>Object.keys(m.parts).length,
   width:()=>overall(m), styleColor, tools:ffCollection
 }
`)(require('../src/vendor/earcut.min.js'),{getItem:()=>null},{createElement:()=>({}),querySelectorAll:()=>[]});
const v1={app:'Frameform',version:'1.0.0',schema:1,units:'mm',design:{name:'Legacy pair',shape:'Wayfarer',color:'#ec531c',width:51,height:39,bridge:19,temple:140,rim:4.5,depth:5,drop:24,gap:.15,groove:.6}};
const original=api.parseProject(JSON.stringify(v1));assert.equal(original.hinge,'fixed');assert.equal(original.templeR,140);
api.set(original);assert.equal(api.width().toFixed(1),'139.8');assert.equal(api.mass().toFixed(1),'19.2');
const raw=api.projectJSON();assert.deepEqual(api.parseProject(raw),original);
for(const o of [{width:12},{height:'4'},{name:'  '},{name:'a'.repeat(49)},{shape:'constructor'},{shape:'invalid'},{color:'javascript:'},{gap:0.051},{drop:1000},{hinge:'toString'},{mods:{mark:'<unknown>'}},{trace:{left:[]}}]){
 const q=JSON.parse(raw);Object.assign(q.design,o);assert.throws(()=>api.parseProject(JSON.stringify(q)));
}
for(const s of ['bad','[]','{}',raw.replace('"mm"','"in"'),raw.replace('"schema": 2','"schema": 22')])assert.throws(()=>api.parseProject(s));
assert.equal(api.parseProject(raw.replace('"Wayfarer"','null')).shape,null);
assert.equal(Object.keys(api.profiles).length,24);
const checkMesh=(q,k)=>{const result=api.meshInfo(q);assert(result.valid,k+' '+result.error)};
function verify(design){
 api.set(design);
 assert.deepEqual(api.parseProject(api.projectJSON()),design);
 for(const [key,mesh] of Object.entries(api.getSolids()))checkMesh(mesh,key);
 console.log('Solid checks passed',design.name,api.count(),'parts',api.mass().toFixed(1),'g');
}
verify({...api.preset(),name:'Wellington regression',shape:'Wellington',width:44.5,height:32.5,bridge:18,temple:146,rim:5.75,depth:5.5,drop:18,gap:.35,groove:.8,span:5.5,tilt:-2,bend:43,nose:1.5,wrap:.5,bevel:.3,brow:.25});
const L=api.curves('Panto'),R=api.curves('Square');
assert.deepEqual(api.verifyDXF(L),L);
const trace=api.validateTrace({left:L,right:R,linked:false});
verify({...api.preset(),name:'Independent seats',trace,split:true,tilt:8,asym:true,templeR:144,pad:1,bevel:.3});
for(const mode of ['rings','mockup'])assert(api.sampleKit(mode).length>5000);
checkMesh(api.gauge(),'Nose sample');
verify({...api.preset(),name:'Extreme fit',hinge:'filament',splay:7,tilt:12,temple:120,depth:4,rim:3,bend:52,drop:12,bridge:15,width:42,height:30,span:6,brow:4,play:.2});
const stock=[
 {...api.preset(),name:'Workbench',hinge:'printed',armColor:'#242527'},
 {...api.preset(),name:'Copper traces',shape:'Panto',hinge:'filament',color:'#226255',height:42,mods:api.validateMods({color:'#d19949',mark:'circuit'})},
 {...api.preset(),name:'Chip',shape:'Flat top',height:37,hinge:'screw',color:'#242527',armColor:'#226255',mods:api.validateMods({color:'#d19949',mark:'chip',tips:'ring'})},
 {...api.preset(),name:'Gear train',shape:'Hexagon',height:42,color:'#3054b3',mods:api.validateMods({color:'#ec531c',face:'brow',mark:'gear'})}
];
assert.deepEqual(api.tools.starter().frames.map(f=>f.revs[0].design),stock);
for(const d of stock)verify(d);
api.set(stock[0]);assert.deepEqual(api.fold(180),[]);
const kit=api.kit();
if(process.argv[3]){
 fs.writeFileSync(process.argv[3],kit);
 if(process.argv[4]){
 const data={app:'Frameform Collection',schema:1,units:'mm',fits:[],frames:stock.map(design=>({name:design.name,group:'Green Shoe Garage',creator:'Green Shoe Garage',license:'',favorite:false,revs:[{at:Date.UTC(2026,11,15,16),design}]}))};
 fs.writeFileSync(process.argv[4],JSON.stringify(data,null,2));
 }
}
console.log('Release checks passed. Kit size',kit.length);
