// Freezes the rigged people models (src/render3d/kit/mini_*.glb) into plain meshes standing in
// their idle pose, ahead of time. The game only ever draws them frozen in that pose (one draw,
// no animation work), so the skeleton and its 32 animations were about 900 kB of the download
// and of the work done at startup for nothing. Same result as the game's old bakePose().
//
//   node scripts/kit-bake-people.mjs path/to/mini_*.glb   (rigged originals in, kit/ out)
//   python3 scripts/kit-embed.py                           (then re-embed)
//
// The rigged originals are the Kenney Mini Characters (CC0); see src/render3d/kit/NOTICE.md.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "render3d", "kit");

function readGlb(buf) {
  const jl = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jl).toString("utf8"));
  const bin = buf.subarray(20 + jl + 8);
  return { json, bin };
}

function glb(json, bin) {
  const pad = (b, c) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, c)]);
  const j = pad(Buffer.from(JSON.stringify(json)), 0x20), b = pad(bin, 0);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + b.length, 8);
  const ch = (len, type) => { const c = Buffer.alloc(8); c.writeUInt32LE(len, 0); c.writeUInt32LE(type, 4); return c; };
  return Buffer.concat([head, ch(j.length, 0x4e4f534a), j, ch(b.length, 0x004e4942), b]);
}

await MeshoptDecoder.ready;
for (const file of process.argv.slice(2)) {
  const src = readFileSync(file);
  const { json, bin } = readGlb(src);
  const img = json.images[0], iv = json.bufferViews[img.bufferView];
  const png = Buffer.from(bin.subarray(iv.byteOffset ?? 0, (iv.byteOffset ?? 0) + iv.byteLength));
  const mat0 = json.materials[0];
  // (Node has no image decoder: load the shapes without the picture, and copy the picture over.)
  const bare = structuredClone(json);
  delete bare.images; delete bare.textures; delete bare.samplers;
  for (const m of bare.materials) delete m.pbrMetallicRoughness?.baseColorTexture;
  const bareBuf = glb(bare, bin);
  const gl = await new Promise((res, rej) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .parse(bareBuf.buffer.slice(bareBuf.byteOffset, bareBuf.byteOffset + bareBuf.byteLength), "", res, rej));
  const root = gl.scene;
  const clip = gl.animations.find(c => c.name === "idle") ?? gl.animations[0];
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(clip).play();
  mixer.update(0.25);
  root.updateMatrixWorld(true);
  const pos = [], uv = [], idx = [], v = new THREE.Vector3();
  root.traverse(o => {
    if (!o.isSkinnedMesh) return;
    o.skeleton.update();
    const g = o.geometry, n = g.attributes.position.count, base = pos.length / 3, t = g.attributes.uv;
    for (let i = 0; i < n; i++) {
      o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z);
      uv.push(t.getX(i), t.getY(i));
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
    else for (let i = 0; i < n; i++) idx.push(base + i);
  });
  const P = Buffer.from(new Float32Array(pos).buffer), T = Buffer.from(new Float32Array(uv).buffer);
  const I = Buffer.from((pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx)).buffer);
  const al = b => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
  const parts = [al(P), al(T), al(I), al(png)];
  let off = 0; const views = parts.map(p => { const vw = { buffer: 0, byteOffset: off, byteLength: p.length }; off += p.length; return vw; });
  views[0].byteLength = P.length; views[1].byteLength = T.length; views[2].byteLength = I.length; views[3].byteLength = png.length;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); }
  const outJson = {
    asset: { version: "2.0", generator: "kit-bake-people" },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: basename(file, ".glb") }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2, material: 0 }] }],
    materials: [{ name: mat0.name, doubleSided: mat0.doubleSided, pbrMetallicRoughness: { metallicFactor: 0, baseColorTexture: { index: 0 } } }],
    textures: [{ source: 0, sampler: 0 }], samplers: json.samplers, images: [{ bufferView: 3, mimeType: "image/png" }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: pos.length / 3, type: "VEC3", min: lo, max: hi },
      { bufferView: 1, componentType: 5126, count: uv.length / 2, type: "VEC2" },
      { bufferView: 2, componentType: pos.length / 3 > 65535 ? 5125 : 5123, count: idx.length, type: "SCALAR" },
    ],
    bufferViews: views, buffers: [{ byteLength: off }],
  };
  const dst = join(out, basename(file));
  writeFileSync(dst, glb(outJson, Buffer.concat(parts)));
  console.log(basename(file), src.length, "->", readFileSync(dst).length, "bytes,", idx.length / 3, "triangles");
}
