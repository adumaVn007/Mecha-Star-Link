/* Node regression test; no browser or external network required.
   Exercises actual renderer + reveal gate with delayed/failed image loads. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const lib = JSON.parse(read('database/mecha-studio.json'));
const slots = ['head','body','shoulder','arm','glove','leg','boot','weapon','backpack','wing'];
const save = model => ({eq:Object.fromEntries(slots.map(s=>[s,model==='Fenrir'?'fenrir_'+s+'_t1':'utopia_'+s]))});
const U = 'assets/mecha-sprites/utopia/combat.webp';
const A = 'assets/mecha-sprites/utopia/combat-idle.webp';
const F = 'assets/mecha-sprites/fenrir/combat-768.webp';
const E = 'assets/mecha-sprites/fenrir/eyes-768.webp';

function fixture(){
 const requests=[], nodes=[];
 class Element {
  constructor(tag){this.tag=tag;this.style={};this.dataset={};this.children=[];this.isConnected=true;this.parentNode=null;}
  appendChild(child){child.parentNode=this;this.children.push(child);return child;}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;this.isConnected=false;}
  setAttribute(){}
  set src(value){this._src=value;requests.push(value);nodes.push(this);}
  get src(){return this._src;}
  querySelectorAll(){return this.layers||[];}
 }
 const document={head:new Element('head'),createElement:tag=>new Element(tag),getElementById:()=>null};
 const ctx=vm.createContext({document,Image:class extends Element{constructor(){super('img')}},console,Promise,setTimeout,clearTimeout});
 vm.runInContext(read('vg-grade.js'),ctx);vm.runInContext(read('vg-bag.js'),ctx);
 const bag=ctx.VG.bag;bag.setLib(lib);
 const container = () => {
  const n=new Element('stage');
  Object.defineProperty(n,'innerHTML',{set(html){n.html=html;n.wrap=new Element('div');n.wrap.layers=html.includes('mm-svg')?[new Element('g')]:[];},get(){return n.html;}});
  n.querySelector=()=>n.wrap;n.closest=()=>null;return n;
 };
 const find=src=>nodes.find(n=>n.src===src&&n.parentNode);
 const game={inert:true,attribute:'true',setAttribute(k,v){this.attribute=v;}};
 const overlay={hidden:false,classList:{add(){overlay.hidden=true;}}};
 const gateSource=read('battle.html').split('async function revealBattle(playerReady){')[1].split('function battleLoadError')[0];
 ctx.$=q=>q==='#game'?game:overlay;
 ctx.UI={sceneReady:new Promise(()=>{})}; // deliberately never finishes
 vm.runInContext('async function revealBattle(playerReady){'+gateSource,ctx);
 return {ctx,bag,container,find,game,overlay,requests};
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 let x=fixture(),m=x.container();
 assert.equal(x.bag.fullSetIdle(save('Utopia'),lib), U);
 assert.equal(x.bag.preloadBattleMecha(save('Utopia')), U);
 let ready=x.bag.renderModularMecha(m,save('Utopia'),lib,{battle:true,hideCompanions:true,fullSetOffsetY:22});
 assert(!m.html.includes('mm-svg'),'Full-set battle must not insert modular skeleton');
 let full=x.find(U);assert(full);let done=false;ready.then(()=>done=true);await sleep(1);assert(!done,'Gate must wait for actual poster');
 const reveal=x.ctx.revealBattle(ready);
 await sleep(10);assert(x.game.inert);
 full.onload();assert.equal(await ready,true);assert.equal(m.wrap.dataset.fullSet,'Utopia');assert.equal(full.style.opacity,'1');
 await reveal;assert.equal(x.game.attribute,'false');assert(x.overlay.hidden);
 const anim=x.find(A);assert(anim);assert.equal(full.parentNode,m.wrap,'Poster stays until animation finishes');
 anim.onerror();assert.equal(full.parentNode,m.wrap,'Animation failure must keep correct poster');
 assert(!x.requests.some(url=>url.includes('idle-4k.part')));
 console.log('PASS Utopia: first actual sprite; slow background does not block; failed animation retains poster');
 x=fixture();m=x.container();
 ready=x.bag.renderModularMecha(m,save('Utopia'),lib,{battle:true,hideCompanions:true});
 full=x.find(U);full.onload();assert.equal(await ready,true);await sleep(130);
 x.find(A).onload();assert.equal(full.parentNode,null);assert.equal(x.find(A).style.opacity,'1');
 console.log('PASS Utopia: compact idle upgrades poster without showing skeleton');
 x=fixture();m=x.container();
 ready=x.bag.renderModularMecha(m,save('Fenrir'),lib,{battle:true,hideCompanions:true});
 assert(!m.html.includes('mm-svg'));assert.equal(x.bag.fullSetIdle(save('Fenrir'),lib),F);
 x.find(F).onload();assert.equal(await ready,true);assert.equal(m.wrap.dataset.fullSet,'Fenrir');assert(x.find(E));
 console.log('PASS Fenrir: correct sprite + separate eyes');
 x=fixture();m=x.container();
 const mixed=save('Utopia');mixed.eq.head='fenrir_head_t1';
 assert.equal(x.bag.fullSetIdle(mixed,lib),'');assert.equal(x.bag.preloadBattleMecha(mixed),'');
 assert.equal(await x.bag.renderModularMecha(m,mixed,lib,{battle:true,hideCompanions:true}),true);
 assert(m.html.includes('mm-svg'));assert(!x.requests.includes(U)&&!x.requests.includes(F));
 console.log('PASS Mixed equipment: preserve equipment-based modular renderer, not a false full-set image');
 x=fixture();m=x.container();
 ready=x.bag.renderModularMecha(m,save('Utopia'),lib,{battle:true,hideCompanions:true});
 x.find(U).onerror();await assert.rejects(x.ctx.revealBattle(ready),/ảnh cơ giáp/);assert(x.game.inert);assert(!x.overlay.hidden);
 console.log('PASS Broken poster: no battle reveal or combat start with wrong sprite');
 const poster=fs.statSync(path.join(root,U)).size,animation=fs.statSync(path.join(root,A)).size;
 assert(poster<200000&&animation<2000000);assert(fs.statSync(path.join(root,F)).size<200000);
 console.log('PASS Runtime asset sizes:',{poster,animation});
})().catch(e=>{console.error(e);process.exitCode=1;});
