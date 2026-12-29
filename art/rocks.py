"""Render the three volcanic asteroids using Blender 5.3 and Cycles.

    blender -b --factory-startup --python art/rocks.py

The script uses a temporary empty scene. No source .blend file is required.
"""
import os
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "assets"
DEST.mkdir(exist_ok=True)


def unit(v):
    a = np.asarray(v)
    return a / np.linalg.norm(a, axis=-1, keepdims=True)


def smooth(a, b, x):
    w = np.clip((x-a)/(b-a), 0, 1)
    return w*w*(3 - 2*w)


def mix(lo, hi, x):
    return np.array(lo) + x[..., None] * (np.array(hi) - np.array(lo))


def noise(p, frequency, rng):
    """Interpolate tetrahedral lattice values to get irregular, planar facets."""
    grid = rng.uniform(-1, 1, (64, 64, 64))
    q = p * frequency + rng.random(3)
    ijk = np.floor(q).astype(np.int32)
    f = q - ijk
    order = np.argsort(-f, axis=1)
    f = np.take_along_axis(f, order, axis=1)
    samples = np.arange(len(p))

    def at(v):
        return grid[tuple((v % 64).T)]

    v = at(ijk)*(1-f[:, 0])
    for k in (0, 1):
        ijk[samples, order[:, k]] += 1
        v += at(ijk)*(f[:, k] - f[:, k+1])
    ijk[samples, order[:, 2]] += 1
    return v + at(ijk)*f[:, 2]


def shape(p, variant):
    rng = np.random.default_rng([12, 49, 104][variant])
    # Cut a rough polytope, then take chips of several sizes out of the faces.
    planes = unit(rng.normal(size=(38, 3)))
    support = np.maximum.reduce([p @ v * rng.uniform(.86, 1.13) for v in planes])
    radius = .43 + .52 / np.maximum(.60, support)
    outcrop = noise(p, 2.4, rng)
    grain = noise(p, 10, rng)
    grit = noise(p, 34, rng)
    radius += .13*outcrop + .055*noise(p, 5, rng) + .022*grain + .006*grit

    # A warped spherical Voronoi diagram gives the lava a branching path.
    # The stone is pulled apart physically, leaving the hottest seam recessed.
    def warp(f):
        return np.stack([noise(p, f, rng) for _ in range(3)], axis=-1)

    q = p + .105*warp(3.2) + .026*warp(12) + .009*warp(34)
    nuclei = unit(rng.normal(size=(11, 3)))
    dots = np.stack([q @ v for v in nuclei], axis=1)
    i, j = np.argpartition(dots, -2, axis=1)[:, -2:].T
    index = np.arange(len(p))
    gap = (dots[index, j] - dots[index, i]) / np.linalg.norm(nuclei[i]-nuclei[j], axis=1)
    strength = .72 + .75*noise(p, 2, rng) + .3*grain + .12*grit
    width = np.maximum(.001, strength*.038)
    radius -= smooth(1.7, 0, gap/(width+.006)) * .04
    heat = smooth(.02, .44, strength) * smooth(1.4, .05, gap/width)
    glow = np.exp(-gap/(width*1.35)) * smooth(-.1, 1, strength)

    # Impact basins with steep walls, dark floors and a raised ejecta rim.
    basins = [
        [(-.32, .42, .30), (.45, -.21, .22), (-.18, -.68, .14)],
        [(.27, .33, .36), (-.61, -.25, .26), (.43, -.40, .15)],
        [(-.46, -.29, .33), (.09, .54, .24), (.69, -.24, .20)],
    ][variant]
    for _ in range(40):
        x, y, z = unit(rng.normal(size=3))
        if y < 0 and all(np.hypot(x-a, z-b) > r+.10 for a, b, r in basins):
            basins.append((x, z, rng.uniform(.045, .12)))
    cavities = np.zeros(len(p))
    for x, z, r in basins:
        direction = unit([x, -np.sqrt(max(0, 1-x*x-z*z)), z])
        d = np.sqrt(np.maximum(0, 2-2*(p @ direction))) / r
        d *= (1 + .14*grain + .04*grit)
        floor = smooth(.94, .36, d)
        cavities += floor
        radius += r * (.13*np.exp(-((d-.93)/.22)**2) - .42*floor)
    rock = mix([.033, .018, .065], [.20, .14, .26],
               np.clip(.46 + .30*outcrop + .24*grain + .18*grit - cavities*.5, 0, 1))
    magma = mix([.82, .012, .002], [3.8, .97, .035], heat**2)
    radiance = magma*heat[:, None] + np.array([.56, .016, .004])*glow[:, None]
    return p * radius[:, None], rock, radiance


def surface(mesh, rock, light):
    material = bpy.data.materials.new("Basalt and incandescent seams")
    tree = material.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .73
    shader.inputs["Emission Strength"].default_value = 1
    for name, rgb, channel in [
        ("Stone", rock, "Base Color"), ("Magma", light, "Emission Color"),
    ]:
        attribute = mesh.color_attributes.new(name, "FLOAT_COLOR", "POINT")
        rgba = np.c_[rgb, np.ones(len(rgb))].astype(np.float32)
        attribute.data.foreach_set("color", rgba.ravel())
        node = tree.nodes.new("ShaderNodeVertexColor")
        node.layer_name = name
        tree.links.new(node.outputs["Color"], shader.inputs[channel])
    mesh.materials.append(material)


def area(scene, name, location, color, watts, width):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "DISK"
    data.size = width
    data.energy = watts
    data.color = color
    lamp = bpy.data.objects.new(name, data)
    scene.collection.objects.link(lamp)
    lamp.location = location
    lamp.rotation_euler = (-Vector(location)).to_track_quat("-Z", "Y").to_euler()


def render():
    scene = bpy.data.scenes.new("Asteroids")
    bpy.context.window.scene = scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 96
    scene.cycles.max_bounces = 2
    scene.cycles.use_denoising = False
    scene.render.resolution_x = scene.render.resolution_y = 384
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.quality = 97
    scene.view_settings.view_transform = "Standard"
    camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Ortho"))
    scene.collection.objects.link(camera)
    camera.data.type = "ORTHO"
    camera.rotation_euler = (np.pi/2, 0, 0)
    scene.camera = camera
    area(scene, "Fire", (2.1, 1.65, 2.8), (1, .095, .005), 1850, 2)
    area(scene, "Gold", (3, .15, 2), (1, .43, .065), 430, 2.5)
    area(scene, "Ice", (-2.4, 1.6, -2.6), (.11, .58, 1), 970, 2.4)
    area(scene, "Sky", (-2, -3.4, 2.2), (.45, .45, .98), 188, 4)
    for n in range(3):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=8)
        obj = bpy.context.object
        mesh = obj.data
        data = np.empty(3*len(mesh.vertices), np.float32)
        mesh.vertices.foreach_get("co", data)
        v, rock, light = shape(unit(data.reshape((-1, 3)).astype(np.float64)), n)
        mesh.vertices.foreach_set("co", v.astype(np.float32).ravel())
        mesh.update()
        bpy.ops.object.shade_smooth()
        surface(mesh, rock, light)
        x, _, z = (v.max(0) + v.min(0)) / 2
        camera.location = (x, -6, z)
        camera.data.ortho_scale = np.ptp(v[:, [0, 2]], axis=0).max() / .905
        scene.render.filepath = os.fspath(DEST / f"rock{n}.webp")
        bpy.ops.render.render(write_still=True, scene=scene.name)
        bpy.data.objects.remove(obj, do_unlink=True)


if __name__ == "__main__":
    render()
