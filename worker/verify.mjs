import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const base = process.argv[2] || 'http://127.0.0.1:8796';
const list = process.argv[3] ? JSON.parse(await readFile(process.argv[3],'utf8')) : null;
const hd = process.argv[4] ? JSON.parse(await readFile(process.argv[4],'utf8')) : null;
async function check(path, status=200, method='GET') {
  const r = await fetch(base+path,{method,redirect:'manual'});
  assert.equal(r.status,status,path+' '+r.status);
  assert.equal(r.headers.get('access-control-allow-origin'),'*');
  assert.doesNotMatch(r.headers.get('content-type')||'',/json/);
  return r;
}
async function image(path) {
  let target=path;
  if (!path.startsWith('/i/')) {
    const redirect=await check(path,302);
    assert.match(redirect.headers.get('cache-control'),/no-store/);
    const url=new URL(redirect.headers.get('location'),base);
    assert.equal(url.origin,base);
    assert.match(url.pathname,/^\/i\//);
    assert(!url.search);
    target=url.pathname;
  }
  const r = await check(target);
  const data = Buffer.from(await r.arrayBuffer());
  const type = r.headers.get('content-type');
  assert.match(type,/^image\//);
  if(type==='image/jpeg') assert.equal(data.readUInt16BE(),0xffd8);
  if(type==='image/png') assert.equal(data.readUInt16BE(),0x8950);
  const name = decodeURIComponent(r.headers.get('content-disposition').split('"')[1]);
  const fixed=r.headers.get('content-location');
  assert.equal(target,fixed);
  assert.match(r.headers.get('cache-control'),/public/);
  const isHD=path.includes('source=hd')||path.startsWith('/i/hd/');
  assert.equal(fixed,(isHD?'/i/hd/':'/i/')+encodeURIComponent(name));
  if (hd && isHD) {
    const digest=createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
    assert.equal(digest,hd.find(i=>i.name===name)?.sha);
  }
  console.log(path,name,type,data.length);
  return name;
}
const page = await check('/');
assert.match(page.headers.get('content-type'),/^text\/html/);
const html = await page.text();
for (const label of ['高清收藏','参数说明','调用示例','复制随机链接','复制原图链接','/random','source=hd']) assert(html.includes(label));
assert.doesNotMatch(html,/json|__COVER__|__TOTAL__/i);
await image(html.match(/id="photo" src="([^"]+)"/)[1]);
for (const device of ['pc','mobile']) for (const category of ['fengjing','meizi','dongman']) {
  const name = await image('/random?device='+device+'&category='+category);
  if (list) assert(list.some(i=>i.name===name && i.method===device && i.lx===category));
}
const names = new Set();
for (let i=0;i<3;i++) names.add(await image('/random'));
assert(names.size>1);
await image('/random?source=hd');
await image('/?source=hd');
await image('/?device=pc&category=fengjing');
if (hd) for(const item of hd) await image('/i/hd/'+encodeURIComponent(item.name));
await check('/random.json',404);
await check('/random?device=wrong',400);
await check('/random?source=other',400);
await check('/i/other.jpg',404);
await check('/i/hd/other.jpg',404);
await check('/',405,'POST');
await check('/random',204,'OPTIONS');
await check('/',200,'HEAD');
await check('/random?source=hd',302,'HEAD');
const original = await check('/i/5c8f6780936c7.jpg',200,'HEAD');
assert.equal(original.headers.get('content-type'),'image/jpeg');
console.log('Verified');
