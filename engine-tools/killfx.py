"""killfx - build a client-side FiveM headshot kill effect pack (.rpf + bloodfx.dat).
Template = the StreamProofed test_v9 far-grow build. Only core.ypt changes:
  * sign texture ptfx_sp_sign replaced by your PNG (512x512 BC7, 10 mips, bold far mips)
  * colours of the effect's own particle rules (smoke, big smoke, flash, sparks, glitter) recoloured
  * everything else (timings, firework rise, distance-grow sign, sizes, layout, package id) = v9
Default = far-grow sign (v9). --backup = 1.3x sign at all distances, no distance logic (v9b).
"""
import argparse, os, re, sys, shutil, subprocess, hashlib, json, time, math

_PROGRESS_FILE=r"C:\\AI\\status\\progress.json"
_PSTART=[0.0]
STATUS_DIR_ENV='KILLFX_STATUS_DIR'   # Oct 22 launch: folder for progress.json (packaged ModMaker sets %APPDATA%\\ModMaker)
def _packaged():
    """Packaged ModMaker engine? KILLFX_PACKAGED=1 or MODMAKER_PACKAGED=1, a frozen exe, or the packaged engine layout
    (README-ENGINE.txt next to tools\\; Jay's dev C:\\AI\\killfx has none). KILLFX_PACKAGED=0 forces dev (tests)."""
    if os.environ.get('KILLFX_PACKAGED')=='0': return False
    if os.environ.get('KILLFX_PACKAGED')=='1' or os.environ.get('MODMAKER_PACKAGED')=='1' or getattr(sys,'frozen',False): return True
    return os.path.isfile(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'README-ENGINE.txt'))
def _status_file():
    """progress.json path: <KILLFX_STATUS_DIR>\\progress.json when set; unset = C:\\AI\\status (dev, as before);
    packaged and unset = None: nothing is written on a buyer's PC."""
    d=(os.environ.get(STATUS_DIR_ENV) or '').strip().strip('"')
    if d: return os.path.join(d,'progress.json')
    return None if _packaged() else _PROGRESS_FILE
def _prog(task,percent,step,category="Killfx"):
    try:
        import json as _j,time as _t,os as _o
        if percent<=5 or _PSTART[0]==0.0: _PSTART[0]=_t.time()
        pf=_status_file()
        if not pf: return
        _o.makedirs(_o.path.dirname(pf),exist_ok=True)
        open(pf,'w').write(_j.dumps({'task':task,'category':category,'percent':int(percent),'step':step,'started':_PSTART[0],'updated':_t.time()}))
    except Exception:
        pass
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE)
TPL=os.environ.get('KILLFX_TEMPLATE_ROOT') or os.path.join(ROOT,'template')   # ModMaker: templates imported from the buyer's GTA V (%APPDATA%\\ModMaker\\templates); unset = engine template\\ as before
sys.path.insert(0,HERE)

# reference (template) colour of each colour group = what the v9 build uses; giving exactly these reproduces v9
REF={'smoke':(1.0,0.8,0.0),'sparks':(1.0,0.9,0.25),'flash':(1.0,0.8,0.05),'glitter':(1.0,0.82,0.05)}
RULES={'sp_smoke':'smoke','sp_smoke_big':'smoke','sp_flash':'flash','sp_sparks':'sparks','sp_glitter':'glitter'}

_COLOUR_HELP='colour must be #RRGGBB, "r,g,b" (0-255) or "r,g,b" floats 0-1 with a decimal point'
def parse_color(s):
    s=s.strip()
    if s.startswith('#') or re.fullmatch(r'[0-9a-fA-F]{6}',s):
        h=s.lstrip('#')
        if not re.fullmatch(r'[0-9a-fA-F]{6}',h): raise argparse.ArgumentTypeError(_COLOUR_HELP+f', got {s!r}')
        return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
    toks=[x for x in re.split(r'[ ,;]+',s) if x]
    if len(toks)!=3: raise argparse.ArgumentTypeError(_COLOUR_HELP+f', got {s!r}')
    try:
        if any('.' in x for x in toks):   # Oct 22 harden: floats must be finite and 0-1
            v=tuple(float(x) for x in toks)
            if not all(0.0<=c<=1.0 for c in v): raise ValueError
            return v
        v=tuple(int(x) for x in toks)
        if not all(0<=c<=255 for c in v): raise ValueError
        return tuple(c/255 for c in v)
    except ValueError: raise argparse.ArgumentTypeError(_COLOUR_HELP+f' (each value in range), got {s!r}') from None
def parse_splat(s):
    """--splat r,g,b ints 0-255 (Oct 22 harden: was unchecked; 2 values crashed the build, 300 wrote a bad bloodfx.dat)"""
    toks=[x for x in re.split(r'[ ,;]+',s.strip()) if x]
    try: v=tuple(int(float(x)) for x in toks); ok=len(v)==3 and all(0<=c<=255 for c in v) and all(math.isfinite(float(x)) for x in toks)
    except (ValueError,OverflowError): ok=False
    if not ok: raise argparse.ArgumentTypeError(f'splat must be r,g,b with each 0-255, e.g. 30,90,255, got {s!r}')
    return v

def snap(c,ref):  # a hex code within 1/255 of the template colour means "the template colour"
    return ref if all(abs(a-b)<=0.5/255+1e-9 for a,b in zip(c,ref)) else c

def xform(old,R,T):
    """Map a template colour 'old' (a shade of reference R) onto target T.
    old = R + w*(1-R) + residual  ->  new = T + w*(1-T) + residual.  Identity when T == R."""
    if T==R: return old
    d=[o-r for o,r in zip(old,R)]; u=[1-r for r in R]; uu=sum(x*x for x in u)
    w=sum(a*b for a,b in zip(d,u))/uu if uu>1e-9 else 0.0
    res=[a-w*b for a,b in zip(d,u)]
    return tuple(min(1.0,max(0.0,t+w*(1-t)+e)) for t,e in zip(T,res))

def fmt(v): return f'{v:.6g}'

def rule_span(text,name,dict_start,dict_end):
    i=text.index(f'<Name>{name}</Name>',dict_start); assert i<dict_end
    j=text.find('\n  <Item>',i); j=dict_end if j<0 or j>dict_end else j
    return i,j

KV=re.compile(r'<KeyframeValue x="([^"]*)" y="([^"]*)" z="([^"]*)" w="([^"]*)" />')
def recolour(text,targets,glow,log):
    ps=text.index('<ParticleRuleDictionary>'); pe=text.index('</ParticleRuleDictionary>')
    edits=[]
    for name,grp in RULES.items():
        T=targets[grp]; R=REF[grp]; g=glow.get(grp,1.0)
        if T==R and g==1.0: continue
        i,j=rule_span(text,name,ps,pe)
        ci=text.index('<Type value="Colour" />',i); assert ci<j
        ce=text.index('</EmissiveIntensityKFP>',ci); assert ce<j
        seg=text[ci:ce]
        def sub_block(seg,tag,fn):
            a=seg.index(f'<{tag}>'); b=seg.index(f'</{tag}>',a)
            return seg[:a]+KV.sub(fn,seg[a:b])+seg[b:]
        def col(m):
            o=tuple(float(m.group(k)) for k in (1,2,3)); n=xform(o,R,T)
            xs=[m.group(k+1) if abs(n[k]-o[k])<1e-7 else fmt(n[k]) for k in range(3)]
            return f'<KeyframeValue x="{xs[0]}" y="{xs[1]}" z="{xs[2]}" w="{m.group(4)}" />'
        def emi(m):
            if g==1.0: return m.group(0)
            return f'<KeyframeValue x="{fmt(float(m.group(1))*g)}" y="{fmt(float(m.group(2))*g)}" z="{m.group(3)}" w="{m.group(4)}" />'
        seg=sub_block(seg,'RGBAMinKFP',col); seg=sub_block(seg,'RGBAMaxKFP',col)
        if '<EmissiveIntensityKFP>' in seg: seg=seg[:seg.index('<EmissiveIntensityKFP>')]+KV.sub(emi,seg[seg.index('<EmissiveIntensityKFP>'):])
        edits.append((ci,ce,seg))
        log.append(f'{name}: colour group "{grp}" {tuple(round(x,3) for x in R)} -> {tuple(round(x,3) for x in T)}'+(f', emissive x{g}' if g!=1.0 else ''))
    out=[]; last=0
    for ci,ce,seg in sorted(edits):
        assert ci>=last; out.append(text[last:ci]+seg); last=ce
    out.append(text[last:]); return ''.join(out)

def recolour_dat(dat,splat,log):
    pat=re.compile(r'\t200  170\t0\t'); n=len(pat.findall(dat))
    if splat is None: return dat
    r,g,b=splat; new=pat.sub(f'\t{r}  {g}\t{b}\t',dat); log.append(f'bloodfx.dat: blood splat colour 200,170,0 -> {r},{g},{b} on {n} rows'); return new

# ---- shape options (Oct 21 2026, Jay-approved): opt-in XML edits proven in killfx-neb build_neb.py (variants B/C).
# Every option defaults to None = no edit, so a build without them is byte-identical to before.
def _has_alpha(path,share=0.01,cut=250):
    """True when a sign image already has a real transparent background: at least
    `share` of its pixels (default 1 %) have alpha below `cut`, or all four corners do.
    JPEGs and opaque PNGs (alpha 255 everywhere) are False, so they still get cut out."""
    from PIL import Image
    with Image.open(path) as im:
        if 'A' not in im.getbands() and not (im.mode=='P' and 'transparency' in im.info): return False
        al=im.convert('RGBA').getchannel('A')
    w,h=al.size; hist=al.histogram(); low=sum(hist[:cut])
    corners=all(al.getpixel(p)<cut for p in ((0,0),(w-1,0),(0,h-1),(w-1,h-1)))
    return low>=share*w*h or corners
def _joaat(name):
    h=0
    for c in name.lower().encode():
        h=(h+c)&0xFFFFFFFF; h=(h+(h<<10))&0xFFFFFFFF; h^=h>>6
    h=(h+(h<<3))&0xFFFFFFFF; h^=h>>11; return (h+(h<<15))&0xFFFFFFFF
def _item(text,name,ds,de):
    """Whole top-level '  <Item>...</Item>' of a dictionary entry (start, end)."""
    i,_=rule_span(text,name,ds,de); a=text.rfind('\n',ds,text.rfind('<Item>',ds,i)); b=text.index('\n  </Item>',i)+len('\n  </Item>'); return a,b
def _parse_extra(spec):
    """--extra-sprite NAME=PATH.png[:COUNT[:SIZE_M]]  e.g. skull_chrome=C:\\x\\skull.png:8:0.3"""
    m=re.match(r'^([a-z0-9_]{1,24})=(.+?\.png)(?::(\d+))?(?::([0-9.]+))?$',spec.strip(),re.I)
    if not m: raise argparse.ArgumentTypeError(f'--extra-sprite wants NAME=PATH.png[:COUNT[:SIZE_M]], got {spec!r}')
    n,c,z=m.group(1).lower(),int(m.group(3) or 12),float(m.group(4) or 0.6)
    if not (1<=c<=24 and 0.25<=z<=2.0): raise argparse.ArgumentTypeError('--extra-sprite COUNT 1-24, SIZE 0.25-2.0 m')
    # file existence is checked at build time (_preflight -> clear 'killfx: error: --extra-sprite NAME: file not found'), so parsing stays pure
    return (n,m.group(2),c,z)
def _parse_replace(spec):
    """--replace-stock-blood TEXTURE=PATH.png. Only the four blood-only textures. Shared textures are refused here."""
    m=re.match(r'^(ptfx_[a-z0-9_]+)=(.+\.png)$',spec.strip(),re.I)
    if not m: raise argparse.ArgumentTypeError(f'--replace-stock-blood wants TEXTURE=PATH.png, got {spec!r}')
    name=m.group(1)
    if name in SHARED_NEVER: raise argparse.ArgumentTypeError(f'--replace-stock-blood refuses shared texture {name}')
    if name not in SAFE_BLOOD_TEX: raise argparse.ArgumentTypeError(f'--replace-stock-blood: {name} is not a blood-only texture')
    return (name,m.group(2))
_DOM_KFPS=('ptxCreationDomain:m_positionKFP','ptxCreationDomain:m_rotationKFP','ptxCreationDomain:m_sizeOuterKFP','ptxCreationDomain:m_sizeInnerKFP',
           'ptxTargetDomain:m_positionKFP','ptxTargetDomain:m_rotationKFP','ptxTargetDomain:m_sizeOuterKFP','ptxTargetDomain:m_sizeInnerKFP')
_DOM_ATTRS=('DomainType','IsWorldSpace','IsPointRelative','IsCreationRelative','IsTargetRelatve')
# Nov 6 (free packs 01-11 "stack and drop"): the one-shot picture burst is the ref-17 chrome-skull emitter
# (modmaker/baselines/proven_levels.json pictureReference, in game), not snowski's creation 0.2 / target 1.6 with
# no speed key. Its domains are the template sp_sparks ones: creation rotation 90, outer 0.05, inner 0; target at
# the origin, shell outer 1 / inner 0.85, so every picture is thrown outward.
# Speed (gta re-audit of 070cdbc, Nov 6): the default is a 2.5 m throw, the free pack 04 spreadfix1 candidate gta
# tested in game (--extra-sprite-throw 2.5, no life flag: 3.21671-5.79369 m/s). Same _sprite_throw path as the flag.
# Written only where --extra-sprite-dir / --extra-sprite-throw / --extra-sprite-speed left no speed key.
# Dampening stays the clone's own (template sp_glitter 1.711933, as ref-17 flew with it).
PICTURE_BURST_DOMAINS=(('ptxCreationDomain:m_rotationKFP','x="90" y="0" z="0" w="0"'),
                       ('ptxCreationDomain:m_sizeOuterKFP','x="0.05" y="0.05" z="0.05" w="0"'),
                       ('ptxCreationDomain:m_sizeInnerKFP','x="0" y="0" z="0" w="0"'),
                       ('ptxTargetDomain:m_positionKFP','x="0" y="0" z="0" w="0"'),
                       ('ptxTargetDomain:m_sizeOuterKFP','x="1" y="0" z="0" w="0"'),
                       ('ptxTargetDomain:m_sizeInnerKFP','x="0.85" y="0" z="0" w="0"'))
PICTURE_BURST_SPEED='ptxEmitterRule:m_speedScalarKFP'
PICTURE_BURST_THROW_M=2.5
def _kf_block(seg,kfp):
    """(start,end) of the <Keyframes .../> or <Keyframes>...</Keyframes> block of property kfp in seg."""
    i=seg.index(f'<Name>{kfp}</Name>'); k0=seg.index('<Keyframes',i)
    k1=k0+len('<Keyframes />') if seg.startswith('<Keyframes />',k0) else seg.index('</Keyframes>',k0)+len('</Keyframes>')
    return k0,k1
def _kf_put(seg,kfp,block):
    k0,k1=_kf_block(seg,kfp); return seg[:k0]+block+seg[k1:]
def _kf_one(seg,kfp,val):
    """one key at t=0 with KeyframeValue attrs val, indented like the existing block"""
    k0,_=_kf_block(seg,kfp); ind=seg[seg.rfind('\n',0,k0)+1:k0]
    return _kf_put(seg,kfp,f'<Keyframes>\n{ind} <Item>\n{ind}  <KeyframeTime x="0" y="0" z="0" w="0" />\n{ind}  <KeyframeValue {val} />\n{ind} </Item>\n{ind}</Keyframes>')
def set_keys(seg,kfp,keys):
    """Replace the whole key list of property kfp in seg with N keys [(t,(x,y,z,w)),...].
    KeyframeTime is written like the template: x = t (0..1, first key 0, strictly rising),
    y = 1/(t - t_prev) (0 on the first key; VERIFIED pattern, e.g. 0.78 -> 1.470588)."""
    if not keys or keys[0][0]!=0: raise ValueError('set_keys: first key must be at t=0')
    ts=[t for t,_ in keys]
    if any(b<=a for a,b in zip(ts,ts[1:])) or ts[-1]>1: raise ValueError('set_keys: times must rise strictly within 0..1')
    k0,k1=_kf_block(seg,kfp); items=[]; prev=None
    for t,v in keys:
        y='0' if prev is None else f'{1/(t-prev):.7g}'; prev=t
        vs=' '.join(f'{c}="{x if isinstance(x,str) else fmt(x)}"' for c,x in zip('xyzw',v))
        items.append(f'<Item><KeyframeTime x="{fmt(t)}" y="{y}" z="0" w="0" /><KeyframeValue {vs} /></Item>')
    return seg[:k0]+'<Keyframes>'+''.join(items)+'</Keyframes>'+seg[k1:]
def _keys(seg,kfp):
    a,b=_kf_block(seg,kfp); ts=re.findall(r'<KeyframeTime x="([^"]*)"',seg[a:b])
    return [(float(t),tuple(v)) for t,v in zip(ts,KV.findall(seg[a:b]))]
def _fmtkeys(ks): return '[' + ', '.join(f'{fmt(t)}:(' + ','.join(v[:3]) + ')' for t,v in ks) + ']'
GRAVITY={'fall':((0,0,-4),(0,0,-2)),'float':((0,0,0.3),(0,0,0.8))}
def _sprite_particle_opts(p,rule,opts,log):
    """Per-PNG particle options, VALUE/KEY-ONLY on the cloned (glitter) particle rule p:
    gravity -> keys in the existing (empty) ptxu_Acceleration m_xyzMin/MaxKFP;
    tint/opacity/fade -> keys of ptxu_Colour m_rgbaMin/MaxKFP. Nothing set = p unchanged."""
    g=opts.get('gravity') or 'none'
    if g!='none':
        mn,mx=GRAVITY[g]
        for kfp,v in (('ptxu_Acceleration:m_xyzMinKFP',mn),('ptxu_Acceleration:m_xyzMaxKFP',mx)):
            old=_keys(p,kfp); p=set_keys(p,kfp,[(0,(*v,0))]); log.append(f'{rule} {kfp}: {_fmtkeys(old) if old else "none"} -> {_fmtkeys(_keys(p,kfp))} (gravity {g})')
    tint=opts.get('tint'); tint2=opts.get('tint2'); op=opts.get('opacity'); fi=opts.get('fade_in') or 0.0; fo=opts.get('fade_out') or 0.0
    if tint is not None or tint2 is not None or op is not None or fi>0 or fo>0:
        r,gg,b=tint or (1.0,1.0,1.0); r2,g2,b2=tint2 or (r,gg,b); o=1.0 if op is None else op
        if fi>0 and fo>0 and fo<=fi: raise SystemExit('--extra-sprite-fade-out must be later than --extra-sprite-fade-in')
        alpha=[(0,0.0 if fi>0 else 1.0)]+([(fi,1.0)] if fi>0 else [])+([(fo,1.0)] if fo>0 else [])+[(1,0.0)]
        rgb={'ptxu_Colour:m_rgbaMinKFP':(r,gg,b),'ptxu_Colour:m_rgbaMaxKFP':(r2,g2,b2)}
        for kfp in ('ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'):
            old=_keys(p,kfp); cr,cg,cb=rgb[kfp]; p=set_keys(p,kfp,[(t,(cr,cg,cb,a*o)) for t,a in alpha])
            log.append(f'{rule} {kfp}: {[(fmt(t),v) for t,v in old]} -> {[(fmt(t),v) for t,v in _keys(p,kfp)]} (tint/opacity/fade)')
    return p
# ---- sign motion presets (keyframe/value-only on sp_sign; template values in comments)
#   size  ptxu_Size m_whdMin/MaxKFP 0:0.575 0.05:1.15 0.1:1.035 0.78:1.081 1:1.242 (min=max, m)
#   rot   ptxu_Rotation m_initialAngleMin/MaxKFP 0, m_angleMin/MaxKFP 0 (AccumulateAngle 1 -> angle = deg/s rate, REPORTED)
#   emis  ptxu_Colour m_emissiveIntensityKFP 0:4 0.15:2 1:1.5
def _lobes(amp,w,t0=0.0):
    """rate keys for an angle rocking 0 -> +A -> 0 -> -A -> 0 (lobes +,-,-,+ of width w)"""
    ks=[(0,0)] if t0==0 else [(0,0),(t0,0)]; t=t0
    for sgn in (1,-1,-1,1): ks+= [(round(t+w/2,6),sgn*amp),(round(t+w,6),0)]; t+=w
    return ks+([(1,0)] if t<1 else [])
SIGN_MOTION={
 'rise':{},
 'float':{'speed_mul':0.7,'damp':3.0},
 'zoom-pop':{'size':[(0,0.05),(0.06,1.5),(0.14,1.035),(0.78,1.081),(1,1.242)]},
 'punch':{'size':[(0,0.575),(0.03,1.6),(0.1,1.035),(0.78,1.081),(1,1.242)],'emis':[(0,14),(0.15,2),(1,1.5)]},
 'spin':{'rate':[(0,360)]},
 'spin-in':{'init':(-324,-324),'rate':[(0,1440),(0.25,0),(1,0)]},
 'wobble':{'rate':_lobes(120,0.2)},
 'shake':{'rate':_lobes(500,0.04)},
 'pulse':{'size':[(0,0.575),(0.05,1.15),(0.2,0.95),(0.35,1.15),(0.5,0.95),(0.65,1.15),(0.78,1.081),(1,1.242)]},
 'tumble':{'init':(-180,180),'rate_mm':(-30,30)},
 'shrink-out':{'size':[(0,0.575),(0.05,1.15),(0.1,1.035),(0.78,1.081),(1,0)]},
 'expand':{'size':[(0,0.31),(0.25,0.8),(0.5,1.29),(0.78,1.84),(1,2.28)],'alpha':[(0,1),(0.4,1),(1,0)],'emis':[(0,4),(0.4,2),(1,0)]},
 'glow-flicker':{'emis':[(0,4),(0.08,1),(0.16,3.5),(0.24,1),(0.36,3),(0.5,1.2),(0.65,2.5),(0.8,1.2),(1,1.5)]},
}
SIGN_FAKE_MAX_KEYS=12   # key budget for the faked horizontal/vertical spin (size KFP keys)
SPIN_AXES=('screen','horizontal','vertical','axis-y','axis-z')
def _spin_wave(tps,life):
    """faked coin/flip spin: width (or height) factor 1 -> 0 -> 1 ... one 1/0 key per quarter turn
    (linear between, a triangle approximation of |cos|). tps = turns per second, life in s."""
    q=1/(4*tps*life); ks=[]; i=0
    while i*q<1-1e-6: ks.append((round(i*q,6),1.0 if i%2==0 else 0.0)); i+=1
    f=1/q-(i-1); a=ks[-1][1]; ks.append((1.0,a+((0.0 if a==1.0 else 1.0)-a)*f))   # triangle value at t=1
    return ks
def _interp(ks,t):
    for (t0,v0),(t1,v1) in zip(ks,ks[1:]):
        if t0<=t<=t1: return v0+(v1-v0)*(t-t0)/(t1-t0) if t1>t0 else v1
    return ks[-1][1] if t>=ks[-1][0] else ks[0][1]
SPIN_MODES={'flat':'screen','turntable':'horizontal','flip':'vertical'}   # design names -> internal axis
def _fake_spin_size(seg,rule,flag,c,tps,life,log,why):
    """FAKED turntable (c=0, width) / flip (c=1, height) spin: multiply component c of the existing
    ptxu_Size whd Min/Max keys by a 1->0->1 triangle wave (one key per quarter turn, merged with the
    rule's own keys). Value-only: keys inside the existing size KFPs, the other components are
    interpolated from the original keys. tps = turns per second, life = particle life in s."""
    wave=_spin_wave(tps,life)
    def merged(w,base):
        ts=[t for t,_ in w]
        for t,_ in base:   # keep the rule's own keys unless a wave key is within 0.01
            if all(abs(t-u)>0.01 for u in ts): ts.append(t)
        return sorted(ts)
    for kfp in ('ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'):
        old=_keys(seg,kfp); base=[(t,float(v[c])) for t,v in old]
        ts=merged(wave,base); mx=0   # monotonic speed limit: every 30 deg/s step up to mx fits the budget
        for d in range(30,1441,30):
            if len(merged(_spin_wave(d/360,life),base))>SIGN_FAKE_MAX_KEYS: break
            mx=d
        if tps*360>mx+1e-9:
            raise SystemExit(f'{flag}: {fmt(tps*360)} deg/s needs {len(ts)} size keys (budget {SIGN_FAKE_MAX_KEYS}); max {mx} deg/s over the {fmt(life)} s life')
        keys=[]
        for t in ts:
            v=[fmt(_interp([(tt,float(vv[i])) for tt,vv in old],t)) for i in range(4)]
            v[c]=fmt(_interp(base,t)*_interp(wave,t)); keys.append((t,tuple(v)))
        log.append(f'{rule} {kfp}: {_fmtkeys(old) if "_fmtkeys" in globals() else old} -> {len(keys)} keys, {"width" if c==0 else "height"} x 1/0 wave every {fmt(0.25/tps)} s ({why})')
        seg=set_keys(seg,kfp,keys)
    return seg
def _sign_motion(xml,preset,log,axis='screen',speed=1.0):
    pr=SIGN_MOTION[preset]
    if not pr: return xml
    PD,ED='ParticleRuleDictionary','EmitterRuleDictionary'
    def edit(dtag,fn):
        nonlocal xml
        ds=xml.index(f'<{dtag}>'); de=xml.index(f'</{dtag}>'); i,j=rule_span(xml,'sp_sign',ds,de); xml=xml[:i]+fn(xml[i:j])+xml[j:]
    def put(seg,kfp,keys):
        old=_keys(seg,kfp); seg=set_keys(seg,kfp,keys); new=_keys(seg,kfp)
        log.append(f'sp_sign {kfp}: {_fmtkeys(old)} -> {_fmtkeys(new)} (sign motion {preset}{", keys "+str(len(old))+"->"+str(len(new)) if len(old)!=len(new) else ""})'); return seg
    def part(seg):
        if 'size' in pr:
            for kfp in ('ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'): seg=put(seg,kfp,[(t,(v,v,'0','0')) for t,v in pr['size']])
        if 'alpha' in pr:
            for kfp in ('ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'):
                rgbs={v[:3] for t,v in _keys(seg,kfp)}
                if len(rgbs)!=1: raise SystemExit(f'--sign-motion {preset}: {kfp} RGB varies over keys; alpha preset refuses to guess')
                rgb=next(iter(rgbs)); seg=put(seg,kfp,[(t,(*rgb,a)) for t,a in pr['alpha']])
        if 'emis' in pr: seg=put(seg,'ptxu_Colour:m_emissiveIntensityKFP',[(t,(v,v,'0','0')) for t,v in pr['emis']])
        rot=any(k in pr for k in ('init','rate','rate_mm'))
        if (axis!='screen' or speed!=1.0) and not rot: raise SystemExit(f'--sign-spin/--sign-spin-speed apply to --sign-motion spin, spin-in, tumble (not {preset})')
        if axis in ('horizontal','vertical'):
            if preset!='spin': raise SystemExit(f'--sign-spin turntable/flip (faked by size keys) only works with --sign-motion spin (not {preset})')
            life=float(_keys(item_e,'ptxEmitterRule:m_particleLifeKFP')[0][1][1])
            seg=_fake_spin_size(seg,'sp_sign','--sign-spin '+{'horizontal':'turntable','vertical':'flip'}[axis],0 if axis=='horizontal' else 1,speed,life,log,'sign spin faked')
        else:
            comp={'screen':0,'axis-y':1,'axis-z':2}[axis]
            def vec(v):
                z=['0','0','0','0']; z[comp]=v; return tuple(z)
            if 'init' in pr:
                for kfp,v in zip(('ptxu_Rotation:m_initialAngleMinKFP','ptxu_Rotation:m_initialAngleMaxKFP'),pr['init']): seg=put(seg,kfp,[(0,vec(fmt(v*speed) if 'rate' in pr else v))])
            if 'rate' in pr:
                for kfp in ('ptxu_Rotation:m_angleMinKFP','ptxu_Rotation:m_angleMaxKFP'): seg=put(seg,kfp,[(t,vec(fmt(v*speed))) for t,v in pr['rate']])
            if 'rate_mm' in pr:
                for kfp,v in zip(('ptxu_Rotation:m_angleMinKFP','ptxu_Rotation:m_angleMaxKFP'),pr['rate_mm']): seg=put(seg,kfp,[(0,vec(fmt(v*speed)))])
        if 'damp' in pr:
            for kfp in ('ptxu_Dampening:m_xyzMinKFP','ptxu_Dampening:m_xyzMaxKFP'):
                d=pr['damp']; seg=put(seg,kfp,[(t,(d,d,d,v[3])) for t,v in _keys(seg,kfp)])
        return seg
    ds=xml.index(f'<{ED}>'); de=xml.index(f'</{ED}>'); i,j=rule_span(xml,'sp_sign',ds,de); item_e=xml[i:j]
    edit(PD,part)
    if 'speed_mul' in pr:
        k=pr['speed_mul']; edit(ED,lambda seg:put(seg,'ptxEmitterRule:m_speedScalarKFP',[(t,(float(v[0])*k,float(v[1])*k,v[2],v[3])) for t,v in _keys(seg,'ptxEmitterRule:m_speedScalarKFP')]))
    return xml
_MOTION=None
def _motion():
    """web/ui-kit/motion-map.json. Throw flags need it. Builds that never pass a throw flag do not."""
    global _MOTION
    if _MOTION is not None: return _MOTION
    cands=[]
    env=(os.environ.get('MODMAKER_MOTION_MAP') or '').strip()
    if env: cands.append(env)
    here=os.path.dirname(os.path.abspath(__file__)); cands.append(os.path.join(here,'motion-map.json'))
    root=here
    for _ in range(6):
        root=os.path.dirname(root); cands.append(os.path.join(root,'web','ui-kit','motion-map.json'))
    for p in cands:
        if p and os.path.isfile(p):
            with open(p,encoding='utf-8') as fh: _MOTION=json.load(fh)
            return _MOTION
    raise SystemExit('motion-map.json was not found (set MODMAKER_MOTION_MAP). Throw distance needs that file.')
def _throw_speeds(group,D,drag=1.0,life=None):
    """(min m/s, max m/s, omit_rewrite, risky). Constants come from motion-map.json."""
    m=_motion(); g=m['groups'][group]; D=float(D)
    lo,hi=g['rangeM']
    if D<float(lo)-1e-6 or D>float(hi)+1e-6: raise SystemExit(f"{g['flag']}: {D} m is outside {lo}-{hi}")
    drag=1.0 if drag is None else float(drag)
    k=float(g['k'])*(drag if g.get('kFrom')=='sparkDrag' else 1.0)
    T=float(g['T'] if g.get('T') is not None else g['defaultT']) if life is None else float(life)
    if k<=0 or T<=0: raise SystemExit(f"{g['flag']}: drag and life must be above 0")
    snap=g.get('snap') or {}
    if snap and abs(D-float(snap['D']))<=1e-6 and abs(drag-float(snap['drag']))<=1e-6:
        return float(snap['min']),float(snap['max']),True,False
    v=D*k/(1-math.exp(-k*T))
    x,y=v*float(m['ratio']['min']),v*float(m['ratio']['max'])
    risky=max(x,y)>float(m['riskyAboveMps'])
    c0,c1=float(m['clampMps'][0]),float(m['clampMps'][1])
    return min(max(x,c0),c1),min(max(y,c0),c1),False,risky
def _sprite_speed(e,rule,k,log):
    """--extra-sprite-speed. Sparks and up already have speed keys, so this scales them.
    Random (the glitter clone) has an empty speed KFP. Write one absolute m/s key there,
    the same allowance as --extra-sprite-dir up: a key inside an existing property."""
    kfp='ptxEmitterRule:m_speedScalarKFP'; a,b=_kf_block(e,kfp)
    if e.startswith('<Keyframes />',a):
        e=_kf_one(e,kfp,f'x="{fmt(k)}" y="{fmt(k)}" z="0" w="0"')
        log.append(f'{rule} {kfp}: none -> {fmt(k)} m/s (sprite speed, random direction)')
        return e
    old=[m[:3] for m in KV.findall(e[a:b])]
    blk=KV.sub(lambda m:f'<KeyframeValue x="{fmt(float(m.group(1))*k)}" y="{fmt(float(m.group(2))*k)}" z="{m.group(3)}" w="{m.group(4)}" />',e[a:b])
    log.append(f'{rule} {kfp}: {old} -> {[m[:3] for m in KV.findall(blk)]} (sprite speed x{k})'); return e[:a]+blk+e[b:]
def _sprite_throw(e,rule,D,life,log):
    """--extra-sprite-throw: own launch speed from the throw formula. Does not read spark speed."""
    lo,hi,omit,risky=_throw_speeds('pictures',D,life=life)
    if risky: log.append(f'RISKY: {rule} throw {fmt(D)} m writes {fmt(max(lo,hi))} m/s')
    kfp='ptxEmitterRule:m_speedScalarKFP'; a,b=_kf_block(e,kfp)
    if e.startswith('<Keyframes />',a):
        e=_kf_one(e,kfp,f'x="{fmt(lo)}" y="{fmt(hi)}" z="0" w="0"')
    else:
        blk=KV.sub(lambda m,lo=lo,hi=hi:f'<KeyframeValue x="{fmt(lo)}" y="{fmt(hi)}" z="{m.group(3)}" w="{m.group(4)}" />',e[a:b])
        e=e[:a]+blk+e[b:]
    log.append(f'{rule} throw {fmt(D)} m -> {fmt(lo)}-{fmt(hi)} m/s'); return e
def _sprite_spin(p,rule,spin,start):
    """--extra-sprite-spin / --extra-sprite-spin-start: needs a ptxu_Rotation behaviour. The extra
    sprite particle rule is a sp_glitter clone, which has none (Age, Acceleration, Velocity, Size,
    Dampening, MatrixWeight, Colour, Sprite). Inserting a behaviour is outside the value-only rule, so refuse."""
    if '<Type value="Rotation" />' not in p:
        raise SystemExit(f'--extra-sprite-spin flat / --extra-sprite-spin-start: {rule} has no ptxu_Rotation behaviour (glitter clone); not done (would need a behaviour insert = RISKY). turntable/flip work (faked by size keys)')
    raise SystemExit('--extra-sprite-spin: rotation edit not implemented')
def _sprite_dir(e,xml,rule,mode,log,copy_speed=False):
    """Oct 22 (pack 17): --extra-sprite-dir. VALUE-ONLY edits of the cloned extra-sprite
    emitter e (no behaviour, property or domain object added; RandomIndex/InvertBiasLink kept).
    sparks = the 8 domain KFPs copied from sp_sparks (direction only). m_speedScalarKFP is
    copied only with --extra-sprite-legacy-speed, so a picture does not inherit Spark Speed.
    up = gentle rise: target point straight up (0,0,1), target sphere 0.15, speed 0.4-0.6 m/s;
    the particle rule's own ptxu_Dampening (1.712) is the modest drag. An empty <Keyframes /> that
    gets a key is the only structural change (a key inside an existing property)."""
    def kv(seg,kfp):
        a,b=_kf_block(seg,kfp); return [tuple(m) for m in KV.findall(seg[a:b])]
    if mode=='sparks':
        ED='EmitterRuleDictionary'; src=xml[slice(*_item(xml,'sp_sparks',xml.index(f'<{ED}>'),xml.index(f'</{ED}>')))]
        for obj in ('CreationDomainObj','TargetDomainObj'):
            ss=src[src.index(f'<{obj}>'):src.index(f'</{obj}>')]; es=e[e.index(f'<{obj}>'):e.index(f'</{obj}>')]
            for at in _DOM_ATTRS:
                pa=re.search(rf'<{at} value="([^"]*)" />',ss).group(1); pe=re.search(rf'<{at} value="([^"]*)" />',es).group(1)
                if pa!=pe: raise SystemExit(f'--extra-sprite-dir sparks: {obj} {at} differs ({pe} vs sparks {pa}); refusing a non-value change')
        kfps=list(_DOM_KFPS)+(['ptxEmitterRule:m_speedScalarKFP'] if copy_speed else [])
        for kfp in kfps:
            old=kv(e,kfp); a,b=_kf_block(src,kfp); new=[tuple(m) for m in KV.findall(src[a:b])]
            if old!=new:
                e=_kf_put(e,kfp,src[a:b]); log.append(f'{rule} {kfp}: {[x[:3] for x in old] or "none"} -> {[x[:3] for x in new] or "none"} (sprite dir sparks)')
    elif mode=='up':
        for kfp,val in (('ptxTargetDomain:m_positionKFP','x="0" y="0" z="1" w="0"'),('ptxTargetDomain:m_sizeOuterKFP','x="0.15" y="0" z="0" w="0"'),
                        ('ptxTargetDomain:m_sizeInnerKFP','x="0" y="0" z="0" w="0"'),('ptxEmitterRule:m_speedScalarKFP','x="0.4" y="0.6" z="0" w="0"')):
            old=kv(e,kfp); e=_kf_one(e,kfp,val); new=kv(e,kfp)
            if old!=new: log.append(f'{rule} {kfp}: {[x[:3] for x in old] or "none"} -> {[x[:3] for x in new]} (sprite dir up)')
    else: raise SystemExit(f'--extra-sprite-dir: unknown mode {mode!r}')
    return e
SAFE_BLOOD_TEX=('ptfx_blood_squibs','ptfx_blood_spurt','ptfx_water_splash_kick','ptfx_blood_spray')
SHARED_NEVER=('ptfx_water_jets','ptfx_gloop','ptfx_smoke_thin_anim','ptfx_glow_rgb','ptfx_sparks','ptfx_bubbles_sheet')
def _flatten_on_black(src,dst):
    """Glow style ignores alpha, so composite the PNG onto black before BC7."""
    from PIL import Image
    im=Image.open(src).convert('RGBA'); bg=Image.new('RGBA',im.size,(0,0,0,255))
    Image.alpha_composite(bg,im).convert('RGB').save(dst,'PNG')
def _sprite_emissive(p,rule,opts,log):
    """Normal alpha: 2.5 at birth down to 1.5. Glow: 3 down to 2.5. --extra-sprite-glow overrides the start."""
    style=opts.get('style') or 'alpha'; g=opts.get('glow')
    if style=='glow':
        e0=3.0 if g is None else float(g); e1=2.5 if g is None else max(1.5,float(g)-0.5)
    else:
        e0=2.5 if g is None else float(g); e1=1.5 if g is None else max(1.0,float(g)-1.0)
    kfp='ptxu_Colour:m_emissiveIntensityKFP'; old=_keys(p,kfp)
    p=set_keys(p,kfp,[(0,(e0,e0,0,0)),(1,(e1,e1,0,0))])
    log.append(f'{rule} {kfp}: {[(fmt(t),v) for t,v in old]} -> {[(fmt(t),v) for t,v in _keys(p,kfp)]} (emissive {style})')
    return p
def _event_span(xml,rule):
    """(start,end) of the effect-event Item whose EmitterRule is `rule`, or None."""
    k=xml.find(f'<EmitterRule>{rule}</EmitterRule>')
    if k<0: return None
    ia=xml.rfind('<Item>',0,k)
    if ia<0: return None
    ls=xml.rfind('\n',0,ia); ind=xml[ls+1:ia]; close='\n'+ind+'</Item>'; ib=xml.find(close,k)
    if ib<0: return None
    return ia,ib+len(close)
def _item_enclosing(text,at):
    """The <Item> element that contains offset `at`, counting nested Items."""
    ia=text.rfind('<Item>',0,at)
    if ia<0: return None
    depth=0; i=ia
    while i<len(text):
        o=text.find('<Item>',i); c=text.find('</Item>',i)
        if c<0: return None
        if o!=-1 and o<c:
            depth+=1; i=o+6
        else:
            depth-=1; i=c+7
            if depth==0: return text[ia:i]
    return None
def _sign_lod_item(xml):
    """The sp_sign event's EvolvedKeyframeProps item for m_sizeScalarKFP, copied as-is. None if the sign has no such item (never invented)."""
    sp=_event_span(xml,'sp_sign')
    if not sp: return None
    seg=xml[sp[0]:sp[1]]; key='m_sizeScalarKFP'
    at=seg.find(key)
    if at<0 or '<EvolvedKeyframeProps' not in seg[:at]: return None
    return _item_enclosing(seg,at)
def _apply_sprite_lod(ev,xml,rule,log):
    """Copy only the sign's LOD sizeScalar item into this event. Empty sign props stay empty."""
    item=_sign_lod_item(xml)
    if not item or '<EvolvedKeyframeProps />' not in ev:
        log.append(f'{rule} LOD sizeScalar: not copied (sp_sign event has no sizeScalar evolution, or this event has no empty EvolvedKeyframeProps)')
        return ev
    ev=ev.replace('<EvolvedKeyframeProps />','<EvolvedKeyframeProps>\n'+item+'\n</EvolvedKeyframeProps>',1)
    log.append(f'{rule} LOD sizeScalar: copied the sp_sign event item (far-grow)')
    return ev
def _kfp_values(seg,kfp,fn):
    key=f'<Name>{kfp}</Name>'
    if key not in seg: return seg,False
    i=seg.index(key); j=seg.index('</Keyframes>',i)
    return seg[:i]+KV.sub(fn,seg[i:j])+seg[j:],True
def _open_rule_colour(seg,name,log):
    def col(m):
        w=float(m.group(4)); nw=w if w<0.05 else max(w,0.8)
        return f'<KeyframeValue x="1" y="1" z="1" w="{fmt(nw)}" />'
    def emi(m):
        x=max(float(m.group(1)),1.5); y=max(float(m.group(2)),1.5)
        return f'<KeyframeValue x="{fmt(x)}" y="{fmt(y)}" z="{m.group(3)}" w="{m.group(4)}" />'
    hit=False
    for kfp,fn in (('ptxu_Colour:m_rgbaMinKFP',col),('ptxu_Colour:m_rgbaMaxKFP',col),('ptxu_Colour:m_emissiveIntensityKFP',emi)):
        seg,did=_kfp_values(seg,kfp,fn); hit=hit or did
    if hit: log.append(f'replace rule {name}: colour opened to white, visible alpha >= 0.8, emissive >= 1.5')
    return seg
def _unlit_from_sign(seg,xml,log,name):
    """Copy ShaderTechnique / LightingMode / TechID from sp_sign when this rule's technique name contains 'lit'. Off unless --replace-blood-unlit. Names are not guessed."""
    tech=re.search(r'<ShaderTechnique>([^<]*)</ShaderTechnique>',seg)
    if not tech or 'lit' not in tech.group(1).lower(): return seg
    try:
        a,b=_item(xml,'sp_sign',xml.index('<ParticleRuleDictionary>'),xml.index('</ParticleRuleDictionary>'))
    except ValueError:
        log.append(f'replace rule {name}: unlit copy skipped (no sp_sign particle rule)'); return seg
    sign=xml[a:b]
    st=re.search(r'<ShaderTechnique>([^<]*)</ShaderTechnique>',sign)
    if not st or 'lit' in st.group(1).lower():
        log.append(f'replace rule {name}: unlit copy skipped (sp_sign technique is not an unlit source)'); return seg
    seg=re.sub(r'<ShaderTechnique>[^<]*</ShaderTechnique>',st.group(0),seg,count=1)
    for tag in ('LightingMode','ShaderTemplateTechniqueID','BlendSet'):
        sm=re.search(rf'<{tag} value="[^"]*" />',sign); 
        if sm and re.search(rf'<{tag} value="[^"]*" />',seg):
            seg=re.sub(rf'<{tag} value="[^"]*" />',sm.group(0),seg,count=1)
    log.append(f'replace rule {name}: lit technique replaced with sp_sign {st.group(1)} (unconfirmed in game)')
    return seg
def _replace_stock_blood(xml,name,png,work,log,unlit=False):
    """Recolour every particle rule that uses one safe blood texture. Pixel rewrite only when signtex.make_dxt5 exists and the entry is DXT5. Shared textures are refused."""
    if name in SHARED_NEVER: raise SystemExit(f'--replace-stock-blood refuses shared texture {name}')
    if name not in SAFE_BLOOD_TEX: raise SystemExit(f'--replace-stock-blood: {name} is not a blood-only texture ({", ".join(SAFE_BLOOD_TEX)})')
    td=xml.index('<TextureDictionary>'); tde=xml.index('</TextureDictionary>')
    if f'<Name>{name}</Name>' not in xml[td:tde]: raise SystemExit(f'--replace-stock-blood: {name} is not in this template')
    i=xml.index(f'<Name>{name}</Name>',td); seg=xml[i:xml.index('</Item>',i)]
    fmt_m=re.search(r'<Format>([^<]+)</Format>',seg); fmt=fmt_m.group(1) if fmt_m else ''
    w=int(re.search(r'<Width value="(\d+)" />',seg).group(1)); h=int(re.search(r'<Height value="(\d+)" />',seg).group(1))
    mips=int(re.search(r'<MipLevels value="(\d+)" />',seg).group(1))
    ds=xml.index('<ParticleRuleDictionary>'); de=xml.index('</ParticleRuleDictionary>'); body=xml[ds:de]
    edits=[]
    for m in re.finditer(r'\n  <Item>.*?\n  </Item>',body,re.S):
        item=m.group(0)
        if f'<TextureName>{name}</TextureName>' not in item: continue
        rn=re.search(r'<Name>([^<]+)</Name>',item).group(1)
        nxt=_open_rule_colour(item,rn,log)
        if unlit: nxt=_unlit_from_sign(nxt,xml,log,rn)
        edits.append((m.start(),m.end(),nxt))
    if not edits: raise SystemExit(f'--replace-stock-blood: no particle rule uses {name}')
    for a,b,nxt in reversed(edits): body=body[:a]+nxt+body[b:]
    xml=xml[:ds]+body+xml[de:]
    fn=None
    try:
        import signtex; fn=getattr(signtex,'make_dxt5',None)
    except ImportError:
        fn=None
    if fn and fmt=='D3DFMT_DXT5':
        fn(png,os.path.join(work,name+'.dds'),w,h,mips)
        log.append(f'replace {name}: DXT5 {w}x{h} mips={mips} rewritten from {os.path.basename(png)} (entry size and format unchanged)')
    else:
        log.append(f'replace {name}: colour keys opened; pixels NOT rewritten ({fmt or "unknown format"}; DXT5 encoder {"missing" if not fn else "refused a non-DXT5 entry"})')
    return xml
def _extra_sprites(xml,specs,work,log,tex_size=128,oneshot=True,sprite_dir='random',sprite_speed=1.0,sprite_spin='none',spin_start=False,opts=None):
    """Oct 22 (one-off chrome skulls): for each NAME=PNG add a camera-facing, NORMAL-alpha
    sprite rule sp_NAME (particle + emitter cloned from sp_glitter, header and shader
    vars from sp_sign so it blends like the sign), white tint, its own BC7 texture
    ptfx_sp_NAME with full mips, COUNT sprites per kill, SIZE m, and an event on the
    effect. sp_glitter / sp_sparks themselves are not touched.
    Oct 22 3 AM (skull crash): defaults copy the in-game-proven SNOWSKI snowski_flakes method:
    a ONE-SHOT burst emitter (IsOneShot 1, COUNT spawned at once, life 1.5-2 s) and a 128x128
    BC7 texture (8 mips). Nov 6: its domains are the ref-17 burst, its speed a 2.5 m throw (PICTURE_BURST_*). oneshot=False / tex_size=256
    give the old continuous glitter-style emitter and 256 texture of packs 11/12."""
    import signtex
    PD,ED='ParticleRuleDictionary','EmitterRuleDictionary'
    def span(d): return xml.index(f'<{d}>'),xml.index(f'</{d}>')
    opts=opts or {}
    if len(specs)>3: raise SystemExit('--extra-sprite: at most 3 PNGs per pack')
    if len(specs)>1: log.append(f'RISKY: {len(specs)} extra sprites in one pack (crashed packs 11/12 had 3); test in game before sharing')
    if tex_size!=128: log.append(f'RISKY: extra sprite texture {tex_size}x{tex_size} (only 128 is in-game proven)')
    for name,path,count,size in specs:
        rule=f'sp_{name}'; tex=f'ptfx_sp_{name}'
        if f'<Name>{rule}</Name>' in xml: raise SystemExit(f'--extra-sprite: {rule} already exists')
        # particle rule
        style=opts.get('style') or 'alpha'
        if style not in ('alpha','glow'): raise SystemExit(f'--extra-sprite-style: {style!r} must be alpha or glow')
        a,b=_item(xml,'sp_glitter',*span(PD)); p=xml[a:b].replace('<Name>sp_glitter</Name>',f'<Name>{rule}</Name>',1)
        sa,sb=_item(xml,'sp_sign',*span(PD)); sg=xml[sa:sb]
        if style=='glow':
            # keep sp_glitter's additive shader (RGB_soft, BlendSet 1). Only the texture name changes.
            if '<TextureName>' not in p: raise SystemExit('--extra-sprite-style glow: glitter rule has no TextureName')
            p=re.sub(r'<TextureName>[^<]+</TextureName>',f'<TextureName>{tex}</TextureName>',p,count=1)
        else:
            for tag in ('ShaderTechnique','BlendSet','LightingMode','ShaderTemplateTechniqueID','DiffuseMode','SortType'):
                pat=re.compile(rf'<{tag}( value="[^"]*" />|>[^<]*</{tag}>)'); p=pat.sub(pat.search(sg).group(0).replace('\\','\\\\'),p,count=1)
            sv=sg[sg.index('<ShaderVars>'):sg.index('</ShaderVars>')].replace('<TextureName>ptfx_sp_sign</TextureName>',f'<TextureName>{tex}</TextureName>')
            p=p[:p.index('<ShaderVars>')]+sv+p[p.index('</ShaderVars>'):]
        def kblock(seg,kfp,fn):
            i=seg.index(f'<Name>{kfp}</Name>'); j=seg.index('</Keyframes>',i); return seg[:i]+KV.sub(fn,seg[i:j])+seg[j:]
        for kfp in ('ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'):   # white tint, start fully opaque, keep the fade-out
            p=kblock(p,kfp,lambda m:f'<KeyframeValue x="1" y="1" z="1" w="{"1" if float(m.group(4))>0 else "0"}" />')
        p=_sprite_emissive(p,rule,opts,log)
        sp=opts.get('spread'); lo,hi=(0.85,1.15) if sp is None else (1-sp,1+sp)
        p=kblock(p,'ptxu_Size:m_whdMinKFP',lambda m:f'<KeyframeValue x="{fmt(size*lo)}" y="{fmt(size*lo)}" z="{m.group(3)}" w="{m.group(4)}" />')
        p=kblock(p,'ptxu_Size:m_whdMaxKFP',lambda m:f'<KeyframeValue x="{fmt(size*hi)}" y="{fmt(size*hi)}" z="{m.group(3)}" w="{m.group(4)}" />')
        p=_sprite_particle_opts(p,rule,opts,log)
        if sprite_spin=='flat' or spin_start: _sprite_spin(p,rule,sprite_spin,spin_start)
        if sprite_spin in ('turntable','flip'):   # FAKED via the existing size keys, no behaviour insert
            lf=opts.get('life') or (1.5,2.5); life=(lf[0]+lf[1])/2
            p=_fake_spin_size(p,rule,'--extra-sprite-spin '+sprite_spin,0 if sprite_spin=='turntable' else 1,(opts.get('spin_speed') or 180.0)/360.0,life,log,f'sprite spin faked, mean life {fmt(life)} s')
        pe=span(PD)[1]; cut=xml.rfind('\n',0,pe); xml=xml[:cut]+p+xml[cut:]
        # emitter rule: COUNT per kill over the 0.4 s effect, size scalar 100 % so whd is the real size
        a,b=_item(xml,'sp_glitter',*span(ED)); e=xml[a:b].replace('<Name>sp_glitter</Name>',f'<Name>{rule}</Name>',1)
        if oneshot:   # snowski_flakes: one burst of COUNT when the event fires
            def kset(seg,kfp,val):   # replace the whole key list of kfp with ONE key at t=0
                i=seg.index(f'<Name>{kfp}</Name>'); k0=seg.index('<Keyframes',i)
                j=k0+len('<Keyframes />') if seg.startswith('<Keyframes />',k0) else seg.index('</Keyframes>',k0)+len('</Keyframes>')
                ind=seg[seg.rfind('\n',0,k0)+1:k0]
                ks=(f'<Keyframes>\n{ind} <Item>\n{ind}  <KeyframeTime x="0" y="0" z="0" w="0" />\n'
                    f'{ind}  <KeyframeValue {val} />\n{ind} </Item>\n{ind}</Keyframes>')
                return seg[:k0]+ks+seg[j:]
            if '<IsOneShot value="0" />' not in e: raise SystemExit('--extra-sprite: glitter emitter has no IsOneShot 0')
            e=e.replace('<IsOneShot value="0" />','<IsOneShot value="1" />',1)
            e=kset(e,'ptxEmitterRule:m_spawnRateOverTimeKFP',f'x="{count}" y="{count}" z="0" w="0"')
            lf=opts.get('life'); e=kset(e,'ptxEmitterRule:m_particleLifeKFP','x="1.5" y="2.5" z="0.01" w="0.01"' if lf is None else f'x="{fmt(lf[0])}" y="{fmt(lf[1])}" z="0.01" w="0.01"')
            e=kset(e,'ptxEmitterRule:m_sizeScalarKFP','x="100" y="100" z="100" w="0"')
            for kfp,val in PICTURE_BURST_DOMAINS:   # value-only: a property the clone lacks is not added
                if f'<Name>{kfp}</Name>' in e: e=kset(e,kfp,val)
                else: log.append(f'{rule} {kfp}: not in the glitter emitter, left out of the burst')
        else:
            e=kblock(e,'ptxEmitterRule:m_spawnRateOverTimeKFP',lambda m:f'<KeyframeValue x="{fmt(count/0.4)}" y="{fmt(count/0.4)}" z="{m.group(3)}" w="{m.group(4)}" />')
            e=kblock(e,'ptxEmitterRule:m_sizeScalarKFP',lambda m:f'<KeyframeValue x="100" y="100" z="100" w="{m.group(4)}" />')
        if sprite_dir!='random': e=_sprite_dir(e,xml,rule,sprite_dir,log,copy_speed=bool(opts.get('legacy_speed')))
        th=opts.get('throw')
        if th is not None:
            lf=opts.get('life'); T=None if lf is None else (float(lf[0])+float(lf[1]))/2
            if sprite_speed!=1.0: log.append(f'{rule}: --extra-sprite-throw replaces --extra-sprite-speed')
            e=_sprite_throw(e,rule,float(th),T,log)
        elif sprite_speed!=1.0: e=_sprite_speed(e,rule,sprite_speed,log)
        if oneshot and f'<Name>{PICTURE_BURST_SPEED}</Name>' in e:
            a,b=_kf_block(e,PICTURE_BURST_SPEED)
            if e.startswith('<Keyframes />',a):
                lf=opts.get('life'); T=None if lf is None else (float(lf[0])+float(lf[1]))/2
                log.append(f'{rule}: no speed key, default picture throw {fmt(PICTURE_BURST_THROW_M)} m (in-game spreadfix1)')
                e=_sprite_throw(e,rule,PICTURE_BURST_THROW_M,T,log)
        ee=span(ED)[1]; xml=xml[:xml.rfind('\n',0,ee)]+e+xml[xml.rfind('\n',0,ee):]
        # event on the effect, right after the glitter event
        k=xml.index('<EmitterRule>sp_glitter</EmitterRule>'); ia=xml.rfind('<Item>',0,k); ls=xml.rfind('\n',0,ia); ind=xml[ls+1:ia]
        close='\n'+ind+'</Item>'; ib=xml.index(close,k)+len(close)
        ev=xml[ls:ib].replace('<EmitterRule>sp_glitter</EmitterRule>',f'<EmitterRule>{rule}</EmitterRule>').replace('<ParticleRule>sp_glitter</ParticleRule>',f'<ParticleRule>{rule}</ParticleRule>')
        ev=_apply_sprite_lod(ev,xml,rule,log)
        xml=xml[:ib]+ev+xml[ib:]
        # texture: DDS + dictionary entry (kept in hash order like the template)
        src=path
        if style=='glow':
            src=os.path.join(work,name+'_glow.png'); _flatten_on_black(path,src)
            log.append(f'{rule}: glow style composited {os.path.basename(path)} onto black (additive ignores alpha)')
        mips=signtex.make_plain(src,os.path.join(work,tex+'.dds'),tex_size)
        td=xml.index('<TextureDictionary>'); tde=xml.index('</TextureDictionary>')
        x=xml.index('<Name>ptfx_sp_sign</Name>',td); ta=xml.rfind('<Item>',td,x); tb=xml.index('</Item>',x)+len('</Item>')
        ti=xml[ta:tb].replace('ptfx_sp_sign',tex)
        ti=re.sub(r'<Width value="\d+" />',f'<Width value="{tex_size}" />',ti); ti=re.sub(r'<Height value="\d+" />',f'<Height value="{tex_size}" />',ti)
        ti=re.sub(r'<MipLevels value="\d+" />',f'<MipLevels value="{mips}" />',ti)
        h=_joaat(tex); pos=None
        for m in re.finditer(r'<Item>\s*<Name>([^<]+)</Name>',xml[td:tde]):
            if _joaat(m.group(1))>h: pos=td+m.start(); break
        if pos is None: pos=xml.rfind('\n',td,tde)+1; xml=xml[:pos]+'  '+ti+'\n'+xml[pos:]
        else: xml=xml[:pos]+ti+'\n  '+xml[pos:]
        log.append(f'extra sprite {rule}: camera-facing {"additive glow" if style=="glow" else "normal-alpha"} clone of sp_glitter, white tint, '
                   + (f'one-shot burst of {count} per kill (IsOneShot 1, life '+('1.5-2.5' if opts.get('life') is None else f"{fmt(opts['life'][0])}-{fmt(opts['life'][1])}")+' s, like snowski_flakes)' if oneshot else f'{count} per kill (continuous emitter, IsOneShot 0)')
                   + f', {fmt(size*lo)}-{fmt(size*hi)} m, texture {tex} <- {os.path.basename(path)} ({tex_size}x{tex_size} BC7, {mips} mips), event added')
    return xml
def _kfp(text,dtag,rule,kfp,fn,log,label):
    ds=text.index(f'<{dtag}>'); de=text.index(f'</{dtag}>'); i,j=rule_span(text,rule,ds,de); seg=text[i:j]
    a=seg.index(f'<Name>{kfp}</Name>'); b=seg.index('</Keyframes>',a); k=seg.find('<Keyframes',a)
    if seg.startswith('<Keyframes />',k): log.append(f'{rule} {kfp.split(":")[-1]}: template has no keys, left unchanged ({label} not applied)'); return text  # empty <Keyframes />: don't run into the next property
    old=KV.findall(seg[a:b]); new=KV.sub(fn,seg[a:b])
    log.append(f'{rule} {kfp.split(":")[-1]}: {[tuple(x[:3]) for x in old]} -> {[tuple(x[:3]) for x in KV.findall(new)]} ({label})')
    return text[:i]+seg[:a]+new+seg[b:]+text[j:]
def _alpha(text,rule,k,log,label='smoke opacity'):
    ps=text.index('<ParticleRuleDictionary>'); pe=text.index('</ParticleRuleDictionary>'); i,j=rule_span(text,rule,ps,pe); seg=text[i:j]
    for tag in ('RGBAMinKFP','RGBAMaxKFP'):
        a=seg.index(f'<{tag}>'); b=seg.index(f'</{tag}>',a); old=[x[3] for x in KV.findall(seg[a:b])]
        blk=KV.sub(lambda m:f'<KeyframeValue x="{m.group(1)}" y="{m.group(2)}" z="{m.group(3)}" w="{fmt(min(1.0,max(0.0,float(m.group(4))*k)))}" />',seg[a:b])
        log.append(f'{rule} {tag} alpha: {old} -> {[x[3] for x in KV.findall(blk)]} ({label} x{k})'); seg=seg[:a]+blk+seg[b:]
    return text[:i]+seg+text[j:]
def _flash(text,s,log):
    """--flash-strength. sp_flash is RGB_soft / BlendSet 1 (additive), so alpha does
    nothing: s>0 scales the RGB of every ptxu_Colour key and m_emissiveIntensityKFP;
    s=0 removes the sp_flash event from every effect (no flash, no wall splash)."""
    if s<=0:
        n=0
        while True:
            k=text.find('<EmitterRule>sp_flash</EmitterRule>')
            if k<0: break
            a=text.rfind('<Item>',0,k); ls=text.rfind('\n',0,a); ind=text[ls+1:a]   # the event's own <Item> line
            close='\n'+ind+'</Item>'; b=text.index(close,k)+len(close)              # its matching </Item> (same indent)
            a=ls+1 if ind.strip()=='' else a
            text=text[:a]+text[b:]; n+=1
        log.append(f'flash strength x0: sp_flash event removed from {n} effect(s) (rules kept, nothing emits them)')
        return text
    ps=text.index('<ParticleRuleDictionary>'); pe=text.index('</ParticleRuleDictionary>'); i,j=rule_span(text,'sp_flash',ps,pe); seg=text[i:j]
    for tag in ('RGBAMinKFP','RGBAMaxKFP'):
        a=seg.index(f'<{tag}>'); b=seg.index(f'</{tag}>',a); old=[tuple(x[:3]) for x in KV.findall(seg[a:b])]
        blk=KV.sub(lambda m:f'<KeyframeValue x="{fmt(float(m.group(1))*s)}" y="{fmt(float(m.group(2))*s)}" z="{fmt(float(m.group(3))*s)}" w="{m.group(4)}" />',seg[a:b])
        log.append(f'sp_flash {tag} rgb: {old} -> {[tuple(x[:3]) for x in KV.findall(blk)]} (flash strength x{s})'); seg=seg[:a]+blk+seg[b:]
    text=text[:i]+seg+text[j:]
    return _kfp(text,'ParticleRuleDictionary','sp_flash','ptxu_Colour:m_emissiveIntensityKFP',
                lambda m:f'<KeyframeValue x="{fmt(float(m.group(1))*s)}" y="{fmt(float(m.group(2))*s)}" z="{fmt(float(m.group(3))*s)}" w="{m.group(4)}" />',log,f'flash strength x{s}')
def _sign_tex_xml(xml,res,mips):
    """Texture dictionary entry for ptfx_sp_sign: width/height/mips to match the new DDS."""
    i=xml.index('<Name>ptfx_sp_sign</Name>'); j=xml.index('</Item>',i); seg=xml[i:j]
    seg=re.sub(r'<Width value="\d+" />',f'<Width value="{res}" />',seg); seg=re.sub(r'<Height value="\d+" />',f'<Height value="{res}" />',seg)
    seg=re.sub(r'<MipLevels value="\d+" />',f'<MipLevels value="{mips}" />',seg)
    return xml[:i]+seg+xml[j:]
def shape(text,a,log):
    E,P='EmitterRuleDictionary','ParticleRuleDictionary'
    ss=getattr(a,'smoke_size',None); so=getattr(a,'smoke_opacity',None); sl=getattr(a,'spark_length',None); sc=getattr(a,'spark_curve',None)
    sf=getattr(a,'spark_fall',None); sv=getattr(a,'spark_speed',None)   # Oct 21 8:30 PM: spark direction (SPEC 6a Falling/Wide)
    if ss is not None and ss!=1.0:
        mul=lambda m:f'<KeyframeValue x="{fmt(float(m.group(1))*ss)}" y="{fmt(float(m.group(2))*ss)}" z="{fmt(float(m.group(3))*ss)}" w="{m.group(4)}" />'
        for r in ('sp_smoke','sp_smoke_big'):
            tl=[]; text=_kfp(text,E,r,'ptxEmitterRule:m_sizeScalarKFP',mul,tl,f'smoke size x{ss}')
            if any('template has no keys' in l for l in tl):
                # Oct 22: sp_smoke_big has no emitter size scalar; its real size is the
                # particle rule's ptxu_Size m_whdMin/MaxKFP (0.22-3.0 m), so scale those instead
                for kp in ('ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'):
                    text=_kfp(text,P,r,kp,mul,log,f'smoke size x{ss}, no emitter size scalar so particle size scaled')
            else: log.extend(tl)
    if so is not None and so!=1.0:
        for r in ('sp_smoke','sp_smoke_big'): text=_alpha(text,r,so,log)
    fs=getattr(a,'flash_strength',None)   # Oct 22: 0 = no flash (no wall splash); the sign's ptxu_Light is not touched
    if fs is not None and fs!=1.0: text=_flash(text,fs,log)
    sgl=getattr(a,'sign_light',None)   # Oct 22: the only real dynamic light (wall/ground glow) is sp_sign's ptxu_Light
    if sgl is not None and sgl!=1.0:
        text=_kfp(text,P,'sp_sign','ptxu_Light:m_intensityKFP',lambda m:f'<KeyframeValue x="{fmt(float(m.group(1))*sgl)}" y="{fmt(float(m.group(2))*sgl)}" z="{fmt(float(m.group(3))*sgl)}" w="{m.group(4)}" />',log,f'sign light x{sgl}')
    if sl is not None and sl!=1.0:
        for kf in ('ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'):
            text=_kfp(text,P,'sp_sparks',kf,lambda m:f'<KeyframeValue x="{m.group(1)}" y="{fmt(float(m.group(2))*sl)}" z="{m.group(3)}" w="{m.group(4)}" />',log,f'spark streak length x{sl}')
    if sc is not None and sc!=0.0:
        s=min(sc/0.9,1.5); gz=(1+0.6*s) if sf is None else sf; dr=max(0.4,1-0.3*s)   # sc=0.9 reproduces build_neb variant C exactly (+-0.9 sideways, gravity x1.6, drag x0.7)
        for kf,sx in (('ptxu_Acceleration:m_xyzMinKFP',-sc),('ptxu_Acceleration:m_xyzMaxKFP',sc)):
            text=_kfp(text,P,'sp_sparks',kf,lambda m,sx=sx:(f'<KeyframeValue x="{fmt(sx)}" y="{fmt(sx)}" z="{fmt(float(m.group(3))*gz)}" w="{m.group(4)}" />' if float(m.group(3))!=0 else m.group(0)),log,f'spark curve {sc}: sideways {sx:+g}, gravity x{gz:.3g}')
        for kf in ('ptxu_Dampening:m_xyzMinKFP','ptxu_Dampening:m_xyzMaxKFP'):
            text=_kfp(text,P,'sp_sparks',kf,lambda m:f'<KeyframeValue x="{fmt(float(m.group(1))*dr)}" y="{fmt(float(m.group(2))*dr)}" z="{fmt(float(m.group(3))*dr)}" w="{m.group(4)}" />',log,f'spark drag x{dr:.3g} (curve carries)')
    elif sf is not None and sf!=1.0:   # fall on its own: gravity = template acceleration z x sf (0 = flies straight)
        for kf in ('ptxu_Acceleration:m_xyzMinKFP','ptxu_Acceleration:m_xyzMaxKFP'):
            text=_kfp(text,P,'sp_sparks',kf,lambda m:f'<KeyframeValue x="{m.group(1)}" y="{m.group(2)}" z="{fmt(float(m.group(3))*sf) if float(m.group(3))!=0 else m.group(3)}" w="{m.group(4)}" />',log,f'spark fall x{sf}')
    sz=getattr(a,'sign_scale',None)   # Oct 22: logo size (sign-scale 50-200 %). Scales the sign quad; far-grow LOD / --backup scalars still apply on top
    if sz is not None and sz!=1.0:
        for kf in ('ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'):
            text=_kfp(text,P,'sp_sign',kf,lambda m:f'<KeyframeValue x="{fmt(float(m.group(1))*sz)}" y="{fmt(float(m.group(2))*sz)}" z="{m.group(3)}" w="{m.group(4)}" />',log,f'sign size x{sz}')
    st=getattr(a,'spark_throw',None)
    if st is not None:
        drag=getattr(a,'spark_drag',None)
        lo,hi,omit,risky=_throw_speeds('sparks',st,drag=1.0 if drag is None else drag)
        if risky: log.append(f'RISKY: --spark-throw {fmt(st)} m writes {fmt(max(lo,hi))} m/s')
        if omit:
            log.append(f'--spark-throw {fmt(st)} m at drag 1: template speed left unchanged ({fmt(lo)}-{fmt(hi)} m/s)')
        else:
            text=_kfp(text,E,'sp_sparks','ptxEmitterRule:m_speedScalarKFP',lambda m,lo=lo,hi=hi:f'<KeyframeValue x="{fmt(lo)}" y="{fmt(hi)}" z="{m.group(3)}" w="{m.group(4)}" />',log,f'spark throw {fmt(st)} m -> {fmt(lo)}-{fmt(hi)} m/s')
        if sv not in (None,1.0): log.append('--spark-throw replaces --spark-speed')
    elif sv is not None and sv!=1.0:
        text=_kfp(text,E,'sp_sparks','ptxEmitterRule:m_speedScalarKFP',lambda m:f'<KeyframeValue x="{fmt(float(m.group(1))*sv)}" y="{fmt(float(m.group(2))*sv)}" z="{m.group(3)}" w="{m.group(4)}" />',log,f'spark speed x{sv}')
    return text
# ---- UI-kit controls (Oct 22 launch; design web/ui-kit/contract.json). VALUE-ONLY multipliers of keys the template
# already has (no key, property, behaviour or emitter added; IsOneShot untouched) and key-list edits of the existing smoke
# colour / sign glow properties (the --sign-motion method; values proven in the neb B/C packs). Unset = no edit.
UI_SCALES=(  # attr, flag, dictionary, rules, properties, components scaled, label
 ('hang_time','--hang-time','EmitterRuleDictionary',('sp_smoke','sp_smoke_big'),('ptxEmitterRule:m_particleLifeKFP',),'xy','smoke hang time: particle life'),
 ('smoke_drift','--smoke-drift','EmitterRuleDictionary',('sp_smoke','sp_smoke_big'),('ptxEmitterRule:m_speedScalarKFP',),'xy','smoke drift: launch speed'),
 ('spark_amount','--spark-amount','EmitterRuleDictionary',('sp_sparks',),('ptxEmitterRule:m_spawnRateOverTimeKFP',),'xy','spark amount: one-shot burst count'),
 ('spark_drag','--spark-drag','ParticleRuleDictionary',('sp_sparks',),('ptxu_Dampening:m_xyzMinKFP','ptxu_Dampening:m_xyzMaxKFP'),'xyz','spark drag'),
 ('glitter_amount','--glitter-amount','EmitterRuleDictionary',('sp_glitter',),('ptxEmitterRule:m_spawnRateOverTimeKFP',),'xy','glitter amount: spawn rate'),
 ('glitter_size','--glitter-size','ParticleRuleDictionary',('sp_glitter',),('ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'),'xy','glitter size'),
)
SIGN_PULSE_FROM=[(0.0,'4'),(0.15,'2'),(1.0,'1.5')]                       # template sp_sign glow (min = max)
SIGN_PULSE=[(0,4),(0.15,2),(0.35,2.7),(0.55,1.8),(0.75,2.5),(1,1.5)]      # neb B/C: 2 glow pulses while the name shows
SMOKE_SHADE=0.12                                                          # --smoke-random-shades: Min darker / Max lighter by 12 %
def _ui_scale(text,flag,dtag,rule,kfp,comps,k,label,log):
    ds=text.index(f'<{dtag}>'); de=text.index(f'</{dtag}>'); i,j=rule_span(text,rule,ds,de); seg=text[i:j]; a,b=_kf_block(seg,kfp)
    if seg.startswith('<Keyframes />',a) or not KV.search(seg[a:b]): raise SystemExit(f'{flag}: template {rule} {kfp} has no keys to scale (template mismatch), no pack written')
    def f(m):
        v=[m.group(n) for n in (1,2,3,4)]
        for c in comps:
            n='xyzw'.index(c)
            if float(v[n])!=0: v[n]=fmt(float(v[n])*k)
        return f'<KeyframeValue x="{v[0]}" y="{v[1]}" z="{v[2]}" w="{v[3]}" />'
    blk=KV.sub(f,seg[a:b])
    log.append(f'{rule} {kfp.split(":")[-1]}: {[tuple(x[:3]) for x in KV.findall(seg[a:b])]} -> {[tuple(x[:3]) for x in KV.findall(blk)]} ({label} x{fmt(k)})')
    return text[:i]+seg[:a]+blk+seg[b:]+text[j:]
def _sign_pulse(text,a,log):
    mo=getattr(a,'sign_motion',None) or 'rise'
    if 'emis' in SIGN_MOTION.get(mo,{}): raise SystemExit(f'--sign-pulse can not be combined with --sign-motion {mo} (both write the logo glow keys)')
    PD='ParticleRuleDictionary'; kfp='ptxu_Colour:m_emissiveIntensityKFP'
    ds=text.index(f'<{PD}>'); de=text.index(f'</{PD}>'); i,j=rule_span(text,'sp_sign',ds,de); seg=text[i:j]; old=_keys(seg,kfp)
    if [(t,v[0],v[1],v[2],v[3]) for t,v in old]!=[(t,g,g,'0','0') for t,g in SIGN_PULSE_FROM]:
        raise SystemExit(f'--sign-pulse: sp_sign glow keys {_fmtkeys(old)} differ from the template; refusing to guess')
    seg=set_keys(seg,kfp,[(t,(g,g,'0','0')) for t,g in SIGN_PULSE])
    log.append(f'sp_sign {kfp}: {_fmtkeys(old)} -> {_fmtkeys(_keys(seg,kfp))} (sign glow pulse: 2 pulses, size/rise/fade = template)')
    return text[:i]+seg+text[j:]
def _parse_gradient(s):
    toks=[x for x in re.split(r'[ ,;]+',s.strip()) if x]
    if len(toks) not in (2,3) or not all(re.fullmatch(r'#?[0-9a-fA-F]{6}',x) for x in toks):
        raise argparse.ArgumentTypeError(f'smoke gradient wants 2 or 3 #RRGGBB colours (start,[middle,]end), e.g. #1E6BFF,#9D3BFF,#FF5CC8, got {s!r}')
    return tuple(parse_color('#'+x.lstrip('#')) for x in toks)
def _smoke_colours(text,stops,shades,log):
    """--smoke-gradient: colour over life on sp_smoke + sp_smoke_big ptxu_Colour m_rgbaMin/MaxKFP (stops evenly at
    0..1, keys = stop times + the rule's own alpha key times, alpha curve kept, so --smoke-opacity still applies).
    --smoke-random-shades: Min keys 12 % darker, Max keys 12 % lighter (each particle picks between Min and Max).
    Same properties, keys only; recolour/--smoke still drives the flash."""
    PD='ParticleRuleDictionary'
    for rule in ('sp_smoke','sp_smoke_big'):
        ds=text.index(f'<{PD}>'); de=text.index(f'</{PD}>'); i,j=rule_span(text,rule,ds,de); seg=text[i:j]
        for kfp,side in (('ptxu_Colour:m_rgbaMinKFP',-1),('ptxu_Colour:m_rgbaMaxKFP',1)):
            old=_keys(seg,kfp)
            if not old: raise SystemExit(f'--smoke-gradient/--smoke-random-shades: template {rule} {kfp} has no keys (template mismatch), no pack written')
            alpha=[(t,float(v[3])) for t,v in old]
            if stops:
                st=[(n/(len(stops)-1),c) for n,c in enumerate(stops)]
                ts=sorted({round(t,6) for t,_ in st}|{round(t,6) for t,_ in old}); src=[(t,c) for t,c in st]
            else:
                ts=[t for t,_ in old]; src=[(t,tuple(float(x) for x in v[:3])) for t,v in old]
            f=1.0+side*SMOKE_SHADE if shades else 1.0
            keys=[(t,tuple(min(1.0,max(0.0,_interp([(tt,c[n]) for tt,c in src],t)*f)) for n in range(3))+(_interp(alpha,t),)) for t in ts]
            seg=set_keys(seg,kfp,keys)
            what=('gradient '+'>'.join('#%02X%02X%02X'%tuple(round(x*255) for x in c) for c in stops) if stops else 'colours kept')+(f', random shades {"-" if side<0 else "+"}{round(SMOKE_SHADE*100)}%' if shades else '')
            log.append(f'{rule} {kfp.split(":")[-1]}: {len(old)} keys -> {len(keys)} keys, (t,r,g,b,a) {[(fmt(t),)+tuple(fmt(float(x)) for x in v) for t,v in _keys(seg,kfp)]} ({what})')
        text=text[:i]+seg+text[j:]
    return text
def ui_controls(text,a,log):
    for attr,flag,dtag,rules,kfps,comps,label in UI_SCALES:
        k=getattr(a,attr,None)
        if k is None or k==1.0: continue
        for r in rules:
            for kfp in kfps: text=_ui_scale(text,flag,dtag,r,kfp,comps,k,label,log)
    if getattr(a,'sign_pulse',False): text=_sign_pulse(text,a,log)
    g=getattr(a,'smoke_gradient',None); sh=bool(getattr(a,'smoke_random_shades',False))
    if g or sh: text=_smoke_colours(text,g,sh,log)
    return text
def _life(s):
    m=re.fullmatch(r'\s*([0-9.]+)\s*(?:-|,|:)\s*([0-9.]+)\s*',s) or re.fullmatch(r'\s*([0-9.]+)\s*',s)
    if not m: raise argparse.ArgumentTypeError('life wants MIN-MAX seconds, e.g. 1.5-2')
    a=float(m.group(1)); b=float(m.group(2)) if m.lastindex==2 else a
    if not (0.2<=a<=b<=6.0): raise argparse.ArgumentTypeError('life must be 0.2 <= MIN <= MAX <= 6 s')
    return (a,b)
def _rng(lo,hi):
    def f(s):
        try: v=float(s)
        except ValueError: raise argparse.ArgumentTypeError(f'must be a number between {lo} and {hi}, got {s!r}') from None
        if not lo<=v<=hi: raise argparse.ArgumentTypeError(f'must be between {lo} and {hi}, got {s!r}')
        return v
    return f

def md5(p): return hashlib.md5(open(p,'rb').read()).hexdigest()

def run(cmd):
    r=subprocess.run(cmd,capture_output=True,text=True)
    if r.returncode!=0 or 'Exception' in r.stdout+r.stderr: print(r.stdout,r.stderr); raise SystemExit('yptool failed: '+' '.join(cmd))
    return r.stdout

_LAYOUT_KEYS={'content/*.rpf':'--content-rpf','x64/*.rpf':'--x64-rpf'}
def _layout_flags(path):
    """pack-layout.json -> yptool build flags ['--content-rpf',A,'--x64-rpf',B] when the rename map is exactly the two inner
    archives (what cwext yptool can name itself); anything else -> None = keep the rpf_layout rename after the build."""
    try:
        with open(path,encoding='utf-8') as f: ren=json.load(f)['rename']
    except Exception: return None
    if not isinstance(ren,dict) or {k.lower() for k in ren}!=set(_LAYOUT_KEYS) or len(ren)!=2: return None
    out=[]
    for k,v in sorted(ren.items(),key=lambda kv:kv[0].lower()):
        if not isinstance(v,str) or v!=v.lower() or not re.fullmatch(r'[a-z0-9_\-]{1,48}\.rpf',v): return None
        out+=[_LAYOUT_KEYS[k.lower()],v]
    return out
_YP_LAYOUT=[]
def _yptool_has_layout_flags():
    """Does this yptool take --content-rpf/--x64-rpf? cwext yptool strips them and then answers (CodeWalker check or usage);
    the older yptool (bundled EEEC39D3, dev 3E85FAE2) has no such option and returns 0 silently on an unknown first word."""
    if not _YP_LAYOUT:
        try:
            r=subprocess.run(yptool()+['--content-rpf','dlc.rpf'],capture_output=True,text=True,timeout=60)
            o=(r.stdout+r.stderr).lower(); _YP_LAYOUT.append('codewalker' in o or 'usage: yptool' in o)
        except Exception: _YP_LAYOUT.append(False)
    return _YP_LAYOUT[0]
def yptool():
    for c in (os.path.join(ROOT,'bin','yptool.exe'),os.path.join(ROOT,'bin','yptool')):
        if os.path.exists(c): return [c]
    dll=os.path.join(ROOT,'bin','yptool.dll'); return ['dotnet',dll]

# ---- Oct 22 harden: input preflight + structural lint (read-only: nothing here changes the XML or the pack bytes)
RISKY_ENV='KILLFX_ALLOW_RISKY'   # =1 re-enables the in-game-crash-linked options (packs 11/12) for engine tests only
_KT=re.compile(r'<KeyframeTime x="([^"]*)" y="([^"]*)" z="([^"]*)" w="([^"]*)" />')
def _risky_ok(): return os.environ.get(RISKY_ENV)=='1'
def _check_image(path,what):
    if not os.path.isfile(path): raise SystemExit(f'{what}: file not found: {path}')
    try:
        from PIL import Image
        with Image.open(path) as im: im.verify()
        with Image.open(path) as im: w,h=im.size
    except Exception as x: raise SystemExit(f'{what}: not a readable image ({type(x).__name__}): {path}') from None
    if min(w,h)<16: raise SystemExit(f'{what}: image too small ({w}x{h}, needs at least 16x16): {path}')
def _no_sign_conflicts(a):
    """Flags that still draw or restyle the logo. Empty when --no-sign is on its own."""
    bad=[]
    if getattr(a,'sign',None): bad.append('--sign')
    if getattr(a,'sign_res',None) is not None: bad.append('--sign-res')
    if getattr(a,'sign_bold',None) is not None: bad.append('--sign-bold')
    if getattr(a,'sign_scale',None) is not None: bad.append('--sign-scale')
    if getattr(a,'sign_light',None) is not None: bad.append('--sign-light')
    if getattr(a,'sign_motion',None) not in (None,'rise'): bad.append('--sign-motion')
    if getattr(a,'sign_spin',None) not in (None,'flat'): bad.append('--sign-spin')
    if getattr(a,'sign_spin_axis',None): bad.append('--sign-spin-axis')
    if getattr(a,'sign_spin_speed',None) not in (None,360,360.0): bad.append('--sign-spin-speed')
    if getattr(a,'sign_pulse',False): bad.append('--sign-pulse')
    if getattr(a,'backup',False): bad.append('--backup')
    if getattr(a,'remove_bg',None): bad.append('--remove-bg')
    # --extra-sprite and --free-tag are applied before the logo is dropped, so confetti
    # and the unlicensed StreamProofed tag can ship in a pack that has no template logo.
    return bad
def _refuse_no_sign(a):
    bad=_no_sign_conflicts(a)
    if bad: raise SystemExit('--no-sign cannot be combined with '+', '.join(bad)+' (this pack ships with no logo; the file is <name>_nosign.rpf)')
def _preflight(a):
    if getattr(a,'no_sign',False): _refuse_no_sign(a)
    out=os.path.normcase(os.path.abspath(a.out)); la=os.environ.get('LOCALAPPDATA') or ''
    live=os.path.normcase(os.path.join(la,'FiveM','FiveM.app')) if la else None
    if live and (out==live or out.startswith(live+os.sep)): raise SystemExit('--out points inside FiveM.app (mods/citizen): build to an exports folder, install separately')
    if a.sign: _check_image(a.sign,'--sign')
    if getattr(a,'free_tag',None): _check_image(a.free_tag,'--free-tag')
    specs=getattr(a,'extra_sprite',None) or []
    for n,p,c,z in specs: _check_image(p,f'--extra-sprite {n}')
    names=[n for n,*_ in specs]
    if len(set(names))!=len(names): raise SystemExit('--extra-sprite: the same NAME is used twice')
    if not _risky_ok():
        if getattr(a,'extra_sprite_continuous',False): raise SystemExit('--extra-sprite-continuous is disabled (continuous emitters crashed packs 11/12 in game); one-shot is the only supported mode')
        if len(specs)>1: raise SystemExit(f'--extra-sprite: {len(specs)} sprites requested; only 1 per pack is supported (3 crashed packs 11/12 in game)')
        if (getattr(a,'extra_sprite_tex',None) or 128)!=128: raise SystemExit('--extra-sprite-tex 256 is disabled (256 textures were in the crashed packs 11/12); use 128')
def _lint(xml,extra=(),oneshot=True,tex_expected=None):
    """Structural check of every sp_* particle/emitter rule before packing: key times start at 0 and rise strictly
    within 0..1, each key stores 1/(gap) to the previous key, every time/value is finite; added sprite emitters are
    one-shot; texture dictionary count = template + added sprites. Returns a list of problems (empty = OK)."""
    errs=[]
    def fin(v):
        try: return math.isfinite(float(v))
        except ValueError: return False
    for d in ('ParticleRuleDictionary','EmitterRuleDictionary'):
        ds=xml.index(f'<{d}>'); body=xml[ds:xml.index(f'</{d}>')]
        heads=[(m.group(1),m.start()) for m in re.finditer(r'\n {0,2}<Item>\s*<Name>([^<]+)</Name>',body)]   # rule level (template indents vary: 1 or 2 spaces)
        for n,(name,st) in enumerate(heads):
            if not (name.startswith('sp_') or name.startswith('sp_')): continue
            seg=body[st:heads[n+1][1] if n+1<len(heads) else len(body)]
            for blk in re.findall(r'<Keyframes>(.*?)</Keyframes>',seg,flags=re.S):
                raw=_KT.findall(blk)
                if not raw: continue
                if not all(fin(c) for t in raw for c in t): errs.append(f'{name}: non-finite key time'); continue
                ts=[(float(t[0]),float(t[1])) for t in raw]
                if ts[0]!=(0.0,0.0): errs.append(f'{name}: first key not at t=0')
                if ts[-1][0]>1.0: errs.append(f'{name}: key time {ts[-1][0]} > 1')
                for (t0,_),(t1,y) in zip(ts,ts[1:]):
                    if not t1>t0: errs.append(f'{name}: key times not rising ({t0} -> {t1}), zero gap')
                    elif abs(y-1/(t1-t0))>1e-3*max(1.0,1/(t1-t0)): errs.append(f'{name}: key at t={t1} stores 1/gap {y}, expected {1/(t1-t0):.6g}')
                for v in KV.findall(blk):
                    if not all(fin(c) for c in v): errs.append(f'{name}: non-finite key value {v}')
    ed=xml[xml.index('<EmitterRuleDictionary>'):xml.index('</EmitterRuleDictionary>')]
    for nm in extra:
        m=re.search(rf'<Name>sp_{nm}</Name>\s*<RefCount[^>]*>\s*<IsOneShot value="(\d)" />',ed)
        if not m: errs.append(f'emitter sp_{nm} missing')
        elif oneshot and m.group(1)!='1': errs.append(f'emitter sp_{nm} IsOneShot={m.group(1)}, must be 1')
        sm=re.search(rf'<Name>sp_{nm}</Name>.*?<Name>ptxEmitterRule:m_spawnRateOverTimeKFP</Name>\s*<Keyframes>.*?<KeyframeValue x="([^"]+)"',ed,re.S)
        if sm:
            try:
                if float(sm.group(1))>24: errs.append(f'emitter sp_{nm} spawns {sm.group(1)} (max 24 per rule)')
            except ValueError: errs.append(f'emitter sp_{nm} spawn count is not a number')
    if tex_expected is not None:
        td=xml[xml.index('<TextureDictionary>'):xml.index('</TextureDictionary>')]; nt=len(re.findall(r'<Item>\s*<Name>',td))
        if nt!=tex_expected: errs.append(f'texture dictionary has {nt} entries, expected {tex_expected}')
    firework='scr_firework_indep_spiral_burst_rwb'
    for nm in extra:
        rule=f'sp_{nm}'; tex=f'ptfx_sp_{nm}'
        if f'<Name>{tex}</Name>' not in xml: errs.append(f'texture {tex} missing')
        else:
            ti=xml[xml.index(f'<Name>{tex}</Name>'):xml.index('</Item>',xml.index(f'<Name>{tex}</Name>'))]
            wh=re.search(r'<Width value="(\d+)" />',ti); hh=re.search(r'<Height value="(\d+)" />',ti); mm=re.search(r'<MipLevels value="(\d+)" />',ti)
            if not (wh and hh and mm and wh.group(1)=='128' and hh.group(1)=='128' and mm.group(1)=='8'):
                errs.append(f'texture {tex} must be 128x128 with 8 mips (256 textures crashed packs 11/12; one new 128 worked)')
        sp=_event_span(xml,rule)
        if not sp: errs.append(f'event {rule} missing'); continue
        if f'<Name>{firework}</Name>' in xml:
            try:
                a,b=_item(xml,firework,xml.index('<EffectRuleDictionary>'),xml.index('</EffectRuleDictionary>'))
            except ValueError:
                a=b=None
            if a is None or sp[0]<a or sp[1]>b: errs.append(f'event {rule} is not on {firework}')
        ev=xml[sp[0]:sp[1]]
        if 'm_sizeScalarKFP' in ev:
            block=ev[ev.find('m_sizeScalarKFP'):]
            vals=[float(x) for x in re.findall(r'<KeyframeValue x="([^"]+)"',block)[:1]]
            if not vals or vals[0]<200: errs.append(f'event {rule} LOD sizeScalar {vals or "missing"} is below 200')
    return errs
def _drop_events(text,rule):
    """Remove every effect-event Item whose EmitterRule is `rule` (nested far-grow rows included)."""
    n=0; needle=f'<EmitterRule>{rule}</EmitterRule>'
    while True:
        k=text.find(needle)
        if k<0: break
        a=text.rfind('<Item>',0,k); ls=text.rfind('\n',0,a); ind=text[ls+1:a]
        close='\n'+ind+'</Item>'; b=text.index(close,k)+len(close)
        a=ls+1 if ind.strip()=='' else a
        text=text[:a]+text[b:]; n+=1
    return text,n
def _drop_dict_item(text,name,dtag):
    """Remove every top-level dictionary Item named `name`. Returns (xml, count)."""
    n=0
    while True:
        ds=text.find(f'<{dtag}>')
        if ds<0: break
        de=text.find(f'</{dtag}>',ds)
        if de<0 or f'<Name>{name}</Name>' not in text[ds:de]: break
        a,b=_item(text,name,ds,de); text=text[:a]+text[b:]; n+=1
    return text,n
def _drop_sign(xml,log):
    """Drop the logo event (with its far-grow rows), emitter, particle rule and texture. Other sp_* names stay, so lint can still see them."""
    xml,n=_drop_events(xml,'sp_sign')
    if n<1: raise SystemExit('--no-sign: no sign event to remove')
    xml,ne=_drop_dict_item(xml,'sp_sign','EmitterRuleDictionary')
    xml,np=_drop_dict_item(xml,'sp_sign','ParticleRuleDictionary')
    xml,nt=_drop_dict_item(xml,'ptfx_sp_sign','TextureDictionary')
    if ne!=1 or np!=1 or nt!=1: raise SystemExit(f'--no-sign: expected one sign emitter, particle rule and texture (found {ne}, {np}, {nt})')
    log.append(f'--no-sign: removed the sign event from {n} effect(s), including far-grow rows')
    log.append('--no-sign: removed the sign emitter, its particle rule (wall/ground light included) and the sign texture')
    return xml
# Old packs and templates used a private prefix. It is stored as character codes so this file
# does not contain that name. Reading still accepts it and writes sp_ (StreamProofed).
_OLD_ID=''.join(chr(n) for n in (106,97,121,100,111,101))
def _neutral(text):
    """Rewrite the old private prefix to sp_. Already-neutral text is unchanged."""
    if not text: return text
    return re.sub(_OLD_ID,'sp',text,flags=re.I)
def _rename_sp_files(work):
    """Delete the sign DDS, then rename any other work file that still carries the old id."""
    if not work or not os.path.isdir(work): return
    for f in list(os.listdir(work)):
        if f.lower()=='ptfx_sp_sign.dds': os.remove(os.path.join(work,f))
    for f in list(os.listdir(work)):
        renamed=_neutral(f)
        if renamed!=f:
            os.replace(os.path.join(work,f),os.path.join(work,renamed))
_NO_SIGN_DICTS=('TextureDictionary','EffectRuleDictionary','EmitterRuleDictionary','ParticleRuleDictionary')
def _assert_no_sign(xml):
    """The packed XML must not name a sign, a logo, or the old id. Comments are ignored (a cloned note is not a logo)."""
    clean=re.sub(r'<!--.*?-->','',xml,flags=re.S)
    if re.search(_OLD_ID,clean,re.I): raise SystemExit('--no-sign: output still contains the old id')
    for dtag in _NO_SIGN_DICTS:
        ds=clean.find(f'<{dtag}>'); de=clean.find(f'</{dtag}>',ds if ds>=0 else 0)
        if ds<0 or de<0: raise SystemExit(f'--no-sign: missing {dtag}')
        body=clean[ds:de].lower()
        for word in ('sign','logo','far_grow',_OLD_ID):
            if word in body: raise SystemExit(f'--no-sign: {dtag} still contains a removed name')
    for m in re.finditer(r'<(Name|EmitterRule|ParticleRule)>([^<]*)</\1>',clean):
        if 'sign' in m.group(2).lower(): raise SystemExit(f'--no-sign: {m.group(1)} {m.group(2)} still names a sign')
def _finish_no_sign(xml,log,work=None):
    xml=_neutral(xml); _rename_sp_files(work); _assert_no_sign(xml)
    if log is not None:
        log.append('--no-sign: renamed remaining internal rule and event names to sp_*')
        log[:]=[_neutral(line) for line in log]
    return xml
def apply_no_sign(xml,enabled,log=None,work=None):
    """--no-sign XML edit. enabled False returns the same string (default packs stay byte-identical to what build() already neutralized).

    Every export, free or paid, writes sp_* ids. Preview and in-game calibration look those names up.
    An old template that still uses the private prefix is rewritten on read, so that file still builds.
    Installer detection matches rpf filenames, including an already-installed pack that used the old prefix.
    """
    if not enabled: return xml
    if log is None: log=[]
    return _finish_no_sign(_drop_sign(xml,log),log,work)
# Unlicensed free export only. A small StreamProofed mark, separate from the user's logo.
# sp_* so it is a separate emitter from sp_sign. --no-sign drops the logo after this clone, and keeps the tag.
TAG_RULE='sp_tag'
TAG_TEX='ptfx_sp_tag'
TAG_SIZE_M=0.32   # template logo is about 1.06 m; this stays small and ignores --sign-scale
TAG_TEX_SIZE=128  # one extra texture at the in-game-proven sprite size (256 was in the crashed packs)
TAG_MIPS=8
def _tag_span(xml,d):
    return xml.index(f'<{d}>'),xml.index(f'</{d}>')
def _shrink_tag(seg):
    """Force the cloned quad to TAG_SIZE_M and turn its wall light off. The user's rule is not this string."""
    found=False
    for kfp in ('ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'):
        name=f'<Name>{kfp}</Name>'
        if name not in seg: continue
        k=seg.find('<Keyframes',seg.index(name))
        if seg.startswith('<Keyframes />',k): continue
        found=True
        i=seg.index(name); j=seg.index('</Keyframes>',i)
        seg=seg[:i]+KV.sub(lambda m:f'<KeyframeValue x="{fmt(TAG_SIZE_M)}" y="{fmt(TAG_SIZE_M)}" z="{m.group(3)}" w="{m.group(4)}" />',seg[i:j])+seg[j:]
    if not found: raise SystemExit('--free-tag: the sign rule has no size keys, no pack written')
    name='<Name>ptxu_Light:m_intensityKFP</Name>'
    if name in seg:
        k=seg.find('<Keyframes',seg.index(name))
        if not seg.startswith('<Keyframes />',k):
            i=seg.index(name); j=seg.index('</Keyframes>',i)
            seg=seg[:i]+KV.sub(lambda m:'<KeyframeValue x="0" y="0" z="0" w="0" />',seg[i:j])+seg[j:]
    return seg
def _clone_rule(xml,dtag):
    a,b=_item(xml,'sp_sign',*_tag_span(xml,dtag)); seg=xml[a:b]
    seg=re.sub(r'<!--.*?-->','',seg,flags=re.S)
    if '<Name>sp_sign</Name>' not in seg: raise SystemExit('--free-tag: sign rule is missing, no pack written')
    seg=seg.replace('<Name>sp_sign</Name>',f'<Name>{TAG_RULE}</Name>',1)
    seg=seg.replace('ptfx_sp_sign',TAG_TEX)
    return seg
def _insert_rule(xml,dtag,seg):
    end=_tag_span(xml,dtag)[1]; cut=xml.rfind('\n',0,end); return xml[:cut]+seg+xml[cut:]
def _insert_tag_events(xml):
    """One plain event beside each user-logo event. No far-grow rows, so distance does not blow the tag up."""
    needle='<EmitterRule>sp_sign</EmitterRule>'; pos=0; n=0
    while True:
        k=xml.find(needle,pos)
        if k<0: break
        ia=xml.rfind('<Item>',0,k); ls=xml.rfind('\n',0,ia); ind=xml[ls+1:ia]
        close='\n'+ind+'</Item>'; ib=xml.find(close,k)
        if ib<0: break
        end=ib+len(close)
        ev=(f'\n{ind}<Item>\n{ind}  <EmitterRule>{TAG_RULE}</EmitterRule>\n'
            f'{ind}  <ParticleRule>{TAG_RULE}</ParticleRule>\n{ind}  <EvolvedKeyframeProps />\n{ind}</Item>')
        xml=xml[:end]+ev+xml[end:]; pos=end+len(ev); n+=1
    if n<1: raise SystemExit('--free-tag: no sign event to mirror')
    return xml
def _insert_tag_texture(xml,mips):
    td=xml.index('<TextureDictionary>'); tde=xml.index('</TextureDictionary>')
    x=xml.index('<Name>ptfx_sp_sign</Name>',td); ta=xml.rfind('<Item>',td,x); tb=xml.index('</Item>',x)+len('</Item>')
    ti=xml[ta:tb].replace('ptfx_sp_sign',TAG_TEX)
    ti=re.sub(r'<Width value="\d+" />',f'<Width value="{TAG_TEX_SIZE}" />',ti,count=1)
    if '<Height value=' in ti: ti=re.sub(r'<Height value="\d+" />',f'<Height value="{TAG_TEX_SIZE}" />',ti,count=1)
    else: ti=ti.replace(f'<Width value="{TAG_TEX_SIZE}" />',f'<Width value="{TAG_TEX_SIZE}" />\n    <Height value="{TAG_TEX_SIZE}" />',1)
    if '<MipLevels value=' in ti: ti=re.sub(r'<MipLevels value="\d+" />',f'<MipLevels value="{mips}" />',ti,count=1)
    else:
        anchor=f'<Height value="{TAG_TEX_SIZE}" />' if f'<Height value="{TAG_TEX_SIZE}" />' in ti else f'<Width value="{TAG_TEX_SIZE}" />'
        ti=ti.replace(anchor,anchor+f'\n    <MipLevels value="{mips}" />',1)
    h=_joaat(TAG_TEX); pos=None
    for m in re.finditer(r'<Item>\s*<Name>([^<]+)</Name>',xml[td:tde]):
        if _joaat(m.group(1))>h: pos=td+m.start(); break
    if pos is None:
        pos=xml.rfind('\n',td,tde)+1; xml=xml[:pos]+'  '+ti+'\n'+xml[pos:]
    else: xml=xml[:pos]+ti+'\n  '+xml[pos:]
    return xml
def apply_free_tag(xml,enabled,log=None,mips=TAG_MIPS):
    """Add the free-export tag. enabled False returns the same string, so licensed builds stay byte-identical.

    Clones the sign pipeline into sp_tag / ptfx_sp_tag. sp_sign, its texture and its far-grow rows stay
    as the user's logo. The tag is smaller, has no wall light, and is not that slot.
    """
    if not enabled: return xml
    if log is None: log=[]
    if f'<Name>{TAG_RULE}</Name>' in xml: raise SystemExit('--free-tag: sp_tag already exists')
    particle=_shrink_tag(_clone_rule(xml,'ParticleRuleDictionary'))
    emitter=_clone_rule(xml,'EmitterRuleDictionary')
    xml=_insert_rule(xml,'ParticleRuleDictionary',particle)
    xml=_insert_rule(xml,'EmitterRuleDictionary',emitter)
    xml=_insert_tag_events(xml)
    xml=_insert_tag_texture(xml,mips)
    log.append(f'--free-tag: {TAG_RULE} added beside the user logo ({fmt(TAG_SIZE_M)} m, texture {TAG_TEX}, no far-grow)')
    return xml
def _output_variant(a):
    """--no-sign writes <name>_nosign.rpf and skips the far-grow / backup choice. Otherwise unchanged."""
    if getattr(a,'no_sign',False): return 'nosign'
    return 'backup_1.3x' if getattr(a,'backup',False) else 'far_grow'
def _bloodfx_sign_names(dat):
    """Tokens in bloodfx.dat that name a sign or logo effect. Empty means the dat is clean."""
    hits=[]
    for tok in re.findall(r'[A-Za-z_][A-Za-z0-9_]*',dat):
        low=tok.lower()
        if 'sign' in low or 'logo' in low: hits.append(tok)
    return hits
def _verify_mentions_sign(v):
    return re.search('sign',v,re.I) is not None
def _tpl_sign_tex(xml):
    """(width,height,mips) of ptfx_sp_sign in the template's TextureDictionary (Oct 22: the default sign may be 512/10 or 1024/11)."""
    td=xml.index('<TextureDictionary>'); i=xml.index('<Name>ptfx_sp_sign</Name>',td); seg=xml[i:xml.index('</Item>',i)]
    g=lambda t:int(re.search(rf'<{t} value="(\d+)" />',seg).group(1))
    return g('Width'),g('Height'),g('MipLevels')
def _sign_dds_path(folder):
    """ptfx_sp_sign.dds, or the same file still carrying the old prefix."""
    direct=os.path.join(folder,'ptfx_sp_sign.dds')
    if os.path.isfile(direct): return direct
    if os.path.isdir(folder):
        for f in os.listdir(folder):
            if _neutral(f).lower()=='ptfx_sp_sign.dds': return os.path.join(folder,f)
    return direct
def _dds_dims(path):
    """(width,height,mips) from a DDS header, None if missing/unreadable."""
    try:
        with open(path,'rb') as f: h=f.read(32)
    except OSError: return None
    if len(h)<32 or h[:4]!=b'DDS ': return None
    import struct; hh,ww=struct.unpack_from('<II',h,12); mm=struct.unpack_from('<I',h,28)[0] or 1
    return ww,hh,mm
def _verify_ok(v,a,tpl_sign,dds=None):
    """verify gate. --sign: unchanged (size from --sign-res, default 512). No --sign: the template's sign size AND mips
    (read from the template XML), and the template DDS header must agree with it when it can be read.
    --no-sign: the sign texture must be absent, and the verify text must not name a sign rule or event."""
    if 'effects=' not in v: return False
    if getattr(a,'no_sign',False):
        if _verify_mentions_sign(v): return False
    elif a.sign:
        sr=getattr(a,'sign_res',None) or 512
        if f'TEX ptfx_sp_sign {sr}x{sr}' not in v: return False
    else:
        if dds is not None and tuple(dds)!=tuple(tpl_sign): return False
        w,h,m=tpl_sign
        if re.search(rf'TEX ptfx_sp_sign {w}x{h} \S+ mips={m}(?!\d)',v) is None: return False
    # Every added texture (sprite and the free-export tag). Three new 256 textures crashed
    # packs 11/12. One new 128 with 8 mips worked. A line that only names the texture is not enough.
    for n in _verify_names(a):
        if n=='ptfx_sp_sign': continue
        if re.search(rf'TEX {re.escape(n)} 128x128 \S+ mips=8(?!\d)',v) is None: return False
    return True
def _verify_names(a):
    """Every texture yptool verify must list. --no-sign omits the logo; a sprite or the free-export tag is still checked."""
    names=[] if getattr(a,'no_sign',False) else ['ptfx_sp_sign']
    for n,*_ in (getattr(a,'extra_sprite',None) or []): names.append('ptfx_sp_'+n)
    if getattr(a,'free_tag',None): names.append(TAG_TEX)
    return names
def _tex_count(xml):
    td=xml[xml.index('<TextureDictionary>'):xml.index('</TextureDictionary>')]; return len(re.findall(r'<Item>\s*<Name>',td))

def _mute_args(a,log):
    """--no-smoke / --no-sparks (Oct 22): the group's own shaping flags are ignored (spawn is zeroed anyway)."""
    grp={'no_smoke':('smoke_size','smoke_opacity','smoke_gradient','smoke_random_shades','hang_time','smoke_drift'),
         'no_sparks':('spark_length','spark_curve','spark_fall','spark_speed','spark_throw','spark_amount','spark_drag')}
    for flag,attrs in grp.items():
        if not getattr(a,flag,False): continue
        got=[x for x in attrs if getattr(a,x,None) not in (None,False)]
        for x in attrs: setattr(a,x,False if x=='smoke_random_shades' else None)
        if got: log.append(f'--{flag.replace("_","-")}: ignored {", ".join("--"+x.replace("_","-") for x in got)}')
def _mute(text,a,log):
    """--no-smoke / --no-sparks: zero the x/y (min/max) of every m_spawnRateOverTimeKFP key of the group's emitters.
    Value-only: events, rules and key times stay; m_spawnRateOverDistKFP is empty in the template (checked in tests)."""
    for flag,rules in (('no_smoke',('sp_smoke','sp_smoke_big')),('no_sparks',('sp_sparks',))):
        if not getattr(a,flag,False): continue
        for r in rules:
            text=_kfp(text,'EmitterRuleDictionary',r,'ptxEmitterRule:m_spawnRateOverTimeKFP',
                      lambda m:f'<KeyframeValue x="0" y="0" z="{m.group(3)}" w="{m.group(4)}" />',log,f'--{flag.replace("_","-")}: spawn rate 0')
    return text
def build(a):
    t0=time.time(); log=[]
    _preflight(a)
    no_sign=bool(getattr(a,'no_sign',False))
    _prog('killfx build',5,'starting')
    name=re.sub(r'[^A-Za-z0-9_-]','',a.name) or 'killfx'; out=os.path.abspath(a.out); os.makedirs(out,exist_ok=True)
    work=os.path.join(out,'_work'); shutil.rmtree(work,ignore_errors=True); os.makedirs(work)
    smoke=snap(a.smoke,REF['smoke']) if a.smoke else REF['smoke']
    sparks=snap(a.sparks,REF['sparks']) if a.sparks else REF['sparks']
    flash=snap(a.flash,REF['flash']) if a.flash else (smoke if a.smoke else REF['flash'])
    glitter=snap(a.glitter,REF['glitter']) if a.glitter else (sparks if a.sparks else REF['glitter'])
    # when a group follows another group's colour, map it from its own reference
    targets={'smoke':smoke,'sparks':sparks,'flash':flash,'glitter':glitter}
    if a.flash is None and a.smoke and smoke==REF['smoke']: targets['flash']=REF['flash']
    if a.glitter is None and a.sparks and sparks==REF['sparks']: targets['glitter']=REF['glitter']
    _mute_args(a,log)
    glow={'smoke':a.smoke_glow,'flash':a.smoke_glow,'sparks':a.spark_glow,'glitter':a.spark_glow}
    if getattr(a,'no_sparks',False): glow['sparks']=1.0   # --spark-glow still tints glitter
    xml=_neutral(open(os.path.join(TPL,'core_backup.ypt.xml' if a.backup else 'core.ypt.xml'),encoding='utf-8').read()); tpl_tex=_tex_count(xml); tpl_sign=_tpl_sign_tex(xml)
    xml=recolour(xml,targets,glow,log)
    sm_mode=getattr(a,'sign_spin',None) or 'flat'; sm_alias=getattr(a,'sign_spin_axis',None)
    if sm_alias and sm_mode!='flat' and SPIN_MODES[sm_mode]!=sm_alias: raise SystemExit('--sign-spin and --sign-spin-axis (alias) disagree')
    sm_axis=sm_alias or SPIN_MODES[sm_mode]; sm_tps=(getattr(a,'sign_spin_speed',None) or 360.0)/360.0
    if sm_axis in ('axis-y','axis-z'): log.append(f'RISKY: --sign-spin-axis {sm_axis} is experimental (rotation rate in the {sm_axis[-1]} key component; effect on a camera-facing sprite unverified in game)')
    if (getattr(a,'sign_motion',None) or 'rise')!='rise': xml=_sign_motion(xml,a.sign_motion,log,sm_axis,sm_tps)
    elif sm_axis!='screen' or sm_tps!=1.0: raise SystemExit('--sign-spin/--sign-spin-speed need --sign-motion spin, spin-in or tumble')
    xml=shape(xml,a,log)
    _prog('killfx build',25,'recolouring effect')
    # textures: link/copy template DDS, replace the sign
    for f in os.listdir(os.path.join(TPL,'textures')):
        s=os.path.join(TPL,'textures',f); d=os.path.join(work,_neutral(f))
        try: os.link(s,d)
        except OSError: shutil.copy(s,d)
    _prog('killfx build',45,'textures')
    if no_sign:
        sig=os.path.join(work,'ptfx_sp_sign.dds')
        if os.path.isfile(sig): os.remove(sig)
        log.append('sign texture: omitted (--no-sign)')
    else:
        if a.sign and a.remove_bg and _has_alpha(a.sign):
            log.append(f'background removal ({a.remove_bg}) skipped: {os.path.basename(a.sign)} already has a transparent background')
        elif a.sign and a.remove_bg:
            import signtex
            nb=os.path.join(out,'sign_nobg.png'); signtex.remove_bg(a.sign,nb,a.remove_bg)
            log.append(f'background removed from {os.path.basename(a.sign)} ({a.remove_bg}) -> sign_nobg.png'); a.sign=nb
        if a.sign:
            import signtex
            os.remove(os.path.join(work,'ptfx_sp_sign.dds'))
            res=getattr(a,'sign_res',None) or 512; bold=getattr(a,'sign_bold',None)
            signtex.make(a.sign,os.path.join(work,'ptfx_sp_sign.dds'),preview_dir=out,size=res,bold=bold)
            if res==512 and bold in (None,'full'):
                log.append(f'sign texture ptfx_sp_sign <- {os.path.basename(a.sign)} (512x512 BC7, 10 mips, mips 3-9 bold for far kills)')
            else:
                bold=bold or 'light'; nm=res.bit_length()
                xml=_sign_tex_xml(xml,res,nm)
                log.append(f'sign texture ptfx_sp_sign <- {os.path.basename(a.sign)} ({res}x{res} BC7, {nm} mips, Lanczos from the source PNG, far-kill bold: {bold})')
        else: log.append('sign texture: default sign kept')
    if getattr(a,'extra_sprite',None):
        _opts={k:getattr(a,'extra_sprite_'+k,None) for k in ('spread','life','gravity','tint','tint2','opacity','fade_in','fade_out','spin_speed','style','glow')}
        _opts['throw']=getattr(a,'extra_sprite_throw',None); _opts['legacy_speed']=bool(getattr(a,'extra_sprite_legacy_speed',False))
        xml=_extra_sprites(xml,a.extra_sprite,work,log,getattr(a,'extra_sprite_tex',None) or 128,not getattr(a,'extra_sprite_continuous',False),getattr(a,'extra_sprite_dir',None) or 'random',getattr(a,'extra_sprite_speed',None) or 1.0,getattr(a,'extra_sprite_spin',None) or 'none',bool(getattr(a,'extra_sprite_spin_start',False)),_opts)
    rep=getattr(a,'replace_stock_blood',None)
    if rep: xml=_replace_stock_blood(xml,rep[0],rep[1],work,log,unlit=bool(getattr(a,'replace_blood_unlit',False)))
    xml=_mute(xml,a,log)   # --no-smoke / --no-sparks: opt-in, unset = xml unchanged
    xml=ui_controls(xml,a,log)   # UI-kit controls (Oct 22 launch): opt-in, none set = xml unchanged
    import tracers; xml=tracers.apply(xml,a,log)   # Tracers v1 (Oct 22): opt-in, no tracer flags = xml unchanged
    if getattr(a,'free_tag',None):   # unlicensed free export. Applied before --no-sign drops the template logo.
        import signtex
        mips=signtex.make_plain(a.free_tag,os.path.join(work,TAG_TEX+'.dds'),TAG_TEX_SIZE)
        xml=apply_free_tag(xml,True,log,int(mips or TAG_MIPS))
    if no_sign: xml=_drop_sign(xml,log)   # after every edit that still addresses sp_*; lint runs before the rename
    _prog('killfx build',60,'sign ready')
    ex=[n for n,*_ in (getattr(a,'extra_sprite',None) or [])]
    tag_n=1 if getattr(a,'free_tag',None) else 0
    errs=_lint(xml,ex,not getattr(a,'extra_sprite_continuous',False),tpl_tex+len(ex)+tag_n-(1 if no_sign else 0))
    if errs: raise SystemExit('structural check failed, no pack written:\n  '+'\n  '.join(errs[:20]))
    if no_sign: xml=_finish_no_sign(xml,log,work)
    xml=_neutral(xml); open(os.path.join(work,'core.ypt.xml'),'w',encoding='utf-8').write(xml)
    variant=_output_variant(a)
    rpf=os.path.join(out,f'{name.lower()}_{variant}.rpf')
    _prog('killfx build',70,'packing .rpf')
    _lay=os.path.join(TPL,'pack-layout.json'); _lf=_layout_flags(_lay) if os.path.isfile(_lay) else None
    _yf=_lf if (_lf and os.environ.get('KILLFX_LAYOUT_VIA','').lower()!='rename' and _yptool_has_layout_flags()) else None   # Oct 22: names written by yptool itself
    print(run(yptool()+['build',os.path.join(work,'core.ypt.xml'),os.path.join(TPL,'base.rpf'),rpf]+(_yf or [])).strip())
    if _yf: log.append('pack layout: yptool '+' '.join(_yf))
    elif os.path.isfile(_lay):   # fallback: yptool without --content-rpf/--x64-rpf (bundled EEEC39D3) or another rename map   # ModMaker: rename the pack's inner archives to ModMaker's own layout (imported templates only; no file = unchanged)
        sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import rpf_layout; _ll=[]; rpf_layout.apply(rpf,_lay,_ll); log.append('pack layout: '+'; '.join(x.strip() for x in _ll))
    _prog('killfx build',85,'.rpf built')
    dat=_neutral(open(os.path.join(TPL,'bloodfx.dat'),encoding='latin-1',newline='').read())
    dat=recolour_dat(dat,a.splat,log)
    if no_sign:
        hits=_bloodfx_sign_names(dat)
        if hits: raise SystemExit('--no-sign: bloodfx.dat names a sign or logo effect: '+', '.join(hits[:8]))
    open(os.path.join(out,'bloodfx.dat'),'w',encoding='latin-1',newline='').write(dat)
    # verify: reopen the pack
    _prog('killfx build',92,'verifying .rpf')
    v=run(yptool()+['verify',rpf,os.path.join(work,'verify')]+_verify_names(a))
    tsd=None if a.sign or no_sign else _dds_dims(_sign_dds_path(os.path.join(TPL,'textures')))   # Oct 22 sign1024: no --sign = the template's own sign (512/10 or 1024/11)
    ok=_verify_ok(v,a,tpl_sign,tsd)
    if not ok and not a.sign and not no_sign: log.append(f'verify: default sign expected {tpl_sign[0]}x{tpl_sign[1]} mips={tpl_sign[2]} (template XML)'+(f'; template DDS is {tsd[0]}x{tsd[1]} mips={tsd[2]}' if tsd and tuple(tsd)!=tuple(tpl_sign) else ''))
    log.append('verify: '+' | '.join(l.strip() for l in v.splitlines() if l.strip()))
    log=[_neutral(line) for line in log]
    if not a.keep_work: shutil.rmtree(work,ignore_errors=True)
    origin='the stock kill-effect template' if no_sign else 'the StreamProofed test_v9 template'
    notes=[f'KILLFX {name} ({variant}) built {time.strftime("%Y-%m-%d %H:%M")} from {origin}',
           f'{os.path.basename(rpf)}  md5 {md5(rpf)}', f'bloodfx.dat  md5 {md5(os.path.join(out,"bloodfx.dat"))}','']+log+['',
           'INSTALL: remove any other killfx/bloodfx pack from %LOCALAPPDATA%\\FiveM\\FiveM.app\\mods (same package id), drop the .rpf in mods,',
           'and replace your bloodfx.dat with this one. Servers with sv_pureLevel 1/2 block mod packs; only you see it.']
    open(os.path.join(out,'CHANGES.txt'),'w').write('\n'.join(notes)+'\n')
    if not ok:   # Oct 22 harden: never leave a pack that failed verification under the installable name (moved, not deleted)
        bad=rpf+'.VERIFY-FAILED'; shutil.move(rpf,bad) if not os.path.exists(bad) else None; notes.append(f'VERIFY FAILED: pack moved to {os.path.basename(bad)}; do not install')
    print('\n'.join(notes)); print(f'{"OK" if ok else "VERIFY FAILED"} in {time.time()-t0:.1f}s')
    _prog('killfx build',100,'done' if ok else 'verify failed')
    import threading as _th,time as _t2
    def _clr():
        _t2.sleep(4); _prog(None,0,'idle')
    _th.Thread(target=_clr,daemon=True).start()
    return 0 if ok else 2

def main():
    p=argparse.ArgumentParser(prog='killfx',description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    sp=p.add_subparsers(dest='cmd',required=True)
    b=sp.add_parser('build',help='build a .rpf + bloodfx.dat')
    b.add_argument('--name',required=True,help='effect name, used for the output file names (e.g. SNOWSKI)')
    b.add_argument('--sign',help='transparent PNG sign (square-ish, glow in the alpha). Omit = keep default sign')
    b.add_argument('--no-sign',action='store_true',help='omit the logo entirely: drop the sign event (including its far-grow rows), its emitter, its particle rule and ptfx_sp_sign. Refuses --sign, --sign-*, --backup, --remove-bg and --sign-pulse. --extra-sprite and --free-tag still apply (they are cloned first, then the logo is dropped). Writes <name>_nosign.rpf. Every pack, with or without the logo, uses sp_* names. The host sends this whenever the buyer did not choose a logo')
    b.add_argument('--free-tag',default=None,help='unlicensed free export only: add a small sp_tag emitter and ptfx_sp_tag from this StreamProofed PNG. Does not replace a user logo (sp_sign). Allowed with --no-sign: the tag stays and the template logo is dropped. Omit and the pack is unchanged')
    b.add_argument('--smoke',type=parse_color,help='smoke colour, e.g. #1E6BFF (also tints the flash unless --flash)')
    b.add_argument('--sparks',type=parse_color,help='spark colour, e.g. #FFFFFF (also tints the glitter unless --glitter)')
    b.add_argument('--flash',type=parse_color); b.add_argument('--glitter',type=parse_color)
    b.add_argument('--splat',type=parse_splat,help='blood splat colour r,g,b 0-255, e.g. 30,90,255')
    b.add_argument('--smoke-glow',type=_rng(0.0,2.0),default=1.0,help='multiply smoke/flash emissive (lower = less washed out, e.g. 0.5 for deep colours)')
    b.add_argument('--no-smoke',action='store_true',help='no smoke: m_spawnRateOverTimeKFP of sp_smoke + sp_smoke_big zeroed (events/rules kept); smoke size/opacity/gradient/shades/hang/drift ignored')
    b.add_argument('--no-sparks',action='store_true',help='no sparks: m_spawnRateOverTimeKFP of sp_sparks zeroed (event/rule kept); spark length/curve/fall/speed/amount/drag ignored, --spark-glow only tints glitter')
    b.add_argument('--spark-glow',type=_rng(0.0,2.0),default=1.0,help='multiply spark/glitter emissive 0-2')
    b.add_argument('--smoke-size',type=_rng(0.1,2.0),default=None,help='smoke size multiplier 0.1-2.0 (1 = template; XML m_sizeScalarKFP of sp_smoke; ptxu_Size m_whd of sp_smoke_big, which has no size scalar)')
    b.add_argument('--extra-sprite',type=_parse_extra,action='append',default=None,metavar='NAME=PNG[:COUNT[:SIZE_M]]',help='add a camera-facing sprite rule sp_NAME (own BC7 texture, white tint, one-shot burst of COUNT per kill, default 12, SIZE_M default 0.6, min 0.25); repeatable')
    b.add_argument('--extra-sprite-tex',type=int,choices=(128,256),default=None,help='extra sprite texture size (default 128, 8 mips, like the in-game-proven snowski_flakes; 256 = RISKY)')
    b.add_argument('--extra-sprite-dir',choices=('random','sparks','up'),default='random',help='extra sprite travel: random (default; one-shot: the ref-17 outward burst, 5.5-9.9 m/s unless a speed flag is set), sparks (spark direction domains only, own speed), up (gentle straight rise)')
    b.add_argument('--extra-sprite-speed',type=_rng(0.1,3.0),default=1.0,help='extra sprite launch speed 0.1-3.0. random: absolute m/s written into the empty speed key. sparks and up: multiplier of the existing speed keys (1 = unchanged). Ignored when --extra-sprite-throw is set')
    b.add_argument('--extra-sprite-throw',type=float,default=None,help='picture throw distance in metres (motion-map.json). Replaces --extra-sprite-speed. Own speed, not Spark Speed')
    b.add_argument('--extra-sprite-legacy-speed',action='store_true',help='old picture behaviour: copy sp_sparks m_speedScalarKFP, then scale it by --extra-sprite-speed')
    b.add_argument('--extra-sprite-spin',choices=('none','flat','turntable','flip'),default='none',help='extra sprite spin: none (default), turntable / flip (FAKED by width / height size keys, no behaviour insert), flat (REFUSED: the cloned rule has no ptxu_Rotation)')
    b.add_argument('--extra-sprite-spin-speed',type=_rng(30,1440),default=None,help='extra sprite spin speed in deg/s 30-1440 (default 180; faked turntable/flip limited by the size-key budget over the sprite life)')
    b.add_argument('--extra-sprite-spin-start',action='store_true',help='random start angle: refused for now (no ptxu_Rotation in the cloned rule)')
    b.add_argument('--extra-sprite-spread',type=_rng(0.0,0.9),default=None,help='extra sprite size randomness 0-0.9: sizes SIZE*(1-s) .. SIZE*(1+s) (default 0.15 = pack 16)')
    b.add_argument('--extra-sprite-life',type=_life,default=None,metavar='MIN-MAX',help='extra sprite lifetime in s, e.g. 1.5-2.5 (default 1.5-2.5; 0.2-6)')
    b.add_argument('--extra-sprite-gravity',choices=('none','fall','float'),default=None,help='extra sprite gravity: none (default), fall (-2..-4 m/s2), float (+0.3..0.8 m/s2); keys in the existing ptxu_Acceleration')
    b.add_argument('--extra-sprite-tint',type=parse_color,default=None,help='extra sprite RGB multiply, e.g. #FF80FF (default white = PNG colours)')
    b.add_argument('--extra-sprite-opacity',type=_rng(0.05,1.0),default=None,help='extra sprite opacity 0.05-1 (default 1)')
    b.add_argument('--extra-sprite-fade-in',type=_rng(0.0,0.5),default=None,help='fraction of life to fade in, 0-0.5 (default 0 = starts fully visible)')
    b.add_argument('--extra-sprite-fade-out',type=_rng(0.0,0.95),default=None,help='fraction of life where the fade-out starts, 0-0.95 (default 0 = linear fade over the whole life)')
    b.add_argument('--extra-sprite-style',choices=('alpha','glow'),default='alpha',help='alpha (default): normal blend copied from sp_sign, emissive 2.5 to 1.5. glow: keep sp_glitter additive shader and composite the PNG onto black, emissive 3 to 2.5')
    b.add_argument('--extra-sprite-tint2',type=parse_color,default=None,help='second RGB for rgbaMax (rgbaMin stays --extra-sprite-tint). Off unless set. Per-channel mix is unconfirmed in game')
    b.add_argument('--extra-sprite-glow',type=_rng(1.0,4.0),default=None,help='emissive at birth (default 2.5 alpha / 3 glow). The end of life is 1.0 below that for alpha, 0.5 below for glow')
    b.add_argument('--replace-stock-blood',type=_parse_replace,default=None,metavar='TEXTURE=PNG',help='advanced, off unless set: recolour rules that use one blood-only texture (ptfx_blood_squibs, ptfx_blood_spurt, ptfx_water_splash_kick, ptfx_blood_spray). Refuses shared textures. DXT5 pixels are rewritten only when signtex.make_dxt5 exists')
    b.add_argument('--replace-blood-unlit',action='store_true',help='with --replace-stock-blood: copy sp_sign unlit technique onto lit rules that use the replaced texture. Off by default; the technique swap is unconfirmed in game')
    b.add_argument('--sign-spin',choices=tuple(SPIN_MODES),default='flat',help='sign spin with --sign-motion spin/spin-in/tumble: flat (default, REAL roll in the screen plane), turntable (FAKED coin spin: width keys, spin only), flip (FAKED end-over-end: height keys, spin only)')
    b.add_argument('--sign-spin-speed',type=_rng(30,1440),default=360.0,help='sign spin speed in deg/s 30-1440 (default 360 = 1 turn/s; turntable/flip limited to 360 by the size-key budget over the 1.8 s life)')
    b.add_argument('--sign-spin-axis',choices=SPIN_AXES,default=None,help='ALIAS/EXPERIMENTAL: screen=flat, horizontal=turntable, vertical=flip; axis-y / axis-z put the rotation rate in the y/z key component (effect on a camera-facing sprite unverified)')
    b.add_argument('--sign-motion',choices=tuple(SIGN_MOTION),default='rise',help='sign (logo) motion preset, keyframe-only: '+', '.join(SIGN_MOTION)+' (default rise = unchanged)')
    b.add_argument('--extra-sprite-continuous',action='store_true',help=argparse.SUPPRESS)   # HIDDEN + refused (packs 11/12 crash); engine tests only with KILLFX_ALLOW_RISKY=1
    b.add_argument('--sign-light',type=_rng(0.0,1.0),default=None,help='logo light 0.0-1.0 (1 = template; scales sp_sign ptxu_Light m_intensityKFP, the white light the sign throws on walls/ground; 0 = off)')
    b.add_argument('--flash-strength',type=_rng(0.0,1.0),default=None,help='flash strength 0.0-1.0 (1 = template; scales sp_flash RGB + emissive, it is additive so alpha is ignored; 0 = removes the sp_flash event)')
    b.add_argument('--smoke-opacity',type=_rng(0.1,1.0),default=None,help='smoke opacity multiplier 0.1-1.0 (1 = template; alpha of the smoke RGBA keyframes)')
    b.add_argument('--spark-length',type=_rng(0.3,2.5),default=None,help='spark streak length multiplier 0.3-2.5 (1 = template; ptxu_Size whd height of sp_sparks)')
    b.add_argument('--spark-curve',type=_rng(0.0,2.0),default=None,help='spark curve 0-2 (0 = straight template; sideways acceleration + more gravity + less drag, 0.9 = neb C)')
    b.add_argument('--spark-fall',type=_rng(0.0,3.0),default=None,help='spark gravity multiplier 0-3 (1 = template, 0 = flies straight, 2.5 = Falling preset; with --spark-curve it replaces the curve\'s bundled gravity)')
    b.add_argument('--spark-speed',type=_rng(0.5,2.0),default=None,help='spark launch speed multiplier 0.5-2 (1 = template 5-9; emitter m_speedScalarKFP of sp_sparks). Ignored when --spark-throw is set')
    b.add_argument('--spark-throw',type=float,default=None,help='spark throw distance in metres (motion-map.json). Replaces --spark-speed. 2.5 m at drag 1 leaves the template 5-9 m/s')
    b.add_argument('--hang-time',type=_rng(0.5,2.0),default=None,help='smoke hang time multiplier 0.5-2.0 (1 = template; m_particleLifeKFP min/max of the sp_smoke + sp_smoke_big emitters)')
    b.add_argument('--smoke-drift',type=_rng(0.3,1.5),default=None,help='smoke drift multiplier 0.3-1.5 (1 = template; m_speedScalarKFP min/max of the smoke emitters)')
    b.add_argument('--sign-pulse',action='store_true',help='logo glow pulse: 2 pulses while the logo shows (sp_sign emissive keys, as neb B/C); not with --sign-motion punch/expand/glow-flicker')
    b.add_argument('--spark-amount',type=_rng(0.1,2.0),default=None,help='spark amount multiplier 0.1-2.0 (1 = template 55-65; m_spawnRateOverTimeKFP of the one-shot sp_sparks emitter)')
    b.add_argument('--spark-drag',type=_rng(0.2,2.0),default=None,help='spark drag multiplier 0.2-2.0 (1 = template 2.2-2.8; ptxu_Dampening xyz of sp_sparks; multiplies on top of --spark-curve)')
    b.add_argument('--glitter-amount',type=_rng(0.0,2.0),default=None,help='glitter amount multiplier 0-2.0 (1 = template 120; m_spawnRateOverTimeKFP of sp_glitter; 0 = no glitter)')
    b.add_argument('--glitter-size',type=_rng(0.2,2.0),default=None,help='glitter size multiplier 0.2-2.0 (1 = template; ptxu_Size whd x/y of sp_glitter)')
    b.add_argument('--smoke-gradient',type=_parse_gradient,default=None,metavar='C1,C2[,C3]',help='smoke colour over life, 2-3 #RRGGBB stops (start,[middle,]end) on sp_smoke + sp_smoke_big; alpha curve kept')
    b.add_argument('--smoke-random-shades',action='store_true',help='each smoke puff picks a random shade: colour Min keys 12%% darker, Max keys 12%% lighter')
    b.add_argument('--sign-res',type=int,choices=(512,1024),default=None,help='sign texture size: 512 (default, the approved v9 texture) or 1024 (sharper: BC7, 11 mips, Lanczos from the source PNG)')
    b.add_argument('--sign-bold',choices=('full','light','off'),default=None,help='far-kill mip bolding: full (512 default), light (1024 default), off')
    b.add_argument('--sign-scale',type=_rng(0.5,2.0),default=None,help='sign (logo) size multiplier 0.5-2.0 (1 = template; ptxu_Size whd of sp_sign; far-grow / --backup scaling still applies on top)')
    b.add_argument('--backup',action='store_true',help='1.3x sign at all distances, no distance grow (default: far-grow, the approved v9)')
    b.add_argument('--remove-bg',nargs='?',const='rembg',choices=['rembg','black','both'],help='cut the sign out of its background first (default rembg AI cut-out; black = brightness key for neon on black; both)')
    b.add_argument('--out',required=True,help='output folder'); b.add_argument('--keep-work',action='store_true')
    s=sp.add_parser('sign',help='make a transparent sign PNG from an image on black (e.g. a ComfyUI render)')
    s.add_argument('input'); s.add_argument('output'); s.add_argument('--method',choices=['rembg','black','both'],default='rembg')
    import tracers; tracers.add_args(b)   # Tracers v1 flags (tracers.py)
    a=p.parse_args()
    if a.cmd=='build':
        try: rc=build(a)
        except SystemExit as x:
            if isinstance(x.code,str): print(f'killfx: error: {x.code}',file=sys.stderr); sys.exit(1)
            raise
        except Exception as x:   # Oct 22 harden: no raw traceback to the UI; full trace goes to <out>/_error.log
            import traceback
            try: os.makedirs(a.out,exist_ok=True); open(os.path.join(a.out,'_error.log'),'w',encoding='utf-8').write(traceback.format_exc())
            except Exception: pass
            print(f'killfx: error: build failed ({type(x).__name__}: {x}); details in _error.log, no pack written',file=sys.stderr); sys.exit(1)
        sys.exit(rc)
    import signtex; signtex.remove_bg(a.input,a.output,a.method); print('wrote',a.output)
if __name__=='__main__': main()
