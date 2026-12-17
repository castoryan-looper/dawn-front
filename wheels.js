import * as T from "three";

// All wheels on a given chassis have the same radius. Two relative morphs
// implement a rigid rotation around each axle with cos(a)-1 and sin(a).
// This keeps the tyres, hubs, bolts and their shadows in one draw call.
export function wheelMotion(geo, radius, bind) {
  const { position, normal } = geo.attributes;
  const targets = () =>
    [0, 1].map(
      () => new T.BufferAttribute(new Float32Array(position.count * 3), 3),
    );
  const pos = targets(),
    norm = targets();
  bind((i, x, y) => {
    const dx = position.getX(i) - x,
      dy = position.getY(i) - y;
    const nx = normal.getX(i),
      ny = normal.getY(i);
    pos[0].setXYZ(i, dx, dy, 0);
    pos[1].setXYZ(i, -dy, dx, 0);
    norm[0].setXYZ(i, nx, ny, 0);
    norm[1].setXYZ(i, -ny, nx, 0);
  });
  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = pos;
  geo.morphAttributes.normal = norm;
  geo.userData.wheelRadius = radius;
}

// The Blender trucks export a single rigid body. Match its existing axle
// coordinates and materials from art/build.py without modifying the .blend.
export function truckWheels(geo, name, palette) {
  const haul = name === "cat777" || name === "hd785";
  const r = haul ? 0.471 : name === "unimog" ? 0.334 : 0.291;
  const front = haul ? (name === "cat777" ? 1.026 : 1.129) : 0.994;
  const rear = haul ? -1.042 : -0.954;
  const { position, surfaceID } = geo.attributes;
  const hub = haul
    ? ["black", "rim", "ochre", "sand"]
    : ["black", "rim", "white"];
  wheelMotion(geo, r, (bind) => {
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = Math.abs(position.getZ(i));
      const axle = x > 0 ? front : rear;
      const material = palette[surfaceID.getX(i)];
      // Exclude the two rubber tabs below the front bumper on service trucks.
      if (material === "rubber") {
        if (haul || (z > 0.4 && Math.abs(z - 0.505) > 0.002)) bind(i, axle, r);
      } else if (
        z >= (haul ? 0.922 : 0.409) &&
        hub.includes(material) &&
        Math.hypot(x - axle, y - r) < r * 0.68
      )
        bind(i, axle, r);
    }
  });
}
