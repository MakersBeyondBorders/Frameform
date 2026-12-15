// Assembled coordinates in mm. The rear of the frame is z=0.
// Both sides use the same solid. Its X faces are flat for printing.
function makeTemple(p, side, cx, cy) {
  const v = [], f = [];
  function vertex(x, height, reach) {
    return v.push([side * cx + x, cy + height, -reach]) - 1;
  }
  function quad(a, b, c, d) {
    f.push([a,b,c], [a,c,d]);
  }

  // Sweep a rounded rectangle in the YZ plane. Tip and shaft use the
  // same bevel, so they meet without a seam even on the flat faces.
  const half = 2, bevel = 0.7, steps = 5;
  const profile = [];
  for (let i = 0; i <= steps; i++) {
    const angle = i * Math.PI / (2 * steps);
    profile.push([-half + bevel * (1 - Math.cos(angle)), bevel * (1 - Math.sin(angle))]);
  }
  profile.push(...profile.slice().reverse().map(([x, inset]) => [-x, inset]));
  const end = profile.length - 1;
  function arc(s, y, radius, direction) {
    return profile.map(([x, inset]) => vertex(x,
      y + (radius - inset) * Math.cos(direction),
      s === 0 ? 0 : s + (radius - inset) * Math.sin(direction)));
  }
  function strip(a, b) {
    for (let j = 0; j < end; j++) quad(a[j], a[j+1], b[j+1], b[j]);
  }
  const top = [], bottom = [];
  function station(s, y, radius, angle) {
    top.push(arc(s, y, radius, -angle));
    bottom.push(arc(s, y, radius, Math.PI - angle));
  }

  // C2 blends ease from the shoulder down to a slim shank, then widen
  // into a paddle. Stations stay normal to the centreline around the ear.
  const ease = t => t*t*t * (10 + t * (6*t - 15));
  const bend = p.temple - (p.bend||44), tipRadius = 3.3, length = (p.bend||44) - tipRadius;
  const dip = 1.4, fall = p.drop - dip;
  station(0, 0, 4.5, 0);
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    station(4 + t * 62, -dip * ease(t), 4.5 - 2.25 * ease(t), 0);
  }
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const h = t*t*t * (6 + t * (3*t - 8));
    const slope = -fall * t*t * (18 + t * (15*t - 32)) / length;
    station(bend + t * length, -dip - fall * h, 2.25 + (tipRadius - 2.25) * ease(t),
      Math.atan(slope));
  }
  for (let i = 1; i < top.length; i++) {
    const a = top[i-1], b = top[i], c = bottom[i-1], d = bottom[i];
    strip(a, b);
    strip(d, c);
    quad(a[0], b[0], d[0], c[0]);
    quad(c[end], d[end], b[end], a[end]);
  }

  // The semicircle includes its most rearward point exactly so the
  // actual projected reach agrees with the requested dimension.
  const cap = [top[top.length-1]];
  const startAngle = Math.atan(fall / length);
  function sweep(start, finish, count, omitEnd = false) {
    for (let i = 1; i <= count - Number(omitEnd); i++) {
      const a = start + (finish - start) * i / count;
      cap.push(arc(p.temple - tipRadius, -p.drop, tipRadius, a));
    }
  }
  sweep(startAngle, Math.PI/2, 7);
  sweep(Math.PI/2, Math.PI, 10);
  sweep(Math.PI, Math.PI + startAngle, 3, true);
  cap.push(bottom[bottom.length-1]);
  for (let i = 1; i < cap.length; i++) {
    strip(cap[i-1], cap[i]);
    if (i > 1) {
      f.push([cap[0][0], cap[i-1][0], cap[i][0]],
             [cap[0][end], cap[i][end], cap[i-1][end]]);
    }
  }

  // Stitch the flat shoulder directly to the rectangular tenon. No
  // intersecting shells or internal cap at the base of the tenon.
  function corners(z) {
    return [vertex(-1.6, 2.6, -z), vertex(1.6, 2.6, -z),
            vertex(1.6, -2.6, -z), vertex(-1.6, -2.6, -z)];
  }
  const base = corners(0), tip = corners(p.depth - 0.15);
  const [tl, tr, br, bl] = base;
  const u = top[0], l = bottom[0];
  for (let j = 0; j < end; j++) {
    if (j === steps) {
      quad(u[j+1], u[j], tl, tr);
      quad(l[j], l[j+1], br, bl);
    } else {
      f.push([u[j+1], u[j], j < steps ? tl : tr],
             [l[j], l[j+1], j < steps ? bl : br]);
    }
  }
  quad(u[0], l[0], bl, tl);
  quad(l[end], u[end], tr, br);
  for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4;
    quad(base[j], tip[j], tip[k], base[k]);
  }
  quad(tip[0], tip[3], tip[2], tip[1]);
  return {v, f};
}
