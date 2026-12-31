/* Road-HD V4. Grid north projects to the NE edge of the isometric tile. */
(function(g){
'use strict';
const dir='assets/worldmap/road-hd/';
const ports=['NE','SE','SW','NW'];
const groups=new Map(), tiles=[];
function load(manifest){
 const entries=manifest.tiles.map(t=>{
  if(!/^\d\d\.png$/.test(t.file)||![2,3].includes(t.connections.length)||
     new Set(t.connections).size!==t.connections.length||!t.connections.every(p=>ports.includes(p)))
   throw Error('Invalid Road-HD tile '+t.id);
  const mask=t.connections.reduce((m,p)=>m|(1<<ports.indexOf(p)),0);
  return {kind:'road',id:t.id,path:dir+t.file,connections:t.connections,mask};
 });
 for(const t of entries){
  if(!groups.has(t.mask))groups.set(t.mask,[]);
  groups.get(t.mask).push(t);
  tiles.push(t);
 }
}
const ready=typeof document==='undefined'?null:fetch(dir+'tiles.json?v=edab798')
 .then(r=>{if(!r.ok)throw Error(r.status);return r.json()})
 .then(load).catch(e=>console.warn('Road-HD V4',e));

function neighbor(w,i,d){
 switch(d){
  case 0:return i>=w.w?i-w.w:-1;
  case 1:return i%w.w<w.w-1?i+1:-1;
  case 2:return i+w.w<w.tiles.length?i+w.w:-1;
  case 3:return i%w.w?i-1:-1;
 }
}
// Satellite cities are separated by neutral strips. A neutral road component
// can join owned roads only if every country touching it is the same.
const cache=new WeakMap();
function neutralOwner(w,start,memo){
 if(memo.has(start))return memo.get(start);
 const queue=[start],road=g.WM.tIndex.road;
 let country=0;
 memo.set(start,0);
 for(let k=0;k<queue.length;k++)for(let d=0;d<4;d++){
  const j=neighbor(w,queue[k],d);
  if(j<0||w.tiles[j]!==road)continue;
  const owner=w.owner[j];
  if(owner)country=country&&country!==owner?-1:owner;
  else if(!memo.has(j)){memo.set(j,0);queue.push(j)}
 }
 for(const i of queue)memo.set(i,country);
 return country;
}
function neutralCache(w){
 if(w._tx||w.rev===undefined)return new Map();
 let c=cache.get(w);
 if(!c||c.rev!==w.rev||c.tiles!==w.tiles){
  c={rev:w.rev,tiles:w.tiles,owners:new Map()};
  cache.set(w,c);
 }
 return c.owners;
}
function maskAt(w,i){
 let mask=0;
 for(let d=0;d<4;d++){
  const j=neighbor(w,i,d);
  if(j<0||w.tiles[j]!==g.WM.tIndex.road)continue;
  const a=w.owner?.[i]||0,b=w.owner?.[j]||0;
  if(a===b||((!a||!b)&&neutralOwner(w,a?j:i,neutralCache(w))===(a||b)))mask|=1<<d;
 }
 return mask;
}
// Validate the finished stroke once, including paste and changes of ownership.
function conflicts(w,ops=[{k:'tiles',idx:w.tiles.keys()}]){
 const memo=new Map(),road=g.WM.tIndex.road;
 for(const op of ops){
  if(op.k!=='tiles'&&op.k!=='owner')continue;
  for(const i of op.idx){
   if(w.tiles[i]!==road)continue;
   const a=w.owner[i];
   if(!a){if(neutralOwner(w,i,memo)<0)return true;continue}
   for(let d=0;d<4;d++){
    const j=neighbor(w,i,d);
    if(j>=0&&w.tiles[j]===road&&(w.owner[j]||neutralOwner(w,j,memo))!==a)return true;
   }
  }
 }
 return false;
}
function choose(w,x,y){
 const i=y*w.w+x,T=g.WM.tIndex;
 if(w.tiles[i]!==T.road)return null;
 const mask=maskAt(w,i),options=groups.get(mask),H=g.MSLTileHD;
 if(options)return options[H.hash(x^(w.seed|0),y)%options.length];
 // Preserve legacy swamp ends/crossings only with exactly the allowed ports.
 const id=mask&&H.swampTileId(w,x,y,w.seed,T);
 return id===20+mask?{kind:'swamp',id,path:H.swampPath(id)}:null;
}
g.MSLRoadHD={tiles,ready,maskAt,choose,conflicts};
})(typeof window==='undefined'?globalThis:window);
