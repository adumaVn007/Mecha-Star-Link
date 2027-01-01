// node tests/terrain-v2.cjs (no external dependencies)
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
require('../worldmap-gen.js');
require('../js/wm/wm-core.js');
require('../js/wm/wm-tools.js');
const V=require('../js/wm/wm-terrain-v2.js');
const meta=require('../assets/worldmap/terrain-v2/tiles.json');
const w=global.WMC.World.fromJSON(require('../database/worldmap.json'));
const before=JSON.stringify(w.toJSON()), rev=w.rev;
assert.equal(V.tiles.length,10);
assert.equal(V.SIZE,4);
for (const t of V.tiles) {
  const b=fs.readFileSync(path.join(__dirname,'..',t.path));
  assert.equal(b.readUInt32BE(16),256);assert.equal(b.readUInt32BE(20),384);
  assert.equal(b[24],8);assert.equal(b[25],6);
  const a=meta.tiles.find(x=>x.id===t.id);
  assert.equal(a.name,t.name);assert.equal(a.file,path.basename(t.path));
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
for(const t of V.tiles) assert.equal(V.set(w,a,t.id),true);
assert.deepEqual(tool.preview(c,a).rect,{x0:a.x,y0:a.y,x1:a.x+3,y1:a.y+3});
tool.down(c,a,{shift:true});tool.up(c);assert.equal(V.entries(w).length,3);
c.layers.terrainv2.locked=true;tool.down(c,a,{});tool.up(c);assert.equal(V.entries(w).length,3);
const other={w:20,h:20,places:[]};assert.equal(V.entries(other).length,0);
V.clear(w);assert.equal(V.entries(w).length,0);
assert.equal(JSON.stringify(w.toJSON()),before);assert.equal(w.rev,rev);
let args;for(const z of [.1,.6,1,2,4]){V.draw({drawImage(...a){args=a;}},'im',200,300,z);assert.deepEqual(args,['im',200-128*z,300-256*z,256*z,384*z]);}
console.log('PASS: ten PNGs, 4×4 snap, adjacency, 5 zoom levels, tool/erase/lock, preview isolation, unchanged map JSON.');
