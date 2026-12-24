import * as THREE from 'three';
import { PLATE } from '../art/marks.ts';
import { GLAZE_TONES, GOLD_TONES } from '../art/palette.ts';
import { recipeOf } from '../art/recipe.ts';
import { paintGlaze } from './glaze.ts';
import { bodyProfile, buildPotShape, type Range } from './potShape.ts';

/** One pot in 3D. Raw is chalk before the fire, heat is the glow, and both fade to its own glaze. */
export interface Pot {
  readonly group: THREE.Group;
  /** The height of the pot, to stand a pennant on. */
  readonly top: number;
  /** `raw` from 1 (chalky) to 0 (glazed). `heat` from 1 (white hot) to 0 (cold). */
  set(raw: number, heat: number): void;
  /** Gold seams from none (0) to all of them (1). */
  grow(amount: number): void;
  dispose(): void;
}

interface Uniforms {
  readonly uRaw: { value: number };
  readonly uHeat: { value: number };
}

const GLOW_GLSL = `
uniform float uRaw;
uniform float uHeat;
vec3 heatGlow(float h) {
  vec3 white = vec3(1.0, 0.96, 0.85) * 1.7;
  vec3 orange = vec3(1.0, 0.42, 0.1) * 1.1;
  vec3 red = vec3(0.5, 0.07, 0.03) * 0.8;
  vec3 c = mix(red, orange, smoothstep(0.1, 0.5, h));
  c = mix(c, white, smoothstep(0.6, 1.0, h));
  return c * smoothstep(0.0, 0.12, h);
}`;

/**
 * A standard material that also knows about heat and chalk. The same uniforms drive every
 * piece of one pot, so one `set` call changes the whole pot at once.
 */
function ceramic(u: Uniforms, props: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, metalness: 0, ...props });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRaw = u.uRaw;
    shader.uniforms.uHeat = u.uHeat;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLOW_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.64, 0.56, 0.47), uRaw * 0.72);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.98, 0.92), smoothstep(0.35, 1.0, uHeat));`,
      )
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.92, uRaw);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n 
        // The edges, seen at a slant, look a little cooler, so a white hot pot still has a shape.
        float slant = 1.0 - abs(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += heatGlow(uHeat * (1.0 - 0.45 * slant * slant));`);
  };
  return material;
}

/** A painted picture as a texture. */
function texture(pixels: Uint8ClampedArray<ArrayBuffer>, width: number, height: number, colour: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.putImageData(new ImageData(pixels, width, height), 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  if (colour) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Writes the crack prefixes into the index buffer, so a crack can grow without new geometry. */
function growSeams(geometry: THREE.BufferGeometry, full: Uint32Array, ranges: readonly Range[], amount: number): void {
  const index = geometry.index!;
  const cracks = ranges.at(-1)!.order + 1;
  let n = 0;
  for (const range of ranges) {
    const local = Math.min(1, Math.max(0, amount * cracks - range.order));
    const len = Math.floor((local * range.count) / 6) * 6;
    index.array.set(full.subarray(range.start, range.start + len), n);
    n += len;
  }
  geometry.setDrawRange(0, n);
  index.needsUpdate = true;
}

/** A pot for a sketch. `seams` is how much gold mended it. A `close` pot is painted finer, to be looked at from near. */
export function buildPot(sketchId: number, seams: number, close = false): Pot {
  const recipe = recipeOf(sketchId);
  const shape = buildPotShape(recipe, seams, close ? 96 : 48, close ? 1 : 2);
  const uniforms: Uniforms = { uRaw: { value: 1 }, uHeat: { value: 0 } };
  const disposables: { dispose(): void }[] = [];
  const group = new THREE.Group();
  // A plate stands on its foot, face to the viewer and leaning back 12 degrees, so its well shows.
  const upright = recipe.form === PLATE;
  const rim = Math.max(...recipe.wall.map(([r]) => r));
  const tilt = new THREE.Group();
  if (upright) {
    tilt.rotation.x = Math.PI / 2 - (12 * Math.PI) / 180;
    tilt.position.y = rim;
  }
  group.add(tilt);

  const { width, height, colour, relief } = paintGlaze(recipe, bodyProfile(recipe), close ? 1024 : 256, close ? 512 : 256);
  const map = texture(colour, width, height, true);
  const reliefMap = texture(relief, width, height, false);
  const bodyMaterial = ceramic(uniforms, { map, roughnessMap: reliefMap, bumpMap: reliefMap, bumpScale: 1.5 });
  const body = new THREE.Mesh(shape.body, bodyMaterial);
  body.castShadow = true;
  body.receiveShadow = true;
  tilt.add(body);
  disposables.push(shape.body, map, reliefMap, bodyMaterial);

  if (shape.limbs) {
    const limbMaterial = ceramic(uniforms, { color: GLAZE_TONES[recipe.glaze]!.body, roughness: 0.12 });
    const limbs = new THREE.Mesh(shape.limbs, limbMaterial);
    limbs.castShadow = true;
    tilt.add(limbs);
    disposables.push(shape.limbs, limbMaterial);
  }

  let grow = (_amount: number) => {};
  if (shape.seams) {
    const seamGeometry = shape.seams;
    const full = Uint32Array.from(seamGeometry.index!.array);
    const seamMaterial = new THREE.MeshStandardMaterial({
      color: GOLD_TONES.body, metalness: 0.55, roughness: 0.3, emissive: GOLD_TONES.body, emissiveIntensity: 0.18,
    });
    tilt.add(new THREE.Mesh(seamGeometry, seamMaterial));
    disposables.push(seamGeometry, seamMaterial);
    grow = (amount) => {
      growSeams(seamGeometry, full, shape.seamRanges, amount);
      // Gold runs in molten and shining, then it sets.
      seamMaterial.emissiveIntensity = 0.18 + 2.6 * (1 - amount ** 4);
    };
    grow(0);
  }

  return {
    group,
    top: upright ? 2 * rim : recipe.height,
    set(raw, heat) {
      uniforms.uRaw.value = raw;
      uniforms.uHeat.value = heat;
    },
    grow,
    dispose() {
      group.removeFromParent();
      for (const d of disposables) d.dispose();
    },
  };
}
