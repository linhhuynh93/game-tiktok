"""Workbench renders of a .blend from a few angles: Blender -b file.blend --python preview.py -- outdir [pose]"""
import sys, math, bpy
from mathutils import Vector
argv = sys.argv[sys.argv.index("--") + 1:]
out = argv[0]
pose = argv[1] if len(argv) > 1 else ""
sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"
sc.display.shading.light = "STUDIO"; sc.display.shading.color_type = "SINGLE"
sc.display.shading.single_color = (0.9, 0.7, 0.58)
sc.render.resolution_x = 640; sc.render.resolution_y = 640
arm = bpy.data.objects.get("HandArmature")
if pose and arm:
    import json
    for name, (ax, deg) in json.loads(pose).items():
        pb = arm.pose.bones[name]; pb.rotation_mode = "XYZ"
        setattr(pb.rotation_euler, "xyz"[ax], math.radians(deg)) if False else None
        r = list(pb.rotation_euler); r[ax] = math.radians(deg); pb.rotation_euler = r
cam_data = bpy.data.cameras.new("c"); cam_data.type = "ORTHO"; cam_data.ortho_scale = 3.2
cam = bpy.data.objects.new("c", cam_data); sc.collection.objects.link(cam); sc.camera = cam
target = Vector((0, 0.55, 0))  # hand-space (0,0,0.55) -> blender (0,0.55,0)
views = {"top": Vector((0, 0, 1)), "palm": Vector((0, 0, -1)), "side": Vector((-1, 0, 0.2)), "persp": Vector((0.6, -0.8, 0.9))}
for n, d in views.items():
    cam.location = target + d.normalized() * 10
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = f"{out}/hand_{n}.png"
    bpy.ops.render.render(write_still=True)
