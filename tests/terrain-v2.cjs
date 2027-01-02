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

// Regression for the reported "V2 asset still small" bug: execute the actual
// game projection, wheel handler, diamond and Mecha render code with a canvas spy.
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const scripts=Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi));
for(const [,attrs,source] of scripts)if(!/\bsrc\s*=/.test(attrs)&&!/type=["'](application\/|importmap|module)/.test(attrs))new vm.Script(source);
const section=(start,end)=>{const a=html.indexOf(start),b=html.indexOf(end,a);assert.ok(a>=0&&b>a);return html.slice(a,b);};
const spy={imageSmoothingEnabled:true,globalAlpha:1,calls:[],points:[],feet:[],
 drawImage(...a){this.calls.push(a);},moveTo(x,y){this.points.push([x,y]);},lineTo(x,y){this.points.push([x,y]);},
 translate(x,y){this.feet.push([x,y]);},createRadialGradient(){return {addColorStop(){}}}};
for(const method of ['save','restore','beginPath','closePath','ellipse','fill','stroke','rotate','scale','arc','fillRect'])spy[method]=()=>{};
const vctx=vm.createContext({MSLTerrainV2:V,Math,g:spy,TW:64,TH:32,ME_PX:64,
 cw:1920,ch:1080,zoom:1,cam:{x:0,y:0},follow:true,wmap:{zone:{id:'the_gioi_van_giap'}},zone:{w:300,h:600},
 pv:{x:84,y:113},tiles:[],mv:null,route:[],meFx:{form:0,tilt:0,face:-1,dir:'sw',trail:[],lastPush:0,lastNow:0,wasMv:false,arriveT:-1e9},
 meSprite:()=>({front:{width:192,height:256},back:{width:192,height:256},k:.8,dir:true})});
vm.runInContext(section('function mainWorldV2()','function resize()')+
 section('function dia(px,py,lift)','function block(px,py,hgt,col)')+
 section('function wallLift(now,z)','function bfs(a,b)'),vctx);
const run=source=>vm.runInContext(source,vctx);
function close(a,b){assert.ok(Math.abs(a-b)<1e-8,a+' != '+b)}
for(const [width,height,expected] of [[1920,1080,1],[390,844,.85],[844,390,.85]]){
 vctx.cw=width;vctx.ch=height;run('resetMapZoom();focusPlayer()');close(vctx.zoom,4*expected);
 assert.equal(V.logicalZoom(vctx.zoom),expected);
 const test=run('(()=>{const px=toSX(wx(pv.x,pv.y)),py=toSY(wy(pv.x,pv.y));return [px,py]})()');
 spy.points=[];run('dia(toSX(wx(pv.x,pv.y)),toSY(wy(pv.x,pv.y)),0)');
 close(Math.max(...spy.points.map(p=>p[0]))-Math.min(...spy.points.map(p=>p[0])),256*expected);
 close(Math.max(...spy.points.map(p=>p[1]))-Math.min(...spy.points.map(p=>p[1])),128*expected);
 spy.calls=[];V.draw(spy,'tile',test[0],test[1],vctx.zoom);close(spy.calls[0][3],256*expected);close(spy.calls[0][4],384*expected);
 spy.calls=[];spy.feet=[];run('drawMe(1000)');assert.equal(spy.calls.length,1);
 close(spy.calls[0][3],48*expected);close(spy.calls[0][4],64*expected);
 assert.equal(spy.feet[0][0],width/2);assert.ok(Math.abs(spy.feet[0][1]-height/2)<8*expected);
 for(const nominal of [.125,.25,.5,.85,1,2.6]){
  vctx.zoom=V.projectionZoom(nominal);run('focusPlayer()');
  for(const [x,y] of [[84,113],[85,113],[84,114],[83,113],[84,112]]){
   assert.equal(run(`JSON.stringify(hit(toSX(wx(${x},${y})),toSY(wy(${x},${y}))+TH/2*zoom))`),JSON.stringify({x,y}));
  }
  spy.calls=[];run('drawMe(1001)');close(spy.calls[0][4],64*nominal);
 }
 // zoom follows pointer without changing its world coordinate or cell.
 run('resetMapZoom();focusPlayer()');const hit=run('JSON.stringify(hit(cw/2+24,ch/2+12))');
 run('zoomAt(cw/2+24,ch/2+12,1.2)');assert.equal(run('JSON.stringify(hit(cw/2+24,ch/2+12))'),hit);
 run('zoomAt(cw/2,ch/2,100)');close(V.logicalZoom(vctx.zoom),2.6);
 run('zoomAt(cw/2,ch/2,.0001)');close(V.logicalZoom(vctx.zoom),.125);
}
// Non-V2 realms must preserve their legacy camera and actor scale.
vctx.wmap={zone:null,theme:{}};vctx.cw=1920;vctx.ch=1080;run('resetMapZoom();focusPlayer()');assert.equal(vctx.zoom,1);
spy.calls=[];run('drawMe(1002)');close(spy.calls[0][4],256*.8);
assert.equal(V.actorScale(64,64,.8,4,true,64),.8);
assert.equal(V.actorScale(256,192,.8,4,true,64),.25);

// Editor projection uses the same 256×128 footprint at nominal 100%.
const studio=fs.readFileSync(path.join(__dirname,'../js/wm/wm-studio.js'),'utf8');
new vm.Script(studio);
const editor=vm.createContext({g:{MSLTerrainV2:V},v:{cw:1280,ch:720,camx:0,camy:0,zoom:4}});
vm.runInContext(studio.slice(studio.indexOf('  var sx ='),studio.indexOf('  function cellAt(')),editor);
assert.equal(vm.runInContext('JSON.stringify(g2s(1,0).map((a,i)=>a-g2s(0,0)[i]))',editor),'[128,64]');
assert.equal(vm.runInContext('JSON.stringify(s2g(...g2s(84.5,113.5)))',editor),'{"gx":84.5,"gy":113.5}');
assert.ok(studio.includes('g.MSLTerrainV2.logicalZoom(v.zoom) * 100'));
assert.ok(studio.includes('g.MSLTerrainV2.defaultZoom(v.cw,v.ch,true)'));
console.log('PASS real game projection and Mecha draw calls: PC 256×128 / max actor 64; mobile 217.6×108.8 / max actor 54.4; pointer, zoom, realm and editor projection.');
