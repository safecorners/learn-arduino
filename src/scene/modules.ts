import * as THREE from 'three';
import { PITCH } from './grid';
import { canvasTexture, mat } from './materials';
import { createLed, type Led } from './parts';
import { finish } from './util';

export type TrafficPin = 'gnd' | 'r' | 'y' | 'g';
const TRAFFIC_PINS: readonly TrafficPin[] = ['gnd', 'r', 'y', 'g'];
const PIN_LABELS: Record<TrafficPin, string> = { gnd: 'GND', r: 'R', y: 'Y', g: 'G' };

export const TRAFFIC_COLORS = { r: '#ff3b30', y: '#ffcc00', g: '#30d158' } as const;

const PCB_W = 48;
const PCB_D = 18;
const PCB_T = 1.6;
const PCB_BOTTOM = 0.8;
const PCB_TOP = PCB_BOTTOM + PCB_T;
const PCB_CENTRE_X = 20;
const HEADER_H = 2.5;
const LIGHT_X = { g: 12, y: 24, r: 36 } as const;
const RESISTOR_Z = -6.4;

const pinZ = (pin: TrafficPin) => (TRAFFIC_PINS.indexOf(pin) - 1.5) * PITCH;

function trafficSilk(): THREE.CanvasTexture {
  return canvasTexture(PCB_W, PCB_D, 16, (g, s) => {
    const X = (x: number) => (x - PCB_CENTRE_X + PCB_W / 2) * s;
    const Z = (z: number) => (z + PCB_D / 2) * s;
    g.clearRect(0, 0, PCB_W * s, PCB_D * s);
    g.fillStyle = g.strokeStyle = '#e4e7ea';
    g.lineWidth = 0.22 * s;
    g.textBaseline = 'middle';

    g.font = `600 ${1.75 * s}px ui-monospace, Menlo, monospace`;
    g.textAlign = 'left';
    for (const pin of TRAFFIC_PINS) g.fillText(PIN_LABELS[pin], X(2.6), Z(pinZ(pin)) + 0.1 * s);

    g.textAlign = 'center';
    for (const [name, x] of Object.entries(LIGHT_X)) {
      g.beginPath();
      g.arc(X(x), Z(0), 3.7 * s, 0, Math.PI * 2);
      g.stroke();
      g.fillText(name.toUpperCase(), X(x), Z(6.6));
      g.strokeRect(X(x) - 1.4 * s, Z(RESISTOR_Z) - 0.95 * s, 2.8 * s, 1.9 * s);
    }
  });
}

export interface TrafficModule {
  group: THREE.Group;
  lights: Record<keyof typeof TRAFFIC_COLORS, Led>;
  place(slot: THREE.Vector3): void;
  socket(pin: TrafficPin): THREE.Vector3;
}

export function createTrafficModule(): TrafficModule {
  const group = new THREE.Group();

  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(PCB_W, PCB_T, PCB_D),
    new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.62 }),
  );
  pcb.position.set(PCB_CENTRE_X, PCB_BOTTOM + PCB_T / 2, 0);
  const silk = new THREE.Mesh(
    new THREE.PlaneGeometry(PCB_W, PCB_D),
    new THREE.MeshStandardMaterial({ map: trafficSilk(), transparent: true, roughness: 0.8 }),
  );
  silk.rotation.x = -Math.PI / 2;
  silk.position.set(PCB_CENTRE_X, PCB_TOP + 0.01, 0);
  silk.userData.noOutline = true;
  group.add(pcb, silk);

  const base = new THREE.Mesh(new THREE.BoxGeometry(PITCH, HEADER_H, PITCH * TRAFFIC_PINS.length), mat.blackPlastic());
  base.position.set(0, PCB_TOP + HEADER_H / 2, 0);
  group.add(base);
  const pinGeo = new THREE.BoxGeometry(0.64, HEADER_H + 6, 0.64);
  for (const pin of TRAFFIC_PINS) {
    const post = new THREE.Mesh(pinGeo, mat.gold());
    post.position.set(0, PCB_TOP + (HEADER_H + 6) / 2, pinZ(pin));
    post.userData.noOutline = true;
    group.add(post);
  }

  const lights = {} as TrafficModule['lights'];
  const chipGeo = new THREE.BoxGeometry(2, 0.55, 1.25);
  for (const [name, x] of Object.entries(LIGHT_X) as [keyof typeof LIGHT_X, number][]) {
    const led = createLed(TRAFFIC_COLORS[name]);
    led.group.position.set(x, PCB_TOP, 0);
    lights[name] = led;
    const resistor = new THREE.Mesh(chipGeo, mat.chip());
    resistor.position.set(x, PCB_TOP + 0.275, RESISTOR_Z);
    resistor.userData.noOutline = true;
    group.add(led.group, resistor);
  }
  finish(group);

  return {
    group,
    lights,
    place(slot) {
      group.position.copy(slot);
    },
    socket(pin) {
      group.updateWorldMatrix(true, false);
      return group.localToWorld(new THREE.Vector3(0, PCB_TOP + HEADER_H, pinZ(pin)));
    },
  };
}
