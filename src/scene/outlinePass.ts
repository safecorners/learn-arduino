import * as THREE from 'three';

const OUTLINED_LAYER = 0;
export const FX_LAYER = 1;

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = `
  uniform sampler2D tColor;
  uniform sampler2D tNormal;
  uniform sampler2D tDepth;
  uniform vec2 texel;
  uniform float thickness;
  uniform float depthScale;
  uniform float depthThreshold;
  uniform float normalThreshold;
  uniform vec3 lineColor;
  uniform float lineOpacity;
  uniform float pixelRatio;
  uniform vec3 bgCenter;
  uniform vec3 bgEdge;
  uniform vec3 gridColor;
  uniform vec2 resolution;
  varying vec2 vUv;

  float depthAt(vec2 uv) { return texture2D(tDepth, uv).r * depthScale; }

  float edgePair(vec2 uv, vec2 off, float d0, vec4 n0) {
    vec4 na = texture2D(tNormal, uv + off);
    vec4 nb = texture2D(tNormal, uv - off);
    float edge = max(abs(na.a - n0.a), abs(nb.a - n0.a));
    if (n0.a > 0.5) {
      float da = depthAt(uv + off);
      float db = depthAt(uv - off);
      float depthCurvature = abs(da + db - 2.0 * d0);
      float stepA = na.a > 0.5 ? abs(da - d0) : 0.0;
      float stepB = nb.a > 0.5 ? abs(db - d0) : 0.0;
      edge = max(edge, smoothstep(depthThreshold, depthThreshold * 2.0, min(depthCurvature, max(stepA, stepB) * 2.0)));
      vec3 centreNormal = n0.xyz * 2.0 - 1.0;
      float bendA = na.a > 0.5 ? 1.0 - dot(centreNormal, na.xyz * 2.0 - 1.0) : 0.0;
      float bendB = nb.a > 0.5 ? 1.0 - dot(centreNormal, nb.xyz * 2.0 - 1.0) : 0.0;
      edge = max(edge, smoothstep(normalThreshold, normalThreshold * 2.0, max(bendA, bendB)));
    }
    return edge;
  }

  vec3 srgbToLinear(vec3 c) { return pow(c, vec3(2.2)); }

  void main() {
    vec4 n0 = texture2D(tNormal, vUv);
    float d0 = depthAt(vUv);
    vec2 o = texel * thickness;
    float edge = edgePair(vUv, vec2(o.x, 0.0), d0, n0);
    edge = max(edge, edgePair(vUv, vec2(0.0, o.y), d0, n0));
    edge = max(edge, edgePair(vUv, o * 0.7071, d0, n0));
    edge = max(edge, edgePair(vUv, vec2(o.x, -o.y) * 0.7071, d0, n0));

    vec4 scene = texture2D(tColor, vUv);
    gl_FragColor = vec4(scene.rgb, 1.0);
    #include <tonemapping_fragment>
    vec3 lit = gl_FragColor.rgb;

    vec2 fromPaperCentre = (vUv - vec2(0.5, 0.56)) * vec2(resolution.x / resolution.y, 1.0);
    vec3 bg = mix(bgCenter, bgEdge, smoothstep(0.05, 0.95, length(fromPaperCentre)));
    vec2 cssPx = gl_FragCoord.xy / pixelRatio;
    vec2 toFineLine = abs(mod(cssPx + 12.0, 24.0) - 12.0);
    vec2 toBoldLine = abs(mod(cssPx + 60.0, 120.0) - 60.0);
    float ink = max(
      (1.0 - smoothstep(0.35, 0.95, min(toFineLine.x, toFineLine.y))) * 0.5,
      (1.0 - smoothstep(0.5, 1.2, min(toBoldLine.x, toBoldLine.y))) * 0.95
    );
    bg = mix(bg, gridColor, ink);

    vec3 color = srgbToLinear(bg) * (1.0 - scene.a) + lit;
    color = mix(color, srgbToLinear(lineColor), clamp(edge, 0.0, 1.0) * lineOpacity);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

export interface Backdrop {
  center: string;
  edge: string;
  grid: string;
}

interface OutlineOptions {
  lineColor?: string;
  thickness?: number;
  opacity?: number;
  background?: Backdrop;
}

export class OutlinePass {
  private colorTarget: THREE.WebGLRenderTarget;
  private normalTarget: THREE.WebGLRenderTarget;
  private normalMaterial = new THREE.MeshNormalMaterial();
  private material: THREE.ShaderMaterial;
  private quad: THREE.Mesh;
  private quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quadScene = new THREE.Scene();
  private thickness: number;

  constructor(
    private renderer: THREE.WebGLRenderer,
    {
      lineColor = '#241d15',
      thickness = 1.25,
      opacity = 0.92,
      background = { center: '#fbf6ea', edge: '#ece2cd', grid: '#d5c7a9' },
    }: OutlineOptions = {},
  ) {
    this.thickness = thickness;
    this.colorTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.normalTarget = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.FloatType),
    });
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        tColor: { value: this.colorTarget.texture },
        tNormal: { value: this.normalTarget.texture },
        tDepth: { value: this.normalTarget.depthTexture },
        texel: { value: new THREE.Vector2() },
        resolution: { value: new THREE.Vector2(1, 1) },
        thickness: { value: thickness },
        pixelRatio: { value: 1 },
        depthScale: { value: 1 },
        depthThreshold: { value: 0.45 },
        normalThreshold: { value: 0.2 },
        lineColor: { value: new THREE.Color(lineColor) },
        lineOpacity: { value: opacity },
        bgCenter: { value: new THREE.Color(background.center) },
        bgEdge: { value: new THREE.Color(background.edge) },
        gridColor: { value: new THREE.Color(background.grid) },
      },
      depthTest: false,
      depthWrite: false,
    });
    const srgbUniforms = ['lineColor', 'bgCenter', 'bgEdge', 'gridColor'];
    for (const k of srgbUniforms) {
      const c = this.material.uniforms[k].value as THREE.Color;
      c.convertLinearToSRGB();
    }
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  setSize(width: number, height: number, pixelRatio: number): void {
    const w = Math.max(1, Math.round(width * pixelRatio));
    const h = Math.max(1, Math.round(height * pixelRatio));
    this.colorTarget.setSize(w, h);
    this.normalTarget.setSize(w, h);
    const u = this.material.uniforms;
    u.texel.value.set(1 / w, 1 / h);
    u.resolution.value.set(w, h);
    u.pixelRatio.value = pixelRatio;
    u.thickness.value = this.thickness * pixelRatio;
  }

  render(scene: THREE.Scene, camera: THREE.OrthographicCamera | THREE.PerspectiveCamera, overlay?: THREE.Scene): void {
    const r = this.renderer;
    const mask = camera.layers.mask;
    this.material.uniforms.depthScale.value = camera.far - camera.near;

    const background = scene.background;
    scene.background = null;
    r.setClearColor(0x000000, 0);
    camera.layers.set(OUTLINED_LAYER);
    scene.overrideMaterial = this.normalMaterial;
    r.setRenderTarget(this.normalTarget);
    r.clear();
    r.render(scene, camera);
    scene.overrideMaterial = null;

    camera.layers.enableAll();
    r.setRenderTarget(this.colorTarget);
    r.clear();
    r.render(scene, camera);
    camera.layers.mask = mask;
    scene.background = background;

    r.setRenderTarget(null);
    r.render(this.quadScene, this.quadCamera);

    if (overlay && overlay.children.length) {
      const autoClear = r.autoClear;
      r.autoClear = false;
      r.clearDepth();
      r.render(overlay, camera);
      r.autoClear = autoClear;
    }
  }

  dispose(): void {
    this.colorTarget.dispose();
    this.normalTarget.dispose();
    this.normalMaterial.dispose();
    this.material.dispose();
    this.quad.geometry.dispose();
  }
}
