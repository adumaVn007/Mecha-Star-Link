/* MSL Home 16 — place graphics only, not terrain codes.
 * All footprints remain 1 cell at 64x32, canvas 64x96 at zoom 1. */
(function (g) {
  'use strict';
  const dir='assets/worldmap/home-hd/';
  const tiles=[
    ['01_village_farming.png','01 · Làng nông nghiệp'],
    ['02_village_red_roofs.png','02 · Làng mái đỏ'],
    ['03_village_bamboo.png','03 · Làng tre'],
    ['04_village_stone_wood.png','04 · Làng đá gỗ'],
    ['05_village_orchard.png','05 · Làng vườn cây'],
    ['06_town_market.png','06 · Thị trấn chợ'],
    ['07_town_blue_roofs.png','07 · Thị trấn mái xanh'],
    ['08_town_trading.png','08 · Thị trấn giao thương'],
    ['09_town_walled.png','09 · Thành có tường'],
    ['10_town_main_hall.png','10 · Thị trấn đại sảnh'],
    ['11_temple_mountain.png','11 · Chùa sơn môn'],
    ['12_temple_pagoda.png','12 · Bảo tháp'],
    ['13_temple_jade.png','13 · Chùa ngọc'],
    ['14_temple_buddhist_hall.png','14 · Phật điện'],
    ['15_temple_pavilions.png','15 · Chùa đình'],
    ['16_pasture_sheep.png','16 · Đồng cỏ chăn cừu']
  ].map((x,i)=>Object.freeze({id:i+1,path:dir+x[0],label:x[1]}));
  const byPath=new Map(tiles.map(t=>[t.path,t]));
  const byDeco=new Map(tiles.map(t=>['home_hd_'+String(t.id).padStart(2,'0'),t]));
  if(g.WM)for(const [k,t] of byDeco)g.WM.DECOS.push({k,name:'Home HD · '+t.label});
  const groups={village:[1,2,3,4,5],city:[6,7,8,10],fortress:[9],sect:[11,12,13,14,15],farm:[16]};
  function hash(str){let h=2166136261;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),16777619)}return h>>>0}
  function select(p,assets){
    if(!p)return null;
    if(p.img)return byPath.get(p.img)||null; // never replace a custom place image
    if(assets&&assets['k_'+p.kind]&&assets['k_'+p.kind].src)return null;
    const group=groups[p.kind];if(!Array.isArray(group))return null;
    return tiles[group[hash(String(p.id||p.x+','+p.y))%group.length]-1];
  }
  function draw(ctx,im,x,y,z){
    if(!im||!Number.isFinite(z)||z<=0)return false;
    // y is CENTER of 64x32 diamond. Bottom tip = y+16*z.
    ctx.drawImage(im,x-32*z,y-80*z,64*z,96*z);return true;
  }
  g.MSLHome16=Object.freeze({tiles:Object.freeze(tiles),byPath:path=>byPath.get(path)||null,byDeco:key=>byDeco.get(key)||null,select,draw});
})(typeof window!=='undefined'?window:globalThis);
