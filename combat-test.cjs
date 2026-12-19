const assert = require("node:assert/strict");
const { withBrowser } = require("./test-battle.cjs");
const { battleSounds, cueGap } = require("./battle-sounds.js");

function audioChecks() {
  const bank = {};
  battleSounds(
    {
      createBuffer(ch, n, rate) {
        assert.equal(ch, 1);
        assert.equal(rate, 22050);
        const samples = new Float32Array(n);
        return { getChannelData: () => samples };
      },
    },
    bank,
  );
  for (const id of Object.keys(cueGap)) {
    const keys = id === "cry" ? ["cry0", "cry1", "cry2"] : [id];
    for (const key of keys) {
      const a = bank[key].getChannelData(0);
      assert(
        a.every((v) => Number.isFinite(v) && Math.abs(v) < 0.99),
        key + " clipping",
      );
      assert(
        a.some((v) => Math.abs(v) > 0.25),
        key + " silent",
      );
    }
  }
  console.log(Object.keys(bank).length, "combat cues checked");
}
audioChecks();
function checkLossVisibility() {
  const { networkMatch } = require("./lan-battle.js");
  const socket = { readyState: 1, bufferedAmount: 0 };
  const frames = [];
  let time = 1;
  const host = networkMatch({
    lan: {
      socket,
      host: true,
      send: (m) => {
        if (m.type === "frame") frames.push(m);
      },
    },
    players: [
      { seat: 0, human: true },
      { seat: 1, human: true },
    ],
    remaining: [1, 1],
    posts: [{}, {}],
    allied: (a, b) => a === b,
    viewOf: () => (p) => p.x > 0,
    units: () => [],
    scans: () => [],
    nodes: [],
    sites: [],
    clock: () => time,
    tip: () => {},
  });
  socket.onmessage({ data: '{"type":"go"}' });
  host.loss({ netId: 31, s: 0, pos: { x: 4 } });
  host.loss({ netId: 32, s: 0, pos: { x: -4 } });
  host.loss({ netId: 33, s: 1, pos: { x: -4 } });
  host.run(0.1, time, () => {});
  time += 0.12;
  host.run(0.1, time, () => {});
  assert.deepEqual(
    frames.map((m) => m.deaths),
    [[31, 33], []],
    "only visible and friendly deaths once",
  );
  console.log("LAN loss visibility and expiry OK");
}
checkLossVisibility();

withBrowser(async (open) => {
  const p = await open(),
    errors = [];
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 400));
  });
  await p.selectOption("#region", "01-forest");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  console.log(
    await p.evaluate(() => {
      const {
        scene,
        above,
        fx,
        animation,
        sound,
        spawn,
        project,
        aimBatteries,
        salvo,
        scramble,
        updateWing,
      } = window.battle;
      const check = (ok, message) => {
        if (!ok) throw Error(message);
      };
      const get = (name) => scene.getObjectByName(name);
      const events = [];
      const play = sound.event.bind(sound);
      sound.event = (key, ...args) => {
        events.push(key);
        play(key, ...args);
      };
      const count = (key) => events.filter((e) => e === key).length;
      const die = (u) => {
        scene.remove(u.mount);
        u.h = 0;
        fx.lost(u, above(u.pos));
        return u.shell.parent;
      };
      const step = (n) => {
        for (let i = 0; i < n; i++) fx.step(0.025);
      };
      for (const [k, id] of [
        [9, "vehicles"],
        [10, "flight"],
        [17, "troops"],
      ]) {
        const sites = [-15, 15].map((x) => spawn(k, 0, x, 3));
        for (const u of sites) {
          const m = u.shell.getObjectByName("structure");
          check(
            m.geometry.userData.tiers.every((n) => n > 0),
            "empty construction stage " + k,
          );
          const gear = u.shell.getObjectByName("equipment");
          animation.animate(u, 1.5, 0.025, true);
          if (k !== 17)
            check(
              gear && (gear.position.z !== 0 || gear.rotation.y !== 0),
              "stationary equipment",
            );
          document.getElementById(id).dispatchEvent(new MouseEvent("dblclick"));
          const [x] = project(u.pos);
          check(
            Math.abs(x - (innerWidth - 226) * 0.5) < 2,
            "cycle camera " + id + " " + x,
          );
        }
      }
      const soldier = die(spawn(14, 0, 1, 0));
      const vehicle = spawn(33, 0, 3, 1);
      const normal = spawn(33, 0, -5, -5);
      const material = normal.upper.material;
      const wreck = die(vehicle);
      const jet = die(spawn(34, 0, -6, 3));
      const wet = die(spawn(35, 0, -4, 24));
      const ship = die(spawn(37, 0, 4, 22));
      step(16);
      check(soldier.rotation.z !== 0 && count("cry") === 1, "falling infantry");
      check(
        wreck.name === "wreck" &&
          vehicle.upper.parent === scene &&
          vehicle.upper.position.y > 1,
        "turret ejection",
      );
      check(
        material === normal.upper.material &&
          vehicle.upper.material !== material,
        "shared paint mutated",
      );
      check(
        jet.name === "fall" && jet.position.x > -6 && jet.rotation.x !== 0,
        "aircraft inertia",
      );
      check(get("debris").count > 0, "no debris");
      step(40);
      check(
        jet.name === "wreck" && wet.parent === null && count("destroy") === 2,
        "water and terrain crashes",
      );
      check(
        ship.name === "sink" && ship.position.y < 0 && ship.rotation.z < 0,
        "keel",
      );
      const battleship = spawn(36, 1, -8, 23),
        target = spawn(36, 0, 7, 20);
      const hp = target.h;
      aimBatteries(battleship, target, 0.2, true);
      salvo(battleship, target, 90, fx);
      step(1);
      check(
        count("broadside") === 1 && get("shell").count === 1,
        "staggered fire",
      );
      step(10);
      check(count("broadside") === 3 && get("shell").count === 3, "salvo");
      step(30);
      check(target.h === hp - 90 && count("shellHit") === 3, "three impacts");
      const carrier = spawn(37, 0, -8, 20);
      scramble(carrier, target, 60, 0);
      let bombs = 0;
      for (let i = 1; i <= 140; i++) {
        updateWing(carrier, i * 0.025, fx);
        step(1);
        bombs = Math.max(bombs, get("bomb").count);
      }
      check(
        !carrier.sortie &&
          bombs === 2 &&
          target.h === hp - 150 &&
          count("bombHit") === 2,
        "ordnance release",
      );
      step(14); // The heavy hull takes 6.15 seconds to sink.
      check(!ship.parent, "sunken ship not removed");
      fx.launch(spawn(24, 0, 2, 24), target, 10);
      step(2);
      check(get("missile").count === 1, "missile in flight");
      step(45);
      check(target.h === hp - 160 && count("warhead") === 1, "missile impact");
      for (let i = 0; i < 71; i++) die(spawn(14, 0, 0, 0));
      step(1);
      check(
        get("debris").count <= 420 &&
          scene.children.filter((m) => m.name === "casualty").length <= 64,
        "bounded effects",
      );
      step(640);
      check(
        !jet.parent &&
          !wet.parent &&
          !wreck.parent &&
          !vehicle.upper.parent &&
          !soldier.parent &&
          !get("debris").count,
        "transient actors leaked",
      );
      return {
        airCrash: true,
        sinking: true,
        landmarks: 3,
        damage: hp - target.h,
        sounds: [...new Set(events)],
      };
    }),
  );
  assert.deepEqual(errors, []);
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
