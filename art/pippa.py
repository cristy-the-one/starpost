"""Render the flight cycle from Starpost.blend. Run with Blender in background mode.
Changes are only applied in memory. Use the original camera, optics and lighting.
"""
import bpy
import sys
import math
from mathutils import Matrix, Vector
from math import sin, cos, pi
from pathlib import Path

root = Path(__file__).resolve().parents[1]
output = root / 'assets' / 'pippa'
output.mkdir(exist_ok=True, parents=True)
sc = bpy.context.scene
objects = bpy.data.objects
settings = bpy.context.preferences.addons['cycles'].preferences
try:
    settings.compute_device_type = 'OPTIX'
    settings.refresh_devices()
    for device in settings.devices:
        device.use = device.type == 'OPTIX'
    sc.cycles.device = 'GPU' if any(d.use for d in settings.devices) else 'CPU'
except TypeError:
    sc.cycles.device = 'CPU'
sc.cycles.samples = 12
sc.cycles.use_denoising = True
sc.cycles.use_adaptive_sampling = False
sc.cycles.seed = 13
sc.render.use_persistent_data = True
sc.render.resolution_percentage = 100
sc.render.resolution_x = sc.render.resolution_y = 1000
sc.render.film_transparent = True
sc.render.image_settings.file_format = 'WEBP'
sc.render.image_settings.color_mode = 'RGBA'
sc.render.image_settings.quality = 91
sc.render.image_settings.color_depth = '8'

world = {o.name: o.matrix_world.copy() for o in objects}
head = objects['Pippa - helmet shell']
ribbons = [objects['Pippa - ribbon '+str(i)] for i in range(2)]
ribbon_positions = [[v.co.copy() for v in o.data.vertices] for o in ribbons]

def around(point, angle, axis):
    return Matrix.Translation(point) @ Matrix.Rotation(angle, 4, axis) @ Matrix.Translation(-point)

def pose(i):
    # 0..47 cruise, 48..59 wink and perk up, 60..71 tuck into the wind.
    wink = sin(pi*(i-48)/11)**2 if 48 <= i < 60 else 0
    dash = sin(pi*(i-60)/11)**.55 if i>=60 else 0
    phase = 2*pi*(i if i<48 else i%12)/48
    twitch = math.exp(-((i-12)/3)**2)
    blink = math.exp(-((i-33)/1.08)**2)
    tilt = around(world[head.name].translation, -.11 * sin(phase) - .055 * twitch - .12*wink + .31*dash, 'Z')
    nod = around(Vector((0,0,.42)), .057*sin(2*phase-.2) + .075*blink + .19*dash - .09*wink, 'Y')
    change = nod @ tilt
    head.matrix_world = change @ world[head.name]
    bpy.context.view_layer.update()
    for j,side in enumerate(('port','starboard')):
        ear=objects[f'Pippa - {side} ear']
        base = world[f'Ear collar - {side}'].translation
        # The two ears lead each other, with a quick flick on the near side.
        flick = .092*sin(phase*3+j*.9) - .064*cos(phase*2+j) - .21*twitch*(1-j) - .77*dash + wink*(.32-.55*j)
        ear.matrix_world = change @ around(base, flick, (0,1,.2)) @ world[ear.name]
        eye = objects[f'Onyx - {side} eye']
        closing = max(blink, min(1.0, wink*1.6)*(1-j))
        eye.scale.y = 1 - .9*closing
        eye.scale.z = 1 - .36*closing
        for child in eye.children:
            child.hide_render = closing > .7
    # Propagate a travelling wave from the scarf knot to both loose ends.
    for j, o in enumerate(ribbons):
        for v, rest in zip(o.data.vertices, ribbon_positions[j]):
            u=max(0,(-rest.x-30)/80)
            swell=sin(phase*4-7*u+j*.35)
            v.co.y = rest.y - u*(7*swell+3.4*cos(2*phase-4*u))
            v.co.x = rest.x + 2.4*u*sin(phase*4-7*u+.6)
            v.co.z = rest.z + 2.2*u*cos(phase*4-7*u)
        o.data.update()
    bpy.context.view_layer.update()

frames = range(72)
if '--' in sys.argv:
    frames = [int(arg) for arg in sys.argv[sys.argv.index('--')+1:]]
for i in frames:
    pose(i)
    sc.render.filepath = str(output / f'{i:02d}.webp')
    bpy.ops.render.render(write_still=True)
