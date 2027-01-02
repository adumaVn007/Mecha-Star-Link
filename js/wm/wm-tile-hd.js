/* Shared HD tile selection for the game and Worldmap Studio. No gameplay changes. */
(function(g){
'use strict';
const fHash=(x,y)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263);h=Math.imul(h^h>>>13,1274126177);return(h^h>>>16)>>>0};
const swampFiles=['',"01_muddy_marsh.png","02_reed_margin.png","03_flooded_mudflat.png","04_stagnant_pond.png","05_flooded_woodland.png","06_lily_pool.png","07_muddy_stumps.png","08_poison_marsh.png","09_forest_edge_back_right.png","10_forest_edge_back_left.png","11_plains_edge_back_right.png","12_plains_edge_back_left.png","13_river_diagonal_art.png","14_lake_shore.png","15_mud_road_x_art.png","16_mud_road_y_art.png","17_withered_pool.png","18_withered_woodland.png","19_withered_forest_edge.png","20_withered_flooded_trees.png","21_road_01_N.png","22_road_02_E.png","23_road_03_NE.png","24_road_04_S.png","25_road_05_NS.png","26_road_06_ES.png","27_road_07_NES.png","28_road_08_W.png","29_road_09_NW.png","30_road_10_EW.png","31_road_11_NEW.png","32_road_12_SW.png","33_road_13_NSW.png","34_road_14_ESW.png","35_road_15_NESW.png","36_river_01_N.png","37_river_02_E.png","38_river_03_NE.png","39_river_04_S.png","40_river_05_NS.png","41_river_06_ES.png","42_river_07_NES.png","43_river_08_W.png","44_river_09_NW.png","45_river_10_EW.png","46_river_11_NEW.png","47_river_12_SW.png","48_river_13_NSW.png","49_river_14_ESW.png","50_river_15_NESW.png"];
function swampTileId(w,x,y,seed,T){
 const at=(a,b)=>a<0||b<0||a>=w.w||b>=w.h?-1:w.tiles[b*w.w+a];
 const t=at(x,y),n=[at(x,y-1),at(x+1,y),at(x,y+1),at(x-1,y)],h=fHash(x^(seed|0),y);
 if(t===T.road){
  if(n.includes(T.sand))return 0;
  let mask=0;for(let j=0;j<4;j++)if(n[j]===T.road)mask|=1<<j;
  const crossing=mask===15&&[at(x-1,y-1),at(x+1,y-1),at(x+1,y+1),at(x-1,y+1)].includes(T.swamp);
  if(!n.includes(T.swamp)&&!crossing)return 0;
  return mask?20+mask:0;
 }
 if(t!==T.swamp)return 0;
 if(n[0]===T.forest||n[3]===T.forest)return h%5===0?19:(n[0]===T.forest?9:10);
 if(n.includes(T.water))return 14;
 if(n[0]===T.grass||n[3]===T.grass)return n[0]===T.grass?11:12;
 const pool=[1,2,3,4,5,6,7,8,17,18,20];return pool[h%pool.length];
}

const forestPath=id=>'assets/worldmap/forest-hd/'+String(id).padStart(2,'0')+'.png';
const forestLegacy=id=>'assets/worldmap/forest/'+String(id).padStart(2,'0')+'.png';
const forestId=(x,y)=>fHash(x,y)%12+1;
const grassId=(x,y)=>Number(g.MSLTerrainV2.terrain('grass',x,y).id);
const grassPath=id=>id>=21&&id<=30?g.MSLTerrainV2.terrainTiles[id-1].path:null;
const grassAllowed=deco=>!(g.MSLHome16&&g.MSLHome16.byDeco(typeof deco==='string'?deco:deco&&deco.t));
// V7 replaces existing swamp files in place; use a versioned fetch URL without changing canonical paths.
const spriteURL=path=>path&&path.indexOf('assets/worldmap/swamp-hd/')===0?path+'?v=20261228v7':path;
const swampPath=id=>id>0&&id<swampFiles.length?'assets/worldmap/swamp-hd/'+swampFiles[id]:null;

// Water-HD V7.1: approved 54 masters, all registered to the same 64x32 ground plane.
// Edge bits: N=1 (upper right), E=2 (lower right), S=4 (lower left), W=8 (upper left).
const waterFiles=["","01_sea_deep.png","02_sea_open.png","03_sea_shallow.png","04_lake_calm.png","05_lake_lotus.png","06_river_pool.png","07_sea_sand_edge_N.png","08_sea_sand_edge_E.png","09_sea_sand_edge_S.png","10_sea_sand_edge_W.png","11_sea_sand_bay_NE.png","12_sea_sand_bay_ES.png","13_sea_sand_bay_SW.png","14_sea_sand_bay_NW.png","15_sea_sand_tip_NE.png","16_sea_sand_tip_ES.png","17_sea_sand_tip_SW.png","18_sea_sand_tip_NW.png","19_sea_grass_N.png","20_sea_grass_E.png","21_sea_grass_S.png","22_sea_grass_W.png","23_sea_rock_N.png","24_sea_rock_E.png","25_sea_rock_S.png","26_sea_rock_W.png","27_lake_grass_N.png","28_lake_grass_E.png","29_lake_grass_S.png","30_lake_grass_W.png","31_lake_forest_N.png","32_lake_forest_E.png","33_lake_forest_S.png","34_lake_forest_W.png","35_lake_swamp_N.png","36_lake_swamp_E.png","37_lake_swamp_S.png","38_lake_swamp_W.png","39_lake_sand_N.png","40_lake_sand_E.png","41_lake_sand_S.png","42_lake_sand_W.png","43_lake_rock_N.png","44_lake_rock_E.png","45_lake_rock_S.png","46_lake_rock_W.png","47_lake_corner_NE.png","48_lake_corner_ES.png","49_lake_corner_SW.png","50_lake_corner_NW.png","51_lake_tip_NE.png","52_lake_tip_ES.png","53_lake_tip_SW.png","54_lake_tip_NW.png"];
const waterPath=id=>id>0&&id<waterFiles.length?'assets/worldmap/water-hd/'+waterFiles[id]:null;
const oceanCache=new WeakMap();
function oceanMask(w,T){
 const prev=oceanCache.get(w),rev=w.waterRev===undefined?w.rev:w.waterRev;
 if(prev&&prev.tiles===w.tiles&&prev.rev===rev)return prev.mask;
 const W=w.w,H=w.h,mask=new Uint8Array(W*H),queue=new Int32Array(W*H);let len=0;
 const add=i=>{if(!mask[i]&&w.tiles[i]===T.water){mask[i]=1;queue[len++]=i}};
 for(let x=0;x<W;x++){add(x);add((H-1)*W+x)}
 for(let y=1;y<H-1;y++){add(y*W);add(y*W+W-1)}
 for(let k=0;k<len;k++){const i=queue[k],x=i%W;if(x>0)add(i-1);if(x+1<W)add(i+1);if(i>=W)add(i-W);if(i+W<W*H)add(i+W)}
 oceanCache.set(w,{tiles:w.tiles,rev,mask});return mask;
}
function waterMaterial(t,T){
 if(t===T.sand)return 'sand';
 if(t===T.forest)return 'forest';
 if(t===T.swamp)return 'swamp';
 if(t===T.rock||t===T.ruin||t===T.wall)return 'rock';
 if(t===T.grass||t===T.road)return 'grass';
 // No shore against linh điền, snow, volcano, the outer map boundary or unknown terrain.
 return '';
}
const waterEdgeBase=(sea,m)=>sea?(m==='sand'?7:m==='rock'?23:19):({grass:27,forest:31,swamp:35,sand:39,rock:43}[m]);
const coastIds=Array.from({length:13},(_,i)=>i+1);
const coastNames=['','Mũi làng','Nông trại','Vịnh cá','Bãi cát','Hải đăng','Đảo dừa','Vách đá','San hô','Biển khơi','Bến cảng','Chợ cá','Thành trì','Bến phi chu'];
function coast(id){
 if(!coastIds.includes(id))return null;
 const base='assets/worldmap/coast-v2/',n=String(id).padStart(2,'0');
 return {kind:'coast',sea:true,id,name:coastNames[id],path:base+n+'.png',hdPath:base+'hd/'+n+'.webp'};
}
function waterSelection(w,x,y,T){
 if(w.tiles[y*w.w+x]!==T.water)return null;
 const at=(a,b)=>a<0||b<0||a>=w.w||b>=w.h?-1:w.tiles[b*w.w+a];
 const sea=!!oceanMask(w,T)[y*w.w+x],h=fHash(x^(w.seed|0),y);
 const manual=coast(w.coast && w.coast[y*w.w+x]);
 if(manual)return manual;
 if(sea){
  const land=(a,b)=>{const t=at(a,b);return t>=0&&t!==T.water};
  // Match the land-facing edge. Keep landmarks and ports opt-in.
  if(land(x-1,y))return coast([2,3,7][h%3]);
  if(land(x,y-1))return coast(1);
  if(land(x,y+1))return coast(4);
  if(land(x+1,y))return {...coast(4),mirror:true};
  return coast(h%17===0?6:h%5===0?8:9);
 }
 const seaMask=sea?oceanMask(w,T):null;
 let desertShore=false;
 function material(a,b,i,tip){
  const t=at(x+a,y+b),m=waterMaterial(t,T);
  if(sea&&m==='sand'&&g.MSLDesertHD){
   const d=g.MSLDesertHD.shore(w,x+a,y+b,T,seaMask);
   const opp=(i+2)%4,bit=1<<opp,cornerSides=bit|(1<<((opp+1)%4));
   if(d&&(tip?((d.corner&bit)||(d.mask&cornerSides)):(d.mask&bit))){desertShore=true;return ''}
  }
  return m;
 }
 const materials=[[0,-1],[1,0],[0,1],[-1,0]].map(([a,b],i)=>material(a,b,i,false));
 const diagonal=[[1,-1],[1,1],[-1,1],[-1,-1]].map(([a,b],i)=>material(a,b,i,true));
 const edges=materials.map((m,i)=>m?waterEdgeBase(sea,m)+i:0);
 const tips=diagonal.map((m,i)=>m&&!edges[i]&&!edges[(i+1)%4]?(sea&&m==='sand'?15:51)+i:0);
 const edgeCount=edges.filter(Boolean).length,tipCount=tips.filter(Boolean).length;
 const exact=id=>({kind:'water',id,path:waterPath(id),sea});
 if(!edgeCount&&!tipCount)return exact(sea?(desertShore?2:[2,2,2,1,3][h%5]):[4,4,4,4,5,6][h%6]);
 if(edgeCount===1&&!tipCount)return exact(edges.find(Boolean));
 if(!edgeCount&&tipCount===1)return exact(tips.find(Boolean));
 if(edgeCount===2&&!tipCount)for(let i=0;i<4;i++){
  const j=(i+1)%4;
  if(edges[i]&&edges[j]&&sea&&materials[i]==='sand'&&materials[j]==='sand')return exact(11+i);
  if(edges[i]&&edges[j]&&!sea&&materials[i]==='grass'&&materials[j]==='grass')return exact(47+i);
 }
 // Multiple or opposite banks: build from the approved directional masters rather than rotate a sprite.
 const base=sea?2:4,id=edges.find(Boolean)||tips.find(Boolean);
 return {kind:'water',id,path:waterPath(id),sea,base,edges,tips,key:[base,...edges,...tips].join(',')};
}
const waterComposites=new Map(),waterPixels=new WeakMap();
function pixels(im){
 if(waterPixels.has(im))return waterPixels.get(im);
 const c=document.createElement('canvas');c.width=256;c.height=384;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,256,384);
 const a=ctx.getImageData(0,0,256,384).data;waterPixels.set(im,a);return a;
}
function waterImage(t,getImg){
 if(!t.key)return getImg(t.path);
 if(waterComposites.has(t.key)){
  const c=waterComposites.get(t.key);waterComposites.delete(t.key);waterComposites.set(t.key,c);return c;
 }
 const base=getImg(waterPath(t.base)),layers=[];
 let ready=!!base;
 for(let i=0;i<4;i++){
  if(t.edges[i]){const im=getImg(waterPath(t.edges[i]));if(!im)ready=false;else layers.push({i,im,tip:false})}
  if(t.tips[i]){const im=getImg(waterPath(t.tips[i]));if(!im)ready=false;else layers.push({i,im,tip:true})}
 }
 if(!ready)return null;
 const c=document.createElement('canvas');c.width=256;c.height=384;
 const ctx=c.getContext('2d'),out=ctx.createImageData(256,384),b=pixels(base),data=out.data;
 layers.forEach(l=>{l.a=pixels(l.im)});
 // Blend only in water beyond the bank, preserving the approved shore art.
 // Isometric inverse projection: ground x=128+128(u-v), y=256+64(u+v).
 for(let y=0;y<384;y++)for(let x=0;x<256;x++){
  const p=(y*256+x)*4,u=((x+.5-128)/128+(y+.5-256)/64)/2,v=((y+.5-256)/64-(x+.5-128)/128)/2;
  const d=[v,1-u,1-v,u];let total=0,max=0,rr=0,gg=0,bb=0;
  for(const l of layers){
   const a=l.a;if(!a[p+3])continue;
   const dist=l.tip?Math.hypot(Math.max(0,d[l.i]),Math.max(0,d[(l.i+1)%4])):d[l.i];
   const t0=Math.max(0,Math.min(1,(.55-dist)/.15)),weight=t0*t0*(3-2*t0)*a[p+3]/255;
   if(!weight)continue;
   total+=weight;max=Math.max(max,weight);rr+=a[p]*weight;gg+=a[p+1]*weight;bb+=a[p+2]*weight;
  }
  const bw=b[p+3]/255*(1-max),alpha=bw+max;
  if(alpha){data[p]=(b[p]*bw+(total?rr/total*max:0))/alpha;data[p+1]=(b[p+1]*bw+(total?gg/total*max:0))/alpha;data[p+2]=(b[p+2]*bw+(total?bb/total*max:0))/alpha;data[p+3]=alpha*255}
 }
 ctx.putImageData(out,0,0);waterComposites.set(t.key,c);
 if(waterComposites.size>256)waterComposites.delete(waterComposites.keys().next().value);
 return c;
}

// Ruin V3 has translucent gaps along the base. Extend only the ground
// underneath the artwork, within the 2:1 footprint, once per source image.
const ruinCache=new WeakMap();
function ruinImage(im){
 if(!im)return null;
 if(ruinCache.has(im))return ruinCache.get(im);
 const canvas=document.createElement('canvas');
 canvas.width=256;canvas.height=384;
 const c=canvas.getContext('2d');
 if(!c)return im;
 c.drawImage(im,0,0);
 c.globalCompositeOperation='destination-over';
 c.beginPath();
 c.moveTo(128,256);c.lineTo(256,320);c.lineTo(128,384);c.lineTo(0,320);c.closePath();
 c.clip();
 c.drawImage(im,16,264,224,112,0,256,256,128);
 c.fillStyle='#525d2a';
 c.fillRect(0,256,256,128);
 ruinCache.set(im,canvas);
 return canvas;
}
const ruinIds=Array.from({length:24},(_,i)=>i+1);
 function ruin(id,x,y,seed){
  if(!ruinIds.includes(id)) id=1+fHash(x^(seed|0),y)%24;
  return {kind:'ruin',id,path:'assets/worldmap/ruin-hd/'+String(id).padStart(2,'0')+'.png'};
 }
const herbIds=Array.from({length:8},(_,i)=>i+1);
// Saved maps can still contain the 24 legacy variants.
function herbVariant(id){return Number.isInteger(id)&&id>=1&&id<=24?(id-1)%8+1:0}
function herb(id,x,y,seed,w){
 id=herbVariant(id);
 if(!id){
  const T=g.WM&&g.WM.tIndex, h=fHash(x^(seed|0),y);
  const near=[];
  if(w&&T)for(const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
   if(a>=0&&b>=0&&a<w.w&&b<w.h)near.push(w.tiles[b*w.w+a]);
  }
  const variants=T?[[T.snow,8],[T.sand,5],[T.swamp,7],[T.rock,2],[T.forest,6],[T.water,7]]:[];
  const match=variants.find(([t])=>near.includes(t));
  id=match?match[1]:[1,3,4][h%3];
 }
 const base='assets/worldmap/herb-v2/',n=String(id).padStart(2,'0');
 return {kind:'herb',id,path:base+n+'.png',hdPath:base+'hd/'+n+'.webp'};
}
const volcanoIds=Array.from({length:35},(_,i)=>i+2).filter(id=>id!==19);
function volcano(id){
 return volcanoIds.includes(id)?{kind:'volcano',id,path:'assets/worldmap/volcano-hd/'+String(id).padStart(2,'0')+'.png'}:null;
}
const mountainPath=id=>'assets/worldmap/mountain-hd/'+String(id).padStart(2,'0')+'.png';
const mountainDeco=t=>['peak','boulder','mount','mount_snow','mount_fire','mount_warm'].includes(t);
// Temporary display switch. Keep old decorations and farm interactions in map data.
const hideLegacyIcons=true;
function hiddenDeco(t){
 return hideLegacyIcons && !!t && (t==='spring'||mountainDeco(t));
}
function v2Tile(kind,x,y){
 const v=g.MSLTerrainV2&&g.MSLTerrainV2.terrain(kind,x,y);
 return v?{...v,kind,v2:true}:null;
}
function mountain(x,y){const t=v2Tile('mountain',x,y),id=1+fHash(x,y)%30;return t||{kind:'mountain',id,path:mountainPath(id)};}
function forest(x,y){const t=v2Tile('forest',x,y),id=forestId(x,y);return t||{kind:'forest',id,path:forestPath(id),legacy:forestLegacy(id)};}
function image(t,load,z,dpr){
 if(!t)return null;
 if((t.kind==='coast'||t.kind==='herb')&&z*(dpr||1)>4.2)return load(t.hdPath)||load(t.path);
 if(t.v2)return g.MSLTerrainV2.imageFor(t,z,dpr,load);
 if(t.kind==='desert')return g.MSLDesertHD.image(t.id,z,dpr,load);
 if(t.kind==='water')return waterImage(t,load);
 const url=spriteURL(t.path);return load(url);
}
const snowPath=id=>'assets/worldmap/snow-hd/Snow-'+String(id).padStart(2,'0')+'.png';
function snow(x,y){
 const id=1+fHash(x,y)%30;
 return {kind:'snow',id,path:snowPath(id)};
}
function choose(w,x,y){
 const T=g.WM.tIndex,t=w.tiles[y*w.w+x],seed=w.seed>>>0;
 if(t===T.road&&g.MSLRoadHD)return g.MSLRoadHD.choose(w,x,y);
 if(t===T.ruin)return ruin(w.ruin && w.ruin[y*w.w+x],x,y,seed);
  if(t===T.herb)return herb(w.herb && w.herb[y*w.w+x],x,y,seed,w);
 if(t===T.snow)return snow(x,y);
 if(t===T.rock)return volcano(w.volcano && w.volcano[y*w.w+x]) || mountain(x,y);
 if(t===T.water)return waterSelection(w,x,y,T);
 if(t===T.grass){if(!grassAllowed(w.decoAt?w.decoAt(x,y):null))return null;return v2Tile('grass',x,y)}
 if(t===T.forest)return forest(x,y);
 const d=g.MSLDesertHD.choose(w,x,y,seed,T,t===T.sand?oceanMask(w,T):null);
 if(d)return {kind:'desert',id:d.id,path:g.MSLDesertHD.file(d.id),selection:d};
 const id=swampTileId(w,x,y,seed,T);
 return id?{kind:'swamp',id,path:swampPath(id)}:null;
}
function draw(c,im,t,px,py,z){
 if(t.mirror){c.save();try{c.translate(2*px,0);c.scale(-1,1);return draw(c,im,{...t,mirror:false},px,py,z)}finally{c.restore()}}
 if(t.kind==='desert')return g.MSLDesertHD.draw(c,im,t.selection,px,py,z);
 const src=t.kind==='ruin'?ruinImage(im):im;if(g.MSLTerrainV2)return g.MSLTerrainV2.draw(c,src,px,py,z);c.drawImage(src,px-32*z,py-64*z,64*z,96*z);return true;
}
g.MSLTileHD={coast,coastIds,hideLegacyIcons,hiddenDeco,ruinImage,ruin,ruinIds,herb,herbIds,herbVariant,volcano,volcanoIds,snow,snowPath,mountain,mountainPath,mountainDeco,forest,image,hash:fHash,forestId,forestPath,forestLegacy,grassId,grassPath,grassAllowed,spriteURL,swampTileId,swampPath,waterPath,waterSelection,waterImage,oceanMask,choose,draw};
})(typeof window!=='undefined'?window:globalThis);
