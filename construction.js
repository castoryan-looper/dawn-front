import * as T from "three";

// During deployment, draw four ranges of the original buffers independently.
// Share the geometry even when several identical facilities go up at once.
const cache = new WeakMap();
function sections(geometry) {
  if (cache.has(geometry)) return cache.get(geometry);
  let offset = 0;
  const parts = geometry.userData.tiers.map((count) => {
    if (!count) return null;
    const part = new T.BufferGeometry();
    for (const [name, attr] of Object.entries(geometry.attributes))
      part.setAttribute(name, attr);
    part.setIndex(geometry.index);
    part.setDrawRange(offset, count);
    let top = 0;
    for (let i = offset; i < offset + count; i++)
      top = Math.max(
        top,
        geometry.attributes.position.getY(geometry.index.getX(i)),
      );
    part.userData.top = top;
    offset += count;
    return part;
  });
  geometry.computeBoundingBox();
  cache.set(geometry, parts);
  return parts;
}

const box = new T.BoxGeometry();
const steel = new T.MeshStandardMaterial({ color: 0x39434a, metalness: 0.44 });
const safety = new T.MeshStandardMaterial({ color: 0xe59622, metalness: 0.2 });
const lamp = new T.MeshBasicMaterial({ color: 0xffefb7 });
const ease = (v, lo, hi) => T.MathUtils.smoothstep(v, lo, hi);

function jack(x, z) {
  const pole = new T.Group();
  pole.position.set(x, 0, z);
  for (const [mat, y, width, height] of [
    [steel, 0.49, 0.1, 0.98],
    [safety, 0.19, 0.18, 0.38],
    [safety, 0.92, 0.15, 0.1],
    [lamp, 0.99, 0.16, 0.05],
  ]) {
    const piece = new T.Mesh(box, mat);
    piece.scale.set(width, height, width);
    piece.position.y = y;
    pole.add(piece);
  }
  return pole;
}

export function assemble(u, start, fx, rig = null) {
  const body = u.shell.getObjectByName("structure");
  const frame = new T.Group();
  const parts = sections(body.geometry).map((geometry) => {
    if (!geometry) return null;
    const m = new T.Mesh(geometry, body.material);
    m.castShadow = m.receiveShadow = true;
    frame.add(m);
    return m;
  });
  body.visible = false;
  u.shell.add(frame);
  if (rig) frame.add(rig);
  const antenna = u.shell.getObjectByName("array");
  const device = u.shell.getObjectByName("equipment");
  if (device) device.visible = false;
  const wall = u.k === 20;
  const size = u.k === 3 ? 3.25 : u.k === 18 ? 2.58 : wall ? 1.06 : 2.16;
  const height = Math.min(body.geometry.boundingBox.max.y, size * 1.17);
  const duration = rig ? 1.95 : wall ? 0.74 : 1.55;
  const poles = [];
  const rails = [];
  const origin = u.pos.clone().setY(u.k === 18 ? 0 : u.mount.position.y);
  for (const x of [-size, size])
    for (const z of [-size, size]) {
      const pole = jack(x, wall ? z * 0.46 : z);
      poles.push(pole);
      frame.add(pole);
    }
  if (!wall) {
    for (const side of [-1, 1]) {
      const beam = new T.Mesh(box, steel);
      beam.position.z = side * size;
      beam.scale.set(size * 2, 0.074, 0.084);
      const carriage = new T.Mesh(box, safety);
      carriage.scale.set(0.38, 0.18, 0.17);
      carriage.position.z = side * size;
      rails.push({ side, beam, carriage });
      frame.add(beam, carriage);
    }
  }
  let set = false,
    locked = false,
    nextWeld = 0;
  function advance(now, visible) {
    const p = (now - start) / duration;
    if (p >= 1) {
      body.visible = true;
      u.shell.remove(frame);
      if (antenna) antenna.position.y = 2.19;
      if (device) device.visible = true;
      u.assembly = null;
      return;
    }
    const spread = 0.26 + 0.74 * ease(p, 0, 0.23);
    if (parts[0]) parts[0].scale.set(spread, 1, spread);
    if (rig) {
      rig.position.y = 0.16 - 2.55 * ease(p, 0.1, 0.4);
      rig.visible = p < 0.4;
    }
    // The lower section emerges through the slab. Equipment and roof details
    // rise from inside it, keeping rigid panels and windows at their full size.
    for (let i = 1; i <= 3; i++) {
      const part = parts[i];
      if (!part) continue;
      const progress = ease(p, 0.14 + (i - 1) * 0.17, 0.59 + (i - 1) * 0.17);
      part.visible = progress > 0;
      part.position.y = -(1 - progress) * part.geometry.userData.top;
    }
    if (antenna) antenna.position.y = -1.8 + ease(p, 0.33, 0.92) * 3.99;
    const lift = (0.16 + height * ease(p, 0.06, 0.72)) * (1 - ease(p, 0.78, 1));
    for (const pole of poles) {
      pole.scale.set(1, Math.max(0.01, lift), 1);
      pole.visible = p >= 0.12;
    }
    for (const { side, beam, carriage } of rails) {
      beam.visible = carriage.visible = p >= 0.12 && lift > 0.11;
      beam.position.y = carriage.position.y = lift - 0.07;
      carriage.position.x =
        side * (size - 0.23) * Math.cos(ease(p, 0.17, 0.84) * Math.PI * 2);
    }
    if (!visible) return;
    if (!set && p > 0.12) {
      set = true;
      fx.foundation(origin, size, u.k);
    }
    if (!locked && p > 0.83) {
      locked = true;
      fx.latch(origin, u.k);
    }
    if (p > 0.19 && p < 0.84 && p >= nextWeld) {
      nextWeld = p + 0.045;
      for (let i = 0; i < 2; i++) {
        const welder = wall ? poles[i * 3] : rails[i].carriage;
        const spot = welder.position.clone().applyQuaternion(u.g.quaternion);
        fx.weld(spot.setY(lift + 0.04).add(origin), wall);
      }
    }
  }
  u.assembly = advance;
  advance(start, false);
}
