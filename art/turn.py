"""Render the free-flight bank from Starpost.blend, keeping the scene on disk intact.

    blender -b --factory-startup --disable-autoexec Starpost.blend --python art/turn.py
"""
import json
import math
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parents[1]
output = root / 'assets' / 'turn'
sc = bpy.context.scene
cam = sc.camera
objects = bpy.data.objects
ship = objects['Skylark assembly']
head = objects['Pippa - helmet shell']
world = {obj.name: obj.matrix_world.copy() for obj in objects}
ribbons = [objects[f'Pippa - ribbon {j}'] for j in range(2)]
cloth = [[v.co.copy() for v in obj.data.vertices] for obj in ribbons]
camera = cam.matrix_world.copy()
heading = math.atan2(camera.translation.y, camera.translation.x)
level = math.atan2(-camera[2][0], camera[2][1])
neutral = .397
half = 8
shift_x = cam.data.shift_x
lights = {
    'engine': 'Engine - plasma',
    'near': 'Comet - jet near',
    'far': 'Comet - jet far',
    'nose': 'Nose - guiding light',
    'tail': 'Tail - beacon'
}


def around(point, angle, axis):
    return Matrix.Translation(point) @ Matrix.Rotation(angle, 4, axis) @ Matrix.Translation(-point)


def screen(point):
    u, v, _ = world_to_camera_view(sc, cam, point)
    return [round(1000*u, 2), round(1000*(1-v), 2)]


def arrange(i):
    t = i / half
    yaw = Matrix.Rotation(heading*t, 4, 'Z')
    ship.matrix_world = yaw @ world[ship.name]
    # Keep the pilot looking into the turn, compensating the rotation of the rocket.
    # Her head starts angled to the side in the original poster pose.
    pivot = world[head.name].translation
    lift = around(pivot, .89*t, 'Z')
    tilt = around(Vector((0,0,.42)), -.0113+.075*math.sin(math.pi*t), 'Y')
    lean = around(pivot, .267*t, 'X')
    change = yaw @ tilt @ lean @ lift
    bpy.context.view_layer.update()
    head.matrix_world = change @ world[head.name]
    bpy.context.view_layer.update()
    for j, side in enumerate(('port', 'starboard')):
        ear = objects[f'Pippa - {side} ear']
        base = world[f'Ear collar - {side}'].translation
        flick = (.092*math.sin(j*.9) - .064*math.cos(j))*(1-t) - .22*math.sin(math.pi*t)
        ear.matrix_world = change @ around(base, flick, (0,1,.2)) @ world[ear.name]

    # Pippa slides her mittens around the rim of the cockpit as she turns.
    for j, side in enumerate(('left','right')):
        paw = objects['Pippa - mitten '+side]
        rest = world[paw.name]
        loc = rest.translation
        initial = math.atan2(loc.y/.30, loc.x/.38)
        delta = ((2*j-1)*.81-initial)*t
        angle = initial+delta
        radius = (1-t)*math.hypot(loc.y/.3,loc.x/.38)+t
        target = Vector((.38*radius*math.cos(angle), .30*radius*math.sin(angle), loc.z))
        paw.matrix_world = yaw @ Matrix.Translation(target-loc) @ around(loc, delta, 'Z') @ rest

    # Slip the antenna back behind the helmet, keeping its joint on the earpiece.
    socket = world['Radio - socket'].translation
    bend = around(lift @ socket, -1.47*t*t, 'Y')
    for name in ('Radio - whip', 'Radio - bobble'):
        objects[name].matrix_world = yaw @ tilt @ lean @ bend @ lift @ world[name]

    # Continue the first scarf ripple from the ordinary flight cycle.
    for j, ribbon in enumerate(ribbons):
        for v, rest in zip(ribbon.data.vertices, cloth[j]):
            u = max(0, (-rest.x-30)/80)
            arc = 4*t - 7*u
            swell = math.sin(arc + j*.35)
            v.co.y = rest.y - u*(7*swell+3.4*math.cos(2*t-4*u))
            v.co.x = rest.x + 2.4*u*math.sin(arc+.6)
            v.co.z = rest.z + 2.2*u*math.cos(arc)
        ribbon.data.update()

    # Ease the original camera into a level, frontal view. The remaining roll
    # is applied by the renderer at the game's normal sprite pivot.
    cam.matrix_world = camera @ Matrix.Rotation(level*t, 4, 'Z')
    cam.data.shift_x = shift_x + .0043*t
    bpy.context.view_layer.update()
    return dict(file=f'{i:02d}.webp', mirror=False, roll=round(neutral*(1-t), 6),
                **{name: screen(objects[ob].matrix_world.translation) for name, ob in lights.items()})


def config():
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
    sc.render.resolution_x = sc.render.resolution_y = 480
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'WEBP'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.quality = 91
    sc.render.image_settings.color_depth = '8'


def render():
    config()
    output.mkdir(exist_ok=True, parents=True)
    poses = []
    for i in range(half+1):
        pose = arrange(i)
        poses.append(pose)
        sc.render.filepath = str(output / pose['file'])
        bpy.ops.render.render(write_still=True)
    poses += [dict(p, mirror=True) for p in poses[-2::-1]]
    (output / 'anchors.json').write_text(json.dumps(poses, indent=2)+'\n', encoding='utf-8')


if __name__ == '__main__':
    render()
