const WML=require(__dirname+'/../../js/wm/wm-living.js'); require(__dirname+'/../../js/wm/wm-livemap.js');
const keys=['grass','forest','farm','rock','swamp','sand','road','herb','ruin','snow'];
const mk=(seed)=>new WML.MapSim({seed,w:30,h:30,keyAt:(x,y)=>(x+y)%13===0?null:keys[(x*7+y*3)%keys.length]});
function run(real){
  WML.useRealCalendar(real);
  const A=mk(777); A.setDay(340); const sa=A.signature(0,0,29,29);
  const B=mk(777); [10,50,120,339,340].forEach(d=>{B.setDay(d); B.signature(0,0,29,29)}); const sb=B.signature(0,0,29,29);
  const C=mk(777); C.setDay(500); C.setDay(340); const sc=C.signature(0,0,29,29);   // lùi ngày
  const D=mk(778); D.setDay(340); const sd=D.signature(0,0,29,29);
  console.log(real?'real':'game','A',sa,'B',sb,'C',sc,'seed778',sd,(sa===sb&&sb===sc&&sa!==sd)?'OK':'FAIL');
  return sa===sb&&sb===sc&&sa!==sd;
}
let ok=run(false)&run(true);
// ép sự kiện + phát lại
WML.useRealCalendar(false);
const E=mk(5); E.setDay(100); E.force(3,4,'wildfire'); const c1=JSON.stringify(E.get(3,4)); E.setDay(100); E.clear(); const c2=JSON.stringify(E.get(3,4));
console.log('forced replay', c1===c2?'OK':'FAIL'); ok=ok&&(c1===c2);
// tính thời gian
let t=Date.now(); const F=mk(9); F.setDay(340); for(let y=0;y<30;y++)for(let x=0;x<30;x++)F.get(x,y,true); console.log('900 cells to day340 ms',Date.now()-t);
console.log('events logged',F.events.length);
process.exit(ok?0:1);
