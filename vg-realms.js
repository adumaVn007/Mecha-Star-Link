/* vg-realms.js — 20 bí cảnh theo chủ đề (database/realm-themes.json): địa hình, vật trang trí, hiệu ứng môi trường. Không có quái. */
(function(g){var VG=g.VG=g.VG||{},M=VG.realms={list:[],cur:null};
M.get=function(id){return M.list.filter(function(t){return t.id===id})[0]||null};
M.slot=function(t,now){var c=Math.max(1,+t.cycleHours||20)*36e5,o=(+t.offsetMin||0)*6e4,st=Math.floor((now-o)/c)*c+o,end=st+Math.min(c,Math.max(1,+t.openMin||60)*6e4);return{open:now<end,st:st,end:end,next:st+c}};
M.load=function(){return fetch('database/realm-themes.json?t='+Date.now()).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){M.list=j.realms||[];}).catch(function(e){console.warn('realm-themes',e)})};
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function noise(R,W,k){var N=Math.ceil(W/k)+2,G=[],i;for(i=0;i<N*N;i++)G.push(R());return function(x,y){var fx=x/k,fy=y/k,a=fx|0,b=fy|0,u=fx-a,v=fy-b,p=G[b*N+a],q=G[b*N+a+1],r=G[(b+1)*N+a],s=G[(b+1)*N+a+1];return p+(q-p)*u+(r-p)*v+(p-q-r+s)*u*v}}
/* Mỗi bố cục trả khóa địa hình cho ô. o: dx,dy,d (tính từ tâm, chuẩn hóa 0..1), a góc, n,m nhiễu */
var L={
 sea:function(o){return o.d<.2?'road':o.n>.68?'herb':o.m>.66?'water':Math.abs(o.dx)<.05||Math.abs(o.dy)<.05?'road':'sand'},
 space:function(o){return o.d<.18||(o.n>.52&&o.d<.95)?(o.m>.7?'rock':'grass'):Math.abs(o.dy-o.dx*.4)<.04?'road':'water'},
 tomb:function(o){var q=Math.max(Math.abs(o.dx),Math.abs(o.dy)),gate=Math.abs(o.dx)<.09||Math.abs(o.dy)<.09;return gate?'road':(Math.abs(q-.38)<.03||Math.abs(q-.72)<.03)?'wall':q<.2?'ruin':o.n>.7?'ruin':'sand'},
 fort:function(o){var q=Math.max(Math.abs(o.dx),Math.abs(o.dy)),gate=Math.abs(o.dx)<.07||Math.abs(o.dy)<.07;return q<.14?'ruin':gate?'road':(Math.abs(q-.3)<.03||Math.abs(q-.55)<.03||Math.abs(q-.82)<.03)?'wall':o.n>.66?'rock':'grass'},
 bagua:function(o){var k=((o.a+Math.PI)/(Math.PI/4))%1,ring=Math.floor(o.d*9);return o.d<.16?'ruin':k<.1?'road':ring%2?(((o.a*4+ring*1.7)%6+6)%6<1.1?'road':'wall'):'grass'},
 battle:function(o){return Math.abs(o.dy+Math.sin(o.dx*5)*.12)<.06?'swamp':o.n>.7?'ruin':o.m>.68?'rock':Math.abs(o.dx)<.05?'road':o.m<.3?'sand':'grass'},
 volcano:function(o){return o.d<.17?'water':o.d<.24?'sand':Math.abs(Math.sin(o.a*3+o.n*3))<.16&&o.d<.95?'water':o.n>.66?'rock':'grass'},
 forest:function(o){return o.d<.16?'herb':Math.abs(o.dx-Math.sin(o.dy*6)*.18)<.05?'road':o.n>.45?'forest':o.m>.72?'water':'grass'},
 cave:function(o){return o.d<.15?'road':o.n>.62||o.d>.92?'rock':o.m>.72?'swamp':'grass'},
 ice:function(o){return o.d<.17?'ruin':o.m>.68?'water':o.n>.68?'rock':o.n<.3?'road':'snow'},
 vortex:function(o){var s=((o.a/(Math.PI*2)+o.d*2.2)%.5+.5)%.5;return o.d<.13?'ruin':s<.17?(o.n>.7?'rock':'sand'):'water'},
 arena:function(o){return o.d<.22?'ruin':Math.abs(o.d-.62)<.07?'road':o.d>.9?'water':Math.abs(Math.sin(o.a*6))<.12?'road':'grass'}};
M.terrain=function(id,seed){var t=M.get(id),W=t.size,R=rng(seed),n=noise(R,W,4),m=noise(R,W,6),ter=new Array(W*W),dec={},c=(W-1)/2,x,y;
 for(y=0;y<W;y++)for(x=0;x<W;x++){var dx=(x-c)/c,dy=(y-c)/c,k=L[t.layout]({dx:dx,dy:dy,d:Math.sqrt(dx*dx+dy*dy),a:Math.atan2(dy,dx),n:n(x,y),m:m(x,y)});
  if(x<1||y<1||x>W-2||y>W-2)k=t.edge||'rock';ter[y*W+x]=k;
  t.decos.some(function(d){if(d[1]===k&&R()<d[2]){dec[x*1000+y]=d[0];return true}return false})}
 var h=Math.round(c);dec[h*1000+h]=t.center;
 if(t.layout==='arena')for(var i=0;i<12;i++){var q=i*Math.PI/6;dec[Math.round(c+Math.cos(q)*c*.62)*1000+Math.round(c+Math.sin(q)*c*.62)]='statue'}
 var sy=W-4;while(sy>h+2&&(ter[sy*W+h]==='water'||ter[sy*W+h]==='wall'))sy--;
 return{ter:ter,dec:dec,start:{x:h,y:sy}}};
/* ===== Vật trang trí riêng ===== */
function P(c,x,y,z,p,f){c.beginPath();for(var i=0;i<p.length;i+=2)c[i?'lineTo':'moveTo'](x+p[i]*z,y+p[i+1]*z);c.closePath();c.fillStyle=f;c.fill()}
function E(c,x,y,rx,ry,f){c.beginPath();c.ellipse(x,y,rx,ry,0,0,7);c.fillStyle=f;c.fill()}
function S(c,x,y,z,p,col,w){c.beginPath();for(var i=0;i<p.length;i+=2)c[i?'lineTo':'moveTo'](x+p[i]*z,y+p[i+1]*z);c.strokeStyle=col;c.lineWidth=w*z;c.lineCap='round';c.stroke()}
function glow(c,x,y,r,col){var q=c.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,col+'bb');q.addColorStop(1,col+'00');E(c,x,y,r,r,q)}
var D={
 coral:function(c,x,y,z){S(c,x,y,z,[0,0,0,-12,-6,-20],'#e86a78',3);S(c,x,y,z,[0,-10,7,-18,6,-24],'#f08a6a',2.5);S(c,x,y,z,[7,0,9,-9],'#b46ac8',2.5)},
 statue:function(c,x,y,z){P(c,x,y,z,[-8,0,-6,-6,6,-6,8,0,0,4],'#6d6a60');P(c,x,y,z,[-5,-6,-7,-20,0,-23,7,-20,5,-6],'#98937f');E(c,x,y-27*z,4*z,4.5*z,'#aaa48e');S(c,x,y,z,[8,-4,8,-34],'#c9b470',1.6)},
 sword:function(c,x,y,z){E(c,x,y,6*z,3*z,'#0005');P(c,x,y,z,[-2,-1,-2.5,-20,2.5,-20,2,-1,0,2],'#cfd8dc');S(c,x,y,z,[-6,-20,6,-20],'#c9a24a',2.5);S(c,x,y,z,[0,-21,0,-28],'#6a3a28',3)},
 flame:function(c,x,y,z){glow(c,x,y-8*z,18*z,'#ff7a30');var f=Math.sin(Date.now()/120+x)*2;P(c,x,y,z,[-6,0,-4,-9,f,-20,4,-9,6,0,0,3],'#ff6a22');P(c,x,y,z,[-3,0,f/2,-11,3,0],'#ffd44a')},
 bone:function(c,x,y,z){S(c,x,y,z,[-9,1,8,-5],'#d9d2bc',2.5);S(c,x,y,z,[-4,-1,-6,-9,0,-13],'#d9d2bc',1.8);E(c,x+6*z,y,4*z,3.5*z,'#e6dfc8')},
 mushroom:function(c,x,y,z){glow(c,x,y-10*z,15*z,'#9a6aff');S(c,x,y,z,[0,0,0,-10],'#cfc4e8',3);E(c,x,y-12*z,8*z,4.5*z,'#7a4ad0')},
 flower:function(c,x,y,z){S(c,x,y,z,[0,2,-4,-6,3,-13],'#3f7a3a',2.5);for(var i=0;i<5;i++)E(c,x+(3+Math.cos(i*1.26)*4)*z,y+(-14+Math.sin(i*1.26)*3)*z,3*z,2.4*z,'#e0569a');E(c,x+3*z,y-14*z,2*z,2*z,'#ffe070')},
 icespike:function(c,x,y,z){P(c,x,y,z,[-7,1,-3,-24,1,2],'#8fc8e8');P(c,x,y,z,[-1,2,4,-32,8,0],'#d8f2ff')},
 gear:function(c,x,y,z){var a=Date.now()/1500,i;for(i=0;i<8;i++){var q=a+i*.785;S(c,x,y-9*z,z,[Math.cos(q)*6,Math.sin(q)*6,Math.cos(q)*11,Math.sin(q)*11],'#b9954e',3.5)}E(c,x,y-9*z,8*z,8*z,'#a07c3c');E(c,x,y-9*z,3*z,3*z,'#2b2418')},
 obelisk:function(c,x,y,z){E(c,x,y,8*z,4*z,'#0005');P(c,x,y,z,[-5,0,-3,-30,0,-36,0,3],'#4a4660');P(c,x,y,z,[5,0,3,-30,0,-36,0,3],'#6a6688');glow(c,x,y-20*z,9*z,'#8fe3ff')},
 cannon:function(c,x,y,z){E(c,x,y,10*z,5*z,'#3c4044');E(c,x,y-7*z,7*z,6*z,'#70767c');S(c,x,y,z,[0,-9,14,-17],'#9aa0a6',4);E(c,x+14*z,y-17*z,2*z,2*z,'#ff8a40')},
 anvil:function(c,x,y,z){glow(c,x,y-5*z,14*z,'#ff9a40');P(c,x,y,z,[-4,2,-3,-6,3,-6,4,2],'#2c2c30');P(c,x,y,z,[-11,-11,9,-11,6,-6,-5,-6],'#5a5c64')},
 blood:function(c,x,y,z){glow(c,x,y-3*z,12*z,'#ff2030');E(c,x,y,10*z,4.5*z,'#7a0c18')},
 star:function(c,x,y,z){var b=Math.sin(Date.now()/600+x)*3*z;E(c,x,y,7*z,3*z,'#0004');P(c,x,y-14*z+b,z,[-10,0,-3,-9,7,-6,11,1,2,9],'#565a78');P(c,x,y-14*z+b,z,[-3,-9,7,-6,2,1],'#8288b0')},
 moon:function(c,x,y,z){glow(c,x,y-60*z,45*z,'#ff3040');E(c,x,y-60*z,17*z,17*z,'#d8323c');E(c,x-5*z,y-64*z,5*z,5*z,'#a81c2a')},
 turtle:function(c,x,y,z){E(c,x,y,24*z,11*z,'#0006');E(c,x,y-12*z,22*z,15*z,'#5d6a58');P(c,x,y-14*z,z,[-10,0,-4,-14,6,-12,10,0],'#7d8a72');E(c,x+24*z,y-6*z,6*z,5*z,'#6a7660')},
 gate:function(c,x,y,z){var p=Math.sin(Date.now()/300)*2;glow(c,x,y-24*z,36*z,'#8fe3ff');S(c,x,y,z,[-16,0,-13,-34,0,-44,13,-34,16,0],'#c9a24a',4);E(c,x,y-20*z,(8+p)*z,(17+p)*z,'#8fe3ff88')},
 bigtree:function(c,x,y,z){E(c,x,y,20*z,9*z,'#0006');P(c,x,y,z,[-9,3,-4,-30,4,-30,9,3],'#4a3420');[[0,-42,22],[-16,-32,14],[16,-32,14]].forEach(function(a){E(c,x+a[0]*z,y+a[1]*z,a[2]*z,a[2]*.75*z,'#2f7040')});glow(c,x,y-40*z,20*z,'#b0ff80')},
 pylon:function(c,x,y,z){S(c,x,y,z,[-6,2,0,-34,6,2],'#8a9098',2.5);glow(c,x,y-36*z,13*z,'#70b0ff');E(c,x,y-36*z,4*z,4*z,'#d8ecff')}};
if(VG.art)for(var k in D)VG.art.DRAW[k]=D[k];
/* ===== Hiệu ứng khí quyển (lớp canvas riêng, không chặn cảm ứng) ===== */
var cv,cx,ps=[],raf=0,last=0;
var FX={bubble:['#bfefff',-.5,.1,45],ember:['#ff9a40',-.8,.2,55],wind:['#c8ffe8',0,4,35],snow:['#ffffff',.9,.4,90],rain:['#a8c8ff',9,1,80],spore:['#c8ff90',-.25,.2,45],mist:['#b0a0d8',0,.3,22],sand:['#f0d490',.4,3,70],star:['#ffffff',.05,0,80],spark:['#ffd060',-1.4,.6,35],dust:['#d8c8a0',.15,.6,40],blood:['#ff5060',-.4,.2,40],code:['#70f0ff',1.2,0,45]};
M.fx=function(t){cancelAnimationFrame(raf);M.cur=t;if(!t){if(cv)cv.style.display='none';return}
 if(!cv){cv=document.createElement('canvas');cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2';document.getElementById('map').after(cv);cx=cv.getContext('2d')}
 cv.style.display='block';var f=FX[t.fx]||FX.dust;ps=[];for(var i=0;i<f[3];i++)ps.push([Math.random(),Math.random(),Math.random()]);
 (function loop(now){raf=requestAnimationFrame(loop);if(document.hidden||now-last<40)return;last=now;var W=cv.clientWidth,H=cv.clientHeight;if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  cx.clearRect(0,0,W,H);var q=cx.createRadialGradient(W/2,H/2,Math.min(W,H)*.25,W/2,H/2,Math.max(W,H)*.72);q.addColorStop(0,t.tint+'00');q.addColorStop(1,t.tint+'b0');cx.fillStyle=q;cx.fillRect(0,0,W,H);
  cx.fillStyle=cx.strokeStyle=f[0];ps.forEach(function(p){var s=1+p[2]*2;p[0]=(p[0]+(f[2]*(t.fx==='wind'||t.fx==='sand'?1+p[2]:Math.sin(now/900+p[2]*9)))/W+1)%1;p[1]=(p[1]+f[1]*(.6+p[2])/H+1)%1;var X=p[0]*W,Y=p[1]*H;cx.globalAlpha=t.fx==='star'?.3+.7*Math.abs(Math.sin(now/700+p[2]*20)):t.fx==='mist'?.07:.65;
   if(t.fx==='wind'||t.fx==='sand'||t.fx==='rain'){cx.lineWidth=1;cx.beginPath();cx.moveTo(X,Y);cx.lineTo(X-(t.fx==='rain'?2:14*s),Y-(t.fx==='rain'?12:0));cx.stroke()}else{cx.beginPath();cx.arc(X,Y,t.fx==='mist'?30+40*p[2]:s,0,7);cx.fill()}});
  cx.globalAlpha=1;if(t.fx==='rain'&&now%2600<90){cx.fillStyle='#dce8ff55';cx.fillRect(0,0,W,H)}})(0)};
})(window);
