#!/usr/bin/env python3
"""
Exporta cenas/prefabs/assets Unity (YAML) para JSON consumível pelo runtime web.
Uso: python3 -I web/tools/export_unity.py <raiz_do_projeto_unity> <saida_public>
Gera:
  <saida>/data/scenes/<cena>.json, <saida>/data/prefabs.json, <saida>/data/assets.json
  <saida>/assets/...  (cópia de imagens, sons e fontes usados)
"""
import os, re, sys, json, shutil
import yaml

ROOT = os.path.abspath(sys.argv[1])
OUT = os.path.abspath(sys.argv[2])
ASSETS = os.path.join(ROOT, 'Assets')

# ---------- GUID -> arquivo ----------
guid2path = {}
for dp, dn, fn in os.walk(ASSETS):
    for f in fn:
        if f.endswith('.meta'):
            p = os.path.join(dp, f)
            t = open(p, encoding='utf-8', errors='ignore').read()
            g = re.search(r'^guid: (\w+)', t, re.M)
            if g:
                guid2path[g.group(1)] = os.path.relpath(p[:-5], ASSETS)

BUILTIN = {
    'fe87c0e1cc204ed48ad3b37840f39efc': 'Image',
    'f4688fdb7df04437aeb418b961361dc5': 'TextMeshProUGUI',
    '4e29b1a8efbd4b44bb3f3716e73f07ff': 'Button',
    'dc42784cf147c0c48a680349fa168899': 'GraphicRaycaster',
    '0cd44c1031e13a943bb63640046fad76': 'CanvasScaler',
    'a79441f348de89743a2939f4d699eac1': 'UniversalAdditionalCameraData',
    '76c392e42b5098c458856cdf6ecaaaa1': 'EventSystem',
    '01614664b831546d2ae94a42149d80ac': 'InputSystemUIInputModule',
    '67db9e8f0e2ae9c40bc1e2b64352a6b4': 'Slider',
    '073797afb82c5a1438f328866b10b3f0': 'Light2D',
    '30649d3a9faa99c48a7b1166b86bf2a0': 'HorizontalLayoutGroup',
    '59f8146938fff824cb5fd77236b75775': 'VerticalLayoutGroup',
    'd0b148fe25e99eb48b9724523833bab1': 'EventTrigger',
    '5f7201a12d95ffc409449d95f23cf332': 'Text',
    '31a19414c41e5ae4aae2af33fee712f6': 'Mask',
    '3312d7739989d2b4e91e6319e9a96d76': 'RectMask2D',
    '9085046f02f69544eb97fd06b6048fe2': 'Toggle',
    '2da0c512f12947e489f739169773d7ca': 'TMP_InputField',
    '172515602e62fb746b5d573b38a5fe58': 'Volume',
    'e19747de3f5aca642ab2be37e372fb86': 'Outline',
    'cfabb0440166ab443bba8876756fdfa9': 'Shadow',
}

def script_name(guid):
    if guid in BUILTIN: return BUILTIN[guid]
    p = guid2path.get(guid)
    if p and p.endswith('.cs'):
        return os.path.splitext(os.path.basename(p))[0].replace(' ', '')
    return 'Unknown_' + guid

# ---------- Sprites ----------
BUILTIN_SPRITES = {10905: 'UISprite', 10907: 'Background', 10911: 'InputFieldBackground', 10913: 'Knob', 10915: 'UIMask'}
BUILTIN_SPRITES_GUID = {'311925a002f4447b3a28927169b83ea6': 'Square', 'a86470a33a6bf42c4b3595704624658b': 'Circle'}
sprite_cache = {}
used_files = set()

def load_meta(path):
    t = open(os.path.join(ASSETS, path + '.meta'), encoding='utf-8', errors='ignore').read()
    return yaml.safe_load(t)

from PIL import Image as PILImage

def tex_size(path):
    with PILImage.open(os.path.join(ASSETS, path)) as im:
        return im.size

def sprite_ref(ref):
    """Resolve {fileID, guid} para um sprite {file, x,y,w,h (px, origem topo), px, py (pivô 0..1 a partir de baixo-esq), ppu, border}"""
    if not isinstance(ref, dict): return None
    g = ref.get('guid'); fid = ref.get('fileID')
    if not g or not fid: return None
    if g in BUILTIN_SPRITES_GUID: return {'builtin': BUILTIN_SPRITES_GUID[g]}
    if g == '0000000000000000f000000000000000':
        return {'builtin': BUILTIN_SPRITES.get(fid, 'UISprite')}
    key = (g, fid)
    if key in sprite_cache: return sprite_cache[key]
    path = guid2path.get(g)
    if not path or not re.search(r'\.(png|jpg|jpeg)$', path, re.I):
        sprite_cache[key] = None; return None
    meta = load_meta(path)['TextureImporter']
    W, H = tex_size(path)
    ppu = meta.get('spritePixelsToUnits', 100)
    res = None
    sheet = (meta.get('spriteSheet') or {}).get('sprites') or []
    if meta.get('spriteMode') == 2 and sheet:
        for s in sheet:
            if str(s.get('internalID')) == str(fid):
                r = s['rect']
                al = s.get('alignment', 0)
                pv = alignment_pivot(al, s.get('pivot'))
                b = s.get('border') or {}
                res = dict(file=path, name=s['name'], x=r['x'], y=H - r['y'] - r['height'], w=r['width'], h=r['height'],
                           px=pv[0], py=pv[1], ppu=ppu, border=[b.get('x',0), b.get('y',0), b.get('z',0), b.get('w',0)])
                break
    if res is None:
        al = meta.get('alignment', 0)
        pv = alignment_pivot(al, meta.get('spritePivot'))
        b = meta.get('spriteBorder') or {}
        res = dict(file=path, name=os.path.splitext(os.path.basename(path))[0], x=0, y=0, w=W, h=H, px=pv[0], py=pv[1], ppu=ppu,
                   border=[b.get('x',0), b.get('y',0), b.get('z',0), b.get('w',0)])
    used_files.add(path)
    sprite_cache[key] = res
    return res

def alignment_pivot(al, custom):
    table = {0:(.5,.5),1:(0,1),2:(.5,1),3:(1,1),4:(0,.5),5:(1,.5),6:(0,0),7:(.5,0),8:(1,0)}
    if al == 9 and custom: return (custom.get('x',.5), custom.get('y',.5))
    return table.get(al, (.5,.5))

def asset_ref(ref):
    """Referência a asset externo (áudio, fonte, sprite, ScriptableObject)."""
    if not isinstance(ref, dict) or not ref.get('guid'): return None
    path = guid2path.get(ref['guid'])
    if not path: return None
    low = path.lower()
    if low.endswith(('.png', '.jpg', '.jpeg')):
        s = sprite_ref(ref)
        return {'$sprite': s} if s else None
    if low.endswith(('.mp3', '.wav', '.ogg')):
        used_files.add(path); return {'$audio': path}
    if low.endswith('.asset'):
        return {'$asset': path}
    return {'$file': path}

# ---------- Parsing YAML Unity ----------
class UnityLoader(yaml.SafeLoader):
    pass
# Unity serializa bool como 0/1; remove o resolver YAML 1.1 de yes/no/on/off para não corromper textos.
for ch in list(UnityLoader.yaml_implicit_resolvers):
    UnityLoader.yaml_implicit_resolvers[ch] = [r for r in UnityLoader.yaml_implicit_resolvers[ch] if r[0] != 'tag:yaml.org,2002:bool']

def yaml_str(v):
    if v is None: return ''
    if isinstance(v, float) and v.is_integer(): return str(int(v))
    return str(v)

DOC_RE = re.compile(r'^--- !u!(\d+) &(-?\d+)( stripped)?\s*$', re.M)

def parse_unity(path):
    text = open(path, encoding='utf-8', errors='ignore').read()
    docs = {}
    parts = DOC_RE.split(text)
    # parts: [pre, cls, id, stripped, body, cls, id, ...]
    for i in range(1, len(parts), 4):
        cls, fid, body = int(parts[i]), parts[i+1], parts[i+3]
        try:
            d = yaml.load(body, Loader=UnityLoader)
        except Exception as e:
            print('YAML erro', path, fid, e); continue
        if not d: continue
        tname = list(d.keys())[0]
        docs[fid] = (cls, tname, d[tname])
    return docs

def v2(d, dx=0):
    if not isinstance(d, dict): return [dx, dx]
    return [d.get('x', dx), d.get('y', dx)]
def v3(d, dx=0):
    if not isinstance(d, dict): return [dx, dx, dx]
    return [d.get('x', dx), d.get('y', dx), d.get('z', dx)]
def col(d):
    if not isinstance(d, dict): return [1,1,1,1]
    return [d.get('r',1), d.get('g',1), d.get('b',1), d.get('a',1)]
def quat_z(q):
    import math
    if not isinstance(q, dict): return 0
    x,y,z,w = q.get('x',0),q.get('y',0),q.get('z',0),q.get('w',1)
    return math.degrees(math.atan2(2*(w*z + x*y), 1 - 2*(y*y + z*z)))

def convert_value(v, docs, comp_owner):
    """Converte valores de campos serializados de scripts customizados."""
    if isinstance(v, dict):
        if 'fileID' in v and len(v) <= 3 and set(v.keys()) <= {'fileID', 'guid', 'type'}:
            if v.get('guid'):
                return asset_ref(v)
            fid = str(v['fileID'])
            if fid == '0': return None
            if fid in docs:
                cls, tname, _ = docs[fid]
                if cls == 1: return {'$go': fid}
                owner = comp_owner.get(fid)
                return {'$comp': fid, 'go': owner, 'type': comp_type_name(docs[fid])}
            return None
        if set(v.keys()) >= {'r','g','b','a'} and len(v) == 4: return {'$color': col(v)}
        return {k: convert_value(x, docs, comp_owner) for k, x in v.items() if not k.startswith('m_') or k in ('m_PersistentCalls',)}
    if isinstance(v, list):
        return [convert_value(x, docs, comp_owner) for x in v]
    return v

def comp_type_name(doc):
    cls, tname, body = doc
    if cls == 114:
        return script_name((body.get('m_Script') or {}).get('guid'))
    return tname

def persistent_calls(ev, docs, comp_owner):
    out = []
    try:
        calls = ev['m_PersistentCalls']['m_Calls']
    except Exception:
        return out
    for c in calls or []:
        tgt = str((c.get('m_Target') or {}).get('fileID', 0))
        args = c.get('m_Arguments') or {}
        mode = c.get('m_Mode')
        arg = None
        if mode == 3: arg = args.get('m_IntArgument')
        elif mode == 4: arg = args.get('m_FloatArgument')
        elif mode == 5: arg = args.get('m_StringArgument')
        elif mode == 6: arg = args.get('m_BoolArgument')
        out.append({'target': tgt, 'targetGo': comp_owner.get(tgt, tgt if tgt in docs and docs[tgt][0]==1 else None),
                    'targetType': comp_type_name(docs[tgt]) if tgt in docs else None,
                    'method': c.get('m_MethodName'), 'mode': mode, 'arg': arg})
    return out

def export_component(fid, doc, docs, comp_owner):
    cls, tname, b = doc
    c = {'id': fid, 'enabled': b.get('m_Enabled', 1) == 1}
    if cls == 212:  # SpriteRenderer
        mats = b.get('m_Materials') or []
        c.update(type='SpriteRenderer', sprite=sprite_ref(b.get('m_Sprite')), color=col(b.get('m_Color')),
                 order=b.get('m_SortingOrder', 0), layer=b.get('m_SortingLayerID', 0), flipX=b.get('m_FlipX', 0), flipY=b.get('m_FlipY', 0),
                 drawMode=b.get('m_DrawMode', 0), size=v2(b.get('m_Size')),
                 material=guid2path.get((mats[0] or {}).get('guid')) if mats else None)
    elif cls == 223:  # Canvas
        c.update(type='Canvas', renderMode=b.get('m_RenderMode', 0), order=b.get('m_SortingOrder', 0),
                 layer=b.get('m_SortingLayerID', 0), planeDistance=b.get('m_PlaneDistance', 100),
                 camera=str((b.get('m_Camera') or {}).get('fileID', 0)))
    elif cls == 61:
        c.update(type='BoxCollider2D', size=v2(b.get('m_Size')), offset=v2(b.get('m_Offset')), isTrigger=b.get('m_IsTrigger', 0) == 1)
    elif cls == 58:
        c.update(type='CircleCollider2D', radius=b.get('m_Radius', .5), offset=v2(b.get('m_Offset')), isTrigger=b.get('m_IsTrigger', 0) == 1)
    elif cls == 50:
        c.update(type='Rigidbody2D', bodyType=b.get('m_BodyType', 0), gravityScale=b.get('m_GravityScale', 1),
                 drag=b.get('m_LinearDamping', b.get('m_LinearDrag', 0)), mass=b.get('m_Mass', 1),
                 constraints=b.get('m_Constraints', 0))
    elif cls == 82:
        c.update(type='AudioSource', clip=asset_ref(b.get('m_audioClip') or b.get('m_AudioClip')), volume=b.get('m_Volume', 1),
                 loop=b.get('Loop', 0) == 1, playOnAwake=b.get('m_PlayOnAwake', 0) == 1, pitch=b.get('m_Pitch', 1),
                 mixer=guid2path.get((b.get('OutputAudioMixerGroup') or {}).get('guid')),
                 mixerGroup=str((b.get('OutputAudioMixerGroup') or {}).get('fileID', 0)))
    elif cls == 20:
        c.update(type='Camera', ortho=b.get('orthographic', 0) == 1, size=b.get('orthographic size', 5),
                 bg=col(b.get('m_BackGroundColor')), clear=b.get('m_ClearFlags', 1))
    elif tname == 'AreaEffector2D':
        c.update(type='AreaEffector2D', angle=b.get('m_ForceAngle', 0), magnitude=b.get('m_ForceMagnitude', 0),
                 useGlobalAngle=b.get('m_UseGlobalAngle', 0) == 1, drag=b.get('m_LinearDamping', b.get('m_Drag', 0)))
    elif cls == 225:
        c.update(type='CanvasGroup', alpha=b.get('m_Alpha', 1), interactable=b.get('m_Interactable', 1) == 1,
                 blocksRaycasts=b.get('m_BlocksRaycasts', 1) == 1)
    elif cls == 114:
        name = script_name((b.get('m_Script') or {}).get('guid'))
        c['type'] = name
        if name == 'Image':
            c.update(sprite=sprite_ref(b.get('m_Sprite')), color=col(b.get('m_Color')), imageType=b.get('m_Type', 0),
                     preserveAspect=b.get('m_PreserveAspect', 0) == 1, fillAmount=b.get('m_FillAmount', 1),
                     fillMethod=b.get('m_FillMethod', 4), fillOrigin=b.get('m_FillOrigin', 0), fillCenter=b.get('m_FillCenter', 1) == 1,
                     raycastTarget=b.get('m_RaycastTarget', 1) == 1, ppuMult=b.get('m_PixelsPerUnitMultiplier', 1))
        elif name == 'Text':
            fd = b.get('m_FontData') or {}
            c.update(text=yaml_str(b.get('m_Text', '')), fontSize=fd.get('m_FontSize', 14), color=col(b.get('m_Color')),
                     alignment=fd.get('m_Alignment', 0), raycastTarget=b.get('m_RaycastTarget', 1) == 1)
        elif name == 'TextMeshProUGUI':
            fa = b.get('m_fontAsset') or {}
            c.update(text=yaml_str(b.get('m_text', '')), fontSize=b.get('m_fontSize', 36), color=col(b.get('m_fontColor')),
                     align=b.get('m_HorizontalAlignment', 1), valign=b.get('m_VerticalAlignment', 256),
                     style=b.get('m_fontStyle', 0), autoSize=b.get('m_enableAutoSizing', 0) == 1,
                     sizeMin=b.get('m_fontSizeMin', 18), sizeMax=b.get('m_fontSizeMax', 72),
                     wrap=b.get('m_TextWrappingMode', b.get('m_enableWordWrapping', 1)),
                     font=guid2path.get(fa.get('guid')), raycastTarget=b.get('m_RaycastTarget', 1) == 1,
                     charSpacing=b.get('m_characterSpacing', 0), lineSpacing=b.get('m_lineSpacing', 0),
                     margin=[(b.get('m_margin') or {}).get(k, 0) for k in 'xyzw'],
                     outline=b.get('m_outlineWidth', 0), overflow=b.get('m_overflowMode', 0))
        elif name == 'Button':
            sst = b.get('m_SpriteState') or {}
            cb = b.get('m_Colors') or {}
            c.update(interactable=b.get('m_Interactable', 1) == 1, transition=b.get('m_Transition', 1),
                     targetGraphic=str((b.get('m_TargetGraphic') or {}).get('fileID', 0)),
                     colors={k: col(cb.get(k)) for k in ('m_NormalColor','m_HighlightedColor','m_PressedColor','m_SelectedColor','m_DisabledColor')},
                     colorMultiplier=cb.get('m_ColorMultiplier', 1),
                     hoverSprite=sprite_ref(sst.get('m_HighlightedSprite')), pressedSprite=sprite_ref(sst.get('m_PressedSprite')),
                     onClick=persistent_calls(b.get('m_OnClick'), docs, comp_owner))
        elif name == 'Slider':
            c.update(fillRect=comp_owner.get(str((b.get('m_FillRect') or {}).get('fileID', 0))),
                     handleRect=comp_owner.get(str((b.get('m_HandleRect') or {}).get('fileID', 0))),
                     direction=b.get('m_Direction', 0), min=b.get('m_MinValue', 0), max=b.get('m_MaxValue', 1),
                     value=b.get('m_Value', 0), wholeNumbers=b.get('m_WholeNumbers', 0) == 1, interactable=b.get('m_Interactable', 1) == 1,
                     onValueChanged=persistent_calls(b.get('m_OnValueChanged'), docs, comp_owner))
        elif name == 'CanvasScaler':
            c.update(mode=b.get('m_UiScaleMode', 0), ref=v2(b.get('m_ReferenceResolution')), match=b.get('m_MatchWidthOrHeight', 0),
                     scaleFactor=b.get('m_ScaleFactor', 1))
        elif name == 'Light2D':
            c.update(lightType=b.get('m_LightType'), color=col(b.get('m_Color')), intensity=b.get('m_Intensity', 1))
        elif name == 'HorizontalLayoutGroup' or name == 'VerticalLayoutGroup':
            p = b.get('m_Padding') or {}
            c.update(spacing=b.get('m_Spacing', 0), childAlignment=b.get('m_ChildAlignment', 0),
                     controlW=b.get('m_ChildControlWidth', 0) == 1, controlH=b.get('m_ChildControlHeight', 0) == 1,
                     expandW=b.get('m_ChildForceExpandWidth', 0) == 1, expandH=b.get('m_ChildForceExpandHeight', 0) == 1,
                     padding=[p.get('m_Left',0), p.get('m_Right',0), p.get('m_Top',0), p.get('m_Bottom',0)])
        elif name == 'EventTrigger':
            c.update(triggers=[{'event': e.get('eventID'), 'calls': persistent_calls(e.get('callback'), docs, comp_owner)} for e in (b.get('m_Delegates') or [])])
        elif name in ('GraphicRaycaster', 'EventSystem', 'InputSystemUIInputModule', 'UniversalAdditionalCameraData') or name.startswith('Unknown_'):
            pass
        else:
            fields = {k: v for k, v in b.items() if not k.startswith('m_')}
            c['fields'] = convert_value(fields, docs, comp_owner)
    else:
        c['type'] = tname
    return c

def export_file(path):
    docs = parse_unity(path)
    comp_owner = {}
    for fid, (cls, tname, b) in docs.items():
        if cls != 1 and isinstance(b, dict) and 'm_GameObject' in b:
            comp_owner[fid] = str(b['m_GameObject'].get('fileID'))
    objs = {}
    tr_of = {}
    for fid, (cls, tname, b) in docs.items():
        if cls == 1:
            objs[fid] = {'id': fid, 'name': b.get('m_Name'), 'active': b.get('m_IsActive', 1) == 1, 'tag': b.get('m_TagString', 'Untagged'),
                         'layer': b.get('m_Layer', 0), 'components': [], 'children': [], 'parent': None}
    for fid, (cls, tname, b) in docs.items():
        if cls in (4, 224):
            go = comp_owner.get(fid); tr_of[fid] = go
    for fid, (cls, tname, b) in docs.items():
        go = comp_owner.get(fid)
        if go not in objs: continue
        o = objs[go]
        if cls == 4:
            o['transform'] = {'pos': v3(b.get('m_LocalPosition')), 'rot': quat_z(b.get('m_LocalRotation')), 'scale': v3(b.get('m_LocalScale'), 1)}
            o['_father'] = str((b.get('m_Father') or {}).get('fileID', 0)); o['_kids'] = [str(c['fileID']) for c in b.get('m_Children') or []]
        elif cls == 224:
            o['rect'] = {'pos': v3(b.get('m_LocalPosition')), 'rot': quat_z(b.get('m_LocalRotation')), 'scale': v3(b.get('m_LocalScale'), 1),
                         'anchorMin': v2(b.get('m_AnchorMin')), 'anchorMax': v2(b.get('m_AnchorMax')),
                         'anchoredPos': v2(b.get('m_AnchoredPosition')), 'size': v2(b.get('m_SizeDelta')), 'pivot': v2(b.get('m_Pivot'), .5)}
            o['_father'] = str((b.get('m_Father') or {}).get('fileID', 0)); o['_kids'] = [str(c['fileID']) for c in b.get('m_Children') or []]
        elif cls in (222,):
            continue
        else:
            o['components'].append(export_component(fid, docs[fid], docs, comp_owner))
    roots = []
    # ordem de raízes da cena
    order = []
    for fid, (cls, tname, b) in docs.items():
        if tname == 'SceneRoots':
            order = [str(r['fileID']) for r in b.get('m_Roots') or []]
    for go, o in objs.items():
        f = o.pop('_father', '0')
        o['parent'] = tr_of.get(f) if f != '0' else None
        o['children'] = [tr_of[k] for k in o.pop('_kids', []) if k in tr_of]
    if order:
        roots = [tr_of[r] for r in order if r in tr_of]
    else:
        roots = [k for k, o in objs.items() if o['parent'] is None]
    return {'roots': roots, 'objects': objs}

os.makedirs(os.path.join(OUT, 'data', 'scenes'), exist_ok=True)
scenes = ['menu', 'nivel', 'creditos', 'tutorial', 'TelaDias', 'gameplay', 'geladeira', 'progresso']
for s in scenes:
    data = export_file(os.path.join(ASSETS, 'Scenes', s + '.unity'))
    data['name'] = s
    json.dump(data, open(os.path.join(OUT, 'data', 'scenes', s + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('cena', s, len(data['objects']), 'objetos')

prefabs = {}
for f in sorted(os.listdir(os.path.join(ASSETS, 'Prefabs'))):
    if f.endswith('.prefab'):
        prefabs['Prefabs/' + f] = export_file(os.path.join(ASSETS, 'Prefabs', f))
json.dump(prefabs, open(os.path.join(OUT, 'data', 'prefabs.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# ScriptableObjects (dificuldades / consumíveis)
assets = {}
for sub in ('Resources/Dificuldades', 'Resources/Consumiveis'):
    for f in sorted(os.listdir(os.path.join(ASSETS, sub))):
        if f.endswith('.asset'):
            rel = sub + '/' + f
            docs = parse_unity(os.path.join(ASSETS, rel))
            for fid, (cls, tname, b) in docs.items():
                fields = {k: v for k, v in b.items() if not k.startswith('m_')}
                fields['name'] = b.get('m_Name')
                assets[rel] = convert_value(fields, docs, {})
                assets[rel]['name'] = b.get('m_Name')
json.dump(assets, open(os.path.join(OUT, 'data', 'assets.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# Tutorial (Resources/Tutorial) + fontes
for f in sorted(os.listdir(os.path.join(ASSETS, 'Resources/Tutorial'))):
    if f.lower().endswith('.png'): used_files.add('Resources/Tutorial/' + f)
used_files.add('Fonts/Fontedojogo2-Regular.ttf')
used_files.add('TextMesh Pro/Fonts/LiberationSans.ttf')

dst_root = os.path.join(OUT, 'assets')
for p in sorted(used_files):
    src = os.path.join(ASSETS, p); dst = os.path.join(dst_root, p)
    if not os.path.exists(src): continue
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src):
        shutil.copy2(src, dst)
# Remove arquivos que não são mais referenciados (export idempotente)
for dp, dn, fn in os.walk(dst_root):
    for f in fn:
        rel = os.path.relpath(os.path.join(dp, f), dst_root).replace(os.sep, '/')
        if rel not in used_files: os.remove(os.path.join(dp, f))
manifest = {
    'images': sorted(p for p in used_files if re.search(r'\.(png|jpg|jpeg)$', p, re.I)),
    'audio': sorted(p for p in used_files if p.lower().endswith('.mp3')),
    'tutorial': sorted(p for p in used_files if p.startswith('Resources/Tutorial/')),
}
json.dump(manifest, open(os.path.join(OUT, 'data', 'manifest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('arquivos copiados:', len(used_files))
