// Compress the Blender export for the web.
//   node scripts/optimize-model.mjs blender/export/desk.glb src/assets/desk.glb
// Textures -> WebP, geometry -> meshopt + quantization.
// Quantization bakes a dequantize transform into each mesh node's TRS, which
// breaks anything desk.js moves at runtime (hover zoom on pick_*, meter bars,
// clock hands, d20). So after quantizing, every dynamic subtree gets its
// original transforms and full-precision meshes transplanted back from an
// untouched copy of the file. The script verifies the result and exits 1 if
// any object moved or lost geometry.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { reorder, quantize, textureCompress, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const [inp, out] = process.argv.slice(2);
const DYNAMIC = /^(pick_|anim_|d20$|clock_hand)/;

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const raw = await io.read(inp);
const doc = await io.read(inp);

const byName = (d) => { const m = new Map(); for (const n of d.getRoot().listNodes()) { if (m.has(n.getName())) throw new Error('duplicate node name ' + n.getName()); m.set(n.getName(), n); } return m; };
const rawNodes = byName(raw);

await doc.transform(
  reorder({ encoder: MeshoptEncoder, target: 'size' }),
  quantize(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88 }),
);

// ---- transplant dynamic subtrees
const docNodes = byName(doc);
const dyn = new Set();
for (const n of docNodes.values()) if (DYNAMIC.test(n.getName())) n.traverse((c) => dyn.add(c));
const rawMeshes = [...new Set([...dyn].map((n) => rawNodes.get(n.getName()).getMesh()).filter(Boolean))];
// copy geometry only; reuse the (webp) materials already in doc, matched by name
const docMats = new Map(doc.getRoot().listMaterials().map((m) => [m.getName(), m]));
const buffer = doc.getRoot().listBuffers()[0];
const copyAcc = (a) => a && doc.createAccessor(a.getName()).setType(a.getType()).setArray(a.getArray().slice()).setNormalized(a.getNormalized()).setBuffer(buffer);
const map = new Map();
for (const rm of rawMeshes) {
  const m = doc.createMesh(rm.getName());
  for (const rp of rm.listPrimitives()) {
    const p = doc.createPrimitive().setMode(rp.getMode()).setIndices(copyAcc(rp.getIndices()));
    for (const sem of rp.listSemantics()) p.setAttribute(sem, copyAcc(rp.getAttribute(sem)));
    const mat = rp.getMaterial();
    if (mat) { if (!docMats.has(mat.getName())) throw new Error('material not found: ' + mat.getName()); p.setMaterial(docMats.get(mat.getName())); }
    m.addPrimitive(p);
  }
  map.set(rm, m);
}
for (const n of dyn) {
  const r = rawNodes.get(n.getName());
  n.setTranslation(r.getTranslation()).setRotation(r.getRotation()).setScale(r.getScale());
  n.setMesh(r.getMesh() ? map.get(r.getMesh()) : null);
}
await doc.transform(prune({ keepLeaves: true, keepAttributes: true }));

doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(out, doc);

// ---- verify against the original
const after = byName(await io.read(out));
const dynNames = new Set([...dyn].map((n) => n.getName()));
const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-4);
const geo = (n) => (n.getMesh() ? n.getMesh().listPrimitives().map((p) => p.getAttribute('POSITION').getCount() + '/' + (p.getIndices()?.getCount() ?? 0)).join(',') : '-');
let bad = 0;
for (const [name, o] of rawNodes) {
  const n = after.get(name);
  if (!n) { bad++; console.log('missing node', name); continue; }
  if (geo(o) !== geo(n)) { bad++; console.log('geometry changed', name, geo(o), '->', geo(n)); }
  if (dynNames.has(name) && (!same(o.getTranslation(), n.getTranslation()) || !same(o.getScale(), n.getScale()) || !same(o.getRotation(), n.getRotation()) || !same(o.getWorldMatrix(), n.getWorldMatrix()))) { bad++; console.log('moved', name); }
}
console.log(`nodes ${after.size}/${rawNodes.size}, dynamic subtree nodes ${dyn.size}, problems: ${bad}`);
if (bad) process.exit(1);
