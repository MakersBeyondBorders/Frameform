const fs=require('node:fs'),assert=require('node:assert/strict');
const src=['geometry','temples','model','styles','exports','retainer','hinges'].map(k=>fs.readFileSync(__dirname+'/../src/'+k+'.js','utf8')).join('\n');
const api=new Function('earcut',src+'; return {SnapRim,defaults,profiles,buildModel,meshInfo,outline,printMesh}')(require('../src/vendor/earcut.min.js'));
const {SnapRim:S,defaults,profiles,buildModel,meshInfo,outline}=api;
const cases=[];
function qa(id,parts,keep){
 const data={};
 for(const [k,m] of Object.entries(parts)){
   const checks=meshInfo(m);
   if(!checks.valid)throw Error([id,k,checks.error].join(' '));
   data[k]={v:m.v,f:m.f};
 }
 if(keep)cases.push({id,parts:data});
}
let count=0;
const list=Object.keys(profiles);
for(const [i,shape] of list.entries()){
 for(let a=0;a<3;a++){
 const f=S.fresh();
 f.liners=a===1;
 f.play=[.25,.35,.15][a];
 f.radial=[.25,.5,.1][a];
 f.axial=[.15,.4,0][a];
 if(a){f.left.edges.fill(a===1?3.7:5.55);f.right.edges.fill(.8)}
 const d={...defaults,shape,field:f,rim:6,groove:0,depth:a?7:5.5,bridge:[19,15,26][a],width:[51,60,42][a],height:[39,30,50][a],span:a===2?6:2,hinge:a===1?'printed':'fixed'};
 const q=buildModel(d),parts={...q.parts};
 for(const side of ['left','right']){
   const e=S.eye(d,q,side);
   parts[side+'-blank']=S.blank(d,e);
   if(!i)qa(side+'-test-'+a,S.sample(d,side).pieces,true);
 }
 qa(shape+'-assembly-'+a,parts,process.argv[3]==='all'||i===0||[1,6,9,12,14,19,23].includes(i)&&a===0);
 count++;
 }
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(cases));
console.log('PASS',count,'assemblies,',cases.length,'saved for independent checks.');
