// One SVG user unit equals one printed millimeter. Center the entire front,
// not the bridge, so even unequal lenses fit portrait A4 or Letter paper.
function easyFitSheet(info,presetLabel){
 const mm=value=>Number(value.toFixed(2));
 const b=frameBounds(m.outer),x=91-(b.x0+b.x1)/2,y=45+(b.y0+b.y1)/2;
 const lensLabel=(side,loop)=>{
   const label=presetLabel(side);
   const a=frameBounds(loop),cx=x+(a.x0+a.x1)/2;
   return '<g transform="translate('+cx+' 0)">'+
     '<text y="5" font-weight="700" font-size="4.1">Wearer’s '+side+'</text>'+
     '<text y="84" font-weight="700">'+(label?label+' · ':'')+mm(a.w)+' × '+mm(a.h)+' mm</text>'+
     '<text y="89">Max edge '+SnapRim.thick(p.field[side])+' mm</text></g>';
 };
 const reach=p.asym?'Left '+p.temple+' / Right '+p.templeR:p.temple;
 const ticks=Array.from({length:51},(_,i)=>'M'+(i+4)+' 1v'+(i%10===0?5:i%5===0?3.5:2)).join('');
 info.innerHTML=`
  <div style="width:182mm;margin:auto;color:#151515;line-height:1.3;font-size:10pt">
   <div style="display:flex;justify-content:space-between;border-bottom:.5mm solid;padding-bottom:2mm;font-weight:700">
    <span>Frameform v2.4.0 · Green Shoe Garage</span><span>Easy Mode · Bench prototype</span>
   </div>
   <h1 style="font-size:18pt;line-height:1.1;margin:4mm 0 2mm"></h1>
   <div style="display:flex;align-items:center;gap:6mm;border-bottom:.25mm solid;padding:2mm 0 4mm">
    <div style="flex:1"><b>Check the print scale first</b><br>Print at 100% on portrait A4 or Letter with scaling off. The distance between end ticks must be 50 mm.</div>
    <svg xmlns="http://www.w3.org/2000/svg" width="58mm" height="13mm" viewBox="0 0 58 13" style="margin:0" role="img" aria-label="50 millimeter check ruler">
     <path d="M4 1H54${ticks}" fill="none" stroke="black" stroke-width=".25"/>
     <g text-anchor="middle" font-size="3.6"><text x="4" y="11">0</text><text x="29" y="11">25</text><text x="54" y="11">50</text></g>
    </svg>
   </div>
   <p style="margin:4mm 0 0"><b>Front view · Actual size</b><br>Face the front of the glasses. Compare each lens to the solid line, with the top up and the nose edge toward the middle. The dashed line shows the frame perimeter.</p>
   <svg xmlns="http://www.w3.org/2000/svg" width="182mm" height="92mm" viewBox="0 0 182 92" style="margin:3mm 0" font-size="3.6" text-anchor="middle" role="img" aria-label="Full size lens templates as seen from the front, wearer’s right at left">
    <g transform="translate(${x} ${y}) scale(1 -1)" stroke-linejoin="round" fill="none">
     <path d="${pathSVG(m.outer)}" stroke="#444" stroke-width=".25" stroke-dasharray="1.4 1"/>
     <path d="${pathSVG(m.lensR)}${pathSVG(m.lens)}" stroke="black" stroke-width=".32"/>
    </g>
    <text x="${x}" y="5">Top</text><text x="${x}" y="${y+19}">Nose</text>
    ${lensLabel('right',m.lensR)}${lensLabel('left',m.lens)}
   </svg>
   <div style="display:flex;justify-content:space-between;border-block:.25mm solid;padding:3mm 0">
    <span>Front width <b>${mm(b.w)} mm</b></span><span>Lens gap <b>${p.bridge} mm</b></span><span>Straight arm reach <b>${reach} mm</b></span>
   </div>
   <h2 style="margin:4mm 0 1mm;padding:0;border:0;font-size:12pt">Before assembly</h2>
   <p style="margin:0">Test a pocket and ring with a non-optical blank. Stop if the blank binds, moves or rotates, or if a catch cracks or fails to engage. Keep adhesive off lenses and rings.</p>
   <p style="margin:2mm 0">${p.hinge==='fixed'?'Test the fixed arm tabs from the rear with tips down. Secure the tabs with a compatible bond only after checking fit.':'Follow the joint instructions in the print kit.'}</p>
   <p style="margin:3mm 0 0;border-left:1mm solid;padding-left:3mm"><b>2D outline check only.</b> This sheet cannot verify lens curvature or bevels. ${warning}</p>
  </div>`;
 info.querySelector('h1').textContent=p.name;
}
