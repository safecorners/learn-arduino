import * as THREE from 'three';
import { FX_LAYER } from './outlinePass';

/** 구슬 사이의 거리 (mm, 앞 구슬의 가운데에서 다음 구슬의 가운데까지) */
const SPACING = 7;
/** 구슬 하나의 길이 (mm) */
const BEAD = 2;
/** 선의 양 끝에서 비워 두는 길이 (mm). 커넥터 마개와 겹치지 않게 해요. */
const END = 2;
/** 1초에 나아가는 거리 (mm). 전류의 크기와는 상관없어요. */
const SPEED = 40;
/** 나타나고 사라지는 데 걸리는 시간 (ms). 이만큼 지나면 95%쯤 바뀌어요. */
const FADE_MS = 200;
/** 이만큼 가까워지면 끝까지 바꿔요(다 나타나거나 다 사라져요). */
const SNAP = 0.02;
/** 구슬을 그리는 튜브의 반지름 (mm). 전선(0.8mm)에 조금 굵게 덧씌워요. */
const RADIUS = 1.05;
/** 밝은 속과 어두운 테두리. 빨강, 검정, 주황 어느 선 위에서도 보여요. */
const CORE = '#fff6d0';
const RIM = '#241d15';

const vertexShader = /* glsl */ `
  uniform float uLength;
  varying float vAlong;
  varying float vFacing;
  void main() {
    // TubeGeometry는 곡선의 길이를 고르게 나눠 uv.x를 0에서 1까지 매겨요. 길이를 곱하면 선을 따라 잰 mm예요.
    vAlong = uv.x * uLength;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 toEye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-mv.xyz);
    // 화면을 마주 보는 면은 1, 튜브의 옆선(화면에서 본 가장자리)일수록 0이에요.
    vFacing = abs(dot(normalize(normalMatrix * normal), toEye));
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uLength;
  uniform float uOffset;
  uniform float uOpacity;
  uniform vec3 uCore;
  uniform vec3 uRim;
  varying float vAlong;
  varying float vFacing;
  void main() {
    // 구슬의 가운데까지의 거리: 선을 따라(along)와 화면에서 본 튜브의 가로(across)로 재요. 0은 가운데, 1은 구슬의 가장자리예요.
    // 튜브의 지름과 구슬의 길이가 비슷해서, 어느 쪽에서 봐도 둥근 구슬이에요.
    float along = abs(mod(vAlong - uOffset, ${SPACING.toFixed(1)}) - ${(SPACING / 2).toFixed(1)}) / ${(BEAD / 2).toFixed(1)};
    float across = sqrt(max(0.0, 1.0 - vFacing * vFacing));
    float d = length(vec2(along, across));
    // 양 끝을 비우고, 구슬의 가장자리는 부드럽게 흐려요 (계단이 보이지 않게).
    float ends = smoothstep(${END.toFixed(1)}, ${(END + 0.4).toFixed(1)}, vAlong) * smoothstep(${END.toFixed(1)}, ${(END + 0.4).toFixed(1)}, uLength - vAlong);
    float alpha = (1.0 - smoothstep(0.86, 1.0, d)) * ends * uOpacity;
    if (alpha <= 0.0) discard;
    gl_FragColor = vec4(mix(uCore, uRim, smoothstep(0.52, 0.7, d)), alpha);
    #include <colorspace_fragment>
  }
`;

/**
 * 구슬의 불투명도를 목표(1: 보임, 0: 숨김) 쪽으로 dt(ms)만큼 옮겨요.
 * 남은 차이를 일정한 비율로 줄여서(지수적으로), FADE_MS가 지나면 95%쯤 바뀌어요.
 * 그래서 50ms씩 켜고 끄는 빠른 깜빡임에서는 구슬이 0으로 떨어지지 않고 절반쯤의 밝기 언저리에 머물러요(번쩍거리지 않아요).
 * 어디서 시작했는지와 상관없이 같은 밝기로 모여요.
 */
export function fade(now: number, goal: number, dt: number): number {
  const next = goal + (now - goal) * Math.exp((-3 * dt) / FADE_MS);
  return Math.abs(goal - next) < SNAP ? goal : next;
}

/** 점퍼선 한 가닥 위의 구슬 */
export interface FlowBeads {
  /**
   * 화면을 그릴 때마다 불러요. dt: 지난 시간(ms).
   * direction: 1은 곡선을 따라(보드에서 부품으로), -1은 거슬러(부품에서 보드로), 0은 흐르지 않음.
   * still: 움직이지 않고 제자리에 그려요 (동작 줄이기).
   */
  step(dt: number, direction: number, still: boolean): void;
}

/**
 * 점퍼선(createWire가 만든 묶음)에 구슬을 덧씌워요. 전선의 곡선(userData.curve)에 조금 굵은 튜브를 하나 더 만들고,
 * 셰이더가 일정한 간격의 구슬만 남겨요. 프레임마다 바뀌는 것은 밀린 거리와 불투명도뿐이에요.
 * 효과 레이어(FX_LAYER)에 둬서 윤곽선이 생기지 않고, 광선(누르기, 올리기)도 건너뛰어요. 그림자도 만들지 않아요.
 * 전선의 자식이라서 선을 빼면(숨기면) 구슬도 함께 숨어요.
 */
export function addFlow(wire: THREE.Object3D): FlowBeads {
  const curve = wire.userData.curve as THREE.Curve<THREE.Vector3>;
  const length = curve.getLength();
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uLength: { value: length },
      uOffset: { value: 0 },
      uOpacity: { value: 0 },
      uCore: { value: new THREE.Color(CORE) },
      uRim: { value: new THREE.Color(RIM) },
    },
    transparent: true,
    depthWrite: false,
  });
  const segments = Math.max(48, Math.round(length * 3));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, RADIUS, 12, false), material);
  mesh.layers.set(FX_LAYER);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  // 장면의 크기를 잴 때(Stage.fit) 빼요. 전선보다 굵어서 처음 시점이 달라지면 안 돼요.
  mesh.userData.unmeasured = true;
  mesh.visible = false;
  wire.add(mesh);

  const uniforms = material.uniforms;
  /** 흐름이 끊긴 뒤에도 사라지는 동안에는 가던 쪽으로 가요. */
  let heading = 1;
  return {
    step(dt, direction, still) {
      if (direction) heading = Math.sign(direction);
      const next = fade(uniforms.uOpacity.value as number, direction ? 1 : 0, dt);
      uniforms.uOpacity.value = next;
      mesh.visible = next > 0;
      if (!mesh.visible || still) return;
      // 한 간격만큼 가면 처음과 같은 그림이라서, 쌓인 거리는 간격 안으로 접어요.
      uniforms.uOffset.value = ((uniforms.uOffset.value as number) + (heading * SPEED * dt) / 1000) % SPACING;
    },
  };
}
