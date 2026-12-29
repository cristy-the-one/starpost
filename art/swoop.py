"""Render the signed bank cycle for depth manoeuvres from the poster scene.

    blender -b --factory-startup --disable-autoexec Starpost.blend --python art/swoop.py

Only the in-memory copy changes. Entries 00..16 cover rear to front,
centred on the cruise pose at 08. Anchor units match the 1000px cockpit.
"""
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Matrix

# Reuse the turn rig, including articulated ears, paws and flexible scarf.
sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode = True
import turn as rig

scene, ship, cam = rig.sc, rig.ship, rig.cam
output = rig.root / 'assets' / 'swoop'
lens = cam.data.lens


def arrange(i):
    depth = (i - 8) / 8
    amount = abs(depth)
    # Pippa looks into the forward bank and glances over her shoulder
    # on the way out. Her gaze follows a shallower arc than the hull.
    rig.half = 8 / (.69 if depth > 0 else .67)
    rig.arrange(i - 8)
    yaw = -.84 * depth if depth > 0 else -1.25 * depth
    bank = (-.57 if depth > 0 else .44) * amount
    pitch = (-.09 if depth > 0 else .03) * amount
    ship.matrix_world = (Matrix.Rotation(yaw, 4, 'Z')
                         @ Matrix.Rotation(pitch, 4, 'Y')
                         @ Matrix.Rotation(bank, 4, 'X')
                         @ rig.world[ship.name])
    # Unroll the poster's diagonal view as the tail swings into frame.
    cam.matrix_world = rig.camera @ Matrix.Rotation(rig.level * amount, 4, 'Z')
    cam.data.shift_x = 0
    cam.data.shift_y = -.03 * amount if depth < 0 else 0
    cam.data.lens = lens
    bpy.context.view_layer.update()
    poses = {name: rig.screen(bpy.data.objects[obj].matrix_world.translation)
             for name, obj in rig.lights.items()}
    x, y = [a-b for a, b in zip(poses['nose'], poses['engine'])]
    roll = -math.atan2(y, x)
    return dict(file=f'{i:02d}.webp', roll=round(roll, 6), **poses)


def render():
    rig.config()
    output.mkdir(exist_ok=True, parents=True)
    poses = []
    for i in range(17):
        pose = arrange(i)
        poses.append(pose)
        scene.render.filepath = str(output / pose['file'])
        bpy.ops.render.render(write_still=True)
    (output / 'anchors.json').write_text(json.dumps(poses, indent=2)+'\n', encoding='utf-8')


if __name__ == '__main__':
    render()
