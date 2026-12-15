function buildTests(){
 const files=nominalTestParts();
 for(const [k,part] of Object.entries(hingeTest(p)))files['test/'+k+'.stl']=binarySTL(part);
 return files;
}
function pack(all=true,solids){
 const files=buildTests();
 if(all){
   const set=solids||getSolids();
   for(const [key,mesh] of Object.entries(set))files[key+'.stl']=binarySTL(mesh);
   if(p.field){
     files['field/ASSEMBLY.txt']=fieldInstructions(p);
     for(const side of ['left','right']){
       const q=SnapRim.eye(p,m,side);
       files['field/'+side+'-assembly.svg']=fieldMap(side);
       files['field/'+side+'-blank.stl']=binarySTL(printMesh(SnapRim.blank(p,q),'front'));
     }
   }
   files['outline.svg']=outlineSVG(m);
   Object.assign(files,factoryFiles(set));
 }
 files['frame.frameform.json']=projectJSON();
 files['PRINT-ME.txt']=notes(all?'FULL KIT':'JOINT TEST ONLY');
 return storeZip(files);
}
function sampleKit(kind){
 const data={'frame.frameform.json':projectJSON()};
 if(kind==='rings'){
    for(const side of ['left','right']){
      const ring=makeRim(p,m,side==='right');
      data[side+'-test-rim.stl']=binarySTL(printMesh(ring,'front'));
    }
    data['READ-ME.txt']='Single continuous, nominal test rims with the selected depth, bow and groove. These are fit coupons, even if the front is split. Use a non-optical blank for initial checks. Do not force an existing lens. '+warning;
 }else{
    const flat=solid([m.outer,m.lens,m.lensR,m.slot,m.slotR],1.4,0,0);
    data['front-fit.stl']=binarySTL(printMesh(bowMesh(flat,p,m),'front'));
    for(const side of ['left','right']){
      const mesh=printMesh(m[side],side);
      const high=Math.max(...mesh.v.map(a=>a[2]));
      for(const v of mesh.v)v[2]*=1.4/high;
      data[side+'-outline.stl']=binarySTL(mesh);
    }
    data['READ-ME.txt']='1.4 mm thick size comparison samples only. Compare against your current glasses on a bench. Mounts and lenses are omitted. Arm profiles have reduced transverse thickness. The tabs are not intended for assembly. '+warning;
 }
 return storeZip(data);
}
function runExport(kind,solids){
 try{
   const single=!!solids?.[kind];
   const data=single?binarySTL(solids[kind]):kind==='gauge'?binarySTL(printMesh(noseGauge(p,m),'front')):
    ['rings','mockup'].includes(kind)?sampleKit(kind):pack(kind==='all',solids);
   const name=baseName()+'-'+(single?kind+'.stl':({all:'print-kit.zip',test:'joint-test.zip',gauge:'nose-gauge.stl',rings:'test-rims.zip',mockup:'size-samples.zip'})[kind]);
   saveFile(name,data,name.endsWith('.stl')?'model/stl':'application/zip');
   $('dialog').close();notify('Download started · '+name);
 }catch(e){problem('Export stopped',e.message+' Check your dimensions or use Undo and try again.')}
}
function exportModal(){
 if(!m)return;
 try{
 const solids=getSolids(),names=Object.keys(solids);
 const titles={front:'Frame front',left:'Left temple',right:'Right temple','front-rim':'Front retainer','rear-rim':'Rear rim'};
 let rows='';
 for(const [i,key] of names.entries()){
  const label=titles[key]||key.replaceAll('-',' ').replace(/^./,s=>s.toUpperCase());
  const info=meshInfo(solids[key]);
  if(!info.valid){problem('Check '+label.toLowerCase(),info.error+' Adjust the dimensions or undo the last edit.');return}
  rows+='<div class="item"><i>'+icon('cube')+'</i><div><b>'+label+'</b><small>'+info.size.map(x=>+x.toFixed(2)).join(' × ')+' mm</small></div><button class="bordered" id="part-'+i+'" aria-label="Download '+label.toLowerCase()+' STL"><i>'+icon('download')+'</i>STL</button></div>';
 }
 const minWall=checkWalls(m,p);
 const clash=p.hinge==='fixed'?[]:collisionsAt(180);
 const warn=(p.field?'Bench prototype. Use Field to test one eye. Wall estimate excludes catch windows. ':'')+(minWall<1.6?'Thin wall near an opening. Increase rim width. ':'')+
 (clash.length?'Folded parts intersect. Try shorter temples or a wider front. ':'')+
 (p.split?'Separate rim halves need additional retention. ':'')+
 (p.wrap?'Check bowed surfaces for supports. ':'');
 const q=p.field?fabrication.layout(solids):null;
 const primary=q?'<div class="fd-export"><p><b>'+names.length+' parts</b> · both rings, front and arms</p>'+
 '<button id="fd-modal-plate" class="action" '+(q.oversize.length?'disabled':'')+'><i>'+icon('download')+'</i>'+fieldDownloadLabel(q)+'</button>'+
 '<button class="bordered" id="fd-modal-zip">'+(q.oversize.length?'STL files & guides · ZIP':'All files · ZIP')+'</button>'+
 '<div id="fd-modal-issue" role="alert" class="fd-warn">'+(q.oversize.length?fieldBedError(q):'')+'</div></div>':'';
 dialog(q?'Download full frame':'Export frame',primary+'<p class="small">'+names.length+' closed solids · Estimated minimum opening wall '+minWall.toFixed(2)+' mm</p>'+
 (warn?'<p class="notice">'+warn+'</p>':'')+
 (q?'<details class="fd-files"><summary>Individual STL files <i>'+icon('down')+'</i></summary>':'')+
 '<div class="exportList">'+rows+'</div>'+(q?'</details>':'')+'<p class="small" style="margin:14px 0">The full ZIP includes nominal STL files, printable tests, project JSON, drawings, a parts list and a build sheet. It also includes 3MF plates when the parts fit your printer.</p>'+
 '<button id="toFactory" class="bordered"><i>'+icon('printer')+'</i>Print setup · 3MF, STEP, DXF & PDF</button>'+
 '<p class="notice">'+warning+'</p>',
 q?[['Joint test',()=>runExport('test')],['Close']]:[['Joint test',()=>runExport('test')],['Download ZIP',()=>runExport('all',solids),'action']]);
 if(q){
   $('fd-modal-plate').onclick=()=>fieldDownload('plate',$('fd-modal-issue'));
   $('fd-modal-zip').onclick=()=>fieldDownload('all',$('fd-modal-issue'));
 }
 names.forEach((key,i)=>$('part-'+i).onclick=()=>runExport(key,solids));
 $('toFactory').onclick=factoryDialog;
 }catch(e){problem('Check design',e.message)}
}
