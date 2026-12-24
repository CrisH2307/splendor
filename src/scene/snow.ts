import * as THREE from 'three';
import { hash } from './noise.ts';

const MOST = 480;
/** One flake for this many CSS pixels of window. */
const ROOM = 3000;

/** Snow between the window and the town. A flake that has left at the bottom comes back at the top. */
export function snowfall(): { readonly flakes: THREE.Points; fit(w: number, h: number, ratio: number): void; fall(seconds: number, shown: number): void; dispose(): void } {
  const geometry = new THREE.BufferGeometry();
  // Not places yet, only three numbers from 0 to 1 for each flake: across, down, and how near it is.
  geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: MOST * 3 }, (_, i) => hash(i, 91)), 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { seconds: { value: 0 }, shown: { value: 0 }, ratio: { value: 1 } },
    vertexShader: `uniform float seconds; uniform float ratio;
      void main() {
        float near = position.z;
        float down = fract(position.y + seconds * (0.045 + 0.06 * near));
        float across = position.x + 0.012 * sin(seconds * (0.6 + near) + position.x * 50.0);
        gl_Position = vec4(across * 2.0 - 1.0, 1.04 - down * 2.08, 0.0, 1.0);
        gl_PointSize = ratio * (2.4 + 6.0 * near * near);
      }`,
    fragmentShader: `uniform float shown;
      void main() { gl_FragColor = vec4(0.96, 0.98, 1.0, shown * 0.9 * (1.0 - smoothstep(0.15, 0.5, length(gl_PointCoord - 0.5)))); }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const flakes = new THREE.Points(geometry, material);
  flakes.frustumCulled = false;
  flakes.renderOrder = 9;
  return {
    flakes,
    fit(w, h, ratio) {
      geometry.setDrawRange(0, Math.min(MOST, Math.round((w * h) / ROOM)));
      material.uniforms.ratio!.value = ratio;
    },
    fall(seconds, shown) {
      flakes.visible = shown > 0;
      material.uniforms.seconds!.value = seconds;
      material.uniforms.shown!.value = shown;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
