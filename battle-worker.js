import { Vector3 } from "three/src/math/Vector3.js";
import { neighbourhood } from "./neighbourhood.js";
import { basin } from "./maps/waterways.mjs";
import { edgeAt } from "./maps/format.mjs";
import { equipment } from "./equipment.js";
import { doctrine } from "./doctrine.js";
import { nations } from "./nations.js";
import { respond } from "./reaction.js";
import { acquire, primary } from "./fire-control.js";
import {
  input as a,
  output as b,
  stride,
  flags as f,
  destination as dest,
} from "./combat-packet.js";

const team = [],
  grid = neighbourhood(12, team),
  rows = [null],
  units = [],
  profiles = [];
const goal = {},
  task = {},
  objective = () => task;
let sides, allies, coast, waterways;
const allied = (s, v) => allies[s][v];
function actor(index) {
  return {
    index,
    pos: new Vector3(),
    g: {},
    a: [],
    origin: new Vector3(),
    reaction: { home: new Vector3() },
    peerVision(v) {
      return (this.k === 59 ? v.observed : v.visible) & (1 << this.s);
    },
  };
}
// Collision masks and player input stay on the host. Request the exact
// maneuver only when the shared reaction rules actually call for one.
function evade(u, r, t, free, defend) {
  u.evade = defend ? 1 : 2;
  return null;
}
function solve(data, count, t) {
  while (rows.length <= count) rows.push(actor(rows.length));
  units.length = count;
  for (let i = 1; i <= count; i++) {
    const o = i * stride,
      u = rows[i],
      flags = data[o + a.flags];
    units[i - 1] = u;
    u.h = data[o + a.hp];
    u.s = data[o + a.side];
    u.k = data[o + a.kind];
    u.netId = data[o + a.id];
    u.pos.set(data[o + a.x], data[o + a.y], data[o + a.z]);
    u.inside = flags & f.inside;
    u.dived = flags & f.dived;
    u.visible = data[o + a.visible];
    u.observed = data[o + a.observed];
    u.g.visible = !!(u.visible & 1);
    const side = sides[u.s];
    const profile = (profiles[side * 128 + u.k] ??= {
      fit: equipment(side, u.k),
      perk: doctrine(nations[side], u.k),
    });
    u.fit = profile.fit;
    u.perk = profile.perk;
    u.a[3] = data[o + a.max];
    u.a[5] = data[o + a.range];
    u.a[6] = data[o + a.hit];
    u.a[7] = data[o + a.cycle];
    u.armor = Number.isNaN(data[o + a.armor]) ? undefined : data[o + a.armor];
    u.actionUntil = data[o + a.action];
    u.furyUntil = data[o + a.fury];
    u.alertUntil = data[o + a.alert];
    u.fleetUntil = data[o + a.fleet];
    u.screenUntil = data[o + a.screen];
    u.smokeUntil = data[o + a.smoke];
    u.pulse = data[o + a.pulse];
    u.aegisUntil = data[o + a.aegis];
    u.lastMoved = data[o + a.lastMove];
    u.fighting = flags & f.fighter;
    if (!u.fighting) continue;
    u.cd = data[o + a.cd];
    u.aswReady = data[o + a.asw];
    u.sortie = flags & f.sortie;
    u.goal = flags & f.goal ? goal : null;
    u.advance = flags & f.advance;
    u.stationary = flags & f.stationary;
    u.braced = flags & f.braced;
    u.holdUntil = flags & f.hold ? Infinity : 0;
    u.target = rows[data[o + a.lock]];
    u.contact = rows[data[o + a.contact]];
    u.raider = rows[data[o + a.raider]];
    u.anchor = Number.isNaN(data[o + a.anchorX])
      ? null
      : u.origin.set(data[o + a.anchorX], 0, data[o + a.anchorZ]);
    u.nextSweep = data[o + a.scan];
    u.evade = 0;
    u.response = null;
    if (data[o + a.until] > t && !(flags & f.noReaction)) {
      const r = (u.response = u.reaction);
      r.until = data[o + a.until];
      r.expires = data[o + a.expires];
      r.attacker = rows[data[o + a.attacker]];
      r.home.set(data[o + a.homeX], 0, data[o + a.homeZ]);
    }
  }
  grid.index(units);
  for (const u of units) {
    if (!u.fighting) continue;
    const o = u.index * stride;
    const action = acquire(
      u,
      grid,
      allied,
      objective,
      t,
      coast,
      waterways,
      true,
    );
    const { dest: p, target } = respond(
      u,
      action,
      t,
      null,
      coast,
      waterways,
      evade,
    );
    const shot = primary(u, target, t, sides[u.s], data[o + a.tech]);
    data[o + b.target] = target?.index || 0;
    data[o + b.lock] = u.target?.index || 0;
    data[o + b.contact] = u.contact?.index || 0;
    data[o + b.dest] = !p
      ? dest.stop
      : p === goal
        ? dest.order
        : p === task
          ? dest.objective
          : p === u.anchor
            ? dest.anchor
            : dest.chase;
    data[o + b.anchorX] = u.anchor?.x ?? NaN;
    data[o + b.anchorZ] = u.anchor?.z ?? NaN;
    data[o + b.evade] = u.evade;
    data[o + b.scan] = u.nextSweep;
    data[o + b.fire] = shot ? 1 : 0;
    if (shot) {
      data[o + b.damage] = shot.damage;
      data[o + b.cd] = shot.cd;
      data[o + b.asw] = shot.aswReady;
    }
  }
}
self.onmessage = ({ data: msg }) => {
  if (msg.map) {
    const { map } = msg;
    sides = msg.sides;
    allies = msg.allies;
    for (const row of allies) team.push(row.findIndex(Boolean));
    waterways = map.size[0] === 4608 ? basin(map) : null;
    coast =
      map.size[0] === 108
        ? (x) => edgeAt(map, x)
        : (x) => {
            x = Math.min(288, Math.max(-288, x));
            const lo = Math.floor(x);
            return (
              edgeAt(map, lo) +
              (edgeAt(map, lo + 1) - edgeAt(map, lo)) * (x - lo)
            );
          };
    self.postMessage({ ready: true });
    return;
  }
  const start = performance.now(),
    { data, count, t } = msg;
  solve(data, count, t);
  self.postMessage({ data, ms: performance.now() - start }, [data.buffer]);
};
