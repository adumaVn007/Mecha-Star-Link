// NOVALITH · MSL / Battle pixel effects. Coordinates in BattleUI stage pixels.
(function(){
'use strict';
const tau=2*Math.PI,cos=Math.cos,sin=Math.sin,cl=x=>Math.min(1,Math.max(0,x)),mix=(a,b,t)=>a+(b-a)*t;
const palette='ffa729 b243ff ffc649 28eaff ff8525 26ffcf ff389d b8ff27 639dff ff3936 2effa3 bf44ff ffb72f 6cdfff ff366a 8eff67 9368ff ff7421 19ffb0 ff43b8 d2ff39 48acff ff5c6c 47ff69 af4eff ffb332 37f5ed ff399b c3ff19 405bff ffc7b9 39ff84 c45dff ffe524 3ab2ff ff2152 8eff46 c58cff ffb582 42ffef f12dea c8ff26 789fff ff3039 b2ff38 558aff ff757a 1cff6d b841ff b556ff'.split(' ');
function key(id){
 const m=/^(SUP|PAS|WPN_HAM|ELM|SPC)_(\d{3})$/.exec(id);if(!m)return -1;
 let n=+m[2];switch(m[1]){
 case 'SUP':return n>=1&&n<=34?n+9:-1;
 case 'PAS':return n>=1&&n<=5?n+43:-1;
 case 'WPN_HAM':return n>=4&&n<=12?n-3:-1;
 case 'ELM':return n===1?0:-1;
 case 'SPC':return n===32?49:-1}
}
// 00  ELM_001 · Cộng Hưởng Nguyên Tố
// 01  WPN_HAM_004 · Quét Sóng Xung Kích
// 02  WPN_HAM_005 · Tích Tụ Động Năng
// 03  WPN_HAM_006 · Thiết Ý Công Phá
// 04  WPN_HAM_007 · Búa Tạ Thiên Nhiên
// 05  WPN_HAM_008 · Quyền Búa Giáng Hạ
// 06  WPN_HAM_009 · San Phẳng Địa Hình
// 07  WPN_HAM_010 · Búa Tạ Ngàn Tấn
// 08  WPN_HAM_011 · Thế Thủ Thiết Bích
// 09  WPN_HAM_012 · Đập Rơi Mục Tiêu
// 10  SUP_001 · Hồi Phục Nano
// 11  SUP_002 · Xung Sửa Chữa Diện Rộng
// 12  SUP_003 · Dẫn Truyền Năng Lượng
// 13  SUP_004 · Mệnh Lệnh Tác Chiến
// 14  SUP_005 · Củng Cố Phòng Tuyến
// 15  SUP_006 · Thanh Lọc Hệ Thống
// 16  SUP_007 · Phóng Chiếu Lá Chắn
// 17  SUP_008 · Ăn Mòn Giáp Trụ
// 18  SUP_009 · Vi-rút Làm Suy Yếu
// 19  SUP_010 · Tiêm Kích Thích Tố
// 20  SUP_011 · Đèn Hiệu Khiêu Khích
// 21  SUP_012 · Hút Năng Lượng
// 22  SUP_013 · Trường Tái Tạo
// 23  SUP_014 · Ma Trận Giải Trừ
// 24  SUP_015 · Liên Kết Hộ Vệ
// 25  SUP_016 · Xung Câm Lặng
// 26  SUP_017 · Nạp Lại Chiến Thuật
// 27  SUP_018 · Tiếng Gầm Uy Hiếp
// 28  SUP_019 · Luồng Gió Thuận Chiều
// 29  SUP_020 · Đảo Ngược Không Gian
// 30  SUP_021 · Sương Mù Trung Hòa
// 31  SUP_022 · Tiếp Sức Đồng Đội
// 32  SUP_023 · Ma Trận Bảo Hộ Toàn Diện
// 33  SUP_024 · Vòng Lặp Cưỡng Bức
// 34  SUP_025 · Cân Bằng Tổn Thất
// 35  SUP_026 · Sóng Âm Chói Tai
// 36  SUP_027 · Giao Thức Nghi Binh Cảm Xúc
// 37  SUP_028 · Đèn Hiệu Cầu Nguyện
// 38  SUP_029 · Làn Sương Phục Hồi
// 39  SUP_030 · Đèn Dẫn Hỏa Lực
// 40  SUP_031 · Đánh Cắp Cường Hóa
// 41  SUP_032 · Xung Hồi Phục Tập Trung
// 42  SUP_033 · Hoán Đổi Công Suất
// 43  SUP_034 · Hoán Đổi Phòng Ngự
// 44  PAS_001 · Khung Giáp Khổng Lồ
// 45  PAS_002 · Ép Xung Thần Kinh
// 46  PAS_003 · Phản Xạ Thủy Lực
// 47  PAS_004 · Độ Chuẩn Xác Chết Người
// 48  PAS_005 · Khuếch Đại Năng Lượng
// 49  SPC_032 · Thánh Kiếm Cự Thú
function draw(c,id,t,P,E,party=[P],element='',release=false){
 const k=key(id);if(k<0)return;
 const [x,y]=P,[X,Y]=E,M=(x+X)/2,N=(y+Y)/2;
 const a=t*tau,b=sin(t*Math.PI),h=cl((t-.36)/.64),r=cl(t/.36),q=1-(1-r)**3;
 const W='#fffde6',D='#10152e',R='#ff4666',B='#57dcff',G='#6bffaf',O='#ffd065';
 const C=k===0?({fire:R,water:B,grass:G,ice:'#c4ffff',electric:O,dark:'#bb73ff',light:W,ground:'#eba45e',steel:'#bfccff',radiation:'#baff42',plasma:'#ff84da',void:'#996dff'}[String(element).toLowerCase()]||'#ffc93a'):'#'+palette[k];
 const repeat=(n,f)=>{for(let i=0;i<n;i++)f(i,i/n)};
 // Local pixel art primitives. All moving details are deterministic for frame stepping.
 const A='#ffdd88',ink='#080c20',pi=Math.PI,abs=Math.abs;
 const rng=i=>{let s=sin(19.46*i+8.21*k+1)*7345.8;return s-Math.floor(s)};
 const ramp=(l,j,p=t)=>cl((p-l)/(j-l)),out=p=>1-(1-cl(p))**3,fade=(l,j)=>ramp(l,l+.08)*(1-ramp(j-.14,j));
 const wind=out(ramp(0,.31)),strike=ramp(.23,.43)**2,hit=ramp(.43,1),lift=out(hit),pulse=sin(pi*hit);
 function layer(alpha,fn){if(alpha<=0)return;c.save();c.globalAlpha*=cl(alpha);fn();c.restore()}
 function at(u,v,j,s,fn,sy=s){c.save();c.translate(u,v);c.rotate(j);c.scale(s,sy);fn();c.restore()}
 function paint(col,pts,w=0){
  c.beginPath();c.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  if(w){c.strokeStyle=col;c.lineWidth=w;c.stroke()}else{c.closePath();c.fillStyle=col;c.fill()}
 }
 const pack=(col,...pts)=>paint(col,pts),path=(col,w,...pts)=>paint(col,pts,w);
 function box(u,v,w,l,col=C){c.fillStyle=col;c.fillRect(Math.round(u-w/2),Math.round(v-l/2),Math.ceil(w),Math.ceil(l))}
 function glow(u,v,z,col=C,d=1,alpha=.8){
  if(z<1)return;
  at(u,v,0,1,()=>{let g=c.createRadialGradient(0,0,0,0,0,z);g.addColorStop(0,col+'ef');g.addColorStop(.32,col+'88');g.addColorStop(1,col+'00');c.globalCompositeOperation='lighter';c.globalAlpha*=alpha;box(0,0,z*2,z*2,g)},d)
 }
 function gem(u,v,z,col=C,d=1){pack(col,u,v-z*d,u+z,v,u,v+z*d,u-z,v);pack(W,u,v-z*d,u,v,u-z,v)}
 function flare(u,v,z,col=C,d=.95){
  if(z<1)return;glow(u,v,Math.min(68,z*2.35),col,1,.7);
  at(u,v,0,z,()=>{for(let j of [0,pi/2])at(0,0,j,1,()=>{pack(col,0,-1,.16,0,0,1,-.16,0);pack(W,0,-.86,.07,0,0,.86,-.07,0)});
  gem(0,0,.23,W)},z*d)
 }
 function circle(u,v,z,d=1,col=C,w=2,j=0,len=tau){
  if(z<=0)return;c.beginPath();c.ellipse(u,v,z,z*d,0,j,j+len);c.strokeStyle=col;c.lineWidth=w;c.stroke()
 }
 function ngon(u,v,z,n,j,col=C,w=2,d=1){
  let pts=[];repeat(n+1,(i)=>pts.push(u+z*cos(j+i*tau/n),v+d*z*sin(j+i*tau/n)));paint(col,pts,w)
 }
 function mirror(fn){for(let f of [-1,1])at(0,0,0,f,fn,1)}
 function ribbon(fn,width,col=C,shine=true,n=22){
  const pts=[],tail=[];
  repeat(n+1,(i)=>{let p=i/n,[u,v]=fn(p),[l,m]=fn(p+.001),j=Math.atan2(m-v,l-u)+pi/2,s=width*sin(p*pi)**.7;pts.push(u+s*cos(j),v+s*sin(j));tail.unshift(u-s*cos(j),v-s*sin(j))});
  paint(col,pts.concat(tail));if(shine)paint(W,pts,Math.min(width*.5,2.3))
 }
 function sweep(u,v,z,j,len,w,col=C,d=1){
  ribbon(p=>[u+z*cos(j+p*len),v+z*d*sin(j+p*len)],w,col)
 }
 function bolt(u,v,l,m,col=C,amp=9,seed=0){
  const pts=[u,v];repeat(8,i=>{let p=(i+1)/9,z=2*amp*(rng(i+seed+Math.floor(t*21))-.5);pts.push(mix(u,l,p)+z*sin(i),mix(v,m,p)+z*cos(i))});pts.push(l,m);
  paint(col+'65',pts,7);paint(col,pts,3.5);paint(W,pts,1.3)
 }
 function burst(u,v,p,col=C,z=112){
  if(p<=0||p>=1)return;
  layer(1-p,()=>{glow(u,v,97*(1-p),col,.8,.58);
   flare(u,v,145*(1-p)**5,col,.45);
   repeat(44,i=>{let j=i*2.4,l=z*(.36+rng(i)*.94),f=p**.45,d=f*(.5+.5*p),w=(1-p)*(1+4*rng(i+7)),U=u+cos(j)*l*f,V=v+sin(j)*l*f+48*p*p;
    pack(i%3?col:W,u+cos(j)*l*d,v+sin(j)*l*d+38*p*p,U-w*sin(j),V+w*cos(j),U+cos(j)*5,V+sin(j)*5,U+w*sin(j),V-w*cos(j));
    if(i%9===0)flare(U,V,w*2,col)
   })
  })
 }
 // Vụ nổ nguyên tố (theo video mẫu ELM_001): lõi sáng, vòng tròn, sét tỏa 6 hướng, hai lớp mảnh tinh thể bắn ra, vài tia dài.
 function nova(u,v,p,col=C,z=1){
  if(p<=0||p>=1)return;
  const o=out(p*1.9);
  layer(1-ramp(.42,1,p),()=>{
   glow(u,v+60*z,125*z*o,col,.26,.75);glow(u,v,(128-26*p)*z,col,1,.9);glow(u,v,(80-30*p)*z,'#ffe9b0',1,.62);glow(u,v,(52-24*p)*z,W,1,1-p*.5);
   circle(u,v,61*z*o,.95,col,3);circle(u,v,61*z*o+3,.95,W,1.2);
   repeat(6,i=>{let j=-pi/2+i*tau/6+.25*sin(i*5),l=(74+30*rng(i+2))*z*o,cj=cos(j),sj=sin(j)*.96;
    path(W,4.5*(1-p),u,v,u+l*.42*cj,v+l*.42*sj);bolt(u+8*cj,v+8*sj,u+l*cj,v+l*sj,col,9,i*7)});
   repeat(5,i=>{let j=i*2.61+.5,l=(118+44*rng(i+11))*z*o;path(i%2?W:col,1.6,u+cos(j)*l*.62,v+sin(j)*l*.6,u+cos(j)*l,v+sin(j)*l*.96)});
   repeat(44,i=>{
    let far=i%2,j=i*2.4+.35*rng(i),l=((far?76+44*rng(i+4):48+20*rng(i+4))*(.3+.7*o)+30*p*p)*z,m=(far?12+10*rng(i+9):8+6*rng(i+9))*z*(1-.45*p),w=m*.24,cj=cos(j),sj=sin(j)*.96;
    pack(i%5?col:W,u+cj*(l-m),v+sj*(l-m),u+cj*(l+m*.35)-sj*w,v+sj*(l+m*.35)+cj*w,u+cj*(l+m),v+sj*(l+m),u+cj*(l+m*.35)+sj*w,v+sj*(l+m*.35)-cj*w)})
  });
  layer(1-p*3.4,()=>flare(u,v,92*z*(1-p),col,.85))
 }
 function dust(u,v,z,col=C,dir=-1,n=30){
  repeat(n,i=>{let p=(rng(i)+t*(.6+rng(i+3)))%1,m=u+(rng(2*i)-.5)*z*2+9*sin(a+i),l=v+dir*z*(p*1.75-.72),f=sin(pi*p);
   if(i%6===0)flare(m,l,6*f,col);else box(m,l,2.4*f,(2+6*rng(i+7))*f,i%3?col:W)
  })
 }
 function seal(u,v,z,col=C,d=.3,spin=a*.38){
  if(z<2)return;glow(u,v,z*1.35,col,d,.62);
  at(u,v,0,1,()=>{
   circle(0,0,z,1,col,3);circle(0,0,z-5,1,W,1.4);circle(0,0,z*.68,1,col,2);
   ngon(0,0,z*.88,3,spin,col,2);ngon(0,0,z*.88,3,spin+pi,col,2);
   repeat(36,(i,p)=>{let j=p*tau-spin;at(z*.92*cos(j),z*.92*sin(j),j,1,()=>{if(i%6===0)gem(0,0,7,W);else box(0,0,5,2,col)})});
  },d)
 }
 function chevron(u,v,z,col=C,j=0){
  at(u,v,j,z/20,()=>{pack(ink,-24,9,0,-9,24,9,15,13,0,6,-15,13);pack(col,-22,7,0,-10,22,7,14,10,0,2,-14,10);path(W,2,-21,7,0,-10,21,7)})
 }
 function stat(u,v,col=C,down=false){
  repeat(3,i=>{let f=(t*1.6+i*.3)%1;layer(sin(f*pi),()=>chevron(u,v+(down?1:-1)*(f*63-30),17,col,down?pi:0))})
 }
 function cross(u,v,z,col=C){
  at(u,v,0,z/12,()=>{glow(0,0,26,col);for(let j of [0,pi/2])at(0,0,j,1,()=>{box(0,0,11,27,col);box(0,0,5,22,W)})})
 }
 function scope(u,v,z,col=C,j=a*.42){
  circle(u,v,z*.79,1,col,1.3);
  repeat(4,i=>{let l=i*pi/2+j;circle(u,v,z,1,ink,7,l+.2,1.15);circle(u,v,z,1,col,4,l+.2,1.15);
   at(u,v,l,1,()=>{pack(col,z-17,0,z+6,-5,z+6,5);box(z+7,0,8,2,W)})});flare(u,v,12,col)
 }
 function shield(u,v,z,col=C,split=0){
  if(z<1)return;glow(u,v,z*1.3,col,.93,.54);
  for(let f of [-1,1])at(u+f*split,v+split*.28,f*split*.011,z*f/50,()=>{
   pack(ink+'ce',0,-53,45,-35,38,9,28,28,0,53);
   pack(col,0,-51,43,-34,36,8,26,26,0,50);
   pack(D,0,-43,37,-30,29,9,21,22,0,41);
   pack(col+'80',0,-40,31,-27,17,13,0,34);
   path(W,2,0,-50,43,-34,36,6);path(col,4,5,-22,22,-17,14,6,6,14);
   pack(W,31,-29,17,-17,23,-5);gem(35,-29,4,col)
  },z/50);
  if(!split){gem(u,v,z*.29,col,1.55);flare(u,v,z*.27,col)}
 }
 function sword(u,v,j,z,col=C){
  at(u,v,j,z,()=>{
   box(0,26,10,44,ink);box(0,26,5,44,A);repeat(5,i=>box(0,15+i*6,8,3,D));gem(0,48,7,col,1.5);
   pack(ink,-16,0,-19,-36,-13,-102,0,-148,13,-102,19,-36,16,0);
   mirror(()=>{
    pack(col,0,-142,12,-100,17,-40,14,-3,0,3);
    pack(W,0,-142,12,-100,17,-40,14,-12,11,-46,9,-98);
    pack('#473478',0,-117,8,-53,0,-21);
    pack(A,0,4,13,-12,35,-13,50,-35,42,-4,24,5,12,6,0,17);
    pack(D,5,3,17,-7,36,-8,27,0,14,2);
    pack(col,8,0,24,-4,13,0);
    path(W,2,10,-10,34,-13,49,-33)
   });
   gem(0,-78,4,W,8);repeat(3,i=>gem(0,-20-i*9,3,W,1.3));gem(0,0,13,ink);gem(0,0,9,col);flare(0,0,14,col)
  })
 }
 function flow(U,V,J,L,p,arc,col=C,kind=0){
  if(p<0||p>1.3)return;
  const pos=f=>[mix(U,J,f),mix(V,L,f)-sin(f*pi)*arc];
  const tip=cl(p),base=cl(p-.45);
  if(tip>base){
   ribbon(f=>pos(mix(base,tip,f)),6,col);
   repeat(2,i=>ribbon(f=>{let [u,v]=pos(mix(base,tip,f));return [u,v+sin(f*pi)*sin(7*f+a+i*pi)*12]},1.5,col,false));
   repeat(12,i=>{let [u,v]=pos(mix(base,tip,rng(i)));box(u,v+22*(rng(i+3)-.5),3,3,i%3?col:W)})
  }
  const [u,v]=pos(tip);glow(u,v,35,col);
  if(kind===1)shield(u,v,23,col);else if(kind===2)sword(u,v,.72,.32,col);else flare(u,v,13,col)
 }
 function clock(u,v,z,col=C){
  at(u,v,0,z/42,()=>{
   ngon(0,0,42,24,0,ink+'ca',0);circle(0,0,42,1,col,4);circle(0,0,36,1,W,1);
   repeat(12,(i,p)=>at(0,0,p*tau,1,()=>box(0,-31,i%3?2:5,7,col)));
   path(W,3,18*cos(-a*2),18*sin(-a*2),0,0,28*cos(-a),28*sin(-a));gem(0,0,6,col)
  })
 }
 function drops(u,v,z,col=C){repeat(9,i=>{let f=(t*1.4+i*.31)%1;cross(u+z*cos(i*4)*.7,v+z*(.95-2*f),sin(f*pi)*7,col)})}
 function wall(u,v,z,col=C){
  for(let i=-2;i<=2;i++)for(let l=-1;l<=1;l++){
   if(abs(i)+abs(l)>2)continue;
   let j=u+i*1.54*z,m=v+(l+.5*(i%2))*1.74*z;
   ngon(j,m,z,6,0,col+'37',0);ngon(j,m,z,6,0,col,2);circle(j,m,z*.84,1,W,1,a+i,1.2)
  }
 }
 function wave(u,v,m,l,phase,col=C,z=1){
  let f=cl(phase);if(!f||f===1)return;
  let j=mix(u,m,f),g=mix(v,l,f),d=z*(28+54*f);
  sweep(j-d*.5,g,d*.74,-1.24,2.48,8,col,1.25);glow(j+d*.17,g,d*.4,col,2,.55)
 }
 function mallet(u,v,j,z){
  at(u,v,j,z,()=>{
   const trim=k===2||k===4?A:'#b5c4e8';
   c.save();c.scale(1,k===7?.45:k===2||k===8?1:.72);box(0,52,14,94,ink);box(0,52,9,94,'#53617c');box(-2,52,3,94,trim);
   repeat(7,i=>{box(0,42+i*7,14,4,ink);box(0,43+i*7,12,2,i%2?trim:C)});
   gem(0,97,10,trim,1.3);gem(0,97,6,C);
   c.restore();if(k===5||k===3)repeat(3,i=>{box(0,35+i*16,35-i*4,16,ink);box(0,32+i*16,32-i*4,9,'#59617d');box(0,37+i*16,29-i*4,3,C)});
   mirror(()=>{
    pack(ink,0,-30,17,-25,38,-31,56,-22,56,21,35,33,12,25,0,30);
    pack('#343c59',0,-26,19,-23,37,-27,51,-20,51,19,36,29,12,22,0,26);
    pack(trim,0,-25,16,-19,38,-24,48,-17,23,-10,7,-12);
    pack(C,16,14,40,21,34,26,11,19);
    pack(ink,32,-27,43,-32,53,-23,53,22,42,30,32,25);
    pack(trim,36,-25,43,-28,49,-20,49,19,43,24,36,22);
    pack(C,40,-21,45,-18,45,15,40,19);
    path(W,2,38,-23,43,-26,48,-20,48,-4);
    repeat(3,i=>path(C,2,20,-8+i*7,29,-11+i*7));
    if(k===7||k===9||k===4){c.save();c.scale(1,-1);pack(ink,28,24,48,22,35,49);pack(C,31,25,44,24,35,42);pack(W,31,25,35,26,35,42);c.restore()}
    if(k===1||k===6){pack(C,50,-14,79,-34,54,13);path(W,1.7,50,-14,79,-34)}
    if(k===7){pack(C,14,-20,31,-57,30,-24);path(W,2,15,-23,31,-57)}
    if(k===5||k===3){path(C,3,35,-21,26,-30,13,-30);pack(W,20,-24,29,-26,37,-23)}
    if(k===4){path(A,3,16,-19,30,-20,24,-6,34,6);gem(27,-13,4,C)}
    if(k===8)pack(C,46,12,42,48,32,26)
   });
   ngon(0,0,25,8,pi/8,ink,0);ngon(0,0,23,8,pi/8,trim,3);
   ngon(0,0,16,6,a,C,3);gem(0,0,9,C,1.35);flare(0,0,14,C)
  })
 }
 function rubble(u,v,p,size=1){
  if(!p)return;layer(1-p**3,()=>{
   repeat(21,i=>{
    let f=(rng(i)*2-1),d=120*size*f*out(p),l=sin(pi*p)*size*(12+100*rng(i+1));
    at(u+d,v-l+10*rng(i),f*p*8,(.3+rng(i+2))*size,()=>{
     pack(ink,-9,1,-4,-8,6,-5,9,3,-1,7);pack('#51516a',-9,1,-4,-8,6,-5,0,1);path(C,2,-9,1,-4,-8,6,-5)
    })
   })
  })
 }
 function impact(u,v,p,s=1){
  if(!p)return;let f=out(p);
  glow(u,v,130*s*(1-p),C,.27);
  layer(1-p,()=>{repeat(3,i=>{let l=(15+115*f-i*13)*s;if(l>0)circle(u,v,l,.23,i===1?W:C,6-i*2)});
   repeat(13,i=>{let j=i*2.4,d=(60+rng(i)*77)*f*s;
    let pts=[u,v,u+d*.36*cos(j),v+d*.12*sin(j),u+d*.49*cos(j+.3),v+d*.14*sin(j+.3),u+d*cos(j),v+d*.32*sin(j)];
    paint(ink,pts,5);paint(C,pts,2)
   })
  });
  rubble(u,v,p,s);burst(u,v-17,p,C,114*s)
 }
 function hammers(){
  const heavy=k===7;
  if(k===2){
   const u=x+52,v=y-42-14*wind;
   repeat(3,i=>sweep(u,v,35+18*i*(1-t),a+i*2,3.6,4,C,.57));
   repeat(26,i=>{let j=i*2.4+a,l=(1-t)*104;gem(u+l*cos(j),v+l*sin(j),2+rng(i)*3,i%4?C:W)});
   mallet(u,v,.61-.26*t,.84+.25*t);
   if(t>.4)repeat(3,i=>bolt(u,v,u+65*cos(i*2+a),v+57*sin(i*2+a),C,7,i));
   flare(u,v,42*t);stat(x-32,y,O);return
  }
  if(k===8){
   wall(x+35,y,23*wind);mallet(x+39,y-41,0,1.02);
   layer(wind,()=>{shield(x+33,y+7,74*wind);repeat(4,i=>flow(x+188,y-58+i*31,x+92,y-39+i*22,(t*1.5+i*.35)%1,0,B));burst(x+94,y,ramp(.42,.8),B,47)});return
  }
  if(k===1){
   let j=-.94+1.88*strike,u=x+18+99*sin(j),v=y+8-79*cos(j);
   layer(1-hit*2,()=>{sweep(x+16,y+18,108,-2.57,2.2*strike+.02,13);mallet(u,v,j,.84)});
   repeat(3,i=>wave(x+95,y,X+24,Y,ramp(.3+i*.08,.7+i*.08),C,1.18));
   burst(X,Y,ramp(.65,1),C,85);if(t>.65)stat(X+37,Y,R,true);return
  }
  const ground=Y+52, low=k===9?34*lift:0;
  const target=k===6?ground-28:Y+(heavy?-11:-18)+low;
  const slant=k===3?-.95:k===5?-.61:k===4?-.32:0;
  const z=heavy?1.66:k===5?1.23:k===9?.94:1.1;
  const u=X+sin(slant)*113*(1-strike),v=target-Math.min(target-(heavy?104:89),114)*(1-strike)+11*(1-wind)-14*pulse;
  const angle=pi+slant*(1-strike);
  layer(1-ramp(.46,.78),()=>{
   seal(X,ground,(heavy?110:75)*wind,C,.23);
   if(heavy||k===9)repeat(3,i=>chevron(X,Y-110+i*22+42*strike,22,C,pi));
   if(k===3||k===5)sweep(X-117,Y+16,139,-1.62,1.67*strike+.02,13);
   if(t>.24)repeat(15,i=>{let j=u+(rng(i)-.5)*98*z;pack(i%4?C+'99':W,j,v,j-3,v-28,j+slant*59,v-41-strike*65*rng(i))});
   glow(u,v,80*z,C,1,.65);
   if(k===3||k===5){
    repeat(3,i=>layer(.38-i*.09,()=>mallet(u-(i+1)*10,v-(i+1)*9,angle,z*.92)))
   }
   if(k===7)repeat(4,i=>bolt(u+(i-1.5)*45,v-28,u+(i-1.5)*75,v-103,C,12,4*i));
   mallet(u,v,angle,z)
  });
  if(k===3)shield(x+33,y,51*wind);
  if(hit){
   impact(X,ground,hit,heavy?1.25:1);
   if(k===4||k===3||k===9)layer(1-hit,()=>repeat(5,i=>{
    let j=(i-2)*.74,l=(80+rng(i)*92)*lift;
    bolt(X,ground-12,X+sin(j)*l,ground-cos(j)*l,C,14,3*i)
   }));
   burst(X,target+16,hit,C,heavy?172:94);
   switch(k){
    case 4: flow(X,Y,x,y,hit*1.62,64,R);burst(x,y,ramp(.61,1,hit),R,65);break;
    case 5: clock(x-27,y-41,28);stat(x+22,y,R,true);break;
    case 6: repeat(12,i=>{let f=ramp(abs(i-6)*.07,.68+abs(i-6)*.05,hit),u=X-162+i*27,l=sin(pi*f)*44;
      if(l>0){pack(ink,u,ground,u+4,ground-l,u+27,ground-l-6,u+24,ground+12);pack('#53405e',u+5,ground-l,u+26,ground-l-6,u+17,ground-l+11,u+8,ground-l+16);
      pack(C+'99',u+4,ground-l,u+14,ground-l+8,u+7,ground);path(C,3,u,ground,u+4,ground-l,u+27,ground-l-6)}});stat(X,Y-19,R,true);break;
    case 7: repeat(7,i=>{let j=X+(i-3)*32,l=(65+rng(i)*117)*pulse;pack(C+'ab',j-19,ground,j+24*sin(i),ground-l,j+16,ground);pack(W,j-4,ground,j+12*sin(i),ground-l*.73,j+10,ground)});if(hit>.46)clock(x,y-40,27);break;
    case 9: repeat(3,i=>chevron(X,Y-42+20*i+low,25,C,pi));scope(X,ground,50-23*lift,R);break
   }
  }
 }
 function holy(){
  const sw=ramp(.24,.42)**1.75,p=ramp(.41,1);
  const pivot=[X-86,Y+54];
  layer(1-ramp(.4,.89),()=>shield(X,Y,64,C,100*out(p)));
  layer(1-ramp(.46,.76),()=>{
   repeat(3,i=>{let j=-.48+1.65*cl(sw-i*.09);
    layer(i===2?1:.24,()=>sword(pivot[0],pivot[1],j,1.47))});
   if(sw>0)layer(1-ramp(.42,.54),()=>repeat(3,i=>sweep(...pivot,175+i*18,-2.03,1.81*sw,12-i*3,i===1?W:C)));
  });
  if(p){
   at(X,Y,-.78,1,()=>{
    layer((1-p)**1.5,()=>{glow(0,0,210,C,.24);pack(C,-228,0,-24,-23,209,0,20,21);pack(W,-260,0,0,-9,225,0,0,9)});
    repeat(2,i=>{let d=i?1:-1;layer(1-p,()=>ribbon(f=>[mix(-171,171,f),d*(12+out(p)*54)*sin(f*pi)],5,C))})
   });
   repeat(16,i=>{let j=i*2.4,l=(50+120*rng(i))*out(p);at(X+l*cos(j),Y+l*sin(j)+p*p*62,j+p*8,1-p,()=>{
    pack('#6536c5',-12,-9,15,2,-6,12);pack(C,-12,-9,15,2,0,3);path(W,1.8,-12,-9,15,2)
   })});burst(X,Y,p,C,157)
  }
 }
 function cyclone(u,v,z,col=C){
  repeat(4,i=>ribbon(f=>{let j=a*1.4+i*pi/2+f*3.8,l=z*(1-.85*f);return [u+cos(j)*l,v+sin(j)*l*.7-28*f]},6,col))
 }
 function wing(u,v,col=C){
  at(u,v,0,1,()=>mirror(()=>repeat(5,i=>{
   let j=20+i*11;pack(col+'af',9,11-i*4,j+47,6-i*14-20*b,j+26,16-i*10,16,16-i*4);
   path(W,1.4,10,11-i*4,j+47,6-i*14-20*b)
  })))
 }
 function lantern(u,v,z){
  at(u,v,0,z,()=>{
   glow(0,0,65);pack(ink,-20,-14,0,-34,20,-14,14,15,0,27,-14,15);
   mirror(()=>{path(A,3,0,-33,20,-14,14,15,0,26);pack(C,0,-25,14,-12,9,11,0,19);path(W,2,0,-25,14,-12,9,11)});
   box(0,30,7,12,A);gem(0,40,4,C);flare(0,0,20)
  })
 }
 function scene(){
  switch(k){
   case 0:{
    let u=x+53,v=y-16;
    layer(1-ramp(.5,.9),()=>{sword(u-22,v+23,.82,.67,C);cyclone(u,v,62*wind);flare(u,v,28*wind)});
    let p=ramp(.27,.55);layer(1-ramp(.53,.6),()=>{flow(u,v,X,Y,p,0,C);if(p&&p<1)bolt(u,v,mix(u,X,p),mix(v,Y,p),C,14)});
    nova(X,Y,ramp(.54,1));break
   }
   case 10:{
    let u=x+11,v=y-4;
    repeat(3,i=>flow(u-80+i*70,v-90,u,v,(t*1.35+i*.22)%1,12,C));
    repeat(5,i=>{let j=u+i*15-30,l=v+sin(i)*15;ngon(j,l,10,6,0,C+'ad',0);ngon(j,l,11,6,0,W,1)});
    cross(u,v,18*wind);drops(u,v,62);dust(u,v,57,G);break
   }
   case 11:
    repeat(3,i=>{let p=(t+i/3)%1;layer(1-p,()=>{circle(x,y+45,171*p,.34,C,6);circle(x,y+46,171*p+6,.34,W,2)})});
    seal(x,y+43,105*wind);party.forEach(([u,v])=>{drops(u,v,65);glow(u,v,56,C,1.4)});break;
   case 12:
    repeat(3,i=>ribbon(f=>[x-120+164*f,y-25+22*sin(a*1.6+f*7+i*tau/3)],5,C));
    flow(x-120,y-26,x+43,y-11,ramp(.1,.68),25,C);
    at(x+43,y-9,.18,1,()=>{box(0,0,31,61,ink);box(0,-32,14,6,A);repeat(6,i=>box(0,22-i*9,23,6,t*9>i?C:'#37455a'));path(W,2,-14,28,-14,-29,13,-29)});glow(x+43,y,45,C,1,t);break;
   case 13:
    party.forEach(([u,v])=>{scope(u,v-26,38-17*wind);stat(u-43,v,C)});
    repeat(4,i=>{let p=(t*1.3+i*.24)%1;layer(sin(p*pi),()=>chevron(x-44+145*p,y-15,35,C,pi/2))});
    repeat(8,i=>box(x-78+(i*27+t*176)%176,y-50+11*i,28,2,C));break;
   case 14:
    seal(x,y+54,110*wind);repeat(5,i=>{let u=x+(i-2)*37,l=y+7+abs(2-i)*10;
     at(u,l+80*(1-wind),0,1,()=>{pack(ink,-20,-23,-12,-23,-12,-15,9,-15,9,-23,19,-23,19,33,-20,33);pack(C+"69",-15,-13,14,-13,16,29,-16,29);path(C,3,-19,33,-19,-23,-12,-23,-12,-15,9,-15,9,-23,19,-23,19,33);path(C,2,-18,9,19,9);box(0,-1,6,12,W)})});
    party.forEach(([u,v])=>shield(u,v-7,40*wind));break;
   case 15:{
    let v=y+70-146*t;cyclone(x,v,65,C);circle(x,v,60,.24,W,3);glow(x,v,80,C,.31);
    mirrorDebuff();if(hit)shield(x,y,42*lift);break
   }
   case 16:
    wall(x,y,24*wind);ngon(x,y,82*wind,6,a*.5,C,3);repeat(6,(i,f)=>flare(x+82*wind*cos(a*.5+f*tau),y+82*wind*sin(a*.5+f*tau),8));shield(x,y,55*wind);break;
   case 17:
    repeat(10,i=>flow(x+36,y,X+50*(rng(i)-.5),Y+34*(rng(7+i)-.5),t*2-i*.07,24+rng(i)*47,C));
    if(hit){shield(X,Y,49*(1-hit),C,39*hit);repeat(16,i=>{let v=Y+65*((hit+i*.18)%1);box(X-40+rng(i)*80,v,4,8+rng(i+2)*12,C)});dust(X,Y,61,C,1)}break;
   case 18:
    flow(x+32,y,X,Y,ramp(.02,.39),35,C);
    if(r>.7){repeat(6,i=>{let j=i*tau/6;bolt(X,Y,X+64*cos(j),Y+55*sin(j),C,11,i*5)});
     repeat(15,i=>box(X+42*sin(i*17+Math.floor(t*13)),Y+6*i-41,5+20*rng(i),3,i%2?C:R));ngon(X,Y,25,6,0,ink,0);ngon(X,Y,25,6,0,C,3);
     path(C,5,X-15,Y-9,X-5,Y-3);path(C,5,X+15,Y-9,X+5,Y-3);box(X,Y+9,15,3,W);stat(X+49,Y,R,true)}break;
   case 19:
    at(x-22-63*(1-wind),y-23-63*(1-wind),-.72,1,()=>{
     box(0,11,3,29,W);box(0,-21,19,45,ink);box(0,-19,13,33,C);repeat(4,i=>box(4,-8-i*7,7,2,W));box(0,-41,29,5,A);box(0,-50,6,18,W);box(0,-59,17,4,C)
    });if(t>.22){bolt(x,y,x+42,y-80,C,19);stat(x-35,y,C);scope(x+37,y-32,25,O);dust(x,y,67)}break;
   case 20:
    shield(x,y,58*wind);at(x,y-51,0,1,()=>{pack(C,-18,-15,0,-35,18,-15,11,8,-11,8);box(0,-17,5,15,D);box(0,-5,5,5,D)});
    repeat(3,i=>{let p=(t+i/3)%1;layer(1-p,()=>circle(x,y-62,20+80*p,.52,C,4,3.35,2.75))});scope(x,y,70-21*wind,R);break;
   case 21:
    cyclone(X,Y,69*(1-t*.7));repeat(5,i=>flow(X,Y,x,y,(t+i*.2)%1,55*sin(i*4)));glow(x,y,65,C,1,t);dust(x,y,54,C,-1,13);break;
   case 22:
    seal(x,y+43,112*wind);repeat(3,i=>{let u=x+(i-1)*67,v=y+(i===1?-52:-8);glow(u,v+42,25,C,3.5);pack(C+'99',u-14,y+48,u,v-33,u+14,y+48);flare(u,v,19)});
    party.forEach(([u,v])=>{drops(u,v,66,G);dust(u,v,62,B,-1,17)});break;
   case 23:
    ngon(X,Y,68*wind,4,-a*.75,C,4);ngon(X,Y,61*wind,4,a*.75,W,1);
    for(let f of [-1,1]){gem(X+f*(21+60*lift),Y-64*lift,13*(1-hit),O,1.6);layer(fade(.26,.91),()=>ribbon(p=>[X+f*(130*p-65),Y+130*p-65],6,C))}
    burst(X,Y,hit);break;
   case 24:{
    let [u,v]=party[1]||[x+101,y+21];repeat(12,(i,f)=>{let j=mix(x,u,f),l=mix(y,v,f)-24*sin(pi*f);circle(j,l,8,i%2?.44:.89,C,3)});
    flow(u,v,x,y,ramp(.2,.9),24,R);shield(u,v,31*wind);shield(x,y,43*wind);break
   }
   case 25:
    repeat(3,i=>wave(x,y,X,Y,ramp(i*.11,.5+i*.11)));
    if(t>.29){ngon(X,Y,43,24,0,ink+'ca',0);repeat(15,i=>box(X-31+4.5*i,Y,3,3+(1-lift)*32*abs(sin(i*2+a)),C));
     circle(X,Y,43,1,C,5);path(C,8,X-30,Y+30,X+30,Y-30);path(W,2,X-30,Y+30,X+30,Y-30)}break;
   case 26:
    clock(x,y-17,42*wind);repeat(3,i=>{let j=-a+i*tau/3;sweep(x,y-17,53*wind,j,1.56,6);chevron(x+53*wind*cos(j),y-17+53*wind*sin(j),11,C,j)});dust(x,y,69,C,-1,14);break;
   case 27:
    repeat(5,i=>wave(x+14,y,X+50,Y,ramp(.03+i*.09,.59+i*.09),C,1.3));
    repeat(10,i=>{let j=x+50+222*((t+i*.14)%1);box(j,y+102*(rng(i)-.5),19,2,C)});burst(X,Y,ramp(.52,1),C,74);if(hit)stat(X+33,Y,R,true);break;
   case 28:
    repeat(9,i=>{let u=x-143+188*((t+i*.41)%1),v=y+101*(rng(i)-.5);
     ribbon(f=>[u+112*f,v+13*sin(f*5+i)-22*f],i%2?3:6,C);sweep(u+107,v-30,13,-1,3.8,2)});
    party.forEach(([u,v])=>stat(u,v,C));break;
   case 29:
    repeat(6,i=>{let p=(t+i/6)%1;layer(sin(p*pi),()=>ngon(M,N,260*p,4,-a*.4+i*.1,C,3,.53))});
    clock(M,N,55*wind);repeat(2,i=>{let j=-a+i*pi;sweep(M,N,154,j,2.61,8,C,.53);chevron(M+154*cos(j),N+82*sin(j),18,C,j)});
    flow(x,y,X,Y,t,68);flow(X,Y,x,y,t,-68);break;
   case 30:
    repeat(37,i=>{let f=(rng(i)+t*.58)%1,l=x-88+f*(X-x+176),v=N+54*sin(i*17+a);
     glow(l,v,61,C,.55,.5);ribbon(p=>[l+92*p-46,v+7*sin(i+p*5+a)],3,C+'66',false)});
    for(let [u,v] of [...party,E]){let z=43*(1-lift);chevron(u,v-z,15,G);chevron(u,v+z,15,R,pi);if(hit)box(u,v,48,5,W)}break;
   case 31:
    repeat(3,i=>flow(x-95,y-42+i*36,x+22,y,t*1.6-i*.12,33*sin(i*3.8)));
    if(hit){sword(x+17,y+19,.63,.69,C);sword(x+17,y+19,-.63,.69,C);stat(x+60,y,C);burst(x+22,y,hit)}break;
   case 32:
    seal(x,y+51,117*wind);repeat(5,i=>{let j=i*pi/5;circle(x,y+51,112*wind,1.32,C,2,pi+j,.52)});
    repeat(9,i=>{let j=pi+i*pi/8,l=x+112*wind*cos(j),m=y+51+148*wind*sin(j);flare(l,m,8);path(C+'7a',2,l,m,l,y+51)});
    party.forEach(([u,v])=>shield(u,v,39*wind));break;
   case 33:
    repeat(3,i=>{let j=a+i*tau/3;sweep(X,Y,56,j,1.7,7);chevron(X+56*cos(j+1.7),Y+56*sin(j+1.7),13,C,j+1.7+pi)});
    circle(X,Y-8,15,1,C,7,pi,pi);box(X,Y+10,45,36,ink);box(X,Y+9,39,30,C);gem(X,Y+5,6,D);box(X,Y+12,5,10,D);break;
   case 34:
    if(!hit){flow(x,y,M,N,r,23,R);flow(X,Y,M,N,r,23,G)}
    for(let [u,v] of [P,E]){
     if(hit)flow(M,N,u,v,hit*1.18,-21,C);
     box(u,v-63,66,10,ink);box(u,v-63,mix(u===x?19:57,38,lift),5,u===x?G:R)
    }
    at(M,N,(1-lift)*.32,1,()=>{path(A,4,-63,-18,63,-18);gem(0,-18,11,C);mirror(()=>{path(W,2,28,17,46,-17,64,17);pack(C,25,16,67,16,56,25,36,25)})});break;
   case 35:
    repeat(5,i=>ribbon(p=>{let f=ramp(0,.63),j=x+26+(X-x-26)*p*f;return [j,mix(y,Y,p*f)+sin(p*26-a*2)*26*sin(p*pi)+(i-2)*7]},i===2?4:1.5,C,i===2));
    shield(X,Y,47,C,49*lift);bolt(X,Y-49,X,Y+46,W,19);burst(X,Y,hit);break;
   case 36:
    at(x,y-15,0,wind,()=>mirror(()=>{pack(ink,0,-28,44,-37,36,6,0,34);path(C,4,0,-28,44,-37,36,6,0,34);pack(C,7,-14,32,-25,26,-9,13,-6);gem(21,5+t*43,6,B,1.9)}));
    repeat(3,i=>flow(x+25,y,X,Y,t*1.65-i*.24,35+10*i,C));
    if(hit){wall(X,Y,19*(1-hit));burst(X,Y,hit,B)}break;
   case 37:
    if(!release){let v=y-88*wind;lantern(x,v,wind);clock(x+45,v,22*wind);dust(x,y-32,62);sweep(x,v,49,a,4,5,C,.34)}
    else{lantern(x,y-101+101*strike,1-lift);if(hit){seal(x,y+43,88*lift);drops(x,y,72);burst(x,y,hit,G);cross(x,y,26*pulse,G)}}break;
   case 38:
    party.forEach(([u,v])=>{repeat(14,i=>{let j=u+57*cos(i*3+a),l=v+54-111*((t+i*.32)%1);glow(j,l,38,C,.69,.48);gem(j,l,3,C)});
     cyclone(u,v+21,72,C);shield(u,v-24,36*wind)});break;
   case 39:
    repeat(5,i=>flow(X,Y,x,y,(t+i*.17)%1,(i-2)*49,R));scope(x,y,66-23*wind);
    path(W,3,x,y-38,x,y-97);flare(x,y-86,21);circle(x,y-77,44,.28,C,3);break;
   case 40:
    layer(1-lift,()=>stat(X,Y-38,O));flow(X,Y,x,y,t*1.1,72,C);flow(X,Y,x,y,t*1.1-.1,48,C);
    gem(mix(X,x,t),mix(Y,y,t)-65*sin(t*pi),15,O,1.3);if(t>.65){stat(x,y,C);burst(x,y,ramp(.75,1))}break;
   case 41:
    seal(x,y+45,85*wind);
    repeat(3,i=>{let z=90*(1-strike)+11*i;circle(x,y,z,.94,i===2?W:C,3)});
    glow(x,y-48,39,C,2.8);pack(C+'99',x-13,y-148,x+13,y-148,x+22,y+41,x-22,y+41);
    if(hit){cross(x,y,27*wind);burst(x,y,hit,G);drops(x,y,61)}break;
   case 42:case 43:{
    let p=out(ramp(.09,.92)**2),kind=k===42?2:1,other=k===42?'#ff99be':'#8bfaff';
    flow(x,y,X,Y,p,68,C,kind);flow(X,Y,x,y,p,-68,other,kind);
    if(t>.61){burst(x,y,ramp(.63,1),other,74);burst(X,Y,ramp(.63,1),C,74)}break
   }
   case 44:
    at(x,y,0,1,()=>mirror(()=>{repeat(3,i=>{let u=34+53*(1-wind)-i*4,v=-36+i*27;
     pack(ink,u-22,v-13,u+17,v-21,u+21,v+7,u-17,v+18);path(C,4,u-22,v-13,u+17,v-21,u+21,v+7,u-17,v+18);
     path(W,2,u-18,v-8,u+11,v-14)})}));
    shield(x,y,38*wind);cross(x,y-52,12,G);break;
   case 45:
    repeat(2,i=>ribbon(f=>[x-74+148*f,y+37*sin(f*tau+a+i*pi)],5,C));
    repeat(9,i=>{let j=x-52+i*13;path(C,2,j,y+38,j,y-26,x,y-57);flare(j,y+38-64*((t+i*.12)%1),6)});
    gem(x,y-57,14,C,1.42);glow(x,y-51,45);break;
   case 46:
    at(x,y,0,1,()=>mirror(()=>{let j=34+16*b;path(ink,17,14,6,j,26,29,57);path(C,8,14,6,j,26,29,57);ngon(j,26,14,6,a,D,0);ngon(j,26,14,6,a,C,3);flare(j,26,8);sweep(23,56,42,a,4,5,C,.4)}));
    stat(x,y+31);break;
   case 47:
    scope(x+35,y,86-52*wind);path(C,2,x-42,y,x+111,y);path(C,2,x+35,y-72,x+35,y+72);
    repeat(4,i=>at(x+35,y,i*pi/2,1,()=>gem(0,-43,6,C,2)));flare(x+35,y,22*b);break;
   case 48:
    repeat(7,i=>{let j=a+i*tau/7;flow(x+94*cos(j),y+84*sin(j),x,y,t*1.13,28*cos(i))});
    wing(x,y);ngon(x,y,44*b,6,-a,C,3);flare(x,y,42*t);break;
   case 49:holy();break;
  }
 }
 function mirrorDebuff(){
  for(let f of [-1,1])at(x+f*(26+65*lift),y-58*lift,f*hit,1-hit,()=>{
   ngon(0,0,14,6,0,ink,0);path(R,4,-7,-7,7,7);path(R,4,-7,7,7,-7)
  })
 }
 c.save();c.lineJoin='bevel';c.globalAlpha*=cl(Math.min(t*12,(1-t)*6));
 const attack=k===49||k===0||(k>=1&&k<=9&&k!==2&&k!==8);
 if(attack||k===29)layer(.34*b,()=>box(320,180,640,360,'#03041a'));
 if(k>=1&&k<=9)hammers();else scene();
 // Directional motes persist after the leading strike.
 if(attack&&hit&&k!==1&&k!==0)layer(pulse*.86,()=>dust(X,Y,99,C,-1,26));
 if([12,13,14,16,26,28,31,32,41,44,45,46,47,48].includes(k))layer(.68*b,()=>dust(x,y,74,C,-1,19));
 if([17,18,23,25,27,33,35,36].includes(k))layer(.72*pulse,()=>dust(X,Y,69,C,1,18));
 c.restore()
}
const active=new Set();
/* Thời lượng 1 hiệu ứng (ms). Tốc độ trận càng cao càng ngắn, nhưng không ngắn hơn một nửa: ở x5 (mặc định) còn 0,64 giây.
   Trước đây chia thẳng tới 3 lần (0,43 giây) nên chỉ thấy chớp một cái. Người chơi ở x5 ra đòn khoảng 1,1 giây/lần nên hai hiệu ứng không đè lên nhau. */
const span=(id,spd)=>(id.startsWith('PAS')?880:1280)/Math.min(2,1+(Math.max(1,spd||1)-1)*.25);
/* Mốc chạm mục tiêu (phần của thời lượng) với các skill có gây sát thương; battle.html dùng để cho số sát thương nhảy đúng lúc. */
const HIT={0:.55,1:.64,3:.43,4:.43,5:.43,6:.43,7:.43,9:.43,17:.45,18:.39,21:.3,23:.43,25:.48,49:.41};
function hitMs(id,spd){const f=HIT[key(id)];return f?Math.round(f*span(id,spd)):0}
function play(id,ui,g,release=false){
 try{
  if(key(id)<0)return false;
  const root=document.getElementById('fx'),point=u=>[u.slot.x,u.slot.y-u.lift-(u.sp.bodyH||u.sp.h)/2];
  const p=point(ui.units.get('pm')),e=point(ui.units.get('em'));
  const party=[p,...Array.from(ui.units.values()).filter(u=>u.team==='ally'&&!u.dead&&u!==ui.units.get('pm')).map(point)];
  const elem=window.VG?.element?.T?.tags?.[g.SVeq?.weapon]?.element;
  // Tăng backing store theo zoom và DPR, giữ hệ tọa độ hiệu ứng 640×360.
  // Giới hạn tối đa Full HD mỗi lớp để tránh tăng VRAM không giới hạn (3 lớp đồng thời).
  const density=Math.min(3,Math.max(1,(ui.scale||1)*(window.devicePixelRatio||1)));
  const el=document.createElement('canvas');el.width=Math.round(640*density);el.height=Math.round(360*density);
  el.style.cssText='position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;pointer-events:none';
  const ctx=el.getContext('2d');ctx.scale(el.width/640,el.height/360);ctx.imageSmoothingEnabled=false;
  if(active.size>=3)active.values().next().value.remove();
  active.add(el);root.prepend(el);
  const start=performance.now(),duration=span(id,g.spdX);
  let last=-1;
  function frame(now){
   const t=Math.max(0,(now-start)/duration);
   if(t<1&&el.isConnected){
    try{
     if(Math.floor(t*42)!==last){last=Math.floor(t*42);ctx.clearRect(0,0,640,360);draw(ctx,id,t,p,e,party,elem,release)}
     requestAnimationFrame(frame);return
    }catch(err){console.warn('MSL FX',err)}
   }
   active.delete(el);el.remove()
  }
  requestAnimationFrame(frame);return true
 }catch(err){console.warn('MSL FX',err);return false}
}
window.Pixel50={draw,play,key,hitMs};
})();
