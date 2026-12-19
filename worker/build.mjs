import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

// Build from this checkout, including in sparse clones. No GitHub API token needed.
const git = (...args) => execFileSync('git', args, {encoding:'utf8',maxBuffer:32 << 20});
const sha = git('rev-parse', 'HEAD').trim();
assert(/^[a-f0-9]{40}$/.test(sha));
const list = JSON.parse(git('show', sha+':img_url.json'));
const files = new Map();
for (const record of git('ls-tree','-rz','--full-tree',sha,'--',':(top)api/images',':(top)images').split('\0')) {
  if (!record) continue;
  const split = record.indexOf('\t');
  const [mode, type, hash] = record.slice(0,split).split(' ');
  if (type==='blob' && mode.startsWith('100')) files.set('/'+record.slice(split+1),hash);
}
const groups = {}, seen = new Set();
// Prefer the unsuffixed filename for identical files.
list.sort((a,b) => a.name.length - b.name.length);
for (const {method, lx, name, imgurl} of list) {
  assert(['pc','mobile'].includes(method) && ['fengjing','dongman','meizi'].includes(lx));
  assert(/^[\w()-]+\.(jpg|png)$/.test(name) && imgurl === '/api/images/'+name && files.has(imgurl));
  if (seen.has(files.get(imgurl))) continue;
  seen.add(files.get(imgurl));
  (groups[method+'-'+lx] ??= []).push(name);
}
assert(Object.keys(groups).length === 6);
const hd = [...files].filter(([path]) => /^\/images\/[^/]+\.(?:jpe?g|png|webp|gif|avif)$/i.test(path))
  .map(([path,hash]) => [path.slice(8),hash]);
const html = (await readFile('index.html', 'utf8'))
  .replaceAll('__TOTAL__', seen.size.toLocaleString('en-US'))
  .replaceAll('__COVER__', list.find(i=>i.name==='5c8f6780936c7.jpg')?.name || groups['pc-fengjing'][0]);
const template = await readFile('worker.template.mjs', 'utf8');
const index = Object.entries(groups).map(([key, values]) => {
  const chunks = [];
  for (let i=0; i<values.length; i+=40) chunks.push(JSON.stringify(values.slice(i,i+40).join(' ')));
  return '  '+JSON.stringify(key)+': [\n    '+chunks.join(',\n    ')+'\n  ].join(" ").split(" ")';
}).join(',\n');
await writeFile('worker.mjs', template.replace('__REVISION__',sha)
  .replace('__HD__',()=>JSON.stringify(hd))
  .replace('__HOME__',()=>html.split('\n').map(line=>JSON.stringify(line)).join(' + "\\n" +\n'))
  .replace('__INDEX__','{\n'+index+'\n}'));
execFileSync(process.execPath, ['--check','worker.mjs'],{stdio:'inherit'});
console.log(sha, seen.size, Object.fromEntries(Object.entries(groups).map(([key, v])=>[key,v.length])));
