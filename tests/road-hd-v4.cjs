// Run from the repo with node tests/road-hd-v4.cjs. No external dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const manifest = require('../assets/worldmap/road-hd/tiles.json');
global.document = {};
global.fetch = async url => {
  assert.equal(url.split('?')[0], 'assets/worldmap/road-hd/tiles.json');
  return {ok:true, json:async()=>manifest};
};
require('../worldmap-gen.js');
for (const mod of ['core','tools','road-hd','tile-hd']) require('../js/wm/wm-'+mod+'.js');
const R = MSLRoadHD, T = WM.tIndex;
const world = (tiles,owner) => WMC.World.fromJSON({tiles,owner,w:tiles[0].length,h:tiles.length});
const pick = w => MSLTileHD.choose(w,1,1);

async function run(){
  await R.ready;
  assert.equal(R.tiles.length,15);
  const seen = new Set();
  for(let mask=0;mask<16;mask++){
    const w=world(['...','.d.','...']);
    const expected=[];
    [1,5,7,3].forEach((i,d)=>{
      if(mask & (1<<d)){ w.tiles[i]=T.road; expected.push(['NE','SE','SW','NW'][d]); }
    });
    assert.equal(R.maskAt(w,4),mask);
    if(![2,3].includes(expected.length)){ assert.equal(pick(w),null); continue; }
    for(let seed=0;seed<64;seed++){
      w.seed=seed;
      const tile=pick(w), source=manifest.tiles.find(t=>t.id===tile.id);
      assert.deepEqual([...source.connections].sort(),[...expected].sort());
      assert.equal(tile.path,'assets/worldmap/road-hd/'+source.file);
      assert.equal(tile,pick(w));
      seen.add(tile.id);
    }
    w.tiles[0]=T.swamp;
    assert.equal(pick(w).kind,'road');
  }
  assert.equal(seen.size,15);
  for(const t of R.tiles){
    const png=fs.readFileSync(path.join(root,t.path));
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[256,384]);
  }
  assert.equal(R.maskAt(world(['..d','d..']),2),0);
  assert.equal(R.maskAt(world(['ddd'],['112']),1),8);
  assert.equal(R.maskAt(world(['ddddd'],['10002']),0),0);
  assert.ok(R.conflicts(world(['ddddd'],['10002'])));
  assert.ok(!R.conflicts(world(['ddddd'],['10001'])));
  assert.equal(R.maskAt(world(['ddddd'],['10001']),0),2);
  for(const owner of ['11222','10002']){
    const w=world(['dd.dd'],[owner]);
    let blocked=0;
    w.on('roadConflict',()=>blocked++);
    w.setTile(2,0,T.road);
    assert.equal(blocked,1);
    assert.equal(w.tiles[2],T.grass);
    assert.equal(w.hist.length,0);
  }
  const a=world(['ddddd'],['10001']);
  a.setOwner(4,0,2);
  assert.equal(a.owner[4],1);
  assert.equal(R.maskAt(a,0),2);
  const b=world(['.d.','ddd','...']);
  assert.equal(pick(b).id,'10');
  b.setTile(1,0,T.grass);
  assert.equal(pick(b).mask,10);
  b.undo();assert.equal(pick(b).id,'10');
  b.redo();assert.equal(pick(b).mask,10);
  for(const name of ['line','brush']){
    const w=world(['....','....','....','....']);
    const ctx={world:w,opt:{terrain:'road',layer:'terrain',size:1}};
    const tool=WMT.TOOLS[name],p={x:0,y:0},q={x:3,y:3};
    tool.down(ctx,p,{});tool.move(ctx,q,{});
    if(name==='line')assert.equal(tool.preview(ctx,q).cells.length,7);
    tool.up(ctx,q,{});
    const cells=[...w.tiles.keys()].filter(i=>w.tiles[i]===T.road);
    assert.equal(cells.length,7);
    for(const i of cells.slice(1,-1))assert.equal(R.choose(w,i%4,i>>2).connections.length,2);
    w.undo();assert.ok(!w.tiles.includes(T.road));
  }
  const j=require('../database/worldmap.json');
  const w=WMC.World.fromJSON(j),reloaded=WMC.World.fromJSON(w.toJSON());
  const counts=[0,0,0,0,0];
  for(let i=0;i<w.tiles.length;i++)if(w.tiles[i]===T.road){
    const mask=R.maskAt(w,i),n=mask.toString(2).split('1').length-1;
    counts[n]++;
    const x=i%w.w,y=Math.floor(i/w.w);
    if(n===2||n===3){
      const tile=R.choose(w,x,y);
      assert.equal(tile.mask,mask);
      assert.equal(R.choose(reloaded,x,y).id,tile.id);
    }
  }
  assert.equal(R.conflicts(w),false);
  console.log('PASS: 16 masks, 15 sprites, borders, strokes, undo/redo, JSON. Roads by degree:',counts);
}
run().catch(err=>{console.error(err);process.exitCode=1});
