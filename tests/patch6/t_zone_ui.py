import asyncio, sys, os, json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH','/opt/pw-browsers')
from playwright.async_api import async_playwright
import pwlib
ok=0; bad=0
def chk(name,cond,extra=''):
    global ok,bad
    if cond: ok+=1; print('  ✔',name)
    else: bad+=1; print('  ✖',name,extra)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=pwlib.GL_ARGS)
        pg=await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; puts=[]
        pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pwlib.serve(pg,puts)
        await pg.goto(pwlib.HOST+'/worldmap-editor.html?map=v3')
        await pg.wait_for_function('window.WMS && WMS.st && WMS.st.world && WMS.st.world.places.length>0',timeout=30000)
        await pg.wait_for_timeout(1200)
        # focus a village and select it
        v=await pg.evaluate('''()=>{const w=WMS.st.world;const p=w.places.find(p=>p.kind==='village');WMS.focus(p.x,p.y,1.4);WMS.st.sel.items=[{t:'place',o:p}];WMS.st.sel.tile=null;WMS.selChangedAll();return {id:p.id,x:p.x,y:p.y,n:p.cells.length,name:p.name}}''')
        await pg.wait_for_timeout(600)
        chk('village has 4 cells',v['n']==4)
        # clear + auto-fill via API (same as buttons)
        n0=await pg.evaluate(f'''()=>{{const w=WMS.st.world,p=w.places.find(q=>q.id==="{v['id']}");WMS.cv.zoneClear(p);return (p.cells||[]).length}}''')
        chk('clear -> 0',n0==0)
        iss=await pg.evaluate('''()=>{const r=WMK.run(WMS.st.world,{});return r.issues.filter(i=>i.code.startsWith('zone')).map(i=>i.code)}''')
        chk('map check flags zone-empty',iss.count('zone-empty')==1,iss)
        n1=await pg.evaluate(f'''()=>{{const w=WMS.st.world,p=w.places.find(q=>q.id==="{v['id']}");WMS.cv.zoneAuto(p,true);return p.cells.length}}''')
        chk('auto-fill -> 4',n1==4)
        n2=await pg.evaluate(f'''()=>{{const w=WMS.st.world,p=w.places.find(q=>q.id==="{v['id']}");w.undo();const a=(p.cells||[]).length;w.undo();const b2=(p.cells||[]).length;w.redo();w.redo();return [a,b2,p.cells.length]}}''')
        chk('undo/redo zone',n2==[0,4,4],n2)
        # tool: click a cell owned -> removes, click free neighbor -> adds
        await pg.keyboard.press('o'); await pg.wait_for_timeout(200)
        tool=await pg.evaluate('WMS.st.tool'); chk('hotkey O = zone tool',tool=='zone',tool)
        async def click_cell(x,y):
            pos=await pg.evaluate(f'''()=>{{const r=document.getElementById('map').getBoundingClientRect();const q=WMS.g2s({x}+.5,{y}+.5);return [r.left+q[0],r.top+q[1]]}}''')
            await pg.mouse.move(pos[0],pos[1]); await pg.mouse.down(); await pg.mouse.up(); await pg.wait_for_timeout(120)
        info=await pg.evaluate(f'''()=>{{const w=WMS.st.world,p=w.places.find(q=>q.id==="{v['id']}");return {{cells:p.cells,x:p.x,y:p.y}}}}''')
        c0=info['cells'][0]
        await click_cell(c0[0],c0[1])
        n3=await pg.evaluate(f'''()=>WMS.st.world.places.find(q=>q.id==="{v['id']}").cells.length''')
        chk('click owned cell removes -> 3',n3==3,n3)
        await click_cell(c0[0],c0[1])
        n4=await pg.evaluate(f'''()=>WMS.st.world.places.find(q=>q.id==="{v['id']}").cells.length''')
        chk('click again adds back -> 4',n4==4,n4)
        # exceeding N is refused
        free=await pg.evaluate(f'''()=>{{const w=WMS.st.world,p=w.places.find(q=>q.id==="{v['id']}");const taken=WMR.zoneTaken(w,p);for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){{const x=p.x+dx,y=p.y+dy;if(WMR.zoneOK(w,p,x,y,taken)&&!p.cells.some(c=>c[0]===x&&c[1]===y)&&!(x===p.x&&y===p.y))return [x,y]}}return null}}''')
        await click_cell(free[0],free[1])
        n5=await pg.evaluate(f'''()=>WMS.st.world.places.find(q=>q.id==="{v['id']}").cells.length''')
        chk('over-limit refused (stay 4)',n5==4,n5)
        # blocked cell refused (water)
        wat=await pg.evaluate(f'''()=>{{const w=WMS.st.world;for(let i=0;i<w.tiles.length;i++){{if(w.isBlockedCode(w.tiles[i]))return [i%w.w,(i/w.w)|0]}}return null}}''')
        # remove one so there is room, then try adding a water cell
        await click_cell(c0[0],c0[1])
        await pg.evaluate(f'WMS.focus({wat[0]},{wat[1]},1.0)'); await pg.wait_for_timeout(300)
        await click_cell(wat[0],wat[1])
        n6=await pg.evaluate(f'''()=>WMS.st.world.places.find(q=>q.id==="{v['id']}").cells.length''')
        chk('water cell refused (stay 3)',n6==3,n6)
        # place tool creates 1-cell village + auto 4 cells
        await pg.evaluate(f'WMS.focus({info["x"]},{info["y"]},1.2)'); await pg.wait_for_timeout(300)
        spot=await pg.evaluate(f'''()=>{{const w=WMS.st.world,p=w.places.find(q=>q.id==="{v['id']}");const taken=WMR.zoneTaken(w,p);const own=p.country;for(let r=6;r<14;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){{const x=p.x+dx,y=p.y+dy;if(!w.inb(x,y))continue;const i=y*w.w+x;if(!w.isBlockedCode(w.tiles[i])&&!taken.has(i)&&w.owner[i]===own&&!w.placeAt(x,y)){{let ok=0;for(let a=-3;a<=3;a++)for(let b2=-3;b2<=3;b2++){{const xx=x+a,yy=y+b2;if(w.inb(xx,yy)&&WMR.zoneOK(w,p,xx,yy,taken))ok++}}if(ok>30)return [x,y]}}}}return null}}''')
        await pg.evaluate(f'WMS.focus({spot[0]},{spot[1]},1.2)'); await pg.wait_for_timeout(300)
        await pg.evaluate("WMS.setTool('place'); WMS.st.opt.kind='village'; WMS.st.opt.placeName='Làng thử'")
        before=await pg.evaluate('WMS.st.world.places.length')
        await click_cell(spot[0],spot[1])
        res=await pg.evaluate('''()=>{const w=WMS.st.world;const p=w.places.find(q=>q.name==='Làng thử');return p?{n:(p.cells||[]).length,w:p.w,h:p.h,ring:p.ring}:null}''')
        chk('place tool: 1-cell village with 4 zone cells',res and res['n']==4 and not res['w'] and not res['h'],res)
        # check: 0 errors
        r=await pg.evaluate('''()=>{const r=WMK.run(WMS.st.world,{});return {e:r.errors,w:r.warns,z:r.issues.filter(i=>i.code.startsWith('zone')).map(i=>i.code+':'+i.msg)}}''')
        print('  map check after edits',r)
        # tooltip
        await pg.keyboard.press('v')
        tt=await pg.evaluate('''()=>{const w=WMS.st.world,p=w.places.find(q=>q.name==='Làng thử');const c=p.cells[0];const r=document.getElementById('map').getBoundingClientRect();const q=WMS.g2s(c[0]+.5,c[1]+.5);return {x:r.left+q[0],y:r.top+q[1]}}''')
        await pg.mouse.move(tt['x'],tt['y']); await pg.wait_for_timeout(300); await pg.mouse.move(tt['x']+1,tt['y']+1); await pg.wait_for_timeout(300)
        txt=await pg.evaluate("(()=>{const e=document.getElementById('cvTip');return e&&e.style.display!=='none'?e.textContent:''})()")
        chk('tooltip "Thuộc Làng thử"',txt=='Thuộc Làng thử',txt)
        await pg.screenshot(path=os.environ.get('OUT','/tmp')+'/zone_ui.png')
        chk('no github PUT',len(puts)==0)
        chk('no console errors',len(errs)==0,errs[:4])
        print('ok',ok,'bad',bad)
        await b.close()
asyncio.run(main())
