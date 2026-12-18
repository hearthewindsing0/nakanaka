"""Pocket Cinema. Reuse the avatar rig, clothing, and animation library.

From the repository root, export both rigs and compress them for the web.
Keep float positions and UVs for the bind-space shaders and facial patches.

    blender -b -P scripts/characters/build_pocket.py -- --gender male --bodies --out /tmp/pocket-man.glb
    blender -b -P scripts/characters/build_pocket.py -- --gender female --bodies --out /tmp/pocket-woman.glb
    for model in man woman; do
        bunx gltfpack@1.3.0 -i "/tmp/pocket-$model.glb" -o "public/characters/pocket-$model.glb" -cc -ce ext -kv -vpf -vtf -vp 16 -km -kn -ke -ac
    done

Also runs with Python 3.11 and bpy 4.5.3. Coordinates in the sculpt tables
are millimetres relative to the centre of the head, with -Y facing forward.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_base as base
import bpy
import bmesh
from build_base import (HEAD_C, WOMAN, Face, Vector, catmull, ellipsoid, join,
                        mat, mesh_object, smoothstep, xs)


def sample(points, steps):
    for i in range(len(points) - 1):
        controls = [points[max(0, min(len(points)-1, i+j))] for j in (-1, 0, 1, 2)]
        for k in range(steps):
            yield catmull(*controls, k / steps)
    yield points[-1]


def make_head(skin):
    # Height, half-width, front and back. Bring the chin forward and
    # flatten the face across the eyes, leaving a full cranium at the back.
    profile = [
        (-156, 1, 99, -97), (-151, 25, 112, -62), (-137, 49, 123, 0),
        (-110, 87, 130, 55), (-74, 114, 135, 103), (-38, 127, 140, 131),
        (0, 133, 140, 148), (42, 135, 137, 148), (89, 124, 122, 133),
        (130, 95, 92, 102), (161, 52, 48, 59), (172, 1, 0, 2)]
    if not WOMAN:
        profile[:4] = [(-167,1,114,-113),(-163,28,128,-92),(-151,53,129,-19),(-112,99,130,56)]
    seg = 96
    verts, faces = [], []
    for row, (z, width, front, back) in enumerate(sample(list(map(Vector, profile)), 5)):
        jaw = smoothstep(-50, -125, z)
        width *= .978 - 0.115 * jaw if WOMAN else 1.02 + 0.01 * jaw
        for i in range(seg):
            a = i * math.tau / seg
            x, c = width * math.sin(a), math.cos(a)
            y = (back-front)/2 - c*(back+front)/2
            if c > 0:
                def mound(cx, cz, w, h):
                    return math.exp(-((abs(x)-cx)/w)**2 - ((z-cz)/h)**2)
                y -= c * (9 * math.sin(a)**2 + 7*mound(75,-51,39,31)
                          - 10*mound(54,-13,46,24) + 5*mound(52,16,39,18)
                          + 8*mound(0,-89,43,18) + 4*mound(0,-133,29,14) - 4*mound(0,-114,30,10) - 4*mound(40,-86,8,9))
                # Continuous bridge, tip and wings. The bridge recedes
                # into the brow so it also reads from a three-quarter view.
                y -= (13 if WOMAN else 22)*mound(0,-32,13,41)
                y -= (16 if WOMAN else 23)*mound(0,-54,13,11) + 7*mound(13,-60,8,7)
                y += 3*mound(10,-63,4,3)
            verts.append(HEAD_C + Vector((x,y,z))/1000)
            if row:
                j = row*seg + i
                k = row*seg + (i+1)%seg
                faces.append((j-seg, k-seg, k, j))
    faces += [tuple(reversed(range(seg))), tuple(range(len(verts)-seg, len(verts)))]
    head = mesh_object('sculpt', verts, faces, skin)
    ears = []
    for s in (-1, 1):
        ear = ellipsoid('ear', HEAD_C + Vector((.136*s, -.021, -.026)),
                        (.027, .026, .042), skin, 24, 16)
        for v in ear.data.vertices:
            p = v.co - HEAD_C
            if p.y < -.021:
                v.co.y += .023*math.exp(-((abs(p.x)-.14)/.014)**2 - ((p.z+.020)/.025)**2)
            v.co.y -= (abs(p.x)-.132)*.55
        ears.append(ear)
        # Sculpt a turned outer rim and a smaller inner fold.
        for radius, scale in [(5,1.),(3,.57)]:
            points = []
            for i in range(11):
                angle = -1.2 + i*.49
                points.append((s*(138+19*scale*math.cos(angle)), -43-7*math.cos(angle),
                               -23+34*scale*math.sin(angle), radius if i not in (0,10) else 1))
            ears.append(lock(skin,points,.95))
    return join([head, *ears], 'HeadMesh')


def lids(side, shape, x):
    # Shared boundary for the whites, the moving iris and both lids.
    q = max(0, 1-x*x)
    tilt = (.104 if WOMAN else .1)*x*side
    if shape in ('blink','happy'):
        line = tilt + (.27 if shape == 'happy' else -.24)*q
        return line, line
    upper = .495 if WOMAN else .43
    lower = .355 if WOMAN else .34
    if shape == 'wide':
        upper += .23
        lower += .13
    if shape == 'halfLid':
        upper = .11
    if shape == 'sadLid':
        upper = .28 - .28*x*side
    return tilt + upper*q**.62*(1-.24*x*side), tilt - lower*q**.77*(1+.18*x*side)


def eye_layer(side, radius=0, dx=0, dz=0):
    def shape(key):
        gx, gy = base.EYE_LOOK.get(key, (0,0))
        pts = []
        for u in xs():
            x = u*radius + dx + gx - side*.075 if radius else u
            t,b = lids(side,key,x)
            if radius:
                v = radius*math.sqrt(1-u*u)
                mid = dz + gy + .069
                t,b = max(b,min(t,mid+v)), min(t,max(b,mid-v))
            pts.append((x,t,b))
        return pts
    return shape


def lash(side, lower=False):
    def shape(key):
        pts = []
        for u in xs():
            x = u
            if WOMAN and not lower:
                x = u*1.11 + side*.11
            top,bot = lids(side,key,max(-1,min(1,x)))
            line = bot if lower else top + max(0, x*side-1)*.9
            t = (.014 if lower else .065 if WOMAN else .051)*(1-u*u)**.65
            if lower and key in ('blink','happy'):
                t = 0
            pts.append((x,line+t*(1.4+.37*x*side),line-t*.7))
        return pts
    return shape


def eyebrow(side):
    def shape(key):
        # Keep the two brows slightly independent, especially in disbelief.
        lift, slope = {'browUp':(.47+side*.13,-.135),'browAngry':(-.16,.4),
                       'browWorried':(.1,-.41),'browDown':(-.26+side*.18,.13)
                       }.get(key,(side*.025,-.032 if WOMAN else .09))
        pts = []
        for x in xs():
            u = x*side
            arch = (.207 if WOMAN else .18)*(1-(u-.19)**2) + .11*smoothstep(-.65,-1,u)
            z = lift + slope*u + arch
            thickness = (.067 if WOMAN else .103)*(1-.43*u)*(1-x*x)**.34
            pts.append((x,z+thickness,z-thickness))
        return pts
    return shape


def mouth(layer):
    # Width, aperture, upturn, asymmetry. All five layers use the same
    # columns so the tooth line stays inside the lips during speech.
    def shape(key):
        width, gap, curve, tilt = {
            'smile':(1.055,.27,.23,.081), 'laugh':(1.18,.68,.295,.035),
            'wavy':(.93,.16,-.10,-.09), 'pout':(.65,.025,-.04,.16),
            'frown':(.96,.04,-.22,0), 'mouthO':(.52,.86,.02,0),
            'aa':(.88,.74,.1,0), 'ih':(.94,.22,.06,0), 'ee':(1,.33,.16,0),
            'oh':(.63,.62,.04,0), 'ou':(.44,.45,0,0)
        }.get(key,(1,.045,.115,.063))
        pts = []
        for x in xs():
            q = 1-x*x
            lip = (.175 if WOMAN else .083)*q**.72
            top = curve*x*x + tilt*x + gap*.19*q
            bot = top - gap*q**.68
            edge = min(.16,gap*.57)*q if key in ('smile','laugh','ih','ee','wavy','aa') else 0
            low = .17*q*q if key in ('laugh','aa') else 0
            t,b = {'mouth':(top,bot), 'teeth':(top,top-edge),
                   'lips':(top+lip*(.65+.26*math.sin(abs(x)*6)),top),
                   'lowerLip':(bot,bot-lip), 'tongue':(bot+low,bot)}[layer]
            pts.append((x*width,t,b))
        return pts
    return shape


class SculptFace(Face):
    """Project a convex eyeball into each socket. The eye layers share
    the same analytic surface even when the gaze and lids move."""
    def __init__(self,head):
        super().__init__(head)
        self.uv = []

    def on(self,x,z,lift):
        p = super().on(x,z,lift)
        if self.layer in ('eye','sclera','iris','pupil','eyeShine','lid'):
            u = (abs(x)-.053)/.036
            v = (z-1.486)/.036
            # The side of the eye follows the curve of the cheekbone.
            p.y = min(p.y,-.138 + .013*u + .014*u*u + .016*v*v - lift)
            p.x,p.z = x,z
        return p

    def patch(self,name,fn,x,z,width,lift,keys,rows=4):
        self.layer = name
        start = len(self.basis)
        self.strip(mat(name,'#ffffff'),base.COLS,fn,x/1000,HEAD_C.z+z/1000,
                   width/1000,lift/1000,keys,rows)
        bulge = {'brow':.004,'lips':.003,'lowerLip':.004,'eye':.001}.get(name,0)
        for i in range(base.COLS*rows):
            u,v = (i//rows)/(base.COLS-1), (i%rows)/(rows-1)
            self.uv.append((u,v))
            offset = bulge*math.sin(math.pi*v)*math.sin(math.pi*u)
            self.basis[start+i].y -= offset
            for k in keys:
                self.keys[k][start][i].y -= offset

    def build(self):
        ob = super().build()
        uv = ob.data.uv_layers.new()
        for loop in ob.data.loops:
            uv.data[loop.index].uv = self.uv[loop.vertex_index]
        return ob


def make_face(head):
    f = SculptFace(head)
    for side in (1,-1):
        for name,fn,lift in [
            ('sclera',eye_layer(side),1.7),
            ('iris',eye_layer(side,.447 if WOMAN else .398),2.6),
            ('pupil',eye_layer(side,.244),3.3),
            ('eyeShine',eye_layer(side,.059,-.112,.097),4.1),
            ('eye',lash(side),4.6), ('lid',lash(side,True),3.6)]:
            f.patch(name,fn,side*53,-14,34,lift,base.FACE_KEYS_EYE,6)
        if WOMAN:
            for i in range(3):
                def flick(key):
                    pts = []
                    for t in xs():
                        u = (1+t)*.5
                        x = .61+.12*i
                        a = lids(side,key,x)[0]
                        pts.append((side*(x+.13*u),a+.18*u+.05*(1-u),a+.18*u-.05*(1-u)))
                    return pts
                f.patch('eye',flick,side*53,-14,34,4.9,base.FACE_KEYS_EYE,2)
        f.patch('brow',eyebrow(side),side*55,15,41,2.6,base.FACE_KEYS_BROW)
        f.patch('blush',base.blush_fn,side*77,-50,24,1.3,['blush'])
    for name in ('mouth','teeth','tongue','lips','lowerLip'):
        f.patch(name,mouth(name),0,-92,37 if WOMAN else 41,
              1.6 if name=='mouth' else 2.5,base.FACE_KEYS_MOUTH,5)
    f.patch('sweat',base.sweat_fn,108,32,12,3,['sweat'])
    return f.build()


def lock(hair, points, depth=.64):
    # Each clump sweeps from the part to a tapered tip. A shallow double
    # groove breaks the highlight along the length of the carved strand.
    verts, faces = [], []
    path = list(sample(list(map(Vector,points)),5))
    seg = 12
    for i,p in enumerate(path):
        tangent = (path[min(i+1,len(path)-1)] - path[max(i-1,0)]).xyz.normalized()
        # Parallel transport the section so the ridges follow the curl.
        if i == 0:
            across = tangent.cross(Vector((0,-1,0))).normalized()
        else:
            across = (across - tangent * across.dot(tangent)).normalized()
        front = across.cross(tangent)
        for j in range(seg):
            a = j*math.tau/seg
            r = max(1,p.w)*(1+.035*math.cos(5*a))
            v = p.xyz + r*(across*math.cos(a)+front*depth*math.sin(a))
            verts.append(HEAD_C + v/1000)
            if i:
                k = i*seg + j
                m = i*seg + (j+1)%seg
                faces.append((k-seg,k,m,m-seg))
    faces += [tuple(range(seg)),tuple(reversed(range(len(verts)-seg,len(verts))))]
    ob = mesh_object('wave',verts,faces,hair)
    uv = ob.data.uv_layers.new()
    for loop in ob.data.loops:
        i,j = divmod(loop.vertex_index,seg)
        uv.data[loop.index].uv = (j/seg, i/(len(path)-1))
    return ob


def bob_sweep(hair):
    """Continuous layers tucked behind one ear, turning inward at the jaw.
    Each row is a partial ellipse from one temple around to the other.
    The strand coordinates follow the changing direction of the hair."""
    # Height, width and depth from the skull centre, opening at the temples.
    profile = [
        (168, 26, 47, 20), (181, 57, 79, 20), (154, 102, 126, 26),
        (112, 137, 155, 36), (62, 153, 169, 47), (5, 158, 174, 55),
        (-67, 165, 172, 58), (-119, 157, 159, 57), (-151, 133, 141, 53),
        (-162, 103, 117, 52), (-156, 76, 91, 57), (-139, 70, 79, 67),
        (-81, 98, 104, 73), (13, 111, 113, 68), (97, 87, 92, 57), (143, 22, 40, 30)]
    rings = list(sample(list(map(Vector, profile)), 3))
    verts, faces, coords = [], [], []
    steps = 112
    for i, (z, rx, ry, left) in enumerate(rings):
        tuck = smoothstep(140, -6, z) * smoothstep(-180, -44, z)
        right = left + 46*tuck
        root = smoothstep(96, 178, z)
        tip = smoothstep(-70, -158, z)
        for j in range(steps+1):
            u = j / steps
            a = math.radians(right + (360-right-left)*u)
            flow = 2*math.pi*(u + .011*math.sin(8*u+z*.022))
            wave = math.sin(14*flow) + .54*math.cos(21*flow) + .26*math.sin(37*flow)
            ridge = (1.6 + tip*1.7) * wave
            edge = max(0, 1-min(j, steps-j)/3)**2
            radius = ridge - 10*edge
            # Sweep over the far ear without the helix breaking through.
            cover = 13*tuck*smoothstep(.72, 1., -math.sin(a))
            x = (rx+radius+cover)*math.sin(a) - 17*root
            y = -(ry+radius)*math.cos(a) + 10*tip - 6*root
            h = z + tip * (wave*4 - 8*math.cos(3*a)) - root*7*math.cos(a)
            verts.append(HEAD_C + Vector((x,y,h))/1000)
            coords.append((5*flow/math.tau, i/len(rings)))
            k = len(verts)-1
            if i and j:
                faces.append((k-steps-2,k-1,k,k-steps-1))
        if i:
            for j in (0, steps):
                k = i*(steps+1)+j
                m = (len(rings)-1-i)*(steps+1)+j
                if i <= len(rings)//2:
                    quad = (k-steps-1,m+steps+1,m,k)
                    faces.append(quad if j == 0 else quad[::-1])
    ob = mesh_object('bob', verts, faces, hair)
    uv = ob.data.uv_layers.new()
    for loop in ob.data.loops:
        uv.data[loop.index].uv = coords[loop.vertex_index]
    return ob


def cropped_hair(hair):
    """Low tapered sides. The pixie sweeps diagonally across the brow,
    the slick back lifts at the hairline and runs straight to the nape."""
    def outline(n):
        side = smoothstep(.67, .04, n.y)
        temple = .12 - .28*smoothstep(.13, .44, -n.y)
        forehead = .53 - .09*(1-abs(n.x)) if not WOMAN else .42
        return base.hairline_mix(n, forehead, -.66 + (.66+temple)*side, .31, .65)

    def thickness(n):
        return .006 + .009*max(0,n.z) + .004*max(0,n.y)

    cap = base.hair_shell('crop', hair, outline, thickness, seg=112, rings=72)
    # Soften the stepped edge of the sampled hairline around the ears.
    bm = bmesh.new()
    bm.from_mesh(cap.data)
    for _ in range(4):
        bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=.6, use_axis_x=True,
                              use_axis_y=True, use_axis_z=True)
    bm.to_mesh(cap.data)
    bm.free()
    paths = []
    for i in range(-5, 6):
        u = i/5
        c = math.sqrt(1-.73*u*u)
        if WOMAN:
            paths.append([(64+35*u,-56,140-34*u,4), (88*u,-60,181*c**.65,19),
                          (117*u,25,182*c,21),(112*u,122*c,121*c,22),
                          (101*u,155*c,40,17),(90*u,137*c,-51,10),(77*u,90*c,-89,1)])
        else:
            paths.append([(106*u,-123*c,69-24*abs(u),5),(110*u,-134*c,115*c,17),
                          (123*u,-82*c,177*c,22),(125*u,9,194*c,21),
                          (119*u,113*c,142*c,24),(104*u,165*c,48,21),
                          (99*u,137*c,-39,13),(77*u,92*c,-81,1)])
    if WOMAN:
        for i in range(6):
            # Stagger the tips of the fringe and follow the curvature of the temple.
            paths.append([(63,-74,140,5),(15+i*10,-115,148-i*10,15),
                          (-56+i*16,-138,111-i*9,19-i),
                          (-105+i*19,-114-i*9,64-i*6,12-i),
                          (-133+i*21,-61-i*17,11+6*i,1)])
        paths += [[(55,-84,144,5),(88,-111,102,19),(115,-97,57,17),(119,-78,-19,1)],
                  [(56,-82,132,3),(72,-134,87,10),(82,-132,53,6),(104,-112,24,1)],
                  [(26,-115,117,4),(11,-155,72,9),(-22,-154,38,5),(-61,-138,27,1)]]
    for sign in (-1,1):
        for i in range(3):
            paths.append([(79*sign,-94,113-20*i,4),(123*sign,-67,96-24*i,16),
                          (143*sign,-7,81-25*i,14),(134*sign,69,51-24*i,12),
                          (107*sign,104,19-26*i,1)])
    # Comb the outer strands along the lower skull. Sink the tapered
    # tips into the hairline before they reach the neck.
    for path in paths:
        for i,(x,y,z,r) in enumerate(path):
            if y < 52:
                continue
            n = Vector((x,y,z)).normalized()
            rim = (base.head_radius(n) + thickness(n))*1000
            fade = smoothstep(outline(n), outline(n)+.26, n.z)
            v = n * (rim - 9 + fade*(9+.12*r))
            path[i] = (*v,r)
    return join([cap] + [lock(hair,p,.54) for p in paths], 'Hair_pixie' if WOMAN else 'Hair_slick')


def flowing_hair(hair):
    """A centre-parted wolf cut with turned-out layers, or longer
    S-waves and a fine fringe. Keep the lengths when wearing a hat."""
    style = 'waves' if WOMAN else 'wolf'
    def hairline(n):
        return base.hairline_mix(n, .53 - .22*n.x*n.x + .025*math.sin(n.x*9), -.52)

    scalp = base.hair_shell('scalp', hair, hairline, .012)
    # A continuous back layer covers the skull and falls behind the shoulders.
    back = bob_sweep(hair)
    for v in back.data.vertices:
        x,y,z = (v.co-HEAD_C)*1000
        fall = smoothstep(30,-154,z)
        curl = math.sin(z*.065 + x*.01) if WOMAN else 0
        x *= 1 + fall*(.16 + .09*curl if WOMAN else .04)
        y += fall*((86 if WOMAN else 53) + 13*curl) + 17*math.sin(x*.019)*fall
        # Taper unevenly into the collar, breaking up the edge at the nape.
        tip = smoothstep(-88,-157,z)
        z -= fall*(171 if WOMAN else 51)
        z += tip*(14*math.sin(x*.105) + 23*abs(x/166) - 18)
        v.co = HEAD_C + Vector((x,y,z))*.001
    lower = [scalp, back]
    fringe = []
    for side in (-1,1):
        # Part the hair to either side of the forehead.
        for i in range(4):
            fringe.append([(3*side,-39+i*24,165,7),(57*side,-93+i*28,164,21),
                           (114*side,-113+i*34,113,24),(142*side,-69+i*35,46,19),
                           (144*side,-34+i*35,-21,13),(132*side,8+i*32,-67,1)])
        if WOMAN:
            for i in range(3):
                y = -95+i*38
                lower.append(lock(hair,[(side*83,-78,116,6),(side*128,y,58,21),
                    (side*152,y-4,-38,23),(side*133,y-5,-118,20),
                    (side*157,y-19,-194,22),(side*130,y-22,-270,16),
                    (side*141,y-14,-321+i*18,8),(side*154,y+7,-341+i*18,1)]))
            lower.append(lock(hair,[(side*117,-82,67,4),(side*119,-109,10,10),
                (side*129,-118,-46,7),(side*111,-123,-107,5),(side*123,-103,-150,1)]))
        else:
            fringe += [[(side*3,-93,128,4),(side*27,-141,115,23),(side*72,-150,75,21),
                        (side*113,-121,47,13),(side*126,-93,-28,1)],
                       [(side*5,-120,114,2),(side*15,-155,86,9),(side*38,-158,50,6),
                        (side*70,-139,22+side*10,1)]]
            for i in range(4):
                y = -46+i*39
                end = -119-i*32
                lower.append(lock(hair,[(side*116,y,79,5),(side*145,y,22,21),
                    (side*147,y+4,-41,25),(side*130,y+11,end+32,20),
                    (side*144,y+13,end,14),(side*(177-i*5),y+8,end-9,1)]))
            lower.append(lock(hair,[(side*96,-93,78,4),(side*120,-95,25,12),
                (side*122,-83,-34,11),(side*108,-63,-85,5),(side*121,-42,-104,1)]))
    if WOMAN:
        # A broken fringe with a soft part just left of centre.
        for x,tip,z,width in [(-88,-110,6,17),(-70,-91,24,14),(-53,-80,37,18),
                              (-40,-64,32,10),(-25,-38,43,9),(-14,11,31,15),
                              (7,32,38,18),(24,41,29,10),(41,68,32,17),
                              (61,85,39,17),(79,99,25,16),(93,117,-3,15)]:
            c = math.sqrt(1-(x/151)**2)
            t = math.sqrt(1-(tip/155)**2)
            fringe.append([(x*.35-14,-67,151,3),(x*.68-10,-117*c,131,width),
                           (x,-151*c,83,width),(.64*x+.36*tip,-149*c,z+20,width*.77),
                           (tip,-145*t,z,1)])
    base_layer = join(lower, 'layers')
    tucked = base_layer.copy()
    tucked.data = base_layer.data.copy()
    tucked.name = 'Hair_tucked_'+style
    bpy.context.scene.collection.objects.link(tucked)
    tuck_hair(tucked)
    full = join([base_layer] + [lock(hair,p) for p in fringe], 'Hair_'+style)
    return {style: full, 'tucked_'+style: tucked}


def make_hair():
    hair = mat('hair','#2b2320')
    styles = base.make_hair()
    # Keep the bob's scalp layer inside the swept outer surface.
    bpy.data.objects.remove(styles['bob'])
    def part(n):
        front = .45 + .055*math.cos(n.x*5)
        # Raise the hairline above the visible ear on the tucked side.
        temple = smoothstep(.64, .9, n.x) * smoothstep(.32, .02, n.y)
        return base.hairline_mix(n, front, -.44 + .59*temple, .15, .67)
    styles['bob'] = base.hair_shell('Hair_bob', hair, part, .009)
    tucked = {}
    # Keep the close-fitting cap at the roots and under hats. Add a
    # separate swept silhouette for each family of haircuts.
    waves = [
        [(43,-69,154,8),(3,-103,157,34),(-67,-107,129,42),(-121,-86,78,32),(-158,-28,57,1)],
        [(42,-87,137,6),(4,-128,121,31),(-43,-143,86,25),(-98,-121,68,16),(-132,-86,82,1)],
        [(31,-104,127,5),(8,-135,106,16),(-4,-150,73,13),(-31,-151,36,1)],
        [(24,-85,153,7),(77,-108,136,34),(119,-94,92,31),(136,-58,42,20),(131,-42,-21,1)],
        [(36,-95,135,4),(57,-128,102,20),(94,-132,78,13),(121,-103,63,1)],
        [(-80,-75,97,6),(-122,-84,64,29),(-141,-47,36,19),(-128,-44,-14,1)],
    ]
    waves += [
        [(46,-86,145,6),(4,-113,165,17),(-64,-116,154,18),(-127,-73,113,1)],
        [(28,-115,108,5),(-18,-149,103,13),(-72,-141,82,9),(-113,-118,86,1)],
        [(69,-55,133,5),(112,-89,124,20),(145,-59,80,17),(163,-21,65,1)],
        [(-68,-77,126,6),(-112,-98,101,22),(-142,-76,70,18),(-164,-36,65,1)],
    ]
    # Evoke sculpted waves rather than a helmet. Several layers of
    # swept locks turn around the temples and curl away at the tips.
    waves += [
        [(35,-77,136,10),(3,-126,151,28),(-35,-151,115,34),(-86,-143,84,18),(-126,-118,104,1)],
        [(30,-84,126,5),(6,-148,124,17),(-11,-162,87,15),(-14,-162,54,10),(-26,-160,36,1)],
        [(48,-57,157,11),(10,-73,187,28),(-72,-58,182,29),(-114,-47,159,18),(-143,-31,163,1)],
        [(31,-43,167,12),(81,-45,174,22),(125,-56,143,26),(161,-43,78,1)],
        [(27,-76,146,8),(80,-124,145,23),(113,-113,92,17),(148,-99,79,1)],
        [(34,-55,160,8),(54,-128,134,18),(57,-148,85,11),(77,-148,39,1)]]
    for s in (-1,1):
        for i in range(4):
            y = i*41-97
            waves.append([(s*43,y+18,134,8),(s*99,y,136-i*3,27),
                          (s*140,y+24,92-i*8,27),(s*149,y+65,54-i*14,20),
                          (s*135,y+109,57-i*15,1)])
        for i in range(3):
            waves.append([(s*85,15,118-43*i,15),(s*133,49,84-46*i,28),
                          (s*114,103,53-46*i,31),(s*70,146,38-46*i,21),(s*51,143,35-46*i,1)])
    # Flatten the part into the waves with a few tapered strands crossing
    # the gaps between the larger sections.
    waves += [
        [(31,-71,148,3),(7,-134,132,8),(-36,-164,96,7),(-80,-152,80,4),(-113,-131,94,1)],
        [(46,-80,153,2),(52,-118,137,8),(42,-160,98,6),(56,-160,52,1)],
        [(-43,-80,154,3),(-84,-117,137,10),(-126,-101,103,7),(-150,-72,97,1)],
        [(27,-78,149,2),(24,-125,123,8),(0,-158,94,6),(-7,-162,58,1)]]
    crown = []
    for i in range(-4,5):
        x = i*29
        c = math.sqrt(1-(x/156)**2)
        crown.append([(x*.47,-29,165,6),(x*.68,33,184*c**.48,26),
                      (x,110*c,149*c,35),(x+13,163*c,81*c,32),
                      (x+22,174*c,40+8*i,24),(x+56,155*c,8+i*8,1)])
        crown.append([(x*.94,120*c,75,9),(x-11,161*c,15,30),
                      (x-7,153*c,-30+5*i,27),(x*.9+11,121*c,-74,15),
                      (x*.84+23,89*c,-99+abs(i)*6,1)])
    # A shallow side part. Sweep the wide sections over the crown and
    # let just a few fine pieces fall across the forehead.
    fringe = [
        [(-41,-63,157,3),(-3,-100,148,19),(64,-124,111,15),(111,-100,74,12),(124,-83,36,1)],
        [(-43,-83,147,3),(-22,-125,117,10),(11,-149,77,6),(59,-142,46,3),(88,-121,42,1)],
        [(-44,-86,142,2),(-39,-128,111,5),(-23,-152,68,3),(-6,-152,39,2),(10,-146,28,1)],
        [(-38,-98,129,3),(-26,-138,95,6),(-4,-151,60,4),(22,-148,34,1)],
        [(-43,-84,140,2),(-69,-117,110,16),(-102,-117,62,12),(-121,-94,7,7),(-117,-87,-55,1)],
        [(-43,-86,143,3),(-55,-133,95,6),(-73,-139,58,4),(-97,-119,26,1)],
        [(-46,-55,158,6),(-91,-87,132,14),(-124,-79,89,16),(-143,-58,18,6),(-132,-69,-44,1)],
        [(-39,-76,147,3),(3,-121,128,15),(50,-141,85,13),(96,-122,61,7),(122,-87,42,1)],
        [(-38,-86,140,1),(-1,-143,97,5),(41,-151,61,3),(89,-126,40,1)],
    ]
    for style,cap in styles.items():
        if style=='buzz':
            continue
        paths = []
        if style in ('short','side','spiky'):
            for path in waves + crown:
                if style=='side':
                    path = [(-x,y-7,z-6,r*.92) for x,y,z,r in path]
                if style=='spiky':
                    path = [(x*1.08,y,z+max(0,z-65)*.24,r) for x,y,z,r in path]
                # Keep the height over the part, taper the outer silhouette.
                paths.append([(x*.98, y*.98, z-.15*max(0,z-115), r*.8)
                              for x,y,z,r in path])
        elif style == 'bob':
            paths += [path[:] for path in fringe]
            # Fine flyaways break up the silhouette at the temple and hem.
            paths += [
                [(-70,-80,122,3),(-124,-92,70,8),(-142,-94,6,6),(-141,-92,-66,5),(-121,-108,-117,1)],
                [(-111,-64,101,4),(-151,-59,32,6),(-165,-43,-41,4),(-157,-52,-100,1)],
                [(-147,-41,-77,3),(-130,-70,-124,8),(-109,-81,-149,5),(-78,-85,-155,1)],
                [(104,-101,84,2),(119,-89,48,9),(119,-81,12,5),(114,-83,-25,1)],
                [(142,42,-81,3),(132,11,-122,11),(105,-23,-154,8),(72,-43,-146,1)]]
        elif style == 'long':
            paths += [path[:] for path in fringe]
            for i in range(-3,4):
                x = i*34
                k = math.sqrt(1-(x/156)**2)
                paths.append([(-32,-45,162,4),(x*.6,54,166*k**.5,24),
                              (x,131*k,112,37),(x,162*k,6,36),
                              (x*1.13,151*k,-253,33),
                              (x*.88,86,-303,1)])
            tip = -264
            for side in (-1,1):
                for j in range(4):
                    paths.append([(-29,-58+j*32,164,7),(side*72,-88+j*40,150,25),
                        (side*(135+j*2),-77+j*45,71,22),(side*(144+j*4),-45+j*44,tip*.21,22),
                        (side*(143+j*3),-33+j*40,tip*.68,20),
                        (side*113,-57+j*40,tip*.93,14),(side*73,-82+j*34,tip*.88,1)])
            paths += [[(-33,-91,152,7),(-109,-113,94,15),(-132,-78,8,12),
                       (-141,-81,-71,9),(-119,-107,-131,6),(-91,-119,-135,1)],
                      [(-24,-78,165,6),(-103,-104,135,12),(-145,-72,50,6),
                       (-158,-63,-41,4),(-152,-84,-96,1)]]
            # A full underlayer of hair behind the ears, curling in
            # below the jaw. It fills the space between individual locks.
            paths += [[(s*90,31,92,20),(s*120,43,18,38),(s*111,39,tip*.65,43),
                       (s*91,40,tip*.87,40),(s*39,28,tip*.99,1)] for s in (-1,1)]
            paths.append([(0,83,48,60),(0,106,-23,115),(0,105,tip*.65,121),
                          (0,88,tip*.9,94),(0,62,tip,3)])
            for s in (-1,1):
                paths += [
                    [(s*63,-63,139,8),(s*126,-61,96,32),(s*138,-25,8,20),
                     (s*141,-11,tip*.62,21),(s*104,-64,tip*.92,14),(s*49,-81,tip*.91,1)],
                    [(s*119,-26,85,10),(s*141,22,0,22),(s*138,28,tip*.63,24),
                     (s*127,13,tip*.94,17),(s*89,3,tip*1.06,1)],
                    [(s*90,-95,92,4),(s*115,-101,51,17),(s*117,-94,-10,9),(s*108,-91,-66,1)]]
        else:
            for s in (-1,1):
                paths.append([(s*38,-86,133,4),(s*90,-104,94,19),
                              (s*120,-81,36,12),(s*112,-81,-31,1)])
        if style == 'long':
            for v in cap.data.vertices:
                # Open up the hairline beneath the swept bangs.
                if v.co.y < -.07 and v.co.z > 1.50:
                    v.co.z += .023 * smoothstep(-.07,-.14,v.co.y) * smoothstep(1.61,1.56,v.co.z)
                if v.co.z < 1.49 and v.co.y < .05:
                    v.co.y += .081*smoothstep(1.49,1.427,v.co.z)
            for v in cap.data.vertices:
                if v.co.x > .096 and v.co.z < 1.51:
                    v.co.y += .066*smoothstep(1.51,1.47,v.co.z)
            for path in paths:
                for i,(x,y,z,r) in enumerate(path):
                    if x > 100 and z < 45 and y < 48:
                        path[i] = (x,max(y, 23*smoothstep(-142,-50,z)),z,r)
        for v in cap.data.vertices:
            n = v.co-HEAD_C
            # Keep the hairline, taper at the nape, and follow the skull.
            if n.y > 0:
                v.co.z -= .049*smoothstep(.02,.095,n.y)*smoothstep(.04,-.045,n.z)
        # Tuck the upper locks under a hat without shortening the bob
        # or losing the ponytail. Short cuts share the buzz underlayer.
        if style in ('bob','long','ponytail'):
            if style == 'ponytail':
                # Tie below the band so the tail doesn't cross the crown.
                under = base.hair_shell('swept', hair, lambda n: base.hairline_mix(n, .42, -.5), .012)
                under = join([under,
                    ellipsoid('tie', (0,.154,1.477), (.032,.031,.027), hair, 16, 10),
                    ellipsoid('tail', (0,.177,1.375), (.044,.044,.118), hair, 20, 14,
                              shape=lambda n: 1 + .25*n.z)], 'Hair_tucked_ponytail')
            elif style == 'bob':
                scalp = cap.copy()
                scalp.data = cap.data.copy()
                bpy.context.scene.collection.objects.link(scalp)
                under = join([scalp, bob_sweep(hair)], 'Hair_tucked_bob')
            else:
                # Pull both side locks behind the ears.
                under = cap.copy()
                under.data = cap.data.copy()
                under.name = 'Hair_tucked_long'
                bpy.context.scene.collection.objects.link(under)
                for v in under.data.vertices:
                    q = v.co - HEAD_C
                    tuck = smoothstep(.095,.135,abs(q.x)) * smoothstep(.045,-.02,q.z)
                    v.co.y += .065*tuck*smoothstep(.04,-.03,q.y)
            tuck_hair(under)
            tucked['tucked_'+style] = under
        pieces = [cap]
        if style == 'bob':
            pieces.append(bob_sweep(hair))
        styles[style] = join(pieces + [lock(hair,p) for p in paths], 'Hair_'+style)
    styles['pixie' if WOMAN else 'slick'] = cropped_hair(hair)
    styles.update(flowing_hair(hair))
    return {**styles,**tucked}


def replace(parts, name, pieces):
    bpy.data.objects.remove(parts[name])
    parts[name] = join(pieces, name)


# Internal radii at the band, in the same millimetres as the skull.
BAND_X = 141 if WOMAN else 147
BAND_Y = 155


def band_height(front):
    # Sit just above the ears, rise over the brows, dip at the nape.
    return 26 + 22*front + 9*front*front


def tuck_hair(ob):
    """Gather the loose styles into the same oval as the hat. The lower
    lengths stay free, including the ponytail below the back of the band."""
    for v in ob.data.vertices:
        x,y,z = (v.co - HEAD_C)*1000
        r = math.hypot(x/BAND_X, (y-4)/BAND_Y)
        if r < .001:
            continue
        front = (4-y)/(BAND_Y*r)
        h = z - band_height(front)
        gather = smoothstep(-40 + 17*abs(x/BAND_X), -3, h)
        limit = .975 - .34*smoothstep(20,150,h)
        k = 1 - gather * max(0, 1-limit/r)
        v.co = HEAD_C + Vector((x*k, 4+(y-4)*k, z-35*smoothstep(68,180,z)))*.001


def hat_crown(accent, beanie=False):
    # Radius relative to the band, height above the temples. Turn the
    # lower edge under so the lining meets the hair at every viewing angle.
    if beanie:
        profile = [(.79,3),(.99,0),(1.045,2),(1.06,7),(1.056,38),
                   (1.04,44),(1.01,46),(.987,44),(.985,49),(.96,74),
                   (.9,98),(.79,122),(.66,140),(.48,155),(.28,164),(.10,168)]
    else:
        profile = [(.79,3),(.97,0),(1,1),(1.01,5),(1.01,11),(1,13),
                   (1.01,16),(1.008,42),(.965,72),(.88,98),(.75,121),
                   (.58,140),(.38,154),(.19,161),(.05,163)]
    seg = 144 if beanie else 96
    verts, faces = [], []
    for i,(r,h) in enumerate(profile):
        for j in range(seg):
            a = math.tau*j/seg
            front = math.cos(a)
            z = 26 + h + (band_height(front)-26)*(1-smoothstep(5,158,h))
            # Knit ribs on the folded cuff, six subtle seams on the cap.
            if beanie:
                ridge = .95*math.cos(36*a) if 7 <= h <= 38 else 0
            else:
                ridge = -1.9*r if h >= 16 and j % 16 == 0 else 0
            x = (r*BAND_X + ridge)*math.sin(a)
            y = 4 - (r*BAND_Y + ridge)*front
            verts.append(HEAD_C + Vector((x,y,z))*.001)
            if i:
                v = i*seg + j
                w = i*seg + (j+1)%seg
                faces.append((v-seg,w-seg,w,v))
    faces.append(tuple(range(len(verts)-seg, len(verts))))
    return mesh_object('crown',verts,faces,accent)


def cap_bill():
    """Cambered visor with a rounded front edge, rooted in the front band."""
    verts, faces = [], []
    steps = 40
    # Cross section from the underside through the rolled edge to the top.
    profile = [(0,-4),(.66,-4),(.98,-4),(1,-2),(1,2),(.98,4),(.66,4),(0,4)]
    stride = len(profile)
    for i in range(steps+1):
        u = 2*i/steps-1
        x = BAND_X*.80*u
        front = math.sqrt(1-(x/BAND_X)**2)
        root = 4 - BAND_Y*front + 7
        edge = -143 - 97*math.sqrt(1-u*u)
        for j,(t,dz) in enumerate(profile):
            y = root + (edge-root)*t
            z = band_height(front) + 13 - 3*u*u - t*(23-6*u*u) + dz
            verts.append(HEAD_C + Vector((x,y,z))*.001)
            if i:
                v = i*stride + j
                w = i*stride + (j+1)%stride
                faces.append((v-stride,v,w,w-stride))
    faces.append(tuple(range(stride)))
    faces.append(tuple(reversed(range(len(verts)-stride,len(verts)))))
    visor = mesh_object('visor',verts,faces,mat('visor','#ce951b'))
    # Keep the thin rolled edge separate from the shading of the two faces.
    for face in visor.data.polygons:
        face.use_smooth = face.index % stride in (0, 1, 5, 6)
    return visor


def fit_extras(extras):
    accent = mat('accent','#f0b429')
    replace(extras,'Hat_cap',[hat_crown(accent), cap_bill(),
        ellipsoid('button',HEAD_C+Vector((0,.004,.189)),(.012,.012,.006),accent,16,8)])
    replace(extras,'Hat_beanie',[hat_crown(accent,beanie=True),
        ellipsoid('pom',HEAD_C+Vector((0,.008,.205)),(.026,.026,.025),accent,16,12)])
    if WOMAN:
        hoops = []
        for side in (-1,1):
            ring = [(side*(141+11*math.cos(a)), -48 + 7*math.cos(a),
                     -73 + 16*math.sin(a),3.6) for a in (i*math.tau/16 for i in range(17))]
            hoops.append(lock(mat('gold','#e4a746'),ring,.95))
        extras['Hoops'] = join(hoops, 'Hoops')
    for kind in ('round','square'):
        for v in extras['Glasses_'+kind].data.vertices:
            # Wrap the temples around the skull and meet the bridge.
            x = abs(v.co.x)
            if x < .017:
                v.co.x *= 1.65
                v.co.y -= .01
            else:
                v.co.x *= 1.13
                v.co.y += (x-.055)*.43 - .008
                if x > .093:
                    v.co.y -= .014
                if v.co.y > -.146 and x > .093:
                    v.co.x *= 1 + .29*smoothstep(-.146,-.04,v.co.y)


def tailor(clothes):
    # Taper the collar points toward the chest instead of floating
    # rectangular tabs in front of the neck.
    for v in clothes['Collar'].data.vertices:
        p = v.co
        u = (abs(p.x)-.048)/.038
        p.z -= .035*(1-smoothstep(1.287,1.323,p.z))*(1-.8*u*u)
        p.y -= .026*smoothstep(1.315,1.26,p.z)
    for v in clothes['Lapels'].data.vertices:
        p = v.co
        p.x *= .80 + (p.z-1.12)*2.7
        p.y += .014
        p.z += .032
    # Round toe, higher ankle, contrasting outsole.
    shoes = mat('shoes','#3a3330')
    sole = mat('sole','#32251e')
    pieces = []
    for x in (-.1,.1):
        pieces += [base.rounded_box('sole',(x,-.033,.02),(.113,.225,.04),sole,.49),
                   base.rounded_box('upper',(x,-.033,.058),(.112,.225,.09),shoes,.47),
                   ellipsoid('heel',(x,.008,.085),(.055,.066,.058),shoes,16,10)]
    replace(clothes,'Shoes',pieces)


def hands(fem):
    # A cupped palm, thumb and four individually tapered fingers.
    verts,faces = [],[]
    for side in (-1,1):
        _,_,wrist,tip = base.arm_points(side)
        down = (tip-wrist).normalized()
        inward = Vector((down.z*side,0,-down.x*side))
        def point(z,y,curl=0):
            return wrist + (down*z+Vector((0,y,0))+inward*curl)*(1-fem*.09)
        def add(ctrl):
            vs,fs = base.tube(ctrl,seg=9,sub=2,cap0=.6,cap1=.82)
            n = len(verts)
            faces.extend(tuple(n+k for k in f) for f in fs)
            verts.extend(vs)
        add([(point(-.01,0),.023,.025),(point(.035,0),.025,.037),
             (point(.068,0),.019,.039),(point(.079,0),.016,.032)])
        for i,length in enumerate([.144,.153,.148,.134]):
            y = (i-1.5)*.018
            add([(point(.067,y),.013,.010),(point(.107,y*1.05, .002),.010,.0095),
                 (point(length,y*1.1,.016+.003*i),.008,.008)])
        add([(point(.027,-.024),.015,.017),(point(.059,-.045,.012),.014,.013),
             (point(.088,-.049,.029),.010,.010)])
    return verts,faces


def backpack_for(name,body):
    # Fit a continuous loop over each shoulder, with a narrower return
    # strap below a brass adjuster. Use the build's chest and back depth.
    points = [v.co for v in body.data.vertices if 1.08<v.co.z<1.29 and abs(v.co.x)<.126]
    back = max(p.y for p in points)+.009
    front = min(p.y for p in points)-.031
    bag = mat('bag','#d29430')
    buckle = mat('button','#ca9743')
    parts = [base.rounded_box('bag',(0,back+.066,1.12),(.255,.142,.324),bag,.36),
             base.rounded_box('pocket',(0,back+.141,1.056),(.20,.047,.145),bag,.4),
             base.rounded_box('flap',(0,back+.167,1.099),(.196,.009,.047),bag,.4)]
    for side in (-1,1):
        path = [(back+.05,1.25,.105,.021),(back-.012,1.296,.11,.021),
                (.012,1.329,.116,.022),(-.064,1.309,.11,.022),
                (front+.016,1.25,.107,.022),(front,1.16,.112,.022),
                (front+.009,1.114,.119,.021),(front+.015,1.098,.12,.012),
                (-.085,1.029,.152,.012),(0.,1.01,.16,.012),(back+.032,1.026,.10,.012)]
        verts, faces = [], []
        samples = list(sample(list(map(Vector,path)),3))
        for i,(y,z,x,w) in enumerate(samples):
            delta = samples[min(i+1,len(samples)-1)] - samples[max(i-1,0)]
            outward = Vector((0,-delta.y,delta.x)).normalized()
            for k in range(8):
                a = k*math.tau/8
                dx = math.copysign(abs(math.cos(a))**.5,math.cos(a))*w
                verts.append(Vector((side*x+dx,y,z))+outward*.008*math.sin(a))
                if i:
                    v = i*8+k
                    m = i*8+(k+1)%8
                    faces.append((v-8,v,m,m-8))
        strap = mesh_object('strap',verts,faces,bag)
        parts.append(strap)
        parts.append(base.rounded_box('adjuster',(.119*side,front+.004,1.117),(.05,.02,.019),buckle,.34))
    return join(parts,name)


def garments(bid, body, proportions):
    """Surface-fit the front of an overshirt. Roll a separate sleeve
    over each arm, with a turned hem and room around the elbow."""
    top = mat('top','#2b3445')
    buttons = mat('button','#d4a369')
    q = {**base.BODY_BASE, **proportions}
    bvh = base.BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get())
    pieces, cuffs = [], []
    for side in (1,-1):
        def surface(x,z):
            hit = bvh.ray_cast(Vector((side*x,-.45,z)),Vector((0,1,0)))[0]
            return hit.y if hit else -.055

        def opening(z):
            return .042+.021*smoothstep(1.04,1.24,z)+.011*smoothstep(1.03,.87,z)

        verts, faces = [], []
        cols = 10
        for i in range(24):
            z = .875+i*.0178
            edge = opening(z)
            outer = (.119 if WOMAN else .148)*q['chest']
            for j in range(cols):
                t = j/(cols-1)
                x = edge + (outer-edge)*t
                y = surface(x,z)
                fold = .006*math.sin(54*z+11*t+side)*smoothstep(1.22,.94,z)
                y -= (.018 + fold + .004*math.cos(11*t)) * (1-smoothstep(.5,1,t))
                y += .017*smoothstep(1.245,1.286,z) + .009*smoothstep(.78,1,t)
                verts.append((x*side,y,z+.008*math.sin(t*3)*smoothstep(.95,.88,z)))
                if i and j:
                    k = i*cols+j
                    quad = (k-cols-1,k-cols,k,k-1)
                    faces.append(quad if side>0 else quad[::-1])
        panel = mesh_object('panel',verts,faces,top)
        solid = panel.modifiers.new('edge','SOLIDIFY')
        solid.thickness = .007
        pieces.append(base.bake(panel))
        if side==1:
            for z in (.918,.998,1.078,1.158,1.238):
                x = opening(z)+.012
                pieces.append(ellipsoid('stud',(x,surface(x,z)-.024,z),(.007,.004,.007),buttons,10,6))
        # Fold the collar out toward the shoulder.
        collar = [(side*.053,-.063,1.325),(side*.113,-.045,1.29),
                  (side*.104,surface(.104,1.23)-.027,1.222),
                  (side*.065,surface(.065,1.262)-.025,1.262)]
        flap = mesh_object('collar',collar,[(3,2,1,0) if side==1 else (0,1,2,3)],top)
        solid = flap.modifiers.new('fold','SOLIDIFY')
        solid.thickness = .007
        pieces.append(base.bake(flap))
        sh,el,_,_ = base.arm_points(side)
        along = (el-sh).normalized()
        scale = q['arm']*(.8 if WOMAN else 1.)
        def sleeve(profile):
            controls = [(sh+along*t,r*scale,r*scale) for t,r in profile]
            return mesh_object('sleeve',*base.tube(controls,seg=16,sub=2,cap0=.16,cap1=.05),top)
        pieces.append(sleeve([(-.019,.047),(.016,.071),(.10,.071),(.17,.062),
                              (.216,.069),(.24,.064),(.256,.073),(.281,.066),
                              (.286,.074),(.319,.071),(.327,.057)]))
        cuffs.append(sleeve([(.014,.042),(.068,.064),(.124,.062),(.134,.064),(.15,.063),(.155,.055)]))
    return [join(pieces,'Coat_'+bid), join(cuffs,'Cuffs_'+bid)]


def drape(skirt):
    # Both layers of the hem follow the same folds. The old tube was
    # wound inward, leaving slits along the silhouette.
    for v in skirt.data.vertices:
        p = v.co
        wave = math.cos(10*math.atan2(p.x,p.y)+p.z*1.8)
        amt = smoothstep(.9,.52,p.z)
        p.xy *= 1 + amt * (.04 + .049*wave)
        p.z += .006 * amt * wave
    skirt.data.flip_normals()


if __name__ == '__main__':
    if not base.GENDER:
        raise SystemExit('Specify --gender male or --gender female')
    base.HEAD_SCALE = 1
    if '--out' not in base.argv:
        base.OUT = os.path.join(base.ROOT, 'public', 'characters',
                                'pocket-woman.glb' if WOMAN else 'pocket-man.glb')
    # Give the clothes a little ease through the chest and waist.
    for _, proportions in base.BODY_TYPES[base.GENDER]:
        for key, weight in [('chest',1.07),('waist',1.08 if WOMAN else 1.16),
                            ('neck',.94 if WOMAN else 1.0), ('arm',1.07),('fore',1.04),('calf',1.06)]:
            proportions[key] = proportions.get(key,1)*weight
    base.main(sys.modules[__name__])
