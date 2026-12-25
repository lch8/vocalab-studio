/**
 * Extracts the 24 vocal-system anatomical meshes from open-anatomy-3d's
 * anatomy-female.glb (EXT_meshopt_compression + KHR_mesh_quantization)
 * into clean world-space OBJ files for Blender 4.0 rigging & Shape Keys.
 *
 * Source attribution (CC BY 4.0):
 *   BodyParts3D © DBCLS (CC BY 4.0), Human Reference Atlas HuBMAP (CC BY 4.0),
 *   MakeHuman (CC0), modified by open-anatomy-3d.
 */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const IN_GLB = path.resolve('out/anatomy_src/package/models/anatomy-female.glb');
const OUT_DIR = path.resolve('out/anatomy_src/objs');
fs.mkdirSync(OUT_DIR, { recursive: true });

const WANTED = new Set([
  'skin', 'skin_1',
  'skull', 'mandible', 'teeth',
  'ribs_l', 'ribs_r', 'sternum', 'clavicle_l', 'clavicle_r',
  'spine_cervical', 'spine_thoracic',
  'lung_l', 'lung_r', 'bronchi', 'trachea',
  'diaphragm', 'larynx', 'pharynx', 'tongue',
  'neck_muscles_l', 'neck_muscles_r',
  'trapezius_l', 'trapezius_r',
  'abdominal_muscles'
]);

await MeshoptDecoder.ready;

const raw = fs.readFileSync(IN_GLB);
const arrayBuffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

const gltf = await new Promise((resolve, reject) => {
  loader.parse(arrayBuffer, '', resolve, reject);
});

gltf.scene.updateMatrixWorld(true);

const stats = {};
const tmpV = new THREE.Vector3();

gltf.scene.traverse((obj) => {
  if (!obj.isMesh || !WANTED.has(obj.name)) return;
  const outName = obj.name === 'skin_1' ? 'skin' : obj.name;
  const geom = obj.geometry;
  const pos = geom.attributes.position;
  if (!pos) return;
  const idx = geom.index;

  const lines = [`# Extracted from open-anatomy-3d (CC BY 4.0): ${outName}\no ${outName}\n`];
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);

  for (let i = 0; i < pos.count; i++) {
    tmpV.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
    min.min(tmpV);
    max.max(tmpV);
    // Keep glTF Y-up meters cleanly; Blender OBJ importer converts Y-up -> Z-up automatically!
    lines.push(`v ${tmpV.x.toFixed(6)} ${tmpV.y.toFixed(6)} ${tmpV.z.toFixed(6)}\n`);
  }

  let triCount = 0;
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i) + 1;
      const b = idx.getX(i + 1) + 1;
      const c = idx.getX(i + 2) + 1;
      lines.push(`f ${a} ${b} ${c}\n`);
      triCount++;
    }
  } else {
    for (let i = 0; i < pos.count; i += 3) {
      lines.push(`f ${i + 1} ${i + 2} ${i + 3}\n`);
      triCount++;
    }
  }

  const outPath = path.join(OUT_DIR, `${outName}.obj`);
  fs.writeFileSync(outPath, lines.join(''));
  stats[outName] = {
    verts: pos.count,
    tris: triCount,
    min: min.toArray().map(n => Number(n.toFixed(4))),
    max: max.toArray().map(n => Number(n.toFixed(4)))
  };
  console.log(`Extracted ${outName.padEnd(20)} verts=${String(pos.count).padStart(6)} tris=${String(triCount).padStart(6)} x=[${stats[outName].min[0]}, ${stats[outName].max[0]}] y=[${stats[outName].min[1]}, ${stats[outName].max[1]}] z=[${stats[outName].min[2]}, ${stats[outName].max[2]}]`);
});

fs.writeFileSync(path.join(OUT_DIR, '_bounds.json'), JSON.stringify(stats, null, 2));
console.log(`DONE: ${Object.keys(stats).length} anatomical OBJ meshes written to ${OUT_DIR}`);
