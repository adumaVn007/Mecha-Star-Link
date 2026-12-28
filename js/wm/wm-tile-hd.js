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
const grassId=(x,y,seed)=>fHash(x^(seed|0),y)%32+1;
const grassPath=id=>Number.isInteger(id)&&id>=1&&id<=32?'assets/worldmap/grass-hd/'+String(id).padStart(2,'0')+'.png':null;
const grassAllowed=deco=>!(g.MSLHome16&&g.MSLHome16.byDeco(typeof deco==='string'?deco:deco&&deco.t));
// V7 replaces existing swamp files in place; use a versioned fetch URL without changing canonical paths.
const spriteURL=path=>path&&path.indexOf('assets/worldmap/swamp-hd/')===0?path+'?v=20261228v7':path;
const swampPath=id=>id>0&&id<swampFiles.length?'assets/worldmap/swamp-hd/'+swampFiles[id]:null;
function choose(w,x,y){
 const T=g.WM.tIndex,t=w.tiles[y*w.w+x],seed=w.seed>>>0;
 if(t===T.grass){if(!grassAllowed(w.decoAt?w.decoAt(x,y):null))return null;const id=grassId(x,y,seed);return {kind:'grass',id,path:grassPath(id)}}
 if(t===T.forest){const id=forestId(x,y);return {kind:'forest',id,path:forestPath(id),legacy:forestLegacy(id)}}
 const d=g.MSLDesert27.choose(w,x,y,seed,T);
 if(d)return {kind:'desert',id:d.id,path:g.MSLDesert27.file(d.id),selection:d};
 const id=swampTileId(w,x,y,seed,T);
 return id?{kind:'swamp',id,path:swampPath(id)}:null;
}
function draw(c,im,t,px,py,z){
 if(t.kind==='desert')return g.MSLDesert27.draw(c,im,t.selection,px,py,z);
 c.drawImage(im,px-32*z,py-64*z,64*z,96*z);return true;
}
g.MSLTileHD={hash:fHash,forestId,forestPath,forestLegacy,grassId,grassPath,grassAllowed,spriteURL,swampTileId,swampPath,choose,draw};
})(typeof window!=='undefined'?window:globalThis);
