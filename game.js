import { combatThread } from "./combat-thread.js";
import { acquire, power, primary } from "./fire-control.js";
import { formationRenderer } from "./formation-render.js";
import { airfieldAt, drawOrders, showLanding } from "./field-orders.js";
import { underFire, respond } from "./reaction.js";
import { casualties } from "./support-units.js";
import { layoutHealth, drawHealth } from "./health-bars.js";
import { groundFinish, preloadSurfaces } from "./surfaces.js";
import { submerged, torpedoShot, isDestroyer, canEngage } from "./maritime.js";
import { drawContact, drawSonar } from "./sonar.js";
import { equipment, extra, weaponReach, concealed } from "./equipment.js";
import {
  fixedWing,
  fly,
  forwardShot,
  seaCourse,
  steerShip,
  turnHull,
  patrolRadius,
} from "./maneuvers.js";
import { deckThreat } from "./ship-systems.js";
import {
  blastRadius,
  alertBase,
  coverBattery,
  splash,
  isBattery,
  screenRadius,
} from "./defenses.js";
import { skillFor } from "./balance.js";
import { blast, bombRun } from "./bomb-run.js";
import { selectionPanel } from "./inspector.js";
import { canTrain, specializeVeteran, trainingChoices } from "./veterancy.js";
import {
  installCrew,
  startRepair,
  serviceStep,
  saleOffer,
} from "./field-service.js";
import { automatic, reload } from "./tactics.js";
import {
  aircraft,
  airHeight,
  flightControl,
  poseAircraft,
  flightStatus,
  recall,
  stands,
  expansion,
  extend,
  maxSupply,
  hoseRange,
} from "./sorties.js";
import { lanRoom } from "./lan-room.js";
import {
  commandPost,
  requestProduction,
  advanceProduction,
  networkMatch,
  readUnit,
} from "./lan-battle.js";
import { intelligence, sightRange, scanRange, transit } from "./recon.js";
import { radar } from "./radar.js";
import { award, experienceLabel } from "./veterancy.js";
import { technology, research, benefit } from "./technology.js";
import { synchronize, detachment, detachmentControls } from "./duel.js";
import { front, advanceMission, showObjective, oreGuide } from "./front.js";
import {
  setupSkirmish,
  defaultRules,
  startingCount,
  deployEscorts,
  speedLabel,
} from "./skirmish.js";
import {
  baseIncome,
  transitIncome,
  trainTime,
  productionRate,
} from "./market.js";
import { commandAI, drills } from "./strategy.js";
import { armor } from "./protection.js";
import { cityPlan, districtView } from "./district.js";
import { terrainRules, terrainLabel } from "./ground.js";
import { flora, wildlands, canopyMask, groundCover } from "./foliage.js";
import { islandScene } from "./archipelago.js";
import { garrisons } from "./garrison.js";
import { publicSites } from "./civic.js";
import { rallyOrders } from "./rally.js";
import { awareness } from "./perception.js";
import { landscape, neighbourhood, collisionGrid } from "./landscape.js";
import { oreFields, drawOreLabel } from "./ore-fields.js";
import { chooseDoor, coversLane, lane, drawLane } from "./loading-bay.js";
import { economy } from "./economy.js";
import { multiplier, skills } from "./balance.js";
import { cameraControls } from "./camera-controls.js";
import { alliesOf, summary, teamLabel, setupRoster } from "./teams.js";
import { createLobby, colors, flag } from "./faction-menu.js";
import {
  air,
  naval,
  human,
  building,
  availableTo,
  height,
  requirements,
  sections,
  lineFor,
  duration,
  radius,
} from "./rules.js";
import { water, sight } from "./world.js";
import { visionGrid } from "./vision-grid.js";
import { imported } from "./blender.js";
import { motion as unitMotion } from "./motion.js";
import {
  maps,
  battlefield,
  setupMaps,
  paintField,
  terrainMesh,
} from "./battlefields.js";
import { edgeAt } from "./maps/format.mjs";
import { navigatorFor } from "./navigation.js";
import { designation, role, label } from "./roster.js";
import { gallery } from "./gallery.js";
import { briefing, showSignal } from "./interface.js";
import { setupLanguage, translate } from "./language.js";
import { controls, commandDeck, arrival } from "./command.js";
import { doctrine } from "./doctrine.js";
import { makeModels } from "./models.js";
import { showDamage } from "./structural-damage.js";
import { effects } from "./effects.js";
import {
  scramble,
  updateWing,
  aimBatteries,
  salvo,
  launchTorpedoes,
  missileVolley,
  secondaryGun,
} from "./naval-wing.js";
import { assemble } from "./construction.js";
import { createAudio } from "./sound.js";
import * as T from "three";
const el = (id) => document.getElementById(id);

import { nations as factions } from "./nations.js";
import { stats, unitStats } from "./stats.js";
for (const f of factions) el("side").add(new Option(f.name));
const lobby = createLobby(el, factions);
const skirmish = setupSkirmish(el);
setupMaps(el, lobby, skirmish.setMap);
briefing(el);
gallery(factions);
let engine, settings, context;
function getAudio() {
  if (!engine) {
    engine = createAudio(context);
    engine.mix(settings);
  }
  engine.resume();
  return engine;
}
setupLanguage(el);
settings = controls(
  el,
  {
    mix: (values) => engine?.mix(values),
    ui: (pitch) => getAudio().ui(pitch),
  },
  () => window.onresize?.(),
);
// A browser may permit playback immediately, or require a trusted gesture.
// Delay decoding the audio library until the context can actually run.
if (window.AudioContext) {
  context = new AudioContext();
  const wake = (e) => {
    if (e.repeat) return;
    if (context.state !== "running" || !engine) getAudio();
  };
  for (const type of ["pointerdown", "keydown", "click"])
    window.addEventListener(type, wake, true);
  const ready = () => {
    if (context.state === "running" && !engine && settings.music) getAudio();
  };
  context.addEventListener("statechange", ready);
  ready();
}
front(el, { settings, factions, launch, getAudio });
if (el("network")) lanRoom(el, maps, factions, launch, getAudio);
el("go").onclick = () => launch(el("region").selectedIndex, lobby.snapshot());
async function launch(mapId, players, mission = null, duel = null, lan = null) {
  const region = Number.isInteger(mapId)
    ? mapId
    : maps.findIndex((m) => m.id === mapId);
  if (region < 0) return;
  const rules = mission || duel || lan ? defaultRules : skirmish.snapshot();
  el("go").disabled = true;
  el("menu").inert = true;
  el("go").textContent = "正在载入战区…";
  const sound = getAudio();
  sound.scene("battle");
  const terrain = new Image();
  terrain.src = "terrain.png";
  await Promise.all([terrain.decode(), preloadSurfaces()]);
  run(region, players, terrain, sound, mission, duel, rules, lan);
}
function run(region, players, terrain, sound, mission, duel, rules, lan) {
  const guest = lan && !lan.host;
  const sendAction = (action) => lan.send({ type: "action", action });
  const humanSeat = (s) => !!lan && players[s].human;
  const posts = players.map(() => commandPost(rules.funds));
  const extraScans = [];
  const views = [],
    knownOre = players.map(() => new Set());
  const doors = players.map(() => null);
  const config = maps[region],
    field = battlefield(region),
    zone = config.theme;
  const [X, Z] = config.size.map((n) => n / 2),
    stride = X * 2 + 5;
  const waterways = field?.waterways;
  const homeZoom = waterways ? 72 : field ? 63 : 37;
  const nearbyUnits = neighbourhood(),
    traffic = collisionGrid(),
    shifted = new T.Vector3();
  const coast = field?.coast || ((x) => edgeAt(config, x));
  const elev = field?.elevation || (() => 0);
  const distanceToCoast = (x, z) =>
    waterways ? waterways.depth(x, z) : coast(x) - z;
  const land = terrainRules(config, distanceToCoast, elev, waterways);
  const terrainProbe = waterways ?? { depth: distanceToCoast, ground: elev };
  const district = config.city ? cityPlan(config, field, land, stride) : null;
  const dry = (x, z, r = 0.85) =>
    distanceToCoast(x, z) >= r &&
    !waterways?.cliff(x, z) &&
    !district?.overlaps(x, z, r);
  const canTravel = (x, z, k) =>
    air(k) ||
    (naval(k)
      ? waterways
        ? waterways.sea(x, z)
        : z >= coast(x) + 1.99
      : waterways
        ? waterways.land(x, z) &&
          !district?.blocks(Math.round(x) + Math.round(z) * stride)
        : z <= coast(x) - 0.99);
  function shorePoint(x, z) {
    return waterways
      ? waterways.shore(x, z)
      : { x, z: coast(x), angle: 0, distance: Math.abs(coast(x) - z) };
  }
  const above = (p) => p.clone().setY(elev(p.x, p.z));
  const px = field ? 3.2 : 16;
  sound.bindFaction(players[0].side);
  const sides = players.map((p) => p.side),
    starts = players.map((p) => config.spawns[p.start]),
    worldStarts = lan
      ? players
          .slice()
          .sort((a, b) => a.seat - b.seat)
          .map((p) => config.spawns[p.start])
      : starts,
    [homeX, homeZ] = starts[0],
    teams = sides.map((i) => factions[i]);

  const $ = (id) => document.getElementById(id),
    R = new T.WebGLRenderer({ antialias: true, alpha: true }),
    S = new T.Scene(),
    C = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, waterways ? 40000 : 6000);
  document.body.append(R.domElement);

  let approach = 0;
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  S.background = new T.Color(waterways ? 0x050b11 : 0xe7bc89);
  R.toneMapping = T.NoToneMapping;
  S.add(new T.HemisphereLight(0xd8e6ff, 0xbfb7a7, 1.87));
  const allied = alliesOf(players),
    fog = sight(X, Z, allied, rules.explored, district?.sights),
    waves = waterways ? () => {} : water(S, X, Z, coast);
  const sun = new T.DirectionalLight(0xffedd2, 2.74);
  sun.position.set(-79, 76, -32);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -66,
    right: 66,
    top: 66,
    bottom: -66,
  });
  sun.shadow.camera.far = 205;
  sun.shadow.camera.updateProjectionMatrix();
  // Keep the 3D scene at the selected resolution. In large matches
  // spend fewer pixels on the secondary depth pass.
  const shadowSize = players.length > 4 ? 2048 : 3072;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.000155;
  S.add(sun, sun.target);
  const bounce = new T.DirectionalLight(0xc1d7ee, 0.56);
  bounce.position.set(10, 7, 29);
  S.add(bounce);

  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const sc = shadowCanvas.getContext("2d"),
    gradient = sc.createRadialGradient(64, 64, 9, 64, 64, 64);
  gradient.addColorStop(0, "#080c10d5");
  gradient.addColorStop(0.54, "#090e1259");
  gradient.addColorStop(1, "#0a0d1000");
  sc.fillStyle = gradient;
  sc.fillRect(0, 0, 128, 128);
  const shade = new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shadowCanvas),
      transparent: true,
      depthWrite: false,
    }),
    plane = new T.PlaneGeometry(),
    ringShape = new T.RingGeometry(1.38, 1.43, 56),
    ringPaint = new T.MeshBasicMaterial({ color: 0xa9ef9d });
  const cube = new T.BoxGeometry(),
    rock = new T.DodecahedronGeometry(),
    drum = new T.CylinderGeometry(1, 1, 1, 8),
    mats = {};
  function part(g, c, x, y, z, w, h, d, geo = cube) {
    let a = new T.Mesh(
      geo,
      (mats[c] ??= new T.MeshStandardMaterial({
        color: c,
        flatShading: true,

        metalness: 0.14,
        roughness: 0.64,
      })),
    );

    a.position.set(x, y, z);
    a.scale.set(w, h, d);
    a.castShadow = h > 0.12;
    a.receiveShadow = true;
    g.add(a);
    return a;
  }
  const dark = 0x20262a,
    white = 0xb4b6aa,
    gold = 0xffbc28,
    team = colors.map((c) => parseInt(c.slice(1), 16));
  for (let color of team) mats[color] = new T.MeshStandardMaterial({ color });
  let seed = 42;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  seed = config.seed;
  const V = (x, z) => new T.Vector3(x, 0, z),
    clamp = (x, m) => Math.max(-m, Math.min(m, x)),
    obstacles = [],
    forest = new T.Group();
  const ground = document.createElement("canvas");
  ground.width = ground.height = 2048;
  let gc = ground.getContext("2d");
  let refreshIslands, refreshCoast;
  if (waterways) {
    ground.width = 1152;
    ground.height = 704;
    field.chart(gc);
    refreshIslands = islandScene(S, field, terrain, ground, land);
  } else {
    if (field) paintField(gc, field, rand);
    else {
      gc.fillStyle = ["#647958", "#c5d3db", "#bc8d61"][zone];
      gc.fillRect(0, 0, 2048, 2048);
      for (let scale of [128, 48, 16, 6, 2]) {
        let tex = document.createElement("canvas");
        tex.width = tex.height = Math.floor(2048 / scale);
        let ctx = tex.getContext("2d");
        for (let i = 0; i < tex.width; i++)
          for (let j = 0; j < tex.width; j++) {
            ctx.fillStyle = rand() > 0.5 ? "#fff" : "#000";
            ctx.globalAlpha = rand();
            ctx.fillRect(i, j, 1, 1);
          }
        gc.globalAlpha = 0.088;
        gc.drawImage(tex, 0, 0, 2048, 2048);
      }
      gc.globalAlpha = 1;
      gc.save();
      gc.globalAlpha = [0.93, 0.33, 0.51][zone];
      gc.filter = [
        "brightness(1.06)",
        "grayscale(1) brightness(1.95)",
        "sepia(1) brightness(1.3)",
      ][zone];
      gc.drawImage(terrain, 0, 0, 2048, 2048);
      gc.restore();
      gc.translate(1024, 1024);
      gc.scale(16, 16);
      const roads = config.roads;
      for (let path of roads) {
        gc.beginPath();
        path.forEach(([x, z], i) => (i ? gc.lineTo(x, z) : gc.moveTo(x, z)));
        for (let [w, c] of [
          [4.9, "#302c2533"],
          [4.2, "#766f60af"],
          [3.9, "#535859"],
          [3.58, "#c4be9e92"],
          [3.49, "#444744"],
          [2.93, "#28271e28"],
          [2.31, "#65696536"],
          [1.45, "#1212152d"],
          [0.91, "#98938331"],
          [0.07, "#f8cf73"],
        ]) {
          gc.strokeStyle = c;
          gc.lineWidth = w;
          gc.setLineDash(w < 0.4 ? [1, 0.7] : []);
          gc.stroke();
        }
      }
      for (let i = 0; i < 112000; i++) {
        gc.fillStyle = i % 2 ? "#100c042a" : "#fff2cd30";
        gc.fillRect(
          rand() * 92 - 46,
          rand() * 60 - 30,
          rand() * 0.12,
          rand() * 0.13,
        );
      }
    }
    // Shared concrete access roads break up the pristine ground around each base.
    for (let [a, b] of starts) {
      gc.save();
      gc.translate(a, b);
      for (let i = 0; i < 680; i++) {
        gc.fillStyle = "rgba(80,73,58," + rand() * 0.18 + ")";
        gc.beginPath();
        gc.arc(rand() * 9 - 4.5, rand() * 19 - 9.5, rand() * 0.92, 0, 7);
        gc.fill();
      }
      for (let i = -2; i < 2; i++)
        for (let z = -5; z < 5; z++) {
          gc.fillStyle = "rgba(138,137,125," + (0.54 + rand() * 0.27) + ")";
          gc.fillRect(i * 2, z * 2, 1.965, 1.968);
          gc.fillStyle = "#1e211f32";
          gc.fillRect(i * 2, z * 2, 0.047, 2);
        }
      for (let i of [-1, 1]) {
        gc.fillStyle = "#d1b66f";
        gc.fillRect(i * 3.77, -9.5, 0.052, 19);
      }
      gc.restore();
    }
    if (!field) {
      gc.save();
      gc.setTransform(1, 0, 0, 1, 0, 0);
      gc.globalAlpha = 0.19;
      gc.globalCompositeOperation = "multiply";
      gc.drawImage(terrain, 0, 0, 2048, 2048);
      gc.restore();
      for (let i = 0; i < 8500; i++) {
        let x = rand() * 116 - 58,
          z = coast(x) - 1 + rand() * 3 + Math.sin(x * 0.93) * 0.35;
        gc.fillStyle = i % 2 ? "#a69978b5" : "#765f4188";
        gc.fillRect(x, z, rand() * 0.65, 0.38);
      }
    }
    let mapTex = new T.CanvasTexture(ground);
    mapTex.colorSpace = T.SRGBColorSpace;
    mapTex.anisotropy = 8;
    const landMat = new T.MeshStandardMaterial({ map: mapTex });
    const floor = new T.Mesh(
      field
        ? terrainMesh(field, landMat, terrain)
        : new T.PlaneGeometry(128, 128),
      landMat,
    );
    if (field) refreshCoast = floor.geometry.userData.updateLod;
    groundFinish(landMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    S.add(floor);
  }
  // Each pine uses intersecting cutout boughs, replacing hundreds of solid blocks.
  const treeCanvas = document.createElement("canvas");
  treeCanvas.width = 256;
  treeCanvas.height = 512;
  const brush = treeCanvas.getContext("2d");
  function twig(x, y, len, angle, depth) {
    let X = x + Math.cos(angle) * len,
      Y = y + Math.sin(angle) * len;
    brush.lineWidth = depth + 1.1;
    brush.strokeStyle =
      depth === 2
        ? "#483f2f"
        : zone === 1 && rand() > 0.34
          ? "#d9e5e8"
          : ["#243822", "#4b5d33", "#596b49", "#293c2e"][
              Math.floor(rand() * 4)
            ];
    brush.beginPath();
    brush.moveTo(x, y);
    brush.lineTo(X, Y);
    brush.stroke();
    if (depth > 0)
      for (let i = 0; i < 9; i++)
        for (let sign of [-1, 1]) {
          let a = (i + rand()) / 10;
          twig(
            x + (X - x) * a,
            y + (Y - y) * a,
            len * (1 - a * 0.6) * (0.19 + rand() * 0.24),
            angle + sign * (0.36 + rand() * 0.62),
            depth - 1,
          );
        }
  }
  brush.fillStyle = "#403326";
  brush.fillRect(125, 18, 6, 494);
  for (let i = 0; i < 48; i++)
    for (let j of [-1, 1]) {
      let t = i / 48;
      twig(
        128,
        414 - 397 * t,
        (1 - t) * 85 * (0.64 + rand() * 0.62) + 7,
        j === 1 ? 0.27 - t * 0.6 : Math.PI - 0.27 + t * 0.6,
        2,
      );
    }
  let leaves = new T.CanvasTexture(treeCanvas);
  leaves.colorSpace = T.SRGBColorSpace;
  let treeMat = new T.MeshLambertMaterial({
    map: leaves,
    alphaTest: 0.43,
    side: T.DoubleSide,
  });
  const cliffs = [0, 1, 2].map(
    (i) =>
      imported("crag" + i, [0x928e81, 0xbcc8ce, 0xc28b66][zone], 0).children[0],
  );
  const cards = flora(land, treeMat);
  const showTroops = canopyMask(cards);
  const renderForces = formationRenderer(S, (u) =>
    getModel(sides[u.s], u.k, team[u.s]),
  );
  function grove(x, z, r) {
    const local = land.natural(x, z);
    const kind =
      local === "woods" ||
      (local === "plain" && !config.landCover) ||
      (local === "snow" && !config.landCover)
        ? "woods"
        : ["sand", "rock"].includes(local)
          ? "rock"
          : "brush";
    land.grove(x, z, kind);
    for (let i = 0; i < 12; i++) {
      let a = rand() * 6.28,
        b = rand() * r,
        X = x + Math.sin(a) * b,
        Z = z + Math.cos(a) * b,
        h = rand() + 0.65;
      if (i < 3) {
        let slab = cliffs[i].clone();
        slab.scale.set(h * 0.87, h * 0.81, h);
        slab.position.set(X, -0.08, Z);
        slab.rotation.y = a;
        forest.add(slab);
      }
      if (
        kind !== "rock" &&
        i % 2 &&
        distanceToCoast(X, Z) > 1 &&
        !land.road(X, Z)
      )
        for (let face = 0; face < 3; face++) {
          let obj = new T.Mesh(
            plane,
            kind === "woods" && land.tropical && i === 3
              ? cards.palm
              : cards[kind],
          );
          const height = kind === "brush" ? h * 1.27 : h * 3.75;
          obj.scale.set(h * 2.07, height, 1);
          obj.rotation.y = a + (face * Math.PI) / 3;
          obj.position.set(X, height * 0.49, Z);
          forest.add(obj);
        }
    }
  }
  const cityView = district ? districtView(S, config, field, district) : null;
  const scatter =
    waterways || config.landCover
      ? wildlands(
          S,
          field || { map: config, X, Z, coast, elevation: elev },
          cards,
          plane,
          cliffs,
          land,
          district,
        )
      : null;
  const undergrowth = groundCover(S, config, land, dry, elev);
  if (!field) {
    for (let i = -57; i <= 57; i += 5) grove(i, -35, 2);
    for (let sign of [-1, 1])
      for (let j = -30; j < 13; j += 5) grove(sign * 56, j, 1.6);
  }
  for (let [x, z] of config.groves) {
    obstacles.push({ pos: V(x, z), radius: 2.6 });
    grove(x, z, 1.62);
  }
  const shelters = !duel
    ? landscape({
        config,
        district,
        waterways,
        coast,
        forest,
        part,
        obstacles,
        grove,
        V,
        rand,
      })
    : [];
  // Batch static scenery by geometry and material.

  for (let i = 0; i < (field ? 5400 : 2480); i++) {
    let x = rand() * 106 - 53,
      z = rand() * 45 - 32;
    if (field) {
      if (i < 1800) {
        const [a, b] = worldStarts[i % starts.length];
        x = a + rand() * 40 - 20;
        z = b + rand() * 34 - 17;
      } else {
        x = (2 * rand() - 1) * X;
        z = (2 * rand() - 1) * Z;
      }
      if (
        !dry(x, z, 2) ||
        starts.some(([a, b]) => Math.abs(a - x) < 5 && Math.abs(b - z) < 11)
      )
        continue;
    } else if (
      Math.abs(z) < 3 ||
      starts.some(([a, b]) => Math.abs(a - x) < 4.2 && Math.abs(b - z) < 10) ||
      (zone === 0 &&
        Math.abs(z - Math.max(0, 6 - 0.375 * Math.abs(x))) < 2.4) ||
      Math.abs(x) < 3 ||
      (Math.abs(z) > 6 && zone === 1) ||
      (Math.abs(x) > 8 && Math.abs(x) < 14 && zone === 2)
    )
      continue;
    let h = 0.05 + rand() * 0.16;
    if (zone !== 0)
      part(
        forest,
        zone === 1 ? 0x8995a2 : 0x915734,
        x,
        0,
        z,
        h,
        h * 0.51,
        h * 0.7,
        rock,
      );
  }
  const scenery = new T.Group();
  S.add(scenery);
  let batches = new Map();
  for (let obj of forest.children) {
    let key = obj.geometry.id + "-" + obj.material.id;
    if (field)
      key +=
        "@" +
        Math.floor(obj.position.x / 76) +
        "," +
        Math.floor(obj.position.z / 76);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(obj);
  }
  for (let list of batches.values()) {
    let m = new T.InstancedMesh(
      list[0].geometry,
      list[0].material,
      list.length,
    );
    list.forEach((o, i) => {
      o.position.y += elev(o.position.x, o.position.z);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.castShadow = m.receiveShadow = true;
    scenery.add(m);
  }
  forest.clear();

  const unitName = (k) => designation(sides[0], k);
  const sitePoint = (k, p) => {
    if (k !== 18) return p;
    const a = shorePoint(p.x, p.z);
    return V(a.x, a.z);
  };
  let nextNetId = 0;
  let units = [],
    money = rules.funds,
    t = 0,
    paused = false,
    end = "",
    zoom = homeZoom,
    cx = homeX + 5,
    cz = homeZ;

  const getModel = makeModels(),
    fx = effects(
      S,
      C,
      sound,
      (shooter, victim) => {
        const promoted = award(shooter, victim, allied);
        if (promoted && shooter.s && !duel && !humanSeat(shooter.s)) {
          specializeVeteran(shooter, shooter.armor >= 40 ? 2 : 1);
        }
        if (promoted && !shooter.s) {
          tip(shooter.a[0] + " 晋升 · " + experienceLabel(shooter));
          beep(1100);
        }
      },
      {
        elevation: elev,
        onHit(v, a, p) {
          underFire(v, a, p, t, allied);
          if (building(v.k)) alertBase(v, a, t, nearbyUnits.around(v), allied);
        },
        intercept(v, type) {
          if (!building(v.k) || (type !== "missile" && type !== "bomb")) return;
          return coverBattery(v, type, nearbyUnits.around(v), allied);
        },
        splash(f, p, hit) {
          if (!blastRadius(f.shooter.k) || f.gun) return;
          splash(
            f,
            p,
            nearbyUnits.around({ pos: p }),
            allied,
            weaponDamage,
            hit,
          );
        },
        onScreen: (p) => zoom < 390 && inView(p),
        mass: () => units.length >= 512,
        near: (p) => zoom < 155 && inView(p),
        water: (x, z) => distanceToCoast(x, z) < 0 && !waterways?.deck(x, z),
      },
    ),
    animation = unitMotion(S, elev, fx, zone);
  const ghostMaterials = [0xbf503e, 0x7ef7b3].map(
    (color) =>
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
  );
  let ghost = null;

  const { jobs, queues } = posts[0];

  function displayGhost() {
    if (ghost && (!plan || ghost.userData.kind !== plan)) {
      S.remove(ghost);
      ghost = null;
    }
    if (!plan) return;
    if (!ghost) {
      ghost = getModel(sides[0], plan, team[0]);
      ghost.userData.kind = plan;
      S.add(ghost);
    }
    let raw = groundAt(...mouse),
      p = sitePoint(plan, raw);
    ghost.visible = mouse[0] < W && mouse[1] > 0;
    ghost.position.copy(above(p));
    if (plan === 8) ghost.rotation.y = doorAt(p, 0) ?? 0;
    if (plan === 18) {
      ghost.rotation.y = shorePoint(p.x, p.z).angle;
      ghost.position.y = 0;
    }
    let mat = ghostMaterials[+valid(raw)];
    ghost.traverse((o) => {
      if (o.isMesh) {
        o.material = mat;
        o.castShadow = false;
      }
    });
  }
  function spawn(k, s, x, z) {
    let g = new T.Group(),
      c = team[s],
      a = unitStats(sides[s], k);
    a[0] = label(sides[s], k);
    const mount = new T.Group();
    mount.add(g);
    // Three updates hidden descendants by default. A returning model is
    // always refreshed, even when its root transform hasn't changed.
    mount.updateMatrixWorld = updateVisibleMount;
    mount.position.y = elev(x, z);
    S.add(mount);
    g.position.set(x, 0, z);
    g.rotation.y = k === 18 ? shorePoint(x, z).angle : s ? Math.PI : 0;
    const shell = getModel(sides[s], k, c);
    const flightFrame = aircraft(k) ? new T.Group() : null;
    if (flightFrame) {
      g.add(flightFrame);
      flightFrame.add(shell);
    } else g.add(shell);
    const upper = shell.getObjectByName("upper");
    let shadow = new T.Mesh(plane, shade);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.045;
    shadow.scale.setScalar(
      human(k)
        ? 1.56
        : k === 3
          ? 10
          : k === 20
            ? 2.5
            : building(k)
              ? 7
              : naval(k)
                ? 5
                : 3.8,
    );
    g.add(shadow);
    let ring = new T.Mesh(ringShape, ringPaint);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;
    g.add(ring);
    ring.visible = false;
    ring.scale.setScalar(
      human(k)
        ? 0.79
        : [51, 52, 55, 56].includes(k)
          ? 2.24
          : k === 36 || k === 37 || k === 54
            ? 2.85
            : naval(k)
              ? 1.61
              : 1,
    );
    const size =
      k === 32
        ? 0.89
        : k === 40
          ? 0.57
          : k === 42
            ? 0.56
            : k === 41 || k === 38
              ? 0.47
              : human(k)
                ? field
                  ? 0.305
                  : 0.39
                : field && !building(k)
                  ? naval(k)
                    ? 0.69
                    : k === 28
                      ? 0.65
                      : 0.61
                  : building(k)
                    ? 1
                    : 0.79;
    g.scale.setScalar(size);
    if (!building(k)) a[4] *= 0.71;
    let u = {
      netId: ++nextNetId,
      flightFrame,
      fuel: flightFrame ? 1 : undefined,
      holdUntil: humanSeat(s) ? Infinity : undefined,
      fit: equipment(sides[s], k),
      skill: skillFor(sides[s], k),
      peerVision: s
        ? (v) => {
            if (lan?.host && humanSeat(s)) return views[s]?.(v.pos, 0, v);
            if (k !== 59 && !concealed(v, t)) return true;
            return (views[s] ??= viewOf(s))(v.pos, 0, v);
          }
        : null,
      createdAt: t,
      perk: doctrine(teams[s], k),
      size,
      k,
      s,
      g,
      a,
      ring,
      mount,
      shell,
      upper,
      motion: null,
      dust: 0,
      xp: 0,
      rank: 0,
      armor: equipment(sides[s], k)?.plate ?? armor[k] ?? 0,
      tracked:
        k === 0
          ? [2, 3, 6].includes(teams[s].style)
          : k === 6
            ? teams[s].style === 3
            : [5, 33, 58].includes(k),
      baseReach: a[5],
      h: a[3],
      cd: 0,
      pos: g.position,
      goal: null,
      target: null,
    };
    if (k === 28) {
      u.auto = true;
      u.cargo = u.value = 0;
      u.state = "准备开采";
    }
    u.ready = 0;
    units.push(u);
    return u;
  }
  let preferredDoor = null;
  const doorAt = (p, s) =>
    chooseDoor(
      p,
      s,
      free,
      obstacles,
      units,
      nodes,
      s ? doors[s] : preferredDoor,
    );
  const blocksTraffic = (p, r) =>
    units.some((u) => u.k === 8 && u.h > 0 && coversLane(u, p, r));
  function supplyTruck(refinery) {
    const { s, pos } = refinery;
    for (let i = 0; i < 100; i++) {
      const a = i * 2.4,
        r = 3.85 + i * 0.064;
      const { x, z } = i
        ? lane(refinery, r * Math.cos(a), r * Math.sin(a))
        : lane(refinery, 4.56);
      if (Math.abs(x) > X - 1 || z < 1 - Z || !dry(x, z, 1.3)) continue;
      const p = V(x, z);
      if (
        obstacles.some((o) => o.pos.distanceTo(p) < o.radius + 1) ||
        units.some((b) => !air(b.k) && b.pos.distanceTo(p) < radius(b.k) + 0.97)
      )
        continue;
      const u = spawn(28, s, x, z);
      u.g.rotation.y = refinery.g.rotation.y - Math.PI / 2;
      refinery.pendingTruck = false;
      return;
    }
    refinery.pendingTruck = true;
    refinery.retryAt = t + 1;
  }
  // Thumbnail previews and construction ghosts never call deploy.
  function deploy(k, s, x, z) {
    const door = k === 8 ? doorAt(V(x, z), s) : null;
    const b = spawn(k, s, x, z);
    if (k === 8) b.g.rotation.y = door ?? 0;
    if (allied(0, s) || fog.visible(b.pos)) assemble(b, t, fx);
    if (k === 8) supplyTruck(b);
    if (!duel && !s && [9, 10, 17, 18].includes(k))
      rally.seed(b, false, anchors[0]);
    return b;
  }
  let bases = starts.map(([x, z], s) => spawn(duel ? 3 : 32, s, x, z));
  // Opening HQ references stay stable for missions. In skirmishes each side
  // keeps playing from its next HQ, deployed structure or mobile base.
  if (guest) bases.forEach((b, i) => (b.netId = players[i].seat + 1));
  const anchors = bases.slice(),
    remaining = players.map(() => 1);
  const researched = players.map(() => false);
  const paths = teams.map(technology);
  function refreshAnchors() {
    remaining.fill(0);
    researched.fill(false);
    for (const u of units) {
      if (u.h <= 0 || (!building(u.k) && u.k !== 32)) continue;
      const s = u.s;
      if (u.k === 47) researched[s] = true;
      if (mission && u !== bases[s]) continue;
      if (!remaining[s] || (u.k === 3 && anchors[s].k !== 3)) anchors[s] = u;
      remaining[s]++;
    }
  }
  for (let [s, [x, z]] of starts.entries()) {
    if (duel) {
      const sign = players[s].start ? -1 : 1;
      detachment.forEach((k, i) =>
        spawn(
          k,
          s,
          x + sign * (5.1 + (i % 4) * 2.68),
          z + (Math.floor(i / 4) - 1.5) * 3.3,
        ),
      );
      continue;
    }
    if (mission && s === 0) {
      const teamList =
        mission.kind === "strike"
          ? [41, 41, 42, 39]
          : mission.kind === "hold"
            ? [33, 38, 38, 2]
            : [38, 14];
      teamList.forEach((k, i) => spawn(k, 0, x + 4 + i * 1.88, z + 7.9));
    }
  }

  const lighthouse = imported("beacon", 0x968672, gold);
  const freight = imported("containers", 0x71775c, gold);
  for (let [s, [a, b]] of worldStarts.entries()) {
    const side = s ? -1 : 1;
    const x = field ? a + side * 19 : side * -[19, 23, 30][zone],
      z = coast(x) - 1.1;
    const props = waterways
      ? []
      : [
          [lighthouse, x, z, 2.17],
          [freight, a + side * 10, b - 12, 2.41],
        ];
    for (let [model, x, z, r] of props) {
      if (
        Math.abs(x) > X - 2 ||
        z <= -Z + 1 ||
        z > coast(x) ||
        starts.some(([a, b]) => Math.hypot(a - x, b - z) < 10) ||
        obstacles.some((o) => o.pos.distanceTo(V(x, z)) < r + o.radius) ||
        (config.facilities || []).some(
          ([, a, b]) => Math.hypot(a - x, b - z) < 6,
        ) ||
        config.mines.some(([a, b]) => Math.hypot(a - x, b - z) < 6)
      )
        continue;
      const obj = model.clone();
      obj.position.set(x, elev(x, z), z);
      obj.rotation.y = side * 0.26;
      S.add(obj);
      obstacles.push({ pos: V(x, z), radius: r });
    }
  }
  function free(p, k = 14) {
    return (
      Math.abs(p.x) < X - 1 &&
      Math.abs(p.z) < Z - 1 &&
      canTravel(p.x, p.z, k) &&
      (air(k) || !blocked.has(Math.round(p.x) + Math.round(p.z) * stride))
    );
  }
  const civic = publicSites({
    scene: S,
    explored: rules.explored,
    config: duel ? { ...config, facilities: [] } : config,
    obstacles,
    V,
    elev,
    getModel,
    sides,
    team,
    allied,
    tip,
    spawn,
    units: () => units,
    free,
    credit: (s, v) => (delivered[s] += v),
  });
  const nodes = duel
    ? []
    : oreFields({
        scene: S,
        explored: rules.explored,
        oreRate: rules.oreRate,
        config,
        coast,
        waterways,
        elev,
        road: land.road,
        obstacles,
        V,
      });
  const army = () => units.filter((u) => !u.s && !building(u.k) && !u.inside),
    selected = () => army().filter((u) => u.ring.visible),
    dist = (a, b) => a.pos.distanceTo(b.pos),
    count = (k, s = 0) => units.filter((u) => u.s === s && u.k === k).length;
  const aviation = flightControl({
    units: () => units,
    nearby: (u) => nearbyUnits.around(u),
    allied,
    move,
    duel,
    width: X,
    tip,
  });
  const transports = (s) =>
    units.filter(
      (u) => u.s === s && u.k === 26 && u.h > 0 && !u.parked && !u.rtb,
    ).length;
  const income = () =>
    spectator
      ? 0
      : baseIncome + transports(0) * transitIncome + civic.income(0);
  const delivered = players.map(() => 0);
  let receipt = null;
  const mining = economy({
    nodes,
    allied,
    move,
    free,
    tip,
    units: () => units,
    time: () => t,
    known: (u, n) => (!u.s ? n.known : !humanSeat(u.s) || knownOre[u.s].has(n)),
    pay(s, value) {
      delivered[s] += value;
      if (s && humanSeat(s)) posts[s].money += value;
      if (s === 0) {
        money += value;
        receipt = { value, t };
        sound.call(28, "pay");
      }
    },
  });
  let plan = null,
    attack = false,
    tipUntil = 0,
    groups = {},
    tab = "sites",
    keys = {},
    pulse = null;
  const beep = (pitch) => sound.ui(pitch);
  $("mute").onclick = () => {
    sound.resume();
    const muted = sound.toggle();
    $("mute").textContent = muted ? "开启声音" : "静音";
    $("mute").setAttribute("aria-pressed", String(muted));
  };
  function tip(str) {
    $("tip").textContent = str;
    tipUntil = t + 4;
  }
  const thumbs = [],
    studio = new T.Scene(),
    cam = new T.OrthographicCamera(-3.4, 3.4, 2.1, -2.1, 0.1, 60);
  // Render clean transparent cutouts. A cool back light keeps weapons,
  // roof details and the unlit side of the hull legible at icon size.
  studio.add(new T.HemisphereLight(0xf5faff, 0xcbbda2, 2.35));
  const key = new T.DirectionalLight(0xffecd0, 3.15);
  key.position.set(4, 8, 6);
  const rim = new T.DirectionalLight(0xc2e4ff, 3.6);
  rim.position.set(-5, 4, -4);
  studio.add(key, rim);
  cam.position.set(7, 6, 9);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const portraitBounds = new T.Box3(),
    point = new T.Vector3(),
    transform = new T.Matrix4();
  R.setSize(224, 140);
  for (let k = 0; k < stats.length; k++) {
    if (!availableTo(sides[0], k)) continue;
    let u = spawn(k, 0, 0, 0);
    units.pop();
    u.g.scale.setScalar(1);
    S.remove(u.mount);
    studio.add(u.g);
    // Fit the visible geometry, ignoring the selection circle and shadow.
    u.g.rotation.y = 0;
    u.g.updateMatrixWorld(true);
    portraitBounds.makeEmpty();
    u.shell.traverseVisible((o) => {
      if (!o.isMesh) return;
      transform.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld);
      const vertices = o.geometry.attributes.position;
      for (let i = 0; i < vertices.count; i++)
        portraitBounds.expandByPoint(
          point.fromBufferAttribute(vertices, i).applyMatrix4(transform),
        );
    });
    const center = portraitBounds.getCenter(new T.Vector3());
    const span = portraitBounds.getSize(new T.Vector3());
    const half = Math.max(span.y * 0.547, span.x * 0.35, 0.1);
    cam.left = center.x - half * 1.6;
    cam.right = center.x + half * 1.6;
    cam.top = center.y + half;
    cam.bottom = center.y - half;
    cam.updateProjectionMatrix();
    R.render(studio, cam);
    thumbs[k] = R.domElement.toDataURL();
    studio.remove(u.g);
  }
  const deck = commandDeck($, sides[0], thumbs, stats);
  const missing = (k, s = 0) =>
    research(teams[s], k, requirements).filter(
      (id) => !units.some((u) => u.s === s && u.k === id && u.h > 0),
    );
  const needText = (k) => missing(k).map(unitName).join("、");

  function order(k) {
    if (!availableTo(sides[0], k)) return;
    if (duel || paused || end || spectator) return;
    if (missing(k).length) return tip("需要 " + needText(k));
    const line = lineFor[k],
      job = jobs[line],
      queue = queues[line];
    if (building(k) && job) {
      if (job.k !== k) return tip("这一栏已有施工项目");
      if (job.left > 0) {
        if (guest) return sendAction({ kind: "buy", k });
        job.hold = !job.hold;
        return;
      }
      rally.cancel();
      inspected = null;
      context.production();
      plan = k;
      preferredDoor = null;
      attack = false;
      if (k === 18) {
        const choices = units
          .filter((u) => !u.s && building(u.k) && u.k !== 20)
          .map((u) => shorePoint(u.pos.x, u.pos.z))
          .sort((a, b) => a.distance - b.distance);
        if (choices[0] && choices[0].distance < 60) {
          cx = choices[0].x;
          cz = choices[0].z;
        }
        zoom = 31;
        overview = null;
        view();
      }
      tip(
        k === 18
          ? "靠近己方海岸点击部署 · 右键取消预览"
          : k === 8
            ? "R 切换卸货口朝向 · 左键部署 · 右键收起"
            : "左键部署 · 右键收起预览",
      );
      return;
    }
    if (k === 42 && (count(42) || queue.some((q) => q.k === 42)))
      return tip("突击英雄已在场或正在训练");
    if (aircraft(k) && aviation.capacity(0, queue.length).full)
      return tip("机位已满 · 选中机场扩建或另建机场");
    if (money < stats[k][2]) return tip("资金不足");
    if (guest) {
      sendAction({ kind: "buy", k });
      beep(650);
      return;
    }
    if (building(k)) {
      const total = duration[k];
      money -= stats[k][2];
      jobs[line] = { k, left: total, total, hold: false };
      renderJob(line);
      beep(610);
      tip(unitName(k) + " 施工中 · 完成后点击部署");
      return;
    }
    money -= stats[k][2];
    const total = trainTime(k, sides[0]);
    queue.push({ k, total, remaining: total });
    beep(780);
  }
  function refund(line) {
    const job = jobs[line];
    if (!job || paused || end) return;
    if (guest) {
      if (plan === job.k) clear();
      return sendAction({ kind: "cancel", k: job.k });
    }
    money += stats[job.k][2];
    jobs[line] = null;
    if (plan === job.k) clear();
    tip("施工已取消 · 资金已退回");
  }
  const slots = {
    sites: ["construction", "job", "cancelBuild"],
    defense: ["fortification", "fortJob", "cancelFort"],
  };
  for (const [line, [, id, cancel]] of Object.entries(slots)) {
    $(cancel).onclick = () => refund(line);
    $(id).onclick = () => {
      if (jobs[line]) order(jobs[line].k);
    };
  }
  function renderJob(line) {
    const job = jobs[line],
      [row, id] = slots[line];
    $(row).hidden = !job;
    if (!job) {
      $(id).textContent = "";
      return;
    }
    let text =
      job.left <= 0
        ? "点击部署"
        : job.hold
          ? "继续"
          : "施工中 " + Math.floor(100 * (1 - job.left / job.total)) + "%";
    if (missing(job.k).length) text = "缺" + needText(job.k);
    $(id).title =
      job.left > 0 ? (job.hold ? "点击继续施工" : "点击暂停施工") : "点击部署";
    $(id).textContent = unitName(job.k) + " · " + text;
    $(id).style.setProperty("--done", (1 - job.left / job.total) * 100 + "%");
    $(id).classList.toggle("active", job.left === 0);
  }
  function panel(type) {
    deck.hide();
    tab = type;
    $("tech").textContent = {
      sites: "先展开基地 · 再建发电站",
      troops: "兵营训练 · Q 施放技能",
      fleet: "造船厂建造 · 沿海部署",
      flight: "机场生产 · 悬停查看前置",
      vehicles: "车辆厂生产 · 矿车自动往返",
      defense: "鼠标悬停查看前置设施",
    }[type];
    for (let id of Object.keys(sections))
      $(id).classList.toggle("active", id === tab);
    $("build").replaceChildren();
    for (let k of sections[type]) {
      if (!availableTo(sides[0], k)) continue;
      let sites = building(k);
      let a = stats[k],
        b = document.createElement("button");
      b.dataset.k = k;
      b.disabled = missing(k).length > 0;
      b.innerHTML =
        '<img src="' +
        thumbs[k] +
        '">' +
        '<span class="unitLabel">' +
        unitName(k) +
        "</span>" +
        "<b>" +
        a[2] +
        "</b><small></small>";
      b.onclick = (e) => {
        for (let n = 0; n < (!sites && e.shiftKey ? 5 : 1); n++) order(k);
      };
      const badge = document.createElement("span");
      badge.className = "pending";
      badge.hidden = true;
      b.insertBefore(badge, b.lastChild);
      if (!sites)
        b.oncontextmenu = (e) => {
          e.preventDefault();
          if (paused || end || spectator) return;
          const queue = queues[type];
          const i = queue.map((q) => q.k).lastIndexOf(k);
          if (i < 0) return;
          if (guest) return sendAction({ kind: "cancel", k });
          queue.splice(i, 1);
          money += stats[k][2];
        };
      if (sites) {
        b.oncontextmenu = (e) => {
          e.preventDefault();
          if (jobs[type]?.k === k) refund(type);
        };
      }
      deck.attach(b, k, missing);
      $("build").append(b);
    }
  }
  for (let type of Object.keys(sections))
    $(type).onclick = () => {
      panel(type);
      context.production();
    };
  let locatedSite = null;
  for (const [type, k] of Object.entries({
    troops: 17,
    vehicles: 9,
    flight: 10,
    fleet: 18,
  })) {
    const button = $(type);
    button.title = "双击定位" + unitName(k) + " · 多座时轮换";
    let index = 0;
    button.ondblclick = () => {
      const sites = units.filter(
        (u) => !u.s && u.k === k && u.h > 0 && !u.assembly,
      );
      if (!sites.length) return tip("尚未建成" + unitName(k));
      index %= sites.length;
      const u = sites[index++];
      cx = u.pos.x;
      cz = u.pos.z;
      zoom = Math.min(zoom, 39);
      overview = null;
      view();
      locatedSite = { building: u, until: t + 1.8 };
      tip(unitName(k) + "  " + index + " / " + sites.length);
    };
  }
  panel("sites");
  const built = new Set();
  const blocked = district
    ? {
        has: (id) => district.blocks(id) || built.has(id),
        add: (id) => built.add(id),
        clear: () => built.clear(),
      }
    : built;
  const pathTo = navigatorFor(X, Z, coast, blocked, stride, waterways);
  function rebuild() {
    pathTo.invalidate();
    blocked.clear();
    for (let o of [...obstacles, ...units.filter((u) => building(u.k))]) {
      let r = o.radius || radius(o.k);
      for (let x = Math.floor(o.pos.x - r); x <= o.pos.x + r; x++)
        for (let z = Math.floor(o.pos.z - r); z <= o.pos.z + r; z++)
          if (Math.hypot(x - o.pos.x, z - o.pos.z) < r)
            blocked.add(x + z * stride);
    }
    // A remote construction must not force every convoy to replan.
    // Check the remaining segments, including the interiors of coarse edges.
    for (const u of units)
      if (u.path?.length && !air(u.k)) {
        let a = u.pos;
        for (const b of u.path) {
          const dx = b.x - a.x,
            dz = b.z - a.z,
            n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)));
          for (let j = 1; j <= n; j++)
            if (
              blocked.has(
                Math.round(a.x + (dx * j) / n) +
                  stride * Math.round(a.z + (dz * j) / n),
              )
            ) {
              u.path = null;
              break;
            }
          if (!u.path) break;
          a = b;
        }
      }
  }
  rebuild();
  if (!duel && !guest)
    deployEscorts(startingCount(rules, config), {
      starts,
      spawn,
      units,
      free,
      nodes,
      obstacles,
      small: !field,
      V,
    });
  function move(u, v, dt) {
    if (v) (u.orderEnd ??= new T.Vector3()).copy(v);
    else u.orderEnd = null;
    if (fixedWing(u.k)) {
      const speed = transit(X, u, v ? u.pos.distanceTo(v) : 0, t);
      fly(
        u,
        v,
        dt,
        t,
        X,
        Z,
        u.a[4] *
          speed *
          (u.fastUntil > t ? 1.35 : 1) *
          (extra(u, t) === "m" ? 1.28 : 1),
      );
      return;
    }
    if (u.retry > t && !u.path) return;

    const sailing = naval(u.k);
    if (sailing) seaCourse(u, v, t, pathTo);
    else {
      if (!u.path || u.lastGoal.distanceToSquared(v) > 2.56) {
        u.path = pathTo(u, v);
        u.lastGoal = v.clone();
      }
      while (u.path.length && u.path[0].distanceToSquared(u.pos) < 0.42 ** 2)
        u.path.shift();
    }
    if (!u.path.length) {
      if (v === u.goal) u.goal = null;
      if (v === u.anchor) u.anchor = null;
      u.path = null;
      u.retry = t + 0.55;
      return;
    }
    let dir = u.path[0].clone().sub(u.pos),
      angle = Math.atan2(-dir.z, dir.x) - u.g.rotation.y;
    const length = dir.length();
    // Long routes use travel speed outside contact, including automated sorties.
    // Use remaining path length so a long detour around a fjord also benefits.
    const speed = transit(
      X,
      u,
      Math.max(u.pos.distanceTo(v), air(u.k) ? 0 : u.path.length),
      t,
    );
    const cruise =
      u.a[4] *
      (submerged(u) ? 0.78 : 1) *
      (extra(u, t) === "m" ? 1.28 : 1) *
      land.motion(u, dir, length) *
      (u.fastUntil > t ? 1.35 : 1) *
      (u.k === 5 && u.actionUntil > t ? 0.7 : 1) *
      speed;
    if (sailing) {
      steerShip(u, dt, t, cruise, pathTo.clearSea);
      return;
    }
    u.g.rotation.y +=
      Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 12);
    u.lastMoved = t;
    u.stepLength = Math.min(length, dt * cruise);
    u.pos.addScaledVector(dir.normalize(), u.stepLength);
  }
  // Both sides use the same facility gate and the same terrain checks.
  function produce(k, s) {
    if (!availableTo(sides[s], k)) return false;
    if (k === 42 && units.some((u) => u.k === 42 && u.s === s && u.h > 0))
      return false;
    let site =
      (!s && rally.site(requirements[k][0])) ||
      (humanSeat(s) &&
        units.find(
          (b) =>
            b.h > 0 && b.s === s && b.k === requirements[k][0] && b.preferred,
        )) ||
      units.find((u) => u.h > 0 && u.s === s && u.k === requirements[k][0]);
    if (!site || missing(k, s).length) return false;
    if (aircraft(k)) {
      if (aviation.capacity(s).full) return false;
      const slot = aviation.vacancy(s, site);
      if (!slot) return false;
      site = slot.base;
      const plane = spawn(k, s, site.pos.x, site.pos.z);
      aviation.commission(plane, slot);
      if (k === 53 && s && !humanSeat(s)) {
        const dock = units.find((v) => v.s === s && v.k === 18 && v.h > 0);
        if (dock) plane.goal = dock.pos.clone();
      }
      if ((!s || humanSeat(s)) && site.manualRally) rally.send(site, plane);
      if ((k === 49 || k === 48) && s && !humanSeat(s) && destinations[s])
        plane.goal = site.pos.clone().lerp(destinations[s].pos, 0.48);
      return true;
    }
    for (let i = 0; i < 90; i++) {
      let a = i * 2.4,
        r = 4 + i * 0.09;
      let x = Math.round(site.pos.x + (s ? -1 : 1) * r * Math.cos(a)),
        z = Math.round(site.pos.z + (naval(k) ? 4 + (i % 4) : r * Math.sin(a)));
      if (naval(k) && waterways) {
        x = Math.round(
          site.pos.x + r * Math.sin(site.g.rotation.y + ((i % 7) - 3) * 0.23),
        );
        z = Math.round(
          site.pos.z + r * Math.cos(site.g.rotation.y + ((i % 7) - 3) * 0.23),
        );
      }
      let p = V(x, z);
      if (
        Math.abs(x) >= X ||
        Math.abs(z) >= Z ||
        !canTravel(x, z, k) ||
        blocked.has(x + z * stride) ||
        units.some((u) => u.pos.distanceTo(p) < 1.75)
      )
        continue;
      let u = spawn(k, s, x, z);
      if (human(k)) u.salute = t;
      if (!s || humanSeat(s)) rally.send(site, u);
      else if (
        !mission &&
        k !== 28 &&
        k !== 26 &&
        !naval(k) &&
        destinations[s]
      ) {
        // Clear factory exits and form a loose screen on the threatened side.
        const home = anchors[s].pos;
        const axis = destinations[s].pos.clone().sub(home).normalize();
        for (let j = 0; j < 32; j++) {
          const flank = ((j * 7 + units.length) % 21) - 10;
          const guard = home.clone().addScaledVector(axis, 10 + (j % 7));
          guard.x -= axis.z * flank;
          guard.z += axis.x * flank;
          if (
            !free(guard, k) ||
            blocksTraffic(guard, 1.3) ||
            units.some(
              (v) =>
                v.pos.distanceTo(guard) < 2 || v.goal?.distanceTo(guard) < 2,
            )
          )
            continue;
          u.goal = guard;
          u.advance = true;
          break;
        }
      }
      return true;
    }
    return false;
  }
  function canExpand(u) {
    const p = u.pos;
    return (
      u.k === 32 &&
      u.h > 0 &&
      Math.abs(p.x) < X - 4 &&
      Math.abs(p.z) < Z - 4 &&
      dry(p.x, p.z, 4) &&
      !blocksTraffic(p, 3.55) &&
      !waterways?.deck(p.x, p.z) &&
      nodes.every((n) => n.distance(p) > 4.1) &&
      obstacles.every((o) => o.pos.distanceTo(p) > o.radius + 3.55) &&
      units.every(
        (v) => v === u || air(v.k) || v.pos.distanceTo(p) > radius(v.k) + 3.5,
      )
    );
  }
  function expand(u) {
    if (guest) return sendAction({ kind: "expand", id: u.netId });
    if (!canExpand(u)) {
      if (!u.s) tip("展开空间不足 · 请移至开阔陆地，避开部队和矿区");
      return false;
    }
    return unfold(u);
  }
  function unfold(u) {
    const oldHealth = u.h / u.a[3],
      next = spawn(3, u.s, u.pos.x, u.pos.z);
    const rig = u.shell;
    rig.rotation.y = u.g.rotation.y - next.g.rotation.y;
    rig.scale.setScalar(u.size);
    units.pop();
    S.remove(u.mount);
    Object.assign(u, next, {
      netId: u.netId,
      h: Math.ceil(next.h * oldHealth),
      path: null,
      anchor: null,
    });
    if (allied(0, u.s) || fog.visible(u.pos)) assemble(u, t, fx, rig);
    rebuild();
    if (!u.s) {
      clear();
      panel("sites");
      beep(820);
      rally.seed(u, true);
      tip("基地已展开 · 先建发电站，再建精炼厂获得矿车");
    }
    return true;
  }
  const rally = rallyOrders({
    units: () => units,
    free,
    tip,
    beep,
    project,
    config,
    V,
    fog,
    onSet(b, p) {
      if (guest)
        sendAction({
          kind: "rally",
          id: b.netId,
          site: civic.all.indexOf(b),
          x: p.x,
          z: p.z,
        });
    },
    marker: (p) => {
      pulse = { p, time: t, color: "#86fcb4" };
    },
  });
  const nearHouse = (u) =>
    human(u.k) &&
    (district?.overlaps(u.pos.x, u.pos.z, 2) ||
      shelters.some((o) => o.pos.distanceToSquared(u.pos) < 23.04));
  const coverFor = (u) => land.protection(u, nearHouse(u));
  const bunkers = garrisons({
    coverFor,
    houses: lan ? [] : shelters,
    scene: S,
    fog,
    elev,
    free,
    move,
    fx,
    tip,
    project,
    allied,
    units: () => units,
    bases: anchors,
    team,
    colors,
    sides,
    config,
    select,
    button: $("evacuate"),
  });
  const healthHistory = new WeakMap();
  let replyUntil = 0,
    priority = 0,
    lastVoice = -1000,
    lastBase = 0,
    lastContact = 0,
    nextDistress = 0,
    lastReady = -20;
  function speak(group, action, rank = 1) {
    const now = performance.now();
    if (
      (now < replyUntil && rank < priority) ||
      (rank === priority && now - lastVoice < 360)
    )
      return;
    if (
      (action === "move" || action === "attack") &&
      group.some((u) => u.combatUntil > t)
    ) {
      action = action === "move" ? "evade" : "returnFire";
    }
    const voice = sound.acknowledge(group, action);
    if (!voice) return;
    priority = rank;
    lastVoice = now;
    $("reply").textContent =
      "◖ " +
      (voice[0] < 0 ? "指挥部" : unitName(voice[0])) +
      "　" +
      (action === "guard" &&
      group.every((v) => fixedWing(v.k) && !v.parked && !v.rtb)
        ? "巡航空域"
        : voice[1]);
    replyUntil = now + Math.max(1160, voice[2] * 1000 + 180);
    return true;
  }
  // Observe local health after simulation or LAN replication. This does not
  // influence combat or reveal the position of an unseen attacker.
  function checkRadio(u) {
    if (u.s || u.h <= 0 || building(u.k) || u.inside || end || paused) return;
    const prev = u.radioHealth ?? u.a[3];
    u.radioHealth = u.h;
    if (u.h >= prev) return;
    // Authoritative movement uses impact time, never the local UI frame.
    if (guest || (duel && !duel.host)) u.combatUntil = t + 6;
    const critical = u.h <= u.a[3] * 0.32 && prev > u.a[3] * 0.32;
    if (u.nextReport > t || t < nextDistress || performance.now() < replyUntil)
      return;
    if (speak([u], critical ? "critical" : "hit", 1)) {
      u.nextReport = t + 18;
      nextDistress = t + 6;
    }
  }
  const schedule = [
    [9, 12, 0, 9],
    [17, 8, 0, -9],
    [23, 17, 8, -7],
    [31, 9, 9, 2],
    [waterways ? 39 : 50, 18, 0, 0],
    [41, 10, 0, -17],
    [59, 19, 8, -15],
    [67, 21, -8, 7],
    [75, 22, -8, -8],
    [83, 13, -13, 4],
    [103, 44, 12, 9],
    [120, 59, 0, 0],
    [124, 47, -13, -9],
    [149, 45, -6, 14],
    [186, 46, 16, -5],
  ];
  const opponents = bases.slice(1).map((base, i) => ({
    s: i + 1,
    base,
    side: sides[i + 1],
    buildAt: 0,
    retryBuild: new Map(),
    difficulty: players[i + 1].difficulty,
    // Independent training and sortie clocks are initialised by the commander.
  }));
  const hostiles = opponents.filter((b) => !allied(0, b.s)),
    friends = opponents.filter((b) => allied(0, b.s));
  let spectator = false;
  const destinations = Array(players.length);
  const commander = commandAI({
    funds: rules.funds,
    teams,
    units: () => units,
    allied,
    missing,
    produce,
    stats,
    delivered,
    mission,
    sites: civic.all,
    free,
    waterways,
    pathTo,
  });
  opponents.forEach(commander.start);
  function objective(u) {
    const dest = u.task;
    if (!dest || (dest.type && u.pos.distanceTo(dest.pos) < 5)) return null;
    if (naval(u.k)) {
      if (waterways) {
        const p = shorePoint(dest.pos.x, dest.pos.z);
        return p.distance < 90
          ? V(p.x + 2.8 * Math.sin(p.angle), p.z + 2.8 * Math.cos(p.angle))
          : null;
      }
      return V(dest.pos.x, Math.min(Z - 1, coast(dest.pos.x) + 4));
    }
    return dest.pos;
  }
  function manage(bot) {
    const { s, difficulty } = bot;
    const base = (bot.base = anchors[s]);
    if (base.h <= 0) return;
    if (base.k === 32) {
      if (t >= 2 + s * 0.55) expand(base);
      return;
    }
    if (!destinations[s] || destinations[s].h <= 0) {
      let best = Infinity;
      destinations[s] = null;
      for (let b of anchors)
        if (b.h > 0 && !allied(s, b.s) && dist(b, base) < best) {
          best = dist(b, base);
          destinations[s] = b;
        }
    }
    // Retry unbuilt or destroyed prerequisites. An inland dock cannot block
    // radar or the barracks, and a failed placement never spends money.
    if (t < bot.thinkAt) return;
    // A low-cash start can otherwise spend every delivery on another
    // structure before ever assembling an attack group.
    const saveForSquad =
      !mission && difficulty > 0 && rules.funds < 6000 && bot.trained < 9;
    const due = schedule.find(
      ([at, k]) =>
        t >= at * (mission ? 1 : drills[difficulty].pace) + (s - 1) * 1.2 &&
        (!saveForSquad || ![10, 13, 21, 22, 19].includes(k)) &&
        (mission ||
          !difficulty ||
          ![10, 18, 21, 22].includes(k) ||
          (k === 18 && waterways) ||
          (bot.trained >= 4 &&
            (k !== 18 ||
              // Reserve a dock before the air force can absorb every delivery on a coast.
              (rules.funds >= 6000 &&
                shorePoint(base.pos.x, base.pos.z).distance <= 20) ||
              bot.funds > stats[k][2] + 1250))) &&
        (k < 44 || (bot.trained >= 9 && bot.funds > stats[k][2] + 1850)) &&
        (k !== 59 ||
          (!mission && shorePoint(base.pos.x, base.pos.z).distance < 24)) &&
        !(bot.retryBuild.get(k) > t) &&
        !units.some((u) => u.h > 0 && u.s === s && u.k === k) &&
        !missing(k, s).length,
    );
    commander.plan(bot, t, destinations[s], due ? stats[due[1]][2] : 0);
    if (
      !due &&
      !mission &&
      difficulty === 2 &&
      bot.funds > 3300 &&
      aviation.capacity(s).full
    ) {
      const airfield = units.find(
        (u) => u.s === s && expansion(u) && !u.apronUntil,
      );
      if (airfield) bot.funds -= extend(airfield, t, bot.funds);
    }
    if (due && t >= bot.buildAt) {
      const [, kind, dx, dz] = due;
      if (bot.funds < stats[kind][2]) return;
      bot.retryBuild.set(kind, t + (kind === 18 ? 60 : 6));
      for (let i = 0; i < 205; i++) {
        const phase = Math.floor(t / 5) * 0.61;
        let x = base.pos.x + dx,
          z = base.pos.z + dz;
        if (i) {
          const r = 6.4 + i * 0.052;
          x = base.pos.x + Math.cos(i * 2.4 + phase) * r;
          z = base.pos.z + Math.sin(i * 2.4 + phase) * r;
        }
        if (kind === 59) {
          const sea = shorePoint(base.pos.x, base.pos.z);
          if (shorePoint(x, z).distance > Math.max(9, sea.distance - 4))
            continue;
        }
        if (kind === 18) {
          const shore = shorePoint(x, z);
          if (shore.distance > 20) continue;
          x = shore.x;
          z = shore.z;
        }
        const p = V(x, z);
        if (
          Math.abs(x) > X - 3 ||
          Math.abs(z) > Z - 3 ||
          (kind !== 18 && !dry(x, z, 3)) ||
          waterways?.deck(x, z) ||
          blocksTraffic(p, radius(kind)) ||
          (kind === 8 && doorAt(p, s) === null) ||
          obstacles.some(
            (o) => o.pos.distanceTo(p) < o.radius + radius(kind),
          ) ||
          nodes.some((n) => n.distance(p) < radius(kind) + 0.6) ||
          units.some(
            (v) =>
              !air(v.k) &&
              v.pos.distanceTo(p) <
                radius(kind) + radius(v.k) + (building(v.k) ? 1 : 0),
          )
        )
          continue;
        commander.charge(bot, kind);
        bot.buildAt =
          t +
          (duration[kind] / productionRate(count(12, s))) *
            (mission ? 1 : drills[difficulty].pace);
        deploy(kind, s, x, z);
        rebuild();
        break;
      }
    }
  }
  function updateVisibleMount() {
    if (this.visible) T.Object3D.prototype.updateMatrixWorld.call(this, true);
  }
  const poseFrustum = new T.Frustum(),
    poseProjection = new T.Matrix4();
  const poseSphere = new T.Sphere(new T.Vector3(), 5);
  function needsPose(u) {
    if (units.length < 512 || air(u.k) || naval(u.k) || building(u.k))
      return true;
    if (field && zoom >= 155 && units.length >= 1024) return false;
    if (u.compactPose && zoom > 60) return false;
    poseSphere.center.set(u.pos.x, u.mount.position.y + 1, u.pos.z);
    return poseFrustum.intersectsSphere(poseSphere);
  }
  function inView(p) {
    return (
      (p.x - cx) ** 2 + (p.z - cz) ** 2 <
      (Math.max(zoom, (zoom * H) / W) * 1.42 + 12) ** 2
    );
  }
  const tech = (u) => (researched[u.s] ? benefit(teams[u.s], u.k) : 1);
  function terrainDamage(u, target, damage) {
    return damage < 0
      ? damage
      : damage * coverFor(target) * land.advantage(u, target);
  }
  function weaponDamage(u, target) {
    return terrainDamage(u, target, power(u, target, t, sides[u.s], tech(u)));
  }
  const combat = combatThread({
    map: config,
    sides,
    allied,
    tech,
    V,
    objective,
    free,
    remote: players.reduce(
      (mask, _, s) => (lan?.host && humanSeat(s) ? mask | (1 << s) : mask),
      0,
    ),
    visible: (s, v) => (views[s] ??= viewOf(s))(v.pos, 0, v),
  });
  const fighters = [];
  let posePhase = 0;
  function tick(dt, done) {
    t += dt;
    fx.step(dt);
    refreshAnchors();
    if (!duel) for (let bot of opponents) if (!humanSeat(bot.s)) manage(bot);
    advanceProduction(
      posts[0],
      0,
      dt,
      count(12),
      missing,
      produce,
      (k, site) => {
        beep(site ? 970 : 940);
        tip(unitName(k) + (site ? " 已就绪 · 点击部署" : " 已就绪"));
        if (!site && t - lastReady > 15) {
          lastReady = t;
          speak([{ k }], "ready", 0);
        }
      },
    );
    for (let s = 1; s < players.length; s++) views[s] = null;
    if (lan)
      for (let s = 1; s < players.length; s++)
        if (humanSeat(s) && remaining[s]) {
          views[s] = viewOf(s);
          posts[s].money +=
            (baseIncome + transports(s) * transitIncome + civic.income(s)) * dt;
          advanceProduction(posts[s], s, dt, count(12, s), missing, produce);
        }
    for (let n of nodes) {
      const seen =
        fog.visible(n.pos) ||
        (fog.visible(n.pos, 10) && n.cells.some((c) => fog.visible(c.pos)));
      if (seen) n.known = true;
      n.mesh.visible = n.known;
      n.regenerate(t, dt);
      if (seen && n.dirty) n.update();
      if (seen && n.growth && zoom < 95 && !(n.glintAt > t)) {
        n.glintAt = t + 0.36;
        for (const c of n.growing)
          if (fog.visible(c.pos) && inView(c.pos)) fx.glint(c, n.color);
      }
    }
    money += income() * dt;
    fog.update(units, t);
    if (!duel) civic.step(dt, t, fog, anchors);
    bunkers.step(t);
    nearbyUnits.index(
      bunkers.active.size ? units.concat(bunkers.postList()) : units,
    );
    bunkers.fire(dt, nearbyUnits, t);
    fighters.length = 0;
    for (let u of units) {
      if (u.h <= 0) continue;
      if (u.repairUntil) serviceStep(u, t, dt);
      if (u.descending || u.inside) continue;
      if (u.entering) {
        bunkers.walkIn(u, t, dt);
        continue;
      }
      if (u.assembly) u.assembly(t, u.g.visible && zoom < 155 && inView(u.pos));
      if (
        u.response &&
        !air(u.k) &&
        !u.a[6] &&
        !building(u.k) &&
        !u.goal &&
        !u.rtb &&
        !u.parked &&
        (u.k !== 28 || (!u.auto && !u.returning && !u.lockedToBay))
      ) {
        const { dest } = respond(
          u,
          { dest: null, target: null },
          t,
          free,
          coast,
          waterways,
        );
        if (dest) {
          move(u, dest, dt);
          continue;
        }
      }
      if (u.k === 32) {
        if (u.goal) move(u, u.goal, dt);
        continue;
      }
      if (aviation.step(u, dt, t)) continue;
      if (u.response && air(u.k) && !u.a[6] && !u.goal && !u.feeding) {
        const { dest } = respond(
          u,
          { dest: null, target: null },
          t,
          free,
          coast,
          waterways,
        );
        if (dest) {
          u.orbit = null;
          move(u, dest, dt);
          continue;
        }
      }
      if (u.pendingTruck && t >= u.retryAt) supplyTruck(u);
      u.dust -= dt;
      if (
        u.g.visible &&
        !submerged(u) &&
        !human(u.k) &&
        !building(u.k) &&
        u.h < u.a[3] * 0.38 &&
        u.dust <= 0
      ) {
        u.dust = 0.23;
        if (u.h < u.a[3] * 0.22 && (!u.lastBurn || t - u.lastBurn > 1.1)) {
          fx.burn(above(u.pos).add(new T.Vector3(0, 0.52, 0)), 0.64, 1.55);
          u.lastBurn = t;
        }
        let p = u.pos.clone();
        p.y += elev(p.x, p.z);
        p.y += air(u.k) ? 1.8 : 1;
        fx.puff(p, 1.1, 0x383636);
      }
      if (u.k === 28) {
        if (u.toRally && !u.goal) {
          u.toRally = false;
          u.auto = true;
        }
        const old = u.cargo;
        mining.step(u, dt);
        if (
          u.cargo > old &&
          u.g.visible &&
          zoom < 105 &&
          inView(u.pos) &&
          !(u.scoopAt > t)
        ) {
          u.scoopAt = t + 0.085;
          fx.gather(u, above(u.pos));
        }
        if (u.g.visible && u.cargo > old && (!u.grinding || u.grinding < t)) {
          u.grinding = t + 0.71;
          sound.event("load", above(u.pos), C, 0.6, u.deposit.rate);
        }
        continue;
      }
      if (u.k >= 29 && u.k <= 31) {
        if (u.goal) move(u, u.goal, dt);
        else if (u.s && objective(u)) move(u, objective(u), dt);
        if (u.s && !humanSeat(u.s) && u.ready <= t) mining.cast(u);
        continue;
      }
      if (u.k === 26 || u.k === 48 || u.k === 49) {
        if (
          u.s &&
          !humanSeat(u.s) &&
          !u.goal &&
          u.ready <= t &&
          (u.k !== 48 || u.feeding)
        )
          mining.cast(u);
        move(u, u.goal, dt);
        continue;
      }
      if (!u.a[6]) {
        if (fixedWing(u.k)) move(u, u.goal, dt);
        continue;
      }
      if (
        !duel &&
        u.s &&
        !humanSeat(u.s) &&
        skills[u.k] &&
        u.k !== 28 &&
        automatic(u, t)
      )
        mining.cast(u);
      if (
        u.k === 14 &&
        u.braced &&
        (t >= u.actionUntil || u.goal || u.target)
      ) {
        u.braced = false;
        u.actionUntil = 0;
      }

      u.cd = Math.max(-dt, u.cd - dt);
      if (u.fit || u.k === paths[u.s].favored)
        u.a[5] = weaponReach(
          u,
          t,
          u.k === paths[u.s].favored && researched[u.s] ? 2 : 0,
        );
      fighters.push(u);
    }
    if (
      done &&
      combat.dispatch(
        bunkers.active.size ? units.concat(bunkers.postList()) : units,
        fighters,
        t,
        (read) => {
          finishTick(dt, read);
          done();
        },
      )
    )
      return;
    finishTick(dt, null);
    done?.();
  }

  function finishTick(dt, read) {
    posePhase++;
    if (units.length >= 512)
      poseFrustum.setFromProjectionMatrix(
        poseProjection.multiplyMatrices(
          C.projectionMatrix,
          C.matrixWorldInverse,
        ),
      );
    for (const u of fighters) {
      if (u.h <= 0 || u.inside || u.entering || u.parked || u.rtb) continue;
      const repair = u.a[6] < 0;
      const order = read?.(u, t);
      const { dest, target } =
        order ??
        respond(
          u,
          acquire(
            u,
            nearbyUnits,
            allied,
            objective,
            t,
            coast,
            waterways,
            units.length >= 256,
          ),
          t,
          free,
          coast,
          waterways,
        );
      if (fixedWing(u.k))
        move(u, u.stationary ? null : dest || target?.pos, dt);
      else if (dest && !building(u.k) && !u.braced) move(u, dest, dt);
      if (u.k === 52 && target && !dest) {
        turnHull(
          u,
          Math.atan2(u.pos.z - target.pos.z, target.pos.x - u.pos.x) -
            u.g.rotation.y,
          dt,
        );
      }
      if ((human(u.k) || [40, 43, 53].includes(u.k)) && target && !dest) {
        const delta =
          Math.atan2(u.pos.z - target.pos.z, target.pos.x - u.pos.x) -
          u.g.rotation.y;
        u.g.rotation.y +=
          Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 5);
      }
      if ((u.k === 23 || u.k === 24 || isDestroyer(u.k)) && target) {
        const gun = u.shell.getObjectByName("bowGun");
        const local = u.shell.worldToLocal(target.pos.clone());
        if (gun)
          gun.rotation.y = Math.atan2(
            gun.position.z - local.z,
            local.x - gun.position.x,
          );
      }
      if (u.sortie) updateWing(u, t, fx);
      if (
        u.k === 36 &&
        !u.fit?.heloDeck &&
        !aimBatteries(u, target, dt, !!dest)
      )
        continue;
      if (u.upper) {
        let desired = target
          ? Math.atan2(u.pos.z - target.pos.z, target.pos.x - u.pos.x) -
            u.g.rotation.y
          : 0;
        let delta = desired - u.upper.rotation.y;
        u.upper.rotation.y +=
          Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 18);
      }
      // A carrier may defend itself during a sortie. This never changes its
      // order, sends the air wing after an aircraft or pulls it off station.
      const sam = u.fit?.samDeck;
      if (sam && !(u.samReady > t)) {
        const threat = deckThreat(u, nearbyUnits.around(u), allied);
        if (threat) {
          u.samReady = t + sam.cycle * reload(u, t);
          u.combatUntil = Math.max(u.combatUntil || 0, t + 5);
          u.revealedUntil = t + 2;
          session?.shot(u, threat);
          fx.launch(u, threat, (weaponDamage(u, threat) * sam.power) / u.a[6]);
        }
      }
      // A gun can cover the interval between salvos. Share the same
      // legal target and keep the ASW and gun fire-control paths separate.
      const gun = u.fit?.systems?.gun;
      if (
        gun &&
        target &&
        !torpedoShot(u, target) &&
        !(u.gunReady > t) &&
        u.pos.distanceToSquared(target.pos) <= gun.range ** 2 &&
        (!air(target.k) || u.k === 55)
      ) {
        u.gunReady = t + gun.cycle * reload(u, t);
        u.combatUntil = Math.max(u.combatUntil || 0, t + 5);
        u.revealedUntil = t + 2;
        session?.shot(u, target, true);
        secondaryGun(
          u,
          target,
          (weaponDamage(u, target) * gun.power) / u.a[6],
          fx,
        );
      }
      const shot = order
        ? order.shot
        : primary(u, target, t, sides[u.s], tech(u));
      if (shot && (!fixedWing(u.k) || forwardShot(u, target))) {
        if (!repair && target === bases[0] && t > lastBase) {
          lastBase = t + 23;
          speak([], "base", 4);
        } else if (
          !repair &&
          !u.s &&
          u.g.visible &&
          target.g.visible &&
          t > lastContact
        ) {
          lastContact = t + 40;
          speak(building(u.k) ? [] : [u], "contact", 0);
        }
        if (shot.aswReady) u.aswReady = shot.aswReady;
        else u.cd = shot.cd;
        const damage = terrainDamage(u, target, shot.damage);
        if (!repair) {
          u.combatUntil = Math.max(u.combatUntil ?? 0, t + 5);
          u.revealedUntil = t + (u.k === 52 ? 3 : 2);
          session?.shot(u, target);
        }
        if (u.k === 50) {
          if (u.s && !humanSeat(u.s) && u.ready <= t && !(u.actionUntil > t))
            mining.cast(u);
          u.salvoAt = u.actionUntil > t ? t : 0;
          u.actionUntil = 0;
          bombRun(u, target, fx, (p, scale, hit) =>
            blast(
              u,
              p,
              scale,
              bunkers.active.size ? units.concat(bunkers.postList()) : units,
              allied,
              weaponDamage,
              hit,
            ),
          );
          if (--u.payload === 0) recall(u);
        } else if (torpedoShot(u, target))
          launchTorpedoes(u, target, damage, fx);
        else if (u.k === 37 || u.fit?.heloDeck) scramble(u, target, damage, t);
        else if (u.k === 36) salvo(u, target, damage, fx);
        else if (isDestroyer(u.k)) missileVolley(u, target, damage, t, fx);
        else {
          fx.launch(u, target, damage);
          if (repair && u.fit?.places > 1) {
            for (const ally of casualties(
              u,
              nearbyUnits.around(u),
              allied,
              u.a[5],
              u.fit.places - 1,
              target,
            ))
              fx.launch(u, ally, damage);
          }
        }
      }
    }
    refreshAnchors();
    if (!remaining[0] && !spectator) {
      spectator = true;
      clear();
      for (const q of Object.values(queues)) q.length = 0;
      jobs.sites = jobs.defense = null;
      for (let u of units)
        if (u.s === 0 && u !== bases[0]) {
          u.h = 0;
          u.g.visible = false;
        }

      const friend = friends.find((bot) => remaining[bot.s]);
      if (friend) {
        cx = anchors[friend.s].pos.x;
        cz = anchors[friend.s].pos.z;
        zoom = 31;
      }
    }
    for (let bot of opponents)
      if (!remaining[bot.s] && !bot.eliminated) {
        bot.eliminated = true;
        tip(teams[bot.s].name + " 已退出战斗");
        for (let u of units)
          if (u.s === bot.s && u !== bot.base) {
            u.h = 0;
            u.g.visible = false;
          }
      }
    for (let u of units)
      if (u.h <= 0) {
        if (u.k === 28) mining.stop(u);
        if (!u.sold) session?.loss?.(u);
        S.remove(u.mount);
        if (!u.sold && u.g.visible && zoom < 390 && inView(u.pos)) {
          fx.lost(u, above(u.pos));
        }
      } else if (
        !u.descending &&
        u.g.visible &&
        zoom < 390 &&
        inView(u.pos) &&
        needsPose(u)
      ) {
        // Subpixel limbs and wheel poses need fewer samples in a dense view.
        // Hull, turret and actual movement still update every step.
        const skip =
          units.length >= 512 &&
          !air(u.k) &&
          !naval(u.k) &&
          !building(u.k) &&
          !u.ring.visible
            ? zoom >= 100
              ? 4
              : zoom >= 60
                ? 3
                : zoom >= 38
                  ? 2
                  : 1
            : 1;
        const elapsed = (u.poseElapsed || 0) + dt;
        if (skip === 1 || (posePhase + u.netId) % skip === 0) {
          animation.animate(
            u,
            t,
            elapsed,
            zoom < 115,
            (u.poseDistance || 0) + (u.lastMoved === t ? u.stepLength : 0),
          );
          u.poseElapsed = u.poseDistance = 0;
        } else {
          u.poseElapsed = elapsed;
          if (u.lastMoved === t)
            u.poseDistance = (u.poseDistance || 0) + u.stepLength;
        }
      }
    let changed = units.some((u) => u.h <= 0 && building(u.k));
    units = units.filter((u) => u.h > 0);
    if (changed) rebuild();
    traffic.clear();
    for (const u of units) {
      // An unloading truck still occupies space, but must stay on its pad.
      const body = !building(u.k) && !u.inside && !u.parked;
      u.collides = body && !u.descending && !u.lockedToBay;
      if (body)
        traffic.insert(
          u,
          naval(u.k) ? (submerged(u) ? 3 : 2) : air(u.k) ? 1 : 0,
          radius(u.k) * u.size,
        );
      else u.nextBody = null;
    }
    for (const u of units)
      if (u.collides) {
        // Crowd pressure must never cancel a complete tick of propulsion.
        // At rest ships still spread out normally around the berth.
        const steaming = naval(u.k) && u.lastMoved === t;
        let lateral = fixedWing(u.k)
          ? 0
          : steaming
            ? u.clearTrafficUntil > t
              ? 0
              : u.stepLength * 0.37
            : Infinity;
        traffic.separate(u, lateral, free, rand, shifted);
        u.pos.x = clamp(u.pos.x, X - 1);
        if (waterways) {
          u.pos.z = clamp(u.pos.z, Z - 1);
          if (!naval(u.k) && u.safePosition?.equals(u.pos)) continue;
          if (naval(u.k) ? free(u.pos, u.k) : canTravel(u.pos.x, u.pos.z, u.k))
            (u.safePosition ??= u.pos.clone()).copy(u.pos);
          else if (
            u.safePosition &&
            (!naval(u.k) || free(u.safePosition, u.k)) &&
            (naval(u.k) ||
              waterways.cliff(u.pos.x, u.pos.z) ||
              distanceToCoast(u.pos.x, u.pos.z) * (naval(u.k) ? -1 : 1) < -0.15)
          ) {
            u.pos.copy(u.safePosition);
            u.path = null;
          }
          continue;
        }
        if (naval(u.k) && coast(u.pos.x) > Z - 3) {
          const prev = u.waterPosition;
          if (prev) u.pos.copy(prev);
        } else if (naval(u.k))
          (u.waterPosition ??= new T.Vector3()).copy(u.pos);
        u.pos.z = clamp(u.pos.z, Z - 1);
        if (!air(u.k))
          u.pos.z = naval(u.k)
            ? Math.min(Z - 1, Math.max(coast(u.pos.x) + 2, u.pos.z))
            : Math.min(coast(u.pos.x) - 1, u.pos.z);
      }
    const stillFighting =
      lan &&
      remaining.some(
        (n, i) => n && remaining.some((m, j) => m && !allied(i, j)),
      );
    end =
      !stillFighting && spectator && friends.every((b) => !remaining[b.s])
        ? "基地失守"
        : hostiles.every((bot) => !remaining[bot.s])
          ? "行动胜利"
          : "";
    if (
      mission &&
      advanceMission(mission, t, delivered[0], bases[0], end === "行动胜利", $)
    )
      end = "行动胜利";
  }

  const canvas = R.domElement,
    hud = $("overlay"),
    ctx = hud.getContext("2d"),
    map = $("map"),
    mc = map.getContext("2d"),
    mini = radar($, map, X, Z, allied);
  let W,
    H,
    mouse = [0, 0],
    start = null,
    box = $("box");
  const terrainInk = {
    sea: "#479bcd",
    shoal: "#52dcdf",
    wet: "#52c2a5",
    shore: "#e1d39f",
    woods: "#76be68",
    brush: "#a8bd63",
    plain: "#c3d582",
    crop: "#f5c059",
    road: "#ede6d8",
    bridge: "#ffab63",
    town: "#cfad8e",
    cliff: "#ff7857",
    rock: "#c5b9a1",
    snow: "#d8f2ff",
    sand: "#f1ce88",
  };
  const projection = new T.Matrix4();
  let lastShade = -Infinity,
    shadeX = Infinity,
    shadeZ = Infinity;
  function view() {
    cx = clamp(cx, X - 3);
    cz = clamp(cz, Z - 3);
    const battleWidth = innerWidth - 226;
    let w = (zoom * (1 + approach * 0.78) * W) / (2 * battleWidth),
      h = (w * H) / W;
    // Extend the view under the floating header without moving existing click targets.
    const shift = (54 * w) / W,
      offset = ((W - battleWidth) * w) / W;
    Object.assign(C, {
      left: -w + offset,
      right: w + offset,
      top: h + shift,
      bottom: -h + shift,
    });
    const k = Math.max(1, zoom / 46, (zoom * H) / W / 46);
    // Preserve enough depth resolution for glazing, roof ribs and flashings.
    C.far = 120 + 128 * k;
    const aimHeight = waterways
      ? elev(cx, cz) * Math.min(1, Math.max(0, (155 - zoom) / 60))
      : 0;
    C.position.set(cx + 19 * k, aimHeight + 37 * k, cz + 39 * k);
    sun.position.set(cx - 79, 76, cz - 32);
    const halfShadow = zoom < 34 ? 31 : zoom < 70 ? 55 : 98;
    if (sun.shadow.camera.right !== halfShadow) {
      Object.assign(sun.shadow.camera, {
        left: -halfShadow,
        right: halfShadow,
        top: halfShadow,
        bottom: -halfShadow,
      });
      sun.shadow.camera.updateProjectionMatrix();
    }
    sun.target.position.set(cx, 0, cz);
    sun.castShadow = settings.shadows && zoom < 155;
    C.lookAt(cx, aimHeight, cz);
    C.updateProjectionMatrix();
    C.updateMatrixWorld();
    projection.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse);
    // Distant ground formations use contact shadows. Cache the static
    // casters between samples, invalidating on camera motion and zoom.
    const cacheShade = sun.castShadow && units.length >= 512 && zoom >= 96;
    R.shadowMap.autoUpdate = !cacheShade;
    if (
      cacheShade &&
      (t - lastShade >= 0.19 || cx !== shadeX || cz !== shadeZ)
    ) {
      R.shadowMap.needsUpdate = true;
      lastShade = t;
      shadeX = cx;
      shadeZ = cz;
    } else if (!cacheShade) lastShade = -Infinity;
    if (waterways) {
      const extent = Math.max(zoom, ((zoom * H) / W) * 1.4);
      scenery.visible = extent < 390;
      refreshIslands(cx, cz, extent, t);
    }
    const span = Math.max(zoom, ((zoom * H) / W) * 1.4);
    refreshCoast?.(zoom);
    cityView?.(cx, cz, span);
    scatter?.(cx, cz, span);
    undergrowth(cx, cz, span);
  }
  window.onresize = () => {
    const inserting = document.body.classList.contains("inserting");
    if (!inserting) approach = 0;
    W = innerWidth - (inserting ? 0 : 226);
    H = innerHeight;
    R.setPixelRatio(
      Math.min(devicePixelRatio * Number(settings.resolution), 2),
    );
    R.setSize(W, H);
    canvas.style.cssText =
      "position:fixed;left:0;top:0;z-index:-1;width:" +
      W +
      "px;height:" +
      H +
      "px";
    hud.width = innerWidth;
    hud.height = innerHeight;
    view();
  };
  window.onresize();
  function groundAt(x, y, flat = false) {
    let ray = new T.Raycaster();
    ray.setFromCamera({ x: (x / W) * 2 - 1, y: 1 - (y / H) * 2 }, C);
    let p = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0)),
      new T.Vector3(),
    );
    if (!field || flat || (waterways && !scenery.visible)) return p;
    let ox = p.x,
      z = p.z;
    for (let i = 0; i < 4; i++) {
      const h = elev(p.x, p.z);
      p.set(ox + (h * 19) / 37, 0, z + (h * 39) / 37);
    }
    return p;
  }
  function project(p, h = 0, flat = false, offset) {
    const x = p.x + (offset?.x || 0),
      z = p.z + (offset?.z || 0);
    const y =
      p.y +
      h +
      (flat || (waterways && !scenery.visible)
        ? 0
        : (offset?.y ?? elev(p.x, p.z)));
    // Orthographic clip w is one. Reuse the camera product for the HUD,
    // command lines, canopy cutouts, health bars and mouse picking.
    const m = projection.elements;
    return [
      (1 + m[0] * x + m[4] * y + m[8] * z + m[12]) * W * 0.5,
      (1 - m[1] * x - m[5] * y - m[9] * z - m[13]) * H * 0.5,
    ];
  }
  const screen = (u) =>
    project(u.pos, airHeight(u), naval(u.k), u.mount?.position);
  function pick(x, y) {
    let closest = Infinity,
      result;
    for (let u of units) {
      if (!u.g.visible) continue;
      let [a, b] =
          field && zoom >= 155 ? project(u.pos, 0, !!waterways) : screen(u),
        d = Math.hypot(x - a, y - b);
      if (
        d < closest &&
        d <
          Math.max(
            10,
            (W / zoom) *
              (building(u.k)
                ? 2.4
                : human(u.k)
                  ? 0.39
                  : u.k === 36 ||
                      u.k === 37 ||
                      isDestroyer(u.k) ||
                      u.k === 52 ||
                      u.k === 56
                    ? 3.2
                    : naval(u.k)
                      ? 1.6
                      : 1),
          )
      ) {
        closest = d;
        result = u;
      }
    }
    return result;
  }
  const supportTypes = { 10: ["伞兵空降", 90], 19: ["区域侦察", 50] };
  const supportReady = posts[0].support;
  let facility = null,
    aiming = false;
  const surveys = X > 80 && !duel;
  const intel = intelligence(config.spawns, V, allied);
  const survey = $("survey");
  survey.hidden = !surveys;
  survey.onclick = () => {
    if (!surveys || paused || end || spectator || supportReady.survey > t)
      return;
    const cancel = aiming === "survey";
    clear();
    if (cancel) return;
    aiming = "survey";
    tip("战区侦察 · 在小地图或战场左键选点");
  };
  function scans(s) {
    return extraScans.filter((a) => a.until > t && allied(s, a.s));
  }
  const peerVision = players.map(() => visionGrid((k) => sightRange(X, k)));
  function viewOf(s) {
    const eyes = units
      .filter((u) => u.h > 0 && allied(s, u.s))
      .concat(scans(s));
    const grid = peerVision[s];
    grid.coverage(eyes, t);
    return (p, extra = 0, target) => grid.visible(p, extra, target, t);
  }
  function support(s, k, p, visible) {
    const cooldown = posts[s].support;
    if (cooldown[k] > t) return;
    if (k === 10) {
      if (!visible(p) || !free(p) || !civic.airdrop(p, t, s)) return false;
    } else {
      const until = t + (k === "survey" ? 10 : 15),
        vision = scanRange(X, k === "survey");
      if (lan) {
        for (let i = extraScans.length - 1; i >= 0; i--)
          if (extraScans[i].until <= t) extraScans.splice(i, 1);
        extraScans.push({ pos: p.clone(), s, vision, until });
      }
      if (allied(0, s)) {
        fog.scan(p, until, vision);
        fog.update(units, t);
      }
    }
    cooldown[k] = t + (k === "survey" ? 35 : supportTypes[k][1]);
    return true;
  }
  function useSupport(p) {
    const wide = aiming === "survey";
    if ((!wide && !(facility?.h > 0)) || end || paused || spectator) return;
    if (Math.abs(p.x) > X || Math.abs(p.z) > Z)
      return tip("请在战区范围内选点");
    const k = wide ? "survey" : facility.k;
    if (t < supportReady[k]) return;
    if (k === 10 && !fog.visible(p))
      return tip("须选择视野内的陆地，可先使用雷达侦察");
    if (guest)
      sendAction({ kind: "support", id: facility?.netId, k, x: p.x, z: p.z });
    else if (!support(0, k, p, fog.visible))
      return tip("着陆区受阻，请选择开阔陆地");
    if (k !== 10)
      tip(
        wide
          ? "战区侦察 · 持续 10 秒，地形永久记录"
          : "区域侦察 · 视野维持 15 秒",
      );
    pulse = { p, time: t, color: "#97ffdc" };
    aiming = false;
    beep(930);
  }
  let inspected = null;
  function offer(b, s) {
    return duel || (spectator && !s)
      ? null
      : saleOffer(b, s, units, mission ? bases[s] : null);
  }
  function sellBuilding(b, s, notify) {
    if (end || (paused && !lan)) return;
    const quote = offer(b, s);
    if (!quote) return;
    if (quote.reason) return notify(quote.reason);
    // Mark immediately, including between LAN frames. The existing removal
    // pass releases the mesh, berth, collision map, rally and technology.
    b.sold = true;
    b.h = 0;
    if (s) posts[s].money += quote.refund;
    else money += quote.refund;
    notify("变卖建筑 +" + quote.refund);
  }
  const context = selectionPanel({
    el: $,
    side: sides[0],
    nation: teams[0],
    tech: paths[0],
    thumbs,
    duel,
    deck,
    queues,
    rally,
    canExpand,
    choose: (list) => select(list, true),
    cast: castGroup,
    train(group, choice) {
      if (!group.length || end || paused || spectator) return;
      if (!guest && (!duel || duel.host))
        for (const u of group) specializeVeteran(u, choice);
      session?.order(group, choice === 1 ? "firepower" : "protection");
      tip(trainingChoices[choice] + " · " + group.length + " 个单位");
    },
    offer: (b) => offer(b, 0),
    sell(b) {
      if (
        b !== inspected ||
        b.s !== 0 ||
        b.h <= 0 ||
        duel ||
        paused ||
        end ||
        spectator
      )
        return;
      if (guest) sendAction({ kind: "sell", id: b.netId });
      else sellBuilding(b, 0, tip);
      clear();
      beep(735);
    },
    service(b) {
      if (
        duel ||
        end ||
        paused ||
        spectator ||
        b !== inspected ||
        b.h <= 0 ||
        b.s
      )
        return;
      const kind = b.crewAt ? "repair" : "install";
      if (guest) return sendAction({ kind, id: b.netId });
      if (kind === "repair") {
        if (startRepair(b, t)) tip("应急抢修已启动");
      } else {
        const cost = installCrew(b, t, money);
        money -= cost;
        if (cost) tip("正在安装抢修组");
      }
    },
    locate(u) {
      cx = u.pos.x;
      cz = u.pos.z;
      overview = null;
      zoom = Math.min(zoom, 34);
      view();
    },
    openLine(type, k) {
      if (duel) return;
      panel(type);
      context.production();
      if (k != null)
        $("build")
          .querySelector('[data-k="' + k + '"]')
          ?.scrollIntoView({ block: "nearest" });
    },
    point(b) {
      aiming = false;
      attack = false;
      plan = null;
      if (rally.active() === b) rally.cancel();
      else rally.choose(b);
    },
  });
  function select(list, derived = false) {
    facility = null;
    aiming = false;
    inspected = null;
    list = list.filter((u) => u.h > 0 && !u.inside && !u.s && !building(u.k));
    context.pick(list, derived);
    const members = new Set(list);
    bunkers.clear();
    rally.cancel();
    for (let u of army()) u.ring.visible = members.has(u);
    if (list.length) {
      sound.call(list[0].k, "select");
      speak(list, "select", 1);
    } else beep(540);
  }
  function clear() {
    inspected = null;
    facility = null;
    aiming = false;
    bunkers.clear();
    rally.cancel();
    attack = false;
    plan = null;
    start = null;
    box.style.display = "none";
  }
  function landingAt(x, y, over, group) {
    if (
      duel ||
      plan ||
      rally.active() ||
      aiming ||
      end ||
      spectator ||
      paused ||
      x < 0 ||
      x > W ||
      y < 0 ||
      y > H
    )
      return;
    return airfieldAt(x, y, over, group, units, aviation, screen, W / zoom);
  }
  const landReport = (n, total) =>
    n
      ? "入场确认 · " +
        n +
        " / " +
        total +
        " 架" +
        (n < total ? " · 其余保持原令" : "")
      : "目标机场无可用机位";
  function landHere({ wing, base, free, incoming }) {
    if (!free && incoming === wing.length) {
      tip("机场机位已满");
      return;
    }
    if (guest)
      sendAction({
        kind: "land",
        id: base.netId,
        ids: wing.map((u) => u.netId),
      });
    else tip(landReport(aviation.landAt(wing, base), wing.length));
    attack = false;
    pulse = { p: base.pos, time: t, color: "#71e2ff" };
    sound.call(wing[0].k, "order");
    speak(wing, "move", 3);
  }
  function command(p, enemy) {
    if (enemy && allied(0, enemy.s)) enemy = null;
    if (enemy) p = enemy.pos.clone();
    let group = selected(),
      cols = Math.ceil(Math.sqrt(group.length));
    if (!cols) return;
    if (guest)
      sendAction({
        kind: "move",
        x: p.x,
        z: p.z,
        enemy: enemy?.netId,
        attack,
        ids: group.map((u) => u.netId),
      });
    const combatOrder = !!enemy || attack;
    if (!guest) issueMove(group, p, enemy, attack);
    if (duel) session.order(group, "move");
    pulse = { p, time: t, color: enemy ? "#ff835e" : "#aaff7e" };
    attack = false;
    sound.call(group[0].k, "order");
    speak(group, combatOrder ? "attack" : "move", 3);
  }
  function issueMove(group, p, enemy, attack) {
    // Only units unable to engage need individual formation positions.
    // Freeze the fallback on the ground at order time, even for a moving jet.
    const point = enemy ? enemy.pos : p;
    const direct = enemy
      ? new Set(
          group.filter(
            (u) =>
              u.a[6] > 0 &&
              canEngage(u, enemy) &&
              multiplier(u.k, enemy.k, sides[u.s]) > 0,
          ),
        )
      : null;
    const movers = group.length - (direct?.size || 0);
    const cols = Math.max(1, Math.ceil(Math.sqrt(movers)));
    let offset = 0;
    const spacing = group.every((u) => naval(u.k))
      ? Math.max(2.8, ...group.map((u) => radius(u.k) * u.size * 1.95))
      : field
        ? 1.36
        : 1.72;
    group.sort((a, b) => a.pos.z - b.pos.z);
    group.forEach((u) => {
      const i = direct?.has(u) ? 0 : offset++;
      aviation.retask(u);
      u.orderEnd = null;
      u.entering = null;
      if (u.braced) {
        u.braced = false;
        u.actionUntil = 0;
      }
      u.path = null;
      u.retry = 0;
      if (u.k === 28) {
        u.toRally = false;
        mining.issue(u, p);
        return;
      }
      u.anchor = null;
      u.nextSweep = 0;
      u.stationary = false;
      u.orbit = null;
      u.response = null;
      if (u.k === 53) u.actionUntil = 0;
      u.contact = null;
      u.target = direct?.has(u) ? enemy : null;
      u.advance = !enemy && attack;
      u.goal = u.target
        ? null
        : V(
            clamp(point.x + spacing * ((i % cols) - (cols - 1) / 2), X - 1),
            clamp(
              point.z +
                spacing *
                  (Math.floor(i / cols) - (Math.ceil(movers / cols) - 1) / 2),
              Z - 1,
            ),
          );
      if (u.goal && !air(u.k) && !waterways)
        u.goal.z = naval(u.k)
          ? Math.min(Z - 1, Math.max(u.goal.z, coast(u.goal.x) + 2))
          : Math.min(u.goal.z, coast(u.goal.x) - 1);
    });
  }
  function legalSite(raw, plan, s = 0, visible = fog.visible) {
    if (
      !plan ||
      missing(plan, s).length ||
      (plan === 18 && shorePoint(raw.x, raw.z).distance > 3.3)
    )
      return false;
    const p = sitePoint(plan, raw);
    if (
      Math.abs(p.x) > X - 2.5 ||
      p.z < -Z + 2.5 ||
      p.z > Z - 3 ||
      (plan !== 18 && !dry(p.x, p.z, radius(plan))) ||
      !!waterways?.deck(p.x, p.z) ||
      !visible(p) ||
      blocksTraffic(p, radius(plan)) ||
      (plan === 8 && doorAt(p, s) === null)
    )
      return false;
    return (
      units.some(
        (u) =>
          building(u.k) && u.k !== 20 && u.s === s && u.pos.distanceTo(p) < 17,
      ) &&
      nodes.every((n) => n.distance(p) > radius(plan) + 0.68) &&
      [...obstacles, ...units].every(
        (u) =>
          air(u.k) ||
          u.pos.distanceTo(p) >
            (u.radius || radius(u.k)) +
              radius(plan) +
              (plan === 20 ? -0.28 : building(u.k) && u.k !== 20 ? 1.1 : 0),
      )
    );
  }
  function valid(raw) {
    return legalSite(raw, plan);
  }
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onwheel = (e) => {
    e.preventDefault();
    if (camera.dragging()) return;
    overview = null;
    let old = groundAt(e.clientX, e.clientY);
    zoom = Math.max(
      10,
      Math.min(
        waterways ? 8500 : field ? 920 : 156,
        zoom * Math.exp(e.deltaY * 0.001),
      ),
    );
    view();
    let d = old.sub(groundAt(e.clientX, e.clientY));
    cx += d.x;
    cz += d.z;
    view();
  };
  canvas.onpointerdown = (e) => {
    if (paused || end || spectator || camera.dragging()) return;
    if (e.button !== 0 && e.button !== 2) return;
    if (e.button === 2) {
      if (plan || rally.active() || aiming) {
        if (!plan && inspected) {
          rally.cancel();
          aiming = false;
        } else clear();
        return;
      }
      let v = pick(e.clientX, e.clientY);
      const landing = landingAt(e.clientX, e.clientY, v, selected());
      if (landing) return landHere(landing);
      const house = bunkers.pick(e.clientX, e.clientY, zoom);
      if (house && !v) {
        if (house.s > 0 && !allied(0, house.s)) {
          command(house.pos, house.post);
          return;
        }
        if (house.s > 0) {
          tip("这栋民房由友军驻防");
          return;
        }
        const foot = selected().filter((u) => human(u.k));
        if (foot.length) {
          if (house.health <= 0) {
            tip("民房修缮中");
            return;
          }
          if (bunkers.assign(house, foot)) {
            speak(foot, "guard", 3);
            sound.call(foot[0].k, "order");
          }
          attack = false;
          return;
        }
      }
      command(
        v?.k === 8 && !v.s ? v.pos.clone() : groundAt(e.clientX, e.clientY),
        v && !allied(0, v.s) ? v : null,
      );
      return;
    }
    if (e.button === 0) {
      start = [e.clientX, e.clientY];
      canvas.setPointerCapture(e.pointerId);
    }
  };
  window.onpointermove = (e) => {
    mouse = [e.clientX, e.clientY];

    if (!start || plan) return;
    let [x, y] = start;
    box.style.cssText =
      "display:block;left:" +
      Math.min(e.clientX, x) +
      "px;top:" +
      Math.min(e.clientY, y) +
      "px;width:" +
      Math.abs(e.clientX - x) +
      "px;height:" +
      Math.abs(e.clientY - y) +
      "px";
  };
  canvas.onpointercancel = () => {
    start = null;
    box.style.display = "none";
  };
  canvas.onpointerup = (e) => {
    if (!start || e.button !== 0) return;
    let [x, y] = start;
    start = null;
    box.style.display = "none";
    if (paused || end || spectator) return;
    let p = groundAt(x, y),
      v = pick(x, y);
    if (aiming) {
      useSupport(p);
      return;
    }
    if (plan) {
      if (!valid(p))
        return tip(
          plan === 8
            ? "需留出一条 7 格长的卸货车道"
            : "靠近基地并避开障碍与卸货车道",
        );
      const line = lineFor[plan],
        job = jobs[line];
      if (!job || job.k !== plan || job.left > 0) return;
      if (guest) {
        sendAction({
          kind: "place",
          k: plan,
          x: p.x,
          z: p.z,
          door: plan === 8 ? doorAt(p, 0) : null,
        });
        clear();
        return;
      }
      jobs[line] = null;
      p = sitePoint(plan, p);
      const built = deploy(plan, 0, p.x, p.z);
      rebuild();
      tip(
        unitName(plan) +
          (plan === 8
            ? built.pendingTruck
              ? " · 等待空地发车"
              : " · 矿车已出发，返厂自动倒车卸货"
            : " 建造完成"),
      );
      clear();
      if (built.rally) rally.seed(built, true, anchors[0]);
      beep(820);
      return;
    }
    if (Math.hypot(x - e.clientX, y - e.clientY) > 6) {
      select(
        army().filter((u) => {
          let [a, b] = screen(u);
          return (
            (e.shiftKey && u.ring.visible) ||
            ((a - x) * (a - e.clientX) <= 0 && (b - y) * (b - e.clientY) <= 0)
          );
        }),
      );
      return;
    }
    if (overview && !rally.active() && !plan && !attack) {
      zoom = overview[2];
      overview = null;
      cx = p.x;
      cz = p.z;
      view();
      return;
    }
    if (rally.active() && (!v || v.s)) {
      rally.set(p);
      return;
    }
    const shelter = !v && bunkers.pick(x, y, zoom);
    if (shelter) {
      if (attack && shelter.s > 0 && !allied(0, shelter.s)) {
        command(shelter.pos, shelter.post);
        return;
      }
      select([]);
      bunkers.inspect(shelter);
      return;
    }
    const publicSite = civic.all.find(
      (a) => a.known && a.pos.distanceTo(p) < 3.6,
    );
    if (publicSite && !v) {
      select([]);
      inspected = publicSite;
      if (publicSite.type === "airfield" && publicSite.s === 0)
        rally.choose(publicSite);
      else tip(publicSite.name + " · " + publicSite.text);
      return;
    }
    if (!attack && v && !v.s && !building(v.k)) {
      if (e.shiftKey)
        select(
          v.ring.visible
            ? selected().filter((u) => u !== v)
            : [...selected(), v],
        );
      else select([v]);
      return;
    }
    if (!attack && v && !v.s && building(v.k)) {
      select([]);
      inspected = v;
      panel(
        {
          8: "vehicles",
          9: "vehicles",
          10: "flight",
          13: "vehicles",
          17: "troops",
          18: "fleet",
        }[v.k] ||
          lineFor[v.k] ||
          "sites",
      );
      tip(
        v.a[0] +
          " · 耐久 " +
          Math.ceil(v.h) +
          " / " +
          v.a[3] +
          " · 感知 " +
          awareness[v.k] +
          " 格",
      );
      if (!duel && supportTypes[v.k]) facility = v;
      if (v.k === 47) tip(paths[0].title + " · " + paths[0].effect);
      if (!duel) rally.choose(v);
      return;
    }
    if (!attack) select([]);
  };
  canvas.ondblclick = (e) => {
    let v = pick(e.clientX, e.clientY);
    if (!v || v.s || building(v.k)) return;
    if (v.k === 32) {
      expand(v);
      return;
    }
    select(
      army().filter((u) => {
        let [x, y] = screen(u);
        return u.k === v.k && x > 0 && x < W && y > 0 && y < innerHeight;
      }),
    );
  };
  $("menuReturn").onclick = () => {
    if (!paused && !end) $("pause").click();
  };
  $("pause").onclick = () => {
    if (end) return;
    paused = !paused;
    sound.scene(paused ? "pause" : "battle");
    keys = {};
    camera.reset();
    clear();
    $("pause").textContent = paused ? "继续 P" : lan ? "菜单 P" : "暂停 P";
    $("pause").setAttribute("aria-pressed", String(paused));
    showSignal($, end, paused);
  };
  function expansionVehicle() {
    return (
      selected().find((u) => u.k === 32 && u.h > 0) ||
      (bases[0].k === 32 && bases[0].h > 0 ? bases[0] : null)
    );
  }
  $("expand").onclick = () => {
    const truck = expansionVehicle();
    if (!paused && !end && !spectator && truck) expand(truck);
  };
  $("all").onclick = () =>
    select(army().filter((u) => u.k !== 28 && u.k !== 32));
  $("miners").onclick = () => {
    const a = army().filter((u) => u.k === 28);
    select(a);
    if (!a.length) return tip("在车辆栏生产矿车");
    cx = a[0].pos.x;
    cz = a[0].pos.z;
    zoom = 31;
    overview = null;
  };
  $("skill").onclick = () => {
    if (end || paused || spectator) return;
    if (facility?.h > 0) {
      if (supportReady[facility.k] > t) return;
      rally.cancel();
      plan = null;
      attack = false;
      aiming = !aiming;
      if (aiming) tip(supportTypes[facility.k][0] + " · 左键选点，右键取消");
      return;
    }
    castGroup(selected());
  };
  function castGroup(list) {
    if (end || paused || spectator) return;
    const active = list.filter(
      (u) =>
        u.h > 0 &&
        !u.s &&
        !u.inside &&
        skills[u.k] &&
        (guest ? u.ready <= t && !u.parked && !u.rtb : mining.cast(u)),
    );
    if (active.length) {
      session?.order(active, "skill");
      sound.call(active[0].k, "skill");
      speak(active, active.every((a) => a.k >= 40) ? "special" : "skill", 3);
      tip(
        active.length === 1
          ? active[0].skill[0] + " 已执行"
          : active.length + " 个单位执行技能",
      );
    }
  }
  $("attack").onclick = () => {
    rally.cancel();
    plan = null;
    attack = true;
    tip("进攻移动 · 右键指定地点");
  };
  $("stop").onclick = () => {
    if (selected().length) speak(selected(), "guard", 3);
    session?.order(selected(), "stop");
    clear();
    stopGroup(selected());
  };
  function stopGroup(group) {
    for (let u of group) {
      u.nextSweep = 0;
      u.stationary = true;
      u.response = null;
      u.entering = null;
      u.anchor =
        u.goal =
        u.target =
        u.path =
        u.contact =
        u.orderEnd =
        u.transfer =
          null;
      if (u.k === 28) {
        u.toRally = false;
        mining.stop(u);
      }
    }
  }
  $("apron").onclick = () => {
    if (end || paused || spectator || facility?.k !== 10) return;
    if (guest) return sendAction({ kind: "apron", id: facility.netId });
    const price = extend(facility, t, money);
    if (!price) return;
    money -= price;
    beep(780);
    tip("扩建开始 · 原机位照常起降");
  };
  $("recall").onclick = () => {
    const group = selected().filter(
      (u) => aircraft(u.k) && !u.parked && !u.rtb,
    );
    if (!group.length) return;
    if (!guest) aviation.returnWing(group);
    session?.order(group, "recall");
    speak(group, "move", 3);
    tip("返航指令 · " + group.length + " 架");
  };
  $("home").onclick = () => {
    cx = anchors[0].pos.x + 5;
    cz = anchors[0].pos.z;
    zoom = homeZoom;
    overview = null;
  };
  let overview = null;
  let nextSight = 0;
  window.onkeydown = (e) => {
    if (document.querySelector("dialog[open]")) return;
    if (paused || end) {
      if (paused && !e.repeat && ["KeyP", "Escape"].includes(e.code)) {
        e.preventDefault();
        $("pause").click();
      }
      return;
    }
    keys[e.code] = true;
    if (e.code === "Tab") {
      e.preventDefault();
      if (!e.repeat) $("teamToggle").click();
      return;
    }
    if (e.repeat) return;
    let key = e.code.replace("Key", ""),
      action = {
        D: "expand",
        Q: "skill",
        B: "recall",
        G: "miners",
        F: "all",
        A: "attack",
        S: "stop",
        H: "home",
        P: "pause",
      }[key];
    if (key === "L" && district) {
      const [, name, , x, z] =
        district.sights[nextSight++ % district.sights.length];
      cx = x - 2;
      cz = z - 4;
      zoom = 64;
      overview = null;
      tip(
        "◆ " +
          translate(name) +
          "   ·   L   " +
          (((nextSight - 1) % district.sights.length) + 1) +
          " / " +
          district.sights.length,
      );
      return;
    }
    if (key === "R" && plan === 8) {
      const p = sitePoint(8, groundAt(...mouse));
      const angle = doorAt(p, 0),
        options = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
      for (let j = 1; j <= 4; j++) {
        preferredDoor = options[(options.indexOf(angle) + j) % 4];
        if (doorAt(p, 0) === preferredDoor) break;
      }
      if (angle === null) preferredDoor = null;
      tip(
        angle === null
          ? "附近无通畅车道"
          : preferredDoor === angle
            ? "此处仅一个方向可通车"
            : "已转动卸货口 · R 继续转向",
      );
    }
    if (action) $(action).click();
    if (key === "Z" && !e.ctrlKey && !e.altKey) context.toggle();
    if (key === "E" && !$("evacuate").hidden) $("evacuate").click();
    if (key === "V" && surveys) survey.click();
    if (key === "N") $("radarWide").click();
    if (key === "Escape" && !aiming && mini.wide()) {
      $("radarWide").click();
      return;
    }
    if (key === "M") {
      if (overview) {
        [cx, cz, zoom] = overview;
        overview = null;
      } else {
        overview = [cx, cz, zoom];
        cx = 0;
        cz = 0;
        zoom = Math.max(
          (X * 0.9 + Z * 0.44) * 2.24,
          ((X * 0.44 + Z * 0.9) * 1.46 * W) / H,
        );
      }
      view();
    }
    if (key === "Escape") {
      if (
        plan !== null ||
        aiming ||
        attack ||
        rally.active() ||
        start ||
        bunkers.focused()
      )
        clear();
      else if (!$("squads").hidden) $("teamToggle").click();
      else $("pause").click();
    }
    if (key.startsWith("Digit")) {
      e.preventDefault();
      if (e.ctrlKey) {
        groups[key] = selected();
        tip("编队 " + e.key + " 已保存");
      } else if (groups[key]) select(groups[key]);
    }
    if (key === "Space") {
      e.preventDefault();
      let a = selected();
      if (a.length) {
        if (overview) {
          zoom = overview[2];
          overview = null;
        }
        cx = a[0].pos.x;
        cz = a[0].pos.z;
      }
    }
  };
  window.onkeyup = (e) => (keys[e.code] = false);
  window.onblur = () => {
    keys = {};
    camera.reset();
    clear();
  };
  function locate(e) {
    const [x, z] = mini.locate(e);
    return V(clamp(x, X - 1), clamp(z, Z - 1));
  }
  const camera = cameraControls(canvas, map, {
    world: groundAt,
    isSelecting: () => !!start,
    shift(x, z) {
      cx += x;
      cz += z;
      overview = null;
      view();
    },
    locate,
    center(p) {
      if (aiming) {
        useSupport(p);
        return;
      }
      if (overview) {
        zoom = overview[2];
        overview = null;
      }
      cx = p.x;
      cz = p.z;
      view();
    },
  });
  map.oncontextmenu = (e) => {
    e.preventDefault();
    if (aiming) {
      clear();
      return;
    }
    if (rally.active()) {
      rally.cancel();
      return;
    }
    if (!paused && !end && !plan) command(locate(e), null);
  };
  $("name").textContent =
    teams[0].name +
    (opponents.length === 1 ? " vs " : "　") +
    (opponents.length === 1
      ? teams[1].name
      : summary(players) + " · " + teamLabel(players[0].group)) +
    "　 /　" +
    config.name;
  $("name").prepend(flag(sides[0]));
  $("battleSpeed").textContent = speedLabel(rules.speed);
  $("battleSpeed").hidden = rules.speed === 1;
  tip(
    field
      ? "V 侦察 · N 展开小地图 · M 全图 · H 基地"
      : "右键移动 · D 展开基地 · 先建发电站",
  );
  fog.update(units, 0);
  if (!duel) {
    bases[0].ring.visible = true;
    rally.seed(bases[0], true);
  }
  function execute(s, a, notify) {
    const { kind, k, x, z } = a,
      post = posts[s];
    const owned = (u) => u.s === s && u.h > 0;
    const b = units.find((u) => u.netId === a.id && owned(u));
    if (kind === "sell") {
      if (s > 0 && b && remaining[s] > 0)
        sellBuilding(b, s, (text) => notify(s, text));
      return;
    }
    if (kind === "repair" || kind === "install") {
      if (!b || !building(b.k)) return;
      if (kind === "install") post.money -= installCrew(b, t, post.money);
      else startRepair(b, t);
      return;
    }
    if (kind === "apron") {
      if (!b || b.k !== 10) return;
      const cost = extend(b, t, post.money);
      post.money -= cost;
      if (cost) notify(s, "扩建开始 · 原机位照常起降");
      return;
    }
    if (kind === "expand") {
      if (b?.k === 32 && !expand(b)) notify(s, "展开空间不足，请移至开阔陆地");
      return;
    }
    if (kind === "buy" || kind === "cancel") {
      if (
        !Number.isInteger(k) ||
        !Object.hasOwn(lineFor, k) ||
        !availableTo(sides[s], k)
      )
        return;
      if (kind === "buy" && missing(k, s).length) return;
      if (
        kind === "buy" &&
        aircraft(k) &&
        aviation.capacity(s, post.queues.flight.length).full
      )
        return notify(s, "机场机位已满");
      requestProduction(post, k, sides[s], kind === "cancel", count(42, s));
      return;
    }
    const ids = new Set(Array.isArray(a.ids) ? a.ids : []);
    const group = units.filter(
      (u) => owned(u) && !building(u.k) && ids.has(u.netId),
    );
    if (kind === "firepower" || kind === "protection") {
      for (const u of group) specializeVeteran(u, kind === "firepower" ? 1 : 2);
      return;
    }
    if (kind === "land") {
      const base = units.find((v) => v.netId === a.id);
      if (!aviation.canLand(s, base)) return;
      const wing = group.filter((u) => aircraft(u.k));
      if (wing.length)
        notify(s, landReport(aviation.landAt(wing, base), wing.length));
      return;
    }
    if (kind === "recall") {
      aviation.returnWing(group);
      return;
    }
    if (kind === "stop") return stopGroup(group);
    if (kind === "skill") {
      for (const u of group) if (skills[u.k]) mining.cast(u);
      return;
    }
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(z) ||
      Math.abs(x) > X ||
      Math.abs(z) > Z
    )
      return;
    const p = V(x, z),
      see = viewOf(s);
    if (kind === "move" && group.length) {
      const target = units.find(
        (u) =>
          u.h > 0 && u.netId === a.enemy && !allied(s, u.s) && see(u.pos, 0, u),
      );
      issueMove(group, p, target, a.attack === true);
    }
    if (kind === "rally") {
      const site = b || (Number.isInteger(a.site) && civic.all[a.site]);
      if (!site || site.s !== s) return;
      const unit =
        site.type === "airfield"
          ? 14
          : { 3: 14, 32: 14, 9: 0, 10: 1, 17: 14, 18: 23 }[site.k];
      if (unit === undefined || !free(p, unit) || (site.type && !see(p)))
        return;
      if (b)
        for (const u of units)
          if (owned(u) && u.k === b.k) u.preferred = u === b;
      site.rally = p;
      site.manualRally = true;
    }
    if (
      kind === "support" &&
      (k === "survey" ? surveys : (k === 10 || k === 19) && b?.k === k)
    ) {
      if (!support(s, k, p, see)) notify(s, "支援尚未就绪或选点受阻");
    }
    if (kind === "place" && Number.isInteger(k) && building(k)) {
      const line = lineFor[k],
        job = post.jobs[line];
      if (!job || job.k !== k || job.left > 0) return;
      doors[s] = [0, Math.PI / 2, -Math.PI / 2, Math.PI].includes(a.door)
        ? a.door
        : null;
      if (!legalSite(p, k, s, see))
        return notify(s, "此处无法部署，请重新选点");
      post.jobs[line] = null;
      const point = sitePoint(k, p);
      deploy(k, s, point.x, point.z);
      rebuild();
      notify(s, designation(sides[s], k) + " 建造完成");
    }
  }
  function receive(m, byID, local, dt) {
    if (!m) {
      fx.step(dt);
      for (const u of units) {
        const prev = u.pos.clone();
        if (u.to) u.pos.lerp(u.to, Math.min(1, dt * 14));
        if (u.sortie) updateWing(u, t, fx);
        u.stepLength = u.pos.distanceTo(prev);
        if (u.stepLength > 0.001) u.lastMoved = t;
        if (u.assembly)
          u.assembly(t, u.g.visible && zoom < 155 && inView(u.pos));
        if (u.g.visible && zoom < 390 && inView(u.pos))
          animation.animate(u, t, dt, zoom < 115);
      }
      return;
    }
    t = m.t;
    money = m.post.money;
    Object.assign(jobs, m.post.jobs);
    Object.assign(queues, m.post.queues);
    Object.assign(supportReady, m.post.support);
    const present = new Set(m.rows.map((row) => row[0]));
    let changed = false;
    for (const u of units)
      if (!present.has(u.netId)) {
        if (building(u.k)) changed = true;
        if (u.g.visible && m.deaths?.includes(u.netId))
          fx.lost(u, above(u.pos));
        u.h = 0;
        S.remove(u.mount);
        byID.delete(u.netId);
      }
    units = units.filter((u) => u.h > 0);
    for (const row of m.rows) {
      const [id, k, seat, x, z] = row,
        s = local(seat);
      let u = byID.get(id);
      if (!u) {
        u = spawn(k, s, x, z);
        u.netId = id;
        byID.set(id, u);
        if (building(k)) {
          changed = true;
          if (allied(0, s) && t > 0.5) assemble(u, t, fx);
        }
      } else if (u.k === 32 && k === 3) unfold(u);
      const loaded = u.cargo;
      readUnit(u, row, V);
      if (k === 28 && u.cargo > loaded && inView(u.pos))
        fx.gather(u, above(u.pos));
      if (!s && [9, 10, 17, 18].includes(k) && !u.rally)
        rally.seed(u, false, anchors[0]);
    }
    for (const row of m.rows) {
      const u = byID.get(row[0]);
      u.contact = byID.get(row[11]) || null;
      if (aircraft(u.k)) u.airbase = byID.get(u.homeId) || null;
    }
    if (changed) rebuild();
    refreshAnchors();
    m.remaining.forEach((n, i) => (remaining[local(i)] = n));
    for (const bot of opponents) bot.eliminated = !remaining[bot.s];
    if (!remaining[0] && !spectator) {
      spectator = true;
      clear();
    }
    fog.scans.length = 0;
    for (const [x, z, r, until] of m.scans) fog.scan(V(x, z), until, r);
    fog.update(units, t);
    civic.sync(m.sites, local);
    for (const [i, stock, boost, values, growth, nextGrowth] of m.ore) {
      const n = nodes[i];
      if (fog.visible(n.pos) || n.cells.some((c) => fog.visible(c.pos)))
        n.known = true;
      if (n.stock !== stock) {
        n.stock = stock;
        n.cells.forEach(
          (c, j) => (c.stock = values?.[j] ?? n.capacity / n.cells.length),
        );
        n.dirty = true;
        n.update();
      }
      n.boost = boost;
      n.growth = growth || 0;
      n.nextGrowth = nextGrowth || 0;
    }
  }
  let session, refreshGroups;
  if (lan) {
    document.body.classList.add("networked");
    $("pause").textContent = "菜单 P";
    $("pause").title = "菜单不会暂停联机对战";
    session = networkMatch({
      lan,
      players,
      units: () => units,
      remaining,
      posts,
      allied,
      viewOf,
      scans,
      nodes,
      sites: civic.all,
      knownOre,
      execute,
      receive,
      tip,
      clock: () => t,
      handover(s) {
        const bot = opponents[s - 1],
          post = posts[s];
        bot.funds = post.money;
        for (const j of Object.values(post.jobs))
          if (j) bot.funds += stats[j.k][2];
        for (const queue of Object.values(post.queues))
          for (const q of queue) bot.funds += stats[q.k][2];
        bot.stamp = t;
        bot.credit = delivered[s];
      },
      fx,
      finish(result) {
        end = result;
        paused = false;
      },
    });
  }

  if (duel) {
    refreshGroups = detachmentControls($, army, select, clear, thumbs);
    document.body.classList.add("dueling");
    showObjective($, "双人对决", "摧毁敌方全部建筑。菜单不会暂停对战。");
    $("objectives").querySelector("small").textContent = duel.host
      ? "房主　/　中国"
      : "访客　/　美国";
    session = synchronize({
      duel,
      units,
      bases,
      fx,
      V,
      cast: mining.cast,
      tip,
      release(u) {
        if (u.g.visible) fx.lost(u, above(u.pos));
        S.remove(u.mount);
        units = units.filter((v) => v !== u);
      },
      draw(clock, dt) {
        t = clock;
        fx.step(dt);
        for (const u of units) {
          const prev = u.pos.clone();
          if (u.to) u.pos.lerp(u.to, Math.min(1, dt * 18));
          if (u.fit)
            u.a[5] = weaponReach(
              u,
              t,
              u.k === paths[u.s].favored && researched[u.s] ? 2 : 0,
            );
          if (u.sortie) updateWing(u, t, fx);
          u.stepLength = u.pos.distanceTo(prev);
          if (u.stepLength > 0.001) u.lastMoved = t;
          if (!u.absent) animation.animate(u, t, dt, zoom < 115);
        }
        fog.update(units, t);
        for (const u of units) if (u.absent) u.g.visible = false;
      },
      finish(result) {
        end = result;
        paused = false;
      },
    });
  } else if (mission) {
    showObjective($, mission.name, mission.goal);
  }

  const coach = mission?.kind === "ore" ? oreGuide($) : null;
  let barLayout;
  function draw() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    mini.begin(cx, cz);
    if (waterways) mc.drawImage(ground, 0, 0, 206, 126);
    else {
      mc.drawImage(
        ground,
        1024 - X * px,
        1024 - Z * px,
        X * 2 * px,
        Z * 2 * px,
        0,
        0,
        206,
        126,
      );
      mc.fillStyle = "#12607b";
      mc.beginPath();
      mc.moveTo(0, 126);
      for (let x = 0; x <= 206; x += 2)
        mc.lineTo(x, 63 + (coast(((x - 103) * X) / 103) * 63) / Z);
      mc.lineTo(206, 126);
      mc.fill();
    }
    fog.draw(ctx, mc, (p) => project(p, 0, true));
    if (district && zoom < 250) {
      ctx.save();
      ctx.font = "bold 13px system-ui";
      ctx.textAlign = "center";
      for (const [, name, , a, b] of district.sights) {
        const pos = V(a, b);
        if (!inView(pos)) continue;
        const [x, y] = project(pos);
        const label = "◆  " + translate(name);
        const w = ctx.measureText(label).width + 19;
        ctx.fillStyle = "rgba(18,28,26,.86)";
        ctx.fillRect(x - w / 2, y + 18, w, 23);
        ctx.fillStyle = "#f6d395";
        ctx.fillText(label, x, y + 34);
      }
      ctx.restore();
    }
    mc.setTransform(4, 0, 0, 4, 0, 0);
    mc.save();
    mc.globalAlpha = mini.zoom() === 1 && waterways ? 0.6 : 1;
    civic.draw(ctx, mc, project, fog, zoom, mouse, t, mini.point);
    rally.draw(
      ctx,
      mc,
      mouse[0] > 0 && mouse[0] < W && mouse[1] > 0 ? groundAt(...mouse) : null,
      zoom,
      mini.point,
    );
    if (field && zoom >= 155) {
      // Batch tactical markers by side instead of thousands of individual
      // fills and strokes. Draw selected forces and bases on top.
      const layers = [];
      for (const u of units) {
        const base = u === bases[u.s],
          highlight = base || u.ring.visible;
        if (!u.g.visible || u.h <= 0 || (zoom >= 900 && !highlight)) continue;
        const [x, y] = project(u.pos, 0, !!waterways);
        if (x < -6 || x > W + 6 || y < -6 || y > H + 6) continue;
        const r = base
          ? 6
          : u.ring.visible
            ? 3.7
            : units.length > 1024
              ? 1.85
              : 2.2;
        const layer = (layers[u.s + (highlight ? 8 : 0)] ??= new Path2D());
        layer.moveTo(x + r, y);
        layer.arc(x, y, r, 0, Math.PI * 2);
      }
      layers.forEach((layer, i) => {
        const s = i % 8;
        ctx.fillStyle = colors[s];
        ctx.strokeStyle = s ? "#071924" : "#ffe8ab";
        ctx.lineWidth = s ? 1 : 2;
        ctx.fill(layer);
        ctx.stroke(layer);
      });
    }
    const selection = selected();
    if (!end && !spectator)
      drawOrders(ctx, units, t, zoom, project, screen, W, H);
    if (
      inspected &&
      (inspected.h <= 0 || spectator || end || plan || selection.length)
    )
      inspected = null;
    if (inspected?.a && !rally.active() && !aiming && !overview) {
      const [x, y] = project(inspected.pos, 0);
      ctx.save();
      ctx.strokeStyle = "#ffb553";
      ctx.lineWidth = 1.7;
      const r = Math.max(9, (radius(inspected.k) * W) / zoom);
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.18, r * 0.76, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const sweeps = units.filter(
      (u) =>
        u.k === 49 &&
        !u.parked &&
        u.h > 0 &&
        allied(0, u.s) &&
        (u.ring.visible || u.actionUntil > t),
    );
    for (const scan of [...fog.scans, ...sweeps]) {
      const [x, y] = project(scan.pos);
      ctx.save();
      ctx.strokeStyle = "#80eee4";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      for (let n = 0; n <= 64; n++) {
        const a = (n * Math.PI) / 32;
        ctx.lineTo(
          ...project(
            scan.pos
              .clone()
              .add(V(scan.vision * Math.cos(a), scan.vision * Math.sin(a))),
          ),
        );
      }
      ctx.stroke();
      ctx.fillStyle = "#bcfff3";
      ctx.textAlign = "center";
      if (scan.k === 49) {
        if (scan.actionUntil > t) {
          const end = scan.pos
            .clone()
            .add(
              V(scan.vision * Math.cos(2 * t), scan.vision * Math.sin(2 * t)),
            );
          ctx.setLineDash([]);
          ctx.strokeStyle = "#80eee478";
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(...project(end));
          ctx.stroke();
        }
      } else
        ctx.fillText(
          translate("侦察") + " " + Math.ceil(scan.until - t) + "s",
          x,
          y,
        );
      ctx.restore();
      mc.strokeStyle = "#99ffee";
      mc.beginPath();
      mc.arc(
        ...mini.point(scan.pos),
        Math.max(3, (scan.vision * 103 * mini.zoom()) / X),
        0,
        Math.PI * 2,
      );
      mc.stroke();
    }
    const hoveredHouse = bunkers.draw(
      ctx,
      mc,
      zoom,
      mouse,
      selection,
      mini.point,
    );
    mc.restore();
    const visibleTargets = mini.paint(
      nodes,
      units,
      [
        [0, 0],
        [W, 0],
        [W, innerHeight],
        [0, innerHeight],
      ].map(([x, y]) => groundAt(x, y)),
    );
    const covered = plan
      ? isBattery(plan) && mouse[0] < W && mouse[1] > 0
        ? plan
        : null
      : inspected?.h > 0 && !inspected.s && isBattery(inspected.k)
        ? inspected.k
        : null;
    if (covered) {
      const center = plan ? groundAt(...mouse) : inspected.pos;
      const range = plan
        ? unitStats(sides[0], covered)[5] +
          (researched[0] && paths[0].favored === covered ? 2 : 0)
        : inspected.a[5];
      const color =
        !plan && inspected.alertUntil > t
          ? "#ff9860"
          : covered === 59
            ? "#65e4ff"
            : "#f6c968";
      function ringAt(radius, color, active) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.fillStyle = color + "0c";
        ctx.lineWidth = 1.65;
        ctx.setLineDash(active ? [10, 4] : [4, 5]);
        ctx.beginPath();
        for (let n = 0; n <= 96; n++) {
          const a = (n * Math.PI) / 48;
          ctx.lineTo(
            ...project(
              V(
                center.x + radius * Math.cos(a),
                center.z + radius * Math.sin(a),
              ),
              0.09,
            ),
          );
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        mc.save();
        mc.strokeStyle = color;
        mc.lineWidth = 1.4;
        mc.beginPath();
        mc.arc(
          ...mini.point(center),
          Math.max(2, (radius * 103 * mini.zoom()) / X),
          0,
          2 * Math.PI,
        );
        mc.stroke();
        mc.restore();
      }
      ringAt(range, color, true);
      if (covered === 45) ringAt(screenRadius, "#7af3cc", false);
    }
    if (surveys) {
      const aim = aiming === "survey" || (aiming && facility?.k === 19);
      let preview = null;
      if (aim) {
        const [clientX, clientY] = mouse,
          rect = map.getBoundingClientRect();
        preview =
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
            ? locate({ clientX, clientY })
            : groundAt(clientX, clientY);
      }
      intel.update(units, fog.visible);
      intel.paint(
        mc,
        mini,
        fog.visible,
        aim,
        preview,
        scanRange(X, aiming === "survey"),
        X,
      );
    }
    const hover = pick(...mouse);
    const landing = landingAt(...mouse, hover, selection);
    if (!plan && zoom < 85) {
      const miners = selection.some((u) => u.k === 28);
      for (const site of units)
        if (
          site.k === 8 &&
          !site.s &&
          site.mount.visible &&
          (miners || hover === site || site.berthTruck)
        )
          drawLane(ctx, site, project);
    }
    if (selection.length === 1 && selection[0].k !== 49 && zoom < 115) {
      const u = selection[0];
      ctx.save();
      ctx.strokeStyle = u.contact ? "#ffd594a6" : "#bbdfd679";
      ctx.lineWidth = 1.35;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      for (let j = 0; j <= 88; j++) {
        const a = (j * Math.PI) / 44,
          r = awareness[u.k];
        ctx.lineTo(
          ...project(
            u.pos.clone().add(V(Math.cos(a) * r, Math.sin(a) * r)),
            0.08,
          ),
        );
      }
      ctx.stroke();
      ctx.restore();
    }
    const reserved = [];
    for (let n of nodes)
      if (fog.visible(n.pos)) {
        const [x, y] = project(n.pos, field ? 4.35 : 3.97);
        if (zoom < 83 && y > 90 && y < innerHeight && x > 0 && x < W) {
          reserved.push(drawOreLabel(ctx, n, x, y, t));
        }
      }
    for (let u of units)
      if (
        zoom < 155 &&
        u.g.visible &&
        u.pulse !== undefined &&
        t - u.pulse < 0.76
      ) {
        const age = (t - u.pulse) / 0.76;
        ctx.save();
        ctx.globalAlpha = (1 - age) ** 1.4 * (u.s ? 0.51 : 0.86);
        ctx.strokeStyle =
          u.k === 29 ? "#f7c66c" : allied(0, u.s) ? "#88d8bd" : "#ffbd89";
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        for (let j = 0; j <= 60; j++) {
          let a = (j * Math.PI) / 30,
            r = (t - u.pulse) * (u.k === 29 ? 10 : 5.25);
          ctx.lineTo(
            ...project(u.pos.clone().add(V(r * Math.cos(a), r * Math.sin(a)))),
          );
        }
        ctx.stroke();
        ctx.restore();
      }
    for (let u of units) {
      if (!u.g.visible) continue;
      if (waterways && zoom > 360) continue;
      if (submerged(u)) drawContact(ctx, u, t, project, zoom, allied(0, u.s));
      if (
        u.fit?.sonar &&
        allied(0, u.s) &&
        ((u.ring.visible && selection.length === 1) ||
          ((u.k === 53 || u.k === 54) && u.actionUntil > t))
      )
        drawSonar(ctx, u, t, project);
      if (
        !u.s &&
        u.orbit &&
        fixedWing(u.k) &&
        !u.rtb &&
        !u.parked &&
        u.ring.visible &&
        selection.length === 1 &&
        zoom < 155
      ) {
        const r = patrolRadius(u.k),
          h = airHeight(u) + elev(u.pos.x, u.pos.z);
        const point = (a) =>
          project(
            V(u.orbit.x + r * Math.cos(a), u.orbit.z + r * Math.sin(a)),
            h,
            true,
          );
        ctx.save();
        ctx.strokeStyle = "#a2e9ddcc";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        for (let j = 0; j <= 64; j++) ctx.lineTo(...point((j * Math.PI) / 32));
        ctx.stroke();
        ctx.setLineDash([]);
        for (const a of [0, Math.PI]) {
          const [x, y] = point(a),
            [tx, ty] = point(a + 0.08 * u.circuit);
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.atan2(y - ty, x - tx));
          ctx.beginPath();
          ctx.moveTo(-5, -4);
          ctx.lineTo(2, 0);
          ctx.lineTo(-5, 4);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
      if (u.k === 48 && !u.parked && !u.rtb && zoom < 155 && allied(0, u.s)) {
        ctx.save();
        if (u.ring.visible && !u.s) {
          ctx.beginPath();
          ctx.setLineDash([6, 6]);
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = "#78ddffc7";
          for (let i = 0; i <= 56; i++) {
            const theta = (i * Math.PI) / 28;
            const pt = project(
              V(
                u.pos.x + hoseRange * Math.cos(theta),
                u.pos.z + hoseRange * Math.sin(theta),
              ),
              0,
            );
            if (!i) ctx.moveTo(...pt);
            else ctx.lineTo(...pt);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }
        const client =
          u.feeding &&
          units.find((p) => p.netId === u.feeding && p.h > 0 && p.g.visible);
        if (client) {
          // Use the aircraft transforms so the animated link follows both banks.
          const endpoint = (v, x, y) => {
            const p = v.shell.localToWorld(
              new T.Vector3(x, height(v.k) + y, 0),
            );
            return project(p, 0, true);
          };
          const [ox, oy] = endpoint(u, -2.43, -0.427),
            [tx, ty] = endpoint(client, 0.84, 0.04);
          const [lx, ly] = project(client.pos, airHeight(client));
          const sag = Math.min(31, Math.hypot(tx - ox, ty - oy) * 0.14);
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.quadraticCurveTo((ox + tx) / 2, (oy + ty) / 2 + sag, tx, ty);
          ctx.lineWidth = 3;
          ctx.strokeStyle = "#142123ea";
          ctx.stroke();
          ctx.setLineDash([4, 9]);
          ctx.lineDashOffset = -22 * t;
          ctx.strokeStyle = "#93ffde";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = "#0f2425e6";
          ctx.fillRect(lx - 34, ly - 46, 68, 19);
          ctx.fillStyle = "#c3ffeb";
          ctx.font = "bold 12px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(
            translate("受油") + " " + Math.round(client.fuel * 100) + "%",
            lx,
            ly - 32,
            62,
          );
        }
        ctx.restore();
      }
      if (u.k === 28 && zoom < 83) {
        const [x, y] = project(u.pos, 2.66);
        reserved.push({ left: x - 26, top: y, width: 52, height: 6 });
        ctx.fillStyle = "#151d22de";
        ctx.fillRect(x - 26, y, 52, 6);
        ctx.fillStyle = "#ffbf42";
        ctx.fillRect(x - 25, y + 1, u.cargo * 0.5, 4);
      }
    }
    // Reuse the exact layout between simulation steps only with an
    // unchanged camera, army, selection and hover state.
    const reuseBars =
      units.length >= 512 &&
      !guest &&
      barLayout &&
      barLayout.units === units &&
      barLayout.t === t &&
      barLayout.cx === cx &&
      barLayout.cz === cz &&
      barLayout.zoom === zoom &&
      barLayout.width === W &&
      barLayout.height === H &&
      barLayout.hover === hover &&
      barLayout.focus === inspected &&
      barLayout.approach === approach &&
      selection.length === 0 &&
      barLayout.empty;
    if (!reuseBars) {
      const groups = layoutHealth(units, {
        project,
        altitude: airHeight,
        zoom,
        width: W,
        height: H,
        hover,
        focus: inspected,
        dots: !!field && zoom >= 155,
        selected: selection.length,
        clock: t,
        history: healthHistory,
        reserved,
      });
      barLayout = {
        units,
        t,
        cx,
        cz,
        zoom,
        width: W,
        height: H,
        hover,
        focus: inspected,
        approach,
        empty: !selection.length,
        groups,
      };
    }
    drawHealth(ctx, barLayout.groups, colors, allied);
    if (locatedSite) {
      const { building: u, until } = locatedSite;
      const left = until - t;
      if (left <= 0 || u.h <= 0) locatedSite = null;
      else {
        const [x, y] = project(u.pos, 5);
        const w = 2.46 + 0.23 * Math.sin(left * 10);
        ctx.save();
        ctx.globalAlpha = Math.min(1, left * 3);
        ctx.lineJoin = "round";
        ctx.beginPath();
        for (const dx of [-1, 1])
          for (const dz of [-1, 1]) {
            const corner = (a, b) =>
              project(u.pos.clone().add(V(a * dx, b * dz)), 0.15);
            ctx.moveTo(...corner(w - 0.94, w));
            ctx.lineTo(...corner(w, w));
            ctx.lineTo(...corner(w, w - 0.94));
          }
        ctx.lineWidth = 5;
        ctx.strokeStyle = "#101913";
        ctx.stroke();
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = "#ffe78c";
        ctx.stroke();
        ctx.font = "bold 13px 'Microsoft YaHei', sans-serif";
        const name = translate(unitName(u.k)),
          width = ctx.measureText(name).width + 20;
        ctx.fillStyle = "#0d1919eb";
        ctx.fillRect(x - width / 2, y - 22, width, 23);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ffe78c";
        ctx.fillText(name, x, y - 10);
        ctx.restore();
      }
    }
    if (pulse && t - pulse.time < 0.65) {
      ctx.strokeStyle = pulse.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(
        ...project(pulse.p),
        24 - 26 * (t - pulse.time),
        16 - 16 * (t - pulse.time),
        0,
        0,
        7,
      );
      ctx.stroke();
    }
    if (plan && mouse[0] < W && mouse[1] > 0) {
      let raw = groundAt(...mouse),
        p = sitePoint(plan, raw);
      const allowed = valid(raw);
      if (plan === 8 && ghost)
        drawLane(ctx, { pos: p, g: ghost }, project, true, allowed);
      ctx.fillStyle = allowed ? "#68ff9c2e" : "#ff563b33";
      ctx.beginPath();
      for (let [x, z] of [
        [-2, -2],
        [2, -2],
        [2, 2],
        [-2, 2],
      ])
        ctx.lineTo(...project(p.clone().add(V(x, z))));
      ctx.fill();
    }
    canvas.style.cursor =
      camera.cursor() ||
      landing?.cursor ||
      (rally.active() || plan || attack || !allied(0, hover?.s ?? 0)
        ? "crosshair"
        : hoveredHouse || hover
          ? "pointer"
          : "default");
    if (landing && !camera.dragging())
      showLanding(ctx, landing, ...mouse, W, H);
    $("cash").textContent = Math.floor(money) + "　+" + income() + "/秒";
    const carriers = army().filter((u) => u.k === 28);
    $("miners").textContent =
      receipt && t - receipt.t < 2
        ? "入库 +" + receipt.value
        : "矿车 " + carriers.length;
    const chosen = selection.filter((u) => skills[u.k]);
    $("skill").hidden = !chosen.length;
    if (chosen.length) {
      const wait = Math.max(
        0,
        chosen.reduce((soonest, u) => Math.min(soonest, u.ready), Infinity) - t,
      );
      let type = chosen[0].k;
      $("skill").disabled = wait > 0;
      const grounded = chosen.every((u) => u.parked || u.rtb);
      $("skill").disabled = wait > 0 || grounded;
      $("skill").title = grounded
        ? "起飞后可以使用飞行技能"
        : chosen[0].skill[2];
      $("skill").textContent =
        (chosen.every((u) => u.k === type) ? chosen[0].skill[0] : "集体技能") +
        (wait > 0 ? " " + Math.ceil(wait) + "s" : " Q");
    }
    if (facility && (facility.h <= 0 || spectator || end || plan)) {
      facility = null;
      aiming = false;
    }
    const apron = $("apron");
    apron.hidden = facility?.k !== 10;
    if (!apron.hidden) {
      const next = expansion(facility),
        busy = facility.apronUntil > t;
      apron.textContent = busy
        ? "机场扩建中 · " +
          Math.floor(100 * (1 - (facility.apronUntil - t) / next.seconds)) +
          "%"
        : next
          ? "扩建至 " + (stands(facility) + 2) + " 机位 · " + next.cost
          : "已扩至 8 个机位";
      apron.disabled = !next || busy || money < next.cost || paused;
      apron.title = busy
        ? "原机位仍可起降"
        : !next
          ? "可另建机场增加机位"
          : money < next.cost
            ? "资金不足"
            : "增加 2 个停机位，不占用飞机生产队列";
    }
    if (facility) {
      const k = facility.k,
        wait = Math.ceil(supportReady[k] - t);
      $("skill").hidden = false;
      $("skill").disabled = wait > 0;
      $("skill").textContent =
        (aiming ? "取消选点" : supportTypes[k][0]) +
        (wait > 0 ? " " + wait + "s" : " Q");
      $("skill").title =
        k === 10
          ? "向当前可见陆地空降 4 名步兵，冷却 90 秒"
          : "揭开目标区域迷雾 15 秒，冷却 50 秒";
    }
    if (duel && !end) refreshGroups();
    $("count").textContent =
      "部队 " + units.filter((u) => !u.s && !building(u.k)).length;
    $("time").textContent = new Date(t * 1000).toISOString().slice(14, 19);
    const first = selection[0];
    const flight = selection.filter((u) => aircraft(u.k));
    const holding =
      selection.length > 0 &&
      selection.every((u) => fixedWing(u.k) && !u.parked && !u.rtb);
    const halt = $("stop");
    if (halt.dataset.hold !== String(holding)) {
      halt.dataset.hold = String(holding);
      halt.textContent = holding ? "盘旋" : "停止";
      halt.title = holding
        ? "在当前空域盘旋警戒，低油量自动返航"
        : "停止行进并原地警戒";
    }
    const back = $("recall");
    back.hidden = !flight.length;
    if (flight.length) {
      back.disabled = !flight.some((u) => !u.rtb && !u.parked);
      const fuel = Math.ceil(100 * Math.min(...flight.map((u) => u.fuel ?? 1)));
      back.textContent =
        (flight.length > 1 ? "最低油量" : flightStatus(flight[0])) +
        " " +
        fuel +
        "%  ·  返航 B";
      if (first.k === 48 && flight.length === 1)
        back.textContent +=
          "　供油储备 " +
          Math.round((100 * (first.supply ?? maxSupply)) / maxSupply) +
          "%";
      back.classList.toggle("low", fuel < 25);
    }
    $("sel").textContent =
      selection.length !== 1
        ? "已选 " + selection.length
        : first.k !== 28
          ? first.a[0]
          : first.phase === "unload"
            ? "矿车 · 卸货 " + Math.floor(first.dump * 100) + "%"
            : "矿车 · " +
              first.state +
              " " +
              Math.floor(first.cargo + 1e-6) +
              "%";
    $("hp").textContent =
      duel || mission
        ? (bases[0].k === 32 ? "基地车" : "指挥部") +
          "　" +
          Math.max(0, Math.ceil(bases[0].h))
        : "据点　我 " +
          remaining[0] +
          "　敌情 " +
          (visibleTargets ? "可见 " + visibleTargets : "未知") +
          "　·　" +
          hostiles.filter((b) => remaining[b.s]).length +
          " 方";
    $("hp").title =
      "含基地车、围墙与防御建筑。只显示当前视野内的敌方据点，公共设施不计入";
    if (end) sound.scene("end");
    if (end && end !== "连接中断" && !$("msg").dataset.state)
      speak([], end === "行动胜利" ? "victory" : "defeat", 5);
    showSignal($, end, paused);
    const busy = Object.keys(sections).filter(
      (id) => jobs[id] || queues[id]?.length,
    ).length;
    const shelter = selection.length ? null : bunkers.focused();
    const displayed = inspected?.a ? [inspected] : selection;
    deck.update(displayed, busy, shelter);
    if (inspected?.a) $("sel").textContent = unitName(inspected.k);
    if (inspected?.type) $("sel").textContent = inspected.name;
    context.update(selection, inspected || shelter, {
      t,
      money,
      units,
      busy,
      aiming,
      blocked: end || spectator || plan != null,
      research: researched[0],
    });
    $("tip").hidden =
      t > tipUntil && !spectator && !selection.some((u) => u.contact);
    if (t > tipUntil)
      $("tip").textContent = spectator
        ? "观战中 · 等待友军完成战斗"
        : friends.length
          ? "友军 " +
            friends.filter((b) => !b.eliminated).length +
            " 支 · Tab 查看队伍"
          : duel
            ? "目标　摧毁全部敌方建筑"
            : mission
              ? "目标　" + mission.goal
              : "目标　摧毁全部敌方建筑与基地车";
    if (
      t > tipUntil &&
      selection.some(
        (u) =>
          human(u.k) &&
          shelters.some((o) => o.pos.distanceToSquared(u.pos) < 23.04),
      )
    )
      $("tip").textContent = "建筑掩护 · 附近步兵承伤 −16%";
    if (t > tipUntil && selection.length === 1) {
      const u = selection[0];
      if (!building(u.k) && !spectator) {
        $("tip").hidden = false;
        $("tip").textContent =
          land.describe(u, nearHouse(u)) +
          (u.armor ? "　装甲 " + u.armor : "") +
          (experienceLabel(u) ? "　·　" + experienceLabel(u) : "");
      }
      if (u.actionUntil > t && skills[u.k]) {
        $("tip").textContent =
          u.skill[0] + " 生效中 · " + Math.ceil(u.actionUntil - t) + " 秒";
      }
      $("tip").textContent +=
        "　·　感知 " +
        awareness[u.k] +
        " 格" +
        (u.contact
          ? (u.a[6] < 0 ? "　支援 " : "　接敌 ") + u.contact.a[0]
          : u.stationary && u.orbit && !u.rtb
            ? "　巡航空域"
            : u.stationary && u.a[6]
              ? "　原地警戒"
              : "");
    }
    if (tab === "sites")
      $("tech").textContent =
        anchors[0].k === 32
          ? "先展开基地 · 再建发电站"
          : !count(12)
            ? "先建发电站 · 解锁精炼厂"
            : !count(8)
              ? "建精炼厂 · 获赠矿车"
              : "建筑独立施工 · 船厂靠岸";
    const truck = expansionVehicle();
    const mcv = truck && !spectator;
    const target = rally.active();
    $("reply").hidden = performance.now() > replyUntil;
    $("evacuate").disabled = paused || !!end || spectator;
    $("expand").hidden = !mcv;
    $("expand").disabled = paused || !!end;
    $("orderHint").hidden = (!mcv && !target) || !!end;
    if (target)
      $("orderHint").textContent =
        (target.name || target.a[0]) +
        "　·　左键设" +
        (target.type ? "空降点" : "集结点") +
        "　右键取消";
    else if (mcv)
      $("orderHint").textContent = canExpand(truck)
        ? "基地车就绪　·　右键移动　/　D 展开基地"
        : "基地车　·　请移至开阔陆地再展开";
    if (coach && !overview && !target && !aiming && !paused && !end) {
      if (coach(bases[0].k, count, jobs.sites, tab, plan, t)) {
        if (mcv && canExpand(truck)) $("orderHint").hidden = true;
      }
    } else if (coach) $("training").hidden = true;
    if (mcv && zoom < 125) {
      const b = truck,
        color = canExpand(b) ? "#ffcd74" : "#ff9377";
      const [x, y] = project(b.pos, 2.97);
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "bold 12px Microsoft YaHei";
      ctx.fillStyle = "#151611ee";
      ctx.fillRect(x - 38, y - 15, 76, 22);
      ctx.fillStyle = color;
      ctx.fillText(translate("基地车 D"), x, y, 71);
      ctx.strokeStyle = color;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      for (const [i, j] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
        [-1, -1],
      ])
        ctx.lineTo(...project(b.pos.clone().add(V(i * 3.26, j * 3.26)), 0.09));
      ctx.stroke();
      ctx.restore();
    }
    if (
      zoom >= (field ? 155 : 90) &&
      !landing &&
      !camera.dragging() &&
      !end &&
      !start &&
      !plan &&
      mouse[0] > 0 &&
      mouse[0] < W &&
      mouse[1] > 54 &&
      mouse[1] < H - 73
    ) {
      const p = groundAt(...mouse);
      if (fog.known(p)) {
        const [type, ...labels] = terrainLabel(land, terrainProbe, p.x, p.z);
        const caption = labels.map((word) => translate(word)).join("  ·  ");
        const color = terrainInk[type];
        ctx.save();
        ctx.font = "bold 13px system-ui";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        const width = Math.ceil(ctx.measureText(caption).width) + 25;
        const x =
            mouse[0] + width + 22 < W ? mouse[0] + 16 : mouse[0] - width - 12,
          y = mouse[1] + 15;
        ctx.fillStyle = "rgba(11,19,20,.89)";
        ctx.fillRect(x, y, width, 24);
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 3, 24);
        ctx.fillStyle = "#f4f4e7";
        ctx.fillText(caption, x + 12, y + 11.5);
        ctx.restore();
      }
    }
    if (overview && !target) {
      $("orderHint").hidden = false;
      $("orderHint").textContent =
        "战区全图　·　左键跳转　/　M 返回　/　H 基地";
    }
    if (surveys) {
      const wait = Math.ceil(supportReady.survey - t);
      survey.disabled = paused || !!end || spectator || wait > 0;
      survey.classList.toggle("aim", aiming === "survey");
      survey.textContent =
        aiming === "survey"
          ? "取消侦察 V"
          : wait > 0
            ? "战区侦察 · " + wait + " 秒"
            : "战区侦察 V　·　半径 " + scanRange(X, true) + " 格";
      if (aiming === "survey") {
        $("orderHint").hidden = false;
        $("orderHint").textContent =
          "小地图金圈为候选出生区　·　左键侦察　/　右键取消";
      }
    }
    if (facility && !end) {
      $("orderHint").hidden = false;
      $("orderHint").textContent = aiming
        ? facility.k === 10
          ? "空降 · 左键选择可见陆地，右键取消"
          : "侦察 · 左键选择任意区域，右键取消"
        : facility.k === 10
          ? "机场 " +
            units.filter((u) => u.h > 0 && u.homeId === facility.netId).length +
            "/" +
            stands(facility) +
            "　左键设集结点 · Q 空降"
          : "雷达站　Q 区域侦察　·　持续 15 秒";
    }
    if (
      lastRosterSize !== units.length ||
      (t >= nextReport && !$("squads").hidden)
    ) {
      updateRoster();
      lastRosterSize = units.length;
      nextReport = t + 2;
    }
    $("attack").classList.toggle("active", attack);
    const queue = queues[tab] || [],
      job = jobs[tab];
    const parking =
      tab === "flight" ? aviation.capacity(0, queues.flight.length) : null;
    if (tab === "flight")
      $("tech").textContent =
        "机位 " +
        parking.used +
        "/" +
        parking.total +
        " · 预留 " +
        queues.flight.length +
        (parking.full
          ? parking.total
            ? units.some((u) => !u.s && expansion(u))
              ? " · 选机场扩建"
              : " · 需新机场"
            : " · 需机场"
          : " · B 返航");
    const totals = new Map();
    for (const item of queue) totals.set(item.k, 1 + (totals.get(item.k) || 0));
    for (let b of $("build").children) {
      const k = +b.dataset.k,
        unmet = missing(k),
        site = building(k);
      const current = job?.k === k;
      const qty = totals.get(k) || 0,
        badge = b.querySelector(".pending");
      if (badge.hidden !== !qty) badge.hidden = !qty;
      if (qty && badge.textContent !== String(qty)) badge.textContent = qty;
      b.classList.toggle("isQueued", !!qty);
      const first = queue[0]?.k === k ? queue[0] : null;
      const active = first
        ? 1 - first.remaining / first.total
        : current
          ? 1 - job.left / job.total
          : 0;
      const percent =
        Math.min(100, Math.max(0, Math.floor(active * 100))) + "%";
      const full = aircraft(k) && parking.full;
      const unique = k === 42 && count(42);
      const unaffordable = money < stats[k][2];
      const blocked = site && job && !current;
      // Retain the right-click refund even if a prerequisite or free slot is lost.
      const unavailable =
        unmet.length || full || unique || blocked || unaffordable;
      b.disabled = !!(
        paused ||
        spectator ||
        end ||
        (!current && !qty && unavailable)
      );
      b.classList.toggle("active", current);
      let state = "ready",
        caption = site ? "可建造" : tab === "troops" ? "可训练" : "可生产";
      if (unmet.length) {
        state = "locked";
        caption = "需" + unitName(unmet[0]);
      } else if (current) {
        state = job.left === 0 ? "deploy" : job.hold ? "hold" : "working";
        caption =
          job.left === 0
            ? "就绪 · 部署"
            : job.hold
              ? "已暂停"
              : "施工中 " + percent;
      } else if (first) {
        state = first.remaining <= 0 ? "hold" : "working";
        caption =
          first.remaining <= 0
            ? aircraft(k)
              ? "等待机位"
              : "出口受阻"
            : "生产中 " + percent;
      } else if (qty) {
        state = "queued";
        caption = "排队";
      } else if (unavailable) {
        state =
          unaffordable && !blocked && !full && !unique ? "funds" : "locked";
        caption = unique
          ? "已部署"
          : full
            ? "机位已满"
            : blocked
              ? "施工占用"
              : "资金不足";
      }
      if (b.dataset.state !== state) b.dataset.state = state;
      if (b.style.getPropertyValue("--made") !== percent)
        b.style.setProperty("--made", percent);
      // The translation observer owns the visible text after insertion.
      if (b.dataset.caption !== caption) {
        b.dataset.caption = caption;
        b.lastChild.textContent = caption;
      }
    }
    for (const line of Object.keys(sections)) {
      const activeJob = jobs[line] || queues[line]?.[0];
      $(line).classList.toggle("busy", !!activeJob);
      const done = activeJob
        ? 1 - (activeJob.left ?? activeJob.remaining) / activeJob.total
        : 0;
      $(line).style.setProperty("--progress", done * 100 + "%");
      if (slots[line]) renderJob(line);
    }
  }
  let lastRosterSize = -1;
  let nextReport = 0;
  const updateRoster = setupRoster(
    $,
    players,
    factions,
    anchors,
    flag,
    (p) => {
      cx = p.x;
      cz = p.z;
      zoom = 31;
      overview = null;
      view();
    },
    (i) => {
      if (!i || duel) return;
      if (lan) return players[i].human ? "真人" : "电脑";
      const bot = opponents[i - 1];
      const label = allied(0, i)
        ? (bot.patrol.length && !bot.column.length ? "争夺要地" : bot.tactic) +
          " · "
        : "";
      return label + "已生产 " + bot.trained + (allied(0, i) ? " ›" : "");
    },
    lan ? remaining : null,
  );
  let entry = () => 1;
  // Dense battles run on a simulation clock independent of the monitor.
  // Preserve elapsed game time across army-size changes. LAN guests already
  // interpolate snapshots and never step the authoritative simulation.
  let pendingTime = 0,
    blend = 0;
  function samplePoses(step) {
    for (const u of units)
      if (u.mount.visible && !building(u.k)) {
        u.sampleTime = t + step;
        u.sampleX = u.pos.x;
        u.sampleZ = u.pos.z;
      }
  }
  // Manual clocks and restricted browsers can run the same rules synchronously.
  function simulate(dt, threaded = false, publish) {
    pendingTime += dt;
    if (threaded) pendingTime = Math.min(pendingTime, 0.25);
    if (combat.busy) {
      blend = 0;
      return true;
    }
    blend = 0;
    if (units.length < 256 || duel) {
      while (pendingTime > 0 && !end) {
        const step = Math.min(0.035, pendingTime);
        tick(step);
        pendingTime -= step;
      }
      return;
    }
    if (threaded) combat.warm();
    const step = units.length >= 2048 ? 1 / 20 : 1 / 30;
    while (pendingTime + 1e-9 >= step && !end) {
      pendingTime = Math.max(0, pendingTime - step);
      if (pendingTime < step) samplePoses(step);
      if (threaded && combat.ready) {
        tick(step, () => {
          blend = Math.max(0, 1 - pendingTime / step);
          publish?.();
          if (!end && (!paused || session) && pendingTime + 1e-9 >= step)
            simulate(0, true, publish);
        });
        return true;
      }
      tick(step);
    }
    if (!end) blend = 1 - pendingTime / step;
  }
  const realtime = (dt, publish) => simulate(dt, true, publish);
  let last = performance.now();
  function frame(now) {
    let dt = Math.max(0, Math.min(0.12, (now - last) / 1000));
    last = now;
    approach = entry(now);
    if (session && !end && !approach) session.run(dt, t, realtime);
    if (!paused && !end && !approach) {
      if (!session) realtime(dt * rules.speed);
      const [panX, panZ] =
        overview || !settings.edge ? [0, 0] : camera.speed(now);
      let dx = panX + (keys.ArrowRight || 0) - (keys.ArrowLeft || 0),
        dz = panZ + (keys.ArrowDown || 0) - (keys.ArrowUp || 0);
      const velocity =
        dt *
        Math.max(21, zoom * 0.86) *
        (keys.ShiftLeft || keys.ShiftRight ? 1.9 : 1);
      cx += (dx + 0.487 * dz) * velocity;
      cz += (dz - 0.487 * dx) * velocity;
    }
    view();
    if (end && !paused) fx.step(dt);
    let rumble = 0;
    const motion = {};
    if (!paused && !end)
      for (let u of units)
        if (
          u.g.visible &&
          !submerged(u) &&
          (t - u.lastMoved < 0.15 ||
            ((u.k === 26 || u.k === 48 || u.k === 49 || u.k === 53) &&
              !u.parked))
        ) {
          if (!inView(u.pos)) continue;
          const distance = Math.hypot(u.pos.x - cx, u.pos.z - cz);
          const loud = Math.max(0, 1 - distance / (zoom * 0.6));
          const id = air(u.k)
            ? [1, 25, 43, 53].includes(u.k)
              ? "rotor"
              : "whirr"
            : naval(u.k)
              ? "foam"
              : human(u.k)
                ? "cloth"
                : [0, 5, 6].includes(u.k)
                  ? "clamp"
                  : null;
          if (id) motion[id] = Math.max(motion[id] || 0, loud);
          if (!air(u.k) && !human(u.k)) rumble += loud;
        }
    sound.engine(Math.min(1, rumble * 0.33), motion);
    waves(t);
    fog.update(units, t, true);
    for (let u of units) {
      checkRadio(u);
      poseAircraft(u);
      if (u.smokeUntil > t && u.g.visible && inView(u.pos) && !(u.mistAt > t)) {
        fx.puff(above(u.pos), 1.62, 0xbfc1b5);
        u.mistAt = t + 0.32;
      }
      u.mount.visible =
        zoom < 390 &&
        u.g.visible &&
        inView(u.pos) &&
        !(
          field &&
          zoom >= 155 &&
          units.length >= 1024 &&
          !building(u.k) &&
          !air(u.k) &&
          !naval(u.k) &&
          u.k !== 32
        );
      const offset = u.mount.position;
      if (
        blend &&
        u.mount.visible &&
        t === u.sampleTime &&
        !u.parked &&
        Math.abs(u.sampleX - u.pos.x) + Math.abs(u.sampleZ - u.pos.z) < 3
      ) {
        offset.x = (u.sampleX - u.pos.x) * blend;
        offset.z = (u.sampleZ - u.pos.z) * blend;
      } else offset.x = offset.z = 0;
      if (u.mount.visible && (u.groundX !== u.pos.x || u.groundZ !== u.pos.z)) {
        offset.y = naval(u.k) || u.k === 18 ? 0 : elev(u.pos.x, u.pos.z);
        u.groundX = u.pos.x;
        u.groundZ = u.pos.z;
      }
      if (u.mount.visible && building(u.k))
        showDamage(u, t, fx, zoom < 155 && !paused && !end);
    }
    if (field)
      for (const a of civic.all) a.group.visible = a.known && zoom < 340;
    for (const n of nodes) {
      n.mesh.visible =
        n.known &&
        zoom < 340 &&
        Math.hypot(n.pos.x - cx, n.pos.z - cz) < zoom * 1.7 + 18;
      if (n.mesh.visible && zoom < 150) n.rig.cycle(t, n.growth > 0);
    }
    displayGhost();
    animation.draw(t);
    fx.draw();
    showTroops(units, screen, W, H, zoom, R);
    renderForces(R, C, units, zoom);
    draw();
    requestAnimationFrame(frame);
  }
  // Background tabs do not receive animation frames. Keep an active LAN
  // host advancing while the player switches windows to share an invitation.
  if (lan?.host) {
    const timer = setInterval(() => {
      if (end) {
        clearInterval(timer);
        return;
      }
      if (!document.hidden) return;
      const now = performance.now(),
        dt = Math.min(1, (now - last) / 1000);
      if (dt > 0) {
        last = now;
        session.run(dt, t, realtime);
      }
    }, 100);
    window.addEventListener("pagehide", () => clearInterval(timer), {
      once: true,
    });
  }
  frame(last);
  entry =
    duel || lan
      ? () => 0
      : arrival(
          $,
          settings,
          sound,
          config,
          players[0],
          teams[0],
          mission?.goal,
        );
  if (!duel) speak([], "open", 0);
  el("menu").hidden = true;
}
