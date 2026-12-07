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
async def run(pg,url,tag):
    await pg.goto(pwlib.HOST+url)
    await pg.wait_for_function('window.__vg && __vg.zone && __vg.wmap',timeout=40000)
    await pg.wait_for_timeout(1500)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=pwlib.GL_ARGS)
        errs=[]
        pg=await b.new_page(viewport={'width':1300,'height':800})
        pg.on('response',lambda r: errs.append(str(r.status)+' '+r.url) if r.status>=400 else None)
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
        await pwlib.serve(pg,[])
        await run(pg,'/index.html?map=v3','v3')
        info=await pg.evaluate('''()=>({model:__vg.wmap.model,places:__vg.zone.places.length,w:__vg.zone.w,h:__vg.zone.h,cm:WMR.cellModel})''')
        print(info)
        chk('v3 loaded as cell model',info['model']=='cell' and info['cm'])
        # seed a save so the game boots without character creation
        await pg.evaluate("__vg.ST.char={name:'Tester',country:1}; localStorage.setItem('vg_save_v1',JSON.stringify(__vg.ST))")
        await run(pg,'/index.html?map=v3','v3b')
        st=await pg.evaluate('({modal:__vg.modal,char:!!__vg.ST.char})'); print('after seed',st)
        v=await pg.evaluate('''()=>{const p=__vg.zone.places.find(q=>q.kind==='village');__vg.focus(p.x,p.y,1.6);return {x:p.x,y:p.y,c:p.cells,name:p.name}}''')
        await pg.wait_for_timeout(1200)
        # zone owner lookup & hit on a zone cell
        c=v['c'][0]
        o=await pg.evaluate(f'__vg.zoneOf({c[0]},{c[1]})&&__vg.zoneOf({c[0]},{c[1]}).name')
        chk('zoneOf(zone cell) = village',o==v['name'],o)
        # hover over zone cell -> zoneHov set + tooltip
        pos=await pg.evaluate(f'''()=>{{const r=document.getElementById('map').getBoundingClientRect();return [r.left+__vg.toSX(__vg.wx({c[0]},{c[1]})),r.top+__vg.toSY(__vg.wy({c[0]},{c[1]}))+16*__vg.zoom]}}''')
        await pg.mouse.move(pos[0]-3,pos[1]-3); await pg.mouse.move(pos[0],pos[1]); await pg.wait_for_timeout(500)
        hv=await pg.evaluate('__vg.zoneHov&&__vg.zoneHov.name')
        tip=await pg.evaluate("(()=>{const e=document.getElementById('zoneTip');return e&&e.style.display!=='none'?e.textContent:''})()")
        chk('hover sets zone + tooltip',hv==v['name'] and tip=='Thuộc '+v['name'],[hv,tip])
        await pg.screenshot(path=os.environ.get('OUT','/tmp')+'/game_v3_village.png')
        # tap on the upper part of the village art -> selects the village cell (art hit-test), not the cell behind it
        pt=await pg.evaluate(f'''()=>{{const r=document.getElementById('map').getBoundingClientRect();const x={v['x']},y={v['y']};return [r.left+__vg.toSX(__vg.wx(x,y)),r.top+__vg.toSY(__vg.wy(x,y))+16*__vg.zoom-34*__vg.zoom]}}''')
        under=await pg.evaluate(f"(()=>{{const r=document.getElementById('map').getBoundingClientRect();return __vg.hit({pt[0]}-r.left,{pt[1]}-r.top)}})()")
        await pg.evaluate(f"(()=>{{const r=document.getElementById('map').getBoundingClientRect();__vg.onTap({pt[0]}-r.left,{pt[1]}-r.top)}})()")
        sel=await pg.evaluate('__vg.sel')
        print('under',under,'sel',sel)
        chk('art tap selects the village cell',sel and sel['x']==v['x'] and sel['y']==v['y'],sel)
        print('errors',errs[:5])
        bad404=[e for e in errs if 'realm-timed' not in e and 'stat-formula' not in e]; chk('no unexpected http errors',len(bad404)==0,bad404[:4])
        # v1 and v2 still open
        for m,u in (('v1','/index.html'),('v2','/index.html?map=v2')):
            pg2=await b.new_page(viewport={'width':1300,'height':800}); e2=[]
            pg2.on('pageerror',lambda e: e2.append(str(e)))
            await pwlib.serve(pg2,[])
            try:
                await run(pg2,u,m)
                mi=await pg2.evaluate('({model:__vg.wmap.model,places:__vg.zone.places.length,cm:WMR.cellModel})')
                chk(m+' opens (not cell)',not mi['model'] and not mi['cm'] and mi['places']>0,mi)
            except Exception as ex:
                chk(m+' opens',False,str(ex)[:120])
            chk(m+' no page errors',not e2,e2[:2]); await pg2.close()
        print('ok',ok,'bad',bad)
        await b.close()
asyncio.run(main())
