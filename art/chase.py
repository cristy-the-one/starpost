"""Render the chase camera from Starpost.blend, keeping all edits in memory.

    blender -b --factory-startup --disable-autoexec Starpost.blend --python art/chase.py

00..10 turn from left to right with 05 facing ahead. Play the neutral
flutter cycle as 05, 11..21. The game adds the final roll at draw time.
"""
import json
from math import cos, sin, tau, radians
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode = True
import turn as rig

sc, cam, ship = rig.sc, rig.cam, rig.ship
output = rig.root / 'assets' / 'chase'


def insignia():
    # Repeat the winged envelope from the hull as an enamel helmet badge.
    shield = rig.objects['Post - shield']
    face = Matrix(((-1,0,0,0), (0,0,-1,0), (0,-1,0,0), (0,0,0,1)))
    mount = (Matrix.Translation((0,-11.4,30.5)) @ Matrix.Rotation(.37, 4, 'X')
             @ face @ Matrix.Scale(.78, 4) @ rig.world[shield.name].inverted())
    for source in [shield, *shield.children]:
        emblem = source.copy()
        sc.collection.objects.link(emblem)
        emblem.parent = rig.head
        emblem.matrix_parent_inverse = Matrix.Identity(4)
        emblem.matrix_basis = mount @ rig.world[source.name]


def nozzle_glow():
    # The side-view plasma is a flat white disk viewed down the axis.
    # Restore a radial gradient from the white core to a cobalt lip.
    mat = bpy.data.materials.new('Skylark - ion thrusters')
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    uv = nodes.new('ShaderNodeTexCoord')
    mask = nodes.new('ShaderNodeVectorMath')
    mask.operation = 'MULTIPLY'
    mask.inputs[1].default_value = (1,0,1)
    links.new(uv.outputs['Generated'], mask.inputs[0])
    radius = nodes.new('ShaderNodeVectorMath')
    radius.operation = 'DISTANCE'
    radius.inputs[1].default_value = (.5,0,.5)
    links.new(mask.outputs[0], radius.inputs[0])
    stops = nodes.new('ShaderNodeValToRGB')
    links.new(radius.outputs['Value'], stops.inputs[0])
    gradient = stops.color_ramp
    gradient.elements[0].color = (1,1,1,1)
    gradient.elements[1].position = .5
    gradient.elements[1].color = (.001,.002,.03,1)
    for at, colour in [(.16,(.45,1,1,1)),(.26,(.004,.24,.68,1)),
                       (.35,(.001,.013,.095,1)),(.414,(.004,.30,.53,1)),
                       (.45,(.001,.007,.031,1))]:
        gradient.elements.new(at).color = colour
    glow = nodes.new('ShaderNodeEmission')
    glow.inputs['Strength'].default_value = 2.8
    links.new(stops.outputs['Color'], glow.inputs['Color'])
    links.new(glow.outputs[0], nodes.new('ShaderNodeOutputMaterial').inputs[0])
    for label in ('engine','near','far'):
        rig.objects[rig.lights[label]].data.materials[0] = mat


def setup():
    rig.config()
    # Look down along the length of the rocket to separate the pilot,
    # dorsal fin and all three engines in the image.
    rise = radians(16)
    target = Vector((0, 0, .31))
    offset = 6.05 * Vector((-cos(rise), 0, sin(rise)))
    rotation = (-offset).to_track_quat('-Z', 'Y')
    cam.matrix_world = Matrix.Translation(target + offset) @ rotation.to_matrix().to_4x4()
    cam.data.shift_x = cam.data.shift_y = 0
    insignia()
    nozzle_glow()


def arrange(i):
    steer = (i - 5) / 5 if i <= 10 else 0
    phase = tau * (i - 10) / 12 if i > 10 else 0
    yaw = Matrix.Rotation(-.34 * steer, 4, 'Z')
    ship.matrix_world = yaw @ rig.world[ship.name]
    bpy.context.view_layer.update()
    # Seat Pippa facing forward and look ahead through the bend.
    centre = rig.world[rig.head.name].translation
    gaze = rig.around(centre, .89 - .30 * steer + .025 * sin(phase), 'Z')
    tilt = rig.around(centre, .26 + .105 * steer + .02 * sin(phase), 'X')
    nod = rig.around(centre, .06 - .018 * sin(2*phase), 'Y')
    change = yaw @ nod @ tilt @ gaze
    rig.head.matrix_world = change @ rig.world[rig.head.name]
    bpy.context.view_layer.update()
    for j, side in enumerate(('port', 'starboard')):
        ear = rig.objects['Pippa - ' + side + ' ear']
        base = rig.world['Ear collar - ' + side].translation
        flick = -.36 + .10 * sin(phase + j) - .21 * abs(steer)
        ear.matrix_world = change @ rig.around(base, flick, (0,1,.2)) @ rig.world[ear.name]
    # Let the loose ends lift and separate on the slipstream. Keep the
    # trailing cloth clear of both the dorsal fin and the cockpit.
    for j, ribbon in enumerate(rig.ribbons):
        for v, rest in zip(ribbon.data.vertices, rig.cloth[j]):
            u = max(0, (-rest.x - 30) / 80)
            bend = 1.03 + .15 * sin(phase - 2*u) - .08 * steer
            flap = phase - 6*u + j*.7
            v.co.x = -30 + (rest.x + 30)*cos(bend) + 1.9*u*sin(flap)
            v.co.y = rest.y + u*(20 + 7*cos(flap))
            v.co.z = rest.z + max(0, -rest.x-30)*sin(bend) + 2.3*u*cos(flap+.5)
        ribbon.data.update()
    bpy.context.view_layer.update()
    anchors = {name: rig.screen(rig.objects[obj].matrix_world.translation)
               for name, obj in rig.lights.items()}
    return dict(file=f'{i:02d}.webp', **anchors)


def render():
    setup()
    output.mkdir(exist_ok=True, parents=True)
    poses = []
    for i in range(22):
        pose = arrange(i)
        poses.append(pose)
        sc.render.filepath = str(output / pose['file'])
        bpy.ops.render.render(write_still=True)
    (output / 'anchors.json').write_text(json.dumps(poses, indent=2)+'\n', encoding='utf-8')


if __name__ == '__main__':
    render()
