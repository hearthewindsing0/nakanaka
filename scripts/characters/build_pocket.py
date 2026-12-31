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
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_base as base
import bpy
import bmesh
from build_base import (HEAD_C, WOMAN, Face, Vector, catmull, ellipsoid, join,
                        mat, mesh_object, smoothstep)


def sample(points, steps):
    for i in range(len(points) - 1):
        controls = [points[max(0, min(len(points)-1, i+j))] for j in (-1, 0, 1, 2)]
        for k in range(steps):
            yield catmull(*controls, k / steps)
    yield points[-1]


def make_head(skin):
    # Height, half-width, front and back. Bring the chin forward and
    # flatten the face across the eyes, leaving a full cranium at the back.
    # Leave a short chin plane before turning up into the jaw. The
    # angle of the mandible sits just forward of the ear in profile.
    jaw = [
        (-154,1,111,-110), (-151,16,122,-86), (-143,36,128,-35),
        (-126,60,131,8), (-106,81,134,39), (-81,100,137,76),
        (-55,121,140,111), (-32,127,141,135)
    ] if WOMAN else [
        (-166,1,119,-118), (-163,21,132,-87), (-156,41,136,-46),
        (-137,70,134,-4), (-114,92,133,29), (-98,102,134,55),
        (-86,106,135,75), (-64,114,136,109), (-33,124,140,134)]
    profile = jaw + [
        (0,131,140,148), (43,131,138,148), (89,124,122,133),
        (130,95,92,102), (161,52,48,59), (172,1,0,2)]
    seg = 128
    verts, faces = [], []
    for row, (z, width, front, back) in enumerate(sample(list(map(Vector, profile)), 7)):
        for i in range(seg):
            a = i * math.tau / seg
            x, c = width * math.sin(a), math.cos(a)
            y = (back-front)/2 - c*(back+front)/2
            if not WOMAN:
                # Carry the jaw corner forward of the ear, then taper into the neck.
                y -= 19*abs(math.sin(a))**6 * math.exp(-((z+86)/42)**2)
            if c > 0:
                def mound(cx, cz, w, h):
                    return math.exp(-((abs(x)-cx)/w)**2 - ((z-cz)/h)**2)
                plane = 10 if WOMAN else 10 - 6*smoothstep(-53,-119,z)
                y -= c * (plane * math.sin(a)**2 + (7 if WOMAN else 9)*mound(81,-42,40,24)
                          - 13*mound(51,-10,42,22) + 9*mound(50,16,49,17)
                          + 10*mound(0,-94,47,20) + 4*mound(0,-137 if WOMAN else -148,35,19)
                          - 2*mound(0,-118,29,12) - 4*mound(47 if WOMAN else 55,-85,10,11)
                          - 1.25*mound(80,-80,38,36) + 2*mound(7,-77,5,10))
                # Continuous bridge, tip and wings. The bridge recedes
                # into the brow so it also reads from a three-quarter view.
                y -= (13 if WOMAN else 26)*mound(0,-31,16,48)
                y -= (16 if WOMAN else 24)*mound(0,-55,14,14) + 12*mound(14,-60,10,9)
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
        # A cupped pinna with a rolled helix. Turn the opening outward
        # so the inner fold stays attached in a profile view.
        rings = [(.01,-23),(.54,-20),(.86,-12),(.98,-5),(1,2),(.94,9),(.82,13),
                 (.72,11),(.62,5),(.52,6),(.42,7),(.32,5),(.18,4),(.01,4)]
        vs, fs = [], []
        for i,(r,d) in enumerate(rings):
            for j in range(32):
                a = j*math.tau/32
                h = r*math.sin(a)
                u = r*math.cos(a)*(1+.19*h)
                x = 132+(21 if WOMAN else 25)*u+8*h+.57*d
                y = (-32 if WOMAN else -21)+17*u+6*h-d-5*math.exp(-((u+.45)/.25)**2-((h+.17)/.25)**2)
                vs.append(HEAD_C + Vector((s*x,y,39*h-23 if WOMAN else 44*h-21))/1000)
                if i:
                    k = i*32+j
                    m = i*32+(j+1)%32
                    quad = (k-32,m-32,m,k)
                    fs.append(quad if s>0 else quad[::-1])
        caps = [tuple(reversed(range(32))),tuple(range(len(vs)-32,len(vs)))]
        fs += caps if s > 0 else [cap[::-1] for cap in caps]
        ears.append(mesh_object('ear',vs,fs,skin))
    return join([head, *ears], 'HeadMesh')


def lids(side, shape, x):
    # Shared boundary for the whites, the moving iris and both lids.
    q = max(0, 1-x*x)
    tilt = (.132 if WOMAN else .069)*x*side
    if shape in ('blink','happy'):
        line = tilt + (.27 if shape == 'happy' else -.24)*q
        return line, line
    # A low, nearly straight upper lid and a curved lower rim leave
    # more of the iris under the lash line in the resting expression.
    upper = .432 if WOMAN else .348
    lower = .358 if WOMAN else .35
    if shape == 'wide':
        upper += .34
        lower += .14
    if shape == 'halfLid':
        upper = .052
    if shape == 'sadLid':
        upper = .28 - .28*x*side
    return tilt + upper*q**.71*(1-.25*x*side), tilt - lower*q**.94*(1+.14*x*side)


# Extra columns near the corners smooth the silhouettes at portrait scale.
def arc():
    return [math.sin(i*math.pi/24) for i in range(-12,13)]


def eye_layer(side, radius=0, dx=0, dz=0):
    def shape(key):
        gx, gy = base.EYE_LOOK.get(key, (0,0))
        pts = []
        for u in arc():
            x = u*radius + dx + gx*1.03 - side*.035 if radius else u
            t,b = lids(side,key,x)
            if radius:
                v = 1.13*radius*math.sqrt(1-u*u)
                mid = dz + gy - .014
                t,b = max(b,min(t,mid+v)), min(t,max(b,mid-v))
            pts.append((x,t,b))
        return pts
    return shape


def lash(side, lower=False):
    def shape(key):
        pts = []
        for u in arc():
            x = u
            if not lower:
                wing = .118 if WOMAN else .016
                x = u*(1+wing) + side*wing
            top,bot = lids(side,key,max(-1,min(1,x)))
            line = bot if lower else top + max(0, x*side-1)*.9
            t = (.014 if lower else .097 if WOMAN else .075)*(1-u*u)**.58
            if lower and key in ('blink','happy'):
                t = 0
            pts.append((x,line+t*(1.34+.68*x*side),line-t*.7))
        return pts
    return shape


def crease(side):
    def shape(key):
        pts = []
        for u in arc():
            x = .86*u
            top,_ = lids(side,key,x)
            q = 1-u*u
            line = top + .20*q**.6 + .047
            thickness = (.021 if key not in ('blink','happy') else .005)*q
            pts.append((x,line+thickness,line-thickness))
        return pts
    return shape


def eyebrow(side):
    def shape(key):
        # Keep the two brows slightly independent, especially in disbelief.
        lift, slope = {'browUp':(.47+side*.13,-.135),'browAngry':(-.16,.4),
                       'browWorried':(.1,-.41),'browDown':(-.26+side*.18,.13)
                       }.get(key,(side*.043,-.021 if WOMAN else .083))
        pts = []
        for x in arc():
            u = x*side
            # Keep the inner third broad, then taper past a high outer arch.
            arch = (.182 if WOMAN else .212)*(1-(u-.24)**2)
            tail = (.138 if WOMAN else .128)*smoothstep(.33,1,u)
            z = lift + slope*u + arch - tail + (.128 if WOMAN else .40)*smoothstep(-.51,-1,u)
            thickness = (.096 if WOMAN else .182)*(1-.32*u)*(1-x*x)**.48
            pts.append((x,z+thickness,z-thickness))
        return pts
    return shape


def mouth(layer):
    # Width, aperture, upturn, asymmetry. All five layers use the same
    # columns so the tooth line stays inside the lips during speech.
    def shape(key):
        width, gap, curve, tilt = {
            'smile':(1.056,.269,.175,.069), 'laugh':(1.13,.74,.27,.047),
            'wavy':(.93,.16,-.10,-.09), 'pout':(.65,.025,-.04,.16),
            'frown':(.96,.04,-.22,0), 'mouthO':(.52,.86,.02,0),
            'aa':(.88,.74,.1,0), 'ih':(.94,.22,.06,0), 'ee':(1,.33,.16,0),
            'oh':(.63,.62,.04,0), 'ou':(.44,.45,0,0)
        }.get(key,(1.096,.042,.25,.065 if WOMAN else -.069))
        pts = []
        for x in arc():
            q = 1-x*x
            lip = (.233 if WOMAN else .129)*q**1.13
            top = curve*(.77*x*x+.23*x**6) + tilt*x + gap*.24*q + .015*math.sin(6*abs(x))*q
            bot = top - gap*q**(.54 if key in ('mouthO','oh','ou') else .68)
            edge = min(.209,gap*.58)*q**.47*smoothstep(1,.78,abs(x)) if key in ('smile','laugh','ih','ee','wavy','aa') else 0
            low = .17*q*q if key in ('laugh','aa') else 0
            # Scallop the cutting edge of the incisors along the tooth seams.
            edge *= 1-.10*math.cos(3*math.pi*x)**12
            t,b = {'mouth':(top,bot), 'teeth':(top,top-edge),
                   'lips':(top+lip*(.61+.19*math.sin(abs(x)*6)),top),
                   'lowerLip':(bot,bot-lip-.018*math.sin(6*abs(x))*q), 'tongue':(bot+low,bot)}[layer]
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
            u = (abs(x)-.051)/.036
            v = (z-1.490)/.036
            # The side of the eye follows the curve of the cheekbone.
            p.y = min(p.y,-.135 + .016*u + .016*u*u + .016*v*v - lift)
            p.x,p.z = x,z
        return p

    def patch(self,name,fn,x,z,width,lift,keys,rows=4):
        self.layer = name
        start = len(self.basis)
        cols = len(fn('basis'))
        self.strip(mat(name,'#ffffff'),cols,fn,x/1000,HEAD_C.z+z/1000,
                   width/1000,lift/1000,keys,rows)
        bulge = {'brow':.005,'lips':.004,'lowerLip':.005,'eye':.001}.get(name,0)
        for i in range(cols*rows):
            u,v = (i//rows)/(cols-1), (i%rows)/(rows-1)
            # Teeth are shaded in the same x coordinates as their scalloped edge.
            self.uv.append(((1-math.cos(u*math.pi))*.5 if name == 'teeth' else u, v))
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
            ('iris',eye_layer(side,.481 if WOMAN else .427),2.6),
            ('pupil',eye_layer(side,.278 if WOMAN else .232),3.3),
            ('eyeShine',eye_layer(side,.067,.136,.108),4.1),
            ('eyeShine',eye_layer(side,.025,.221,.045),4.1),
            ('eye',lash(side),4.6), ('lid',lash(side,True),3.6),
            ('lid',crease(side),2.2)]:
            f.patch(name,fn,side*51,-10,34 if WOMAN else 33,lift,base.FACE_KEYS_EYE,6)
        if WOMAN:
            for i in range(5):
                def flick(key):
                    pts = []
                    for t in arc():
                        u = (1+t)*.5
                        x = .44+.108*i
                        a = lids(side,key,side*x)[0]
                        lift = a + (.18+.015*i)*u**1.45
                        pts.append((side*(x+.19*u),lift+.037*(1-u),lift-.037*(1-u)))
                    return pts
                f.patch('eye',flick,side*51,-10,34,4.9,base.FACE_KEYS_EYE,2)
        f.patch('brow',eyebrow(side),side*53,21 if WOMAN else 17,43,2.6,base.FACE_KEYS_BROW)
        f.patch('blush',base.blush_fn,side*77,-50,37,1.3,['blush'])
    for name in ('mouth','teeth','tongue','lips','lowerLip'):
        f.patch(name,mouth(name),0,-93 if WOMAN else -98,43 if WOMAN else 50,
              1.6 if name=='mouth' else 2.1,base.FACE_KEYS_MOUTH,5)
    f.patch('sweat',base.sweat_fn,108,32,12,3,['sweat'])
    return f.build()


def lock(hair, points, depth=.64, *, groom=None, fine=False):
    # U wraps around each section. Store the last segment across 1 so
    # interpolation follows the direction of the strand through the seam.
    verts, faces, uv = [], [], []
    def strand(frames, seg, thickness, fine=False):
        start = len(verts)
        # Negative U identifies the fine strands. Their circumference
        # still spans exactly one turn, even at the UV seam.
        u0 = -2 if fine else 0
        for i,(centre,across,front,width) in enumerate(frames):
            for j in range(seg):
                a = j*math.tau/seg
                r = width*(1+.016*math.cos(5*a))
                v = centre + r*(across*math.cos(a)+front*thickness*math.sin(a))
                verts.append(HEAD_C + v/1000)
                if i:
                    k = start + i*seg + j
                    m = start + i*seg + (j+1)%seg
                    faces.append((k-seg,k,m,m-seg))
                    t, u = (i-1)/(len(frames)-1), i/(len(frames)-1)
                    left, right = u0+j/seg, u0+(j+1)/seg
                    uv.extend(((left,t),(left,u),(right,u),(right,t)))
        faces.extend([tuple(range(start,start+seg)),tuple(reversed(range(len(verts)-seg,len(verts))))])
        uv.extend([(u0,0)]*seg + [(u0,1)]*seg)

    path = list(sample(list(map(Vector,points)),5))
    wide = max(p.w for p in path) > 10
    if groom:
        # Relax the bends between the control points, keeping the roots
        # and tips fixed. Small layers see more air between the ends.
        for _ in range(5):
            path = [path[0]] + [(a + 2*b + c)*.25 for a,b,c in zip(path,path[1:],path[2:])] + [path[-1]]
        phase = groom.uniform(0,math.tau)
    frames = []
    for i,p in enumerate(path):
        tangent = (path[min(i+1,len(path)-1)] - path[max(i-1,0)]).xyz.normalized()
        if i == 0:
            across = tangent.cross(Vector((0,-1,0))).normalized()
        else:
            across = (across - tangent * across.dot(tangent)).normalized()
        if groom:
            radial = Vector((p.x,p.y,max(-12,p.z))).normalized()
            flat = tangent.cross(radial)
            if flat.length > .36:
                if i and flat.dot(across) < 0:
                    flat.negate()
                across = across.lerp(flat.normalized(),1 if i==0 else .31).normalized()
        front = across.cross(tangent)
        centre, width = p.xyz, max(.45,p.w)
        if groom:
            t = i/(len(path)-1)
            tip = smoothstep(.65,1,t) if points[-1][3] < 3 else 0
            width *= (1.06-.67*tip)*(1+.048*math.sin(phase+9*t))
            centre += across*(2.3*math.sin(phase+7*t)+6*tip*math.cos(phase))
            centre += front*(1.7*math.sin(phase+10*t)+4*tip*math.sin(phase))
        frames.append((centre, across, front, width))
    strand(frames, (16 if groom else 12) if wide else 8, depth, fine)
    if groom and wide and points[-1][3] < 3:
        # Let fine, tapered strands follow a lock from slightly below
        # the surface and separate into their own arcs in the last third.
        side = groom.choice((-1,1))
        offset = side*groom.uniform(.45,.85)
        lift = groom.uniform(.4,2.9)
        size = groom.uniform(1.05,2.7)
        reach = groom.uniform(-4,7)
        curl = groom.uniform(2,8)*side
        if path[-1].z < -118:
            curl *= .55
            lift *= .65
        outer = []
        for i,(centre,across,front,w) in enumerate(frames):
            t = i/(len(frames)-1)
            f = offset + .14*math.sin(phase+5*t)
            spread = smoothstep(.5,1,t)
            height = depth*w*math.sqrt(max(0,1-f*f))
            root = smoothstep(.13,.55,t)
            point = centre + across*(w*f+spread*curl)
            point += front*(height + root*lift*(.2+.8*spread) - 6*(1-root))
            point += front.cross(across)*(reach*spread)
            radius = .08+size*math.sin(math.pi*t)**.88
            outer.append((point,across,front,radius))
        strand(outer,4,.63,fine=True)
    ob = mesh_object('wave',verts,faces,hair)
    layer = ob.data.uv_layers.new()
    for i,coord in enumerate(uv):
        layer.data[i].uv = coord
    return ob


def bob_sweep(hair):
    """Continuous layers tucked behind one ear, turning inward at the jaw.
    Each row is a partial ellipse from one temple around to the other.
    The strand coordinates follow the changing direction of the hair."""
    # Height, width and depth from the skull centre, opening at the temples.
    profile = [
        (183, 17, 30, 18), (176, 52, 75, 20), (149, 98, 119, 24),
        (111, 129, 147, 36), (62, 143, 159, 47), (5, 150, 168, 55),
        (-62, 173, 175, 55), (-111, 172, 170, 51), (-149, 143, 157, 44),
        (-168, 111, 138, 41), (-163, 76, 115, 43), (-143, 65, 89, 57),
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
            ridge = (1.1 + tip*.9) * wave
            edge = max(0, 1-min(j, steps-j)/3)**2
            radius = ridge - 10*edge
            # Sweep over the far ear without the helix breaking through.
            cover = 13*tuck*smoothstep(.72, 1., -math.sin(a))
            x = (rx+radius+cover)*math.sin(a) - 17*root
            y = -(ry+radius)*math.cos(a) + 17*tip - 6*root
            h = z + tip * (wave*1.7 - 4*math.cos(3*a)) - root*7*math.cos(a)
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
    soften_hairline(cap)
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


def soften_hairline(cap):
    # Relax the sampled scalp edge between the temple and the nape.
    bm = bmesh.new()
    bm.from_mesh(cap.data)
    for _ in range(3):
        bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=.52, use_axis_x=True,
                              use_axis_y=True, use_axis_z=True)
    bm.to_mesh(cap.data)
    bm.free()


def shade_locks(ob):
    """Bake short-range occlusion between overlapping locks. U follows
    the fibres, V carries visibility and a soft fade at the roots/tips.
    No extra texture sample or per-character shadow map at runtime."""
    mesh = ob.data
    uv = mesh.uv_layers.active or mesh.uv_layers.new()
    bvh = base.BVHTree.FromPolygons([v.co for v in mesh.vertices],
                                    [f.vertices[:] for f in mesh.polygons])
    directions = []
    for i in range(40):
        z = (i+.5)/20-1
        r = math.sqrt(1-z*z)
        directions.append(Vector((r*math.cos(2.4*i),r*math.sin(2.4*i),z)))
    visible = []
    for v in mesh.vertices:
        n = v.normal
        start = v.co+n*.0006
        shade = 0
        for d in directions:
            weight = n.dot(d)
            if weight > 0:
                dist = bvh.ray_cast(start,d,.054)[3]
                if dist is not None:
                    shade += weight*(1-dist/.054)
        visible.append(max(.28,1-.075*shade))
    for loop in mesh.loops:
        coord = uv.data[loop.index].uv
        t = coord.y
        falloff = .84+.16*smoothstep(0,.32,t)*smoothstep(1,.76,t)
        coord.y = round(visible[loop.vertex_index]*falloff*64)/64


def bob_layers():
    """Sweep from the off-centre part across the brow and behind one ear."""
    sections = [
        [(-37,-76,151,4),(6,-86,171,23),(74,-99,137,31),(127,-69,83,31),
         (151,-11,43,22),(159,41,-26,12),(166,64,-71,1)],
        [(-40,-80,151,6),(-1,-119,143,26),(58,-134,99,29),(110,-99,57,23),
         (136,-55,30,10),(143,-23,16,1)],
        [(-41,-88,153,3),(-12,-133,133,12),(43,-149,86,13),(94,-123,62,9),(128,-77,39,1)],
        [(-40,-82,148,4),(-29,-136,109,15),(-5,-161,67,9),(11,-168,46,6),(19,-159,36,1)],
        [(-39,-93,148,3),(-48,-140,98,15),(-42,-157,68,13),(-29,-166,51,9),(-19,-161,33,1)],
        [(-40,-87,147,4),(-66,-134,104,16),(-78,-142,61,11),(-76,-144,49,7),(-69,-134,39,1)],
        [(-44,-98,148,2),(-60,-148,95,6),(-54,-165,52,5),(-46,-165,45,3),(-32,-156,35,1)],
        [(-32,-90,153,2),(-17,-141,125,4),(-9,-164,85,5),(8,-169,58,4),(31,-162,40,1)],
        [(-35,-93,146,3),(-21,-128,128,6),(5,-152,89,7),(35,-155,63,4),(67,-138,53,1)],
        [(70,-105,85,3),(107,-104,52,15),(119,-81,13,11),(116,-69,-23,2)],
        [(-41,-93,149,5),(-90,-112,120,23),(-122,-109,60,22),(-129,-101,8,16),(-119,-102,-35,1)],
        [(-47,-92,145,4),(-91,-123,109,14),(-116,-129,52,12),(-112,-127,6,7),(-94,-120,-14,1)],
        [(-52,-87,146,3),(-126,-112,80,10),(-151,-127,14,7),(-143,-133,-25,4),(-122,-124,-45,1)],
        [(-76,-100,113,2),(-125,-131,78,5),(-147,-135,38,4),(-152,-132,-6,2),(-144,-125,-26,1)]]
    # Follow the rounded skull from part to temple, keeping the crown
    # close to the head. Fan the lower third out before curling inward.
    for side in (-1,1):
        for i in range(5):
            y = (-82 if side < 0 else 13)+i*29
            arc = math.sqrt(1-(y/185)**2)
            sections.append([(-32,-65+23*i,159,4),
                (side*75*arc,.49*y,152-4*i,24), (side*123*arc,.75*y,93,24),
                (side*145*arc,y-4,24,24), (side*174*arc,y+15,-61,27),
                (side*165*arc,y+5,-107-i*4,26),(side*132*arc,y-13,-146-i*4,24),
                (side*86*arc,y-34,-159-i*3,18),(side*54*arc,y-57,-140-i*5,1)])
    sections += [
        [(-85,-92,116,4),(-134,-99,54,17),(-144,-94,-15,17),(-167,-107,-81,19),
         (-157,-124,-136,21),(-117,-133,-158,16),(-76,-129,-151,1)],
        [(-128,-75,62,4),(-151,-91,-13,10),(-190,-107,-71,9),(-202,-118,-115,6),(-192,-123,-144,4),(-166,-128,-168,1)],
        [(-143,-59,-12,4),(-176,-79,-75,8),(-179,-105,-132,8),(-148,-125,-164,6),(-112,-146,-166,1)],
        [(129,-60,65,5),(151,2,26,15),(171,12,-28,17),(181,-7,-89,23),
         (153,-41,-134,22),(114,-63,-153,15),(75,-69,-143,1)],
        [(153,11,-24,3),(171,-21,-72,13),(160,-50,-113,14),(121,-73,-138,11),
         (91,-80,-136,5),(76,-79,-127,1)],
        [(136,45,51,4),(164,73,-11,11),(175,82,-68,9),(159,70,-128,5),(136,46,-156,1)],
        [(78,-117,86,6),(120,-88,67,20),(149,-26,35,22),(161,32,-5,19),
         (172,76,-47,12),(175,85,-63,1)],
        [(11,-72,161,6),(78,-91,144,21),(125,-62,102,19),(158,0,44,13),(163,35,6,1)],
        [(-145,-82,-9,4),(-169,-91,-58,13),(-179,-82,-108,17),(-164,-85,-150,14),
         (-131,-108,-166,10),(-91,-131,-163,1)],
        [(154,7,-23,5),(171,-15,-81,19),(152,-46,-133,23),
         (103,-73,-163,17),(78,-82,-159,8),(65,-83,-151,1)]]
    # The two loose side pieces curl forward at different heights.
    sections += [
        [(-118,-76,60,3),(-146,-95,3,17),(-166,-102,-61,17),(-170,-103,-108,23),
         (-150,-116,-146,22),(-115,-138,-158,15),(-79,-137,-149,1)],
        [(-94,-114,111,2),(-140,-121,34,6),(-149,-119,-34,7),(-172,-121,-94,9),
         (-160,-127,-141,8),(-123,-132,-163,6),(-86,-134,-160,1)],
        [(-142,-74,11,3),(-157,-90,-33,12),(-175,-105,-98,13),
         (-153,-111,-147,15),(-109,-128,-163,10),(-63,-123,-153,1)],
        [(107,-88,91,3),(142,-43,56,9),(162,11,27,12),(179,44,-22,9),
         (184,64,-75,8),(161,61,-134,1)],
        [(137,25,46,3),(159,6,12,14),(177,-2,-55,13),(171,-28,-113,15),
         (141,-67,-149,12),(99,-84,-157,8),(74,-79,-148,1)],
        [(-125,-80,30,4),(-148,-95,-16,9),(-168,-122,-94,15),
         (-142,-135,-143,13),(-102,-132,-162,10),(-60,-112,-158,1)],
        [(-89,-94,110,3),(-127,-121,42,9),(-140,-124,-17,7),
         (-145,-132,-70,5),(-134,-129,-100,1)],
        [(148,20,-38,3),(167,-18,-88,16),(144,-54,-137,19),
         (107,-73,-153,11),(74,-83,-142,1)],
        [(-41,-94,141,3),(-24,-146,103,6),(-11,-170,61,5),(2,-165,43,3),(12,-151,31,1)],
        [(-45,-92,148,4),(-70,-145,87,7),(-69,-153,58,6),(-56,-156,46,3),(-39,-152,40,1)],
        [(-83,-91,115,4),(-126,-113,71,9),(-149,-125,11,5),(-148,-125,-34,2),(-137,-118,-59,1)],
        [(-123,-87,-8,3),(-148,-113,-79,14),(-143,-137,-122,18),
         (-112,-146,-142,15),(-87,-141,-141,7),(-67,-127,-130,1)],
        [(-28,-52,157,5),(28,-54,176,20),(90,-51,152,22),(133,-31,104,23),
         (152,23,53,20),(162,67,8,15),(168,91,-41,8),(164,93,-85,1)],
        [(-25,-63,158,4),(47,-82,170,16),(114,-62,125,20),(147,-17,73,15),
         (163,41,21,12),(170,85,-23,1)],
        [(-81,-105,103,4),(-128,-120,48,11),(-141,-119,-7,8),(-153,-125,-55,4),(-167,-113,-87,1)],
        [(-136,-87,11,4),(-159,-102,-67,15),(-173,-100,-117,18),(-144,-115,-152,17),
         (-107,-126,-164,16),(-68,-117,-159,1)],
        [(-117,-61,73,4),(-147,-79,21,18),(-161,-84,-34,24),(-181,-90,-94,24),
         (-165,-101,-132,27),(-122,-114,-173,20),(-75,-112,-170,1)],
        [(-121,-83,81,3),(-151,-91,23,10),(-170,-103,-41,15),(-182,-110,-103,16),
         (-158,-119,-145,15),(-116,-144,-157,12),(-79,-146,-144,1)],
        [(-127,-88,43,3),(-145,-108,-20,6),(-160,-119,-76,6),(-152,-131,-117,4),(-119,-138,-140,1)],
        [(109,-63,85,4),(147,-20,51,21),(164,26,15,20),(172,66,-32,13),(174,80,-69,1)],
        [(147,10,3,4),(173,2,-43,14),(177,-21,-93,13),(146,-44,-136,10),(108,-49,-162,1)],
        [(138,20,-34,3),(161,-20,-83,16),(149,-55,-127,13),(118,-81,-143,11),
         (90,-87,-140,6),(72,-86,-130,1)],
        [(151,18,-32,3),(170,-18,-89,10),(147,-59,-129,8),(102,-85,-151,6),(64,-88,-147,1)]]
    # Sink the roots into the skull as they fan out from the part.
    for path in sections:
        for i,(x,y,z,r) in enumerate(path):
            if z > 80:
                scale = min(1., 1/math.sqrt((x/154)**2+(y/186)**2+(z/181)**2))
                path[i] = (x*scale,y*scale,z*scale,r)
    return sections


def loose_waves():
    """Lift the forelock above the brow and turn its ends toward the part."""
    sections = [
        [(50,-64,151,9),(-4,-88,178,34),(-69,-76,164,35),(-117,-35,145,28),(-142,22,134,1)],
        [(46,-88,148,8),(5,-129,155,35),(-63,-136,117,37),(-112,-106,87,27),(-146,-61,91,1)],
        [(37,-101,146,6),(17,-152,136,32),(-26,-169,87,30),(-79,-148,67,20),(-119,-118,88,1)],
        [(42,-101,138,5),(37,-153,156,19),(6,-179,121,24),(-7,-181,77,18),(-19,-167,53,8),(-35,-151,40,1)],
        [(48,-102,111,5),(50,-154,145,14),(25,-184,146,14),(7,-193,111,13),(1,-187,73,9),(-9,-170,43,1)],
        [(42,-86,134,9),(86,-119,129,32),(121,-105,82,29),(139,-69,34,17),(124,-57,2,1)],
        [(47,-104,116,6),(77,-148,126,22),(113,-139,87,22),(132,-106,54,11),(145,-88,51,1)],
        [(47,-119,123,3),(65,-152,108,12),(96,-145,69,10),(115,-120,41,1)],
        [(30,-105,148,3),(-8,-157,155,15),(-58,-162,116,21),(-103,-138,108,13),(-135,-102,127,1)],
        [(33,-105,141,4),(-12,-167,117,15),(-40,-181,85,20),(-73,-171,75,11),(-106,-140,89,1)],
        [(28,-98,144,4),(-25,-129,171,18),(-82,-112,154,24),(-125,-77,135,14),(-147,-39,153,1)],
        [(35,-50,156,6),(-17,-74,190,23),(-73,-33,184,22),(-103,18,162,14),(-104,58,162,1)]]
    for side in (-1,1):
        # Temporal layers sit close above the ear and thicken towards the crown.
        for i in range(3):
            sections.append([(side*45,-62+42*i,150,6),(side*92,-49+39*i,155-i*7,33),
                (side*133,-25+36*i,116-i*11,32),(side*147,27+38*i,63-i*7,32),
                (side*127,91+22*i,45-i*11,21),(side*102,123+11*i,38-i*16,1)])
        for i in range(3):
            sections.append([(side*66,-97,125-26*i,6),(side*112,-99,119-32*i,21),
                (side*137,-58,90-27*i,24),(side*144,-12,80-26*i,19),
                (side*143,36+10*i,77-23*i,11),(side*129,55+23*i,89-26*i,1)])
        for i in range(3):
            sections.append([(side*112,23,99-25*i,3),(side*149,55,66-26*i,21),
                (side*143,101,28-25*i,21),(side*114,118,-19-i*26,13),(side*94,102,-52-i*24,1)])
        sections += [
            [(side*72,-82,96,5),(side*105,-80,53,21),(side*117,-65,16,17),
             (side*119,-58,-11,13),(side*116,-57,-31,5)],
            [(side*88,-88,81,4),(side*121,-74,46,17),(side*135,-44,25,11),(side*140,-6,25,1)],
            [(side*106,-73,93,4),(side*146,-29,76,17),(side*154,16,65,15),
             (side*148,58,68,10),(side*134,84,90,1)]]
    sections += [
        [(26,-95,147,4),(65,-120,120,26),(112,-110,72,30),(128,-79,31,14),(120,-58,-3,1)],
        [(46,-109,116,6),(69,-157,119,18),(103,-159,95,17),(121,-128,62,12),(145,-96,57,1)],
        [(33,-122,124,3),(57,-162,125,11),(89,-163,103,15),(103,-145,65,9),(120,-119,42,1)],
        [(46,-89,128,6),(2,-127,144,22),(-14,-156,89,20),(-32,-156,61,13),(-49,-144,48,1)],
        [(28,-80,137,5),(6,-114,121,28),(-15,-132,78,24),(-56,-139,59,14),(-86,-119,58,1)],
        [(45,-88,137,4),(7,-126,168,21),(-57,-144,138,22),(-104,-142,123,17),(-141,-112,139,1)],
        [(-44,-86,156,3),(-106,-95,137,21),(-146,-47,111,21),(-158,-6,115,13),(-154,17,138,1)],
        [(-65,-98,118,4),(-110,-116,74,17),(-142,-96,68,13),(-155,-62,83,1)],
        [(-106,-69,91,5),(-142,-85,72,12),(-152,-61,51,14),(-149,-7,51,6),(-143,24,65,1)],
        [(-106,-14,94,5),(-145,-8,95,22),(-146,43,90,21),(-130,101,74,15),(-103,124,43,2)]]
    # Thin sweeps on the crests break the edges of the broader waves.
    sections += [
        [(42,-85,142,3),(18,-132,176,11),(-34,-153,157,14),(-83,-148,132,9),(-118,-129,145,1)],
        [(36,-107,130,2),(29,-160,159,9),(3,-185,133,11),(-15,-192,91,8),(-33,-175,58,1)],
        [(40,-115,123,3),(47,-161,157,12),(20,-192,145,16),
         (10,-199,111,15),(5,-190,71,11),(-9,-167,44,1)],
        [(50,-96,125,4),(61,-142,141,13),(103,-154,131,17),
         (133,-132,99,12),(144,-105,66,6),(151,-90,66,1)],
        [(48,-93,143,3),(16,-148,173,9),(-17,-168,149,12),(-51,-179,114,11),
         (-83,-169,91,7),(-107,-152,98,1)],
        [(-9,-122,146,3),(-33,-167,126,11),(-65,-179,106,11),(-97,-166,110,5),(-116,-143,127,1)],
        [(-38,-80,170,4),(-83,-91,171,11),(-126,-57,149,18),(-154,-8,141,10),(-160,16,154,1)],
        [(-94,-39,128,4),(-129,12,132,17),(-143,55,126,14),(-123,106,132,1)],
        [(-116,27,83,4),(-155,68,85,15),(-140,114,82,14),(-128,129,93,7),(-105,135,107,1)],
        [(-107,38,91,4),(-151,60,86,12),(-165,103,54,12),(-151,147,23,1)],
        [(-122,1,94,4),(-153,43,68,16),(-162,88,33,15),(-154,109,-5,7),(-138,116,-25,1)],
        [(47,-103,110,4),(73,-134,146,13),(113,-128,122,14),(139,-115,86,9),(145,-92,81,1)]]
    sections += [
        [(37,-119,148,3),(-10,-151,154,12),(-48,-159,111,14),
         (-88,-153,86,12),(-119,-129,92,9),(-133,-92,109,1)],
        [(39,-126,143,2),(3,-167,147,7),(-32,-188,120,9),(-55,-189,97,6),(-89,-169,92,1)],
        [(-3,-99,164,2),(-53,-130,168,10),(-98,-111,143,17),
         (-143,-76,122,15),(-159,-28,130,7),(-154,-4,145,1)],
        [(48,-97,112,4),(48,-147,152,16),(33,-190,139,16),
         (20,-201,98,15),(13,-188,62,10),(4,-162,37,1)],
        [(36,-86,138,4),(71,-129,132,14),(105,-161,115,15),(129,-150,83,11),
         (141,-122,59,6),(159,-95,61,1)],
        [(62,-105,112,3),(82,-150,101,14),(104,-154,69,11),(116,-134,44,8),(137,-102,33,1)],
        [(-37,-103,157,4),(-104,-64,159,16),(-141,-23,128,21),
         (-156,33,113,17),(-146,88,120,10),(-125,114,138,1)],
        [(-94,-95,117,5),(-138,-84,93,16),(-158,-36,85,17),
         (-164,22,98,15),(-151,46,117,1)],
        [(-121,-26,111,6),(-156,23,101,18),(-154,80,103,18),(-131,125,120,1)],
        [(-133,11,71,3),(-160,62,78,15),(-158,110,58,14),(-149,137,41,9),(-133,151,15,1)]]
    # Carry the diagonal sweep over the temple into a loose taper at the nape.
    for sign in (-1,1):
        for i in range(3):
            sections.append([(sign*125,8,92-i*18,3),(sign*148,60,66-i*14,17),
                (sign*(136-11*i),122,32-i*17,23),(sign*(103-16*i),150,4-i*22,18),
                (sign*(69-15*i),158,-21-i*25,13),(sign*(41-12*i),140,-46-i*25,1)])
    sections += [
        [(-8,-128,162,4),(-64,-115,170,17),(-115,-81,139,21),
         (-143,-33,117,14),(-162,8,120,5),(-157,29,134,1)],
        [(-47,-95,161,3),(-108,-89,127,14),(-148,-48,88,14),
         (-161,-7,83,11),(-162,19,95,1)],
        [(-93,-59,122,3),(-142,-37,80,10),(-154,6,58,10),
         (-156,53,65,9),(-139,93,98,1)],
        [(37,-96,148,3),(14,-154,168,16),(-31,-180,138,15),(-57,-186,104,10),
         (-85,-168,91,6),(-111,-140,103,1)],
        [(29,-126,132,3),(21,-169,156,11),(-16,-187,130,12),
         (-38,-188,93,9),(-69,-166,70,1)]]
    # Wisps around the ear and at the edges of the part. These shallow
    # sections break up the hairline without adding another heavy layer.
    for side in (-1,1):
        sections += [
            [(side*87,-82,83,2),(side*114,-80,43,10),(side*117,-74,14,8),
             (side*115,-74,-6,5),(side*119,-59,-32,1)],
            [(side*112,-69,56,3),(side*121,-68,27,6),(side*122,-57,3,6),
             (side*119,-49,-24,1)],
            [(side*76,-105,89,2),(side*105,-93,58,8),(side*115,-84,22,6),
             (side*109,-90,9,1)]]
    sections += [
        [(-4,-104,153,2),(-56,-146,151,11),(-101,-134,111,14),
         (-131,-93,93,11),(-159,-56,108,1)],
        [(-61,-122,129,3),(-118,-119,104,10),(-143,-84,67,11),(-150,-42,60,8),(-145,12,72,1)],
        [(-79,-111,95,2),(-117,-114,70,9),(-141,-72,48,10),(-152,-19,42,6),(-150,33,50,1)],
        [(-66,-113,130,3),(-107,-120,78,9),(-107,-119,47,5),(-93,-128,31,1)],
        [(-80,-82,98,2),(-111,-108,61,10),(-138,-73,41,8),(-141,-30,32,1)],
        [(35,-105,129,2),(23,-162,152,8),(-16,-188,107,8),(-36,-185,78,6),(-69,-159,61,1)],
        [(34,-98,125,2),(55,-166,143,9),(88,-172,113,10),(120,-155,80,7),(134,-122,51,1)]]
    return sections


def swept_cut(hair, cap):
    """A continuous cropped underlayer and overlapping fans of hair.
    Guides are (x,y,z,half width) in millimetres around the skull."""
    guides = [
        # The long side rises at the part before spilling towards the temple.
        [(44,-91,119,5),(20,-120,146,33),(-34,-138,127,38),(-88,-117,85,34),
         (-129,-72,66,28),(-142,-16,73,18),(-139,37,79,1)],
        [(38,-92,128,6),(4,-137,161,26),(-42,-158,122,29),(-82,-155,78,22),
         (-116,-127,70,14),(-139,-100,91,1)],
        [(42,-93,125,3),(34,-129,161,20),(-5,-151,147,22),(-28,-155,110,19),
         (-53,-156,74,14),(-87,-146,62,1)],
        [(43,-85,144,4),(1,-116,167,32),(-45,-134,150,35),(-98,-111,112,27),
         (-138,-70,101,18),(-148,-24,111,1)],
        [(41,-77,144,5),(-9,-87,179,31),(-72,-78,168,32),(-117,-48,130,34),
         (-147,4,110,23),(-150,63,116,1)],
        [(37,-40,151,4),(-23,-38,185,30),(-84,-12,169,34),(-127,34,134,27),
         (-141,73,125,12),(-131,99,143,1)],
        # A counter-sweep and one loose bend on the short side of the part.
        [(43,-90,121,5),(83,-119,122,34),(119,-97,86,32),(138,-56,47,21),
         (135,-18,33,11),(130,16,43,1)],
        [(43,-108,110,4),(78,-137,127,20),(107,-120,95,21),(116,-95,61,13),
         (131,-76,44,6),(137,-56,47,1)],
        [(32,-63,154,3),(79,-72,154,32),(119,-53,117,38),(146,-2,78,29),
         (145,59,54,17),(119,94,32,1)],
        # Let the wave change direction on top rather than lifting every end.
        [(46,-52,134,4),(13,-72,180,29),(-39,-64,194,21),(-91,-29,165,19),
         (-125,23,152,12),(-118,61,144,1)],
        [(42,-99,132,4),(11,-134,174,17),(-23,-161,151,18),(-64,-165,109,17),
         (-99,-149,96,12),(-128,-125,108,1)],
        [(-13,-112,148,5),(-52,-141,140,16),(-87,-143,106,14),(-106,-123,87,11),
         (-135,-87,81,9),(-150,-63,92,1)],
        [(38,-112,111,6),(34,-140,155,18),(10,-159,163,19),(-14,-167,135,17),
         (-30,-163,87,12),(-43,-156,54,7),(-60,-148,39,1)],
        [(-25,-79,169,4),(-68,-107,165,17),(-102,-114,138,17),(-129,-95,117,14),
         (-151,-58,111,9),(-156,-31,125,1)],
        [(37,-28,156,4),(8,-56,184,19),(-47,-34,201,17),(-82,8,183,14),
         (-111,45,160,8),(-113,75,168,1)],
        [(35,-90,115,4),(60,-134,131,18),(79,-137,108,20),(89,-130,76,14),
         (107,-117,55,8),(131,-107,49,1)],
        [(37,-99,114,5),(34,-131,133,19),(14,-150,121,18),(-15,-155,79,15),
         (-36,-150,57,9),(-58,-143,45,1)],
        [(38,-86,135,4),(9,-120,175,20),(-44,-136,166,19),(-99,-126,126,16),
         (-134,-96,112,11),(-155,-65,125,1)],
        [(34,-111,127,4),(80,-132,117,23),(98,-121,81,21),(109,-100,48,18),
         (127,-73,37,9),(136,-54,40,1)],
        [(32,-90,113,3),(60,-119,112,19),(78,-125,95,21),(86,-119,65,15),
         (95,-110,45,7),(111,-99,38,1)],
        [(-18,-46,166,6),(-65,-63,181,19),(-106,-53,155,19),(-136,-9,123,15),
         (-152,41,110,12),(-149,75,127,1)],
        [(-31,-102,159,3),(-66,-138,152,15),(-103,-131,120,15),(-135,-105,106,12),
         (-151,-72,112,7),(-153,-51,118,1)]]

    for side in (-1,1):
        # Brush back above the ear, then turn down into the nape.
        guides += [
            [(side*84,-79,92,3),(side*117,-77,63,20),(side*136,-41,46,23),
             (side*141,11,42,21),(side*132,63,24,16),(side*108,99,-15,1)],
            [(side*99,-68,75,3),(side*132,-53,55,17),(side*145,-2,57,24),
             (side*144,49,55,25),(side*124,96,23,18),(side*102,117,-15,1)],
            [(side*82,-45,106,6),(side*125,-48,98,26),(side*149,-10,78,27),
             (side*155,36,84,22),(side*134,88,81,16),(side*121,120,45,1)],
            [(side*78,-73,75,4),(side*105,-78,45,20),(side*122,-61,16,15),
             (side*123,-54,-10,10),(side*117,-47,-29,7)],
            [(side*131,0,56,6),(side*137,27,40,20),(side*132,39,9,24),
             (side*125,42,-29,25),(side*110,49,-60,15),(side*84,53,-81,1)],
            [(side*128,24,85,4),(side*143,39,51,23),(side*136,55,15,24),
             (side*119,66,-18,23),(side*107,62,-57,14),(side*88,55,-84,1)],
            [(side*108,-12,114,6),(side*142,14,104,23),(side*151,53,85,24),
             (side*147,77,49,17),(side*128,95,18,13),(side*105,104,-11,1)],
            [(side*115,8,117,4),(side*143,31,98,21),(side*151,68,76,18),
             (side*138,93,73,11),(side*117,117,51,6),(side*107,126,30,1)],
            [(side*112,-36,95,3),(side*149,-10,88,14),(side*157,40,91,16),
             (side*143,93,82,14),(side*125,122,59,10),(side*106,127,34,1)],
            [(side*122,-19,69,4),(side*151,9,72,16),(side*151,60,55,16),
             (side*144,86,24,13),(side*125,99,-13,8),(side*108,104,-25,1)],
            [(side*118,34,72,2),(side*144,55,38,14),(side*139,71,2,13),
             (side*120,78,-32,10),(side*107,83,-57,1)]]
    for i in range(-5,6):
        # Carry the sections down the rounded back in one pass, so there
        # is no horizontal line where the crown meets the lower layers.
        u = i/5
        r = math.sqrt(1-.72*u*u)
        x = u*128
        bend = 10*math.sin(i*1.74)
        guides.append([(32+.3*x,-36,145,6),(.60*x,18,182-31*u*u,31),
            (x*.83-9+bend,83*r,156-44*u*u+bend*.7,34),(x-5,137*r+bend,105-33*u*u,29),
            (x+2-bend,160*r,53-22*u*u,32),(x+5,160*r,5-7*u*u,31),
            (x*.91+3+bend*.5,146*r,-33,29),(x*.78,111*r,-67+6*u,19),
            (x*.56-3,68*r,-94+11*u*u+6*math.sin(i*3.8),1)])

    rng = random.Random(703)
    verts, faces, coords = [], [], []
    for guide in guides:
        path = list(sample(list(map(Vector,guide)),5))
        # Smooth out abrupt changes in curvature between successive spans.
        for _ in range(4):
            path = [path[0]] + [(a+2*b+c)*.25 for a,b,c in zip(path,path[1:],path[2:])] + [path[-1]]
        # Anchor the width at the first bend, clear of the buried root.
        across = (path[6]-path[4]).xyz.cross(path[5].xyz).normalized()
        frames = []
        for i,p in enumerate(path):
            direction = (path[min(i+1,len(path)-1)]-path[max(0,i-1)]).xyz.normalized()
            outward = Vector((p.x,p.y,p.z*.77)).normalized()
            flat = direction.cross(outward)
            across = (across - direction*direction.dot(across)).normalized()
            if flat.dot(across) < 0:
                flat.negate()
            if flat.length > .2:
                across = across.lerp(flat.normalized(),.29).normalized()
            normal = across.cross(direction)
            frames.append((p.xyz,across,normal,max(p.w,.35)))

        # A curved sheet folds into the scalp along its margins. The fine
        # sections follow that curvature but diverge as the tension releases.
        # The blunt sideburns sit flush against the temples.
        sideburn = guide[-1][3] > 3
        for layer in range(1 if sideburn else 6):
            base_layer = layer == 0
            cols = 13 if base_layer else 4
            offset = 0 if base_layer else (layer-3)*.39 + rng.uniform(-.11,.11)
            size = 1 if base_layer else rng.uniform(.055,.19)
            curl = rng.uniform(-4,4)
            height = 0 if base_layer else rng.uniform(1,3.6)
            phase = rng.uniform(0,math.tau)
            seed = rng.uniform(0,5)
            # Reserve two U ranges for the broad surface and finer strands.
            u0 = (10 if base_layer else 20) + seed
            start = len(verts)
            for i,(pos,side,normal,width) in enumerate(frames):
                t = i/(len(frames)-1)
                end = smoothstep(.52,1,t)
                rise = smoothstep(.05,.54,t)
                drift = 0 if base_layer else .095*math.sin(phase+6*t)
                sweep = curl*(math.sin(t*math.pi) + .34*end)
                span = width*size
                if not base_layer:
                    span = max(.14,span*(1-.75*end))
                for j in range(cols):
                    f = j/(cols-1)
                    lane = f*2-1
                    x = offset+drift + lane*span/width
                    z = width*(.43-.85*x*x)
                    if not base_layer:
                        z += height*(rise*(1-.84*end)-.58*lane*lane)-6*(1-rise)
                    p = pos + side*(x*width + sweep) + normal*z
                    k = len(verts)
                    verts.append(HEAD_C+p/1000)
                    coords.append((u0+f*size,t))
                    if i and j:
                        faces.append((k-cols-1,k-cols,k,k-1))
            if base_layer:
                # Turn the lower edge under the wave. Keep a crease in the
                # normals here so the lit surface rolls off into shadow.
                for i,(_,_,normal,width) in enumerate(frames):
                    left = start+i*cols
                    right = left+cols-1
                    middle = (verts[left]+verts[right])*.5 - normal*(.00014*width)
                    for j,p in enumerate((verts[right],middle,verts[left])):
                        k = len(verts)
                        verts.append(p)
                        coords.append((u0+1-.5*j,i/(len(frames)-1)))
                        if i and j:
                            faces.append((k-4,k-3,k,k-1))
    ob = mesh_object('sweep',verts,faces,hair)
    uv = ob.data.uv_layers.new()
    for loop in ob.data.loops:
        uv.data[loop.index].uv = coords[loop.vertex_index]
    # A few stray fibres bridge neighbouring waves and break the silhouette.
    flyaways = [
        [(33,-132,128,.2),(16,-156,153,.9),(-16,-171,124,1.3),(-34,-166,85,.8),(-56,-150,45,.1)],
        [(4,-145,146,.1),(-36,-171,141,1.1),(-77,-163,99,1.3),(-119,-128,88,.24)],
        [(-65,-115,124,.4),(-95,-141,108,.9),(-132,-115,79,1.3),(-150,-65,89,.15)],
        [(-56,-71,170,.2),(-98,-94,159,1.1),(-131,-87,128,1.2),(-149,-45,111,.2)],
        [(25,-69,167,.2),(-13,-92,193,.9),(-73,-71,184,1.35),(-113,-37,144,.15)],
        [(-92,-26,128,.2),(-128,-24,139,.7),(-152,21,115,.9),(-147,60,119,.2)],
        [(-118,-23,99,.3),(-153,21,103,1.2),(-145,73,84,1.45),(-118,112,48,.1)],
        [(-138,12,48,.2),(-155,63,46,1.15),(-139,94,13,.85),(-107,98,-19,.1)],
        [(65,-111,113,.2),(82,-142,113,1.15),(92,-132,69,.9),(117,-105,44,.1)],
    ]
    wisps = [lock(hair,[(x,y,z,.58*w) for x,y,z,w in path],fine=True) for path in flyaways]
    return join([cap, ob, *wisps], 'Hair_short')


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
    # Open the forehead around the raised side part.
    bpy.data.objects.remove(styles['short'])
    def short_line(n):
        temple = smoothstep(-.25,.28,-n.y)
        front = .54 + .12*math.exp(-((n.x-.32)/.38)**2)
        return base.hairline_mix(n, front, -.45+.62*temple, .36, .8)
    styles['short'] = base.hair_shell('Hair_short', hair, short_line, .009, seg=96, rings=64)
    tucked = {}
    # Keep the close-fitting cap at the roots and under hats. Add a
    # separate swept silhouette for each family of haircuts.
    waves = [
        [(43,-69,154,8),(3,-103,157,34),(-67,-107,129,42),(-121,-86,78,32),(-158,-28,57,1)],
        [(42,-87,137,6),(4,-128,121,31),(-43,-143,86,25),(-98,-121,68,16),(-132,-86,82,1)],
        [(31,-104,127,5),(8,-135,106,16),(-13,-150,75,16),(-48,-151,39,1)],
        [(24,-85,153,7),(77,-108,136,34),(119,-94,92,31),(128,-70,42,18),(116,-66,-20,1)],
        [(36,-95,135,4),(57,-128,102,20),(94,-132,78,13),(121,-103,63,1)],
        [(-80,-75,97,6),(-122,-84,64,29),(-134,-58,39,17),(-116,-62,-15,1)],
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
        [(30,-84,126,5),(6,-148,124,17),(-10,-162,85,16),(-22,-159,57,9),(-43,-151,39,1)],
        [(48,-57,157,11),(10,-73,187,28),(-72,-58,182,29),(-114,-47,159,18),(-143,-31,163,1)],
        [(31,-43,167,12),(81,-45,174,22),(125,-56,143,26),(161,-43,78,1)],
        [(27,-76,146,8),(80,-124,145,23),(113,-113,92,17),(148,-99,79,1)],
        [(34,-55,160,8),(70,-135,135,22),(92,-144,94,15),(111,-123,68,8),(128,-110,60,1)]]
    for s in (-1,1):
        for i in range(3):
            # Fan out from the crown and turn up at the back of the head.
            y = -52+40*i
            waves.append([(s*31,y-5,165,6),(s*86,y,172-i*6,29),
                          (s*130,y+14,134-i*14,33),(s*145,y+53,95-i*14,28),
                          (s*130,y+85,85-i*17,17),(s*119,y+105,90-i*20,1)])
        for i in range(3):
            waves.append([(s*85,15,118-43*i,15),(s*133,49,84-46*i,28),
                          (s*114,103,53-46*i,31),(s*70,146,38-46*i,21),(s*51,143,35-46*i,1)])
    # Flatten the part into the waves with a few tapered strands crossing
    # the gaps between the larger sections.
    waves += [
        [(31,-71,148,3),(7,-134,132,8),(-36,-164,96,7),(-80,-152,80,4),(-113,-131,94,1)],
        [(46,-80,153,2),(61,-118,137,8),(78,-154,105,6),(101,-138,66,1)],
        [(-43,-80,154,3),(-84,-117,137,10),(-126,-101,103,7),(-150,-72,97,1)],
        [(27,-78,149,2),(24,-125,123,8),(0,-158,94,6),(-7,-162,58,1)]]
    # Overlapping arcs from one lifted part. The low sweep breaks into
    # two fine points, with shorter layers curling back above each ear.
    waves += [
        [(42,-89,141,5),(26,-135,146,25),(-15,-159,119,27),
         (-46,-161,79,17),(-81,-146,62,10),(-115,-117,76,1)],
        [(41,-99,140,3),(19,-152,134,11),(-9,-171,95,13),
         (-37,-167,62,9),(-66,-157,44,1)],
        [(42,-98,145,2),(31,-150,135,7),(13,-169,96,6),(5,-168,68,1)],
        [(48,-90,138,7),(77,-137,139,27),(119,-126,107,24),
         (139,-94,69,14),(152,-73,64,1)],
        [(51,-95,133,6),(94,-130,103,19),(119,-112,54,15),(138,-91,33,1)]]
    for side in (-1,1):
        for i in range(3):
            waves.append([(side*44,-60,150-29*i,5),(side*86,-89,148-33*i,26),
                          (side*132,-72,116-33*i,32),(side*151,-10,82-27*i,26),
                          (side*149,51,73-24*i,15),(side*145,93,89-22*i,1)])
        waves += [[(side*81,-67,97,4),(side*109,-75,48,21),
                   (side*118,-65,2,14),(side*117,-57,-32,3)],
                  [(side*88,-74,84,2),(side*116,-81,44,11),
                   (side*123,-68,3,8),(side*121,-61,-30,1)],
                  [(side*103,-48,105,6),(side*140,-47,65,23),
                   (side*147,8,36,15),(side*135,65,43,1)],
                  [(side*76,-70,117,2),(side*128,-83,98,16),
                   (side*150,-54,61,17),(side*162,-12,50,8),(side*168,21,54,1)]]
    waves += [
        [(42,-88,154,7),(9,-107,176,22),(-55,-108,168,27),
         (-115,-95,124,18),(-153,-59,104,10),(-174,-27,129,1)],
        [(38,-99,148,3),(-12,-144,142,9),(-66,-153,105,7),
         (-108,-136,99,4),(-131,-105,115,1)]]
    # One lifted forelock rolls back over the part, with a fine curl
    # separating from it as it falls toward the brow.
    waves += [
        [(47,-92,103,5),(46,-141,151,14),(12,-174,143,17),
         (-1,-179,102,15),(-12,-170,66,8),(-39,-158,43,1)],
        [(41,-119,141,3),(19,-177,134,5),(9,-182,91,3),(15,-165,62,1)],
        [(-4,-139,126,3),(-22,-181,93,6),(-65,-170,62,5),(-93,-154,67,1)],
        [(40,-103,130,3),(75,-155,131,11),(104,-150,94,7),
         (124,-122,49,4),(136,-101,43,1)]]
    # The top sweep lifts out of a recessed side part. Break the
    # silhouette with alternating crests, then narrow down at the nape.
    waves += [
        [(44,-103,105,6),(43,-143,150,17),(16,-164,155,16),
         (-25,-168,122,19),(-71,-161,111,12),(-107,-140,131,1)],
        [(36,-77,161,4),(-9,-119,184,17),(-70,-111,162,17),
         (-113,-89,149,8),(-143,-60,163,1)],
        [(37,-105,124,5),(72,-141,137,18),(104,-151,98,16),
         (121,-132,62,7),(146,-103,55,1)]]
    for side in (-1,1):
        for i in range(3):
            waves.append([(side*80,-84,140-i*26,4),(side*127,-75,113-i*29,16),
                          (side*146,-18,92-i*31,17),(side*156,41,74-i*32,10),
                          (side*(165-i*5),79+i*7,93-i*31,1)])
    waves += [
        [(46,-114,98,5),(49,-159,135,18),(33,-177,145,18),
         (8,-186,116,15),(-9,-184,74,11),(-28,-166,39,1)],
        [(35,-112,144,3),(-13,-173,147,16),(-50,-177,105,20),
         (-89,-165,82,11),(-124,-135,99,1)],
        [(47,-92,142,3),(76,-146,117,20),(101,-150,88,14),(117,-126,54,6),(134,-116,49,1)]]
    for i in range(4):
        waves.append([(-21,-80,170-i*20,3),(-80,-117,145-i*21,12),
                      (-119,-112,119-i*21,15),(-144,-80,106-i*19,8),(-160,-51,123-i*17,1)])
    # Lift the outer ends away from the mass so the cut reads in profile.
    for s in (-1,1):
        for i in range(3):
            waves.append([(s*53,-54,138-i*22,4),(s*117,-84,124-i*24,13),
                          (s*151,-51,87-i*23,16),(s*161,10,59-i*28,10),
                          (s*168,60,55-i*27,5),(s*172,85,80-i*26,1)])
        for i in range(3):
            waves.append([(s*103,25,89-22*i,4),(s*133,76,52-24*i,21),
                          (s*128,109,2-i*21,19),(s*105,118,-28-i*25,9),
                          (s*91,109,-49-i*26,1)])
    waves += [
        [(40,-99,134,3),(-3,-124,173,15),(-61,-122,177,21),
         (-103,-93,160,11),(-126,-55,176,1)],
        [(-4,-81,169,3),(-66,-105,163,18),(-122,-75,129,19),
         (-157,-36,123,8),(-174,-9,142,1)]]
    # The crest rolls over the crown. Lift the tips on the rear
    # quarter too, so the sweep is visible when the head turns.
    waves += [
        [(26,-108,141,6),(-31,-79,190,18),(-70,-22,191,17),
         (-96,34,183,12),(-112,75,183,2)],
        [(-11,-90,170,3),(-53,-73,189,14),(-101,-9,174,19),
         (-131,45,157,13),(-140,89,167,1)],
        [(-52,-76,147,4),(-103,-73,145,23),(-141,-16,121,19),
         (-161,46,111,10),(-167,88,136,1)],
        [(-95,-51,126,4),(-151,-11,108,14),(-161,53,80,16),
         (-161,103,73,7),(-147,143,50,1)],
        [(-109,12,104,7),(-135,92,75,18),(-96,146,31,13),(-76,176,-6,1)],
        [(29,-115,151,3),(-2,-161,139,19),(-44,-187,100,24),
         (-87,-174,75,15),(-114,-157,80,6),(-131,-138,96,1)],
        [(35,-122,153,4),(20,-173,152,21),(5,-193,103,22),
         (-6,-188,64,12),(-22,-177,41,5),(-43,-160,34,1)]]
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
    fringe += [
        [(-43,-78,151,4),(-30,-136,112,14),(-14,-159,69,14),
         (4,-160,45,8),(31,-148,34,1)],
        [(-50,-87,143,2),(-46,-135,96,5),(-40,-162,57,6),(-26,-157,40,4),(-11,-150,32,1)],
        [(-39,-86,146,2),(-9,-131,115,10),(25,-152,75,7),(67,-136,44,1)],
        [(-40,-86,146,4),(-79,-119,116,21),(-112,-119,61,17),
         (-128,-104,10,10),(-125,-97,-28,1)],
        [(-42,-87,147,2),(-77,-140,93,8),(-96,-138,52,5),(-93,-125,16,1)]]
    for style,cap in styles.items():
        if style in ('short','side','spiky','buzz','bob','ponytail','bun','long'):
            # Keep the hair shell out of the bowl of the ear.
            for v in cap.data.vertices:
                q = v.co-HEAD_C
                if abs(q.x)>.11 and -.065<q.y<.015 and -.06<q.z<.022:
                    v.co.x *= .84
            soften_hairline(cap)
        if style=='buzz':
            # This cropped layer also shows beneath the hat bands.
            burns = [lock(hair,[(s*112,-43,67,7),(s*121,-62,42,16),
                                (s*124,-65,15,13),(s*120,-62,-10,9),(s*117,-55,-27,2)]) for s in (-1,1)]
            for burn in burns:
                tuck_hair(burn)
            styles[style] = join([cap,*burns],'Hair_buzz')
            continue
        if style == 'short' and not WOMAN:
            styles[style] = swept_cut(hair,cap)
            continue
        paths = []
        if style in ('short','side','spiky'):
            front = loose_waves() if style == 'short' else waves
            for path in front + crown:
                if style=='side':
                    path = [(-x,y-7,z-6,r*.92) for x,y,z,r in path]
                if style=='spiky':
                    path = [(x*1.08,y,z+max(0,z-65)*.24,r) for x,y,z,r in path]
                # Keep the height over the part, taper the outer silhouette.
                shaped = []
                for x,y,z,r in path:
                    nape = smoothstep(76,-83,z)*smoothstep(-36,65,y)
                    lift = smoothstep(80,152,z)*smoothstep(56,-120,y)
                    if style == 'short':
                        # Let the lower layers follow the neck below the ear.
                        nape *= .82
                        y -= 8*smoothstep(20,-75,z)*smoothstep(52,122,y)
                    shaped.append((x*(1.04-.21*nape),y*(.944-.19*nape),
                                   z + 4*lift - 17*nape,r*(.91-.21*nape)))
                paths.append(shaped)
        elif style == 'bob':
            paths = bob_layers()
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
        elif style in ('bun','ponytail'):
            # Small combed sections gather at the tie. Keep a soft, loose
            # tendril in front of the ear on both pulled-back styles.
            for side in (-1,1):
                for i in range(4):
                    x = side*(14+29*i)
                    c = math.sqrt(1-(x/143)**2)
                    paths.append([(x*.80,-109*c,68*c,3),(x*.9,-126*c,94*c,16),
                        (x*1.04,-86*c,157*c,23),(x*1.16,18,181*c,23),(x*.94,96,147*c,20),
                        (x*.42,151,91*c,6),(x*.2,151,71,1)])
                for i in range(3):
                    paths.append([(side*57,-95,80+12*i,5),(side*94,-111,73+12*i,16),
                                  (side*136,-48,62+22*i,21),(side*144,24,53+21*i,19),
                                  (side*104,105,58+14*i,15),(side*36,147,70,2)])
                paths += [[(side*38,-86,133,4),(side*90,-104,94,19),
                           (side*120,-81,36,12),(side*112,-81,-31,1)],
                          [(side*78,-84,87,3),(side*119,-85,39,7),
                           (side*122,-88,-15,5),(side*114,-101,-48,1)],
                          [(side*92,-83,76,3),(side*136,-44,56,16),
                           (side*143,15,45,16),(side*112,96,44,11),(side*35,154,68,1)]]
            paths.append([(-52,-78,138,4),(-68,-130,95,8),(-86,-131,62,5),
                          (-103,-114,42,2),(-110,-90,14,1)])
            if style == 'ponytail':
                for i in range(-2,3):
                    paths.append([(i*8,149,74,4),(i*17,187,41,19),(i*18,206,-45,19),
                                  (i*15,185,-137,13),(i*13+24,157,-185+i*6,1)])
            else:
                for i in range(-2,3):
                    paths.append([(i*8,18,179,4),(i*16,34,223,15),
                                  (i*19,76,248-4*i*i,18),(i*17,118,218,15),
                                  (i*9,125,177,2)])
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
                    # The tucked locks curl back towards the centre at the
                    # ends. Carry the entire sweep behind the shoulder,
                    # including the tips that cross inside the temple.
                    if x > 0 and z < 45 and (x > 100 or z < -145):
                        y = max(y, 26 + 80*smoothstep(-80,-220,z))
                    elif x < 0 and z < -145:
                        # Route whole locks together, so a curled tip won't
                        # cut through the collar as the shoulders swing.
                        if path[-1][1] < -60:
                            y = min(y, -72 - 43*smoothstep(-145,-226,z))
                        else:
                            y = max(y, 96*smoothstep(-110,-220,z))
                    path[i] = (x,y,z,r)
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
        # Seed per cut so the two rigs and future exports have the same wisps.
        groom = random.Random(style) if style in ('short','bob') else None
        depth = .395 if groom else .50 if style == 'side' else .64
        pieces.extend(lock(hair,p,depth,groom=groom) for p in paths)
        styles[style] = join(pieces, 'Hair_'+style)
    styles['pixie' if WOMAN else 'slick'] = cropped_hair(hair)
    styles.update(flowing_hair(hair))
    styles.update(more_cuts(hair))
    styles.update(tucked)
    # Each model carries its own gender's cuts only: a player who kept the
    # other's gets the nearest (avatar.ts LEGACY_HAIR).
    for cut in (('short','side','spiky') if WOMAN else ('bob','long','ponytail','bun','tucked_bob','tucked_long','tucked_ponytail')):
        bpy.data.objects.remove(styles.pop(cut))
    for cut,ob in styles.items():
        if cut == 'bob':
            # More lift at the part. Shoulder-length outer layers curl
            # forward and close the gap between the jaw and the hem.
            for v in ob.data.vertices:
                x,y,z = v.co - HEAD_C
                hem = smoothstep(-.013,-.172,z)
                crown = smoothstep(.059,.17,z)
                # Stagger the ends, lifting just the front of the curl.
                flip = hem*smoothstep(-.02,-.16,y)
                v.co.z += .008*crown - .012*hem + .016*flip
                # Widen the arc through the cheek, turn in toward the nape.
                v.co.x *= 1 + .086*math.exp(-((z+.079)/.074)**2) + .019*crown
                v.co.y -= .008*hem*smoothstep(.11,.02,y)
                v.co.y += .021*hem*smoothstep(-.066,.075,y)
                v.co.z += .004*hem*smoothstep(.035,.146,y)
                v.co.z -= .009*hem*smoothstep(-.05,-.145,x)
                v.co.x += .015*hem*smoothstep(-.11,-.18,x)
                v.co.z += .005*hem*math.sin(27*y+22*x)
                v.co.y += .012*hem*smoothstep(-.07,-.16,x)
                v.co.z -= .011*hem*smoothstep(.164,.082,abs(x))*smoothstep(.02,-.12,y)
        shade_locks(ob)
    styles.update(beards(bpy.data.objects['HeadMesh']))
    return styles


def fall(a, end, *, part=(0,-20), width=24, root=5, spread=1., tip=.96, front=0, blunt=False, crown=168):
    """One lock from the part, over the skull and straight down. `a` is where
    it falls, in degrees round the head from the forehead (0) by the wearer's
    left ear (90); `end` the height of its tip."""
    t = math.radians(a)
    dx, dy = math.sin(t), -math.cos(t)
    rx, ry = 146*spread, (147 if dy < 0 else 163)*spread
    at = lambda k, z, w: (part[0]*(1-k)+dx*rx*k, part[1]*(1-k)+dy*ry*k, z, w)
    pts = [(part[0]+dx*10, part[1]+dy*10, crown, root), at(.34, crown+12, width), at(.70, crown-14, width*1.06), at(.93, 112, width*1.12)]
    if end < 60:
        pts.append(at(1.0, 62, width*1.1))
    z = 62
    while z - 75 > end:
        z -= 75
        pts.append(at(1.01, z, width))
    # Past the jaw, long hair lies behind the shoulders (or `front` of them).
    for i, (x, y, h, w) in enumerate(pts):
        drop = smoothstep(-95, -215, h)
        pts[i] = (x*(1-.1*drop), y + drop*((-112-y)*.8 if front else (112-y)*.75), h, w)
    x, y, h, w = pts[-1]
    if end < 60 and len(pts) > 5 or end < 40:
        k = tip
        drop = smoothstep(-95, -215, end)
        ex, ey = dx*rx*k*(1-.1*drop), dy*ry*k
        ey += drop*((-112-ey)*.8 if front else (112-ey)*.75)
        pts += [(ex, ey, end+12, width*(.86 if blunt else .55)), (ex, ey, end, width*.5 if blunt else 1)]
    else:
        ex, ey = dx*rx*(1.0 if end < 90 else .96), dy*ry*(1.0 if end < 90 else .96)
        pts[-1] = (ex*.97, ey*.97, max(end+34, 96), w)
        pts += [(ex, ey, end+9, width*(.8 if blunt else .5)), (ex*.99, ey*.99, end, width*.45 if blunt else 1)]
    return pts


def curl(x, y, z, size, turns, rng):
    """A loose ringlet lying against the skull at (x,y,z)."""
    n = Vector((x, y, z)).normalized()
    u = n.cross(Vector((0, 0, 1)))
    u = u.normalized() if u.length > .2 else Vector((1, 0, 0))
    v = n.cross(u)
    a0, sign = rng.uniform(0, math.tau), rng.choice((-1, 1))
    c = Vector((x, y, z))
    pts = []
    steps = 6
    for i in range(steps):
        t = i/(steps-1)
        a = a0 + sign*turns*math.tau*t
        r = size*(1.05-.7*t)
        p = c + u*(r*math.cos(a)) + v*(r*math.sin(a)) + n*(size*(.95*t-.35))
        pts.append((*p, size*(.30 if i == 0 else .52 if i < steps-1 else .12)))
    return pts


def over_skull(count, low, rng):
    """Even points over the scalp, down to height `low(n)` (unit direction)."""
    out = []
    for i in range(count):
        z = 1 - 1.55*(i+.5)/count
        r = math.sqrt(max(0, 1-z*z))
        a = i*2.39996 + rng.uniform(-.12, .12)
        n = Vector((r*math.cos(a), r*math.sin(a), z))
        if n.z > low(n):
            out.append(n)
    return out


def fade_shell(name, hair, side=.13, nape=-.45, front=.5, thick=.006, seg=96):
    """Clippered sides under the longer top of the short men's cuts."""
    def line(n):
        temple = smoothstep(-.25,.28,-n.y)
        return base.hairline_mix(n, front, nape+(side-nape)*temple, .34, .78)
    cap = base.hair_shell(name, hair, line, thick, seg=seg, rings=60)
    soften_hairline(cap)
    return cap


def more_cuts(hair):
    """Cuts added on 2026-12-31, so the crowd isn't six heads repeated."""
    out = {}
    rng = random.Random(1231)

    def build(style, cap, paths, depth=.5, groom=True, extra=()):
        g = random.Random(style) if groom else None
        out[style] = join([cap] + [lock(hair, p, depth, groom=g) for p in paths] + list(extra), 'Hair_'+style)

    def burns():
        return [lock(hair,[(s*112,-43,67,7),(s*121,-62,42,16),(s*124,-65,15,13),(s*120,-62,-10,9),(s*117,-55,-27,2)]) for s in (-1,1)]

    def back(low, n=9, a0=95, width=30, part=(0,20)):
        # Down the back of a short cut, tapering into the nape.
        return [fall(a0+(360-2*a0)*i/(n-1), low+18*abs(i/(n-1)*2-1), part=part, width=width, tip=.80, spread=.97) for i in range(n)]

    if WOMAN:
        def scalp(front=.40, low=-.6):
            cap = base.hair_shell('scalp', hair, lambda n: base.hairline_mix(n, front, low, .3, .7), .010)
            for v in cap.data.vertices:
                q = v.co-HEAD_C
                if abs(q.x)>.11 and -.065<q.y<.015 and -.06<q.z<.022:
                    v.co.x *= .84
            soften_hairline(cap)
            return cap
        def bangs(z=34, reach=46, n=7, width=17):
            return [fall(-reach+2*reach*i/(n-1), z+abs(i/(n-1)*2-1)*-9, part=(0,-34), width=width, blunt=True, spread=1.02) for i in range(n)]
        def under(end, n=7, a0=100, spread=.9):
            return [fall(a0+(360-2*a0)*i/(n-1), end, part=(0,20), width=44, spread=spread, blunt=True) for i in range(n)]

        # Blunt fringe, cheek-length sidelocks and a straight back.
        paths = bangs()
        for s in (-1,1):
            paths += [fall(s*60, -96, part=(0,-24), width=17, blunt=True, spread=1.03), fall(s*74, -100, part=(0,-10), width=19, blunt=True, spread=1.03)]
            paths += [fall(s*(94+i*17), -330, part=(0,8+i*4), width=27, blunt=True, spread=1.02) for i in range(5)]
        paths += [fall(180, -330, part=(0,30), width=30, blunt=True, spread=1.02)] + under(-322)
        build('hime', scalp(), paths, .42)

        # Parted in the middle, straight to the collarbone.
        paths = []
        for s in (-1,1):
            paths += [fall(s*(58+i*17), -178+i*3, part=(s*4,-60+i*17), width=23, spread=1.02, front=i<1, tip=.93, blunt=True) for i in range(7)]
            paths += [[(s*2,-84,156,4),(s*22,-124,150,17),(s*62,-141,116,19),(s*101,-120,70,18),(s*130,-84,18,16),(s*138,-66,-50,17),(s*131,-72,-112,18),(s*120,-88,-158,15),(s*117,-92,-172,6)],
                      [(s*2,-70,163,4),(s*36,-104,168,22),(s*88,-112,130,24),(s*126,-82,78,22),(s*144,-50,14,20),(s*146,-42,-56,20),(s*136,-52,-124,19),(s*127,-66,-168,13),(s*125,-70,-178,5)]]
        paths += [fall(180, -170, part=(0,40), width=28, blunt=True)] + under(-166)
        build('lob', scalp(.64), paths, .42)

        # Straight fringe and a short, even bob.
        paths = bangs(30, 50, 8, 17)
        for s in (-1,1):
            paths += [fall(s*(64+i*16.5), -92+i*3, part=(0,-20+i*7), width=22, blunt=True, spread=1.05, tip=.97) for i in range(7)]
        paths += [fall(180, -74, part=(0,30), width=26, blunt=True, spread=1.04)] + under(-70, spread=.95)
        build('okappa', scalp(), paths, .46)

        # Gathered low on each side, over the front of the shoulders.
        paths = bangs(38, 40, 6, 17)
        ties = []
        for s in (-1,1):
            for i in range(6):
                a = math.radians(50+i*25)
                x, y = s*146*math.sin(a), -150*math.cos(a)
                paths.append([(s*3,-50+i*24,168,5),(x*.62,y*.62,158,24),(x*.97,y*.97,95,27),(x*1.0,y*1.0,20,25),(s*128,22+y*.18,-60,17),(s*131,18,-88,7)])
            for i in range(5):
                k = i/4*math.tau
                cx, cy = 15*math.cos(k), 15*math.sin(k)
                paths.append([(s*131,18,-80,5),(s*146+cx,4+cy,-120,17),(s*143+cx*1.25,-50+cy*.9,-190,20),(s*128+cx,-96+cy*.7,-262,16),(s*118+cx*.4,-104+cy*.3,-330+8*i,1)])
            ties.append(ellipsoid('tie', (s*.133,HEAD_C.y+.017,HEAD_C.z-.088), (.021,.021,.012), hair, 16, 10))
        build('twin', scalp(.40,-.5), paths, .5, extra=ties)

        # One thick plait over the left shoulder.
        paths = []
        for s in (-1,1):
            for i in range(6):
                a = math.radians(42+i*25)
                x, y = s*145*math.sin(a), -149*math.cos(a)
                paths.append([(18+s*3,-80+i*26,163,5),(x*.62+6,y*.62,160,24),(x*.97,y*.97,96,26),(x*.99,y*.99,28,24),(x*.72+30,60+y*.35,-52,19),(84,66,-92,6)])
        for s in (-1,1):
            paths.append([(18,-86,158,5),(18+s*34,-124,142,20),(16+s*78,-126,104,21),(s*122,-78,62,20),(s*138,-20,28,16),(s*128,36,0,4)])
        paths += [[(20,-88,158,3),(66,-128,112,14),(104,-116,40,11),(116,-98,-28,6),(108,-100,-76,1)],
                  [(16,-88,158,3),(-40,-134,118,15),(-92,-120,62,11),(-118,-92,-4,5),(-112,-88,-44,1)]]
        spine = [Vector(p) for p in sample([Vector((84,66,-84)),Vector((128,44,-126)),Vector((142,-24,-176)),Vector((126,-92,-236)),Vector((108,-112,-300)),Vector((104,-108,-352))],12)]
        blobs = []
        for i in range(10):
            p = spine[int((i+.5)/10*(len(spine)-1))]
            r = 1-.045*i
            for s in (-1,1):
                paths.append([(p.x+s*22*r,p.y+7,p.z+28*r,4),(p.x+s*25*r,p.y-8*r,p.z+11*r,20*r),(p.x+s*7*r,p.y-17*r,p.z-12*r,20*r),(p.x-s*11*r,p.y-4,p.z-28*r,4)])
        e = spine[-1]
        paths += [[(e.x+i*5,e.y,e.z+4,5),(e.x+i*8,e.y-3,e.z-22,8),(e.x+i*4,e.y,e.z-48,1)] for i in (-1,0,1)]
        build('braid', scalp(.62,-.5), paths, .5, extra=blobs)

        # Big natural curls to the shoulder.
        paths = [curl(*(n.x*164,n.y*170+4,n.z*174+4), 33, 1.15, rng) for n in over_skull(88, lambda n: .56 if n.y < -.55 else .1 if n.y < -.2 else -.5, rng)]
        paths += [curl(-88+22*i, -146+abs(i-4)*9, 104-abs(i-4)*8+7*math.sin(i*2.3), 25, 1.1, rng) for i in range(9)]
        for s in (-1,1):
            for i in range(5):
                for j in range(3):
                    a = math.radians(66+i*26)
                    w = 1.02+.07*j
                    paths.append(curl(s*166*w*math.sin(a), -160*w*math.cos(a)+8*j, -18-52*j, 36, 1.2, rng))
        cap = base.hair_shell('scalp', hair, lambda n: base.hairline_mix(n, .66, -.7, .3, .7), .020)
        core = ellipsoid('core', (0,HEAD_C.y+.055,HEAD_C.z-.055), (.150,.108,.115), hair, 32, 20)
        build('curls', cap, paths, .8, groom=False, extra=[core])
        return out

    # Parted in the middle, the fringe falling to the cheekbones.
    paths = back(-66)
    for s in (-1,1):
        paths += [[(s*3,-70,160,4),(s*22,-124,172,17),(s*62,-150,132,20),(s*97,-138,78,16),(s*116,-108,22,8),(s*121,-94,-8,1)],
                  [(s*3,-58,163,5),(s*42,-98,180,23),(s*92,-114,142,24),(s*124,-92,82,19),(s*137,-62,28,8),(s*136,-52,4,1)],
                  [(s*4,-74,154,3),(s*16,-136,150,12),(s*48,-157,108,14),(s*78,-150,62,9),(s*96,-133,22,1)],
                  [(s*3,-30,166,5),(s*58,-52,181,27),(s*116,-54,140,27),(s*143,-34,84,22),(s*148,-14,38,11),(s*142,-6,8,1)],
                  [(s*3,4,168,5),(s*62,4,178,28),(s*122,10,136,28),(s*148,20,82,23),(s*146,32,34,14),(s*134,40,-4,1)],
                  [(s*3,34,166,5),(s*56,56,166,28),(s*108,74,124,28),(s*131,82,70,24),(s*126,84,18,16),(s*112,82,-32,1)]]
    build('curtain', fade_shell('cap', hair, .02), paths, .5, extra=burns())

    # A rounded mop to the eyebrows, clippered underneath.
    paths = back(-34, 9, 100, 31, (0,24))
    for i in range(9):
        a = -52+13*i
        paths.append(fall(a, 27+4*math.sin(i*2.3), part=(0,14), width=20, spread=1.06, crown=176))
    for i in range(7):
        a = -44+14.6*i
        paths.append(fall(a+4, 40+5*math.sin(i*1.7), part=(4,2), width=14, spread=1.10, crown=181))
    for s in (-1,1):
        paths += [fall(s*(66+i*17), 12-6*i, part=(0,18), width=25, spread=1.06, crown=175) for i in range(3)]
    build('mash', fade_shell('cap', hair, .05), paths, .46, extra=burns())

    # Short, choppy and brushed forward, clippered close at the sides.
    paths = []
    for row in range(6):
        for i in range(-3,4):
            u = i/3
            y = 96-36*row
            x = u*(96-6*abs(row-2.5)) + rng.uniform(-6,6)
            top = lambda q: 172*math.sqrt(max(.08, 1-(x/172)**2-(q/196)**2))
            lean = rng.uniform(-14,14)
            paths.append([(x,y+22,top(y+22)-6,5),(x+lean*.3,y-10,top(y-10)+9,18),(x+lean*.7,y-42,top(y-42)+15,15),(x+lean,y-66,top(y-66)+17+rng.uniform(0,9),1)])
    for i in range(-4,5):
        x = i*21
        d = abs(i)
        paths.append([(x*.9,-78,150-d*6,5),(x,-122+d*2,146-d*8,17),(x*1.05+3,-147+d*6,112-d*5,13),(x*1.06+rng.uniform(-7,7),-149+d*7,84-d*2+rng.uniform(-7,7),1)])
    build('crop', fade_shell('cap', hair, .12, -.35, .60), paths, .42, extra=burns())

    # Lifted off the forehead and rolled back, tight at the sides.
    paths = []
    for i in range(-4,5):
        u = i/4
        c = math.sqrt(1-(u*.66)**2)
        x = u*104
        paths.append([(x*.92,-108*c,100*c+6,8),(x*1.0,-146*c,136*c,21),(x*1.04+5,-138*c,196*c,26),(x*1.05+9,-70*c,214*c,28),(x*1.05+8,16,196*c,28),(x*1.02,96*c,142*c,20),(x*.95,132*c,92*c,1)])
    for i in range(-3,4):
        x = i*24
        paths.append([(x,-112,104-abs(i)*7,4),(x+5,-161,158-abs(i)*8,11),(x+11,-140,206-abs(i)*9,11),(x+15,-84,226-abs(i)*11,8),(x+17,-34,220-abs(i)*11,1)])
    build('quiff', fade_shell('cap', hair, .10, -.40, .66), paths, .5, extra=burns())

    # A permed top over short sides.
    low = lambda n: .60 if n.y < -.5 else .46 if n.y < .3 else .34
    paths = [curl(*(n.x*146,n.y*152+2,n.z*164+8), 23, 1.1, rng) for n in over_skull(120, low, rng)]
    paths += [curl(-66+22*i, -140+abs(i-3)*7, 82+6*math.sin(i*2.1), 19, 1.05, rng) for i in range(7)]
    build('perm', fade_shell('cap', hair, .06, -.45, .5, .010), paths, .8, groom=False, extra=burns())

    # Pulled up and tied at the crown.
    paths = []
    for s in (-1,1):
        for i in range(8):
            a = math.radians(9+i*24)
            x, y = s*137*math.sin(a), -140*math.cos(a)
            z0 = 92-68*smoothstep(0,5,i)-(62 if i > 5 else 0)
            paths.append([(x*.93,y*.93,z0,3),(x*1.02,y*1.02,z0+26,16),(x*.86,y*.80+14,134,22),(x*.36,y*.3+44,178,16),(s*5,62,184,4)])
    for i in range(6):
        a = i/6*math.tau
        paths.append([(0,62,176,8),(28*math.cos(a),66+26*math.sin(a),190,15),(30*math.cos(a+.7),68+28*math.sin(a+.7),216,17),(14*math.cos(a+1.4),68+13*math.sin(a+1.4),238,10),(0,68,240,3)])
    build('topknot', fade_shell('cap', hair, -.05, -.5, .52), paths, .5, extra=burns())

    # Bare on top, cropped round the sides and back.
    def ring(n):
        return base.hairline_mix(n, 2, -.5+.6*smoothstep(-.25,.28,-n.y), .3, .75)
    rim = base.hair_shell('rim', hair, ring, .010, seg=112, rings=80)
    bm = bmesh.new()
    bm.from_mesh(rim.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.co-HEAD_C).z > .080 - .035*smoothstep(.03,-.09,(v.co-HEAD_C).y)], context='VERTS')
    bm.to_mesh(rim.data)
    bm.free()
    build('thin', rim, [], .4, extra=burns())
    return out


def beards(head):
    """Facial hair grown out of the head's own surface, so it fits the jaw."""
    if WOMAN:
        return {}
    hair = mat('hair','#2b2320')
    def mask(kind, p):
        x, y, z = p
        ax = abs(x)
        front = smoothstep(40, -40, y)
        lips = 1 - math.exp(-((x/37)**4) - ((z+90)/12.5)**4)
        line = -108 + 70*smoothstep(52, 124, ax)
        jaw = smoothstep(line+9, line-9, z) * smoothstep(34, 6, y)
        stache = math.exp(-((ax-20)/24)**4 - ((z+77+.12*ax)/7.5)**4) * front
        chin = math.exp(-(ax/37)**4 - ((z+137)/27)**4) * front
        bridge = math.exp(-((ax-42)/8)**2 - ((z+101)/24)**2) * front
        if kind == 'full':
            return max(jaw, stache, bridge) * lips
        if kind == 'goatee':
            return max(chin, stache, bridge) * lips
        return stache
    out = {}
    for kind, thick in (('full', 9), ('goatee', 8), ('stache', 7)):
        ob = head.copy()
        ob.data = head.data.copy()
        ob.name = 'Beard_'+kind
        bpy.context.scene.collection.objects.link(ob)
        ob.data.materials.clear()
        ob.data.materials.append(hair)
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bm.normal_update()
        amount = {v: mask(kind, (v.co-HEAD_C)*1000) for v in bm.verts}
        moves = {}
        for v in bm.verts:
            p = (v.co-HEAD_C)*1000
            tuft = 1 + .16*math.sin(p.x*.62+p.z*.17) + .1*math.sin(p.x*1.31-p.z*.3)
            moves[v] = v.normal*((amount[v]*thick*tuft - 1.6)/1000)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if max(amount[v] for v in f.verts) < .06], context='FACES')
        for v in bm.verts:
            v.co += moves[v]
        uv = bm.loops.layers.uv.verify()
        for f in bm.faces:
            f.material_index = 0
            f.smooth = True
            for loop in f.loops:
                p = (loop.vert.co-HEAD_C)*1000
                loop[uv].uv = (p.x/62 % 8 * .12 + .02, .8)
        bm.to_mesh(ob.data)
        bm.free()
        for g in list(ob.vertex_groups):
            ob.vertex_groups.remove(g)
        out['beard_'+kind] = ob
    return out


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
            ring = [(side*(136+11*math.cos(a)), -40 + 7*math.cos(a),
                     -69 + 16*math.sin(a),4.1) for a in (i*math.tau/16 for i in range(17))]
            hoops.append(lock(mat('gold','#e4a746'),ring,.95))
        extras['Hoops'] = join(hoops, 'Hoops')
    # The bridge, hinges and rims share endpoints on the same curved
    # front. Round the corners of the square frames with a superellipse.
    frame = mat('frame','#2a2320')
    for kind in ('round','square'):
        power = 1 if kind=='round' else .43
        parts = [lock(frame,[(-18,-159,-8,2.4),(0,-165,-4,2.3),(18,-159,-8,2.4)],1)]
        for side in (-1,1):
            ring = []
            for i in range(33):
                a = i*math.tau/32
                def curve(t):
                    return math.copysign(abs(t)**power,t)
                x = 56+40*curve(math.cos(a))
                z = -13+(31 if kind=='round' else 27)*curve(math.sin(a))
                ring.append((side*x,-163+x*x*.002,z,2.8))
            parts.append(lock(frame,ring,1))
            parts.append(lock(frame,[(side*94,-145,-8,3.3),(side*104,-142,-7,3.3),
                (side*122,-102,-3,2.5),(side*136,-48,3,2.4),(side*141,-13,-4,2.3)],1))
        replace(extras,'Glasses_'+kind,parts)


def collar_point(side,material,tip):
    # Roll the fold continuously from the back of the neck to the point.
    vertices = [(side*x,y,z) for x,y,z in [
        (.048,.012,1.339),(.091,-.010,1.318),(.101,-.077,1.281),
        (.084,tip,1.208),(.043,tip+.027,1.244),(.060,-.059,1.314),
        (.075,tip+.012,1.273)]]
    faces = [(i,(i+1)%6,6) for i in range(6)]
    flap = mesh_object('collar',vertices,faces if side<0 else [f[::-1] for f in faces],material)
    solid = flap.modifiers.new('fold','SOLIDIFY')
    solid.thickness = .008
    bevel = flap.modifiers.new('rolled edge','BEVEL')
    bevel.width = .003
    bevel.segments = 3
    return base.bake(flap)


def tailor(clothes):
    # Open the shirt collar and fold its points down over the chest.
    trim = mat('trim','#f4f1e8')
    replace(clothes,'Collar',[collar_point(side,trim,-.099) for side in (-1,1)])
    for v in clothes['Lapels'].data.vertices:
        p = v.co
        p.x *= .80 + (p.z-1.12)*2.7
        p.y += .014
        p.z += .032
    # Shape the upper in sections from heel to toe. Keep the ankle
    # opening low enough for the foot to pivot in the walking clip.
    shoes = mat('shoes','#3a3330')
    sole = mat('sole','#32251e')
    laces = mat('laces','#efe2cc')
    pieces = []
    for x in (-.1,.1):
        def upper(profile, ankle=False, material=shoes):
            # Build upright, then turn the shoe forward. Otherwise the
            # section frame flips where the instep becomes horizontal.
            controls = [((x,y,z) if ankle else (x,z,-y),rx,r) for y,z,rx,r in profile]
            verts,faces = base.tube(controls,seg=20,sub=3,cap0=.32,cap1=.48)
            if not ankle:
                verts = [(v.x,-v.z,v.y) for v in verts]
            return mesh_object('upper',verts,faces,material)
        pieces.append(upper([(.061,.064,.042,.038),(.013,.073,.052,.053),
                             (-.044,.065,.053,.047),(-.100,.052,.054,.034),
                             (-.133,.047,.043,.026)]))
        # Follow the toe and heel instead of exposing square sole corners.
        pieces.append(upper([(.064,.019,.036,.015),(.042,.019,.052,.017),
                             (-.042,.019,.054,.017),(-.113,.020,.055,.017),
                             (-.145,.025,.037,.015)], material=sole))
        if WOMAN:
            pieces.append(upper([(.011,.074,.050,.054),(.010,.122,.047,.050),
                                 (.010,.155,.048,.054),(.010,.177,.049,.056),(.010,.182,.052,.057),(.010,.188,.051,.055)],ankle=True))
            pieces.append(base.rounded_box('heel',(x,.031,.013),(.097,.088,.026),sole,.29))
            pieces.append(base.rounded_box('zip',(x+math.copysign(.047,x),.016,.147),(.006,.009,.058),sole,.28))
            pieces.append(base.rounded_box('pull',(x,.057,.153),(.019,.011,.045),shoes,.35))
        else:
            pieces.append(upper([(.008,.071,.055,.056),(.008,.104,.054,.054),
                                 (.008,.116,.053,.055)],ankle=True))
            # Four canvas laces step up the instep.
            for i in range(4):
                pieces.append(ellipsoid('lace',(x,-.092+.016*i,.089+.009*i),
                                        (.029,.005,.004),laces,14,8))
            pieces.append(ellipsoid('tongue',(x,-.037,.101),(.032,.017,.024),shoes,16,10))
    replace(clothes,'Shoes',pieces)


def hands(fem, grip=False):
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
        # Extend the palm into the forearm through the turning wrist.
        add([(point(-.032,0),.026,.025),(point(.001,0),.029,.027),
             (point(.035,0),.026,.037),
             (point(.068,0),.019,.039),(point(.079,0),.016,.032)])
        for i,length in enumerate([.144,.153,.148,.134]):
            y = (i-1.5)*.019
            if grip and side < 0:
                add([(point(.071+.003*i,y),.014,.010),(point(.094-.003*i,y,.032),.012,.0095),
                     (point(.057,y,.063-.002*i),.010,.010)])
            else:
                add([(point(.067,y),.013,.010),(point(.107,y*1.05,.006),.010,.0095),
                     (point(length,y*1.19,.026+.006*i),.008,.008)])
        if grip and side < 0:
            add([(point(.019,-.020),.018,.017),(point(.046,-.038,.033),.016,.015),
                 (point(.067,-.022,.057),.012,.011)])
        else:
            add([(point(.027,-.024),.015,.017),(point(.059,-.045,.012),.014,.013),
                 (point(.092,-.054,.028),.010,.010)])
    return verts,faces


def hand_poses(body, scale):
    if WOMAN:
        return
    # The two hands are appended after remeshing the body. Both poses
    # have identical finger topology and keep the original wrist weights.
    closed, _ = hands(0, grip=True)
    start = len(body.data.vertices) - len(closed)
    body.shape_key_add(name='Basis')
    key = body.shape_key_add(name='strapGrip')
    wrist = base.arm_points(-1)[2]
    for i, v in enumerate(closed):
        if v.x < 0:
            key.data[start+i].co = wrist + (v-wrist)*scale


def backpack_for(name,body):
    # Fit the canvas bag to each build. The sling rides on the right shoulder.
    points = [v.co for v in body.data.vertices if 1.08<v.co.z<1.29 and abs(v.co.x)<.126]
    back = max(p.y for p in points)+.009
    front = min(p.y for p in points)-.031
    bag = mat('bag','#d29430')
    buckle = mat('frame','#2a2320')
    parts = [base.rounded_box('bag',(0,back+.066,1.12),(.255,.142,.324),bag,.36),
             base.rounded_box('pocket',(0,back+.141,1.056),(.20,.047,.145),bag,.4),
             base.rounded_box('flap',(0,back+.167,1.099),(.196,.009,.047),bag,.4)]
    if not WOMAN:
        for piece in parts:
            for v in piece.data.vertices:
                v.co.x -= .15
                v.co.z -= .125
        # Raised front pocket captures the strap as it wraps around the bag.
        parts += [
            base.rounded_box('gusset',(-.205,back+.002,.94),(.137,.047,.133),bag,.44,2),
            base.rounded_box('piping',(-.205,back-.022,.985),(.123,.006,.009),bag,.4),
            base.rounded_box('slider',(-.255,back-.027,.972),(.008,.006,.029),buckle,.34)]
        # Ease the canvas into folds at the base.
        for v in parts[0].data.vertices:
            x,y,z = v.co
            sag = smoothstep(1.04,.87,z)
            v.co.y += sag*.009*math.sin(100*z+23*x)
            v.co.z -= sag*(.014+.078*(x+.15))
    for side in ((-1,1) if WOMAN else (-1,)):
        path = [(back+.05,1.25,.105,.021),(back-.012,1.296,.11,.021),
                (.012,1.322,.116,.022),(-.064,1.302,.11,.022),
                (front+.016,1.25,.107,.022),(front,1.16,.112,.022),
                (front+.009,1.114,.119,.021),(front+.015,1.098,.12,.012),
                (-.085,1.029,.152,.012),(0.,1.01,.16,.012),(back+.032,1.026,.10,.012)]
        if not WOMAN:
            path = [(back+.068,1.14,.166,.024),(back-.015,1.28,.131,.024),
                    (.012,1.322,.126,.025),(-.064,1.307,.121,.025),
                    (front+.016,1.25,.123,.025),(front-.015,1.16,.128,.025),
                    (front-.022,1.101,.144,.022),(front-.019,1.071,.165,.013),
                    (-.100,1.019,.207,.013),(.012,.958,.221,.013),
                    (back+.026,.929,.226,.013)]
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
        buckle_x, buckle_y, buckle_z = (.119,front+.004,1.117) if WOMAN else (.150,front-.025,1.09)
        for label, depth, size, material in [
                ('adjuster',0,(.049,.019,.032),buckle),
                ('webbing',.009,(.035,.008,.015),bag)]:
            piece = base.rounded_box(label,(buckle_x*side,buckle_y-depth,buckle_z),size,material,.24)
            # Align the slide with the diagonal part of the sling.
            if not WOMAN:
                for v in piece.data.vertices:
                    x, z = v.co.x-buckle_x*side, v.co.z-buckle_z
                    v.co.x = buckle_x*side + .882*x + .471*z
                    v.co.z = buckle_z + .882*z - .471*x
            parts.append(piece)
    return join(parts,name)


def torso_profile(q):
    """Body rings and the garment fitting surface share these landmarks.
    Height, half-width, depth and front/back offset, in metres."""
    w, h, c, sh = q['waist'], q['hips'], q['chest'], q['sh']
    hip = q['butt']
    belly = q['belly']
    if WOMAN:
        return [
            (.833,.155*h,.100+.012*hip,.006+.005*hip),
            (.878,.165*h,.111+.017*hip,.012+.008*hip),
            (.925,.144*h,.099+.015*hip,.012),
            (.989,.106*w,.089*w+.034*belly,.004-.024*belly),
            (1.041,.112*w,.092*w+.024*belly,-.004-.016*belly),
            (1.105,.132*c,.098*c+.010*belly,-.007),
            (1.161,.151*sh*math.sqrt(c),.110*c,-.012),
            (1.222,.137*sh,.093*c,-.001),
            (1.263,.124*sh,.079,.006),
            (1.294,.077*sh,.061,.009)]
    return [
        (.835,.133*h,.100+.012*hip,.007*hip),
        (.884,.141*h,.106+.018*hip,.007+.01*hip),
        (.957,.144*w,.096*w+.033*belly,-.017*belly),
        (1.029,.142*w,.096*w+.031*belly,-.003-.022*belly),
        (1.110,.150*c*w**.34,.100*c+.018*belly,-.006-.009*belly),
        (1.177,.162*sh*math.sqrt(c),.109*c,-.005),
        (1.242,.153*sh,.087*c,.003),
        (1.289,.103*sh,.073,.008)]


def leg_profile(hip, knee, ankle, thigh, calf):
    # A narrower transition at the knee, a high calf sitting behind
    # the shin and a short, straight run into the boot.
    t = thigh * (.9 if WOMAN else 1.)
    c = calf * (.89 if WOMAN else 1.)
    inward = -.018 if hip.x>0 else .018
    if not WOMAN:
        # Ease over the knee and break the canvas above the sneakers.
        return [
            (hip+Vector((inward,0,.035)),.088*t,.095*t),
            (hip+Vector((inward*.6,.003,-.067)),.091*t,.106*t),
            (hip.lerp(knee,.53),.078*t,.086*t),
            (hip.lerp(knee,.83),.069*t,.074*t),
            (knee+Vector((0,-.003,.025)),.062*c,.064*c),
            (knee,.066*c,.068*c),
            (knee.lerp(ankle,.08),.059*c,.064*c),
            (knee.lerp(ankle,.33)+Vector((0,.009,0)),.062*c,.068*c),
            (knee.lerp(ankle,.72),.054*c,.056*c),
            (knee.lerp(ankle,.83),.048*c,.052*c),
            (knee.lerp(ankle,.89),.054*c,.055*c),
            (ankle,.052*c,.052*c)]
    return [
        (hip+Vector((inward,0,.035)),.087*t,.093*t),
        (hip+Vector((inward*.6,.003,-.067)),.092*t,.106*t),
        (hip.lerp(knee,.53)+Vector((0,-.006,0)),.079*t,.089*t),
        (hip.lerp(knee,.83),.062*t,.065*t),
        (knee+Vector((0,-.006,.008)),.053*c,.056*c),
        (knee.lerp(ankle,.14),.055*c,.057*c),
        (knee.lerp(ankle,.35)+Vector((0,.011,0)),.063*c,.067*c),
        (knee.lerp(ankle,.55)+Vector((0,.007,0)),.058*c,.059*c),
        (knee.lerp(ankle,.86),.039*math.sqrt(c),.039*math.sqrt(c)),
        (ankle,.037*math.sqrt(c),.039*math.sqrt(c))]


def walk_pose(pose, phase):
    # Swing close to the ribs, with the advancing foot nearer the centre
    # line. Keep some clearance for the wider builds and the skirt.
    for side, sign in (('Left',1),('Right',-1)):
        swing = phase*sign
        pose[side+'Arm'] = [(base.Y,sign*(35 if WOMAN else 32)),(base.X,17*swing-3)]
        pose[side+'ForeArm'] = [(base.HINGE,11+7*max(0,-swing))]
        base.add(pose,side+'UpLeg',(base.Y,sign*(2.2 + 1.7*swing)))


def finish_body(body):
    """Small, diagonal breaks at the knee and ankle follow the leg rig."""
    if WOMAN:
        return
    for v in body.data.vertices:
        x,y,z = v.co
        if z >= .79:
            continue
        side = 1 if x>0 else -1
        dx = abs(x) - .096
        # Folds collect above the shin and around the top of the shoe.
        phase = z + side*.38*dx + .12*y
        knee = math.exp(-((phase-.505)/.066)**2)
        cuff = math.exp(-((phase-.164)/.043)**2)
        fold = (.0048*knee + .0044*cuff)*math.sin(phase*119 + side)
        fold += .0036*knee*math.sin((z-.38*dx)*163)
        v.co.x += side*dx*fold/.06
        v.co.y += y*fold/.06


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
            return .056+.009*smoothstep(1.05,1.24,z)+.041*smoothstep(1.05,.84,z)

        verts, faces = [], []
        cols = 10
        for i in range(24):
            z = .830+i*.0198
            edge = opening(z)
            outer = (.123 if WOMAN else .156)*q['chest'] + .036*smoothstep(1.,.83,z)
            for j in range(cols):
                t = j/(cols-1)
                x = edge + (outer-edge)*t
                y = surface(min(x,outer-.025*smoothstep(.96,.835,z)),max(z,.894))
                fold = .006*math.sin(54*z+11*t+side)*smoothstep(1.22,.94,z)
                y -= (.021 + fold + .004*math.cos(11*t)) * (1-smoothstep(.5,1,t))
                y += .012*smoothstep(1.245,1.286,z) + .018*smoothstep(.78,1,t)
                verts.append((x*side,y,z+(.016*math.sin(t*3)+.016*side)*smoothstep(.965,.842,z)))
                if i and j:
                    k = i*cols+j
                    quad = (k-cols-1,k-cols,k,k-1)
                    faces.append(quad if side>0 else quad[::-1])
        panel = mesh_object('panel',verts,faces,top)
        solid = panel.modifiers.new('edge','SOLIDIFY')
        solid.thickness = .007
        pieces.append(base.bake(panel))
        if side==-1:
            for z in (.866,.947,1.038,1.120,1.202):
                x = opening(z)+.010
                pieces.append(ellipsoid('stud',(x,surface(x,max(z,.894))-.030,z-.014*smoothstep(.965,.842,z)),(.010,.005,.010),buttons,10,6))
        pieces.append(collar_point(side,top,surface(.083,1.208)-.035))
        if side == 1:
            # Patch pocket and turned welt on the open overshirt.
            pocket = []
            for z in (1.053,1.127,1.133,1.144):
                for j in range(7):
                    x = .081+.010*j
                    depth = surface(x,z) - .034 + .001*j - (.003 if z >= 1.133 else 0)
                    pocket.append((x,depth,z+(.003*abs(3-j) if z < 1.1 else 0)))
            faces = [(k,k+1,k+8,k+7) for k in range(21) if k%7<6]
            flap = mesh_object('pocket',pocket,faces,top)
            thickness = flap.modifiers.new('hem','SOLIDIFY')
            thickness.thickness = .005
            pieces.append(base.bake(flap))
        sh,el,_,_ = base.arm_points(side)
        along = (el-sh).normalized()
        scale = q['arm']*(.84 if WOMAN else .94)
        def sleeve(profile):
            controls = [(sh+along*t,r*scale,r*scale) for t,r in profile]
            verts, faces = base.tube(controls,seg=24,sub=4,cap0=.16,cap1=.05)
            # Bunch the long sleeve diagonally above its rolled cuff.
            for i, v in enumerate(verts):
                point = Vector(v)
                t = (point-sh).dot(along)
                radial = point-sh-t*along
                fold = math.sin(136*t + 37*radial.y + 22*radial.z)
                fullness = smoothstep(.12,.205,t)*smoothstep(.272,.239,t)
                verts[i] = point + radial*(fullness*(.065*fold+.06))
            return mesh_object('sleeve',verts,faces,top)
        pieces.append(sleeve([(-.024,.046),(.026,.072),(.105,.067),(.173,.066),
                              (.216,.074),(.24,.069),(.256,.077),(.267,.069),
                              (.272,.077),(.301,.075),(.309,.059)]))
        cuffs.append(sleeve([(-.024,.041),(.014,.070),(.055,.072),(.114,.061),(.134,.057),(.139,.062),(.15,.062),(.156,.053)]))
    return [join(pieces,'Coat_'+bid), join(cuffs,'Cuffs_'+bid)]


def skirt_weights(co):
    # Share the centre panel across both thighs to round the hem in stride.
    left = smoothstep(-.113,.113,co.x)
    legs = .72*smoothstep(.95,.62,co.z)
    return {'Hips': 1-legs, 'LeftUpLeg': left*legs, 'RightUpLeg': (1-left)*legs}


def drape(skirt):
    # Both layers of the hem follow the same folds.
    for v in skirt.data.vertices:
        p = v.co
        angle = math.atan2(p.x,p.y)
        phase = 8*angle + p.z*4.1 + .72*math.sin(3*angle)
        wave = math.cos(phase) - .25*math.cos(2*phase+.6) + .31*math.sin(5*angle)
        amt = smoothstep(.9,.52,p.z)
        # Ease the doubled waist into the fitted top and gather the hem.
        waist = smoothstep(.824,.962,p.z)
        p.xy *= 1 - .248*waist + amt * (-.075 + .075*wave)
        if skirt.name.startswith('Dress_'):
            # Bury the top ring under the bodice, including the midpoints
            # between the front and side axes of the elliptical waist.
            p.xy *= 1 - .132*smoothstep(.898,.949,p.z)
            p.z += amt*(.035 + .005*wave - .008*math.cos(3*angle))
            # Tension lines run diagonally from the hip, softening at the hem.
            pull = p.z-.758-.47*p.x
            folds = .0042*math.sin(pull*107+12*p.x)*math.exp(-((pull-.024)/.063)**2)
            p.y -= (amt*.018+folds)*smoothstep(-.05,-.14,p.y)
        else:
            p.z += .006 * amt * wave
    # Ease the hip rings into one another, retaining the folds at the hem.
    mesh = skirt.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    # Orient the turned edges consistently with both cloth surfaces.
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    hips = [v for v in bm.verts if .809 < v.co.z < .948]
    for _ in range(3):
        bmesh.ops.smooth_vert(bm, verts=hips, factor=.78, use_axis_x=True,
                              use_axis_y=True, use_axis_z=False)
    bm.to_mesh(mesh)
    bm.free()


if __name__ == '__main__':
    if not base.GENDER:
        raise SystemExit('Specify --gender male or --gender female')
    base.HEAD_SCALE = 1
    if '--out' not in base.argv:
        base.OUT = os.path.join(base.ROOT, 'public', 'characters',
                                'pocket-woman.glb' if WOMAN else 'pocket-man.glb')
    # Give the clothes a little ease through the chest and waist.
    for _, proportions in base.BODY_TYPES[base.GENDER]:
        for key, weight in [('chest',1.04),('waist',1.045 if WOMAN else 1.09),
                            ('bust',1.38),('pecs',1.27),
                            ('neck',.94 if WOMAN else .91), ('arm',.99),('fore',.985),
                            ('calf',1.06),('hand',.90 if WOMAN else .94)]:
            proportions[key] = proportions.get(key,base.BODY_BASE[key])*weight
    base.main(sys.modules[__name__])
