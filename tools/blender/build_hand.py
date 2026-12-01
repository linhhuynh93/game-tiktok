"""Builds the giant streamer hand (skinned mesh + armature) and exports it as FBX for Unity.

Run headless:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/build_hand.py -- <out.fbx> [out.blend]

Everything is authored in Unity *hand space* (HandRig convention): wrist at the origin,
fingers along +Z, palm facing -Y, thumb on -X (right hand). U() converts to Blender space so
that the FBX lands in Unity in the same orientation. Bone names are what HandRig looks for.
Dimensions match the old procedural hand (1 unit = 10 cm on the table) so gameplay tuning holds.
"""
import math, sys
import bpy, bmesh
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT_FBX = argv[0] if argv else "/tmp/hand.fbx"
OUT_BLEND = argv[1] if len(argv) > 1 else None

# Unity hand space (left-handed, Y up) -> Blender (right-handed, Z up).
def U(x, y=None, z=None):
    if y is None: x, y, z = x
    return Vector((x, z, y))

VOXEL = 0.016
TARGET_FACES = 16000
FOREARM_LEN = 30.0
THUMB_BIND_YAW, THUMB_BIND_PITCH = -30.0, 10.0

# name, knuckle (hand space), phalanx lengths, radius
FINGERS = [
    ("Index",  (-0.30, 0.02, 0.95), (0.42, 0.26, 0.20), 0.088),
    ("Middle", (-0.10, 0.03, 0.98), (0.46, 0.30, 0.22), 0.091),
    ("Ring",   ( 0.10, 0.02, 0.95), (0.43, 0.28, 0.20), 0.086),
    ("Pinky",  ( 0.28, 0.00, 0.87), (0.33, 0.21, 0.18), 0.074),
]
THUMB = ("Thumb", (-0.40, -0.06, 0.22), (0.36, 0.30, 0.24), 0.108)

def unity_euler_dir(pitch, yaw):
    """Quaternion.Euler(pitch, yaw, 0) * forward, Unity conventions."""
    p, y = math.radians(pitch), math.radians(yaw)
    return Vector((math.sin(y) * math.cos(p), -math.sin(p), math.cos(y) * math.cos(p)))

def chains():
    """Yields (name, [joint positions..., tip]) in hand space."""
    out = []
    for name, k, lens, r in FINGERS:
        pts = [Vector(k)]
        for L in lens: pts.append(pts[-1] + Vector((0, 0, L)))
        out.append((name, pts, r))
    name, k, lens, r = THUMB
    d = unity_euler_dir(THUMB_BIND_PITCH, THUMB_BIND_YAW)
    pts = [Vector(k)]
    for L in lens: pts.append(pts[-1] + d * L)
    out.append((name, pts, r))
    return out

# ------------------------------------------------------------------ geometry
# Metaballs blend overlapping shapes into smooth organic forms. The palm/forearm is one
# metaball family and each finger its own (families don't melt into each other, so fingers
# keep their gaps); the converted meshes are simply joined.
bpy.ops.wm.read_factory_settings(use_empty=True)
RES = 0.022

def family(name):
    mb = bpy.data.metaballs.new(name)
    mb.resolution = RES; mb.render_resolution = RES; mb.threshold = 0.6
    ob = bpy.data.objects.new(name, mb)
    bpy.context.scene.collection.objects.link(ob)
    return mb

def blob(mb, center, radii, stiff=2.0):
    e = mb.elements.new(type="ELLIPSOID")
    e.co = U(center); e.radius = 1.0; e.stiffness = stiff
    # hand-space radii -> blender axes (x->x, y->z, z->y; signs irrelevant)
    e.size_x, e.size_y, e.size_z = radii[0], radii[2], radii[1]
    return e

def stick(mb, a, b, r, flat=1.0, stiff=2.0):
    """Capsule from a to b (hand space). Metaball capsules run along local X."""
    a, b = U(a), U(b)
    d = b - a
    e = mb.elements.new(type="CAPSULE")
    e.co = (a + b) * 0.5; e.radius = r; e.stiffness = stiff
    e.size_x = d.length * 0.5
    q = Vector((1, 0, 0)).rotation_difference(d.normalized())
    # roll so the flattened axis is hand Y (blender Z)
    e.rotation = q
    return e

# Metaball surfaces sit inside the nominal radius; compensate.
K = 1.55
KF = 1.8  # fingers (thin shapes lose more)
body = family("Body")
blob(body, (0.0, -0.01, 0.50), (0.44*K, 0.15*K, 0.40*K))     # palm
blob(body, (-0.02, 0.01, 0.82), (0.44*K, 0.12*K, 0.16*K))    # knuckle ridge
blob(body, (0.03, -0.03, 0.20), (0.40*K, 0.15*K, 0.26*K))    # heel
blob(body, (-0.28, -0.08, 0.33), (0.17*K, 0.13*K, 0.25*K))   # thenar
stick(body, (0, -0.01, 0.10), (0, -0.01, -1.2), 0.31*K)      # wrist
stick(body, (0, -0.01, -1.2), (0, -0.01, -FOREARM_LEN), 0.37*K)
for name, pts, r in chains():
    if name == "Thumb":
        # metacarpal: thenar flows into the thumb's first joint
        stick(body, (-0.22, -0.07, 0.22), pts[0] + (pts[1] - pts[0]) * 0.25, r*K*1.05)
        # web between thumb and index: thin blobs along thumb_1 -> index knuckle
        idx = Vector(FINGERS[0][1])
        for t in (0.1, 0.3, 0.5, 0.7):
            c = pts[1].lerp(idx + Vector((0.02, -0.02, -0.1)), t)
            blob(body, c, (0.13*K, 0.065*K, 0.17*K))
        continue
    stick(body, pts[0] - Vector((0, 0, 0.12)), pts[0] + Vector((0, 0, 0.06)), r*KF)

for name, pts, r in chains():
    fam = family(name + "Geo")
    for i in range(3):
        ri = r * (1.0 - 0.07 * i) * KF
        d = (pts[i+1] - pts[i]).normalized()
        # trim each capsule at the joints so overlapping fields don't bulge into beads
        a = pts[i] + d * (ri * 0.22 if i else -0.02)
        b = pts[i+1] - d * (ri * 0.22 if i < 2 else ri * 0.5)
        stick(fam, a, b, ri)

bpy.context.view_layer.update()
meshes = []
for ob in [o for o in bpy.context.scene.objects if o.type == "META"]:
    if ob.data.elements and ob.name.split(".")[0] in [m.name for m in bpy.data.metaballs]:
        pass
dg = bpy.context.evaluated_depsgraph_get()
for ob in list(bpy.context.scene.objects):
    if ob.type != "META": continue
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    if len(me.vertices) == 0: continue
    o = bpy.data.objects.new(ob.name + "_m", me); bpy.context.scene.collection.objects.link(o)
    meshes.append(o)
for ob in list(bpy.context.scene.objects):
    if ob.type == "META": bpy.data.objects.remove(ob)
bpy.ops.object.select_all(action="DESELECT")
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
obj.name = "HandMesh"; mesh = obj.data; mesh.name = "HandMesh"
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode="OBJECT")
ratio = min(1.0, TARGET_FACES / max(1, len(mesh.polygons)))
m = obj.modifiers.new("Decimate", "DECIMATE"); m.ratio = ratio
bpy.ops.object.modifier_apply(modifier=m.name)
bpy.ops.object.shade_smooth()
print(f"[hand] faces={len(mesh.polygons)} verts={len(mesh.vertices)}")

# ------------------------------------------------------------------ armature
arm_data = bpy.data.armatures.new("HandArmature")
arm = bpy.data.objects.new("HandArmature", arm_data)
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones

def bone(name, head, tail, parent=None, deform=True):
    b = eb.new(name); b.head = U(head); b.tail = U(tail); b.roll = 0.0
    b.parent = eb[parent] if parent else None
    b.use_deform = deform
    return b

segments = []  # (bone, a, b) in hand space, for skin weights
bone("Wrist", (0, 0, 0), (0, 0, 0.5))
bone("Forearm", (0, 0, 0), (0, 0, -3.0), "Wrist")
bone("PalmCenter", (0, -0.16, 0.55), (0, -0.16, 0.65), "Wrist", deform=False)
segments.append(("Forearm", Vector((0, 0, -0.12)), Vector((0, 0, -FOREARM_LEN))))
for name, pts, r in chains():
    segments.append(("Wrist", Vector((0, 0, -0.05)), pts[0] if name != "Thumb" else pts[0] + (pts[1] - pts[0]) * 0.1))
    parent = "Wrist"
    for i in range(3):
        bone(f"{name}_{i}", pts[i], pts[i + 1], parent)
        segments.append((f"{name}_{i}", pts[i], pts[i + 1]))
        parent = f"{name}_{i}"
    tip = pts[3] + (pts[3] - pts[2]).normalized() * 0.05
    bone(f"{name}_Tip" if name in ("Index", "Thumb") else f"{name}_End", pts[3], tip, parent, deform=False)
bpy.ops.object.mode_set(mode="OBJECT")

# ------------------------------------------------------------------ skin weights
# Inverse-distance to each bone's segment (sharp falloff, top 3 bones). Deterministic and
# robust headless, unlike bone heat.
def seg_dist(p, a, b):
    ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length

groups = {n: obj.vertex_groups.new(name=n) for n in {s[0] for s in segments}}
inv = Matrix.Identity(3)
for v in mesh.vertices:
    b = v.co
    p = Vector((b.x, b.z, b.y))  # back to hand space (inverse of U)
    best = {}
    for n, a, c in segments:
        d = max(seg_dist(p, a, c), 1e-4)
        w = d ** -8
        best[n] = max(best.get(n, 0.0), w)
    top = sorted(best.items(), key=lambda kv: -kv[1])[:3]
    tot = sum(w for _, w in top)
    for n, w in top:
        if w / tot > 0.01: groups[n].add([v.index], w / tot, "REPLACE")

obj.parent = arm
mod = obj.modifiers.new("Armature", "ARMATURE"); mod.object = arm

mat = bpy.data.materials.new("HandSkin")
mat.use_nodes = True
mesh.materials.append(mat)

# ------------------------------------------------------------------ export
if OUT_BLEND: bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.fbx(
    filepath=OUT_FBX, use_selection=True, object_types={"ARMATURE", "MESH"},
    apply_unit_scale=True, apply_scale_options="FBX_SCALE_ALL", bake_space_transform=False,
    axis_forward="-Z", axis_up="Y", add_leaf_bones=False, primary_bone_axis="Y", secondary_bone_axis="X",
    use_armature_deform_only=False, bake_anim=False, mesh_smooth_type="FACE", use_tspace=False)
print("[hand] exported", OUT_FBX)
