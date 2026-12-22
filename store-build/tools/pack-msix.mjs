// Packs a folder that already holds AppxManifest.xml into an unsigned .msix (the Store signs it).
// usage: node pack-msix.mjs <folder> <out.msix>
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import crypto from 'crypto';
const [,, dir, out] = process.argv;
const BLOCK = 65536;
const TYPES = { xml: 'application/vnd.ms-appx.manifest+xml', png: 'image/png', dll: 'application/x-msdownload', exe: 'application/x-msdownload', txt: 'text/plain', html: 'text/html', json: 'application/json' };
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files.push(p); } })(dir);
const rel = (p) => path.relative(dir, p).split(path.sep).join('/');
files.sort((a, b) => (rel(a) === 'AppxManifest.xml') - (rel(b) === 'AppxManifest.xml') || (rel(a) < rel(b) ? -1 : 1));
const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = zlib.crc32 || ((b) => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; });
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const encName = (r) => r.split('/').map((s) => encodeURIComponent(s)).join('/');
const fd = fs.openSync(out, 'w'); let off = 0; const cd = [];
const write = (b) => { fs.writeSync(fd, b); off += b.length; };
function deflateBlocks(data) { // every 64 KB block ends on a flush, so the Store can check and patch block by block
  return new Promise((res, rej) => {
    const z = zlib.createDeflateRaw({ level: 9 }); const sizes = []; let cur = [], all = [];
    z.on('data', (c) => { cur.push(c); all.push(c); }); z.on('error', rej);
    let i = 0;
    const next = () => {
      if (i >= data.length) { z.end(); return; }
      z.write(data.subarray(i, i += BLOCK)); z.flush(zlib.constants.Z_FULL_FLUSH, () => { sizes.push(cur.reduce((n, c) => n + c.length, 0)); cur = []; next(); });
    };
    z.on('end', () => res({ body: Buffer.concat(all), sizes })); next();
  });
}
async function add(name, data, zip) {
  let body = data, sizes = null, method = 0;
  if (zip && data.length) { const r = await deflateBlocks(data); if (r.body.length < data.length * 0.97) { body = r.body; sizes = r.sizes; method = 8; } }
  const n = Buffer.from(name), crc = crc32(data) >>> 0, at = off, h = Buffer.alloc(30);
  h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0, 6); h.writeUInt16LE(method, 8); h.writeUInt16LE(0, 10); h.writeUInt16LE(0x5c21, 12);
  h.writeUInt32LE(crc, 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
  write(h); write(n); write(body); cd.push({ n, crc, c: body.length, u: data.length, at, method });
  return { lfh: 30 + n.length, sizes };
}
let map = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<BlockMap xmlns="http://schemas.microsoft.com/appx/2010/blockmap" HashMethod="http://www.w3.org/2001/04/xmlenc#sha256">';
const exts = new Set(['xml']);
for (const p of files) {
  const r = rel(p), data = fs.readFileSync(p); exts.add((path.extname(r).slice(1) || 'bin').toLowerCase());
  const { lfh, sizes } = await add(encName(r), data, !/\.(png|asar)$/.test(r) || /asar$/.test(r));
  map += `<File Name="${esc(r.replace(/\//g, '\\'))}" Size="${data.length}" LfhSize="${lfh}">`;
  for (let i = 0, k = 0; i < data.length; i += BLOCK, k++) map += `<Block Hash="${crypto.createHash('sha256').update(data.subarray(i, i + BLOCK)).digest('base64')}"${sizes ? ` Size="${sizes[k]}"` : ''}/>`;
  map += '</File>';
}
await add('AppxBlockMap.xml', Buffer.from(map + '</BlockMap>'), true);
const ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  [...exts].filter((e) => e !== 'xml').map((e) => `<Default Extension="${e}" ContentType="${TYPES[e] || 'application/octet-stream'}"/>`).join('') +
  '<Default Extension="xml" ContentType="application/vnd.ms-appx.manifest+xml"/><Override PartName="/AppxBlockMap.xml" ContentType="application/vnd.ms-appx.blockmap+xml"/></Types>';
await add('[Content_Types].xml', Buffer.from(ct), true);
const start = off;
for (const e of cd) {
  const h = Buffer.alloc(46); h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(20, 6); h.writeUInt16LE(e.method, 10); h.writeUInt16LE(0x5c21, 14);
  h.writeUInt32LE(e.crc, 16); h.writeUInt32LE(e.c, 20); h.writeUInt32LE(e.u, 24); h.writeUInt16LE(e.n.length, 28); h.writeUInt32LE(e.at, 42); write(h); write(e.n);
}
const size = off - start, e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(cd.length, 8); e.writeUInt16LE(cd.length, 10); e.writeUInt32LE(size, 12); e.writeUInt32LE(start, 16); write(e);
fs.closeSync(fd); console.log('packed', cd.length, 'files', (off / 1e6).toFixed(1), 'MB', out);
