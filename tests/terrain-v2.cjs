// node tests/terrain-v2.cjs (no external dependencies)
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
require('../worldmap-gen.js');
require('../js/wm/wm-core.js');
require('../js/wm/wm-tools.js');
const V=require('../js/wm/wm-terrain-v2.js');
const meta=require('../assets/worldmap/terrain-v2/tiles.json');
const w=global.WMC.World.fromJSON(require('../database/worldmap.json'));
const before=JSON.stringify(w.toJSON()), rev=w.rev;
assert.equal(V.tiles.length,20);
assert.equal(meta.tiles.length,20);
assert.deepEqual(V.tiles.slice(10).map(t=>t.id),Array.from({length:10},(_,i)=>String(i+11)));
assert.equal(V.SIZE,4);
for (const t of V.tiles) {
  const b=fs.readFileSync(path.join(__dirname,'..',t.path));
  assert.equal(b.readUInt32BE(16),256);assert.equal(b.readUInt32BE(20),384);
  assert.equal(b[24],8);assert.equal(b[25],6);
  const a=meta.tiles.find(x=>x.id===t.id);
  assert.equal(a.name,t.name);assert.equal(a.file,path.basename(t.path));
  assert.equal(a.hdFile,'hd/'+t.id+'.webp');
  const hd=fs.readFileSync(path.join(__dirname,'..',t.hdPath));
  assert.equal(hd.toString('ascii',0,4),'RIFF');assert.equal(hd.toString('ascii',8,12),'WEBP');
  // Lossless WebP VP8L dimensions (alpha may also be wrapped by VP8X).
  const tag=hd.toString('ascii',12,16);
  if(tag==='VP8L'){assert.equal(hd[20],0x2f); const n=hd.readUInt32LE(21); assert.equal((n&0x3fff)+1,1024);assert.equal(((n>>>14)&0x3fff)+1,1536);}
  else {assert.equal(tag,'VP8X');assert.equal(hd.readUIntLE(24,3)+1,1024);assert.equal(hd.readUIntLE(27,3)+1,1536);}
  let calls=[];const load=p=>{calls.push(p);return p;};
  assert.equal(V.imageFor(t,.6,1,load),t.path);assert.deepEqual(calls,[t.path]);
  calls=[];assert.equal(V.imageFor(t,1,2,load),t.hdPath);assert.deepEqual(calls,[t.hdPath]);
  calls=[];assert.equal(V.imageFor(t,2,1,p=>{calls.push(p);return p===t.path?p:null;}),t.path);assert.deepEqual(calls,[t.hdPath,t.path]);
  assert.equal(V.imageFor(t,4,2,load),t.hdPath);

}
assert.deepEqual(meta.footprint,[256,128]);
assert.deepEqual(V.snap({w:20,h:20},{x:7,y:11}),{x:4,y:8});
assert.equal(V.snap({w:19,h:19},{x:18,y:10}),null);
assert.equal(V.snap(w,{x:-1,y:0}),null);
assert.equal(V.set(w,w.spawn,'01'),false);
assert.ok(V.sample(w,w.spawn));const tiles=V.entries(w);assert.equal(tiles.length,4);
assert.equal(new Set(tiles.map(t=>V.key(t.x,t.y))).size,4);
assert.deepEqual(tiles.map(t=>t.id),['01','02','03','08']);
assert.deepEqual(tiles.slice(1).map(t=>[t.x-tiles[0].x,t.y-tiles[0].y]),[[0,4],[4,0],[4,4]]);
const tool=global.WMT.TOOLS.terrainv2;
const c={world:w,opt:{v2Id:'10'},layers:{terrainv2:{visible:true,locked:false}},toast(){},paletteChanged(){}};
let a=tiles[0];tool.down(c,{x:a.x+2,y:a.y+2},{});tool.up(c);
assert.equal(V.entries(w)[0].id,'10');
c.opt.v2Id='20';tool.down(c,{x:a.x+2,y:a.y+2},{});tool.up(c);
assert.equal(V.entries(w)[0].id,'20');
for(const t of V.tiles) assert.equal(V.set(w,a,t.id),true);
assert.deepEqual(tool.preview(c,a).rect,{x0:a.x,y0:a.y,x1:a.x+3,y1:a.y+3});
tool.down(c,a,{shift:true});tool.up(c);assert.equal(V.entries(w).length,3);
c.layers.terrainv2.locked=true;tool.down(c,a,{});tool.up(c);assert.equal(V.entries(w).length,3);
const other={w:20,h:20,places:[]};assert.equal(V.entries(other).length,0);
V.clear(w);assert.equal(V.entries(w).length,0);
assert.equal(JSON.stringify(w.toJSON()),before);assert.equal(w.rev,rev);
let args;for(const z of [.1,.6,1,2,4]){
  const context={imageSmoothingEnabled:false,imageSmoothingQuality:'low',drawImage(...a){args=a;assert.equal(this.imageSmoothingEnabled,true);assert.equal(this.imageSmoothingQuality,'high');}};
  V.draw(context,'im',200,300,z);assert.deepEqual(args,['im',200-128*z,300-256*z,256*z,384*z]);assert.equal(context.imageSmoothingEnabled,false);assert.equal(context.imageSmoothingQuality,'low');
}
console.log('PASS: twenty PNGs & HD WebPs, DPR-aware loading/fallback, 4×4 snap, adjacency, 5 zoom levels, tool/erase/lock, preview isolation, unchanged map JSON.');
