import * as THREE from 'three';

const VERTEX = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Luminance gradients per pixel, stored as the structure tensor (gx*gx, gy*gy, gx*gy). */
const TENSOR = `
uniform sampler2D src; uniform vec2 texel; varying vec2 vUv;
float lum(vec2 o){ return dot(texture2D(src, vUv + texel * o).rgb, vec3(0.3, 0.59, 0.11)); }
void main(){
  float gx = (lum(vec2(1., 1.)) + 2. * lum(vec2(1., 0.)) + lum(vec2(1., -1.)))
           - (lum(vec2(-1., 1.)) + 2. * lum(vec2(-1., 0.)) + lum(vec2(-1., -1.)));
  float gy = (lum(vec2(-1., 1.)) + 2. * lum(vec2(0., 1.)) + lum(vec2(1., 1.)))
           - (lum(vec2(-1., -1.)) + 2. * lum(vec2(0., -1.)) + lum(vec2(1., -1.)));
  gl_FragColor = vec4(gx * gx, gy * gy, gx * gy, 1.0);
}`;

/**
 * Anisotropic Kuwahara: each pixel takes the calmest of four overlapping sectors inside an
 * ellipse that is long along the edge it sits on, so the paint follows the shapes.
 */
const KUWAHARA = `
uniform sampler2D src; uniform sampler2D tensor; uniform vec2 texel; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec3 T = vec3(0.0); float ws = 0.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    float w = exp(-float(i * i + j * j) / 3.0);
    T += w * texture2D(tensor, vUv + texel * vec2(float(i), float(j))).xyz;
    ws += w;
  }
  T /= ws;
  float E = T.x, G = T.y, F = T.z;
  float root = sqrt((E - G) * (E - G) + 4.0 * F * F);
  float l1 = 0.5 * (E + G + root), l2 = 0.5 * (E + G - root);
  float A = (l1 - l2) / (l1 + l2 + 1e-6);
  // Flat colour has no gradient, and atan(0, 0) is undefined on some GPUs, so nudge it off zero.
  vec2 st = vec2(E - G, 2.0 * F) + 1e-9;
  float phi = 0.5 * atan(st.y, st.x);
  vec2 across = vec2(cos(phi), sin(phi));
  vec2 along = vec2(-across.y, across.x);
  float a = float(R) * (1.0 + A);
  float b = max(float(R) / (1.0 + A), 1.5);
  vec2 d0 = vec2(0.7071, 0.7071), d1 = vec2(-0.7071, 0.7071), d2 = vec2(-0.7071, -0.7071), d3 = vec2(0.7071, -0.7071);
  vec3 s0 = vec3(0.0), s1 = s0, s2 = s0, s3 = s0, q0 = s0, q1 = s0, q2 = s0, q3 = s0;
  float n0 = 0.0, n1 = 0.0, n2 = 0.0, n3 = 0.0;
  for (int j = -R; j <= R; j++) for (int i = -R; i <= R; i++) {
    vec2 o = vec2(float(i), float(j));
    vec2 p = vec2(dot(o, along) / a, dot(o, across) / b);
    float r2 = dot(p, p);
    if (r2 > 1.0) continue;
    vec3 c = texture2D(src, vUv + texel * o).rgb;
    float w = 1.0 - r2;
    vec2 pn = p / max(sqrt(r2), 1e-4);
    if (dot(pn, d0) > 0.35) { s0 += w * c; q0 += w * c * c; n0 += w; }
    if (dot(pn, d1) > 0.35) { s1 += w * c; q1 += w * c * c; n1 += w; }
    if (dot(pn, d2) > 0.35) { s2 += w * c; q2 += w * c * c; n2 += w; }
    if (dot(pn, d3) > 0.35) { s3 += w * c; q3 += w * c * c; n3 += w; }
  }
  vec3 m0 = s0 / max(n0, 1e-4), m1 = s1 / max(n1, 1e-4), m2 = s2 / max(n2, 1e-4), m3 = s3 / max(n3, 1e-4);
  float v0 = dot(q0 / max(n0, 1e-4) - m0 * m0, vec3(1.0));
  float v1 = dot(q1 / max(n1, 1e-4) - m1 * m1, vec3(1.0));
  float v2 = dot(q2 / max(n2, 1e-4) - m2 * m2, vec3(1.0));
  float v3 = dot(q3 / max(n3, 1e-4) - m3 * m3, vec3(1.0));
  vec3 best = m0; float bv = v0;
  if (v1 < bv) { best = m1; bv = v1; }
  if (v2 < bv) { best = m2; bv = v2; }
  if (v3 < bv) { best = m3; }
  // Short strokes along the edge: a little light and dark, in cells that are long along it.
  float stroke = hash(floor(vec2(dot(gl_FragCoord.xy, across) * 0.35, dot(gl_FragCoord.xy, along) * 0.05)));
  gl_FragColor = vec4(best * (0.94 + 0.12 * stroke), 1.0);
}`;

/** The picture on screen: the day or night painting, mixed by one number, with the painted depth written to the depth buffer. */
const PICTURE = `
uniform sampler2D day; uniform sampler2D night; uniform sampler2D depth; uniform float mixNight; varying vec2 vUv;
void main(){
  vec3 c = mix(texture2D(day, vUv).rgb, texture2D(night, vUv).rgb, mixNight);
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  c = max(mix(vec3(l), c, 1.25), 0.0);
  gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)), 1.0);
  gl_FragDepth = texture2D(depth, vUv).r;
}`;

/**
 * Paints the still world once for each light (morning and dusk) and keeps the two pictures.
 * Live things are drawn after the picture, and they are hidden behind it by the painted depth.
 */
export class Painter {
  private raw: THREE.WebGLRenderTarget | null = null;
  private tensor: THREE.WebGLRenderTarget | null = null;
  private day: THREE.WebGLRenderTarget | null = null;
  private night: THREE.WebGLRenderTarget | null = null;
  private readonly ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad = new THREE.PlaneGeometry(2, 2);
  private readonly filterScene = new THREE.Scene();
  private readonly tensorMaterial: THREE.ShaderMaterial;
  private readonly kuwaharaMaterial: THREE.ShaderMaterial;
  private readonly pictureScene = new THREE.Scene();
  private readonly pictureMaterial: THREE.ShaderMaterial;
  private readonly filterMesh: THREE.Mesh;
  private readonly pictureMesh: THREE.Mesh;
  private readonly radius: number;

  private readonly renderer: THREE.WebGLRenderer;

  constructor(renderer: THREE.WebGLRenderer, quality: 'low' | 'high') {
    this.renderer = renderer;
    this.radius = quality === 'high' ? 4 : 2;
    this.tensorMaterial = new THREE.ShaderMaterial({
      uniforms: { src: { value: null }, texel: { value: new THREE.Vector2() } },
      vertexShader: VERTEX,
      fragmentShader: TENSOR,
      depthTest: false,
      depthWrite: false,
    });
    this.kuwaharaMaterial = new THREE.ShaderMaterial({
      uniforms: { src: { value: null }, tensor: { value: null }, texel: { value: new THREE.Vector2() } },
      vertexShader: VERTEX,
      fragmentShader: `#define R ${this.radius}\n${KUWAHARA}`,
      depthTest: false,
      depthWrite: false,
    });
    this.filterMesh = new THREE.Mesh(this.quad, this.tensorMaterial);
    this.filterScene.add(this.filterMesh);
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

  /** Makes the targets the size of the canvas drawing buffer. Called before painting and after every resize. */
  private size(width: number, height: number): void {
    if (this.raw && this.raw.width === width && this.raw.height === height) return;
    this.dispose(false);
    const half = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false } as const;
    const depth = new THREE.DepthTexture(width, height);
    this.raw = new THREE.WebGLRenderTarget(width, height, { ...half, depthBuffer: true, depthTexture: depth });
    this.tensor = new THREE.WebGLRenderTarget(width, height, half);
    this.day = new THREE.WebGLRenderTarget(width, height, half);
    this.night = new THREE.WebGLRenderTarget(width, height, half);
  }

  /**
   * Paints the still world twice: first with `setNight(0)`, then `setNight(1)`. The world is
   * rendered at full canvas size, then filtered once per painting.
   */
  paint(world: THREE.Scene, camera: THREE.Camera, setNight: (night: number) => void, width: number, height: number): void {
    this.size(width, height);
    const { renderer } = this;
    const raw = this.raw!;
    const tensor = this.tensor!;
    const prevAuto = renderer.autoClear;
    renderer.autoClear = true;
    renderer.toneMapping = THREE.NoToneMapping;
    const texel = new THREE.Vector2(1 / width, 1 / height);
    for (const [night, out] of [[0, this.day], [1, this.night]] as const) {
      setNight(night);
      renderer.setRenderTarget(raw);
      renderer.render(world, camera);
      this.tensorMaterial.uniforms.src!.value = raw.texture;
      this.tensorMaterial.uniforms.texel!.value = texel;
      this.filterMesh.material = this.tensorMaterial;
      renderer.setRenderTarget(tensor);
      renderer.render(this.filterScene, this.ortho);
      this.kuwaharaMaterial.uniforms.src!.value = raw.texture;
      this.kuwaharaMaterial.uniforms.tensor!.value = tensor.texture;
      this.kuwaharaMaterial.uniforms.texel!.value = texel;
      this.filterMesh.material = this.kuwaharaMaterial;
      renderer.setRenderTarget(out);
      renderer.render(this.filterScene, this.ortho);
    }
    renderer.setRenderTarget(null);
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
    this.tensor?.dispose();
    this.day?.dispose();
    this.night?.dispose();
    this.raw = this.tensor = this.day = this.night = null;
    if (!all) return;
    this.quad.dispose();
    this.tensorMaterial.dispose();
    this.kuwaharaMaterial.dispose();
    this.pictureMaterial.dispose();
  }
}
