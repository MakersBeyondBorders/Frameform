const fs=require('fs');
const earcut=require('../src/vendor/earcut.min.js');
const code=['geometry','temples','exports','model','hinges','styles'].map(s=>fs.readFileSync(__dirname+'/../src/'+s+'.js','utf8')).join('\n');
const {defaults,profiles,buildModel}=new Function('earcut',code+'\nreturn {defaults,profiles,buildModel}')(earcut);
const cases=[];
for(const shape of Object.keys(profiles))for(const height of [30,50])for(const rim of [3,6])for(const width of [42,60]){
 const {front,left,right}=buildModel({...defaults,bridge:15,depth:4,gap:0.4,drop:32,temple:120,groove:.8,rim,shape,width,height});
 cases.push({id:[shape,height,rim,width].join('-'),front,left,right});
}
fs.writeFileSync(process.argv[2],JSON.stringify(cases));
