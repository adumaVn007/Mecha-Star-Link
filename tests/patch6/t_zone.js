const R=require('path').resolve(__dirname,'../..')+'/';
require(R+'worldmap-gen.js'); require(R+'js/wm/wm-core.js'); require(R+'js/wm/wm-zone.js');
const WM=globalThis.WM, WMC=globalThis.WMC, WMR=globalThis.WMR;
let fails=0; const ok=(n,c,d)=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' — '+JSON.stringify(d))); if(!c)fails++;};
const W=40,H=40, rows=[],own=[]; for(let y=0;y<H;y++){rows.push('.'.repeat(W)); own.push('1'.repeat(W));}
// một hồ nước chặn ở (20..22, 18..20)
const r2=rows.map(r=>r.split('')); for(let y=18;y<=20;y++)for(let x=20;x<=22;x++) r2[y][x]='w';
const j={v:1,w:W,h:H,model:'cell',spawn:{x:5,y:5},countries:[{id:1,name:'A',color:'#fff'}],places:[],decos:[],tiles:r2.map(r=>r.join('')),owner:own};
const w=WMC.World.fromJSON(j);
ok('model round-trip', w.model==='cell' && w.toJSON().model==='cell');
ok('farm terrain exists', WM.tIndex.farm===11 && WM.TERRAIN[11].c==='g');
const mk=(id,kind,x,y)=>({id,name:id,kind,x,y,country:1,parent:'',desc:''});
const cap=mk('cap','capital',20,19), cty=mk('cty','city',24,19), vil=mk('vil','village',2,2);
w.begin('đặt'); [cap,cty,vil].forEach(p=>w.addPlace(p));
[cap,cty,vil].forEach(p=>w.editPlace(p,{cells:WMR.zoneFill(w,p,WMR.zoneN(p.kind))})); w.commit();
ok('capital 16 cells', cap.cells.length===16, cap.cells.length);
ok('city 8 cells', cty.cells.length===8, cty.cells.length);
ok('village 4 cells', vil.cells.length===4, vil.cells.length);
const all=new Set(); let dup=0; [cap,cty,vil].forEach(p=>p.cells.forEach(c=>{const k=c[0]+','+c[1]; if(all.has(k))dup++; all.add(k);}));
ok('no overlap', dup===0, dup);
ok('no water/placed cell in zone', ![cap,cty,vil].some(p=>p.cells.some(c=>j.tiles[c[1]][c[0]]==='.'?false:(c[0]>=20&&c[0]<=22&&c[1]>=18&&c[1]<=20))));
ok('connected', [cap,cty,vil].every(p=>WMR.zoneConnected(w,p)));
ok('zoneAt zone cell', w.zoneAt(cap.cells[0][0],cap.cells[0][1])===cap);
ok('zoneAt place cell', w.zoneAt(20,19)===cap);
const issues=WMR.zoneIssues(w); ok('zoneIssues clean', issues.length===0, issues.map(i=>i.code));
// deterministic
const w2=WMC.World.fromJSON(j); const cap2=mk('cap','capital',20,19); w2.addPlace(cap2); const z2=WMR.zoneFill(w2,cap2,16);
const w3=WMC.World.fromJSON(j); const cap3=mk('cap','capital',20,19); w3.addPlace(cap3); ok('deterministic fill', JSON.stringify(z2)===JSON.stringify(WMR.zoneFill(w3,cap3,16)));
// undo / redo
const before=JSON.stringify(vil.cells); w.begin('sửa'); w.editPlace(vil,{cells:[[3,2]]}); w.commit();
ok('edit applied', w.zoneAt(3,2)===vil && w.zoneAt(1,2)===null);
w.undo(); ok('undo restores zone', JSON.stringify(vil.cells)===before && w.zoneAt(1,2)===vil);
w.redo(); ok('redo reapplies', w.zoneAt(3,2)===vil && w.zoneAt(1,2)===null);
w.undo();
// move place via editPlace x,y keeps zone index consistent
w.begin('dời'); w.editPlace(vil,{x:3,y:3}); w.editPlace(vil,{cells:WMR.zoneFill(w,vil,4)}); w.commit();
ok('move updates index', w.zoneAt(3,3)===vil);
w.undo();
// remove place drops its zone
w.begin('xoá'); w.removePlace(cty); w.commit(); ok('remove drops zone', w.zoneAt(cty.cells[0][0],cty.cells[0][1])===null); w.undo();
// snapshot/replaceAll keeps model
const snap=w.snapshotState(); ok('snapshot has model', snap.model==='cell');
// issues: overlap & count
cty.cells=cty.cells.slice(0,5); w.begin('x'); w.editPlace(vil,{cells:[[cap.cells[0][0],cap.cells[0][1]]]}); w.commit();
const is2=WMR.zoneIssues(w).map(i=>i.code); ok('detects overlap+count', is2.includes('zone-overlap') && is2.includes('zone-count'), is2);
// old model unaffected
const old=WMC.World.fromJSON(Object.assign({},j,{model:undefined})); ok('old model has no cell flag', old.model==='' && !old.isCell());
console.log(fails?'FAILED '+fails:'ALL OK'); process.exit(fails?1:0);
