import { building, air, naval, lineFor } from "./rules.js";
import {
  trainTime,
  productionRate,
  startingFunds,
  baseIncome,
  transitIncome,
} from "./market.js";
import { visionGrid } from "./vision-grid.js";
import { awareness } from "./perception.js";
// Reinforcing a garrison and authorising a sortie run on separate clocks.
// A defeated sortie never draws the remaining army straight into its place.
// Tiers change decision time, investment and unit commitment. All pay
// the same prices, use the same income and share the combat tables.
export const drills = [
  {
    rest: 85,
    first: 136,
    cap: 6,
    keep: 5,
    build: 14,
    damage: 0.44,
    think: 1.65,
    miners: 1,
    pace: 1.08,
    relief: 0,
  },
  {
    rest: 44,
    first: 98,
    cap: 10,
    keep: 4,
    build: 6,
    damage: 0.27,
    think: 1,
    miners: 2,
    pace: 1,
    relief: 3,
  },
  {
    rest: 25,
    first: 69,
    cap: 14,
    keep: 3,
    build: 3,
    damage: 0.18,
    think: 0.68,
    miners: 3,
    pace: 0.81,
    relief: 5,
  },
];
const combined = [14, 0, 7, 41, 5, 14, 43, 6, 33, 14, 34, 42];
const escort = [14, 38, 41, 42];
const heavy = [33, 5, 0];
const raiders = [7, 43, 34, 40, 41, 42];

// Reserve the next structure's cost before placing orders. If a counter is
// unavailable use its cheap equivalent or keep building the core force.
function mobilize(
  bot,
  t,
  make,
  count,
  threat,
  preferred,
  doctrine,
  reserve,
  mission,
) {
  if (t < bot.trainAt) return;
  if (!mission && bot.difficulty > 0) {
    const vehicles = count(5) + count(33) + count(0);
    const aa = count(38) + count(39);
    const choose = (...list) => list.some((k) => make(k, reserve));
    // A second income source matters more than a shipyard on an inland map.
    if (
      count(28) < doctrine.miners &&
      count(9) &&
      count(8) &&
      !threat.home &&
      (count(28) < 2 || t > 78)
    ) {
      if (!choose(28)) reserve += 1200;
    }
    const away = bot.phase === "advance";
    const cap = bot.difficulty === 2 ? 54 : 40;
    if (threat.strength >= cap && !threat.home) return;
    if (threat.air && count(18) && !count(55)) choose(55);
    if (threat.sub && !count(53)) choose(53, 51, 24);
    if (count(18) && !count(23) && !threat.ship) choose(23);
    if (count(18) && threat.ship) {
      if (bot.side === 0 && count(47) && !count(54)) choose(54);
      if (count(52) < 2) choose(52);
      if (!count(53)) choose(53);
    }
    if (threat.air && aa < 4) choose(39, 38);
    if (threat.heavy && vehicles < 6) choose(33, 5, 43);
    if (threat.fort && count(6) < 4) choose(6, 34);
    if (
      count(18) &&
      !count(51) &&
      (threat.air || threat.ship || count(24) || count(37))
    )
      choose(51);
    if (threat.ship && count(24) < 3) choose(24, 43);
    if (threat.services && !count(16)) choose(16);
    if (!count(15) && count(14) > 2) choose(15);
    if (!aa) choose(38);
    if (count(18) && !count(23) && threat.ship) choose(23);
    if (!count(2) && vehicles > 2) choose(2);
    if (
      count(13) &&
      count(18) &&
      count(51) + count(24) + count(55) + count(37) >= 3 &&
      !count(56)
    )
      choose(56);
    if (count(13) && vehicles >= 5 && !count(58)) choose(58);
    if (count(17) && count(14) + count(41) >= 6 && !count(57)) choose(57);
    if (count(9) && (!vehicles || bot.funds > reserve + 1500)) {
      if (count(preferred) < 3 && bot.wave % 4 === 1) choose(preferred);
      if (vehicles >= 3 && !count(6)) choose(6);
      choose(33, 5, 0, 7);
    }
    if (
      bot.difficulty === 2 &&
      bot.funds > reserve + 2800 &&
      !count(48) &&
      count(34) + count(35) + count(43) >= 3
    )
      choose(48);
    if (count(10) && count(19) && bot.funds > reserve + 2200) {
      if (count(47) && count(50) < 1 && (threat.fort || bot.difficulty === 2))
        choose(50);
      if (!count(49) && !count(48) && count(34) + count(35) + count(43) >= 1)
        choose(49);
    }
    if (bot.funds > reserve + 1850 && count(10))
      choose(threat.air ? 35 : 34, 43, 4);
    if (bot.funds > reserve + 3150 && count(18) && count(36) + count(37) < 2)
      choose(preferred === 37 ? 37 : 36, 24);
    const screen = count(14) + count(41);
    if (screen >= 5 && !threat.home && bot.funds < reserve + 850) return;
    if (
      threat.home ||
      screen < (away ? 6 : 9) + vehicles ||
      bot.funds > reserve + 2400
    ) {
      if (bot.wave % 7 === 4 && screen >= 4 && bot.funds > reserve + 1750)
        choose(42, 41);
      else if (screen >= 3 && bot.wave % 4 === 2 && bot.funds > reserve + 950)
        choose(41, 38);
      choose(14);
    }
    bot.trainAt = t + doctrine.think;
    return;
  }
  const spare = bot.funds - reserve;
  const candidates = [];
  if (bot.trained < 2 && spare < 1100) candidates.push(14);
  const defense = count(38) + count(39);
  if (threat.air && defense < 4) candidates.push(39, 38);
  if (threat.heavy && count(33) + count(5) < 4) candidates.push(33, 5, 43);
  if (threat.fort && count(6) < 3) candidates.push(6, 34);
  if (threat.sub && !count(53)) candidates.push(53, 51);
  if (threat.ship && count(18) && !count(52)) candidates.push(52);
  if (threat.ship && count(24) < 2) candidates.push(24, 43);
  if ((threat.home || threat.services) && !count(16)) candidates.push(16);
  if (!count(15)) candidates.push(15);
  if (!count(38)) candidates.push(38);
  if (count(18) && !count(23)) candidates.push(23);
  if (t > 80 && !count(2)) candidates.push(2);
  if (spare >= 2300 && !mission) {
    // Add a second harvester, then diversify income if stock allows it.
    if (t >= 80 && count(28) < doctrine.miners) candidates.push(28);
    if (t >= 125 && !count(26)) candidates.push(26);
    if (t >= 175 && count(18) && !count(37) && !count(36))
      candidates.push(preferred === 37 ? 37 : 36);
  }
  if (bot.wave % 4 === 2 && count(preferred) < 4) candidates.push(preferred);
  if (bot.wave % 5 === 4 && count(18) && count(24) < 2) candidates.push(24);
  if (bot.wave % 4 === 1 && !count(6)) candidates.push(6);
  if (bot.wave % 6 === 5 && !count(33)) candidates.push(33);
  candidates.push(combined[bot.wave % combined.length], 0, 7, 14);
  const purchased = candidates.find((k) => make(k, reserve));
  if (purchased === undefined) {
    bot.trainAt = t + 3;
    return;
  }
  bot.wave++;
  const factor = mission ? 1.5 : threat.home || spare > 3600 ? 0.78 : 1;
  bot.trainAt =
    t +
    Math.max(
      doctrine.build * factor,
      trainTime(purchased, bot.side) / productionRate(count(12)),
    );
}

// Pick an approach on the side of the target that is open to land units.
// The marker has no enemy information. It expires even on a blocked route.
function approach(from, to, side, free) {
  const axis = to.clone().sub(from).normalize();
  for (const dir of [side, -side])
    for (const offset of [32, 24, 17]) {
      const p = to.clone().addScaledVector(axis, -12);
      p.x -= axis.z * offset * dir;
      p.z += axis.x * offset * dir;
      if (free(p, 14)) return { pos: p };
    }
  return null;
}
export function commandAI({
  funds = startingFunds,
  teams,
  units,
  allied,
  missing,
  produce,
  stats,
  delivered,
  mission,
  sites,
  free,
  waterways,
  pathTo,
}) {
  const departure = new Map();
  const observers = visionGrid((k) => awareness[k]);
  function start(bot) {
    const d = drills[bot.difficulty];
    Object.assign(bot, {
      funds,
      credit: 0,
      thinkAt: 0,
      stamp: 0,
      lanes: {},
      trainAt: 21 + bot.s * 1.1,
      patrolAt: 48 + bot.s * 4,
      patrol: [],
      attackAt: (mission?.first ?? d.first) + (bot.s - 1) * (mission ? 21 : 6),
      phase: "guard",
      column: [],
      observed: [],
      launches: 0,
      trained: 0,
      wave: 0,
      recallAt: 0,
      route: null,
      tactic: "防守",
    });
  }
  function charge(bot, k) {
    if (bot.funds < stats[k][2]) return false;
    bot.funds -= stats[k][2];
    return true;
  }
  function plan(bot, t, goal, reserve) {
    if (t < bot.thinkAt) return;
    const { s, base, difficulty } = bot,
      doctrine = drills[difficulty];
    const interval = t - bot.stamp;
    bot.thinkAt = t + doctrine.think;
    bot.stamp = t;
    const mine = units().filter(
      (u) => u.s === s && u.h > 0 && !u.inside && !u.entering,
    );
    const troops = mine.filter(
      (u) => !building(u.k) && u.k !== 28 && u.k !== 32,
    );
    const count = (k) => mine.filter((u) => u.k === k).length;
    // Public refineries and haulers both post their receipts to delivered.
    bot.funds +=
      delivered[s] -
      bot.credit +
      interval *
        (baseIncome +
          transitIncome *
            mine.filter((u) => u.k === 26 && !u.parked && !u.rtb).length);
    bot.credit = delivered[s];
    observers.coverage(mine, t);
    const contacts = units().filter(
      (v) =>
        v.h > 0 &&
        !v.inside &&
        !allied(s, v.s) &&
        observers.visible(v.pos, 0, v, t),
    );
    bot.observed = bot.observed.filter((c) => c.until > t);
    for (const v of contacts)
      if (!bot.observed.some((c) => c.k === v.k))
        bot.observed.push({ k: v.k, until: t + 65 });
    const enemyAir = bot.observed.some((v) => air(v.k)),
      enemyHeavy = bot.observed.some((v) => [33, 5].includes(v.k));
    const near = contacts
      .filter((v) => v.pos.distanceTo(base.pos) < 23 && !building(v.k))
      .sort((a, b) => base.pos.distanceTo(a.pos) - base.pos.distanceTo(b.pos));
    const urgent = near.length > 0,
      repair = mine.find((u) => u.k === 13) || base;
    const buy = (k, reserve = 0) => {
      const lane = lineFor[k];
      if ((bot.lanes[lane] || 0) > t) return false;
      if (
        bot.funds - reserve < stats[k][2] ||
        missing(k, s).length ||
        !produce(k, s)
      )
        return false;
      bot.lanes[lane] = t + trainTime(k, bot.side) / productionRate(count(12));
      if (!mission && difficulty) bot.wave++;
      bot.trained++;
      return charge(bot, k);
    };
    const threat = {
      strength: troops.length,
      air: enemyAir,
      heavy: enemyHeavy,
      fort: bot.observed.some((c) =>
        [11, 21, 22, 44, 45, 46, 59].includes(c.k),
      ),
      sub: bot.observed.some((v) => v.k === 52),
      ship: bot.observed.some((c) => naval(c.k)),
      home: urgent,
      services: !mission && sites.length && t >= 38 && bot.trained >= 2,
    };
    if (!count(28) && count(8) && count(9)) {
      // A lost miner takes precedence over optional production and tech.
      buy(28);
    }
    mobilize(
      bot,
      t,
      buy,
      count,
      threat,
      teams[s].favourite,
      doctrine,
      reserve,
      mission,
    );
    const home = (u) => {
      u.task = null;
      u.raider = false;
      u.goal = u.path = null;
      u.holdUntil = Infinity;
      u.target = u.anchor = null;
      if (naval(u.k) && u.berth) {
        u.goal = u.berth.clone();
        u.advance = false;
        u.returningHQ = true;
      } else if (!naval(u.k) && u.pos.distanceTo(base.pos) > 11) {
        u.goal = (u.h < u.a[3] * 0.6 ? repair : base).pos.clone();
        u.goal.x += s % 2 ? 4.5 : -4.5;
        u.advance = false;
        u.returningHQ = true;
      }
    };
    for (const u of troops) {
      if (!u.task) u.holdUntil = Infinity;
      if (
        !u.task &&
        !u.returningHQ &&
        !u.rtb &&
        !(u.parked && u.fuel < 0.96) &&
        !u.goal &&
        u.a[6] > 0 &&
        !naval(u.k) &&
        !u.contact
      ) {
        if (urgent && u.pos.distanceTo(near[0].pos) > u.a[5]) {
          u.goal = near[0].pos.clone();
          u.advance = true;
          u.defend = true;
        } else if (!urgent && u.pos.distanceTo(base.pos) > 21) home(u);
      }
      if (u.defend && !urgent) {
        u.defend = false;
        u.goal = null;
        home(u);
      }
      if (
        u.returningHQ &&
        (!u.goal ||
          (naval(u.k)
            ? u.pos.distanceTo(u.berth) < 2
            : u.pos.distanceTo(base.pos) < 11))
      ) {
        u.goal = null;
        u.returningHQ = false;
        u.path = null;
      }
      if (u.task && u.h / u.a[3] < doctrine.damage) home(u);
    }
    // A separate small patrol can secure public services while the main
    // column prepares. Only landmarks and locally surveyed sites are known.
    bot.patrol = bot.patrol.filter((u) => u.h > 0 && u.task === bot.site);
    if (bot.patrol.length) {
      const secured = bot.site.s >= 0 && allied(s, bot.site.s);
      if (urgent || t > bot.patrolUntil || secured) {
        for (const u of bot.patrol) home(u);
        bot.patrol = [];
        bot.patrolAt = t + doctrine.rest;
      }
    }
    if (
      !mission &&
      !urgent &&
      !bot.patrol.length &&
      t >= bot.patrolAt &&
      sites.length
    ) {
      bot.patrolAt = t + 18;
      const squad = troops.filter(
        (u) =>
          escort.includes(u.k) &&
          !u.task &&
          !u.returningHQ &&
          !u.rtb &&
          !(u.parked && u.fuel < 0.96) &&
          !u.contact &&
          u.h > 0.67 * u.a[3],
      );
      const engineer = troops.find(
        (u) =>
          u.k === 16 &&
          !u.task &&
          !u.returningHQ &&
          !u.rtb &&
          !(u.parked && u.fuel < 0.96) &&
          u.h > 0.6 * u.a[3],
      );
      if (engineer && squad.length && troops.length >= doctrine.keep + 2) {
        const prospects = sites.filter(
          (a) =>
            (a.s < 0 || !allied(s, a.s)) &&
            (a.landmark ||
              mine.some((u) => u.pos.distanceTo(a.pos) < awareness[u.k] + 5)),
        );
        const value = (a) =>
          base.pos.distanceTo(a.pos) * (a.landmark ? 0.12 : 1);
        const post = prospects
          .filter((a) => !a.landmark || a.pos.distanceTo(base.pos) < 1850)
          .sort((a, b) => value(a) - value(b))[0];
        if (post) {
          bot.site = post;
          bot.patrol = [engineer, squad[0]];
          bot.patrolUntil = t + 65 + post.pos.distanceTo(base.pos) / 1.25;
          for (const u of bot.patrol) {
            u.task = post;
            u.holdUntil = 0;
            u.goal = u.anchor = u.path = null;
          }
        }
      }
    }
    if (bot.phase === "advance") {
      const alive = bot.column.filter((u) => u.h > 0 && u.task && u.s === s);
      if (
        !goal ||
        t > bot.recallAt ||
        alive.length <= bot.column.length * [0.48, 0.35, 0.23][difficulty] ||
        near.length >= 3 + difficulty ||
        (urgent && base.h < 0.63 * base.a[3])
      ) {
        for (const u of alive) home(u);
        bot.column = [];
        bot.phase = "recover";
        bot.tactic = "整编";
        bot.attackAt = t + doctrine.rest;
      }
    }
    if (bot.phase !== "advance") {
      if (bot.phase === "recover" && t > bot.attackAt - 21) {
        bot.phase = "guard";
        bot.tactic = "防守";
      }
      if (
        urgent ||
        !goal ||
        t < bot.attackAt ||
        (departure.get(goal.s) || 0) > t
      )
        return;
      const ready = troops.filter(
        (u) =>
          !u.returningHQ &&
          !u.rtb &&
          !(u.parked && u.fuel < 0.96) &&
          !u.task &&
          !u.defend &&
          u.h >= u.a[3] * 0.68 &&
          !naval(u.k) &&
          ![16, 25, 26, 38, 39, 48, 53].includes(u.k) &&
          u.a[6] > 0,
      );
      const strength = Math.min(
        ready.length,
        doctrine.cap + Math.min(5, bot.launches),
        troops.length - doctrine.keep,
      );
      if (strength < 3) return;
      const span = base.pos.distanceTo(goal.pos);
      const raid = !mission && (bot.launches % 3 === 1 || threat.fort);
      const siege = !mission && (threat.fort || bot.launches % 3 === 2);
      const preference = siege
        ? [50, 6, 33, 5, 34, 0]
        : raid
          ? raiders
          : [0, 5, 33, 14, 41];
      const rank = (u) => {
        const n = preference.indexOf(u.k);
        return (n < 0 ? 7 : n) * 15 + u.pos.distanceTo(base.pos);
      };
      ready.sort((a, b) => rank(a) - rank(b));
      const wave = [];
      for (const u of ready) {
        if (wave.length >= strength) break;
        if (
          air(u.k) &&
          wave.filter((a) => air(a.k)).length >= Math.ceil(strength / 3)
        )
          continue;
        wave.push(u);
      }
      if (wave.length < 3) return;
      const support = troops.find(
        (u) =>
          !u.task &&
          !u.returningHQ &&
          !u.rtb &&
          !(u.parked && u.fuel < 0.96) &&
          u.h > 0.7 * u.a[3] &&
          (enemyAir
            ? [38, 39]
            : wave.some((v) => heavy.includes(v.k))
              ? [2]
              : [15]
          ).includes(u.k),
      );
      if (support && wave.length >= 4) wave[wave.length - 1] = support;
      // Don't dispatch a stranded boat to a landlocked headquarters.
      const offshore =
        !waterways || waterways.shore(goal.pos.x, goal.pos.z).distance < 45;
      const ship =
        offshore &&
        troops
          .filter(
            (u) =>
              naval(u.k) &&
              !u.task &&
              !u.returningHQ &&
              !u.rtb &&
              !(u.parked && u.fuel < 0.96) &&
              u.a[6] > 0 &&
              u.h > 0.7 * u.a[3],
          )
          .sort((a, b) => b.a[5] - a.a[5])[0];
      if (ship && (t > 135 || waterways)) wave.push(ship);
      bot.column = wave;
      bot.phase = "advance";
      bot.launches++;
      bot.route = raid
        ? approach(base.pos, goal.pos, bot.launches % 2 ? 1 : -1, free)
        : null;
      bot.tactic = siege
        ? "远程压制"
        : raid && bot.route
          ? "侧翼袭扰"
          : ship && wave.includes(ship)
            ? "海陆协同"
            : "装甲推进";
      bot.reinforceAt =
        t +
        Math.max(
          difficulty === 2 ? 17 : 26,
          span / (waterways?.altitude ? 13 : 6),
        );
      bot.reinforced = !!mission || !doctrine.relief;
      bot.reliefs = 0;
      bot.recallAt =
        t + Math.max(68, span / (waterways?.altitude ? 4 : 1.8) + 65);
      bot.assembly = null;
      if (span > 150 && !mission) {
        // Use a real ground route so the assembly point cannot fall in water
        // or on an inaccessible ridge. Sea support keeps its own berth.
        // The fine grid may return a short exit path if the first tank is
        // hemmed in at its factory. Try another column member in that case.
        for (const lead of wave
          .filter((u) => !air(u.k) && !naval(u.k))
          .slice(0, 3)) {
          const route = pathTo(lead, goal.pos);
          const waypoint = route.findLast((p) => p.distanceTo(goal.pos) > 43);
          if (waypoint && waypoint.distanceTo(goal.pos) < 49) {
            bot.assembly = { pos: waypoint, type: "rendezvous" };
            bot.waitUntil = Infinity;
            bot.recallAt += 25;
            break;
          }
        }
      }
      bot.flankUntil = t + (bot.recallAt - t) * 0.8;
      departure.set(goal.s, t + [85, 48, 26][difficulty]);
      for (const [i, u] of wave.entries()) {
        if (naval(u.k)) u.berth ??= u.pos.clone();
        u.task = goal;
        u.raider = !!bot.route && i < Math.floor(strength / 2) && !naval(u.k);
        u.defend = false;
        u.anchor = u.goal = u.path = null;
        u.holdUntil = 0;
        u.stationary = false;
      }
    }
    if (bot.phase === "advance") {
      // Release formed groups in waves. Losses and a threatened home front
      // still trigger a retreat, with no trickle of solo replacements.
      if (!urgent && !bot.reinforced && t >= bot.reinforceAt) {
        const reserves = troops.filter(
          (u) =>
            !u.task &&
            !u.returningHQ &&
            !u.rtb &&
            !(u.parked && u.fuel < 0.96) &&
            !u.contact &&
            !naval(u.k) &&
            u.a[6] > 0 &&
            u.h > 0.8 * u.a[3] &&
            ![38, 39].includes(u.k),
        );
        if (reserves.length >= doctrine.keep + 3) {
          bot.reliefs++;
          bot.reinforced = bot.reliefs >= difficulty;
          bot.reinforceAt = t + 26;
          reserves.sort((a, b) => b.a[4] - a.a[4]);
          for (const u of reserves.slice(0, doctrine.relief)) {
            u.task = goal;
            u.holdUntil = 0;
            u.goal = u.anchor = u.path = null;
            bot.column.push(u);
          }
        }
      }
      const reported = contacts.filter(
        (v) => v.s === goal.s && v.pos.distanceTo(goal.pos) < 52,
      );
      if (bot.assembly) {
        const line = bot.column.filter(
          (u) => u.task && u.h > 0 && !naval(u.k) && !u.raider,
        );
        const arrived = line.filter(
          (u) => u.pos.distanceTo(bot.assembly.pos) < 10,
        ).length;
        if (arrived) bot.waitUntil = Math.min(bot.waitUntil, t + 23);
        if (
          arrived >= line.length * 0.65 ||
          t > bot.waitUntil ||
          t > bot.recallAt - 42 ||
          reported.length
        )
          bot.assembly = null;
      }
      const defenses = reported.find((v) =>
        [21, 11, 22, 44, 45, 46].includes(v.k),
      );
      const economy =
        reported.find((v) => v.k === 28) ||
        reported.find((v) => [8, 12, 9, 10].includes(v.k));
      for (const u of bot.column) {
        if (!u.task || u.h <= 0) continue;
        if (
          u.raider &&
          bot.route &&
          (t > bot.flankUntil || u.pos.distanceTo(bot.route.pos) < 6)
        )
          u.raider = false;
        u.task =
          u.raider && bot.route && !economy
            ? bot.route
            : (!naval(u.k) && bot.assembly) ||
              ((u.k === 6 || naval(u.k)) && defenses) ||
              economy ||
              goal;
      }
    }
  }
  return { start, plan, charge };
}
