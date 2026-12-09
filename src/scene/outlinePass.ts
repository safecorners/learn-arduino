import * as THREE from 'three';

/** 윤곽선 검출에서 빼는 레이어 (빛 번짐, 그림자 바닥 등 효과용) */
export const FX_LAYER = 1;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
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

  // 가운데 픽셀과 반대편 이웃 한 쌍을 비교해 경계 세기를 구해요.
  float edgePair(vec2 uv, vec2 off, float d0, vec4 n0) {
    vec4 na = texture2D(tNormal, uv + off);
    vec4 nb = texture2D(tNormal, uv - off);
    // 물체와 빈 공간의 경계(실루엣)
    float e = max(abs(na.a - n0.a), abs(nb.a - n0.a));
    if (n0.a > 0.5) {
      float da = depthAt(uv + off);
      float db = depthAt(uv - off);
      // 깊이의 2차 미분: 기울어진 면은 무시하고 계단(겹친 부품)만 잡아요.
      float lap = abs(da + db - 2.0 * d0);
      float stepA = na.a > 0.5 ? abs(da - d0) : 0.0;
      float stepB = nb.a > 0.5 ? abs(db - d0) : 0.0;
      e = max(e, smoothstep(depthThreshold, depthThreshold * 2.0, min(lap, max(stepA, stepB) * 2.0)));
      // 법선이 꺾이는 모서리
      vec3 c = n0.xyz * 2.0 - 1.0;
      float ca = na.a > 0.5 ? 1.0 - dot(c, na.xyz * 2.0 - 1.0) : 0.0;
      float cb = nb.a > 0.5 ? 1.0 - dot(c, nb.xyz * 2.0 - 1.0) : 0.0;
      e = max(e, smoothstep(normalThreshold, normalThreshold * 2.0, max(ca, cb)));
    }
    return e;
  }

  vec3 srgbToLinear(vec3 c) { return pow(c, vec3(2.2)); }

  void main() {
    vec4 n0 = texture2D(tNormal, vUv);
    float d0 = depthAt(vUv);
    vec2 o = texel * thickness;
    float e = edgePair(vUv, vec2(o.x, 0.0), d0, n0);
    e = max(e, edgePair(vUv, vec2(0.0, o.y), d0, n0));
    e = max(e, edgePair(vUv, o * 0.7071, d0, n0));
    e = max(e, edgePair(vUv, vec2(o.x, -o.y) * 0.7071, d0, n0));

    // 장면 색(선형, 미리 곱한 알파)에 톤 매핑을 적용해요.
    vec4 scene = texture2D(tColor, vUv);
    gl_FragColor = vec4(scene.rgb, 1.0);
    #include <tonemapping_fragment>
    vec3 lit = gl_FragColor.rgb;

    // 배경: 종이의 은은한 원형 그라데이션 + 모눈 (24px마다 가는 선, 다섯 칸마다 굵은 선).
    // 화면에 붙은 무늬라 시점을 돌려도 움직이지 않아요.
    vec2 p = (vUv - vec2(0.5, 0.56)) * vec2(resolution.x / resolution.y, 1.0);
    vec3 bg = mix(bgCenter, bgEdge, smoothstep(0.05, 0.95, length(p)));
    vec2 px = gl_FragCoord.xy / pixelRatio;
    vec2 fine = abs(mod(px + 12.0, 24.0) - 12.0); // 가장 가까운 선까지의 거리
    vec2 bold = abs(mod(px + 60.0, 120.0) - 60.0);
    float ink = max(
      (1.0 - smoothstep(0.35, 0.95, min(fine.x, fine.y))) * 0.5,
      (1.0 - smoothstep(0.5, 1.2, min(bold.x, bold.y))) * 0.95
    );
    bg = mix(bg, gridColor, ink);

    vec3 color = srgbToLinear(bg) * (1.0 - scene.a) + lit;
    color = mix(color, srgbToLinear(lineColor), clamp(e, 0.0, 1.0) * lineOpacity);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

/** 3D 화면의 배경: 가운데와 가장자리의 종이색, 모눈의 색 */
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

/**
 * 화면 기반 윤곽선 후처리.
 * 1) 법선 재질로 한 번 그려 법선과 깊이를 얻고, 2) 색 장면을 MSAA로 그린 뒤,
 * 3) 전체 화면 셰이더가 실루엣·깊이 계단·법선 꺾임을 찾아 잉크 선을 입혀요.
 * 선 굵기가 어디서나 일정하고, 둥근 물체의 실루엣도 잡혀요.
 */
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
    // 배경 색은 sRGB 값 그대로 셰이더에 넘겨요.
    for (const k of ['lineColor', 'bgCenter', 'bgEdge', 'gridColor']) {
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

  /** overlay는 합성이 끝난 화면 위에 윤곽선 없이 그려요 (이름표, 안내 표시). */
  render(scene: THREE.Scene, camera: THREE.OrthographicCamera | THREE.PerspectiveCamera, overlay?: THREE.Scene): void {
    const r = this.renderer;
    const mask = camera.layers.mask;
    this.material.uniforms.depthScale.value = camera.far - camera.near;

    // 1) 법선 + 깊이 (효과 레이어 제외)
    const background = scene.background;
    scene.background = null;
    r.setClearColor(0x000000, 0);
    camera.layers.set(0);
    scene.overrideMaterial = this.normalMaterial;
    r.setRenderTarget(this.normalTarget);
    r.clear();
    r.render(scene, camera);
    scene.overrideMaterial = null;

    // 2) 색 장면 (모든 레이어)
    camera.layers.enableAll();
    r.setRenderTarget(this.colorTarget);
    r.clear();
    r.render(scene, camera);
    camera.layers.mask = mask;
    scene.background = background;

    // 3) 합성
    r.setRenderTarget(null);
    r.render(this.quadScene, this.quadCamera);

    // 4) 덮어 그리기: 뒤쪽 부품의 윤곽선이 이름표를 가리지 않아요.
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
