// World +X points forward, positive yaw turns towards -Z. Rates are
// radians per simulation second. Travel bonuses never multiply turn rate.
const limit = (n, max) => Math.max(-max, Math.min(max, n));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const bearing = (from, to) => Math.atan2(from.z - to.z, to.x - from.x);
const rudder = {
  23: 1.52,
  27: 1.24,
  24: 0.77,
  55: 0.84,
  51: 0.65,
  52: 0.74,
  54: 0.56,
  56: 0.57,
  36: 0.48,
  37: 0.39,
};
export const helmRate = (k) => rudder[k];
export function turnHull(u, delta, dt) {
  const turn = limit(wrap(delta), helmRate(u.k) * dt);
  u.g.rotation.y += turn;
  return turn;
}

// Arrival and steering must agree on the next segment. In particular,
// a ship within the waypoint radius can still be behind a pier corner.
export function seaCourse(u, goal, t, route) {
  const clear = route.clearSea;
  if (u.path?.length && !clear(u.pos, u.path[0]) && clear(u.pos, u.pos))
    u.path = null;
  if (u.path?.length && u.waypointCheck <= t) {
    const turn = Math.abs(wrap(u.g.rotation.y - u.checkYaw));
    if (u.checkPoint.distanceToSquared(u.pos) < 0.09) {
      // Slow hulls can need eight seconds for an about-face. Keep their
      // turning target stable and suspend neighbour pressure, not the order.
      u.clearTrafficUntil = t + 1.45;
      if (turn < 0.07) u.path = null;
    }
    u.waypointCheck = t + 1.2;
    u.checkYaw = u.g.rotation.y;
    u.checkPoint.copy(u.pos);
  }
  if (!u.path || !u.lastGoal || u.lastGoal.distanceToSquared(goal) > 2.56) {
    u.waypointCheck = t + 1.2;
    u.checkYaw = u.g.rotation.y;
    (u.checkPoint ??= u.pos.clone()).copy(u.pos);
    u.path = route(u, goal);
    u.lastGoal = goal.clone();
  }
  let n = 0;
  while (n < u.path.length && u.path[n].distanceToSquared(u.pos) < 0.23 ** 2) {
    if (n + 1 < u.path.length && !clear(u.pos, u.path[n + 1])) break;
    n++;
  }
  if (n) u.path.splice(0, n);
}

// Sight along the water route, never through a pier or across a headland.
// Test the curved step too. At a tight bend the ship loses way and slews
// slowly until its bow can safely follow the channel.
export function steerShip(u, dt, t, cruise, clear) {
  const p = u.pos,
    path = u.path,
    rate = helmRate(u.k);
  const lead = Math.min(13, Math.max(3, (cruise / rate) * 1.45));
  for (let i = Math.min(path.length - 1, 14); i > 0; i--) {
    if (
      p.distanceToSquared(path[i]) <= lead * lead &&
      clear(p, path[i], true)
    ) {
      path.splice(0, i);
      break;
    }
  }
  const to = path[0],
    d = p.distanceTo(to),
    yaw = u.g.rotation.y;
  const error = wrap(bearing(p, to) - yaw);
  const turn = turnHull(u, error, dt);
  const theta = Math.abs(error - turn);
  const curve =
    (rate * d * 0.42) / Math.max(0.01, Math.sin(Math.min(theta, Math.PI / 2)));
  const power = Math.min(
    cruise * (0.18 + 0.82 * Math.max(0, Math.cos(theta))),
    curve,
  );
  const prev = u.lastMoved >= t - dt - 0.001 ? u.shipSpeed || 0 : 0;
  const accel = dt * u.a[4] * (rate + 0.38);
  u.shipSpeed = Math.min(
    curve,
    cruise,
    prev + limit(power - prev, accel * (power < prev ? 2 : 1)),
  );
  const next = p.clone();
  let step = Math.min(d, dt * u.shipSpeed);
  // Do not orbit a close bend or move farther into a beach while the
  // bow is pointing away. A shorter stride can follow a tight corner.
  const course = yaw + turn / 2;
  if (theta > 1.32 || (d < 0.4 && theta > 0.18)) step = 0;
  const escape = !clear(p, p);
  let moved = false;
  for (let i = 0; step > 0 && i < 5; i++, step *= 0.5) {
    next.x = p.x + step * Math.cos(course);
    next.z = p.z - step * Math.sin(course);
    if (
      (clear(p, next) && clear(next, to)) ||
      (escape && next.distanceToSquared(to) < d * d)
    ) {
      p.copy(next);
      moved = true;
      break;
    }
  }
  if (!moved) u.shipSpeed = step = 0;
  else u.shipSpeed = step / dt;
  u.lastMoved = t;
  u.stepLength = step;
}

// [max yaw, holding radius]. Rotary-wing aircraft and the quadcopter
// retain the ability to hover. Carrier deck flights have their own path.
const wings = {
  4: [1.88, 3.55],
  26: [1.12, 5.6],
  34: [2.03, 4.7],
  35: [2.36, 4.9],
  48: [1.16, 3.65],
  49: [1.04, 5.9],
  50: [1.18, 5.55],
};
export const fixedWing = (k) => Object.hasOwn(wings, k);
export const patrolRadius = (k) => wings[k][1];
export const turnAllowance = (k) =>
  fixedWing(k) ? Math.PI / wings[k][0] + 1.5 : 0;
export function forwardShot(u, target) {
  const delta = Math.abs(wrap(bearing(u.pos, target.pos) - u.g.rotation.y));
  return (
    delta < (u.k === 50 ? 0.94 : 1.35) ||
    u.pos.distanceToSquared(target.pos) < 0.81
  );
}
function centre(u, point, r, X, Z) {
  const c = point.clone();
  c.x = limit(c.x, X - 1 - r * 1.25);
  c.z = limit(c.z, Z - 1 - r * 1.25);
  u.orbit = c;
  const angle = wrap(bearing(u.pos, c) - u.g.rotation.y);
  u.circuit = angle < 0 ? -1 : 1;
}

// Guide the nose, then integrate forward motion. A holding pattern uses
// radial error to intercept the desired circle without snapping onto it.
export function fly(u, dest, dt, t, X, Z, cruise) {
  const [rate, r] = wings[u.k],
    p = u.pos,
    yaw = u.g.rotation.y,
    landing = u.rtb && u.stand;
  const waypoint = dest && !landing && (dest === u.goal || dest === u.anchor);
  if (dest) {
    u.orbit = null;
    if (waypoint && p.distanceTo(dest) < r * 1.22) {
      centre(u, dest, r, X, Z);
      if (dest === u.goal) u.goal = null;
      if (dest === u.anchor) u.anchor = null;
      dest = null;
    }
  }
  if (!dest) u.flyPast = null;
  if (!dest && !u.orbit) {
    const c = p.clone();
    c.x -= Math.sin(yaw) * r;
    c.z -= Math.cos(yaw) * r;
    centre(u, c, r, X, Z);
  }
  const point = dest || u.orbit;
  const d = p.distanceTo(point);
  let delta = wrap(bearing(p, point) - yaw),
    speed = cruise;
  if (!dest) {
    delta = wrap(
      delta - u.circuit * (Math.PI / 2 - Math.atan(1.85 * (d / r - 1))),
    );
    speed = Math.min(cruise, rate * r * 0.78);
  } else {
    // Fly through the target, then come around. A close target inside the
    // minimum turn circle needs an outbound leg before another approach.
    const minRadius = r * (landing ? 0.53 : 0.76);
    if (u.flyPast !== dest || d > 2.12 * minRadius) u.flyPast = null;
    if (!landing && !waypoint && d < 1.25 * minRadius && Math.abs(delta) > 0.76)
      u.flyPast = dest;
    if (
      u.flyPast ||
      (landing &&
        d < 1.78 * minRadius &&
        Math.abs(delta) > 0.38 &&
        d < 2.12 * minRadius * Math.abs(Math.sin(delta)))
    )
      delta = 0;
    if (Math.abs(delta) > 0.05) {
      const radius = Math.max(
        minRadius,
        (0.43 * d) /
          Math.max(0.05, Math.sin(Math.min(Math.abs(delta), Math.PI / 2))),
      );
      speed = Math.min(cruise, rate * radius, u.a[4]);
    }
    if (landing)
      speed = Math.min(speed, u.a[4] * Math.min(1, 0.43 + d * 0.092));
  }
  // Look one step ahead. At least one of the two minimum-radius turns
  // must fit the map. Near a corner choose the side with more sea room.
  const edgeRadius = r * 0.58;
  const margin = Math.min(X - 1 - Math.abs(p.x), Z - 1 - Math.abs(p.z));
  if (
    margin < 2 * edgeRadius + dt * speed + 0.12 &&
    !(landing && Math.abs(delta) < 0.1 && d < r)
  ) {
    const gap = (x, z, a, side) =>
      Math.min(
        X - 1 - Math.abs(x - side * edgeRadius * Math.sin(a)),
        Z - 1 - Math.abs(z - side * edgeRadius * Math.cos(a)),
      ) - edgeRadius;
    const turn = limit(delta, rate * dt),
      a = yaw + turn;
    const x = p.x + dt * speed * Math.cos(yaw + turn * 0.5);
    const z = p.z - dt * speed * Math.sin(yaw + turn * 0.5);
    if (Math.max(gap(x, z, a, 1), gap(x, z, a, -1)) < 0.09) {
      const left = gap(p.x, p.z, yaw, 1),
        right = gap(p.x, p.z, yaw, -1);
      delta = left > right ? Math.PI : -Math.PI;
      speed = Math.min(speed, rate * edgeRadius);
    }
  }
  const turn = limit(delta, rate * dt);
  const course = yaw + turn * 0.5;
  u.g.rotation.y += turn;
  const step = landing ? Math.min(speed * dt, d) : speed * dt;
  p.x = limit(p.x + step * Math.cos(course), X - 1);
  p.z = limit(p.z - step * Math.sin(course), Z - 1);
  u.stepLength = step;
  u.lastMoved = t;
}
