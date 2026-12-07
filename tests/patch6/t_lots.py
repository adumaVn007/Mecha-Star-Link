import asyncio, sys, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH','/opt/pw-browsers')
from playwright.async_api import async_playwright
import pwlib
OUT=os.environ.get('OUT','/tmp')
ok=0;bad=0
def chk(n,c,e=''):
    global ok,bad
    if c: ok+=1; print('  ✔',n)
    else: bad+=1; print('  ✖',n,e)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=pwlib.GL_ARGS)
        errs=[]; puts=[]
        # ---- GAME ----
        pg=await b.new_page(viewport={'width':1300,'height':800})
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
        await pwlib.serve(pg,puts)
        await pg.goto(pwlib.HOST+'/index.html?map=v3')
        await pg.wait_for_function('window.__vg && __vg.zone && __vg.wmap',timeout=40000)
        await pg.evaluate("__vg.ST.char={name:'Tester',country:1}; localStorage.setItem('vg_save_v1',JSON.stringify(__vg.ST))")
        await pg.goto(pwlib.HOST+'/index.html?map=v3')
        await pg.wait_for_function('window.__vg && __vg.zone && __vg.wmap',timeout=40000)
        n=await pg.evaluate('__vg.wmap.lots&&__vg.wmap.lots.size')
        chk('game loads lots from v3',n==180,n)
        l=await pg.evaluate("(()=>{const a=[...__vg.wmap.lots.values()].find(l=>l.b==='linh_dien');return a})()")
        await pg.evaluate(f'__vg.focus({l["x"]},{l["y"]},2.2)'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT+'/lots_game_linhdien.png')
        h=await pg.evaluate('(()=>{const p=__vg.zone.places.find(q=>q.kind==="city");__vg.focus(p.x,p.y,2.0);return 1})()'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT+'/lots_game_city.png')
        # info panel on a lot cell
        await pg.evaluate(f'__vg.focus({l["x"]},{l["y"]},1.6)'); await pg.wait_for_timeout(600)
        pt=await pg.evaluate(f'''()=>{{const r=document.getElementById('map').getBoundingClientRect();return [__vg.toSX(__vg.wx({l["x"]},{l["y"]})),__vg.toSY(__vg.wy({l["x"]},{l["y"]}))+16*__vg.zoom]}}''')
        await pg.evaluate(f'__vg.onTap({pt[0]},{pt[1]})'); await pg.wait_for_timeout(400)
        txt=await pg.evaluate("document.body.innerText")
        chk('info panel shows lot name','Linh Điền' in txt,'')
        # bảng chuẩn 07/12 18:00: mecha/quái hộp 30x25, boss 96x96, cây 47x49
        k=await pg.evaluate("(()=>{const S=WMR.SZ,a=S.fitBox(S.PLAYER_BOX,64,64,1),m=S.fitBox(S.MON_BOX,512,367,1),b=S.fitBox(S.BOSS_BOX,512,367,1);return {a,m,b,tree:S.th('d_tree'),bush:S.th('d_bush'),well:S.th('d_well'),shrine:S.th('d_shrine')}})()")
        chk('mecha fits 30x25',k['a']['w']<=30.01 and k['a']['h']<=25.01,k)
        chk('monster fits 30x25 / boss fits 96x96',k['m']['w']<=30.01 and k['m']['h']<=25.01 and k['b']['w']<=96.01 and k['b']['h']<=96.01,k)
        chk('tree 49 tall, bush 2-3x smaller',k['tree']==49 and 2<=k['tree']/k['bush']<=3,k)
        iss=await pg.evaluate("(()=>{const L=WMR.LOT;const sm=L.issues({x:1,y:1,b:'house',v:0,o:.25,p:'sau',s:1}).map(q=>q[1]);const tr=L.issues({x:1,y:1,b:'house',v:0,o:.5,p:'sau',s:1,d:[['d_tree',.1,.1,1],['d_tree',.9,.1,1],['d_pine',.1,.9,1],['d_tree',.9,.9,1]]}).map(q=>q[1]);const ok=L.issues({x:1,y:1,b:'house',v:0,o:.5,p:'sau',s:1,d:[['d_tree',.92,.92,1]]}).map(q=>q[1]);return {sm,tr,ok,def:L.DEF_O.house}})()")
        chk('house <40% warns, >3 trees warns, 50%+1 tree clean',('lot-small' in iss['sm']) and ('lot-trees' in iss['tr']) and not iss['ok'] and iss['def']==.5,iss)
        auto=await pg.evaluate("(()=>{let bad=0;__vg.wmap.lots.forEach(l=>{if(WMR.LOT.hasB(l)&&WMR.LOT.treeCount(l)>3)bad++;if(l.b==='house'&&l.o<.4)bad++});return bad})()")
        chk('sample data respects house>=40% and <=3 trees',auto==0,auto)
        await pg.screenshot(path=OUT+'/lots_game_info.png')
        # v2 still opens without lots
        pg2=await b.new_page(viewport={'width':1100,'height':700}); await pwlib.serve(pg2,[])
        pg2.on('pageerror',lambda e: errs.append('PAGEERR v2 '+str(e)))
        await pg2.goto(pwlib.HOST+'/index.html?map=v2'); 
        try:
            await pg2.wait_for_function('window.__vg && __vg.zone',timeout=40000); chk('v2 map opens',True)
        except Exception as e: chk('v2 map opens',False,str(e))
        # ---- STUDIO ----
        st=await b.new_page(viewport={'width':1500,'height':900})
        st.on('pageerror',lambda e: errs.append('PAGEERR studio '+str(e)))
        await pwlib.serve(st,puts)
        await st.goto(pwlib.HOST+'/worldmap-editor.html?map=v3')
        await st.wait_for_function('window.__WMS_READY===true',timeout=60000); await st.wait_for_timeout(800)
        if await st.evaluate("document.querySelector('#ovl').classList.contains('show')"): await st.click('#macts button:first-child')
        w=await st.evaluate('__WMS.st.world.lots&&__WMS.st.world.lots.size'); chk('studio loads lots',w==180,w)
        tab=await st.evaluate("[...document.querySelectorAll('#btabs *')].some(e=>/Ô đất/.test(e.textContent))"); chk('tab Ô đất visible',tab)
        # place via API with undo
        r=await st.evaluate('''()=>{const w=__WMS.st.world;let c=null;for(let y=0;y<w.h&&!c;y++)for(let x=0;x<w.w;x++){if(!w.lotAt(x,y)&&!w.isBlockedCode(w.tiles[y*w.w+x])&&!w.placeAt(x,y)){c={x,y};break}}
          const n0=w.lots.size;w.begin('t');w.setLot(c.x,c.y,WMR.LOT.make(c.x,c.y,{b:'lo_ren',v:1,o:.62,p:'giua'}));w.commit();const n1=w.lots.size;w.undo();const n2=w.lots.size;w.redo();const n3=w.lots.size;
          const j=JSON.parse(JSON.stringify(w.toJSON?w.toJSON():{}));return {n0,n1,n2,n3,inJson:(j.lots||[]).length,issues:WMR.check?1:0}}''')
        chk('setLot/undo/redo',r['n1']==r['n0']+1 and r['n2']==r['n0'] and r['n3']==r['n1'],r)
        chk('lots exported in toJSON',r['inJson']==r['n3'],r)
        # tool click: choose tool lot and click a free cell
        await st.evaluate("__WMS.setTool('lot'); __WMS.st.btab='lot'; __WMS.panels.lot&&__WMS.panels.lot()")
        await st.wait_for_timeout(300)
        panel=await st.evaluate("document.querySelector('#bbody')&&document.querySelector('#bbody').innerText"); chk('panel Ô đất renders',panel and 'Mức chiếm' in panel,(panel or '')[:80])
        c0=await st.evaluate('''()=>{const w=__WMS.st.world;const l=[...w.lots.values()].find(l=>l.b==='house');__WMS.st.view&&0;return {x:l.x,y:l.y}}''')
        await st.evaluate(f"__WMS.focus({c0['x']+.5},{c0['y']+.5},2)")
        await st.wait_for_timeout(800)
        await st.screenshot(path=OUT+'/lots_studio.png')
        chk('github never PUT',len(puts)==0,puts)
        real=[e for e in errs if 'realm-timed' not in e and 'stat-formula' not in e]
        chk('no page errors',len(real)==0,real[:5])
        await b.close()
    print(f'{ok} ok, {bad} fail'); sys.exit(1 if bad else 0)
asyncio.run(main())
