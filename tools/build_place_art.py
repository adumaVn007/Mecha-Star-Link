#!/usr/bin/env python3
"""Dựng ảnh công trình địa điểm (Kinh đô/Thành/Trấn/Làng) từ ảnh Gemini nền hồng + TÁCH CỜ thành lớp riêng.

Quy trình (đã dùng 2026-12-05): norm() chuẩn hoá nền hồng không thuần -> với mỗi ảnh có cờ trên cột (E[...] liệt kê hộp cờ theo px ảnh nguồn):
  tạo mặt nạ vải cờ theo màu, xoá cờ khỏi ảnh chính bằng inpaint, lưu cờ thành lớp <key>_fl.png cùng toạ độ, chạy tools/prep_sprite.py
  (--info cho biết gốc cắt) rồi quy đổi hộp cờ sang px ảnh ra -> js/wm/wm-flags-data.js (WMR.PLACE_FLAGS).
Dùng:  SRC=/thu_muc_anh_nguon OUT=/thu_muc_ra python3 tools/build_place_art.py [khoá ...]   (anh nguồn: <SRC>/<tên>.png đã qua norm())
Loại cờ: 'pen' = cờ đuôi nheo trên cột (bay theo dải đứng), 'ban' = cờ treo từ xà ngang (đung đưa theo dải ngang).
"""
import json, subprocess, sys, os
import numpy as np, cv2
from PIL import Image, ImageFilter
import os
KIT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','worldmap','kit')+'/'
SRC=os.environ.get('SRC','/tmp/art/src')+'/'; OUT=os.environ.get('OUT','/tmp/art/out')+'/'
KEY=np.array([255.,0.,255.],np.float32)
def norm(src, dst, lo=130, hi=185, boxes=()):
    a=np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    m=np.minimum(a[...,0],a[...,2])-a[...,1]
    t=np.clip((m-lo)/(hi-lo),0,1)[...,None]
    key=np.array([255,0,255],np.float32)
    b=a*(1-t)+key*t
    Image.fromarray(np.clip(b,0,255).astype(np.uint8)).save(dst)

def hsv(a):
    h=cv2.cvtColor(a,cv2.COLOR_RGB2HSV).astype(np.float32); return h[...,0]*2,h[...,1]/255,h[...,2]/255
# bộ lọc màu vải cờ
def cloth_blue(a,H,S,V): return (H>185)&(H<240)&(S>.16)&(V>.30)
def cloth_gold(a,H,S,V): return (H>30)&(H<52)&(S>.45)&(V>.62)
def cloth_red(a,H,S,V): return (a[...,0]>140)&((a[...,0].astype(int)-a[...,1])>62)&(a[...,0]>a[...,2]+30)
def cloth_blue2(a,H,S,V): return (H>170)&(H<260)&(S>.13)&(V>.25)
def any_nonbg(a,H,S,V): return np.ones(a.shape[:2],bool)
PRED={'blue2':cloth_blue2,'blue':cloth_blue,'gold':cloth_gold,'red':cloth_red,'any':any_nonbg}
# k: (nguồn, rộng ra, ô, [(loại,[x0,y0,x1,y1],màu)])
E={
 'k_capital_c2':('kd_td',1024,6,[]), 'k_capital_c3':('kd_dl',1024,6,[]),
 'k_city_c1':('city_ht',1024,4,[]),
 'k_city_c2':('city_td',1024,4,[('pen',[1024,220,1150,284],'any'),('pen',[1386,155,1540,255],'any'),('pen',[278,665,410,730],'any'),('pen',[1798,670,1925,735],'any')]),
 'k_city_c3':('city_dl',1024,4,[('pen',[344,705,475,768],'any'),('pen',[1738,708,1870,775],'any'),('pen',[532,804,606,850],'any'),('pen',[1542,824,1620,878],'any')]),
 'k_fortress_c1':('tran_ht',768,2,[('pen',[824,36,895,82],'any')]),
 'k_fortress_c2':('tran_td',768,2,[('pen',[1082,318,1142,390],'any')]),
 'k_fortress_c3':('tran_dl',768,2,[]),
 'k_village_c1':('lang_ht',640,1,[('ban',[772,88,884,290],'blue2')]),
 'k_village_c2':('lang_td',640,1,[('ban',[822,110,885,268],'any')]),
 'k_village_c3':('lang_dl',640,1,[('ban',[250,330,287,445],'red'),('ban',[400,190,440,275],'red'),('ban',[575,455,625,570],'red'),('ban',[1100,318,1145,420],'red')]),
}
def unmix_layer(px):
    m=np.minimum(px[...,0],px[...,2])-px[...,1]
    c=np.where(m>8,np.clip(m/255.0,0,0.995),0.0)
    alpha=np.clip(((1-c)-0.04)/0.92,0,1)
    F=np.where(c[...,None]>0,(px-KEY*c[...,None])/np.maximum(1-c[...,None],0.02),px)
    return np.clip(F,0,255),alpha
def run(key, only=None):
    srcn,W,cells,flags=E[key]
    a=np.asarray(Image.open(SRC+srcn+'.png').convert('RGB')).copy()
    H,S,V=hsv(a)
    nonbg=(np.minimum(a[...,0],a[...,2]).astype(np.int32)-a[...,1])<245
    mask=np.zeros(a.shape[:2],np.uint8); inst=[]
    for (typ,bb,col) in flags:
        x0,y0,x1,y1=bb; mm=np.zeros(a.shape[:2],bool); mm[y0:y1,x0:x1]=True
        sel=mm&nonbg&PRED[col](a,H,S,V)
        sel=cv2.morphologyEx(sel.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
        kd=9 if typ=='ban' else 5; sel=cv2.dilate(sel,np.ones((kd,kd),np.uint8)).astype(bool)&mm&nonbg
        ys,xs=np.where(sel)
        if len(xs)<30: print('  !! cờ rỗng',key,bb); continue
        mask[sel]=1; inst.append({'t':typ,'x0':int(xs.min()),'y0':int(ys.min()),'x1':int(xs.max())+1,'y1':int(ys.max())+1})
    cloth=a.copy(); base=a
    if mask.any():
        dm=cv2.dilate(mask,np.ones((3,3),np.uint8))
        bgr=cv2.cvtColor(a,cv2.COLOR_RGB2BGR); ip=cv2.inpaint(bgr,dm*255,4,cv2.INPAINT_TELEA); base=cv2.cvtColor(ip,cv2.COLOR_BGR2RGB)
        # cờ: chỉ giữ pixel trong mask (nới 1px), còn lại về hồng để gỡ trộn
        cl=a.copy(); cl[dm==0]=KEY.astype(np.uint8); cloth=cl
        # inpaint có thể để lại ám hồng nhạt -> chuẩn hoá lại nền
        m2=np.minimum(base[...,0],base[...,2]).astype(np.float32)-base[...,1]; t=np.clip((m2-130)/(185-130),0,1)[...,None]
        base=np.clip(base.astype(np.float32)*(1-t)+KEY*t,0,255).astype(np.uint8)
    Image.fromarray(base).save(OUT+key+'_src.png')
    info=OUT+key+'_info.json'
    sl=os.environ.get('SLAB','auto')
    r=subprocess.run(['python3',os.path.join(os.path.dirname(os.path.abspath(__file__)),'prep_sprite.py'),OUT+key+'_src.png',OUT+key+'.png','--width',str(W),'--cells',str(cells),'--slab',sl,'--iso','auto','--fade','0.0','--info',info],capture_output=True,text=True)
    print(key, r.stdout.strip().replace('\n',' | ')[:200], r.stderr[-200:])
    inf=json.load(open(info)); sc=W/inf['cw']
    meta=[]
    if inst:
        px=cloth.astype(np.float32); F,al=unmix_layer(px)
        rgba=np.dstack([F,al*255]).astype(np.uint8)
        x0,y0=inf['x0'],inf['y0']; crop=rgba[y0:, x0:x0+inf['cw']]
        Hh=int(round(crop.shape[0]*sc)); 
        im=Image.fromarray(crop,'RGBA').convert('RGBa').resize((W,Hh),Image.LANCZOS).convert('RGBA')
        maxy=0
        for it in inst:
            bx0=(it['x0']-x0)*sc; by0=(it['y0']-y0)*sc; bx1=(it['x1']-x0)*sc; by1=(it['y1']-y0)*sc
            meta.append({'t':it['t'],'x':round(bx0,1),'y':round(by0,1),'w':round(bx1-bx0,1),'h':round(by1-by0,1)}); maxy=max(maxy,by1)
        im=im.crop((0,0,W,min(Hh,int(maxy)+8))); im.save(OUT+key+'_fl.png')
    return meta, inf
if __name__=='__main__':
    keys=sys.argv[1:] or list(E)
    res={}
    for k in keys: res[k]=run(k)[0]
    json.dump(res,open(OUT+'flags_meta.json','w'),ensure_ascii=False,indent=1)
