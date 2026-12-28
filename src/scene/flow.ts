import * as THREE from 'three';
import { FX_LAYER } from './outlinePass';

const SPACING = 7;
const BEAD = 2;
const END = 2;
const SPEED = 40;
const FADE_MS = 200;
const SNAP = 0.02;
const RADIUS = 1.05;
const CORE = '#fff6d0';
const RIM = '#241d15';

const vertexShader = `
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

const fragmentShader = `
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

export function fade(now: number, goal: number, dt: number): number {
  const next = goal + (now - goal) * Math.exp((-3 * dt) / FADE_MS);
  return Math.abs(goal - next) < SNAP ? goal : next;
}

export interface FlowBeads {
  step(dt: number, direction: number, still: boolean): void;
}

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
  mesh.userData.unmeasured = true;
  mesh.visible = false;
  wire.add(mesh);

  const uniforms = material.uniforms;
  let heading = 1;
  return {
    step(dt, direction, still) {
      if (direction) heading = Math.sign(direction);
      const next = fade(uniforms.uOpacity.value as number, direction ? 1 : 0, dt);
      uniforms.uOpacity.value = next;
      mesh.visible = next > 0;
      if (!mesh.visible || still) return;
      uniforms.uOffset.value = ((uniforms.uOffset.value as number) + (heading * SPEED * dt) / 1000) % SPACING;
    },
  };
}
