// Usage: node tests/mirror-test.cjs [optional_path_to_8bit_PGM]
// The optional sample must be P5 binary, 0–255, no comments, largest dimension <=600.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=fs.existsSync(path.join(__dirname,'mirror.js'))?__dirname:path.join(__dirname,'../src');
const src=['mirror-models.js','mirror.js'].map(x=>fs.readFileSync(path.join(dir,x),'utf8')).join('\n');
const {ffMirrorDetect:detect,ffMirrorEstimate:estimate}=new Function(src+';return {ffMirrorDetect,ffMirrorEstimate}')();
assert.equal(detect(new Uint8Array(120*140).fill(127),120,140),null);
assert.equal(estimate(100,4,62,1),null);
const s=estimate(200,100,63,.5);
assert.equal(s.nominal,126);
assert.equal(s.low,192*63/108);
assert.equal(s.high,208*63/92);
if(process.argv[2]){
 const pgm=fs.readFileSync(process.argv[2]);
 const [hdr,width,height]=/^P5\s+(\d+)\s+(\d+)\s+255\s/.exec(pgm.toString('ascii',0,80));
 const w=Number(width),h=Number(height),pixels=pgm.subarray(hdr.length);
 assert(pixels.length===w*h&&Math.max(w,h)<=600);
 const staticResult=detect(pixels,w,h),trackingResult=detect(pixels,w,h,true);
 assert(staticResult&&trackingResult);
 assert(staticResult.eyes[0][0]<staticResult.eyes[1][0]);
 assert(detect(pixels,w,h,true,trackingResult.box));
 console.log('Estimated eye points',staticResult.eyes);
}
console.log('Mirror tests passed');
