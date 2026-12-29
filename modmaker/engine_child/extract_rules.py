#!/usr/bin/env python3
"""ModMaker copy of design's internal-ref/tools/extract_rules.py (sha256 bc844afb…, 2026-10-22). Code only, no game data:
it parses the buyer's own imported core.ypt.xml at runtime (engine_child/preview_rules.py imports its functions).

Extract the base (template) particle rules the ModMaker preview sim replays, straight from the engine template XML.
Usage: python3 extract_rules.py <core.ypt.xml> <core_backup.ypt.xml> <out.js>
Output: window.MM_SIM_BASE = {effects:{...}, rules:{...}} with every KFP as [[t,x,y,z,w],...] (t = KeyframeTime.x).
Only reads; never writes the template. Values are VERIFIED template data (preview-sim-spec.md sec. 6 tags apply)."""
import os, sys, json, xml.etree.ElementTree as ET

SP_RULES=['sp_flash','sp_smoke_big','sp_smoke','sp_sparks','sp_glitter','sp_sign']
EFFECTS={'kill':'scr_firework_indep_spiral_burst_rwb','blood':'blood_stab'}

def num(v):
    try: return float(v)
    except: return v
def kf(el):
    out=[]
    ks=el.find('Keyframes')
    if ks is None: return out
    for it in ks:
        t=it.find('KeyframeTime'); v=it.find('KeyframeValue')
        if t is None or v is None: continue
        out.append([float(t.get('x'))]+[float(v.get(c)) for c in 'xyzw'])
    return out
def kfps(root):
    d={}
    for el in root.iter():
        n=el.find('Name')
        if n is not None and n.text and ':' in n.text and el.find('Keyframes') is not None and el.find('BlendMode') is None:
            d[n.text]=kf(el)
    return d
def attrs(el):
    a={}
    for c in el:
        if 'value' in c.attrib and len(c)==0: a[c.tag]=num(c.get('value'))
        elif set(c.attrib)>= {'x','y','z'} and len(c)==0: a[c.tag]=[float(c.get(k)) for k in 'xyz']
    return a
def shadervars(p):
    sv={}
    s=p.find('ShaderVars')
    if s is None: return sv
    for it in s:
        typ=it.find('Type').get('value'); name=it.findtext('Name')
        if typ=='Keyframe':
            sv[name]=[[float(x.find('Unknown0').get('value')),float(x.find('Unknown10').get('value'))] for x in it.find('Items')] if it.find('Items') is not None else []
        elif typ=='Texture':
            sv[name]={'tex':it.findtext('TextureName') or ''}
        else:
            sv[name]=[float(it.find('Vector'+k).get('value')) for k in 'XYZW' if it.find('Vector'+k) is not None]
    return sv
def find(root,d,n):
    for it in root.find(d):
        if it.findtext('Name')==n: return it
    raise KeyError(n)
def emitter(root,n):
    e=find(root,'EmitterRuleDictionary',n)
    dom=lambda tag:{'type':e.find(tag).find('DomainType').get('value'),'world':num(e.find(tag).find('IsWorldSpace').get('value')),
                    'pointRel':num(e.find(tag).find('IsPointRelative').get('value'))}
    return {'oneShot':num(e.find('IsOneShot').get('value')),'creation':dom('CreationDomainObj'),'target':dom('TargetDomainObj'),'kfp':kfps(e)}
def particle(root,n):
    p=find(root,'ParticleRuleDictionary',n)
    head={c.tag:num(c.get('value')) for c in p if 'value' in c.attrib}
    head['ShaderTechnique']=p.findtext('ShaderTechnique')
    beh={}
    for b in p.find('AllBehaviours'):
        beh[b.find('Type').get('value')]={k:v for k,v in attrs(b).items() if k!='Type'}
    sv=shadervars(p)
    tex=(sv.get('diffusetex2') or {}).get('tex','') if isinstance(sv.get('diffusetex2'),dict) else ''
    return {'head':head,'beh':beh,'kfp':kfps(p.find('AllBehaviours')),'shaderVars':sv,'texture':tex}
def effect(root,n):
    e=find(root,'EffectRuleDictionary',n)
    hd={c.tag:num(c.get('value')) for c in e if 'value' in c.attrib}
    evs=[]
    for it in e.find('EventEmitters'):
        ev={c.tag:num(c.get('value')) for c in it if 'value' in c.attrib}
        ev['emitter']=it.findtext('EmitterRule'); ev['particle']=it.findtext('ParticleRule')
        el=it.find('EvolutionList'); evo=[]; names=[]
        if el is not None:
            names=[x.text for x in el.find('Evolutions')] if el.find('Evolutions') is not None else []
            for p in (list(el.find("EvolvedKeyframeProps")) if el.find("EvolvedKeyframeProps") is not None else []):
                for sub in p.find('Items'):
                    evo.append({'kfp':p.findtext('Name'),'blend':num(p.find('BlendMode').get('value')),'evo':names[int(sub.find('EvolutionID').get('value'))] if names else None,
                                'isLod':num(sub.find('IsLodEvolution').get('value')),'keys':kf(sub)})
        ev['evolutions']=names; ev['evo']=evo; evs.append(ev)
    return {'name':n,'head':hd,'events':evs}

def _load(path):
    # This file is run by engine\\py. Three parents is the repo root in dev and
    # <app>\\_internal in a frozen build. legacy_names.py is shipped there as data
    # (the frozen interpreter's archive is not on this python's path).
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    if root not in sys.path: sys.path.insert(0, root)
    from modmaker.legacy_names import neutral
    return ET.fromstring(neutral(open(path,encoding='utf-8').read()))
def main(core,backup,out):
    root=_load(core)
    effects={k:effect(root,v) for k,v in EFFECTS.items()}
    rules={}
    for eff in effects.values():
        for ev in eff['events']:
            rules[ev['emitter']+'|'+ev['particle']]={'emitter':emitter(root,ev['emitter']),'particle':particle(root,ev['particle'])}
    broot=_load(backup)
    signB={'emitter':emitter(broot,'sp_sign'),'particle':particle(broot,'sp_sign')}
    effB=effect(broot,EFFECTS['kill'])
    data={'source':'engine/template/core.ypt.xml (+ core_backup.ypt.xml for sign-size "same"), extracted by preview-sim/src/extract_rules.py',
          'effects':effects,'rules':rules,'backup':{'signRule':signB,'signEvent':[e for e in effB['events'] if e['particle']=='sp_sign'][0]}}
    js='/* GENERATED by preview-sim/src/extract_rules.py from the engine template. Do not edit by hand. */\nwindow.MM_SIM_BASE='+json.dumps(data,separators=(',',':'))+';\n'
    open(out,'w').write(js); print('wrote',out,len(js),'bytes;',len(rules),'rules')
if __name__=='__main__': main(*sys.argv[1:4])
