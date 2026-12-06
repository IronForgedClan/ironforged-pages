"""Rebuild public/models/lava-forge.glb from the RuneMonk glTF export.

The export carries five morph poses and a UV debug checker instead of the
game's palette, and round-tripping it through gltf-transform produced
misaligned buffer views that GLTFLoader rejects. We only want the geometry —
216 vertices, 489 faces — so this writes a clean, minimal GLB: one buffer,
POSITION plus indices, nothing else. Colours are applied at runtime by
src/components/forge3d/paintForge.ts.

Usage: python tools/brand/build-forge-model.py <source.gltf>
"""

from __future__ import annotations

import base64
import json
import pathlib
import struct
import sys

import numpy as np
from scipy.spatial import ConvexHull

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "models" / "lava-forge.glb"
META = ROOT / "src" / "components" / "forge3d" / "forgeMeta.ts"


def read_accessor(g: dict, index: int) -> np.ndarray:
    acc = g["accessors"][index]
    view = g["bufferViews"][acc["bufferView"]]
    raw = base64.b64decode(g["buffers"][view["buffer"]]["uri"].split(",", 1)[1])
    offset = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
    components = {"VEC3": 3, "VEC2": 2, "SCALAR": 1}[acc["type"]]
    fmt = {5126: "f4", 5123: "u2", 5125: "u4", 5121: "u1"}[acc["componentType"]]
    flat = np.frombuffer(raw, dtype=np.dtype("<" + fmt),
                         count=acc["count"] * components, offset=offset)
    return flat.reshape(acc["count"], components) if components > 1 else flat


def pad4(data: bytes, filler: bytes) -> bytes:
    return data + filler * (-len(data) % 4)


def find_bowl(positions: np.ndarray, faces: np.ndarray) -> dict:
    """Locate the mouth as the deepest recess in the model's convex hull.

    The fire does not sit at the top of the forge — it sits in a bowl cut into
    one side — so height is the wrong thing to measure. Faces well inside the
    hull are the inside of that bowl; their area-weighted centre and normal
    give the scene somewhere to put the fire, the light and the embers.
    """
    a, b, c = positions[faces[:, 0]], positions[faces[:, 1]], positions[faces[:, 2]]
    centroid = (a + b + c) / 3
    cross = np.cross(b - a, c - a)
    area = np.linalg.norm(cross, axis=1) / 2
    length = np.linalg.norm(cross, axis=1, keepdims=True)
    length[length == 0] = 1
    normal = cross / length

    hull = ConvexHull(positions)
    depth = np.min(-(hull.equations[:, :3] @ centroid.T + hull.equations[:, 3:]), axis=0)
    inside = depth > 25
    if inside.sum() < 3:
        inside = depth > depth.mean()

    weight = area[inside]
    centre = (centroid[inside] * weight[:, None]).sum(0) / weight.sum()
    axis = (normal[inside] * weight[:, None]).sum(0)
    axis /= np.linalg.norm(axis)
    radius = float(np.linalg.norm(centroid[inside] - centre, axis=1).mean())
    return {"centre": centre, "axis": axis, "radius": radius}


def main() -> None:
    src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1
                       else pathlib.Path.home() / "Downloads" / "Lava forge.gltf")
    g = json.loads(src.read_text(encoding="utf-8"))
    prim = g["meshes"][0]["primitives"][0]

    positions = read_accessor(g, prim["attributes"]["POSITION"]).astype("<f4")
    indices = read_accessor(g, prim["indices"]).astype("<u4")

    # The forge's mouth faces -X in the cache model, which put the default
    # camera against its flank. Yaw +90 degrees so the mouth faces +Z and the
    # scene's viewpoints can be read as front, side and back.
    x, z = positions[:, 0].copy(), positions[:, 2].copy()
    positions[:, 0] = z
    positions[:, 2] = -x

    # Game units are large and the origin sits off to one side; centre on the
    # footprint and stand it on y=0 so the scene can place it predictably.
    centre = (positions.max(axis=0) + positions.min(axis=0)) / 2
    positions[:, 0] -= centre[0]
    positions[:, 2] -= centre[2]
    positions[:, 1] -= positions[:, 1].min()

    bowl = find_bowl(positions, indices.reshape(-1, 3))

    pos_bytes = positions.tobytes()
    idx_bytes = indices.tobytes()
    blob = pad4(pos_bytes, b"\0") + idx_bytes
    pos_len = len(pad4(pos_bytes, b"\0"))

    gltf = {
        "asset": {"version": "2.0", "generator": "ironforged build-forge-model.py"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": "LavaForge"}],
        "meshes": [{"name": "LavaForge", "primitives": [
            {"attributes": {"POSITION": 0}, "indices": 1}
        ]}],
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": len(positions),
             "type": "VEC3",
             "min": positions.min(axis=0).tolist(),
             "max": positions.max(axis=0).tolist()},
            {"bufferView": 1, "componentType": 5125, "count": len(indices),
             "type": "SCALAR"},
        ],
        "bufferViews": [
            {"buffer": 0, "byteOffset": 0, "byteLength": len(pos_bytes), "target": 34962},
            {"buffer": 0, "byteOffset": pos_len, "byteLength": len(idx_bytes), "target": 34963},
        ],
        "buffers": [{"byteLength": len(blob)}],
    }

    json_chunk = pad4(json.dumps(gltf, separators=(",", ":")).encode("utf-8"), b" ")
    bin_chunk = pad4(blob, b"\0")
    total = 12 + 8 + len(json_chunk) + 8 + len(bin_chunk)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(json_chunk), 0x4E4F534A))
        f.write(json_chunk)
        f.write(struct.pack("<II", len(bin_chunk), 0x004E4942))
        f.write(bin_chunk)

    print(f"{OUT.name}: {len(positions)} verts, {len(indices) // 3} faces, "
          f"{OUT.stat().st_size:,} B")
    print(f"bounds min {positions.min(axis=0).round(1).tolist()} "
          f"max {positions.max(axis=0).round(1).tolist()}")

    # Normalise the bowl against the same span the scene scales by, so the
    # fire, the light and the embers all agree on where the mouth is.
    span = float((positions.max(axis=0) - positions.min(axis=0)).max())
    meta = f"""/**
 * Where the forge's mouth is, measured off the model rather than guessed.
 * Units are fractions of the model's longest side, so multiply by whatever
 * scale the scene applies. Written by tools/brand/build-forge-model.py.
 */
export const FORGE_BOWL = {{
  centre: [{bowl['centre'][0] / span:.4f}, {bowl['centre'][1] / span:.4f}, {bowl['centre'][2] / span:.4f}] as [number, number, number],
  axis: [{bowl['axis'][0]:.4f}, {bowl['axis'][1]:.4f}, {bowl['axis'][2]:.4f}] as [number, number, number],
  radius: {bowl['radius'] / span:.4f},
}};
"""
    META.write_text(meta, encoding="utf-8", newline=chr(10))
    print(f"{META.name}: bowl centre {(bowl['centre'] / span).round(3).tolist()} "
          f"axis {bowl['axis'].round(3).tolist()} radius {bowl['radius'] / span:.3f}")


if __name__ == "__main__":
    main()
