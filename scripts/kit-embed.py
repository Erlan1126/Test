"""Embeds src/render3d/kit/*.glb into src/render3d/kitdata.ts (base64), so the game stays one
self-contained file. Run after adding or changing a model: python3 scripts/kit-embed.py

The city game's own landmarks (the "bl_" models made in Blender: stadium, clock tower, ferris
wheel...) go in kitdata-city.ts instead, so the Skyrise build leaves them out: it never shows
them, and they are about a megabyte of the download and of the work done at startup.

Pictures that several models share (the cars' colour sheet, the buildings', the people's) are
stored once, in KIT_TEX, and the models point at them by name ("kit-tex-N.png"): 38 copies of
three small pictures were about half a megabyte of the download.

To make a model smaller first: npx @gltf-transform/cli meshopt in.glb out.glb (the game reads
meshopt-compressed files). The people are frozen in their pose: scripts/kit-bake-people.mjs."""
import base64, hashlib, json, os, struct

d = os.path.join(os.path.dirname(__file__), "..", "src", "render3d", "kit")
names = sorted(f[:-4] for f in os.listdir(d) if f.endswith(".glb"))
HEAD = [
    "// Generated from src/render3d/kit/*.glb (free CC0 models: see src/render3d/kit/NOTICE.md):",
    "// the model files, embedded so the game stays one self-contained file. Regenerate with",
    "// python3 scripts/kit-embed.py after changing the .glb files.",
]


def read_glb(b):
    jl = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    rest = b[20 + jl:]
    binc = rest[8:8 + struct.unpack("<I", rest[0:4])[0]] if len(rest) >= 8 else b""
    return j, binc


def write_glb(j, binc):
    js = json.dumps(j, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    binc += b"\0" * ((4 - len(binc) % 4) % 4)
    out = struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(js) + (8 + len(binc) if binc else 0))
    out += struct.pack("<II", len(js), 0x4E4F534A) + js
    if binc:
        out += struct.pack("<II", len(binc), 0x004E4942) + binc
    return out


def count_uses():
    """How many models carry each picture (only shared ones are pulled out)."""
    uses = {}
    for n in names:
        j, binc = read_glb(open(os.path.join(d, n + ".glb"), "rb").read())
        for im in j.get("images", []):
            if "bufferView" in im:
                v = j["bufferViews"][im["bufferView"]]
                o = v.get("byteOffset", 0)
                h = hashlib.sha1(binc[o:o + v["byteLength"]]).hexdigest()
                uses[h] = uses.get(h, 0) + 1
    return uses


USES = count_uses()
TEX = {}  # hash -> (id, base64)


def shared_tex(raw):
    """A model's file with its shared pictures cut out and pointed at KIT_TEX by name."""
    j, binc = read_glb(raw)
    cut = []  # (bufferView index, start, end) of the pictures taken out
    for im in j.get("images", []):
        if "bufferView" not in im:
            continue
        bv = im["bufferView"]
        v = j["bufferViews"][bv]
        o = v.get("byteOffset", 0)
        data = binc[o:o + v["byteLength"]]
        h = hashlib.sha1(data).hexdigest()
        if USES.get(h, 0) < 2:
            continue
        if h not in TEX:
            TEX[h] = (len(TEX), base64.b64encode(data).decode())
        im.pop("bufferView")
        im.pop("mimeType", None)
        im["uri"] = f"kit-tex-{TEX[h][0]}.png"
        cut.append((bv, o, o + v["byteLength"]))
    if not cut:
        return raw
    # Take the bytes out, move the later parts up, and renumber the parts that remain.
    gone = {c[0] for c in cut}
    keep = bytearray()
    spans = sorted((s, e) for _, s, e in cut)
    pos = 0
    for s, e in spans:
        keep += binc[pos:s]
        pos = e
    keep += binc[pos:]

    def shift(off):
        return off - sum(e - s for s, e in spans if e <= off)

    def fix_view(v):
        if v.get("buffer", 0) == 0:
            v["byteOffset"] = shift(v.get("byteOffset", 0))
        ext = v.get("extensions", {}).get("EXT_meshopt_compression")
        if ext and ext.get("buffer", 0) == 0:
            ext["byteOffset"] = shift(ext.get("byteOffset", 0))

    remap, views = {}, []
    for i, v in enumerate(j["bufferViews"]):
        if i in gone:
            continue
        remap[i] = len(views)
        fix_view(v)
        views.append(v)
    j["bufferViews"] = views
    for a in j.get("accessors", []):
        if "bufferView" in a:
            a["bufferView"] = remap[a["bufferView"]]
        sp = a.get("sparse")
        if sp:
            sp["indices"]["bufferView"] = remap[sp["indices"]["bufferView"]]
            sp["values"]["bufferView"] = remap[sp["values"]["bufferView"]]
    for im in j.get("images", []):
        if "bufferView" in im:
            im["bufferView"] = remap[im["bufferView"]]
    j["buffers"][0]["byteLength"] = len(keep)
    return write_glb(j, bytes(keep))


def write(fname, const, picked, note, tex=False):
    out = HEAD + note
    body = [f"export const {const}: Record<string, string> = {{"]
    for n in picked:
        with open(os.path.join(d, n + ".glb"), "rb") as f:
            body.append(f'  {n}: "{base64.b64encode(shared_tex(f.read())).decode()}",')
    body.append("};")
    if tex:
        out.append("/** Pictures several models share, stored once (the models name them kit-tex-N.png). */")
        out.append("export const KIT_TEX: Record<string, string> = {")
        for i, b in sorted(TEX.values()):
            out.append(f'  "kit-tex-{i}.png": "{b}",')
        out.append("};")
    with open(os.path.join(d, "..", fname), "w") as f:
        f.write("\n".join(out + body) + "\n")


shared = [n for n in names if not n.startswith("bl_")]
city = [n for n in names if n.startswith("bl_")]
write("kitdata-city.ts", "KIT_GLB_CITY", city, ["// The city game's landmarks only: the Skyrise build leaves this file out."])
for n in shared:  # (gather the shared pictures before writing them out with the models)
    shared_tex(open(os.path.join(d, n + ".glb"), "rb").read())
write("kitdata.ts", "KIT_GLB", shared, [], tex=True)
print(len(shared), "shared models,", len(city), "city-only models,", len(TEX), "shared pictures")
