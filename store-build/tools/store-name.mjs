// Puts the store name into a copy of the game source. usage: node store-name.mjs <source folder>
// The logo stays DUST ROAD; the line below it becomes "zombie escape". Safe to run twice.
import fs from 'fs'; import path from 'path';
const root = process.argv[2], src = path.join(root, 'src'), FULL = 'DUST ROAD: Zombie Escape';
const files = [path.join(root, 'template.html'), ...fs.readdirSync(src).filter((f) => f.endsWith('.js')).map((f) => path.join(src, f))];
let left = 0, done = 0;
for (const f of files) {
  const a = fs.readFileSync(f, 'utf8');
  const b = a.replace(/<title>[^<]*<\/title>/, f.endsWith('template.html') ? `<title>${FULL}</title>` : '$&')
    .replaceAll('zombie survival shooter', 'zombie escape').replaceAll("app ? 'DUST ROAD'", `app ? '${FULL}'`)
    .replace("f.title = 'DUST ROAD'", "f.ariaLabel = 'DUST ROAD'"); // a title shows as a tooltip over the game when the mouse rests
  if (a !== b) { fs.writeFileSync(f, b); done++; }
  if (/zombie survival shooter/i.test(b)) left++;
}
console.log(done, 'files changed'); if (left) throw new Error('old line still in ' + left + ' files');
