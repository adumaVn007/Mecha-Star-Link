const R=require('path').resolve(__dirname,'../..')+'/';
require(R+'worldmap-gen.js'); require(R+'js/wm/wm-core.js'); require(R+'js/wm/wm-zone.js'); require(R+'js/wm/wm-check.js');
const fs=require('fs'); const j=JSON.parse(fs.readFileSync(R+'database/worldmap-v3.json','utf8'));
const w=WMC.World.fromJSON(j);
console.log('model',w.model,'size',w.w,w.h,'places',w.places.length);
const zi=WMR.zoneIssues(w); console.log('zone issues',zi.length,zi.slice(0,5).map(i=>i.code+':'+i.msg));
const cnt={}; w.places.forEach(p=>{ if(p.cells){ (cnt[p.kind]=cnt[p.kind]||new Set()).add(p.cells.length);} }); console.log('cells per kind',Object.fromEntries(Object.entries(cnt).map(([k,v])=>[k,[...v]])));
// zone cells all inside own country & placeAt unique
let bad=0; w.places.forEach(p=>(p.cells||[]).forEach(c=>{ if(w.owner[c[1]*w.w+c[0]]!==p.country||w.isBlockedCode(w.tiles[c[1]*w.w+c[0]])||w.placeAt(c[0],c[1])) bad++; })); console.log('bad zone cells',bad);
const chk=WMK.run(w,{}); console.log('map check: errors',chk.errors,'warns',chk.warns); chk.issues.filter(i=>i.sev!=='info').slice(0,8).forEach(i=>console.log(' ',i.sev,i.code,i.msg));
const farm=w.tiles.reduce((a,t)=>a+(t===WM.tIndex.farm?1:0),0); console.log('farm tiles',farm);
// round trip
const j2=w.toJSON(); console.log('roundtrip model',j2.model,'cells kept',j2.places.filter(p=>p.cells).length, 'tiles equal', JSON.stringify(j2.tiles)===JSON.stringify(j.tiles));
