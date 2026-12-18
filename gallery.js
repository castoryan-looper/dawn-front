import { equipment, performance as weaponStats } from "./equipment.js";
import { unitStats } from "./stats.js";
import { paintName } from "./livery.js";
import { research, describeSite } from "./technology.js";
import { cardInfo, targetClasses, bodyType } from "./balance.js";
import { flag } from "./faction-menu.js";
import { units as specialists } from "./reinforcements.js";
import { doctrine } from "./doctrine.js";
import {
  availableTo,
  building,
  air,
  human,
  height,
  requirements,
} from "./rules.js";
import * as T from "three";
import { designation, role, catalog } from "./roster.js";
import { makeModels } from "./models.js";

// Interactive inspection uses the same meshes and paint as the battlefield.
export function gallery(teams) {
  const el = (id) => document.getElementById(id);
  const panel = el("archive"),
    stage = el("stage"),
    switcher = el("switcher");
  let renderer,
    getModel,
    mesh,
    camera,
    scene,
    zoom = 1,
    yaw = 0.77,
    tilt = 0.47,
    drag = null,
    kind = 0;
  for (let team of teams) switcher.add(new Option(team.name));
  function init() {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    stage.append(renderer.domElement);
    getModel = makeModels();
    scene = new T.Scene();
    camera = new T.OrthographicCamera(-4, 4, 4, -4, 0.05, 100);
    let light = new T.DirectionalLight(0xffedcf, 2.8);
    light.position.set(5, 10, 6);
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.normalBias = 0.008;
    Object.assign(light.shadow.camera, {
      left: -6,
      right: 6,
      top: 6,
      bottom: -6,
    });
    let rim = new T.DirectionalLight(0xb1d8ff, 2.1);
    rim.position.set(-4, 3, -5);
    scene.add(light, rim, new T.HemisphereLight(0xeef7ff, 0xc1c5bd, 1.88));
    let floor = new T.Mesh(
      new T.PlaneGeometry(45, 45),
      new T.ShadowMaterial({ opacity: 0.63 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    let grid = new T.GridHelper(36, 72, 0xe2965a, 0x959987);
    grid.material.transparent = true;
    grid.material.opacity = 0.26;
    scene.add(floor, grid);
  }
  function render() {
    if (!panel.open || !mesh) return;
    let w = stage.clientWidth,
      h = stage.clientHeight,
      aspect = w / h;
    if (!w || !h) return;
    let focus = kind === 3 ? 1.61 : height(kind) - 0.24,
      scale =
        ((human(kind) || kind === 40
          ? 1.52
          : kind === 39
            ? 2.08
            : kind === 53
              ? 2.85
              : kind === 52
                ? 3.64
                : kind >= 48 || kind === 36 || kind === 37
                  ? 4.75
                  : kind >= 33
                    ? 2.65
                    : kind === 8
                      ? 3.974
                      : kind === 3 || kind === 26 || kind === 18
                        ? 4.84
                        : kind === 20
                          ? 1.69
                          : building(kind)
                            ? 3.15
                            : kind === 24 || kind === 25
                              ? 2.92
                              : human(kind)
                                ? 1.36
                                : kind === 28
                                  ? 2.88
                                  : kind === 23 || kind === 27
                                    ? 2.24
                                    : 1.94) *
          Math.max(1, 1.36 / aspect)) /
        zoom;
    Object.assign(camera, {
      left: -scale * aspect,
      right: scale * aspect,
      top: scale,
      bottom: -scale,
    });
    camera.position.set(
      16 * Math.sin(yaw) * Math.cos(tilt),
      focus + 16 * Math.sin(tilt),
      16 * Math.cos(yaw) * Math.cos(tilt),
    );
    camera.lookAt(0, focus, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  function resize() {
    if (!panel.open || !renderer) return;
    renderer.setSize(stage.clientWidth, stage.clientHeight);
    render();
  }
  function show(k) {
    if (!availableTo(switcher.selectedIndex, k)) k = 51;
    kind = k;
    if (mesh) scene.remove(mesh);
    let f = switcher.selectedIndex;
    mesh = getModel(f, k, 0xbd3526);
    scene.add(mesh);
    el("attributes").textContent =
      targetClasses[bodyType(k)] + "　" + cardInfo(k, f);
    el("modelName").textContent = designation(f, k);
    const perk = doctrine(teams[f], k);
    el("modelPerk").textContent = equipment(f, k)
      ? weaponStats(k, unitStats(f, k), equipment(f, k))
      : k === 48
        ? "空域补给　/　右键部署，自动为附近友机加油"
        : k >= 44
          ? describeSite(teams[f], k)
          : k >= 38
            ? specialists[k - 38][1]
            : perk
              ? perk.name + "　/　" + perk.effect
              : k === 36
                ? "齐射　/　三座炮塔分批开火"
                : k === 37
                  ? "舰载联队　/　双机出击，投放后自动返航"
                  : "";
    el("legend").textContent =
      "拖动旋转 · 滚轮缩放　 /　" +
      (k === 3
        ? "初始基地"
        : "需要 " +
          research(teams[f], k, requirements)
            .map((q) => designation(f, q))
            .join(" + "));
    el("archiveFlag").replaceChildren(flag(f));
    el("modelType").textContent =
      teams[f].name + "　 /　" + role(f, k) + "　·　" + paintName(f);
    Array.from(el("catalog").children).forEach((e, i) => {
      e.hidden = !availableTo(f, catalog[i]);
      e.classList.toggle("active", catalog[i] === k);
      e.textContent =
        catalog[i] >= 33 ? designation(f, catalog[i]) : role(f, catalog[i]);
    });
    render();
  }
  for (let k of catalog) {
    let b = document.createElement("button");
    b.dataset.kind = k;
    b.onclick = () => {
      zoom = 1;
      show(k);
    };
    el("catalog").append(b);
  }
  switcher.onchange = () => show(kind);
  el("inspect").onclick = () => {
    if (!renderer) init();
    switcher.selectedIndex = el("side").selectedIndex;
    panel.showModal();
    resize();
    show(kind);
  };
  el("exitArchive").onclick = () => panel.close();
  stage.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY];
    stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove = (e) => {
    if (!drag) return;
    yaw -= (e.clientX - drag[0]) * 0.012;
    tilt = Math.max(0.1, Math.min(1.46, tilt + (e.clientY - drag[1]) * 0.009));
    drag = [e.clientX, e.clientY];
    render();
  };
  stage.onpointerup = stage.onpointercancel = () => (drag = null);
  stage.onwheel = (e) => {
    e.preventDefault();
    zoom = Math.min(2.5, Math.max(0.65, zoom * Math.exp(-e.deltaY * 0.001)));
    render();
  };
  window.addEventListener("resize", resize);
}
