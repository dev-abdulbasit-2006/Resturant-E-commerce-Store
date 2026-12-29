import * as T from "three";

type V = [number, number, number];
const mat = (color: number, rough = 0.6) => new T.MeshStandardMaterial({ color, roughness: rough });
function mesh(g: T.Group, geo: T.BufferGeometry, m: T.Material, pos: V = [0, 0, 0], rot: V = [0, 0, 0]) {
  const o = new T.Mesh(geo, m);
  o.position.set(...pos);
  o.rotation.set(...rot);
  g.add(o);
  return o;
}
// Repeatable "random" numbers, so every visit looks the same.
const rnd = (n: number) => (Math.sin(n * 127.1) * 43758.5453) % 1;
const disc = (r: number, h: number) =>
  new T.LatheGeometry([[0, 0], [r - h / 2, 0], [r, h / 2], [r - h / 2, h], [0, h]].map(([x, y]) => new T.Vector2(x, y)), 48);

/** Burger layers move apart as `open` goes from 0 to 1. */
export function burger() {
  const g = new T.Group();
  const layer = (y: number) => {
    const l = new T.Group();
    l.position.y = l.userData.y = y;
    g.add(l);
    return l;
  };
  const bun = mat(0xd98a32, 0.45);
  mesh(layer(-0.95), disc(1.5, 0.45), bun);
  mesh(layer(-0.5), disc(1.55, 0.42), mat(0x4a2313, 0.9));
  mesh(layer(-0.06), new T.BoxGeometry(2.4, 0.09, 2.4), mat(0xffc52e, 0.35), [0, 0, 0], [0, 0.5, 0]);
  const leaf = new T.CylinderGeometry(1.72, 1.72, 0.08, 64, 1);
  const p = leaf.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    if (Math.hypot(p.getX(i), p.getZ(i)) > 1) p.setY(i, p.getY(i) + Math.sin(a * 11) * 0.13);
  }
  leaf.computeVertexNormals();
  mesh(layer(0.1), leaf, mat(0x58a832));
  mesh(layer(0.24), disc(1.38, 0.2), mat(0xd9321f, 0.35));
  const top = layer(0.5);
  mesh(top, new T.SphereGeometry(1.55, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), bun).scale.y = 0.68;
  mesh(top, new T.CircleGeometry(1.55, 48), bun, [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 70; i++) {
    const a = i * 2.4, t = Math.sqrt((i + 0.5) / 70) * 1.05;
    const s = mesh(top, new T.SphereGeometry(0.07, 8, 6), mat(0xfff0c4),
      [Math.sin(t) * Math.cos(a) * 1.56, Math.cos(t) * 1.06, Math.sin(t) * Math.sin(a) * 1.56], [0, -a, 0]);
    s.scale.set(1.4, 0.5, 0.8);
  }
  g.userData.open = (open: number) => g.children.forEach((l, i) => (l.position.y = l.userData.y + (i - 2.5) * open * 0.28));
  return g;
}

export function pizza() {
  const g = new T.Group();
  mesh(g, disc(2, 0.2), mat(0xe0a352));
  mesh(g, new T.TorusGeometry(1.88, 0.2, 16, 64), mat(0xc87a2c, 0.5), [0, 0.2, 0], [Math.PI / 2, 0, 0]);
  mesh(g, new T.CylinderGeometry(1.74, 1.74, 0.06, 64), mat(0xffd35c, 0.35), [0, 0.22, 0]);
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4, r = Math.sqrt((i + 0.5) / 24) * 1.5;
    const pos: V = [Math.cos(a) * r, 0.28, Math.sin(a) * r];
    if (i % 4 === 1) mesh(g, new T.SphereGeometry(0.18, 12, 8), mat(0x2f7d32), pos, [0, a, 0]).scale.set(1.5, 0.2, 0.8);
    else if (i % 4 === 3) mesh(g, new T.TorusGeometry(0.11, 0.05, 8, 16), mat(0x221a16, 0.3), pos, [Math.PI / 2, 0, 0]);
    else mesh(g, new T.CylinderGeometry(0.25, 0.25, 0.07, 24), mat(0xb5291c, 0.4), pos);
  }
  g.rotation.x = 0.55;
  return g;
}

export function drink() {
  const g = new T.Group();
  const glass = new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.05, side: T.DoubleSide, depthWrite: false });
  mesh(g, new T.CylinderGeometry(1.12, 0.84, 3, 48, 1, true), glass);
  mesh(g, new T.TorusGeometry(1.12, 0.035, 8, 64), mat(0xffffff, 0.1), [0, 1.5, 0], [Math.PI / 2, 0, 0]);
  mesh(g, new T.CylinderGeometry(1.03, 0.82, 2.4, 48), mat(0x8a4f27, 0.25), [0, -0.27, 0]);
  const ice = new T.MeshStandardMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.75, roughness: 0.1 });
  [[-0.4, 0.2], [0.35, -0.3], [0.2, 0.45]].forEach(([x, z], i) =>
    mesh(g, new T.BoxGeometry(0.5, 0.5, 0.5), ice, [x, 1.02 + i * 0.07, z], [rnd(i) , rnd(i + 3), 0.3]));
  mesh(g, new T.CylinderGeometry(0.09, 0.09, 3.6, 16), mat(0xe0342b, 0.3), [0.35, 0.8, 0], [0, 0, -0.25]);
  g.userData.scale = 0.95;
  return g;
}

export function chowmein() {
  const g = new T.Group();
  const bowl = [[0.7, -1], [0.85, -0.95], [1.6, -0.45], [1.95, 0.35], [1.82, 0.37], [1.5, -0.3], [0.7, -0.8], [0, -0.8]];
  mesh(g, new T.LatheGeometry(bowl.map(([x, y]) => new T.Vector2(x, y)), 64), new T.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.2, side: T.DoubleSide }));
  mesh(g, new T.CylinderGeometry(1.62, 1.1, 0.6, 48), mat(0xc98a22), [0, -0.3, 0]);
  const noodle = [mat(0xf0c04a, 0.35), mat(0xe2a93a, 0.35)];
  for (let i = 0; i < 90; i++) {
    const a = Math.abs(rnd(i)) * 6.28, r = Math.sqrt(Math.abs(rnd(i + 99))) * 1.25;
    const points = [0, 1, 2, 3].map((k) => {
      const x = Math.cos(a) * r + Math.cos(a + 1.7 + k) * 0.4, z = Math.sin(a) * r + Math.sin(a + 1.7 + k * 1.4) * 0.4;
      return new T.Vector3(x, 0.05 + Math.abs(rnd(i * 7 + k)) * 0.3 + (1.3 - r) * 0.3, z);
    });
    mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(points), 20, 0.04, 5), noodle[i % 2]);
  }
  const veg = [mat(0xe8701a), mat(0x3f9b3a), mat(0xd9321f)];
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4, r = Math.sqrt((i + 0.5) / 24) * 1.3;
    mesh(g, new T.BoxGeometry(0.45, 0.07, 0.13), veg[i % 3], [Math.cos(a) * r, 0.68 - r * 0.2, Math.sin(a) * r], [rnd(i) * 0.5, a * 1.7, rnd(i + 5) * 0.5]);
  }
  for (const x of [0.5, 0.85]) mesh(g, new T.CylinderGeometry(0.035, 0.07, 3.8, 10), mat(0x7a3f1d), [x, 0.95, -0.3], [0.25, 0, -1.25]);
  g.rotation.x = 0.4;
  return g;
}
