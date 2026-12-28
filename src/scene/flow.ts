import * as THREE from 'three';
import { FX_LAYER } from './outlinePass';

const BEAD_SPACING = 7;
const BEAD_LENGTH = 2;
const PLUG_CLEARANCE = 2;
const BEAD_MM_PER_SECOND = 40;
const FADE_MS = 200;
const OPACITY_SNAP = 0.02;
const BEAD_RADIUS = 1.05;
const CORE = '#fff6d0';
const RIM = '#241d15';

const vertexShader = `
  uniform float uLength;
  varying float vAlong;
  varying float vFacing;
  void main() {
    vAlong = uv.x * uLength;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 toEye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-mv.xyz);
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
    float along = abs(mod(vAlong - uOffset, ${BEAD_SPACING.toFixed(1)}) - ${(BEAD_SPACING / 2).toFixed(1)}) / ${(BEAD_LENGTH / 2).toFixed(1)};
    float across = sqrt(max(0.0, 1.0 - vFacing * vFacing));
    float centreToRim = length(vec2(along, across));
    float ends = smoothstep(${PLUG_CLEARANCE.toFixed(1)}, ${(PLUG_CLEARANCE + 0.4).toFixed(1)}, vAlong) * smoothstep(${PLUG_CLEARANCE.toFixed(1)}, ${(PLUG_CLEARANCE + 0.4).toFixed(1)}, uLength - vAlong);
    float alpha = (1.0 - smoothstep(0.86, 1.0, centreToRim)) * ends * uOpacity;
    if (alpha <= 0.0) discard;
    gl_FragColor = vec4(mix(uCore, uRim, smoothstep(0.52, 0.7, centreToRim)), alpha);
    #include <colorspace_fragment>
  }
`;

export function fade(opacity: number, goal: number, dt: number): number {
  const next = goal + (opacity - goal) * Math.exp((-3 * dt) / FADE_MS);
  return Math.abs(goal - next) < OPACITY_SNAP ? goal : next;
}

export interface FlowBeads {
  step(dt: number, direction: -1 | 0 | 1, reducedMotion: boolean): void;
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
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, BEAD_RADIUS, 12, false), material);
  mesh.layers.set(FX_LAYER);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.ignoredByFit = true;
  mesh.visible = false;
  wire.add(mesh);

  const uniforms = material.uniforms;
  let lastHeading = 1;
  return {
    step(dt, direction, reducedMotion) {
      if (direction) lastHeading = Math.sign(direction);
      const next = fade(uniforms.uOpacity.value as number, direction ? 1 : 0, dt);
      uniforms.uOpacity.value = next;
      mesh.visible = next > 0;
      if (!mesh.visible || reducedMotion) return;
      uniforms.uOffset.value = ((uniforms.uOffset.value as number) + (lastHeading * BEAD_MM_PER_SECOND * dt) / 1000) % BEAD_SPACING;
    },
  };
}
