/* Read-only World Map test using repository database and shared terrain renderer.
   Never imports game/account state or writes localStorage/database. */
(function(){
'use strict';
const $=id=>document.getElementById(id), D=window.MSLDesert27, A=VG.art, T=WM.tIndex;
const canvas=$('map'), ctx=canvas.getContext('2d'), stage=$('stage'), mini=$('mini'), mc=mini.getContext('2d');
const base=$('ground'), report=$('detail'), v={cw:1,ch:1,dpr:1,zoom:1,camx:0,camy:0,time:0};
let world=null, ground=null, manifest=null, desertImages={}, forestImages={}, forestImagesLow={}, forestHD=true, lookup=null, seed=0, enabled=true, legacy=false, scheduled=false, fitZoom=.03, overview=null, selected=null, points={}, assets={}, loaded=0, persistentDeco=new Map();
const countries=new Map(), placesByCell=new Map(), decoByCell=new Map();
const key=(x,y)=>y*world.w+x, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const project=(x,y)=>[v.cw/2+((x-y)*32-v.camx)*v.zoom,v.ch/2+((x+y)*16-v.camy)*v.zoom];
const inverse=(sx,sy)=>{let X=(sx-v.cw/2)/v.zoom+v.camx,Y=(sy-v.ch/2)/v.zoom+v.camy;return [(X/32+Y/16)/2,(Y/16-X/32)/2]};
const request=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;render()})}};
const path=(c,x,y,z)=>{c.beginPath();c.moveTo(x,y);c.lineTo(x+32*z,y+16*z);c.lineTo(x,y+32*z);c.lineTo(x-32*z,y+16*z);c.closePath()};
function cellName(x,y){let t=D.at(world,x,y);return WM.TERRAIN[t]?.name||'Ngoài bản đồ'}
function getJSON(path){return fetch(path,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(path+' · HTTP '+r.status);return r.json()})}
function image(src){return new Promise((resolve,reject)=>{let im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('Không tải được '+src));im.src=src})}
function deferredImage(src){
 if(!persistentDeco.has(src)){let im=new Image();persistentDeco.set(src,im);im.onload=request;im.src=src}
 let im=persistentDeco.get(src);return im.complete&&im.naturalWidth?im:null;
}
function buildLookup(){
 lookup=new Array(world.w*world.h);const counts={sand:0,coast:0,forest:0,mountain:0,road:0}, opts={sand:[],coast:[],forest:[],road:[]}, ids=new Set();
 let rawSand=0,nearRoad=0;
 for(let y=0;y<world.h;y++)for(let x=0;x<world.w;x++){
  const t=D.at(world,x,y);
  if(t===T.sand)rawSand++;
  if(t===T.road&&[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>D.at(world,x+a,y+b)===T.sand))nearRoad++;
  const s=D.choose(world,x,y,seed,T);lookup[key(x,y)]=s;
  if(s){counts[s.kind]++;ids.add(s.id);if(opts[s.kind])opts[s.kind].push([x,y]);}
 }
 // Pick actual representative cells in dense sand regions (stable, not fabricated).
 for(const kind of Object.keys(opts)){
  const arr=opts[kind];let best=null,score=-1;
  for(let i=0;i<arr.length;i+=Math.max(1,Math.floor(arr.length/850))){
   const [x,y]=arr[i];let n=0;
   for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){
    let t=D.at(world,x+dx,y+dy);
    if(t===T.sand)n+=1;
    if(kind==='coast'&&t===T.water)n+=.35;
    if(kind==='forest'&&t===T.forest)n+=.65;
    if(kind==='road'&&t===T.road)n+=2;
   }
   if(n>score){score=n;best=[x,y]}
  }
  points[kind]=best;
 }
 $('stats').textContent=world.w+' × '+world.h+' ô · '+rawSand.toLocaleString('vi-VN')+' cát · '+world.places.length+' địa điểm';
 report.textContent='Seed '+(seed>>>0)+' · '+ids.size+'/27 mẫu đang sử dụng theo địa hình · '+counts.road+'/'+nearRoad+' ô đường sát cát khớp hướng';
 window.MSLDesertTest={world,lookup,counts,ids:[...ids],rawSand,nearRoad,points,seed,loaded,enabled};
}
function resize(){
 const r=stage.getBoundingClientRect();v.cw=Math.max(1,Math.floor(r.width));v.ch=Math.max(1,Math.floor(r.height));v.dpr=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.round(v.cw*v.dpr);canvas.height=Math.round(v.ch*v.dpr);
 fitZoom=Math.min((v.cw-24)/((world?.w+world?.h||900)*32),(v.ch-24)/((world?.w+world?.h||900)*16));
 fitZoom=Math.max(.015,fitZoom);
 request();
}
function setZoom(z,sx=v.cw/2,sy=v.ch/2){
 const X=(sx-v.cw/2)/v.zoom+v.camx,Y=(sy-v.ch/2)/v.zoom+v.camy;
 v.zoom=clamp(z,fitZoom,4);v.camx=X-(sx-v.cw/2)/v.zoom;v.camy=Y-(sy-v.ch/2)/v.zoom;
 updateZoom();request();
}
function updateZoom(){$('zoomLabel').textContent=Math.round(v.zoom*100)+'%';$('zoom').value=100*Math.log(v.zoom/fitZoom)/Math.log(4/fitZoom)}
function focus(x,y,z){v.camx=(x-y)*32;v.camy=(x+y)*16+16;v.zoom=clamp(z,fitZoom,4);selected=null;updateZoom();request()}
function full(){focus(world.w/2,world.h/2,fitZoom)}
function go(kind){let p=points[kind];if(p)focus(p[0]+.5,p[1]+.5,kind==='road'?1.4:1.1)}
function visible(){
 const cs=[[0,0],[v.cw,0],[0,v.ch],[v.cw,v.ch]].map(p=>inverse(...p));
 return {x0:Math.max(0,Math.floor(Math.min(...cs.map(p=>p[0])))-5),x1:Math.min(world.w-1,Math.ceil(Math.max(...cs.map(p=>p[0])))+7),y0:Math.max(0,Math.floor(Math.min(...cs.map(p=>p[1])))-5),y1:Math.min(world.h-1,Math.ceil(Math.max(...cs.map(p=>p[1])))+7)};
}
function drawWholeMap(){
 const q=project(0,0), z=v.zoom;
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.setTransform(v.dpr*32*z,v.dpr*16*z,-v.dpr*32*z,v.dpr*16*z,v.dpr*q[0],v.dpr*q[1]);ctx.drawImage(overview,0,0);ctx.restore();
 for(const p of world.places){
  if(p.kind!=='capital'&&p.kind!=='city')continue;
  const [x,y]=project(p.x+.5,p.y+.5);ctx.fillStyle=countries.get(p.country)?.color||'#fff';ctx.beginPath();ctx.arc(x,y,p.kind==='capital'?4:2,0,Math.PI*2);ctx.fill();if(p.kind==='capital'){ctx.fillStyle='#f1e5bf';ctx.font='bold 11px system-ui';ctx.fillText(p.name,x+6,y-4)}
 }
}
function drawMini(){
 mc.clearRect(0,0,mini.width,mini.height);mc.drawImage(overview,0,0,mini.width,mini.height);
 mc.fillStyle='#fff';for(const p of world.places)if(p.kind==='capital'||p.kind==='city')mc.fillRect(p.x-1,p.y-1,2,2);
 const corners=[[0,0],[v.cw,0],[v.cw,v.ch],[0,v.ch]].map(p=>inverse(...p));
 mc.strokeStyle='#fff';mc.lineWidth=1.5;mc.beginPath();corners.forEach((p,i)=>i?mc.lineTo(...p):mc.moveTo(...p));mc.closePath();mc.stroke();
}
function paintBorders(r,z){
 ctx.lineJoin='round';ctx.lineCap='round';
 for(let y=r.y0;y<=r.y1;y++)for(let x=r.x0;x<=r.x1;x++){
  let o=world.owner[key(x,y)];if(!o||D.at(world,x,y)===T.water)continue;
  const [px,py]=project(x,y), hw=32*z,hh=16*z;
  const diff=(a,b)=>a>=0&&b>=0&&a<world.w&&b<world.h&&D.at(world,a,b)!==T.water&&world.owner[key(a,b)]!==o;
  const seg=[];if(diff(x,y-1))seg.push([px,py,px+hw,py+hh]);if(diff(x+1,y))seg.push([px+hw,py+hh,px,py+2*hh]);if(diff(x,y+1))seg.push([px,py+2*hh,px-hw,py+hh]);if(diff(x-1,y))seg.push([px-hw,py+hh,px,py]);
  if(!seg.length)continue;ctx.strokeStyle=countries.get(o)?.color||'#fff';ctx.lineWidth=Math.max(1.3,z*1.5);ctx.beginPath();seg.forEach(p=>{ctx.moveTo(p[0],p[1]);ctx.lineTo(p[2],p[3])});ctx.stroke();
 }
}
function drawScene(){
 const r=visible(),z=v.zoom;const obj=[],labels=[];
 // Depth-order by same x+y rule used by the game, original forest sprites retained.
 for(let s=r.x0+r.y0;s<=r.x1+r.y1;s++){
  for(let x=Math.max(r.x0,s-r.y1);x<=Math.min(r.x1,s-r.y0);x++){
   let y=s-x,[px,py]=project(x,y);if(px<-150*z||px>v.cw+150*z||py<-80*z||py>v.ch+130*z)continue;
   let i=key(x,y), t=world.tiles[i], sel=enabled&&lookup[i], deco=decoByCell.get(i), p=placesByCell.get(i);
   if(sel) D.draw(ctx,desertImages[sel.id],sel,px,py,z,legacy);
   if(t===T.forest){let im=(forestHD?forestImages:forestImagesLow)[1+D.hash(x,y,0)%12];if(im)ctx.drawImage(im,px-32*z,py+(32-96)*z,64*z,96*z)}
   if(deco&&!(t===T.forest&&['tree','pine'].includes(deco.t))){
    let asset=WMR.kitVar(deco.t==='peak'?'':('d_'+deco.t),x,y)||WMR.kitAsset('d_'+deco.t);
    let im=asset&&deferredImage(asset.src);
    if(im){let width=64*(asset.s||1)*z,height=width*im.naturalHeight/im.naturalWidth;obj.push({k:x+y+x*.001,deco,im,width,height,px,py,dy:(asset.dy||0)*z})}
    else if(A.DRAW[deco.t])obj.push({k:x+y+x*.001,deco,px,py});
   }
   if(p)obj.push({k:x+y+.2,p,px,py});
  }
 }
 if(enabled)paintBorders(r,z);
 obj.sort((a,b)=>a.k-b.k);
 for(const o of obj){const {px,py,p,deco}=o;
  if(p){let col=countries.get(p.country)?.color||'#7cbda7',zz=Math.max(z,.28);(A.KDRAW[p.kind]||A.KDRAW.other)(ctx,px,py+16*z,zz,col);if(z>=.45)labels.push({p,col,px,py:py+16*z-(p.kind==='capital'?56:34)*zz})}
  else if(o.im)ctx.drawImage(o.im,px-o.width/2,py+24*z-o.height+o.dy,o.width,o.height);
  else A.DRAW[deco.t]?.(ctx,px,py+16*z,z);
 }
 for(const l of labels)A.banner(ctx,l.px,l.py,l.p.name,l.col,Math.min(1.15,Math.max(.75,z)),false);
 if(selected){let [x,y]=project(selected.x,selected.y);path(ctx,x,y,z);ctx.strokeStyle='#ffdc8c';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#ffdc8c22';ctx.fill()}
}
function render(){
 if(!world||!overview)return;
 ctx.setTransform(v.dpr,0,0,v.dpr,0,0);ctx.clearRect(0,0,v.cw,v.ch);ctx.imageSmoothingEnabled=true;
 if(v.zoom<.16){base.style.visibility='hidden';drawWholeMap()}
 else {base.style.visibility='visible';ground.render(v);drawScene()}
 drawMini();
}
function inspect(sx,sy){let [x,y]=inverse(sx,sy);x=Math.floor(x);y=Math.floor(y);if(x<0||y<0||x>=world.w||y>=world.h)return;
 selected={x,y};let s=lookup[key(x,y)], info=s&&manifest.tiles.find(e=>e.id===s.id);
 $('tip').textContent='Ô ('+x+', '+y+') · '+cellName(x,y)+(enabled&&info?' · '+info.name+' #'+info.id:'')+' · '+(countries.get(world.owner[key(x,y)])?.name||'Vô chủ');request();
}
function wire(){
 $('full').onclick=full;for(const k of ['sand','coast','forest','road'])$(k).onclick=()=>go(k);
 $('random').onclick=()=>{seed=(seed+1)>>>0;buildLookup();if(window.MSLDesertTest)window.MSLDesertTest.enabled=enabled;request()};
 $('compare').onclick=()=>{enabled=!enabled;$('compare').classList.toggle('active',enabled);$('compare').textContent=enabled?'Asset mới':'Map gốc';$('compare').setAttribute('aria-pressed',String(enabled));window.MSLDesertTest.enabled=enabled;request()};
 $('forestHD').onclick=()=>{forestHD=!forestHD;$('forestHD').classList.toggle('active',forestHD);$('forestHD').setAttribute('aria-pressed',String(forestHD));$('forestHD').textContent=forestHD?'Rừng HD 256×384':'Rừng cũ 64×96';request()};
 $('elevation').onclick=()=>{legacy=!legacy;$('elevation').textContent=legacy?'Cao độ cũ':'Mặt phẳng mới';$('elevation').classList.toggle('active',!legacy);request()};
 $('zoom').oninput=e=>setZoom(fitZoom*Math.pow(4/fitZoom,+e.target.value/100));
 mini.onclick=e=>{let r=mini.getBoundingClientRect();focus((e.clientX-r.left)/r.width*world.w,(e.clientY-r.top)/r.height*world.h,Math.max(v.zoom,.8))};
 $('showGallery').onclick=()=>$('gallery').showModal();$('closeGallery').onclick=()=>$('gallery').close();
 canvas.addEventListener('wheel',e=>{e.preventDefault();let r=canvas.getBoundingClientRect();setZoom(v.zoom*Math.exp(-e.deltaY*.0014),e.clientX-r.left,e.clientY-r.top)},{passive:false});
 const pointers=new Map();let moved=false;
 function point(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
 function metrics(){let a=[...pointers.values()];return a.length===2?{x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2,d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)}:null}
 canvas.addEventListener('pointerdown',e=>{if(pointers.size===0)moved=false;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,point(e));if(pointers.size>1)moved=true});
 canvas.addEventListener('pointermove',e=>{const old=pointers.get(e.pointerId);if(!old)return;const p=point(e),a=metrics();pointers.set(e.pointerId,p);const b=metrics();
  if(a&&b&&a.d>0){moved=true;setZoom(v.zoom*b.d/a.d,a.x,a.y);v.camx-=(b.x-a.x)/v.zoom;v.camy-=(b.y-a.y)/v.zoom;request()}
  else if(pointers.size===1){let dx=p.x-old.x,dy=p.y-old.y;if(Math.abs(dx)+Math.abs(dy)>2)moved=true;v.camx-=dx/v.zoom;v.camy-=dy/v.zoom;request()}
 });
 function up(e){const p=point(e);if(pointers.size===1&&!moved&&e.type==='pointerup')inspect(p.x,p.y);pointers.delete(e.pointerId)}
 canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
 new ResizeObserver(resize).observe(stage);
}
async function boot(){
 try{
  const [json,art,m]=await Promise.all([getJSON('database/worldmap.json'),getJSON('database/worldmap-assets.json'),getJSON(D.PATH+'manifest.json')]);
  world=WM.fromJSON(json);manifest=m;assets=art.assets||{};seed=world.seed>>>0;
  for(const c of world.countries)countries.set(c.id,c);
  for(const p of world.places)placesByCell.set(key(p.x,p.y),p);
  for(const d of world.decos)decoByCell.set(key(d.x,d.y),d);
  const failed=[];
  await Promise.all([...manifest.tiles.map(e=>image(D.PATH+e.file).then(im=>{desertImages[e.id]=im;loaded++}).catch(e=>failed.push(e.message))),...Array.from({length:12},(_,i)=>image('assets/worldmap/forest-hd/'+String(i+1).padStart(2,'0')+'.png').then(im=>{if(im.naturalWidth!==256||im.naturalHeight!==384)throw Error('Forest HD '+(i+1)+' sai kích thước');forestImages[i+1]=im}).catch(e=>failed.push(e.message))),...Array.from({length:12},(_,i)=>image('assets/worldmap/forest/'+String(i+1).padStart(2,'0')+'.png').then(im=>forestImagesLow[i+1]=im).catch(e=>failed.push(e.message)))]);
  if(failed.length)throw new Error(failed.join('; '));
  for(const e of manifest.tiles)D.prepare(desertImages[e.id],e.id);
  ground=new WMR.Ground(base,{world,assets,force2d:true,quality:1});ground.set({grid:false,tint:false,borders:true,anim:false,cliffs:false});ground.onRedraw(request);
  overview=document.createElement('canvas');overview.width=world.w;overview.height=world.h;ground.drawOverview(overview.getContext('2d'),0,0,world.w,world.h);
  // Overview color only, no artwork at far zoom.
  buildLookup();const grid=$('gGrid');
  for(const e of manifest.tiles){const f=document.createElement('figure'),im=document.createElement('img'),cap=document.createElement('figcaption');im.src=D.PATH+e.file;im.alt=e.name;cap.textContent=e.id+'. '+e.name;f.append(im,cap);grid.append(f)}
  resize();wire();go('coast');$('loading').style.display='none';
 }catch(e){console.error(e);$('loading').textContent='Không thể tải bản test: '+e.message;$('err').textContent=e.message}
}
boot();
})();
