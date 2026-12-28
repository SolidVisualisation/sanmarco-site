// PLAY OFFLINE (JM, 28 Dec 2026): the service worker of the public web page. build.mjs fills in the songs and writes it to dist/sw.js: ship it next to index.html.
// The page: always the newest one from the network. The saved copy only answers when there is no connection, or no reply within PATIENCE.
// The songs: saved one by one when src/offline.js asks for them, then always played from here. They are known by their content (hash), so a changed song is fetched again.
const SONGS = [["banjo-menu.mp3","bdf9dfe04d85",4441293],["hesitant-banjo-2.mp3","2ee61a9994d9",5133645],["hesitant-banjo.mp3","64d0ca2266fe",5020893],["notes-in-the-dark.mp3","1b9247121164",4782477],["the-haunted-merry-go-round.mp3","5b8de38a77be",4948221],["the-long-run-2.mp3","7d6b06b543eb",5454717],["the-long-run.mp3","95d7b7f2de02",5454381],["the-violins-last-note.mp3","3ad02911ef9a",4688973],["uneven-lope.mp3","fcbca77aed69",4274901]]; // [[file name, hash, bytes], ...]
const PAGE = new URL('./', self.location).href, PAGES = 'dustroad-page-v1', MUSIC = 'dustroad-music-v1', PATIENCE = 5000;
const keyOf = ([name, hash]) => `${PAGE}music/${name}?v=${hash}`;

// saved: settled once the newest page is safely stored. fresh: the network's answer
function getPage(mode) {
  let stored, bad; const saved = new Promise((ok, no) => { stored = ok; bad = no; });
  const fresh = (async () => {
    const r = await fetch(PAGE, { cache: mode }); if (!r.ok) { bad(new Error(r.status)); return r; }
    const box = await caches.open(PAGES), old = await box.match(PAGE), tag = r.headers.get('etag');
    if (old && tag && old.headers.get('etag') === tag) { stored(); return r; }
    box.put(PAGE, r.clone()).then(stored, bad); // a download that breaks off leaves the old copy as it was
    return r;
  })();
  fresh.catch(bad); saved.catch(() => {});
  return { fresh, saved };
}
async function openPage(fresh) {
  const old = await (await caches.open(PAGES)).match(PAGE);
  if (!old) return fresh;
  const r = await Promise.race([fresh.catch(() => null), new Promise((go) => { setTimeout(go, PATIENCE); })]);
  return r && r.status < 500 ? r : old;
}

async function playSong(song, req) {
  const hit = await (await caches.open(MUSIC)).match(keyOf(song));
  if (!hit) return fetch(req); // not saved yet: streamed as before
  const all = await hit.blob(), size = all.size, m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || ''), head = { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes' };
  if (!m || (!m[1] && !m[2])) return new Response(all, { headers: { ...head, 'Content-Length': size } });
  const from = m[1] ? +m[1] : Math.max(0, size - m[2]), to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1; // players ask for a song in pieces, and Safari plays nothing without them
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(all.slice(from, to + 1), { status: 206, headers: { ...head, 'Content-Length': to - from + 1, 'Content-Range': `bytes ${from}-${to}/${size}` } });
}
const busy = new Map(); // two pages may ask for the same song
function saveSong(song) {
  if (!busy.has(song[0])) busy.set(song[0], (async () => {
    const box = await caches.open(MUSIC); if (await box.match(keyOf(song))) return;
    const r = await fetch(`${PAGE}music/${song[0]}`, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status);
    const b = await r.blob(); if (b.size !== song[2]) throw new Error('another version of the song');
    await box.put(keyOf(song), new Response(b, { headers: { 'Content-Type': 'audio/mpeg' } }));
  })().finally(() => busy.delete(song[0])));
  return busy.get(song[0]);
}

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(getPage('no-cache').saved); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const box = await caches.open(MUSIC), keep = SONGS.map(keyOf);
  for (const r of await box.keys()) if (!keep.includes(r.url)) await box.delete(r);
  await self.clients.claim(); // the page that is open now can go offline too
})()));
self.addEventListener('fetch', (e) => {
  const { request } = e, u = new URL(request.url), at = u.origin + u.pathname; if (request.method !== 'GET') return;
  if (at === PAGE || at === PAGE + 'index.html') {
    const nav = request.mode === 'navigate', { fresh, saved } = getPage(nav ? 'no-cache' : request.cache); // not nav: co-op looks at which version is online (lobby.js), a saved copy would be a wrong answer
    e.respondWith(nav ? openPage(fresh) : fresh); e.waitUntil(saved.catch(() => {}));
  } else if (at.startsWith(PAGE + 'music/')) { const song = SONGS.find((s) => at === `${PAGE}music/${s[0]}`); if (song) e.respondWith(playSong(song, request)); }
});
// from src/offline.js: { song: n } saves song n. The answer: { ok, n, of }
self.addEventListener('message', (e) => {
  const port = e.ports[0], n = e.data && e.data.song; if (!port || !(n >= 0)) return;
  e.waitUntil((async () => {
    try { if (n === 0 && !await (await caches.open(PAGES)).match(PAGE)) await getPage('no-cache').saved; if (SONGS[n]) await saveSong(SONGS[n]); port.postMessage({ ok: true, of: SONGS.length }); } catch (err) { port.postMessage({ ok: false, of: SONGS.length }); }
  })());
});
