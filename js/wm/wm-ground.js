/* wm-ground.js — render nền Worldmap dùng chung cho game (index.html) và Studio (worldmap-editor.html).

   Kỹ thuật mượn từ engine lớn:
   • Unreal Landscape / Unity Terrain: "splat map" + texture array. Mỗi ô là 1 texel điều khiển (loại đất, quốc gia); shader trộn 4 ô lân cận
     bằng nội suy song tuyến + height-blend (độ sáng của chính texture làm "độ cao") + nhiễu → chỗ giáp cỏ/cát/nước tự mềm, KHÔNG cần mask vẽ tay.
   • Godot RenderingServer: sửa 1 ô chỉ cập nhật đúng vùng texel đã đổi (dirty rect), không bake lại gì.
   • Unity/Unreal: mipmap + anisotropic filtering, texture chiếu theo toạ độ THẾ GIỚI (tileable 512px = 8×8 ô) nên liền mạch xuyên mọi ô.
   • Unreal View Modes / Show Flags: Lit, Flat (palette), Ownership, Collision, Layer-ID; lưới / viền quốc gia / chunk vẽ ngay trong shader.
   • Không có WebGL2 → tự lùi về Canvas2D (không trộn, vẫn dùng đúng texture). Mất context (iOS nền) → tự dựng lại.
   Phụ thuộc: worldmap-gen.js (WM.TERRAIN), wm-textures.js. Dữ liệu vào: {w,h,tiles:Uint8Array,owner:Uint8Array,countries:[{id,color}]}. */
(function (g) {
  'use strict';
  var WMR = g.WMR = g.WMR || {};
  var TEXN = 512, NLAYER = 24, VS = '#version 300 es\nvoid main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.0-1.0,0.0,1.0);}';

  var FS = [
    '#version 300 es', 'precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;',
    'uniform vec2 uRes,uView,uCam;uniform float uDpr,uZoom,uTime,uAnim,uTexCells,uSoft,uNoise,uHeight;uniform ivec2 uMap;',
    'uniform sampler2D uCtrl;uniform sampler2DArray uTex;uniform int uLut[64];uniform float uBias[24];uniform vec3 uFlat[24];uniform vec3 uOwn[4];',
    'uniform int uWater,uWaterT,uSwamp,uMode,uFlags;uniform vec4 uSeaT;uniform float uSnow;out vec4 oc;',
    'float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
    'vec4 fetch(ivec2 c){return texelFetch(uCtrl,clamp(c,ivec2(0),uMap-ivec2(1)),0);}',
    'int terr(vec4 c){return int(c.r*255.+.5);}int ownr(vec4 c){return int(c.g*255.+.5);}',
    'int layerOf(vec4 c){return uLut[min(terr(c),15)*4+min(ownr(c),3)];}',
    'int nbOwn(ivec2 c,int own){if(c.x<0||c.y<0||c.x>=uMap.x||c.y>=uMap.y)return own;vec4 t=texelFetch(uCtrl,c,0);if(terr(t)==uWaterT)return own;return ownr(t);}',
    'vec3 samp(int L,vec2 g,vec2 dx,vec2 dy){vec2 uv=g/uTexCells;vec2 ddx=dx/uTexCells,ddy=dy/uTexCells;',
    '#ifdef WATERANIM', 'if(L==uWater&&uAnim>0.){float t=uTime;float zf=smoothstep(.22,.6,uZoom);',
    'vec2 w1=vec2(vn(g*.5+vec2(t*.21,t*.13)),vn(g*.5+vec2(-t*.15,t*.23)+7.3))-.5;vec2 w2=vec2(vn(g*1.6+vec2(-t*.46,t*.33)),vn(g*1.6+vec2(t*.38,t*.47)+3.1))-.5;',
    'vec2 wp=w1*.075+w2*.022;vec2 o=vec2(t*.017,t*.011);',
    'vec3 a=textureGrad(uTex,vec3(uv+o+wp,float(L)),ddx,ddy).rgb;vec3 b=textureGrad(uTex,vec3(uv*1.37-o*1.6+.37-wp*1.3,float(L)),ddx*1.37,ddy*1.37).rgb;vec3 w=(a+b)*.5;',
    'vec2 gq=mat2(.825,-.565,.565,.825)*g;float rA=1.-abs(2.*vn(gq*vec2(1.5,2.6)+vec2(t*.8,-t*.45))-1.);float rB=1.-abs(2.*vn(gq*vec2(2.7,1.7)+vec2(-t*.62,t*.7)+11.)-1.);',
    'float crest=smoothstep(.86,.985,rA)*smoothstep(.5,.85,rB+.3*rA);w+=vec3(.52,.68,.72)*crest*.15*zf;',
    'float sp=smoothstep(.9,.99,vn(g*8.+vec2(t*.6,t*.4)))*smoothstep(.45,.85,vn(g*1.1-vec2(t*.22,-t*.17)));w+=vec3(1.,.97,.86)*sp*.42*zf;',
    'w*=.94+.12*vn(g*.33+t*.13);return w;}', '#endif',
    'if(L==uSwamp&&uMode==0){float t=uAnim>0.?uTime:0.;float zf=smoothstep(.22,.6,uZoom);',
    'vec3 b0=textureGrad(uTex,vec3(uv,float(L)),ddx,ddy).rgb;float pl=smoothstep(.36,.22,dot(b0,vec3(.299,.587,.114)));',
    'vec2 wv=vec2(vn(g*1.1+vec2(t*.12,t*.08)),vn(g*1.1+vec2(-t*.1,t*.14)+5.))-.5;',
    'vec3 c=textureGrad(uTex,vec3(uv+wv*.025*pl,float(L)),ddx,ddy).rgb;',
    'vec3 wc=vec3(.11,.21,.19)+vec3(.09,.15,.14)*vn(g*.7+t*.05);c=mix(c,wc,pl*.62);',
    'float rp=1.-abs(2.*vn(g*vec2(2.2,3.4)+vec2(t*.3,-t*.2))-1.);c+=vec3(.5,.72,.62)*smoothstep(.9,.99,rp)*pl*.2*zf;',
    'float sg=smoothstep(.93,.995,vn(g*7.+vec2(t*.5,t*.3)))*pl;c+=vec3(1.,.97,.8)*sg*.32*zf;',
    'c=mix(c,vec3(.34,.5,.2),smoothstep(.55,.8,vn(g*3.+4.))*pl*.3);return c;}',
    'vec3 c=textureGrad(uTex,vec3(uv,float(L)),ddx,ddy).rgb;',
    '#ifdef ANTI', 'vec2 uv2=vec2(uv.y,-uv.x)*.8+vec2(.31,.57);vec3 c2=textureGrad(uTex,vec3(uv2,float(L)),vec2(ddx.y,-ddx.x)*.8,vec2(ddy.y,-ddy.x)*.8).rgb;c=mix(c,c2,smoothstep(.42,.58,vn(g*.085+float(L)*7.1)));', '#endif',
    '#ifdef MACRO', 'c*=.9+.2*vn(g*.06+float(L)*3.7);', '#endif', 'return c;}',
    'void main(){',
    'vec2 fr=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;vec2 W=uCam+(fr-uView*.5)/uZoom;',
    'vec2 g=vec2((W.x/32.+W.y/16.)*.5,(W.y/16.-W.x/32.)*.5);',
    'vec2 gdx=vec2(dFdx(g.x),dFdy(g.x)),gdy=vec2(dFdx(g.y),dFdy(g.y));vec2 dX=vec2(dFdx(g.x),dFdx(g.y)),dY=vec2(dFdy(g.x),dFdy(g.y));',
    'float sx=max(length(gdx),1e-6),sy=max(length(gdy),1e-6);',
    'float eM=min(min(g.x,float(uMap.x)-g.x)/sx,min(g.y,float(uMap.y)-g.y)/sy);if(eM<-1.)discard;float aM=clamp(eM+.5,0.,1.);',
    'vec2 gc=clamp(g,vec2(.0),vec2(uMap)-vec2(.001));ivec2 cell=ivec2(floor(gc));vec2 lf=gc-vec2(cell);',
    'vec2 uvv=gc-.5;ivec2 i0=ivec2(floor(uvv));vec2 f=uvv-vec2(i0);',
    'vec4 c0=fetch(i0),c1=fetch(i0+ivec2(1,0)),c2=fetch(i0+ivec2(0,1)),c3=fetch(i0+ivec2(1,1));',
    'int Lk[4];float Wk[4];Lk[0]=layerOf(c0);Lk[1]=layerOf(c1);Lk[2]=layerOf(c2);Lk[3]=layerOf(c3);',
    'Wk[0]=(1.-f.x)*(1.-f.y);Wk[1]=f.x*(1.-f.y);Wk[2]=(1.-f.x)*f.y;Wk[3]=f.x*f.y;',
    'for(int a=0;a<4;a++){if(Wk[a]<=0.)continue;for(int b=a+1;b<4;b++){if(Lk[b]==Lk[a]&&Wk[b]>0.){Wk[a]+=Wk[b];Wk[b]=0.;}}}',
    'if((uFlags&16)!=0&&uMode==0){Lk[0]=layerOf(fetch(cell));Wk[0]=1.;Wk[1]=0.;Wk[2]=0.;Wk[3]=0.;}',
    'int dom=Lk[0];float dw=Wk[0];int nAct=0;for(int k=0;k<4;k++){if(Wk[k]>.0005){nAct++;if(Wk[k]>dw){dw=Wk[k];dom=Lk[k];}}}',
    'vec3 col;',
    'if(uMode==1||uMode==2){col=vec3(0.);for(int k=0;k<4;k++)col+=uFlat[Lk[k]]*Wk[k];}',
    'else if(uMode==4){col=vec3(hash(vec2(float(dom),1.)),hash(vec2(float(dom),2.)),hash(vec2(float(dom),3.)))*.8+.1;}',
    'else if(nAct<=1){vec2 gT=g;if((uFlags&16)!=0&&dom!=uWater)gT+=vec2(hash(vec2(cell)+3.7),hash(vec2(cell)+9.1))*uTexCells*.9;col=samp(dom,gT,dX,dY);}',
    'else{vec3 cs[4];float s[4];float m=-9.;',
    'for(int k=0;k<4;k++){s[k]=-9.;if(Wk[k]>.0005){cs[k]=samp(Lk[k],g,dX,dY);float lum=dot(cs[k],vec3(.299,.587,.114));',
    's[k]=Wk[k]+uBias[Lk[k]]+(lum-.5)*uHeight+(vn(g*2.2+float(k)*13.7+float(Lk[k])*5.3)-.5)*uNoise;m=max(m,s[k]);}}',
    'vec3 acc=vec3(0.);float as=0.;for(int k=0;k<4;k++){if(Wk[k]>.0005){float a=clamp((s[k]-(m-uSoft))/uSoft,0.,1.);acc+=cs[k]*a;as+=a;}}col=acc/max(as,1e-4);}',
    'vec4 cc=fetch(cell);int own=min(ownr(cc),3);',
    '#ifdef WATERANIM', 'if(uAnim>0.&&uMode==0&&nAct>1){float ww=0.;for(int k=0;k<4;k++)if(Lk[k]==uWater)ww+=Wk[k];',
    'if(ww>.42&&ww<.97){float zf=smoothstep(.3,.7,uZoom);float ph=.5+.5*sin(uTime*1.5+vn(g*1.3)*6.283);float thr=.62+.09*ph;float band=smoothstep(.5,thr-.04,ww)*(1.-smoothstep(thr,thr+.2,ww));',
    'float lace=smoothstep(.3,.62,vn(g*5.5+vec2(uTime*.35,-uTime*.2)));float line=smoothstep(.66,.7,ww)*(1.-smoothstep(.7,.74,ww+.03*ph))*.5;col=mix(col,vec3(.94,.98,.96),clamp(band*lace*.6+line*lace,0.,1.)*zf);}}', '#endif',
    'if(uMode==2){float l=dot(col,vec3(.299,.587,.114));col=vec3(l)*.35+(own>0?uOwn[own]*.6:vec3(.18));}',
    'if(uMode==3){bool bl=cc.b>.5;col=bl?mix(col*.55,vec3(.92,.2,.18),.6):col*.8;if(bl&&fract((fr.x+fr.y)/9.)>.5)col=mix(col,vec3(1.,.55,.4),.25);}',
    'if(own>0&&(uFlags&4)!=0&&uMode!=2)col=mix(col,uOwn[own],.15);',
    'if(own>0&&(uFlags&8)!=0){float d=1e3;if(nbOwn(cell+ivec2(-1,0),own)!=own)d=min(d,lf.x/sx);if(nbOwn(cell+ivec2(1,0),own)!=own)d=min(d,(1.-lf.x)/sx);if(nbOwn(cell+ivec2(0,-1),own)!=own)d=min(d,lf.y/sy);if(nbOwn(cell+ivec2(0,1),own)!=own)d=min(d,(1.-lf.y)/sy);',
    'float lw=max(uZoom,.6);float gl=(1.-smoothstep(0.,6.*lw,d))*.3;float co=1.-smoothstep(2.*lw-.7,2.*lw+.7,d);col=mix(col,uOwn[own],gl);col=mix(col,uOwn[own],co);}',
    'if(uMode==0&&(uSeaT.a>0.||uSnow>0.)){bool lw=(dom==uWater);col=mix(col,uSeaT.rgb,uSeaT.a*(lw?.4:1.));',
    'if(lw){col=mix(col,vec3(.62,.74,.82),uSnow*.2);}else if(uSnow>0.){float n1=vn(g*2.3)*.6+vn(g*7.1)*.4;float cov=smoothstep(.12,.5,uSnow*1.1-(1.-n1)*.5);col=mix(col,vec3(.92,.95,.99)*(.94+.06*vn(g*5.)),cov*.88);}}',
    'if((uFlags&16)!=0&&uMode==0){float h=hash(vec2(cell)*1.31+5.7);bool wt=(dom==uWater);float wk=wt?.4:1.;float tf=smoothstep(3.,10.,1./max(sx,sy));',
    'col*=1.+((h-.5)*.12+((((cell.x+cell.y)&1)==0)?.02:-.02))*wk;',
    'float dg=min(min(lf.x/sx,(1.-lf.x)/sx),min(lf.y/sy,(1.-lf.y)/sy));float ln=1.-smoothstep(.5,1.6,dg);col=mix(col,col*.6,ln*.55*tf*wk);',
    'float bu=min(lf.x/sx,lf.y/sy),bd=min((1.-lf.x)/sx,(1.-lf.y)/sy);col+=vec3(.05)*(1.-smoothstep(1.6,5.5,bu))*tf*wk;col-=vec3(.06)*(1.-smoothstep(1.6,5.5,bd))*tf*wk;}',
    'if((uFlags&1)!=0){float dg=min(min(lf.x/sx,(1.-lf.x)/sx),min(lf.y/sy,(1.-lf.y)/sy));col=mix(col,vec3(1.),(1.-smoothstep(.4,1.2,dg))*.15);}',
    'if((uFlags&2)!=0){vec2 q=abs(fract(g/16.+.5)-.5)*16.;float dc=min(q.x/sx,q.y/sy);col=mix(col,vec3(1.,.35,.85),(1.-smoothstep(.8,2.,dc))*.8);}',
    'oc=vec4(col*aM,aM);}'
  ].join('\n');

  function supportsGL() { try { var c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch (e) { return false; } }
  WMR.supportsGL = supportsGL;

  function Ground(canvas, opts) {
    opts = opts || {};
    this.canvas = canvas; this.world = null; this.assets = {}; this.cw = 0; this.ch = 0; this.dpr = 1;
    this.set({ mode: 0, grid: false, chunks: false, tint: false, borders: true, anim: false, quality: opts.quality == null ? 2 : opts.quality, soft: .28, noise: .38, height: .32, cliffs: true, cliffH: 150 });
    this.layers = []; this.L = {}; this.lut = new Int32Array(64); this.stats = { backend: '?', layers: 0, art: 0, uploads: 0 };
    this.cliffImg = {}; this._pendingUp = {}; this._mip = false; this._progs = {}; this._srcs = {}; this.lost = false; this._cb = []; this.ov = null;
    var T = g.WM.TERRAIN; for (var i = 0; i < T.length; i++) this.layers.push({ key: T[i].k, terr: i, owner: 0 });
    WMR.VARIANT_BASES.forEach(function (b) { for (var o = 1; o <= 3; o++) this.layers.push({ key: b + '@' + o, terr: g.WM.tIndex[b], owner: o }); }, this);
    this.layers.forEach(function (l, i) { l.i = i; this.L[l.key] = l; }, this);
    this.useGL = !opts.force2d && this._initGL();
    if (!this.useGL) { this.ctx2 = canvas.getContext('2d'); this.stats.backend = 'canvas2d'; }
    var me = this;
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); me.lost = true; }, false);
    canvas.addEventListener('webglcontextrestored', function () { me.lost = false; me._progs = {}; me._initGL(true); me._needAllUp = true; me.sync(true); me.requestRedraw(); }, false);
    if (opts.world) this.setWorld(opts.world);
    if (opts.assets) this.setAssets(opts.assets); else this.setAssets({});
  }
  var P = Ground.prototype;
  P.set = function (o) { for (var k in o) { if (k === 'quality' && this.quality !== o[k]) this._qDirty = true; this[k] = o[k]; } return this; };
  P.onRedraw = function (f) { this._cb.push(f); };
  P.requestRedraw = function () { for (var i = 0; i < this._cb.length; i++) this._cb[i](); };

  /* ---------- GL init ---------- */
  P._initGL = function (again) {
    var gl = this.canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return false; this.gl = gl; this.stats.backend = 'webgl2';
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.texArr = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArr);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, TEXN, TEXN, NLAYER);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    var ex = gl.getExtension('EXT_texture_filter_anisotropic'); if (ex) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ex.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ex.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    this.ctrlTex = null; this.ctrlW = 0; this.ctrlH = 0; this._needAllUp = true;
    if (again && this.world) this._allocCtrl();
    return true;
  };
  P._prog = function () {
    var q = this.quality | 0, key = q + (this.anim ? 'a' : '') + (this.crisp ? 'c' : ''), gl = this.gl;
    if (this._progs[key]) return this._progs[key];
    var defs = '';
    if (q >= 1 && !this.crisp) defs += '#define MACRO\n'; if (q >= 2 && !this.crisp) defs += '#define ANTI\n'; if (this.anim) defs += '#define WATERANIM\n';
    var fs = FS.replace('#version 300 es', '#version 300 es\n' + defs);
    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('GLSL: ' + gl.getShaderInfoLog(o)); return o; }
    var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('GL link: ' + gl.getProgramInfoLog(p));
    var u = {}; ['uRes', 'uView', 'uCam', 'uDpr', 'uZoom', 'uTime', 'uAnim', 'uTexCells', 'uSoft', 'uNoise', 'uHeight', 'uMap', 'uCtrl', 'uTex', 'uWater', 'uWaterT', 'uSwamp', 'uMode', 'uFlags', 'uSeaT', 'uSnow', 'uLut[0]', 'uBias[0]', 'uFlat[0]', 'uOwn[0]'].forEach(function (n) { u[n] = gl.getUniformLocation(p, n); });
    return this._progs[key] = { p: p, u: u };
  };

  /* ---------- Dữ liệu thế giới ---------- */
  P._allocCtrl = function () {
    var gl = this.gl, w = this.world; if (!gl) return;
    if (this.ctrlTex) gl.deleteTexture(this.ctrlTex);
    this.ctrlTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.ctrlTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w.w, w.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.ctrl);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.ctrlW = w.w; this.ctrlH = w.h;
  };
  P.setWorld = function (w) {
    this.world = w; var n = w.w * w.h; this.ctrl = new Uint8Array(n * 4);
    this._fillCtrl(0, 0, w.w - 1, w.h - 1);
    if (this.gl && !this.lost) this._allocCtrl();
    this._buildOverview(); this._colors(); this._buildLut(); this.requestRedraw();
  };
  P._fillCtrl = function (x0, y0, x1, y1) {
    var w = this.world, T = g.WM.TERRAIN, W = w.w, c = this.ctrl, used = this.used || (this.used = new Uint8Array(64)), WL = g.WM.tIndex.wall, own = !!(this.assets && this.assets.t_wall && this.assets.t_wall.src) || this.wallGround === 'own';
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var i = y * W + x, t = w.tiles[i], o = i * 4, te = (t === WL && !own) ? this._wallBase(x, y) : t;   /* dưới chân tường = đất xung quanh (không còn tấm nền đá xám) */
      used[Math.min(te, 15) * 4 + Math.min(w.owner[i], 3)] = 1; c[o] = te; c[o + 1] = w.owner[i]; c[o + 2] = (T[t] && T[t].block) ? 255 : 0; c[o + 3] = 255;
    }
  };
  /* địa hình nền dưới 1 ô tường: loại đất liền chiếm đa số trong bán kính 3 (gần có trọng số cao hơn); không có đất liền thì lấy nước; không có gì -> cỏ */
  P._wallBase = function (x, y) {
    var w = this.world, W = w.w, WL = g.WM.tIndex.wall, WT = g.WM.tIndex.water, land = {}, wat = 0, best = -1, bs = 0, k;
    for (var dy = -3; dy <= 3; dy++) for (var dx = -3; dx <= 3; dx++) {
      var xx = x + dx, yy = y + dy; if (!dx && !dy || xx < 0 || yy < 0 || xx >= W || yy >= w.h) continue;
      var t = w.tiles[yy * W + xx]; if (t === WL) continue; var wt = 4 - Math.max(Math.abs(dx), Math.abs(dy)) + 0.01 * (Math.abs(dx) + Math.abs(dy) === 1);
      if (t === WT) wat += wt; else land[t] = (land[t] || 0) + wt;
    }
    for (k in land) if (land[k] > bs) { bs = land[k]; best = +k; }
    return best >= 0 ? best : (wat > 0 ? WT : g.WM.tIndex.grass);
  };
  /* gọi mỗi khung: lấy dirty từ world rồi đẩy lên GPU */
  P.sync = function (force) {
    var w = this.world; if (!w) return;
    var d = w.consumeDirty ? w.consumeDirty() : null;
    if (force) d = { x0: 0, y0: 0, x1: w.w - 1, y1: w.h - 1 };
    if (this.ctrl.length !== w.w * w.h * 4) { this.setWorld(w); return; }
    if (!d) return;
    d.x0 = Math.max(0, d.x0 - 3); d.y0 = Math.max(0, d.y0 - 3); d.x1 = Math.min(w.w - 1, d.x1 + 3); d.y1 = Math.min(w.h - 1, d.y1 + 3);
    this._fillCtrl(d.x0, d.y0, d.x1, d.y1);
    if (this.gl && !this.lost && this.ctrlTex) {
      var gl = this.gl, W = w.w; gl.bindTexture(gl.TEXTURE_2D, this.ctrlTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, d.y0, W, d.y1 - d.y0 + 1, gl.RGBA, gl.UNSIGNED_BYTE, this.ctrl.subarray(d.y0 * W * 4, (d.y1 + 1) * W * 4));
    }
    this._paintOverview(d.x0, d.y0, d.x1, d.y1);
  };
  P.markDirty = function (x0, y0, x1, y1) { var w = this.world; if (!w) return; if (w.dirty === undefined) return; var d = w.dirty; if (!d) w.dirty = { x0: x0, y0: y0, x1: x1, y1: y1 }; else { d.x0 = Math.min(d.x0, x0); d.y0 = Math.min(d.y0, y0); d.x1 = Math.max(d.x1, x1); d.y1 = Math.max(d.y1, y1); } };

  /* ---------- Texture lớp đất ---------- */
  P._hasArt = function (key) { var a = this.assets['t_' + key]; return !!(a && a.src); };
  P._variantOn = function (l) { if (l.owner === 0) return true; var base = g.WM.TERRAIN[l.terr].k; return this._hasArt(l.key) || (!this._hasArt(base) && !!WMR.PALETTE[l.key]); };
  P._buildLut = function () {
    var T = g.WM.TERRAIN, me = this, base = {}; this.layers.forEach(function (l) { if (l.owner === 0) base[l.terr] = l.i; });
    for (var t = 0; t < 16; t++) for (var o = 0; o < 4; o++) { var li = base[Math.min(t, T.length - 1)] || 0; if (o > 0 && T[t]) { var v = me.L[T[t].k + '@' + o]; if (v && me._variantOn(v)) li = v.i; } this.lut[t * 4 + o] = li; }
  };
  P._colors = function () {
    var f = new Float32Array(NLAYER * 3), b = new Float32Array(NLAYER); this.layers.forEach(function (l) {
      var pal = WMR.PALETTE[l.key] || WMR.PALETTE[g.WM.TERRAIN[l.terr].k], c = WMR.hex(pal[1]); f[l.i * 3] = c[0] / 255; f[l.i * 3 + 1] = c[1] / 255; f[l.i * 3 + 2] = c[2] / 255; b[l.i] = WMR.BIAS[g.WM.TERRAIN[l.terr].k] || 0;
    }); this.flat = f; this.bias = b;
    var own = new Float32Array(12), cs = (this.world && this.world.countries) || g.WM.COUNTRIES;
    for (var i = 0; i < cs.length; i++) { var id = cs[i].id; if (id >= 1 && id <= 3) { var c = WMR.hex(cs[i].color); own[id * 3] = c[0] / 255; own[id * 3 + 1] = c[1] / 255; own[id * 3 + 2] = c[2] / 255; } }
    this.ownCols = own;
  };
  /* assets: {'t_grass':{src},'t_grass@1':{src},'c_vach_da':{src}, ...}  — src đổi thì tải lại, bỏ thì quay về procedural */
  P.setAssets = function (assets) {
    var hadWA = !!(this.assets && this.assets.t_wall && this.assets.t_wall.src); this.assets = assets || {}; var me = this;
    if (this.world && this.ctrl && hadWA !== !!(this.assets.t_wall && this.assets.t_wall.src)) { this._fillCtrl(0, 0, this.world.w - 1, this.world.h - 1); if (this.gl && !this.lost && this.ctrlTex) this.markDirty(0, 0, this.world.w - 1, this.world.h - 1); }
    this.layers.forEach(function (l) {
      var a = me.assets['t_' + l.key], src = a && a.src ? a.src : '';
      if (src) { if (me._srcs[l.key] !== src) { me._srcs[l.key] = src; me._loadImg(src, function (im) { if (me._srcs[l.key] !== src) return; me._setLayerImage(l, im); }); } }
      else if (me._srcs[l.key] || l.art) { delete me._srcs[l.key]; l.art = false; l.canvas = null; }
    });
    ['c_vach_da', 'c_vach_thac', 'c_vach_goc'].forEach(function (k) { var a = me.assets[k] || (WMR.kitAsset && WMR.kitAsset(k)); if (a && a.src) { if (me.cliffImg[k] && me.cliffImg[k].src === a.src) return; var o = me.cliffImg[k] = { src: a.src, el: null }; me._loadImg(a.src, function (im) { o.el = im; me.requestRedraw(); }); } else delete me.cliffImg[k]; });
    this._buildLut(); this._colors(); this._paintOverview(0, 0, (this.world ? this.world.w : 1) - 1, (this.world ? this.world.h : 1) - 1); this.requestRedraw();
  };
  P._loadImg = function (src, cb) { var im = new Image(); if (WMR.needCors(src)) im.crossOrigin = 'anonymous'; im.onload = function () { cb(im); }; im.onerror = function () { if (g.console) console.warn('WMR: không tải được ảnh', src.slice(0, 80)); }; im.src = src; };
  P._setLayerImage = function (l, im) {
    var c = document.createElement('canvas'); c.width = c.height = TEXN; var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, TEXN, TEXN);
    l.canvas = c; l.art = true; l.w0 = im.naturalWidth; l.h0 = im.naturalHeight; this._queueUp(l); this._buildLut(); this._colors(); this.requestRedraw();
  };
  P._procLayer = function (l) {
    var me = this, key = l.key, base = g.WM.TERRAIN[l.terr].k;
    if (l.owner && !this._variantOn(l)) { l.canvas = null; return; }
    if (!WMR.hasProc(base)) { var c0 = document.createElement('canvas'); c0.width = c0.height = TEXN; var x0 = c0.getContext('2d'); x0.fillStyle = WMR.PALETTE[base] ? WMR.PALETTE[base][1] : '#777'; x0.fillRect(0, 0, TEXN, TEXN); l.canvas = c0; l.art = false; this._queueUp(l); return; }
    var s = WMR.procTexture(key, 192), c = document.createElement('canvas'); c.width = c.height = TEXN; var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, TEXN, TEXN);
    l.canvas = c; l.art = false; this._queueUp(l);
  };
  /* sinh texture procedural cho lớp đang được dùng mà chưa có ảnh */
  P._ensureProc = function () {
    var me = this, used = this.used || [], T = g.WM.TERRAIN; if (!used.length) return;
    this.layers.forEach(function (l) {
      if (l.canvas) return; if (me._srcs[l.key]) { /* ảnh đang tải: dùng tạm procedural của lớp gốc nếu là biến thể thì bỏ qua */ }
      var isUsed = false; if (l.owner === 0) { for (var o = 0; o < 4; o++) if (used[l.terr * 4 + o]) isUsed = true; } else isUsed = !!used[l.terr * 4 + l.owner];
      if (isUsed && (l.owner === 0 || me._variantOn(l))) me._procLayer(l);
    });
    if (this._pendingUp && Object.keys(this._pendingUp).length) this._needMip = true;
  };
  P._queueUp = function (l) { this._pendingUp[l.i] = l; this._needMip = true; };
  P._flushTex = function () {
    var gl = this.gl, any = false, me = this;
    if (this._needAllUp) { this.layers.forEach(function (l) { if (l.canvas) me._pendingUp[l.i] = l; }); this._needAllUp = false; }
    for (var i in this._pendingUp) { var l = this._pendingUp[i]; if (!l.canvas) continue; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArr); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l.i, TEXN, TEXN, 1, gl.RGBA, gl.UNSIGNED_BYTE, l.canvas); any = true; this.stats.uploads++; }
    this._pendingUp = {};
    if (any || this._needMip) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArr); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); this._needMip = false; }
    this.stats.art = this.layers.filter(function (l) { return l.art; }).length;
  };
  /* ảnh hiện dùng của 1 lớp (để Content Browser vẽ thumbnail) */
  P.layerCanvas = function (key) { var l = this.L[key]; return l ? l.canvas : null; };
  P.layerInfo = function () { return this.layers.map(function (l) { return { key: l.key, art: !!l.art, active: l.owner === 0 || this._variantOn(l), canvas: l.canvas }; }, this); };

  /* ---------- Render ---------- */
  P.resize = function (cw, ch, dpr) {
    if (cw === this.cw && ch === this.ch && dpr === this.dpr) return; this.cw = cw; this.ch = ch; this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(cw * dpr)); this.canvas.height = Math.max(1, Math.round(ch * dpr)); this.canvas.style.width = cw + 'px'; this.canvas.style.height = ch + 'px';
  };
  P.render = function (view) {
    if (!this.world) return; this.resize(view.cw, view.ch, view.dpr);
    if (!this.useGL) return this._render2d(view);
    if (this.lost) return; var gl = this.gl;
    this.sync(); this._ensureProc(); this._flushTex();
    if (this._qDirty) { this._qDirty = false; }
    var pr; try { pr = this._prog(); } catch (e) { if (g.console) console.error(e); this.useGL = false; this.stats.backend = 'canvas2d(lỗi shader)'; return; }
    var u = pr.u, fl = (this.grid ? 1 : 0) | (this.chunks ? 2 : 0) | (this.tint ? 4 : 0) | (this.borders ? 8 : 0) | (this.tile ? 16 : 0);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND);
    gl.useProgram(pr.p);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height); gl.uniform2f(u.uView, view.cw, view.ch); gl.uniform2f(u.uCam, view.camx, view.camy);
    gl.uniform1f(u.uDpr, view.dpr); gl.uniform1f(u.uZoom, view.zoom); gl.uniform1f(u.uTime, view.time || 0); gl.uniform1f(u.uAnim, this.anim ? 1 : 0);
    gl.uniform1f(u.uTexCells, WMR.TEX_CELLS); gl.uniform1f(u.uSoft, this.crisp ? .09 : this.soft); gl.uniform1f(u.uNoise, this.quality >= 1 ? (this.crisp ? .1 : this.noise) : 0); gl.uniform1f(u.uHeight, this.quality >= 1 ? this.height : 0);
    gl.uniform2i(u.uMap, this.world.w, this.world.h); gl.uniform1i(u.uWater, this.L.water.i); gl.uniform1i(u.uWaterT, g.WM.tIndex.water); gl.uniform1i(u.uSwamp, this.L.swamp ? this.L.swamp.i : -1); gl.uniform1i(u.uMode, this.mode | 0); gl.uniform1i(u.uFlags, fl);
    gl.uniform1iv(u['uLut[0]'], this.lut); gl.uniform1fv(u['uBias[0]'], this.bias); gl.uniform3fv(u['uFlat[0]'], this.flat); gl.uniform3fv(u['uOwn[0]'], this.ownCols);
    gl.uniform4fv(u.uSeaT, this.seaT || [0, 0, 0, 0]); gl.uniform1f(u.uSnow, this.snow || 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.ctrlTex); gl.uniform1i(u.uCtrl, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArr); gl.uniform1i(u.uTex, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /* có đang cần vẽ liên tục không (nước động đang hiện) */
  P.needsAnim = function () { return !!this.anim; };

  /* ---------- Canvas2D dự phòng ---------- */
  P._render2d = function (v) {
    this.sync(); this._ensureProc(); var c = this.ctx2, w = this.world, z = v.zoom, dpr = v.dpr, cw = v.cw, ch = v.ch, i; if (!c) return;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    var cs = [[0, 0], [cw, 0], [0, ch], [cw, ch]].map(function (p) { var a = ((p[0] - cw / 2) / z + v.camx) / 32, b = ((p[1] - ch / 2) / z + v.camy) / 16; return [(a + b) / 2, (b - a) / 2]; });
    var x0 = Math.max(0, Math.floor(Math.min.apply(0, cs.map(function (q) { return q[0]; })) - 2)), x1 = Math.min(w.w - 1, Math.ceil(Math.max.apply(0, cs.map(function (q) { return q[0]; })) + 2));
    var y0 = Math.max(0, Math.floor(Math.min.apply(0, cs.map(function (q) { return q[1]; })) - 2)), y1 = Math.min(w.h - 1, Math.ceil(Math.max.apply(0, cs.map(function (q) { return q[1]; })) + 2));
    var T = g.WM.TERRAIN, hw = 32 * z, hh = 16 * z, X = function (q) { return cw / 2 + (q - v.camx) * z; }, Y = function (q) { return ch / 2 + (q - v.camy) * z; };
    c.imageSmoothingEnabled = true;
    for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) {
      i = y * w.w + x; var px = X((x - y) * 32), py = Y((x + y) * 16), t = w.tiles[i], o = w.owner[i], li = this.lut[Math.min(t, 15) * 4 + Math.min(o, 3)], l = this.layers[li];
      if (px < -hw - 4 || px > cw + hw + 4 || py < -hh * 3 || py > ch + hh * 2) continue;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (this.mode === 1 || !l.canvas) { c.fillStyle = (WMR.PALETTE[l.key] || ['#000', '#777'])[1]; c.beginPath(); c.moveTo(px, py); c.lineTo(px + hw + .5, py + hh); c.lineTo(px, py + 2 * hh + .5); c.lineTo(px - hw - .5, py + hh); c.closePath(); c.fill(); }
      else { c.setTransform(dpr * z * .5, dpr * z * .25, -dpr * z * .5, dpr * z * .25, dpr * px, dpr * py); c.drawImage(l.canvas, (x % 8) * 64, (y % 8) * 64, 64, 64, 0, 0, 64.6, 64.6); c.setTransform(dpr, 0, 0, dpr, 0, 0); }
      if (this.tint && o && this.mode !== 1) { c.fillStyle = (w.countries.filter(function (q) { return q.id === o; })[0] || { color: '#fff' }).color + '26'; c.beginPath(); c.moveTo(px, py); c.lineTo(px + hw, py + hh); c.lineTo(px, py + 2 * hh); c.lineTo(px - hw, py + hh); c.closePath(); c.fill(); }
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineCap = 'round';
    if (this.borders) for (x = x0; x <= x1; x++) for (y = y0; y <= y1; y++) {
      var ow = w.owner[y * w.w + x]; if (!ow) continue; var px2 = X((x - y) * 32), py2 = Y((x + y) * 16), sg = [], WT = g.WM.tIndex.water;
      var diff = function (a, b) { if (a < 0 || b < 0 || a >= w.w || b >= w.h) return false; var j = b * w.w + a; return w.tiles[j] !== WT && w.owner[j] !== ow; };   /* như shader: bỏ qua nước và rìa map */
      if (diff(x, y - 1)) sg.push([px2, py2, px2 + hw, py2 + hh]); if (diff(x + 1, y)) sg.push([px2 + hw, py2 + hh, px2, py2 + 2 * hh]);
      if (diff(x, y + 1)) sg.push([px2, py2 + 2 * hh, px2 - hw, py2 + hh]); if (diff(x - 1, y)) sg.push([px2 - hw, py2 + hh, px2, py2]);
      if (sg.length) { var col = (w.countries.filter(function (q) { return q.id === ow; })[0] || { color: '#fff' }).color; c.beginPath(); sg.forEach(function (s) { c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); }); c.strokeStyle = col + '55'; c.lineWidth = 7 * Math.max(z, .6); c.stroke(); c.strokeStyle = col; c.lineWidth = 2.6 * Math.max(z, .6); c.stroke(); }
    }
    if (this.grid && z >= .6) { c.strokeStyle = '#ffffff22'; c.lineWidth = 1; c.beginPath(); for (x = x0; x <= x1; x++) for (y = y0; y <= y1; y++) { var gx = X((x - y) * 32), gy = Y((x + y) * 16); c.moveTo(gx, gy); c.lineTo(gx + hw, gy + hh); c.lineTo(gx, gy + 2 * hh); c.lineTo(gx - hw, gy + hh); c.closePath(); } c.stroke(); }
  };

  /* ---------- Overview (1 điểm ảnh / ô) — minimap + zoom rất xa ---------- */
  P._buildOverview = function () {
    var w = this.world; this.ov = document.createElement('canvas'); this.ov.width = w.w; this.ov.height = w.h; this.ovc = this.ov.getContext('2d'); this.ovd = this.ovc.createImageData(w.w, w.h);
    this._paintOverview(0, 0, w.w - 1, w.h - 1);
  };
  P._paintOverview = function (x0, y0, x1, y1) {
    var w = this.world; if (!w || !this.ov) return; var W = w.w, d = this.ovd.data, T = g.WM.TERRAIN, cols = {}, me = this;
    (w.countries || []).forEach(function (c) { cols[c.id] = WMR.hex(c.color); });
    var pal = T.map(function (t) { return WMR.hex(WMR.PALETTE[t.k][1]); });
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var i = y * W + x, t = w.tiles[i], o = w.owner[i], c = pal[t] || [0, 0, 0], n = ((x * 73856093 ^ y * 19349663) & 15) - 8, r = c[0] + n, gg = c[1] + n, b = c[2] + n;
      if (o && cols[o]) { var oc = cols[o], edge = false; if (x === 0 || w.owner[i - 1] !== o || x === W - 1 || w.owner[i + 1] !== o || y === 0 || w.owner[i - W] !== o || y === w.h - 1 || w.owner[i + W] !== o) edge = true; var m = edge ? .85 : .22; r = r * (1 - m) + oc[0] * m; gg = gg * (1 - m) + oc[1] * m; b = b * (1 - m) + oc[2] * m; }
      var k = i * 4; d[k] = r; d[k + 1] = gg; d[k + 2] = b; d[k + 3] = 255;
    }
    this.ovc.putImageData(this.ovd, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
  };
  P.drawOverview = function (ctx, x, y, w, h) { if (this.ov) { ctx.imageSmoothingEnabled = false; ctx.drawImage(this.ov, x, y, w, h); } };

  /* ---------- Vách đá ở rìa map (SE: x=W-1, SW: y=H-1) — vẽ lên canvas 2D của host, DƯỚI đối tượng ---------- */
  /* ===== Bộ tường thành mẫu (assets/worldmap/wall/*.png, sinh bởi tools/gen_wall_kit.py) ===== */
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  WMR.KIT_BASE = 'assets/worldmap/wall/';
  WMR.KIT_KEYS = (function () { var a = []; for (var m = 0; m < 16; m++) { a.push('w_' + pad2(m)); a.push('w_' + pad2(m) + '_b'); } return a.concat(['d_gate_x', 'd_gate_y', 'd_tower']); })();
  var KITSET = {}; WMR.KIT_KEYS.forEach(function (k) { KITSET[k] = 1; });
  /* ảnh mặc định của 1 slot (nếu slot thuộc bộ mẫu); dy=8 để đáy ảnh trùng đỉnh dưới của ô (khác icon thường) */
  WMR.needCors = function (src) { if (/^(data|blob):/i.test(src)) return false; if (!/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) return false; try { return new URL(src, g.location.href).origin !== g.location.origin; } catch (e) { return true; } };
  /* ảnh bộ mẫu ngoài thư mục wall/: vách đá (1 ảnh) và núi lớn (nhiều biến thể, engine chọn theo toạ độ ô).
     Cỡ = số ô chiều ngang chân ảnh, dy = 16*Cỡ-8 để đáy ảnh trùng đỉnh dưới hình thoi chân (căn giữa ô). */
  WMR.KIT_EXTRA = { c_vach_da: { src: 'assets/worldmap/kit/c_vach_da.png', s: 1, dy: 0, kit: 1 },
    k_capital_c1: { src: 'assets/worldmap/kit/k_capital_c1.webp', s: 6, dy: 88, kit: 1 },
    k_capital_c2: { src: 'assets/worldmap/kit/k_capital_c2.webp', s: 6, dy: 88, kit: 1 },
    k_capital_c3: { src: 'assets/worldmap/kit/k_capital_c3.webp', s: 6, dy: 88, kit: 1 },
    k_city_c1: { src: 'assets/worldmap/kit/k_city_c1.webp', s: 4, dy: 56, kit: 1 },
    k_city_c2: { src: 'assets/worldmap/kit/k_city_c2.webp', s: 4, dy: 56, kit: 1 },
    k_city_c3: { src: 'assets/worldmap/kit/k_city_c3.webp', s: 4, dy: 56, kit: 1 },
    k_fortress_c1: { src: 'assets/worldmap/kit/k_fortress_c1.webp', s: 2, dy: 24, kit: 1 },
    k_fortress_c2: { src: 'assets/worldmap/kit/k_fortress_c2.webp', s: 2, dy: 24, kit: 1 },
    k_fortress_c3: { src: 'assets/worldmap/kit/k_fortress_c3.webp', s: 2, dy: 24, kit: 1 },
    k_village_c1: { src: 'assets/worldmap/kit/k_village_c1.webp', s: 1, dy: 8, kit: 1 },
    k_village_c2: { src: 'assets/worldmap/kit/k_village_c2.webp', s: 1, dy: 8, kit: 1 },
    k_village_c3: { src: 'assets/worldmap/kit/k_village_c3.webp', s: 1, dy: 8, kit: 1 } };   /* công trình theo QG (1 Hi Thủ, 2 Thiên Đô, 3 Di Luân): chân Cỡ ô, đáy ảnh = đỉnh dưới hình thoi chân */   /* Kinh thành Hi Thủ (QG 1): chân 6 ô, đáy ảnh = đỉnh dưới hình thoi chân */
  WMR.KIT_VAR = { d_mount: 4, d_mount_snow: 4, d_mount_warm: 4, d_mount_fire: 4, d_reed: 2, d_deadtree: 1, d_mangrove: 2, d_willow: 1, d_lily: 2, d_mossrock: 2, d_pillar: 2, d_grave: 1, d_glowlog: 1, d_spiritpond: 1, d_bones: 1,
    d_tree: 2, d_pine: 1, d_sakura: 1, d_boulder: 1, d_ruinpil: 1, d_ruinarch: 1, d_vinestone: 1, d_lotus: 1, d_bush: 1, d_fern: 1, d_flowers: 1, d_shrine: 1, d_gotable: 1, d_well: 1, d_signpost: 1 };
  WMR.KIT_S = { d_reed: 1.15, d_deadtree: 1.5, d_mangrove: 1.7, d_willow: 1.8, d_lily: 1.1, d_mossrock: 1.3, d_pillar: 1.1, d_grave: 1.1, d_glowlog: 1.2, d_spiritpond: 1.4, d_bones: 1.1,
    d_tree: 1.7, d_pine: 1.5, d_sakura: 1.6, d_boulder: 1.3, d_ruinpil: 1.3, d_ruinarch: 1.4, d_vinestone: 1.3, d_lotus: 1.2, d_bush: 1.15, d_fern: 1.15, d_flowers: 1.1, d_shrine: 1.2, d_gotable: 1.3, d_well: 1.1, d_signpost: 1.05 };
  /* deco nhỏ được lật ngang ngẫu nhiên theo toạ độ ô (thêm đa dạng); núi KHÔNG lật vì ánh sáng cố định trên-trái */
  WMR.KIT_FLIP = { d_reed: 1, d_deadtree: 1, d_mangrove: 1, d_willow: 1, d_lily: 1, d_mossrock: 1, d_pillar: 1, d_glowlog: 1, d_spiritpond: 1, d_bones: 1,
    d_tree: 1, d_pine: 1, d_sakura: 1, d_boulder: 1, d_ruinpil: 1, d_vinestone: 1, d_lotus: 1, d_bush: 1, d_fern: 1, d_flowers: 1 };
  /* Cỡ chân (số ô) khuyến nghị cho công trình theo loại địa điểm: Kinh thành 6, Thành 4, Trấn (thành trì) 2, Làng 1 */
  WMR.PLACE_S = { capital: 6, city: 4, fortress: 2, village: 1 };
  /* khoá ảnh của 1 địa điểm theo thứ tự ưu tiên: riêng theo quốc gia (k_<loại>_c<id>) rồi chung (k_<loại>) */
  WMR.placeKeys = function (p) { return ['k_' + p.kind + '_c' + (p.country || 0), 'k_' + p.kind]; };
  /* ảnh đang dùng cho địa điểm: {key, a} hoặc null (chưa có ảnh -> icon vẽ code) */
  WMR.placeAsset = function (p, assets) {
    var ks = WMR.placeKeys(p), r = null;
    for (var i = 0; i < ks.length; i++) { var a = (assets && assets[ks[i]] && assets[ks[i]].src ? assets[ks[i]] : null) || WMR.kitAsset(ks[i]); if (a && a.src) { r = { key: ks[i], a: a }; break; } }
    /* địa điểm có footprint w×h (wm-compound.js): cỡ + đáy ảnh theo footprint, không theo cỡ ghi trong slot */
    if (r && WMR.artDim) { var d = WMR.artDim(p); if (d) { var se = (d[0] + d[1]) / 2; r.a = Object.assign({}, r.a, { s: se, dy: Math.round(16 * se - 8), fp: 1 }); } }
    /* patch-6 (map model:"cell"): thành/trấn/làng = 1 ô → ảnh cỡ CELL_S, đáy ảnh chạm đỉnh dưới của ô (dy 8). Không đụng map cũ (cờ tắt) */
    if (r && WMR.cellModel && !p.w && !p.h && WMR.CELL_S && WMR.CELL_S[p.kind]) r.a = Object.assign({}, r.a, { s: WMR.CELL_S[p.kind], dy: WMR.CELL_DY, fp: 1 });
    return r;
  };      // Cỡ riêng cho deco nhỏ đầm lầy (mặc định KIT_FOOT = 3 cho núi lớn)      // số biến thể: assets/worldmap/kit/<key>_<1..n>.webp
  WMR.KIT_FOOT = 3;
  WMR.kitFile = function (key, i) { return 'assets/worldmap/kit/' + key + '_' + i + '.webp'; };
  WMR.kitVar = function (key, x, y) {      // biến thể + lệch cỡ ±12% theo toạ độ ô (ổn định, không nhấp nháy)
    var n = WMR.KIT_VAR[key]; if (!n || x == null) return null;
    var h = (Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663)) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = (h ^ (h >>> 13)) >>> 0;
    var sc = (WMR.KIT_S[key] || WMR.KIT_FOOT) * (0.88 + ((h >>> 8) & 255) / 255 * 0.24);
    return { src: WMR.kitFile(key, 1 + h % n), s: sc, dy: Math.round(16 * sc - 8), kit: 1, flip: WMR.KIT_FLIP[key] && ((h >>> 20) & 1) ? 1 : 0 };
  };
  WMR.kitAsset = function (key) {
    if (WMR.KIT_VAR[key]) return { src: WMR.kitFile(key, 1), s: WMR.KIT_S[key] || WMR.KIT_FOOT, dy: 16 * (WMR.KIT_S[key] || WMR.KIT_FOOT) - 8, kit: 1, variants: WMR.KIT_VAR[key] };
    if (WMR.KIT_EXTRA[key]) { var e = WMR.KIT_EXTRA[key]; return { src: e.src, s: e.s, dy: e.dy, kit: 1 }; }
    return KITSET[key] ? { src: WMR.KIT_BASE + key + '.png', s: 1, dy: 8, kit: 1 } : null;
  };
  WMR.isBigDeco = function (t) { return typeof t === 'string' && t.indexOf('mount') === 0; };
  var IMGS = {};
  WMR.img = function (src, cb) {
    var i = IMGS[src]; if (i) return i;
    var el = new Image(); i = IMGS[src] = { el: el, ok: false, bad: false };
    el.onload = function () { i.ok = true; if (cb) cb(); }; el.onerror = function () { i.bad = true; if (cb) cb(); }; el.src = src; return i;
  };
  /* Tường thành: chọn mảnh theo 4 ô hàng xóm (bit 1=ĐB y-1, 2=ĐN x+1, 4=TN y+1, 8=TB x-1). Thiếu ảnh -> khối tường vẽ code. */
  P.wallKey = function (x, y) {
    var w = this.world, T = g.WM.tIndex.wall, W = w.w, me = this;
    function wl(xx, yy) { if (xx < 0 || yy < 0 || xx >= W || yy >= w.h) return false; if (w.tiles[yy * W + xx] === T) return true; return me.wallLink ? !!me.wallLink(xx, yy) : false; }
    var mask = (wl(x, y - 1) ? 1 : 0) | (wl(x + 1, y) ? 2 : 0) | (wl(x, y + 1) ? 4 : 0) | (wl(x - 1, y) ? 8 : 0);
    var hs = (((x * 73856093) ^ (y * 19349663)) >>> 0) % 3;
    return { base: 'w_' + pad2(mask), key: 'w_' + pad2(mask) + (hs === 0 ? '_b' : '') };
  };
  /* độ cao tường tại ô (x,y) so với mặc định: (wallH-1) + gập ghềnh nhẹ theo địa hình (nhiễu giá trị tần số thấp) — như Vạn Lý Trường Thành lượn theo sườn núi */
  function vnoise(x, y) { var xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; function r(a, b) { var h = (Math.imul(a + 17, 73856093) ^ Math.imul(b + 31, 19349663)) >>> 0; h ^= h >>> 13; h = Math.imul(h, 1274126177) >>> 0; return (h & 65535) / 65535; } fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); return (r(xi, yi) * (1 - fx) + r(xi + 1, yi) * fx) * (1 - fy) + (r(xi, yi + 1) * (1 - fx) + r(xi + 1, yi + 1) * fx) * fy; }
  P.wallExtra = function (x, y) {
    var w = this.world, hv = w && w.wallH ? w.wallH[y * w.w + x] : 0, m, r = this.wallRough || 0;
    if (hv) m = hv / 10;      /* độ cao riêng của ô (vẽ trong Studio) — không cộng gập ghềnh */
    else { m = this.wallH == null ? 1 : this.wallH; if (r) m *= 1 + r * (vnoise(x / 5, y / 5) * 2 - 1); }
    m = Math.max(.5, Math.min(6, m)); return m - 1;
  };
  P.drawWall = function (c, px, py, z, x, y) {
    var k = this.wallKey(x, y), A = this.assets || {}, a = A[k.key] || (k.key !== k.base && A[k.base]) || WMR.kitAsset(k.key);
    if (a && a.src) {
      var me = this, i = WMR.img(a.src, function () { me.requestRedraw(); });
      if (i.ok) {
        var w = 64 * (a.s || 1) * z, nw = i.el.naturalWidth, nh = i.el.naturalHeight, f = w / nw, h = nh * f, by = py + 32 * z - h + (a.kit ? 0 : (a.dy || 0) * z), ex = this.wallExtra(x, y) * 56;   /* ex = số px ảnh cần thêm (âm = thấp hơn) */
        if (!ex) { c.drawImage(i.el, px - w / 2, by, w, h); return; }
        if (ex > 0) {   /* cao hơn: xếp chồng nhiều lớp thân tường (cách nhau ≤ chiều cao thân nên lớp trên che khít lớp dưới), lớp trên cùng có mũ răng cưa */
          for (var p = 0, st = 32; ; p += st) { var last = p >= ex - .5; if (last) p = ex; c.drawImage(i.el, px - w / 2, by - p * f, w, h); if (last) break; }
        } else {        /* thấp hơn: ép dải thân giữa (hàng 44..76 của ảnh 96px) */
          var d = Math.min(-ex, 28), T = Math.round(nh * 44 / 96), B = Math.round(nh * 76 / 96), sc = (B - T - d) / (B - T);
          c.drawImage(i.el, 0, 0, nw, T, px - w / 2, by + d * f, w, T * f);
          c.drawImage(i.el, 0, T, nw, B - T, px - w / 2, by + (T + d) * f, w, (B - T) * f * sc);
          c.drawImage(i.el, 0, B, nw, nh - B, px - w / 2, by + B * f, w, (nh - B) * f);
        }
        return;
      }
      if (!i.bad) return;
    }
    this.drawWallBlock(c, px, py, z, x, y);
  };
  /* Khối tường vẽ code (dự phòng khi chưa có bộ ảnh) */
  P.drawWallBlock = function (c, px, py, z, x, y) {
    var w = 32 * z, h = 16 * z, L = 10 * z, base = '#56606E', pat = null;
    function sh(k) { var n = parseInt(base.slice(1), 16), f = function (q) { return Math.max(0, Math.min(255, Math.round(q * k))); }; return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; }
    c.beginPath(); c.moveTo(px - w, py + h - L); c.lineTo(px, py + 2 * h - L); c.lineTo(px, py + 2 * h); c.lineTo(px - w, py + h); c.closePath(); c.fillStyle = sh(.55); c.fill();
    c.beginPath(); c.moveTo(px + w, py + h - L); c.lineTo(px, py + 2 * h - L); c.lineTo(px, py + 2 * h); c.lineTo(px + w, py + h); c.closePath(); c.fillStyle = sh(.75); c.fill();
    c.beginPath(); c.moveTo(px, py - L); c.lineTo(px + w, py + h - L); c.lineTo(px, py + 2 * h - L); c.lineTo(px - w, py + h - L); c.closePath();
    var tc = this.layerCanvas('wall');
    if (tc && c.createPattern && typeof DOMMatrix !== 'undefined') { try { pat = c.createPattern(tc, 'repeat'); var tx = (x % 8) * 64, ty = (y % 8) * 64; pat.setTransform(new DOMMatrix([.5 * z, .25 * z, -.5 * z, .25 * z, px - (.5 * z * tx - .5 * z * ty), py - L - (.25 * z * tx + .25 * z * ty)])); } catch (e) { pat = null; } }
    c.fillStyle = pat || base; c.fill(); c.strokeStyle = '#0003'; c.lineWidth = 1; c.stroke();
  };
  P.drawCliffs = function (c, v) {
    if (!this.cliffs || !this.world) return; var w = this.world, z = v.zoom, dpr = v.dpr, cw = v.cw, ch = v.ch, H = this.cliffH;
    var cs = [[0, -(H + 40) * z], [cw, -(H + 40) * z], [0, ch], [cw, ch]].map(function (p) { var a = ((p[0] - cw / 2) / z + v.camx) / 32, b = ((p[1] - ch / 2) / z + v.camy) / 16; return [(a + b) / 2, (b - a) / 2]; });
    var x0 = Math.max(0, Math.floor(Math.min.apply(0, cs.map(function (q) { return q[0]; })) - 2)), x1 = Math.min(w.w - 1, Math.ceil(Math.max.apply(0, cs.map(function (q) { return q[0]; })) + 2));
    var y0 = Math.max(0, Math.floor(Math.min.apply(0, cs.map(function (q) { return q[1]; })) - 2)), y1 = Math.min(w.h - 1, Math.ceil(Math.max.apply(0, cs.map(function (q) { return q[1]; })) + 2));
    var me = this, WTER = g.WM.tIndex.water;
    function face(se, k, cx, cy) {   // se: mặt đông-nam (x=W-1) ; ngược lại mặt tây-nam
      var wx = (cx - cy) * 32, wy = (cx + cy) * 16, wat = w.tiles[cy * w.w + cx] === WTER, key = wat ? 'c_vach_thac' : 'c_vach_da', im = me.cliffImg[key] && me.cliffImg[key].el;
      var P0x = se ? wx + 32 : wx - 32, P0y = wy + 16, Ux = se ? -.5 : .5, u0 = (k % 8) * 64;
      c.setTransform(dpr * z * Ux, dpr * z * .25, 0, dpr * z * (H / 384), dpr * ((P0x - v.camx) * z + cw / 2), dpr * ((P0y - v.camy) * z + ch / 2));
      if (im) { var sw = u0 + 65 <= 512 ? 65 : 64; c.drawImage(im, u0, 0, sw, 384, 0, 0, sw, 384); }
      else me._cliffProc(c, wat, se, k);
    }
    c.save();
    if (x1 >= w.w - 1) for (var y = y0; y <= y1; y++) face(true, y, w.w - 1, y);
    if (y1 >= w.h - 1) for (var x = x0; x <= x1; x++) face(false, x, x, w.h - 1);
    c.restore(); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  /* vách procedural trong không gian texel 64×384 (đã được ma trận bẻ 1:2 thành hình bình hành) */
  P._cliffProc = function (c, wat, se, k) {
    var gr = c.createLinearGradient(0, 0, 0, 384);
    if (wat) { gr.addColorStop(0, '#79A3A8'); gr.addColorStop(.12, '#CFE3DE'); gr.addColorStop(.6, '#79A3A8cc'); gr.addColorStop(1, '#3D687800'); }
    else { gr.addColorStop(0, se ? '#7A6C5A' : '#8c7d68'); gr.addColorStop(.25, '#5e5346'); gr.addColorStop(.7, '#3a332c'); gr.addColorStop(1, '#2A262200'); }
    c.fillStyle = gr; c.fillRect(0, 0, 65, 384);
    for (var i = 0; i < 7; i++) { var hx = Math.imul(k * 7 + i, 2654435761) >>> 0, x = hx % 64, y0 = (hx >>> 8) % 120, h = 60 + (hx >>> 16) % 200; c.fillStyle = wat ? '#ffffff30' : (i & 1 ? '#00000026' : '#ffffff14'); c.fillRect(x, y0, 2 + hx % 3, h); }
    c.fillStyle = wat ? '#ffffff55' : '#d8d2c033'; c.fillRect(0, 0, 65, 5);
  };
  WMR.Ground = Ground;
})(typeof window != 'undefined' ? window : globalThis);
