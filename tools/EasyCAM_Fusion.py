# EasyCAM -> Autodesk Fusion
# Builds the part, fixture, tool library, setups and operations exported from EasyCAM (by Duc Nguyen).
# Run from Fusion: Utilities > Add-Ins > Scripts and Add-Ins > (+) > Script from my computer > pick this folder > Run.
# Every step is wrapped: anything Fusion refuses is written to the log at the end instead of stopping the script.
import adsk.core, adsk.fusion, adsk.cam, traceback, json, os, math, uuid

LOG = []
def log(msg):
    LOG.append(msg)

def here(name):
    return os.path.join(os.path.dirname(os.path.realpath(__file__)), name)

def cm(mm):
    return mm / 10.0

def P3(x, y, z=0.0):
    return adsk.core.Point3D.create(cm(x), cm(y), cm(z))

# ---------------------------------------------------------------- tools
TYPE_MAP = {
    'flat': 'flat end mill', 'ball': 'ball end mill', 'bull': 'bull nose end mill', 'face': 'face mill',
    'chamfer': 'chamfer mill', 'spot': 'spot drill', 'drill': 'drill', 'tap': 'tap right hand',
    'threadmill': 'thread mill', 'bore': 'boring bar', 'tslot': 'slot mill', 'dovetail': 'dovetail mill',
    'lollipop': 'lollipop mill', 'probe': 'probe',
    'turn': 'turning general', 'groove': 'turning grooving', 'lthread': 'turning threading',
    'part': 'turning grooving', 'lbore': 'turning boring'}
MAT_MAP = {'Carbide': 'carbide', 'HSS': 'hss', 'HSS-E': 'hss', 'Ceramic': 'ceramics', 'CBN': 'cbn', 'PCD': 'pcd'}

def tool_json(t):
    inch = t.get('u') == 'in'
    k = 25.4 if inch else 1.0
    L = lambda v: round((v or 0) / k, 5)
    ty = TYPE_MAP.get(t['type'], 'flat end mill')
    geo = {'DC': L(t['d']), 'NOF': int(t.get('z') or 1), 'LCF': L(t.get('fl')), 'OAL': L(t.get('oal')),
           'LB': L(t.get('stick')), 'SFDM': L(t.get('sd') or t['d']), 'shoulder-length': L(t.get('fl')),
           'RE': L(t.get('cr')), 'CSP': False, 'HAND': True}
    if t['type'] in ('drill', 'spot'):
        geo['SIG'] = t.get('ang') or 118
    if t['type'] in ('chamfer', 'dovetail'):
        geo['TA'] = (t.get('ang') or 90) / 2.0
    if t['type'] in ('tap', 'threadmill', 'lthread'):
        geo['TP'] = L(t.get('pitch'))
        geo['thread-profile-angle'] = 60
    if t['type'] == 'ball':
        geo['RE'] = L(t['d'] / 2.0)
    pre = {'guid': str(uuid.uuid4()), 'name': 'EasyCAM', 'description': '',
           'n': int(t.get('rpm') or 1000), 'v_f': L(t.get('feed')), 'v_f_plunge': L(t.get('plunge')),
           'v_f_ramp': L(t.get('plunge')), 'v_f_leadIn': L(t.get('feed')), 'v_f_leadOut': L(t.get('feed')),
           'tool-coolant': 'flood', 'use-stepdown': False, 'use-stepover': False}
    if (t.get('rpm') or 0) > 0 and (t.get('z') or 0) > 0:
        pre['f_z'] = round(L(t.get('feed')) / (t['rpm'] * t['z']), 6)
    return {'guid': str(uuid.uuid4()), 'type': ty, 'unit': 'inches' if inch else 'millimeters',
            'description': t['name'], 'product-id': '', 'vendor': 'EasyCAM',
            'BMC': MAT_MAP.get(t.get('mat'), 'carbide'), 'GRADE': t.get('coat') or 'Mill Generic',
            'geometry': geo,
            'post-process': {'number': int(t['num']), 'diameter-offset': int(t['num']), 'length-offset': int(t['num']),
                             'turret': 0, 'break-control': False, 'manual-tool-change': False,
                             'comment': (t.get('holder') or '')},
            'start-values': {'presets': [pre]}}

def build_tools(D):
    tools = {}
    try:
        camMgr = adsk.cam.CAMManager.get()
        libs = camMgr.libraryManager.toolLibraries
        lib = adsk.cam.ToolLibrary.createEmpty()
    except Exception:
        libs = None; lib = None
        log('Tool library API not available in this Fusion version')
    for t in D['tools']:
        try:
            tool = adsk.cam.Tool.createFromJson(json.dumps(tool_json(t)))
            tools[t['id']] = tool
            if lib:
                lib.add(tool)
        except Exception as e:
            log('Tool T%s %s: not created (%s)' % (t['num'], t['name'], str(e).splitlines()[0][:120]))
    if lib and libs and D['opt'].get('saveLib', True):
        try:
            url = libs.urlByLocation(adsk.cam.LibraryLocations.LocalLibraryLocation)
            libs.importToolLibrary(lib, url, 'EasyCAM - ' + D['name'])
            log('Tool library "EasyCAM - %s" saved to Local (%d tools)' % (D['name'], lib.count))
        except Exception as e:
            log('Tool library not saved to Local (%s)' % str(e).splitlines()[0][:120])
    return tools

# ---------------------------------------------------------------- geometry
def draw_ents(sk, ents, z=0.0):
    curves = {}
    L = sk.sketchCurves.sketchLines; A = sk.sketchCurves.sketchArcs; C = sk.sketchCurves.sketchCircles
    for e in ents:
        try:
            out = []
            if e['type'] == 'line':
                out.append(L.addByTwoPoints(P3(e['p1']['x'], e['p1']['y']), P3(e['p2']['x'], e['p2']['y'])))
            elif e['type'] == 'circle':
                out.append(C.addByCenterRadius(P3(e['c']['x'], e['c']['y']), cm(e['r'])))
            elif e['type'] == 'arc':
                a0 = e['a0']; a1 = e['a1']; sw = a1 - a0
                while sw <= 0: sw += 2 * math.pi
                while sw > 2 * math.pi: sw -= 2 * math.pi
                s = P3(e['c']['x'] + e['r'] * math.cos(a0), e['c']['y'] + e['r'] * math.sin(a0))
                out.append(A.addByCenterStartSweep(P3(e['c']['x'], e['c']['y']), s, sw))
            elif e['type'] == 'pline':
                pts = e['pts'] + ([e['pts'][0]] if e.get('closed') else [])
                for i in range(1, len(pts)):
                    out.append(L.addByTwoPoints(P3(pts[i-1]['x'], pts[i-1]['y']), P3(pts[i]['x'], pts[i]['y'])))
            curves[e['id']] = out
        except Exception as ex:
            log('Sketch entity %s skipped (%s)' % (e.get('id'), str(ex).splitlines()[0][:80]))
    return curves

def bbox_match(bb, box, tol=0.05):
    return (abs(bb.minPoint.x - cm(box[0])) < tol and abs(bb.minPoint.y - cm(box[1])) < tol and
            abs(bb.maxPoint.x - cm(box[2])) < tol and abs(bb.maxPoint.y - cm(box[3])) < tol)

def profile_for(sk, box):
    for p in sk.profiles:
        for lp in p.profileLoops:
            if lp.isOuter and bbox_match(p.boundingBox, box):
                return p
    return None

def build_part(root, D):
    part = D['part']
    occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create())
    comp = occ.component; comp.name = 'EasyCAM part - ' + D['name']
    planes = comp.constructionPlanes
    pin = planes.createInput(); pin.setByOffset(comp.xYConstructionPlane, adsk.core.ValueInput.createByReal(cm(part['z0'])))
    pl0 = planes.add(pin)
    sk = comp.sketches.add(pl0); sk.name = 'EasyCAM profile'
    draw_ents(sk, part['ents'])
    thick = part['thick']
    ex = comp.features.extrudeFeatures
    outer = part['outer']
    prof = profile_for(sk, outer['box'])
    if not prof:
        raise Exception('outer profile not found in sketch')
    body = ex.addSimple(prof, adsk.core.ValueInput.createByReal(cm(thick)), adsk.fusion.FeatureOperations.NewBodyFeatureOperation).bodies.item(0)
    body.name = 'EasyCAM body'
    body_native = body
    # pocket floors / blind holes (from the bottom up to floor) and islands (full height)
    for lp in part['inner']:
        h = thick - lp['depth'] if lp['kind'] != 'island' else thick
        if lp['kind'] != 'island' and (lp['depth'] >= thick - 1e-6):
            continue
        p = profile_for(sk, lp['box'])
        if not p:
            log('Profile for %s not found' % lp['name']); continue
        try:
            ex.addSimple(p, adsk.core.ValueInput.createByReal(cm(h)), adsk.fusion.FeatureOperations.JoinFeatureOperation)
        except Exception as e:
            log('Floor of %s not built (%s)' % (lp['name'], str(e).splitlines()[0][:80]))
    # top sketch with the same curves (used as contour chains)
    pin2 = planes.createInput(); pin2.setByOffset(comp.xYConstructionPlane, adsk.core.ValueInput.createByReal(cm(part['z0'] + thick)))
    sk2 = comp.sketches.add(planes.add(pin2)); sk2.name = 'EasyCAM chains (top)'
    curves = draw_ents(sk2, part['ents'])
    sk2.isVisible = False
    try: body = body_native.createForAssemblyContext(occ)
    except Exception: pass
    return occ, body, curves, sk2

def build_lathe_part(root, S):
    prof = S.get('turnProfile') or []
    if len(prof) < 2: return None
    occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create())
    comp = occ.component; comp.name = 'EasyCAM turned part'
    sk = comp.sketches.add(comp.xZConstructionPlane)
    pts = [(0.0, prof[0]['z'])] + [(p['r'], p['z']) for p in prof] + [(0.0, prof[-1]['z'])]
    lines = sk.sketchCurves.sketchLines
    def sp(r, z):
        return sk.modelToSketchSpace(adsk.core.Point3D.create(cm(r), 0, cm(z)))
    for i in range(1, len(pts)):
        if abs(pts[i][0] - pts[i-1][0]) < 1e-9 and abs(pts[i][1] - pts[i-1][1]) < 1e-9: continue
        lines.addByTwoPoints(sp(*pts[i-1]), sp(*pts[i]))
    lines.addByTwoPoints(sp(*pts[-1]), sp(*pts[0]))
    rv = comp.features.revolveFeatures
    ri = rv.createInput(sk.profiles.item(0), comp.zConstructionAxis, adsk.fusion.FeatureOperations.NewBodyFeatureOperation)
    ri.setAngleExtent(False, adsk.core.ValueInput.createByString('360 deg'))
    body = rv.add(ri).bodies.item(0); body.name = 'EasyCAM turned body'
    try: return body.createForAssemblyContext(occ)
    except Exception: return body

def build_fixture(root, S, D):
    fx = S.get('fixture') or {}
    kind = fx.get('kind', 'vise')
    if kind in ('none', 'chuck3', 'chuck4'): return None
    st = S['stock']
    occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create())
    comp = occ.component; comp.name = 'EasyCAM fixture - ' + S['name']
    tmp = adsk.fusion.TemporaryBRepManager.get()
    def box(x0, y0, z0, x1, y1, z1, name):
        c = adsk.core.Point3D.create(cm((x0 + x1) / 2), cm((y0 + y1) / 2), cm((z0 + z1) / 2))
        ob = adsk.core.OrientedBoundingBox3D.create(c, adsk.core.Vector3D.create(1, 0, 0), adsk.core.Vector3D.create(0, 1, 0), cm(x1 - x0), cm(y1 - y0), cm(z1 - z0))
        b = tmp.createBox(ob)
        bf = comp.features.baseFeatures.add(); bf.startEdit()
        nb = comp.bRepBodies.add(b, bf); bf.finishEdit(); nb.name = name
        return nb
    grip = float(fx.get('grip', 5)); jh = float(fx.get('jawH', 40)); jw = max(float(fx.get('jawW', 150)), st['x1'] - st['x0'] + 16)
    zc = st['z0'] + grip
    cx = (st['x0'] + st['x1']) / 2
    if kind in ('vise', 'vise2'):
        box(cx - jw / 2, st['y0'] - 20, zc - jh, cx + jw / 2, st['y0'], zc, 'Fixed jaw')
        box(cx - jw / 2, st['y1'], zc - jh, cx + jw / 2, st['y1'] + 20, zc, 'Moving jaw')
        box(cx - jw / 2, st['y0'] - 20, zc - jh - 12, cx + jw / 2, st['y1'] + 20, zc - jh, 'Vise body')
        if grip > 0:
            box(st['x0'] + 2, st['y0'] + 2, zc - grip - 6, st['x1'] - 2, st['y1'] - 2, st['z0'], 'Parallels')
    else:
        box(st['x0'] - 30, st['y0'] - 30, st['z0'] - 20, st['x1'] + 30, st['y1'] + 30, st['z0'], 'Fixture plate')
    log('Fixture "%s" (%s) built' % (comp.name, kind))
    return occ

# ---------------------------------------------------------------- CAM helpers
def setp(params, names, expr):
    if isinstance(names, str): names = [names]
    for n in names:
        try:
            p = params.itemByName(n)
            if p:
                p.expression = expr
                return True
        except Exception:
            pass
    return False

def mm(v):
    return '%g mm' % round(v, 5)

def top_loops(body, z_cm):
    out = []
    for f in body.faces:
        try:
            g = f.geometry
            if g.objectType != adsk.core.Plane.classType(): continue
            if abs(abs(g.normal.z) - 1) > 1e-6 or abs(f.pointOnFace.z - z_cm) > 1e-4: continue
            for lp in f.loops: out.append(lp)
        except Exception:
            pass
    return out

def chain_edges(body, z_cm, box):
    for lp in top_loops(body, z_cm):
        bb = adsk.core.BoundingBox3D.create(lp.edges.item(0).boundingBox.minPoint, lp.edges.item(0).boundingBox.maxPoint)
        for e in lp.edges: bb.combine(e.boundingBox)
        if bbox_match(bb, box, 0.02):
            return [e for e in lp.edges]
    return None

def hole_faces(body, holes):
    faces = []
    for h in holes:
        for f in body.faces:
            try:
                g = f.geometry
                if g.objectType != adsk.core.Cylinder.classType(): continue
                if abs(abs(g.axis.z) - 1) > 1e-6 or abs(g.radius - cm(h['d'] / 2)) > 0.002: continue
                if abs(g.origin.x - cm(h['x'])) < 0.002 and abs(g.origin.y - cm(h['y'])) < 0.002:
                    faces.append(f)
            except Exception:
                pass
    return faces

STRAT = {'face': ['face'], 'adaptive': ['adaptive2d'], 'pocket': ['pocket2d'], 'offset2d': ['pocket2d'], 'rest': ['adaptive2d'],
         'contour': ['contour2d'], 'slot': ['slot'], 'troch': ['slot', 'adaptive2d'], 'chamfer2d': ['chamfer2d', 'contour2d'],
         'drill': ['drill'], 'bore': ['bore'], 'circular': ['circular'], 'thread': ['thread'], 'engrave': ['engrave'],
         'vcarve': ['engrave'], 'trace': ['trace'], 'pocket3d': ['adaptive'], 'finish3d': ['parallel', 'scallop'],
         't_face': ['turningFace'], 't_rough': ['turningProfileRoughing', 'turningRoughing'], 't_finish': ['turningProfileFinishing', 'turningProfile'],
         't_groove': ['turningGroove', 'turningGrooveFinishing'], 't_thread': ['turningThread'], 't_part': ['turningPart']}

def pick_strategy(setup, kind):
    names = set()
    try:
        for s in setup.operations.compatibleStrategies: names.add(s.name)
    except Exception:
        return STRAT.get(kind, [None])[0]
    if not names:
        return STRAT.get(kind, [None])[0]
    for n in STRAT.get(kind, []):
        if n in names: return n
    return None

def apply_chains(op, pname, edges, curves, use_pocket=False):
    try:
        v = op.parameters.itemByName(pname).value
        sel = v.getCurveSelections()
        c = sel.createNewChainSelection()
        c.inputGeometry = edges if edges else curves
        v.applyCurveSelections(sel)
        return True
    except Exception as e:
        log('  geometry "%s" not applied (%s)' % (pname, str(e).splitlines()[0][:80]))
        return False

def make_op(cam, setup, o, tools, body, curves, part, S):
    st = pick_strategy(setup, o['kind'])
    if not st:
        log('%s: no matching Fusion strategy for "%s" - skipped' % (o['name'], o['kind'])); return None
    inp = setup.operations.createInput(st)
    inp.displayName = o['name']
    t = tools.get(o['tool'])
    if t: inp.tool = t
    else: log('%s: tool not available, Fusion default used' % o['name'])
    pr = inp.parameters
    z1 = part['z0'] + part['thick'] if part else 0
    # feeds & speeds (always mm values; Fusion converts)
    setp(pr, 'tool_spindleSpeed', '%d rpm' % int(o['rpm'] or 0)) if o.get('rpm') else None
    if o.get('feed'): setp(pr, 'tool_feedCutting', '%g mm/min' % o['feed'])
    if o.get('plunge'): setp(pr, ['tool_feedPlunge', 'tool_feedEntry'], '%g mm/min' % o['plunge'])
    setp(pr, 'tolerance', '0.01 mm')
    k = o['kind']
    if o.get('bot') is not None and part and k not in ('face',):
        setp(pr, 'bottomHeight_mode', "'from model top'") and setp(pr, 'bottomHeight_offset', mm(o['bot'] - z1))
    if o.get('stepdown') and k not in ('drill', 'face'):
        setp(pr, 'doMultipleDepths', 'true'); setp(pr, ['maximumStepdown', 'stepdown'], mm(o['stepdown']))
    if k == 'contour' and o.get('depthMode') == 'full': setp(pr, 'doMultipleDepths', 'false')
    if o.get('stepover'):
        setp(pr, ['maximumStepover', 'stepover', 'optimalLoad'], mm(o['stepover']))
    if k == 'adaptive' and o.get('load'): setp(pr, 'optimalLoad', mm(o['load']))
    if o.get('stl') is not None:
        setp(pr, ['doStockToLeave', 'stockToLeave'], 'true' if o['stl'] > 0 else 'false')
        setp(pr, ['finishingStockToLeave', 'radialStockToLeave', 'stockToLeave'], mm(o['stl']))
    if k == 'contour':
        side = o.get('side')
        if o.get('finish'):
            setp(pr, 'doFinishingPasses', 'true'); setp(pr, 'finishingPasses', '1'); setp(pr, 'finishingStepover', mm(o.get('finStock') or 0.25))
        if o.get('lead') == 'arc' and o.get('leadLen'):
            setp(pr, ['entry_radius', 'leadInRadius'], mm(o['leadLen'] / 2)); setp(pr, ['exit_radius', 'leadOutRadius'], mm(o['leadLen'] / 2))
        if o.get('tabs'):
            setp(pr, 'doTabs', 'true'); setp(pr, 'tabWidth', mm(o.get('tabW') or 5)); setp(pr, 'tabHeight', mm(o.get('tabH') or 1))
    if k == 'drill':
        cyc = {'spot': "'drilling'", 'drill': "'drilling'", 'peck': "'deep-drilling'", 'chip': "'chip-breaking'", 'tap': "'tapping'", 'bore': "'boring'"}.get(o.get('cycle') or 'drill', "'drilling'")
        setp(pr, 'cycleType', cyc)
        if o.get('peck'): setp(pr, 'incrementalDepth', mm(o['peck']))
        if o.get('through'): setp(pr, 'drillTipThroughBottom', 'true')
    try:
        op = setup.operations.add(inp)
    except Exception as e:
        log('%s: Fusion refused the operation (%s)' % (o['name'], str(e).splitlines()[0][:120])); return None
    # geometry
    if body and part:
        zc = cm(z1)
        if k in ('drill', 'bore', 'circular', 'thread') and o.get('holes'):
            fs = hole_faces(body, o['holes'])
            if fs:
                try:
                    pn = 'holeFaces' if k == 'drill' else 'circularFaces' if k in ('bore', 'circular') else 'threadFaces'
                    op.parameters.itemByName(pn).value.value = fs
                except Exception as e:
                    log('  %s: holes not selected (%s)' % (o['name'], str(e).splitlines()[0][:80]))
            else: log('  %s: no matching hole faces' % o['name'])
        elif o.get('loops'):
            pn = {'pocket': 'pockets', 'offset2d': 'pockets', 'adaptive': 'pockets', 'rest': 'pockets', 'contour': 'contours', 'chamfer2d': 'contours', 'trace': 'curves', 'engrave': 'contours', 'vcarve': 'contours'}.get(k)
            if pn:
                edges = []; crv = []
                for lp in o['loops']:
                    e = chain_edges(body, zc, lp['box'])
                    if e: edges += e
                    for i in lp['ids']: crv += curves.get(i, [])
                if edges or crv:
                    try:
                        v = op.parameters.itemByName(pn).value; sel = v.getCurveSelections()
                        if edges:
                            # one chain per loop
                            for lp in o['loops']:
                                e = chain_edges(body, zc, lp['box'])
                                if e: c = sel.createNewChainSelection(); c.inputGeometry = e
                        else:
                            c = sel.createNewChainSelection(); c.inputGeometry = crv
                        v.applyCurveSelections(sel)
                    except Exception as ex:
                        log('  %s: contours not applied (%s)' % (o['name'], str(ex).splitlines()[0][:80]))
    log('%s -> %s' % (o['name'], st))
    return op

def make_setup(cam, S, D, models, fix_occ, origin_pt):
    turn = S['kind'] == 'turn'
    si = cam.setups.createInput(adsk.cam.OperationTypes.TurningOperation if turn else adsk.cam.OperationTypes.MillingOperation)
    si.models = models
    si.name = S['name']
    if fix_occ:
        try: si.fixtures = [fix_occ]; si.fixtureEnabled = True
        except Exception: pass
    setup = cam.setups.add(si)
    pr = setup.parameters
    try:
        if turn:
            setup.stockMode = adsk.cam.SetupStockModes.RelativeCylinderStock
        else:
            setup.stockMode = adsk.cam.SetupStockModes.RelativeBoxStock
            st, m = S['stock'], S['model']
            side = max(m['x0'] - st['x0'], st['x1'] - m['x1'], m['y0'] - st['y0'], st['y1'] - m['y1'], 0)
            setp(pr, 'job_stockOffsetMode', "'simple'")
            setp(pr, 'job_stockOffsetSides', mm(side)); setp(pr, 'job_stockOffsetTop', mm(max(st['z1'] - m['z1'], 0)))
    except Exception as e:
        log('Stock not set (%s)' % str(e).splitlines()[0][:80])
    try: setp(pr, 'job_workOffset', str(int(S.get('wcsN') or 1)))
    except Exception: pass
    done = False
    if origin_pt is not None:
        try:
            setp(pr, 'wcs_origin_mode', "'point'")
            pr.itemByName('wcs_origin_point').value.value = [origin_pt]
            done = True
        except Exception: pass
    if not done and not turn:
        setp(pr, 'wcs_origin_boxPoint', "'%s'" % S.get('boxPoint', 'top 1'))
    if fix_occ:
        try:
            setup.fixtures = [fix_occ]; setup.fixtureEnabled = True
        except Exception: log('%s: fixture body created but not linked (set it in the setup dialog)' % S['name'])
    return setup

def run(context):
    ui = None
    try:
        app = adsk.core.Application.get(); ui = app.userInterface
        with open(here('easycam_data.json'), encoding='utf-8') as fh:
            D = json.load(fh)
        opt = D.get('opt', {})
        if opt.get('newDoc', True):
            doc = app.documents.add(adsk.core.DocumentTypes.FusionDesignDocumentType)
        else:
            doc = app.activeDocument
        design = adsk.fusion.Design.cast(doc.products.itemByProductType('DesignProductType'))
        try:
            design.fusionUnitsManager.distanceDisplayUnits = adsk.fusion.DistanceUnits.InchDistanceUnits if D['units'] == 'in' else adsk.fusion.DistanceUnits.MillimeterDistanceUnits
        except Exception: pass
        root = design.rootComponent
        body = None; curves = {}; part = D.get('part'); origin_pts = {}
        if part and opt.get('geometry', 'create') == 'create':
            try:
                occ, body, curves, sk2 = build_part(root, D)
                log('Part body built: %g mm thick' % part['thick'])
                for S in D['setups']:
                    if S['kind'] == 'turn': continue
                    o = S['origin']
                    try:
                        sp = occ.component.sketches.add(occ.component.xYConstructionPlane); sp.name = 'EasyCAM origin ' + S['name']
                        spt = sp.sketchPoints.add(P3(o['x'], o['y'], o['z']))
                        try: spt = spt.createForAssemblyContext(occ)
                        except Exception: pass
                        origin_pts[S['id']] = spt
                    except Exception: pass
            except Exception as e:
                log('Part not built (%s) - select the model by hand' % str(e).splitlines()[0][:120])
        elif part:
            for b in root.bRepBodies:
                body = b; break
            if not body:
                for occ in root.allOccurrences:
                    if occ.bRepBodies.count: body = occ.bRepBodies.item(0); break
            log('Using existing body: %s' % (body.name if body else 'none found'))
        ws = ui.workspaces.itemById('CAMEnvironment')
        if ws: ws.activate()
        cam = adsk.cam.CAM.cast(doc.products.itemByProductType('CAMProductType'))
        tools = build_tools(D) if opt.get('tools', True) else {}
        for S in D['setups']:
            try:
                fix = build_fixture(root, S, D) if opt.get('fixture', True) and S['kind'] != 'turn' else None
                if S['kind'] == 'turn':
                    tb = build_lathe_part(root, S)
                    models = [tb] if tb else []
                else:
                    models = [body] if body else []
                setup = make_setup(cam, S, D, models, fix, origin_pts.get(S['id']))
                log('Setup "%s" created' % S['name'])
                for o in S['ops']:
                    try:
                        make_op(cam, setup, o, tools, None if S['kind'] == 'turn' else body, curves, part, S)
                    except Exception as e:
                        log('%s: error (%s)' % (o.get('name'), str(e).splitlines()[0][:120]))
            except Exception as e:
                log('Setup "%s" failed (%s)' % (S.get('name'), str(e).splitlines()[0][:120]))
        if opt.get('generate', True):
            try:
                cam.generateAllToolpaths(False); log('Toolpaths generating...')
            except Exception as e:
                log('Generate failed (%s)' % str(e).splitlines()[0][:80])
        msg = 'EasyCAM -> Fusion\n\n' + '\n'.join(LOG[-60:])
        ui.messageBox(msg, 'EasyCAM')
    except Exception:
        if ui: ui.messageBox('EasyCAM script failed:\n{}'.format(traceback.format_exc()))
