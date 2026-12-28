/* MSL Desert 27: visual-only, deterministic selection over existing WM terrain.
   Compatible with WM.fromJSON arrays. No writes to terrain/owner/places or storage. */
(function(g){
  'use strict';
  const PATH='assets/worldmap/desert/';
  const FILES=["","01_sand_plain.png","02_sand_ripples.png","03_small_dunes.png","04_large_dunes.png","05_sand_sea.png","06_cracked_ground.png","07_rocky_desert.png","08_sandstone_stacks.png","09_cactus.png","10_dead_trees_fossils.png","11_oasis.png","12_ancient_ruins.png","13_desert_forest.png","14_desert_mountain.png","15_desert_coast.png","16_coast_rock.png","17_coast_palm.png","18_coast_rocky_bay.png","19_coast_arch.png","20_forest_edge_flowers.png","21_forest_edge_yellow.png","22_forest_edge_bamboo.png","23_forest_edge_autumn.png","24_road_straight_a.png","25_road_straight_b.png","26_road_crossing.png","27_road_t_junction.png"];
  const file=id=>PATH+FILES[id];
  const BASE=[1,1,1,2,2,3,3,4,5,5,6,7,8,9,10,11,12];
  const COAST=[15,16,17,18,19], FOREST=[13,20,21,22,23];
  function hash(x,y,seed){
    let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(seed|0,2147483647);
    h=Math.imul(h^(h>>>13),1274126177);
    return (h^(h>>>16))>>>0;
  }
  function at(w,x,y){
    return x<0||y<0||x>=w.w||y>=w.h?-1:w.tiles[y*w.w+x];
  }
  function choose(w,x,y,seed,T,waterHD){
    const t=at(w,x,y),n=[at(w,x-1,y),at(w,x+1,y),at(w,x,y-1),at(w,x,y+1)];
    const h=hash(x,y,seed);
    if(t===T.sand){
      // The source coast artwork faces one front edge. Mirror only between front edges.
      if(!waterHD&&(n[1]===T.water||n[3]===T.water)){
        const both=n[1]===T.water&&n[3]===T.water;
        const pool=both?[18,19]:COAST;
        return {id:pool[h%pool.length],flip:n[1]!==T.water,kind:'coast'};
      }
      // Approved forest canopies are behind the tile. Do not put a forest front on an unrelated edge.
      if(n[0]===T.forest||n[2]===T.forest)
        return {id:FOREST[h%FOREST.length],flip:n[0]!==T.forest,kind:'forest'};
      if(n[0]===T.rock||n[2]===T.rock)
        return {id:14,flip:n[0]!==T.rock,kind:'mountain'};
      return {id:BASE[h%BASE.length],flip:false,kind:'sand'};
    }
    if(t===T.road&&n.includes(T.sand)){
      const west=n[0]===T.road,east=n[1]===T.road,north=n[2]===T.road,south=n[3]===T.road;
      if(west&&east&&north&&south)return {id:26,flip:false,kind:'road'};
      if(west&&east&&!north&&!south)return {id:24,flip:false,kind:'road'};
      if(north&&south&&!west&&!east)return {id:25,flip:false,kind:'road'};
      // Keep original road rendering for turns, ends and three-way routes: no exact matching artwork yet.
    }
    return null;
  }
  // The approved originals include a shaded vertical front wall. The top
  // front-corner y coordinates below were calibrated against the 256x384 art.
  // Do not use the bounding-box bottom as the ground anchor.
  const TOP_FRONT=[0,365,365,363,365,363,365,365,366,365,365,367,366,362,364,367,369,369,369,368,365,361,364,365,374,374,374,374];
  const cache=new WeakMap();
  function prepare(img,id){
    if(!img||!img.complete||!img.naturalWidth)return null;
    if(cache.has(img))return cache.get(img);
    const c=document.createElement('canvas');c.width=256;c.height=384;
    const g=c.getContext('2d');g.drawImage(img,0,0,256,384);
    const src=g.getImageData(0,0,256,384).data, dst=g.createImageData(256,384), out=dst.data;
    // Fit the two front-edge inclinations from the alpha silhouette; each
    // side is independently registered to the canonical 2:1 ground diamond.
    function fit(lo,hi){
      let n=0,sx=0,sy=0,sxx=0,sxy=0;
      for(let x=lo;x<=hi;x++){
        let y=383;while(y>=0&&src[(y*256+x)*4+3]<128)y--;
        if(y<0)continue;n++;sx+=x;sy+=y;sxx+=x*x;sxy+=x*y;
      }
      return Math.max(.48,Math.min(.85,Math.abs((n*sxy-sx*sy)/(n*sxx-sx*sx))||.67));
    }
    const left=fit(16,110),right=fit(146,240),corner=TOP_FRONT[id]||365;
    function sample(x,y,i){
      const yi=Math.max(0,Math.min(383,Math.floor(y))),j=(yi*256+x)*4,j2=(Math.min(383,yi+1)*256+x)*4;
      const f=Math.max(0,Math.min(1,y-yi)),a=src[j+3]*(1-f),b=src[j2+3]*f,A=a+b;
      if(A>0)for(let k=0;k<3;k++)out[i+k]=(src[j+k]*a+src[j2+k]*b)/A;
      out[i+3]=A;
    }
    for(let x=0;x<256;x++){
      const dx=x+.5-128,slope=dx<0?left:right,front=384-Math.abs(dx)*.5,back=256+Math.abs(dx)*.5;
      const sourceFront=corner-Math.abs(dx)*slope,ys=.5/slope;
      for(let y=0;y<384;y++){
        const Y=y+.5,aa=Math.max(0,Math.min(1,front-Y+.5));if(!aa)continue;
        const pos=(y*256+x)*4,sy=sourceFront+(Y-front)/ys;
        if(sy>=0&&sy<384)sample(x,sy,pos);
        // Complete the exact ground plane where the source silhouette is
        // slightly rounded: sample the nearest opaque sand/water/art pixel.
        // This never expands upper objects or restores a vertical wall.
        if(Y>=back-.5&&out[pos+3]<255){
          const alpha=out[pos+3]/255;let found=-1;
          for(let r=1;r<=18&&found<0;r++){
            const xx=x<128?Math.min(255,x+r):Math.max(0,x-r);
            for(const yy of [Math.round(sy)-r,Math.round(sy)+r,Math.round(sy)]){
              if(yy<0||yy>=384||yy>corner-Math.abs(xx+.5-128)*(xx<128?left:right))continue;
              const q=(yy*256+xx)*4;if(src[q+3]>245){found=q;break;}
            }
          }
          for(let k=0;k<3;k++){const col=found<0?[215,168,92][k]:src[found+k];out[pos+k]=out[pos+k]*alpha+col*(1-alpha)}
          out[pos+3]=255;
        }
        out[pos+3]*=aa;
      }
    }
    g.putImageData(dst,0,0);cache.set(img,c);return c;
  }
  // Every flattened art uses the very same logical ground anchor as forest:
  // centre top diamond (px,py), front corner (px,py+32*z).
  function draw(ctx,img,sel,px,py,z,legacy=false){
    if(!img||!img.complete||!img.naturalWidth)return false;
    const art=legacy?img:prepare(img,sel.id);if(!art)return false;
    const bottom=legacy?34:32;
    ctx.save();
    if(sel.flip){ctx.translate(px,0);ctx.scale(-1,1);ctx.drawImage(art,-32*z,py+(bottom-96)*z,64*z,96*z)}
    else ctx.drawImage(art,px-32*z,py+(bottom-96)*z,64*z,96*z);
    ctx.restore();return true;
  }
  // Existing ownership is unchanged; repaint borders over the new surface.
  function borders(ctx,w,x,y,px,py,z,color,T){
    const o=w.owner[y*w.w+x];if(!o||!color)return;
    const diff=(a,b)=>a>=0&&b>=0&&a<w.w&&b<w.h&&at(w,a,b)!==T.water&&w.owner[b*w.w+a]!==o;
    const hw=32*z,hh=16*z;
    const seg=[];
    if(diff(x,y-1))seg.push([px,py,px+hw,py+hh]);
    if(diff(x+1,y))seg.push([px+hw,py+hh,px,py+2*hh]);
    if(diff(x,y+1))seg.push([px,py+2*hh,px-hw,py+hh]);
    if(diff(x-1,y))seg.push([px-hw,py+hh,px,py]);
    if(!seg.length)return;
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle=color;ctx.lineWidth=Math.max(1.3,z*1.5);ctx.beginPath();
    for(const s of seg){ctx.moveTo(s[0],s[1]);ctx.lineTo(s[2],s[3])}ctx.stroke();ctx.restore();
  }
  g.MSLDesert27={PATH,hash,at,choose,draw,prepare,borders,file};
})(typeof window==='undefined'?globalThis:window);
