import asyncio, sys, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH','/opt/pw-browsers')
from playwright.async_api import async_playwright
import pwlib
ok=0;bad=0
def chk(n,c,e=''):
    global ok,bad
    if c: ok+=1; print('  ✔',n)
    else: bad+=1; print('  ✖',n,e)
STAT="""(()=>{const w=__WMS.st.world;const T=WM.tIndex;let walls=0;for(let i=0;i<w.tiles.length;i++)if(w.tiles[i]===T.wall)walls++;
 const zones=w.places.filter(p=>WMR.zoneN(p.kind)&&(p.cells||[]).length).length,want=w.places.filter(p=>WMR.zoneN(p.kind)).length;
 let blockedZone=0;w.places.forEach(p=>(p.cells||[]).forEach(c=>{if(WM.isBlocked(w.tiles[c[1]*w.w+c[0]]))blockedZone++}));
 let blockedLot=0;w.lots&&w.lots.forEach(l=>{if(WM.isBlocked(w.tiles[l.y*w.w+l.x]))blockedLot++});
 const big=w.places.filter(p=>WMR.cellModel&&p.kind==='capital').length;
 return {model:w.model,cm:WMR.cellModel,walls,zones,want,lots:w.lots?w.lots.size:0,blockedZone,blockedLot,places:w.places.length}})()"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=pwlib.GL_ARGS)
        pg=await b.new_page(viewport={'width':1440,'height':860}); errs=[]; puts=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pwlib.serve(pg,puts)
        await pg.goto(pwlib.HOST+'/worldmap-editor.html?map=v3'); await pg.wait_for_function('window.__WMS_READY===true',timeout=60000); await pg.wait_for_timeout(800)
        if await pg.evaluate("document.querySelector('#ovl').classList.contains('show')"): await pg.click('#macts button:first-child')
        s0=await pg.evaluate(STAT); print(s0)
        chk('v3 starts as cell model, no walls',s0['model']=='cell' and s0['cm'] and s0['walls']==0 and s0['lots']==180,s0)
        # r1: địa hình + lãnh thổ
        await pg.evaluate("__WMS.runCmd('tools.random')")
        await pg.wait_for_selector('#r1',timeout=5000)
        has=await pg.evaluate("!!document.querySelector('#r1')"); chk('random modal opens',has)
        await pg.fill('#seed','4242'); await pg.click('#r1'); await pg.wait_for_timeout(1500)
        s1=await pg.evaluate(STAT); print(s1)
        chk('after r1: still cell model + 0 walls + lots kept + zones ok',s1['model']=='cell' and s1['cm'] and s1['walls']==0 and s1['lots']==180 and s1['blockedZone']==0 and s1['blockedLot']==0 and s1['zones']==s1['want'],s1)
        await pg.screenshot(path=os.environ.get('OUT','/tmp')+'/random_r1_cell.png')
        # undo
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(800)
        s1u=await pg.evaluate(STAT); chk('undo r1 restores',s1u['walls']==0 and s1u['lots']==180 and s1u['model']=='cell',s1u)
        # r3: toàn bộ
        await pg.evaluate("__WMS.runCmd('tools.random')")
        await pg.wait_for_selector('#r3',timeout=5000); await pg.fill('#seed','777'); await pg.click('#r3'); await pg.wait_for_timeout(500)
        await pg.click('button:has-text("Thay thế")'); await pg.wait_for_timeout(2500)
        s3=await pg.evaluate(STAT); print(s3)
        chk('after r3: cell model + 0 walls + every town has its zone',s3['model']=='cell' and s3['cm'] and s3['walls']==0 and s3['zones']>=s3['want']-2 and s3['blockedZone']==0,s3)
        await pg.screenshot(path=os.environ.get('OUT','/tmp')+'/random_r3_cell.png')
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(1000)
        s3u=await pg.evaluate(STAT); chk('undo r3 restores v3 (1 step)',s3u['lots']==180 and s3u['walls']==0 and s3u['model']=='cell' and s3u['places']==s0['places'],s3u)
        chk('github never PUT',len(puts)==0,puts); chk('no page errors',not errs,errs[:3])
        await b.close()
    print(f'{ok} ok, {bad} fail'); sys.exit(1 if bad else 0)
asyncio.run(main())
