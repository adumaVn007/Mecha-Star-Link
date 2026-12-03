import fs from 'fs';
globalThis.window=undefined;
new Function(fs.readFileSync(new URL('../vg-stats.js',import.meta.url),'utf8')).call(globalThis);
const S=globalThis.VG.stats;let fail=0;
const eq=(n,a,b,t=0.011)=>{if(Math.abs(a-b)>t){fail++;console.log('FAIL',n,a,'!=',b)}else console.log('ok  ',n,a)};
/* Str=40 Agi=40 Int=20 — tính tay theo đặc tả */
let s=S.compute({str:40,agi:40,int:20},{});
eq('hp',s.core.hp,400);eq('pAtk',s.core.pAtk,40);eq('pDef',s.core.pDef,20);eq('speed',s.core.speed,600);eq('acc',s.core.acc,20);eq('eva',s.core.eva,10);
eq('mp',s.core.mp,100);eq('mAtk',s.core.mAtk,20);eq('mDef',s.core.mDef,10);
eq('physPen',s.comb.physPen,16);eq('armorPen',s.comb.armorPenRate,10.8);eq('meleeAcc',s.comb.meleeAcc,101);eq('statusRes',s.comb.statusRes,12);
eq('physCrit',s.comb.physCritRate,19);eq('physCritDmg',s.comb.physCritDmg,110);eq('combo',s.comb.comboDmg,8);eq('oh',s.comb.overheatLoad,320);
eq('hpReg',s.comb.hpRegen,40);eq('mpReg',s.comb.mpRegen,22);eq('physRed',s.comb.physDmgRed,9.6);eq('magRed',s.comb.magDmgRed,7.2);eq('shield',s.comb.shieldCap,100);
eq('debuffRes',s.comb.debuffRes,8.8);eq('magAcc',s.comb.magAcc,97);eq('magCrit',s.comb.magCritRate,5+4.8+4.4);eq('magCritDmg',s.comb.magCritDmg,107);
eq('projAcc',s.comb.projAcc,88+8.8+2);eq('energy',s.comb.energyCtl,4.8+5.6);eq('critRes',s.comb.critRes,7.2+2.4);eq('statusCh',s.comb.statusChance,4.8+5);
eq('ohCap',s.mecha.ohCap,320);eq('ohThr',s.mecha.ohThr,224);
/* trần */
let b=S.compute({str:5000,agi:5000,int:5000},{});
eq('cap armorPen',b.comb.armorPenRate,60);eq('cap meleeAcc',b.comb.meleeAcc,110);eq('cap statusRes',b.comb.statusRes,75);eq('cap crit',b.comb.physCritRate,75);eq('cap critDmg',b.comb.physCritDmg,150);
eq('cap combo',b.comb.comboDmg,20);eq('cap red',b.comb.physDmgRed,70);eq('cap debuff',b.comb.debuffRes,75);eq('cap magAcc',b.comb.magAcc,100);eq('cap magCrit',b.comb.magCritRate,75);
eq('cap projAcc',b.comb.projAcc,100);eq('cap energy',b.comb.energyCtl,60);eq('cap critRes',b.comb.critRes,65);eq('cap statusCh',b.comb.statusChance,80);eq('cap acc agi',b.core.acc,60);eq('cap eva agi',b.core.eva,40);
/* acc từ trang bị vượt trần Agi */
eq('acc +gear',S.compute({str:0,agi:5000,int:0},{acc:15}).core.acc,75);
/* quá tải */
eq('overload atk',S.compute({str:40,agi:40,int:20},{},{overload:true}).core.pAtk,32);
/* sát thương: tay = 40*1.6=64, DEF20 -> 40/(40+20)=.6667, giảm 9.6% */
const A=s.all,D={pDef:20,mDef:0,eva:0,physDmgRed:0,critRes:0};
const r=S.attack(A,{...D},{kind:'melee',mul:1.6,rng:()=>0.5,crit:false});
eq('dmg no-crit',r.dmg,Math.round(64*40/(40+(20-16)*(1-.108))),1);
const rc=S.attack(A,{...D},{kind:'melee',mul:1,rng:()=>0.5,crit:true});eq('dmg crit x2.1',rc.dmg,Math.round(40*2.1*40/(40+(20-16)*(1-.108))),1);
eq('combo idx2',S.attack(A,{pDef:0,eva:0},{mul:1,comboIdx:2,rng:()=>0.5,crit:false}).dmg,Math.round(40*(1+2*.08)),1);
eq('pen flat+rate',S.attack({...A,physPen:10,armorPenRate:50},{pDef:30},{mul:1,rng:()=>.5,crit:false}).parts.effDef,10);
eq('miss',S.attack(A,{eva:1000},{rng:()=>0.99}).hit?1:0,0);
eq('hit chance min',S.hitChance(A,{eva:1000},'melee'),5);
eq('outMul/inMul',S.attack(A,{pDef:0},{mul:1,rng:()=>.5,crit:false,outMul:1.5,inMul:.5}).dmg,Math.round(40*.75),1);
eq('mpCost',S.mpCost(15,s.comb),13);eq('heat saber',S.heatOf({so:5}),20);
console.log(S.heatState(100,s.mecha),S.heatState(224,s.mecha),S.heatState(321,s.mecha));
/* migrate save cũ */
const ST={p:{lv:12,xp:0,hp:400,max:460,atk:46,en:100,enMax:100,reg:8,soul:100,soulMax:100,sh:120,shMax:120,gear:true,spd:600}};
S.migrate(ST);eq('migr max',ST.p.max,460);eq('migr atk',ST.p.atk,46);eq('migr spd',ST.p.spd,600);eq('migr shMax',ST.p.shMax,120);
const hi={p:{lv:20,xp:0,hp:1,max:800,atk:80,en:1,enMax:180,reg:16,soul:1,soulMax:1,sh:1,shMax:300,gear:true,spd:700}};S.migrate(hi);const sn=S.fromState(hi);eq('migr hi hp',sn.core.hp,800);eq('migr hi atk',sn.core.pAtk,80);
console.log(fail?('FAILED '+fail):'ALL PASS');process.exit(fail?1:0);
