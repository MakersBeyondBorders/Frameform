const fs=require('fs');
const earcut=require('../src/vendor/earcut.min.js');
const code=['geometry','temples','exports','model','hinges','styles'].map(s=>fs.readFileSync(__dirname+'/../src/'+s+'.js','utf8')).join('\n');
const {defaults,fields,profiles,buildModel,meshInfo,printMesh,fitTest,binarySTL,storeZip}=new Function('earcut',code+'\nreturn {defaults,fields,profiles,buildModel,meshInfo,printMesh,fitTest,binarySTL,storeZip}')(earcut);
let seed=83;const random=()=> (seed=(seed*16807)%2147483647)/2147483647;
let fails=0, list=[];
const n=Number(process.argv[2]||5);
for(let shape of Object.keys(profiles))for(let j=0;j<n;j++){
 let p={...defaults,shape};
 if(j)for(const [k,[s,a,b,step]] of Object.entries(fields))p[k]=j==1?a:j==2?b:a+step*Math.round((b-a)*random()/step);
 const {front,left,right,outer}=buildModel(p);
 const m=meshInfo(printMesh(front,'front'));
 const arm=meshInfo(printMesh(left,'left'));
 const fit=fitTest(p);
 const infos=[m,arm,meshInfo(printMesh(right,'right')),meshInfo(printMesh(fit.socket,'front')),meshInfo(printMesh(fit.arm,'left'))];
 if(infos.some(i=>!i.valid)){console.log(p,infos.map(i=>i.error));fails++}
 if(j==0)console.log(shape,m.size,m.volume,arm.volume,front.f.length);
 if(process.argv[3])list.push({id:shape+'-'+j,front,left,right});
}
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(list));
console.log('Failures',fails,'of',n*Object.keys(profiles).length); if(fails)process.exit(1);
