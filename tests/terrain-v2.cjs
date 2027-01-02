// node tests/terrain-v2.cjs (no dependencies)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
require('../worldmap-gen.js');require('../js/wm/wm-core.js');require('../js/wm/wm-tools.js');
const V=require('../js/wm/wm-terrain-v2.js');require('../js/wm/wm-tile-hd.js');
const HD=global.MSLTileHD,T=global.WM.tIndex;
const meta=require('../assets/worldmap/terrain-v2/tiles.json'),db=require('../database/worldmap.json');
const w=global.WMC.World.fromJSON(db),before=JSON.stringify(w.toJSON()),rev=w.rev;
assert.equal(V.tiles.length,24);assert.equal(meta.tiles.length,20);assert.equal(meta.cities.length,4);
assert.deepEqual(meta.footprint,[256,128]);assert.deepEqual(meta.legacyCells,[1,1]);assert.equal(V.SIZE,1);
assert.deepEqual(V.project(1,0),[128,64]);assert.deepEqual(V.legacyProject(1,0),[32,16]);
function png(file,w,h){const b=fs.readFileSync(path.join(__dirname,'..',file));assert.equal(b.readUInt32BE(16),w);assert.equal(b.readUInt32BE(20),h);}
for(const t of V.tiles){
 png(t.path,256,384);
 if(t.id[0]==='C')png(t.hdPath,1024,1536);else{
 const hd=fs.readFileSync(path.join(__dirname,'..',t.hdPath));assert.equal(hd.toString('ascii',0,4),'RIFF');assert.equal(hd.toString('ascii',8,12),'WEBP');const tag=hd.toString('ascii',12,16);
 if(tag==='VP8L'){const n=hd.readUInt32LE(21);assert.equal((n&0x3fff)+1,1024);assert.equal(((n>>>14)&0x3fff)+1,1536);}else{assert.equal(tag,'VP8X');assert.equal(hd.readUIntLE(24,3)+1,1024);assert.equal(hd.readUIntLE(27,3)+1,1536);}
 }
 const v='?v='+V.version;let calls=[];const load=p=>{calls.push(p);return p;};
 assert.equal(V.imageFor(t,.5,1,load),t.path+v);assert.deepEqual(calls,[t.path+v]);
 calls=[];assert.equal(V.imageFor(t,4,2,load),t.hdPath+v);assert.deepEqual(calls,[t.hdPath+v]);
 calls=[];assert.equal(V.imageFor(t,4,2,p=>{calls.push(p);return p===t.path+v?p:null;}),t.path+v);assert.deepEqual(calls,[t.hdPath+v,t.path+v]);
}
assert.deepEqual(V.snap({w:20,h:20},{x:7.5,y:11.1}),{x:7,y:11});assert.equal(V.snap(w,{x:-1,y:0}),null);
assert.equal(V.set(w,w.spawn,'01'),false);assert.ok(V.sample(w,w.spawn));
const stamps=V.entries(w);assert.equal(stamps.length,4);assert.deepEqual(stamps.map(t=>t.id),['C01','02','15','08']);
assert.deepEqual(stamps.slice(1).map(t=>[t.x-stamps[0].x,t.y-stamps[0].y]),[[0,1],[1,0],[1,1]]);
const ctx={world:w,opt:{v2Id:'20'},layers:{terrainv2:{visible:true,locked:false}},toast(){},paletteChanged(){}},tool=global.WMT.TOOLS.terrainv2,a=stamps[0];
tool.down(ctx,a,{});tool.up(ctx);assert.equal(V.entries(w)[0].id,'20');
assert.deepEqual(tool.preview(ctx,a).rect,{x0:a.x,y0:a.y,x1:a.x,y1:a.y});
tool.down(ctx,a,{shift:true});tool.up(ctx);assert.equal(V.entries(w).length,3);
ctx.layers.terrainv2.locked=true;tool.down(ctx,a,{});tool.up(ctx);assert.equal(V.entries(w).length,3);
V.clear(w);assert.equal(V.entries(w).length,0);
assert.equal(JSON.stringify(w.toJSON()),before);assert.equal(w.rev,rev);
const counts={forest:0,mountain:0,city:0},allIDs=new Set();
for(let y=0;y<w.h;y++)for(let x=0;x<w.w;x++){
 const t=w.tiles[y*w.w+x];if(t===T.forest||t===T.rock){const hd=HD.choose(w,x,y);if(hd.kind==='volcano')continue;assert.equal(hd.v2,true);assert.ok(hd.path.startsWith('assets/worldmap/terrain-v2/'));allIDs.add(hd.id);counts[hd.kind]++;}
}
for(const p of w.places){if(!['capital','city','fortress'].includes(p.kind))continue;const city=V.city(p);assert.ok(city.id.startsWith('C'));counts.city++;allIDs.add(city.id);}
assert.equal(allIDs.size,24);assert.equal(w.w,300);assert.equal(w.h,600);
for(const z of [.1,.5,.85,1,2.6,4]){
 let args;const context={imageSmoothingEnabled:false,imageSmoothingQuality:'low',drawImage(...a){args=a;assert.equal(this.imageSmoothingEnabled,true);}};
 V.draw(context,'im',200,300,z);assert.deepEqual(args,['im',200-32*z,300-64*z,64*z,96*z]);assert.equal(context.imageSmoothingEnabled,false);assert.equal(context.imageSmoothingQuality,'low');
}
console.log('PASS 24 sprites; selection across full 300×600 map; preview/erase/lock; DPR fallback; unchanged serialized map; zoom .1–4:',counts);
