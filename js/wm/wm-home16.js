/* MSL Home HD V2 — place graphics only, not terrain codes.
 * Home footprints remain 1 cell at 64x32, canvas 64x96 at zoom 1. */
(function (g) {
  'use strict';
  const dir='assets/worldmap/home-hd/';
  const legacy=[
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
  ].map((x,i)=>Object.freeze({id:i+1,path:dir+x[0],label:x[1]}));
  const tiles=legacy.map((t,i)=>i<5?Object.freeze({...t,path:'assets/worldmap/terrain-v2/'+[23,21,26,25,24][i]+'.png',label:['Vườn quả','Làng ven hồ','Đồi sương','Song điện','Ruộng nước'][i]}):t);
  const byPath=new Map(tiles.map(t=>[t.path,t]));
  legacy.forEach((t,i)=>byPath.set(t.path,tiles[i]));
  const byDeco=new Map(tiles.map(t=>['home_hd_'+String(t.id).padStart(2,'0'),t]));
  if(g.WM)for(const [k,t] of byDeco)g.WM.DECOS.push({k,name:'Home HD · '+t.label});
  // A building is stored once at its southernmost cell (x,y).
  const buildings = new Map();
  ['Phủ hành chính','Thiên Cơ Các','Viện Mecha','Thương hội','Kho vật tư',
   'Khách điếm','Trạm năng lượng','Dược đường','Võ trường','Chợ giao dịch',
   null,'Tháp phòng thủ','Đền Cơ Giáp','Khu dân cư','Mỏ linh thạch'].forEach((name,i)=>{
    if(!name)return;
    const id=String(i+1).padStart(2,'0'), k='building_hd_'+id;
    const tile=Object.freeze({id:i+1,path:'assets/worldmap/building-hd/'+id+'.png',size:4});
    buildings.set(k,tile);
    byDeco.set(k,tile);
    if(g.WM)g.WM.DECOS.push({k,name:'4×4 · '+id+' '+name});
  });
  function fits(w,t,x,y,ignore){
    const size=buildings.has(t)?4:1;
    if(!w.inb(x,y)||!w.inb(x-size+1,y-size+1))return false;
    for(let j=y-size+1;j<=Math.min(y+3,w.h-1);j++){
      for(let i=x-size+1;i<=Math.min(x+3,w.w-1);i++){
        const d=w.decoAt(i,j),inside=i<=x&&j<=y;
        if(d&&d!==ignore&&(inside||buildings.has(d.t)))return false;
        if(size===4&&inside&&(w.terrainAt(i,j)!==g.WM.tIndex.grass||
          w.placeAt(i,j)||(w.spawn.x===i&&w.spawn.y===j)))return false;
      }
    }
    return true;
  }
  const groups={village:[1,2,3,4,5],city:[6,7,8,10],fortress:[9]};
  function hash(str){let h=2166136261;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),16777619)}return h>>>0}
  function select(p,assets){
    if(!p)return null;
    if(p.img)return byPath.get(p.img)||null; // never replace a custom place image
    if(assets&&assets['k_'+p.kind]&&assets['k_'+p.kind].src)return null;
    const group=groups[p.kind];if(!Array.isArray(group))return null;
    return tiles[group[hash(String(p.id||p.x+','+p.y))%group.length]-1];
  }
  function draw(ctx,im,x,y,z,tile){
    if(!im||!Number.isFinite(z)||z<=0)return false;
    // y is CENTER of 64x32 diamond. Bottom tip = y+16*z.
    if(tile&&tile.size===4){ctx.drawImage(im,x-128*z,y-368*z,256*z,384*z);return true;}
    ctx.drawImage(im,x-32*z,y-80*z,64*z,96*z);return true;
  }
  g.MSLHome16=Object.freeze({tiles:Object.freeze(tiles),byPath:path=>byPath.get(path)||null,byDeco:key=>byDeco.get(key)||null,select,draw,fits,isBuilding:k=>buildings.has(k)});
})(typeof window!=='undefined'?window:globalThis);
