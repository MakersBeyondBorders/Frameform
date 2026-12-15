// Run with node tests/factory.cjs from a checkout, or pass src/ as the first argument.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const src=process.argv[2]||path.join(__dirname,'..','src');
const source=key=>fs.readFileSync(path.join(src,key+'.js'),'utf8');
const read=Object.create(null);
const ctx=new Function('localStorage',source('exports')+'\n'+source('factory')+`
 const p={name:'<script>unsafe</script>',hinge:'fixed',groove:0.6,gap:0.15,rim:4,depth:5,shape:'Round'};
 const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 const m={outer:rect(-70,-20,140,40),lens:rect(10,-16,50,32),lensR:rect(-60,-16,50,32),slot:rect(63,10,3,4),slotR:rect(-66,10,3,4)};
 const rate={price:20,density:1.24},projectJSON=()=>JSON.stringify({design:p});
 const partColor=k=>k==='front'?'#123456':'#abcdef',warning='Check fit',hingeHelp=()=>'<b>test</b>';
 const cube=(x,y,z)=>({v:[[0,0,0],[x,0,0],[x,y,0],[0,y,0],[0,0,z],[x,0,z],[x,y,z],[0,y,z]],f:[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]]});
 const getAssembly=()=>({front:cube(140,40,5),left:cube(150,26,4),right:cube(150,26,4)});
 return {f:fabrication,solids:getAssembly(),p,files:factoryFiles};
`)({getItem:k=>read[k]||null});
const {p,f,solids,files}=ctx;
const settings=f.config();
const q=f.plan(solids);
assert.equal(q.plates.length,1);assert.equal(q.oversize.length,0);assert.equal(q.w,2.4);
assert.equal(q.parts[0].bed,5600);assert.equal(q.parts[0].area,0);
const flexible=f.plan({...solids,'left-tip-cushion':solids.left});
assert.equal(flexible.plates.length,2);
assert(flexible.plates.every(a=>a.every(b=>a[0].stock===b.stock)));
assert.equal(flexible.plates[1][0].stock,'Flexible stock');
const scale=f.plan(solids,{...settings,shrink:2});
assert(Math.abs(scale.parts[0].size[0]-140/0.98)<.001);
assert.equal(scale.ref===q.ref,false);
const rotated=f.plan(solids,{...settings,x:50,y:180});
assert.equal(rotated.plates.length,3);
assert(rotated.parts.every(a=>a.rot));
assert(f.plan(solids,{...settings,x:100,y:100}).oversize.length===3);
const stress={...solids,left:{...solids.left,f:solids.left.f.slice(1)}};
assert.throws(()=>f.plan(stress),/mesh check/);
for(const x of [40,100,150,160,180,250])for(const y of [40,170,180,250]){
 const plan=f.plan(solids,{...settings,x,y});
 assert.equal(plan.oversize.length+plan.plates.flat().length,3);
 for(const a of plan.plates)for(const b of a){
  assert(b.x>=settings.edge&&b.y>=settings.edge&&b.x+b.w<=x-settings.edge&&b.y+b.h<=y-settings.edge);
  for(const c of a)if(b!==c)assert(c.x+c.w+settings.gap<=b.x||b.x+b.w+settings.gap<=c.x||c.y+c.h+settings.gap<=b.y||b.y+b.h+settings.gap<=c.y);
 }
}
const longName='green-shoe.frameform.factory.v2.log.'+q.ref;
read[longName]=JSON.stringify({results:['Pass','Fail','Untested'],notes:'operator-secret<script>bad</script>'});
const pack=files(solids);
assert(pack['plate-01.3mf'] instanceof Uint8Array);
const mf=Buffer.from(pack['plate-01.3mf']).toString();
assert(mf.includes('displaycolor="#123456"'));assert(mf.includes('displaycolor="#ABCDEF"'));
assert.equal((mf.match(/<object id=/g)||[]).length,3);
assert.equal((mf.match(/<item objectid=/g)||[]).length,3);
assert.equal((mf.match(/<triangle v1=/g)||[]).length,36);
assert(!pack['build-sheet.html'].includes('operator-secret'));
assert(!pack['build-sheet.html'].includes('<script>'));
assert(f.report(q,true).includes('operator-secret&lt;script&gt;bad&lt;/script&gt;'));
assert(f.report(q,true).includes('2 of 12 evaluated · 1 failed'));
assert.equal((pack['front-nominal.dxf'].match(/LWPOLYLINE/g)||[]).length,5);
assert.equal((f.step(solids).match(/FACETED_BREP\('/g)||[]).length,3);
assert.equal((f.step(solids).match(/FACE_SURFACE\('/g)||[]).length,36);
console.log('Manufacturing fixtures passed, including packing bounds, calibration, mesh errors, numeric checks, STEP, DXF, 3MF and report privacy.');
