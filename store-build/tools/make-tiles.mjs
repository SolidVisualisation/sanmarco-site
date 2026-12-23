// Draws the Store tiles and listing icons from one vector version of the game's icon. Run from anywhere: node make-tiles.mjs <store folder>
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = process.argv[2], tiles = path.join(root, 'tiles'), art = path.join(root, 'listing/images'); fs.mkdirSync(tiles, { recursive: true }); fs.mkdirSync(art, { recursive: true });
const mark = `<svg viewBox="0 0 256 256" style="height:100%;display:block"><defs><radialGradient id="g" cx="128" cy="115" r="78" gradientUnits="userSpaceOnUse"><stop offset=".4" stop-color="#f06a20" stop-opacity=".75"/><stop offset="1" stop-color="#f06a20" stop-opacity="0"/></radialGradient></defs>
<circle cx="128" cy="115" r="78" fill="url(#g)"/><circle cx="128" cy="115" r="35.500" fill="#ea5420"/><path d="M20 125h217v111H20z" fill="#38271b"/><path d="M121 125h14l64 111H57z" fill="#212126"/><path d="M125.500 135h5v10h-5zM124 157h8.500v16H124zM122 193h12.500v22H122z" fill="#e8b84a"/></svg>`;
const icon = (px) => `<div style="width:${px}px;height:${px}px;background:#0e0c0d;display:flex;justify-content:center">${mark}</div>`;
const wide = (w, h) => `<div style="width:${w}px;height:${h}px;background:#0e0c0d;display:flex;align-items:center;justify-content:center;gap:${h * .02}px"><div style="height:${h * .92}px">${mark}</div><div style="font:700 ${h * .2}px 'DejaVu Sans Mono',monospace;letter-spacing:.08em;color:#ecdfc4;line-height:1.15;padding-right:${h * .1}px">DUST<br>ROAD</div></div>`;
const box = (w, h) => `<div style="width:${w}px;height:${h}px;background:linear-gradient(#0e0c0d,#1a0f0a);position:relative"><div style="position:absolute;left:0;right:0;top:${h * .1}px;text-align:center;font:700 ${w * .135}px 'DejaVu Sans Mono',monospace;letter-spacing:.1em;color:#ecdfc4">DUST ROAD<div style="font-size:${w * .052}px;font-weight:400;letter-spacing:.3em;margin-top:${w * .02}px;color:#e8b84a">ZOMBIE ESCAPE</div></div><div style="position:absolute;left:0;right:0;bottom:0;height:${w}px;display:flex;justify-content:center">${mark}</div></div>`;
const jobs = [];
for (const [n, s] of [['StoreLogo', 50], ['Square44x44Logo', 44], ['SmallTile', 71], ['Square150x150Logo', 150], ['LargeTile', 310]]) {
  jobs.push([`${tiles}/${n}.png`, s, s, icon(s)]);
  for (const k of [200, 400]) jobs.push([`${tiles}/${n}.scale-${k}.png`, s * k / 100, s * k / 100, icon(s * k / 100)]);
}
for (const k of [100, 200, 400]) jobs.push([`${tiles}/Wide310x150Logo${k === 100 ? '' : `.scale-${k}`}.png`, 310 * k / 100, 150 * k / 100, wide(310 * k / 100, 150 * k / 100)]);
for (const s of [16, 24, 32, 48, 256]) for (const v of ['', '_altform-unplated']) jobs.push([`${tiles}/Square44x44Logo.targetsize-${s}${v}.png`, s, s, icon(s)]);
jobs.push([`${art}/app-tile-300x300.png`, 300, 300, icon(300)]);
const b = await chromium.launch(), p = await b.newPage();
for (const [f, w, h, html] of jobs) { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<body style="margin:0">${html}`); await p.screenshot({ path: f }); }
await b.close(); console.log(jobs.length, 'images');
