/* Frameform · browser-independent geometry checks and binary writers.
   Mesh vertices are millimeters. All face triples are counterclockwise
   when viewed from outside the solid. */

function ffAreaVector(a, b, c) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
  const u = c[0] - a[0], v = c[1] - a[1], w = c[2] - a[2];
  return [y * w - z * v, z * u - x * w, x * v - y * u];
}

function meshInfo(mesh) {
  const size = [0, 0, 0];
  const fail = error => ({volume: 0, size, valid: false, error});
  if (!mesh || !Array.isArray(mesh.v) || !Array.isArray(mesh.f) ||
      mesh.v.length < 4 || mesh.f.length < 4) return fail('Too few points or faces to enclose a solid.');

  // A slicer sees float32 coordinates, not the original indices. Match
  // coincident vertices at that precision before testing the edge graph.
  const {v, f} = mesh, n = v.length;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  const points = new Array(n), weld = new Uint32Array(n), ids = new Map();
  for (let i = 0; i < n; i++) {
    if (!v[i] || v[i].length !== 3) return fail('A vertex has missing coordinates.');
    const p = [];
    for (let j = 0; j < 3; j++) {
      const value = v[i][j];
      if (!Number.isFinite(value) || !Number.isFinite(Math.fround(value))) {
        return fail('A vertex has an invalid coordinate.');
      }
      p[j] = Math.fround(value);
      lo[j] = Math.min(lo[j], p[j]);
      hi[j] = Math.max(hi[j], p[j]);
    }
    points[i] = p;
    const key = p.join(',');
    if (!ids.has(key)) ids.set(key, i);
    weld[i] = ids.get(key);
  }
  for (let j = 0; j < 3; j++) size[j] = hi[j] - lo[j];

  // A corner identifies the directed edge that leaves it. A closed,
  // oriented surface has exactly one reverse edge for every such edge.
  const edges = new Map(), starts = new Uint32Array(3 * f.length);
  const opposite = new Int32Array(3 * f.length).fill(-1);
  let sixVolume = 0;
  const origin = points[0];
  for (let i = 0; i < f.length; i++) {
    const t = f[i];
    if (!t || t.length !== 3) return fail('A face is missing a vertex.');
    for (let j = 0; j < 3; j++) {
      if (!Number.isInteger(t[j]) || t[j] < 0 || t[j] >= n) return fail('A face references a missing vertex.');
    }
    const a = points[t[0]], b = points[t[1]], c = points[t[2]];
    const [nx, ny, nz] = ffAreaVector(a, b, c);
    if (!(nx || ny || nz)) return fail('A triangle collapses at STL precision.');
    sixVolume += (a[0] - origin[0]) * nx + (a[1] - origin[1]) * ny + (a[2] - origin[2]) * nz;
    for (let j = 0; j < 3; j++) {
      const k = 3 * i + j, u = weld[t[j]], w = weld[t[(j + 1) % 3]];
      const key = u * n + w;
      if (edges.has(key)) return fail('An edge has inconsistent winding or more than two faces.');
      edges.set(key, k);
      starts[k] = u;
      const mate = edges.get(w * n + u);
      if (mate !== undefined) {
        opposite[k] = mate;
        opposite[mate] = k;
      }
    }
  }
  if (opposite.includes(-1)) return fail('The part has an open edge.');

  // Walk every vertex fan to catch two surfaces pinched at a single point.
  const used = new Uint8Array(n), visited = new Uint8Array(opposite.length);
  for (let k = 0; k < opposite.length; k++) {
    if (visited[k]) continue;
    if (used[starts[k]]) return fail('Separate surfaces touch at a single vertex.');
    used[starts[k]] = 1;
    let q = k;
    do {
      visited[q] = 1;
      const mate = opposite[q];
      q = mate % 3 === 2 ? mate - 2 : mate + 1;
    } while (q !== k);
  }
  const reached = new Uint8Array(f.length), todo = [0];
  reached[0] = 1;
  while (todo.length) {
    const k = 3 * todo.pop();
    for (let j = 0; j < 3; j++) {
      const neighbor = Math.floor(opposite[k + j] / 3);
      if (!reached[neighbor]) {
        reached[neighbor] = 1;
        todo.push(neighbor);
      }
    }
  }
  if (reached.includes(0)) return fail('The part contains disconnected shells.');
  if (!(sixVolume > 0)) return fail('The solid has zero volume or inward-facing surfaces.');
  return {volume: sixVolume / 6, size, valid: true, error: ''};
}

function printMesh(mesh, kind) {
  if (!['front', 'left', 'right'].includes(kind)) throw new Error('Unknown frame part.');
  const side = kind === 'left' ? 1 : -1; // wearer's left is +X
  const min = [Infinity, Infinity, Infinity];
  const v = mesh.v.map(([x, y, z]) => {
    // Both are proper rotations, so triangle winding stays intact.
    const p = kind === 'front' ? [x, -y, -z] : [-z, -side * y, -side * x];
    for (let j = 0; j < 3; j++) min[j] = Math.min(min[j], p[j]);
    return p;
  });
  for (const p of v) for (let j = 0; j < 3; j++) p[j] -= min[j];
  return {v, f: mesh.f.map(t => t.slice())};
}

function binarySTL(mesh) {
  const check = meshInfo(mesh);
  if (!check.valid) throw new Error(check.error);
  const bytes = new Uint8Array(84 + 50 * mesh.f.length);
  const data = new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode('Frameform v2.3.0 | Green Shoe Garage | millimeters'));
  data.setUint32(80, mesh.f.length, true);
  const p = mesh.v.map(v => v.map(Math.fround));
  let offset = 84;
  function write(value) {
    data.setFloat32(offset, value, true);
    offset += 4;
  }
  for (const [a, b, c] of mesh.f) {
    const normal = ffAreaVector(p[a], p[b], p[c]);
    const length = Math.hypot(...normal);
    for (const value of normal) write(value / length);
    for (const vertex of [p[a], p[b], p[c]]) for (const value of vertex) write(value);
    offset += 2; // zero attribute byte count
  }
  return bytes;
}

function storeZip(files) {
  // Classic ZIP with stored (uncompressed) members and UTF-8 names.
  const utf8 = new TextEncoder(), table = new Uint32Array(256);
  for (let i = 0; i < table.length; i++) {
    let r = i;
    for (let j = 0; j < 8; j++) r = (r >>> 1) ^ ((r & 1) ? 0xedb88320 : 0);
    table[i] = r;
  }
  let local = 0, directory = 0;
  const entries = Object.entries(files).map(([path, content]) => {
    const name = utf8.encode(path);
    if (!name.length || name.length > 65535 || /[\x00-\x1f\\:]/.test(path) ||
        path.split('/').some(p => !p || p === '.' || p === '..')) throw new Error('Invalid ZIP filename.');
    const payload = typeof content === 'string' ? utf8.encode(content) : content;
    if (!ArrayBuffer.isView(payload) || payload.BYTES_PER_ELEMENT !== 1) {
      throw new Error('A ZIP member is missing its data.');
    }
    let crc = 0xffffffff;
    for (const byte of payload) crc = (crc >>> 8) ^ table[(crc ^ byte) & 255];
    const position = local;
    local += 30 + name.length + payload.length;
    directory += 46 + name.length;
    return {name, payload, crc: ~crc >>> 0, position};
  });
  if (entries.length >= 65535 || local + directory + 22 >= 0xffffffff) {
    throw new Error('The design exceeds classic ZIP limits.');
  }
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = (Math.min(127, Math.max(0, now.getFullYear() - 1980)) << 9) |
               ((now.getMonth() + 1) << 5) | now.getDate();
  const bytes = new Uint8Array(local + directory + 22), view = new DataView(bytes.buffer);
  let cursor = 0;
  function u16(n) { view.setUint16(cursor, n, true); cursor += 2; }
  function u32(n) { view.setUint32(cursor, n, true); cursor += 4; }
  function append(b) { bytes.set(b, cursor); cursor += b.length; }
  for (const central of [false, true]) {
    for (const {name, payload, crc, position} of entries) {
      u32(central ? 0x02014b50 : 0x04034b50);
      if (central) u16(20);
      u16(20); u16(0x800); u16(0); u16(time); u16(date);
      u32(crc); u32(payload.length); u32(payload.length);
      u16(name.length); u16(0);
      if (central) {
        u16(0); u16(0); u16(0); u32(0); u32(position);
      }
      append(name);
      if (!central) append(payload);
    }
  }
  u32(0x06054b50); u16(0); u16(0);
  u16(entries.length); u16(entries.length); u32(directory); u32(local); u16(0);
  return bytes;
}
