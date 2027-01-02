/* Desert-HD V7.4 — visual-only; legacy IDs 24–38 and 41–53 are reserved/excluded. */
(function(g){
'use strict';
const PATH='assets/worldmap/desert-hd/';
const FILES=Object.freeze({"1":"01_sand_plain.png","2":"02_sand_ripples.png","3":"03_small_dunes.png","4":"04_large_dunes.png","5":"05_sand_sea.png","6":"06_cracked_ground.png","7":"07_rocky_desert.png","8":"08_sandstone_stacks.png","9":"09_cactus.png","10":"10_dead_trees_fossils.png","11":"11_oasis.png","12":"12_ancient_ruins.png","13":"13_desert_forest.png","14":"14_desert_mountain.png","15":"15_desert_coast.png","16":"16_coast_rock.png","17":"17_coast_palm.png","18":"18_coast_rocky_bay.png","19":"19_coast_arch.png","20":"20_forest_edge_flowers.png","21":"21_forest_edge_yellow.png","22":"22_forest_edge_bamboo.png","23":"23_forest_edge_autumn.png","39":"39_river_01_N.png","40":"40_river_02_E.png","54":"54_coast_edge_N.png","55":"55_coast_edge_E.png","56":"56_coast_edge_S.png","57":"57_coast_edge_W.png","58":"58_coast_outer_NE.png","59":"59_coast_outer_ES.png","60":"60_coast_outer_SW.png","61":"61_coast_outer_NW.png","62":"62_coast_inner_NE.png","63":"63_coast_inner_ES.png","64":"64_coast_inner_SW.png","65":"65_coast_inner_NW.png","66":"66_desert_house.png","67":"67_desert_village.png","68":"68_desert_tent.png","69":"69_desert_town.png"});
const ids=Object.freeze(Object.keys(FILES).map(Number));
// Keep existing selection IDs and shoreline direction masks.
const variants={1:2,2:4,3:7,4:3,5:8,6:2,7:7,8:3,9:4,10:7,11:8,12:1,13:4,14:3,20:2,21:7,22:6,23:3,66:5,67:9,68:5,69:10};
function file(id,hd=false){
 const n=variants[id];
 if(!n)return FILES[id]?PATH+FILES[id]:null;
 return 'assets/worldmap/desert-v2/'+(hd?'hd/':'')+String(n).padStart(2,'0')+(hd?'.webp':'.png');
}
function image(id,z,dpr,load){
 if(variants[id]&&z*(dpr||1)>4.2){
  const sharp=load(file(id,true));if(sharp)return sharp;
 }
 return load(file(id));
}
const hash=(x,y,seed)=>g.MSLDesert27.hash(x,y,seed);
const at=(w,x,y)=>g.MSLDesert27.at(w,x,y);
const edges=[[0,-1],[1,0],[0,1],[-1,0]];
const corners=[[1,-1],[1,1],[-1,1],[-1,-1]];
const pair=[3,6,12,9];
function shore(w,x,y,T,sea){
 if(at(w,x,y)!==T.sand||!sea)return null;
 const ocean=(a,b)=>a>=0&&b>=0&&a<w.w&&b<w.h&&at(w,a,b)===T.water&&sea[b*w.w+a];
 let mask=0,diag=0;
 edges.forEach(([dx,dy],i)=>{if(ocean(x+dx,y+dy))mask|=1<<i});
 corners.forEach(([dx,dy],i)=>{if(ocean(x+dx,y+dy))diag|=1<<i});
 const h=hash(x,y,w.seed>>>0);
 if([1,2,4,8].includes(mask)){
  const i=Math.log2(mask),extra=diag&~((1<<i)|(1<<((i+3)%4)));
  if(!extra)return {id:h%3===0?15+i:54+i,mask,corner:0};
 }
 const i=pair.indexOf(mask);
 if(i>=0&&!(diag&~((1<<i)|(1<<((i+1)%4))|(1<<((i+3)%4)))))return {id:58+i,mask,corner:0};
 if(!mask&&[1,2,4,8].includes(diag)){
  const j=Math.log2(diag);return {id:j===1&&h%3===0?19:62+j,mask:0,corner:diag};
 }
 // Unsupported/opposite shore geometry uses existing Water-HD shore rendering.
 return null;
}
function occupied(w,x,y){
 if(w.decoAt&&w.decoAt(x,y))return true;
 if(w.placeAt&&w.placeAt(x,y))return true;
 return (w.places||[]).some(p=>{const f=p.fp;return p.x===x&&p.y===y||f&&x>=f.x&&y>=f.y&&x<f.x+f.w&&y<f.y+f.h});
}
function choose(w,x,y,seed,T,sea){
 if(at(w,x,y)!==T.sand)return null;
 const coast=shore(w,x,y,T,sea);
 if(coast)return {id:coast.id,kind:'coast'};
 const n=edges.map(([dx,dy])=>at(w,x+dx,y+dy)),h=hash(x,y,seed);
 if(n.includes(T.water))return {id:1,kind:'sand'};
 if(n.includes(T.forest))return {id:13,kind:'forest'};
 if(n.includes(T.rock))return {id:[14,20,21,22,23][h%5],kind:'mountain'};
 // Settlement graphics only, rare and deterministic, no NPC/place created.
 const chance=h%1000;
 if(chance<38&&n.every(t=>t===T.sand)&&!occupied(w,x,y)){
  return {id:chance<17?66:chance<24?67:chance<36?68:69,kind:'settlement'};
 }
 const pool=[1,1,1,2,2,3,3,4,5,5,6,7,8,9,10,11,12,20,21,22,23];
 return {id:pool[h%pool.length],kind:'sand'};
}
function draw(ctx,img,sel,px,py,z){
 if(!img||!img.complete||!img.naturalWidth)return false;
 if(variants[sel.id]&&g.MSLTerrainV2)return g.MSLTerrainV2.draw(ctx,img,px,py,z);
 ctx.drawImage(img,px-32*z,py-64*z,64*z,96*z);return true;
}
g.MSLDesertHD={ids,file,image,choose,shore,draw};
})(typeof window!=='undefined'?window:globalThis);
