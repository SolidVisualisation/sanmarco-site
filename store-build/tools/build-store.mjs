// Builds the Microsoft Store package of DUST ROAD.
// usage: node build-store.mjs <game index.html> <unpacked win64 folder> <identity.json> <version a.b.c> <out.msix>
// identity.json holds the three values from Partner Center > Product management > Product identity.
import fs from 'fs'; import path from 'path'; import os from 'os'; import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const here = path.dirname(fileURLToPath(import.meta.url)), asar = createRequire(import.meta.url)('@electron/asar');
const [,, game, win, idFile, version, out] = process.argv;
const id = JSON.parse(fs.readFileSync(idFile, 'utf8'));
for (const k of ['identityName', 'publisher', 'publisherDisplayName', 'displayName']) if (!id[k]) throw new Error('identity.json misses ' + k);
if (!/^[1-9]\d*\.\d+\.\d+$/.test(version)) throw new Error('version must be a.b.c and start at 1');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'drstore-')), app = path.join(tmp, 'app'), pkg = path.join(tmp, 'pkg');
fs.cpSync(win, path.join(pkg, 'app'), { recursive: true });
fs.renameSync(path.join(pkg, 'app', 'DUST ROAD.exe'), path.join(pkg, 'app', 'DustRoad.exe'));
fs.mkdirSync(path.join(app, 'game'), { recursive: true });
fs.copyFileSync(path.join(here, '../electron/main.js'), path.join(app, 'main.js'));
fs.copyFileSync(path.join(here, '../electron/preload.js'), path.join(app, 'preload.js'));
fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: 'dust-road', productName: 'DUST ROAD', version, author: 'SanMarcoGames', main: 'main.js' }, null, 2));
fs.copyFileSync(game, path.join(app, 'game/index.html'));
// songs are separate files in music/ next to the page: take exactly the ones the page names, and stop if one is missing
const songs = [...new Set(fs.readFileSync(game, 'utf8').match(/[\w-]+\.mp3/g) || [])];
if (songs.length) fs.mkdirSync(path.join(app, 'game/music'));
for (const f of songs) fs.copyFileSync(path.join(path.dirname(game), 'music', f), path.join(app, 'game/music', f));
console.log('songs:', songs.join(', ') || 'none');
 fs.copyFileSync(path.join(here, '../electron/icon.png'), path.join(app, 'game/icon.png'));
await asar.createPackage(app, path.join(pkg, 'app/resources/app.asar'));
fs.cpSync(path.join(here, '../tiles'), path.join(pkg, 'Assets'), { recursive: true });
const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
fs.writeFileSync(path.join(pkg, 'AppxManifest.xml'), `<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10" xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10" xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities" IgnorableNamespaces="uap rescap">
  <Identity Name="${x(id.identityName)}" Publisher="${x(id.publisher)}" Version="${version}.0" ProcessorArchitecture="x64"/>
  <Properties>
    <DisplayName>${x(id.displayName)}</DisplayName>
    <PublisherDisplayName>${x(id.publisherDisplayName)}</PublisherDisplayName>
    <Logo>Assets\\StoreLogo.png</Logo>
  </Properties>
  <Dependencies><TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.17763.0" MaxVersionTested="10.0.26100.0"/></Dependencies>
  <Resources><Resource Language="en-us"/></Resources>
  <Applications>
    <Application Id="DustRoad" Executable="app\\DustRoad.exe" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements DisplayName="${x(id.displayName)}" Description="Top-down zombie survival shooter" BackgroundColor="#0b0705" Square150x150Logo="Assets\\Square150x150Logo.png" Square44x44Logo="Assets\\Square44x44Logo.png">
        <uap:DefaultTile Wide310x150Logo="Assets\\Wide310x150Logo.png" Square310x310Logo="Assets\\LargeTile.png" Square71x71Logo="Assets\\SmallTile.png"/>
      </uap:VisualElements>
    </Application>
  </Applications>
  <Capabilities><Capability Name="internetClient"/><rescap:Capability Name="runFullTrust"/></Capabilities>
</Package>
`);
execFileSync('node', [path.join(here, 'pack-msix.mjs'), pkg, out], { stdio: 'inherit' });
fs.rmSync(tmp, { recursive: true });
