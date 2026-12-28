import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const xml = readFileSync(`${root}vendor/arduino-uno-r3/UNO-TH_Rev3e.brd`, 'utf8');

const EAGLE_LAYER = { topCopper: '1', outline: '20', silkscreen: '21', partNames: '25', reference: '49' };

const r2 = (n) => Math.round(n * 100) / 100;
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const section = (src, name) => src.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? '';
const tags = (src, name) => [...src.matchAll(new RegExp(`<${name}\\s[^>]*?/?>`, 'g'))].map((m) => attrs(m[0]));

function parseEagleRotation(rot = 'R0') {
  return { mirror: rot.includes('M'), deg: Number(rot.replace(/[^\d.]/g, '')) || 0 };
}

function transform(x, y, el) {
  const { mirror, deg } = parseEagleRotation(el.rot);
  const a = (deg * Math.PI) / 180;
  const px = mirror ? -x : x;
  return [r2(el.x + px * Math.cos(a) - y * Math.sin(a)), r2(el.y + px * Math.sin(a) + y * Math.cos(a))];
}

const packages = new Map();
for (const lib of section(xml, 'libraries').matchAll(/<library name="([^"]+)"[^>]*>([\s\S]*?)<\/library>/g)) {
  for (const pkg of lib[2].matchAll(/<package name="([^"]+)"[^>]*>([\s\S]*?)<\/package>/g)) {
    const body = pkg[2];
    packages.set(`${lib[1]}/${pkg[1]}`, {
      smd: tags(body, 'smd').filter((s) => s.layer === EAGLE_LAYER.topCopper),
      pads: tags(body, 'pad'),
      silk: tags(body, 'wire').filter((w) => w.layer === EAGLE_LAYER.silkscreen),
      silkCircles: tags(body, 'circle').filter((c) => c.layer === EAGLE_LAYER.silkscreen),
    });
  }
}

const plain = section(xml, 'plain');
const outline = tags(plain, 'wire')
  .filter((w) => w.layer === EAGLE_LAYER.outline)
  .map((w) => ({ x1: +w.x1, y1: +w.y1, x2: +w.x2, y2: +w.y2, curve: +(w.curve ?? 0) }));
const holes = tags(plain, 'hole').map((h) => ({ x: +h.x, y: +h.y, d: +h.drill }));

const SKIP = /^(TP-SP|FRAME|FIDUCIA-MOUNT|SJ)$/;
const elements = tags(section(xml, 'elements'), 'element').map((e) => ({
  name: e.name,
  library: e.library,
  package: e.package,
  x: +e.x,
  y: +e.y,
  rot: e.rot ?? 'R0',
}));

const parts = [];
const copperPads = [];
const silk = [];
for (const el of elements) {
  const pkg = packages.get(`${el.library}/${el.package}`);
  const { mirror: onUnderside, deg } = parseEagleRotation(el.rot);
  if (!pkg || onUnderside) continue;
  const pads = pkg.pads.map((p) => {
    const [x, y] = transform(+p.x, +p.y, el);
    const drill = +p.drill;
    return { name: p.name, x, y, drill, d: r2(+(p.diameter || drill + 0.9)), shape: p.shape ?? 'round' };
  });
  for (const s of pkg.smd) {
    const [x, y] = transform(+s.x, +s.y, el);
    copperPads.push({ x, y, w: +s.dx, h: +s.dy, rot: r2(deg + parseEagleRotation(s.rot).deg) });
  }
  for (const p of pads) copperPads.push({ x: p.x, y: p.y, w: p.d, h: p.d, rot: 0, drill: p.drill, round: p.shape !== 'square' });
  for (const w of pkg.silk) {
    const [x1, y1] = transform(+w.x1, +w.y1, el);
    const [x2, y2] = transform(+w.x2, +w.y2, el);
    silk.push([x1, y1, x2, y2]);
  }
  if (SKIP.test(el.package)) continue;
  parts.push({ name: el.name, package: el.package, x: el.x, y: el.y, rot: deg, pads });
}

const traces = [];
const vias = [];
for (const sig of section(xml, 'signals').matchAll(/<signal [^>]*>([\s\S]*?)<\/signal>/g)) {
  for (const w of tags(sig[1], 'wire')) {
    if (w.layer === EAGLE_LAYER.topCopper) traces.push([r2(+w.x1), r2(+w.y1), r2(+w.x2), r2(+w.y2), r2(+w.width)]);
  }
  for (const v of tags(sig[1], 'via')) vias.push([r2(+v.x), r2(+v.y), r2(+v.drill)]);
}
for (const w of tags(plain, 'wire').filter((w) => w.layer === EAGLE_LAYER.silkscreen)) silk.push([r2(+w.x1), r2(+w.y1), r2(+w.x2), r2(+w.y2)]);

const plainTexts = [...plain.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)].map((m) => ({ ...attrs(m[1]), text: m[2] }));
const onBoard = (t) => +t.x >= 0 && +t.x <= 68.58 && +t.y >= 0 && +t.y <= 53.34;
const LOGO_SLOTS = { Arduino: 'name', UNO: 'model', TM: 'mark' };
const TRADEMARK_OR_PERSON = /Arduino|UNO|^TM$|MADE IN|ITALY|Banzi|Cuartielles|Mellis|Martino|Igoe|designed by|tinker/i;
const toText = (t) => ({
  text: t.text,
  x: r2(+t.x),
  y: r2(+t.y),
  size: r2(+t.size),
  ratio: +(t.ratio ?? 8),
  rot: parseEagleRotation(t.rot).deg,
});
const logo = {};
const texts = [];
for (const t of plainTexts) {
  if (!onBoard(t) || parseEagleRotation(t.rot).mirror) continue;
  if (LOGO_SLOTS[t.text] && t.layer === EAGLE_LAYER.partNames) {
    const { text: _drop, ...slot } = toText(t);
    logo[LOGO_SLOTS[t.text]] = slot;
    continue;
  }
  if (TRADEMARK_OR_PERSON.test(t.text)) continue;
  const isLedLabel = t.layer === EAGLE_LAYER.reference && t.text === 'L';
  if (t.layer === EAGLE_LAYER.silkscreen || t.layer === EAGLE_LAYER.partNames || isLedLabel) texts.push(toText(t));
}

const HEADER_PINS = {
  IOL: ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'],
  IOH: ['D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'GND.1', 'AREF', 'SDA', 'SCL'],
  POWER: ['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND.2', 'GND.3', 'VIN'],
  AD: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'],
};
const pins = {};
for (const [header, names] of Object.entries(HEADER_PINS)) {
  const part = parts.find((p) => p.name === header);
  for (const pad of part.pads) pins[names[Number(pad.name) - 1]] = [pad.x, pad.y];
}
const testPoints = Object.fromEntries(elements.filter((e) => e.package === 'TP-SP').map((e) => [e.name, [e.x, e.y]]));
const testPointOfPin = { D0: 'TP_0', D8: 'TP_8', D13: 'TP_13', 'GND.1': 'GND_TP1', AREF: 'TP_AREF', '5V': 'TP_5V', VIN: 'TP_VIN', A0: 'TP_A0', A5: 'TP_A5' };
for (const [pin, tp] of Object.entries(testPointOfPin)) {
  const [a, b] = [pins[pin], testPoints[tp]];
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.05) throw new Error(`${pin} 좌표가 ${tp}와 달라요: ${a} vs ${b}`);
}

const layout = {
  source: 'Arduino UNO R3 (A000066) UNO-TH_Rev3e.brd — CC BY-SA 4.0, https://docs.arduino.cc/hardware/uno-rev3/',
  size: [68.58, 53.34],
  outline,
  holes,
  pins,
  parts,
  copperPads,
  traces,
  vias,
  silk,
  texts,
  logo,
};
const out = `${root}src/scene/uno-layout.json`;
writeFileSync(out, JSON.stringify(layout));
console.log(
  `부품 ${parts.length}, 패드 ${copperPads.length}, 배선 ${traces.length}, 비아 ${vias.length}, 실크 ${silk.length}, 핀 ${Object.keys(pins).length}`,
  `→ ${(JSON.stringify(layout).length / 1024).toFixed(0)} KB`,
);
console.log('글자:', texts.map((t) => t.text).join(' '), '| 로고 자리:', JSON.stringify(logo));
console.log(Object.entries(parts.reduce((m, p) => ((m[p.package] = (m[p.package] ?? 0) + 1), m), {})).map(([k, v]) => `${k}×${v}`).join(', '));
