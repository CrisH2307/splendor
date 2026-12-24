import * as THREE from 'three';

const VERTEX = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Stroke direction (in screen pixels), a normal height and the linear depth, all in one guide. */
const GUIDE_VERTEX = `
varying vec3 vWorld; varying vec3 vNormal; varying float vDepth;
void main(){
#ifdef USE_INSTANCING
  mat4 m = modelMatrix * instanceMatrix;
#else
  mat4 m = modelMatrix;
#endif
  vec4 wp = m * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormal = normalize(mat3(m) * normal);
  vec4 vp = viewMatrix * wp;
  vDepth = -vp.z;
  gl_Position = projectionMatrix * vp;
}`;

/**
 * Ground, water and the far range are painted down the slope. Walls and trees stand up, so their
 * strokes run round them. Sky and anything with no direction runs sideways.
 */
const GUIDE_FRAGMENT = `
uniform mat4 uVP; uniform vec2 size;
varying vec3 vWorld; varying vec3 vNormal; varying float vDepth;
void main(){
  vec3 n = normalize(vNormal);
  vec3 T = abs(n.y) > 0.7 || vDepth > 105.0 ? vec3(n.x * n.y, n.y * n.y - 1.0, n.z * n.y) : vec3(-n.z, 0.0, n.x);
  float len = length(T);
  vec2 dir = vec2(1.0, 0.0);
  if (len > 0.02) {
    vec4 a = uVP * vec4(vWorld, 1.0);
    vec4 b = uVP * vec4(vWorld + T / len * 0.5, 1.0);
    vec2 s = (b.xy / b.w - a.xy / a.w) * size;
    if (length(s) > 1e-4) dir = normalize(s);
  }
  gl_FragColor = vec4(dir * 0.5 + 0.5, n.y * 0.5 + 0.5, vDepth / 500.0);
}`;

/** Underpaint: the picture blurred, so no stroke layer ever leaves a hole. */
const BLUR = `
uniform sampler2D src; uniform vec2 step; varying vec2 vUv;
void main(){
  vec3 c = vec3(0.0);
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) c += texture2D(src, vUv + step * vec2(float(i), float(j))).rgb;
  gl_FragColor = vec4(c / 25.0, 1.0);
}`;

/**
 * One brush mark per instance. The mark sits on a jittered grid, takes its colour from the
 * picture at its centre, turns with the guide, and is shortened or dropped near edges and detail.
 */
const STROKE_VERTEX = `
uniform sampler2D raw; uniform sampler2D guide;
uniform vec2 size; uniform float cols; uniform float cell; uniform float len; uniform float seed;
uniform float gate; uniform float edgeLimit; uniform float detailLimit; uniform float jitter;
varying vec2 vLocal; varying vec3 vColour; varying float vSeed;
float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float lum(vec2 q){ return dot(texture2D(raw, q / size).rgb, vec3(0.3, 0.59, 0.11)); }
void main(){
  float id = float(gl_InstanceID);
  vec2 ij = vec2(mod(id, cols), floor(id / cols));
  float s0 = rnd(ij + seed);
  float s1 = rnd(ij.yx * 1.37 + seed + 17.0);
  float s2 = rnd(ij * 2.11 + seed + 5.0);
  float s3 = rnd(ij * 0.73 + seed * 3.0 + 9.0);
  vec2 p = (ij + 0.5 + (vec2(s0, s1) - 0.5) * 0.9) * cell;
  vec4 g = texture2D(guide, p / size);
  vec2 d = g.rg * 2.0 - 1.0;
  float dl = length(d);
  d = dl > 0.01 ? d / dl : vec2(1.0, 0.0);
  float ang = atan(d.y, d.x) + (s2 - 0.5) * 0.45;
  vec2 dir = vec2(cos(ang), sin(ang));
  float reach = len * 0.5;
  float edge = max(abs(texture2D(guide, (p + dir * reach) / size).a - g.a), abs(texture2D(guide, (p - dir * reach) / size).a - g.a));
  float c0 = lum(p);
  float dr = cell * 1.2;
  float detail = max(max(abs(lum(p + vec2(dr, 0.0)) - c0), abs(lum(p - vec2(dr, 0.0)) - c0)), max(abs(lum(p + vec2(0.0, dr)) - c0), abs(lum(p - vec2(0.0, dr)) - c0)));
  float keep = 1.0;
  float shorten = 1.0;
  if (gate > 0.5) {
    keep = edge > edgeLimit || detail > detailLimit ? 1.0 : 0.0;
    if (edge > edgeLimit) shorten = 0.45;
  }
  if (keep < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vLocal = vec2(0.0); vColour = vec3(0.0); vSeed = 0.0; return; }
  float L = len * (0.8 + 0.4 * s1) * shorten;
  float W = len * 0.5 * (0.9 + 0.2 * s3);
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 q = p + dir * position.x * L + perp * position.y * W;
  gl_Position = vec4(q / size * 2.0 - 1.0, 0.0, 1.0);
  vLocal = position.xy;
  vSeed = s0;
  // Each mark is a little lighter or darker and warmer or cooler than the picture under it.
  vColour = texture2D(raw, p / size).rgb * (1.0 + jitter * (s3 - 0.5)) * vec3(1.0 + 0.06 * (s0 - 0.5), 1.0, 1.0 - 0.08 * (s0 - 0.5));
}`;

/** Bristle streaks along the stroke, dry ragged ends and sides. */
const STROKE_FRAGMENT = `
varying vec2 vLocal; varying vec3 vColour; varying float vSeed;
float rnd(float x){ return fract(sin(x * 91.3458) * 47453.5453); }
void main(){
  float row = floor((vLocal.y + 0.5) * 9.0);
  float streak = rnd(row + vSeed * 97.0);
  float end = rnd(row * 3.1 + vSeed * 53.0);
  if (abs(vLocal.x) > 0.5 - 0.2 * end) discard;
  if (abs(vLocal.y) > 0.5 - 0.1 * streak) discard;
  gl_FragColor = vec4(vColour * (0.9 + 0.2 * streak), 1.0);
}`;

/** Canvas grain, a little more light in the light and dark in the dark. Fixed per pixel, so it is still. */
const PICTURE = `
uniform sampler2D day; uniform sampler2D night; uniform sampler2D depth; uniform float mixNight; varying vec2 vUv;
void main(){
  vec3 c = mix(texture2D(day, vUv).rgb, texture2D(night, vUv).rgb, mixNight);
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  c = (c - 0.5) * 1.06 + 0.5;
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  gl_FragColor = vec4(c * (1.0 + (grain - 0.5) * 0.035), 1.0);
  gl_FragDepth = texture2D(depth, vUv).r;
}`;

/** Stroke layers from the back forward. Length in design pixels of a 1440 wide frame, and the grid cell as a share of it. */
const LAYERS = [
  { len: 60, cell: 0.5, gate: 0, seed: 1, edge: 0, detail: 0, jitter: 0.3 },
  { len: 28, cell: 0.5, gate: 0, seed: 2, edge: 0, detail: 0, jitter: 0.22 },
  { len: 12, cell: 0.5, gate: 1, seed: 3, edge: 0.004, detail: 0.1, jitter: 0.12 },
  { len: 5, cell: 0.8, gate: 1, seed: 4, edge: 0.004, detail: 0.14, jitter: 0.1 },
] as const;

const GUIDE_CLEAR = new THREE.Color(0.5, 0.5, 0.5);

interface Layer {
  readonly scene: THREE.Scene;
  readonly material: THREE.ShaderMaterial;
  readonly geometry: THREE.InstancedBufferGeometry;
}

/**
 * Paints the still world once for each light (morning and dusk) with brush strokes, and keeps the
 * two pictures. Live things are drawn after the picture, and they are hidden behind it by the painted depth.
 */
export class Painter {
  private raw: THREE.WebGLRenderTarget | null = null;
  private guide: THREE.WebGLRenderTarget | null = null;
  private day: THREE.WebGLRenderTarget | null = null;
  private night: THREE.WebGLRenderTarget | null = null;
  private layers: Layer[] = [];
  private key = '';
  private factor: number;
  private readonly ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad = new THREE.PlaneGeometry(2, 2);
  private readonly quadScene = new THREE.Scene();
  private readonly blurMaterial: THREE.ShaderMaterial;
  private readonly blurMesh: THREE.Mesh;
  private readonly guideMaterial: THREE.ShaderMaterial;
  private readonly pictureScene = new THREE.Scene();
  private readonly pictureMaterial: THREE.ShaderMaterial;
  private readonly pictureMesh: THREE.Mesh;
  private readonly renderer: THREE.WebGLRenderer;

  constructor(renderer: THREE.WebGLRenderer, quality: 'low' | 'high') {
    this.renderer = renderer;
    this.factor = quality === 'high' ? 1 : 2;
    this.blurMaterial = new THREE.ShaderMaterial({
      uniforms: { src: { value: null }, step: { value: new THREE.Vector2() } },
      vertexShader: VERTEX,
      fragmentShader: BLUR,
      depthTest: false,
      depthWrite: false,
    });
    this.blurMesh = new THREE.Mesh(this.quad, this.blurMaterial);
    this.quadScene.add(this.blurMesh);
    this.guideMaterial = new THREE.ShaderMaterial({
      uniforms: { uVP: { value: new THREE.Matrix4() }, size: { value: new THREE.Vector2() } },
      vertexShader: GUIDE_VERTEX,
      fragmentShader: GUIDE_FRAGMENT,
    });
    this.pictureMaterial = new THREE.ShaderMaterial({
      uniforms: { day: { value: null }, night: { value: null }, depth: { value: null }, mixNight: { value: 0 } },
      vertexShader: VERTEX,
      fragmentShader: PICTURE,
      depthFunc: THREE.AlwaysDepth,
      depthTest: true,
      depthWrite: true,
    });
    this.pictureMesh = new THREE.Mesh(this.quad, this.pictureMaterial);
    this.pictureScene.add(this.pictureMesh);
  }

  /** Low quality paints a quarter of the strokes. Takes effect at the next paint. */
  setQuality(quality: 'low' | 'high'): void {
    this.factor = quality === 'high' ? 1 : 2;
    this.key = '';
  }

  /** Makes the targets and the stroke grids the size of the canvas drawing buffer. */
  private size(width: number, height: number): void {
    const key = `${width}x${height}x${this.factor}`;
    if (key === this.key) return;
    this.dispose(false);
    this.key = key;
    const unit = Math.max(0.4, width / 1440);
    const half = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false } as const;
    const depth = new THREE.DepthTexture(width, height);
    this.raw = new THREE.WebGLRenderTarget(width, height, { ...half, depthBuffer: true, depthTexture: depth });
    this.guide = new THREE.WebGLRenderTarget(width, height, { ...half, depthBuffer: true });
    this.day = new THREE.WebGLRenderTarget(width, height, half);
    this.night = new THREE.WebGLRenderTarget(width, height, half);
    this.layers = LAYERS.map((spec) => {
      const cell = this.cellOf(spec, unit);
      return this.makeLayer(spec, Math.ceil(width / cell) * Math.ceil(height / cell));
    });
  }

  /** Grid spacing in pixels: a share of the stroke length, doubled at low quality. */
  private cellOf(spec: (typeof LAYERS)[number], unit: number): number {
    return spec.len * spec.cell * this.factor * unit;
  }

  private makeLayer(layer: (typeof LAYERS)[number], count: number): Layer {
    const geometry = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(1, 1);
    geometry.index = plane.index;
    geometry.setAttribute('position', plane.attributes.position!);
    geometry.instanceCount = count;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        raw: { value: null },
        guide: { value: null },
        size: { value: new THREE.Vector2() },
        cols: { value: 1 },
        cell: { value: 1 },
        len: { value: layer.len },
        seed: { value: layer.seed },
        gate: { value: layer.gate },
        edgeLimit: { value: layer.edge },
        detailLimit: { value: layer.detail },
        jitter: { value: layer.jitter },
      },
      vertexShader: STROKE_VERTEX,
      fragmentShader: STROKE_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    return { scene, material, geometry };
  }

  /**
   * Paints the still world twice: first with `setNight(0)`, then `setNight(1)`. Each painting is
   * the world's colour, its stroke direction and depth, a blurred underpaint, then the strokes.
   */
  paint(world: THREE.Scene, camera: THREE.Camera, setNight: (night: number) => void, width: number, height: number): void {
    this.size(width, height);
    const { renderer } = this;
    const raw = this.raw!;
    const guide = this.guide!;
    const unit = Math.max(0.4, width / 1440);
    const prevAuto = renderer.autoClear;
    renderer.toneMapping = THREE.NoToneMapping;
    const viewProjection = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.guideMaterial.uniforms.uVP!.value = viewProjection;
    this.guideMaterial.uniforms.size!.value = new THREE.Vector2(width, height);
    this.blurMaterial.uniforms.step!.value = new THREE.Vector2((6 * unit) / width, (6 * unit) / height);
    for (const [night, out] of [[0, this.day], [1, this.night]] as const) {
      setNight(night);
      renderer.autoClear = true;
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(raw);
      renderer.render(world, camera);
      world.overrideMaterial = this.guideMaterial;
      renderer.setClearColor(GUIDE_CLEAR, 1);
      renderer.setRenderTarget(guide);
      renderer.render(world, camera);
      world.overrideMaterial = null;
      this.blurMaterial.uniforms.src!.value = raw.texture;
      renderer.setRenderTarget(out!);
      renderer.render(this.quadScene, this.ortho);
      renderer.autoClear = false;
      LAYERS.forEach((spec, i) => {
        const layer = this.layers[i]!;
        const cell = this.cellOf(spec, unit);
        const u = layer.material.uniforms;
        u.raw!.value = raw.texture;
        u.guide!.value = guide.texture;
        u.size!.value = new THREE.Vector2(width, height);
        u.cols!.value = Math.ceil(width / cell);
        u.cell!.value = cell;
        u.len!.value = spec.len * unit;
        renderer.setRenderTarget(out!);
        renderer.render(layer.scene, this.ortho);
      });
    }
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = prevAuto;
    this.pictureMaterial.uniforms.depth!.value = raw.depthTexture;
  }

  /** Draws the painting for a night mix, then the live things over it. Depth comes from the painting. */
  draw(live: THREE.Scene, camera: THREE.Camera, night: number): void {
    const { renderer } = this;
    if (!this.day || !this.night) return;
    this.pictureMaterial.uniforms.day!.value = this.day.texture;
    this.pictureMaterial.uniforms.night!.value = this.night.texture;
    this.pictureMaterial.uniforms.mixNight!.value = night;
    renderer.setRenderTarget(null);
    renderer.clear(true, true, false);
    renderer.render(this.pictureScene, this.ortho);
    renderer.render(live, camera);
  }

  dispose(all = true): void {
    this.raw?.depthTexture?.dispose();
    this.raw?.dispose();
    this.guide?.dispose();
    this.day?.dispose();
    this.night?.dispose();
    for (const layer of this.layers) {
      layer.geometry.dispose();
      layer.material.dispose();
    }
    this.raw = this.guide = this.day = this.night = null;
    this.layers = [];
    this.key = '';
    if (!all) return;
    this.quad.dispose();
    this.blurMaterial.dispose();
    this.guideMaterial.dispose();
    this.pictureMaterial.dispose();
  }
}
