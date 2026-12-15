// Run with node tests/hinge-check.js. All checks use the hinge source directly.
// These are geometric regression tests. Motion between samples, clearance on
// a real printer and repeated loading must be tested independently.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../src');
const earcut=require(path.join(root,'vendor/earcut.min.js'));
const code=['exports.js','hinges.js'].map(s=>fs.readFileSync(path.join(root,s),'utf8')).join('\n');
const {foldParts,hingeTest,hingeModes,meshInfo,foldCollision}=new Function('earcut',code+'\nreturn {foldParts,hingeTest,hingeModes,meshInfo,foldCollision}')(earcut);
const presets={
 normal:{splay:0,bend:44,play:.2,bridge:19,width:51,temple:140,drop:24,depth:5,gap:.15},
 clash:{splay:7,bend:34,play:.4,bridge:15,width:42,temple:160,drop:12,depth:7,gap:.4},
 short:{splay:3,bend:52,play:.15,bridge:15,width:42,temple:120,drop:32,depth:4,gap:.05}
};
let components=0,samples=0,stops=0,poses=0,clashes=0;
function printCheck(m){
 const lo=[0,1,2].map(i=>Math.min(...m.v.map(pt=>pt[i])));
 const mesh={f:m.f,v:m.v.map(pt=>pt.map((q,i)=>q-lo[i]))};
 const result=meshInfo(mesh);
 assert(result.valid,result.error);
}
for(const [label,q] of Object.entries(presets)){
 const cx=q.width+q.bridge/2+5.5,cy=10.14;
 for(const hinge of Object.keys(hingeModes)){
   const p={...q,hinge};
   const s={...foldParts(p,1,cx,cy),...foldParts(p,-1,cx,cy)};
   for(const a of ['left','right']){
     const reach=Math.max(...s[a].v.map(pt=>-pt[2]));
     assert(Math.abs(reach-p.temple)<1e-4,hinge+' '+a+' '+reach);
   }
   for(const m of Object.values(s)){printCheck(m.print);components++}
   for(const m of Object.values(hingeTest(p))){printCheck(m);samples++}
   if(hinge!=='flexure'){
     const stop=foldCollision(foldParts(p,1,cx,cy,-5));
     assert(stop.some(f=>f.includes('left-mount')),'Missing stop '+label+' '+hinge);
     stops++;
   }
   for(const angle of [0,10,45,80,90,110,135,160,180]){
     const all={...foldParts(p,1,cx,cy,Math.min(angle,90)),...foldParts(p,-1,cx,cy,Math.max(angle-90,0))};
     const hits=foldCollision(all);
     assert.equal(hits.length,label==='clash'&&angle>=80?1:0,label+' '+hinge+' '+angle+' '+JSON.stringify(hits));
     poses++;clashes+=hits.length;
   }
 }
}
console.log('Hinge tests passed.',{components,samples,stops,poses,clashes});
