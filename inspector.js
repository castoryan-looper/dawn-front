import { fieldReadout } from "./unit-panel.js";
import { translate } from "./language.js";
import { designation, role } from "./roster.js";
import { building } from "./rules.js";
import { awareness } from "./perception.js";
import { details } from "./balance.js";
import { isBattery } from "./defenses.js";
import { describeSite } from "./technology.js";
import {
  eligible,
  grades,
  thresholds,
  trainingChoices,
  canTrain,
} from "./veterancy.js";
import { fixedWing } from "./maneuvers.js";
import {
  aircraft,
  flightStatus,
  maxSupply,
  stands,
  repairingAircraft,
} from "./sorties.js";
import {
  supportsCrew,
  serviceCost,
  installTime,
  canRepair,
} from "./field-service.js";

const lines = {
  3: ["sites", "基地建设"],
  8: ["vehicles", "生产矿车"],
  9: ["vehicles", "车辆生产"],
  10: ["flight", "飞机生产"],
  17: ["troops", "训练步兵"],
  18: ["fleet", "舰船生产"],
};
const isLive = (u) => u.h > 0 && !u.inside && !u.s && !building(u.k);
const percent = (n) => Math.round(Math.min(1, Math.max(n, 0)) * 100) + "%";
const secs = (n) => Math.ceil(Math.max(0, n)) + " 秒";
const usable = (u, t) => !u.rtb && !u.parked && u.ready <= t;
const icon = (k) =>
  ({
    10: "plane",
    17: "users",
    9: "truck",
    18: "ship",
    8: "mine",
    19: "radar",
  })[k] || "factory";
function set(el, text) {
  if (el.textContent !== translate(String(text))) el.textContent = text;
}
function child(parent, tag, cls = "", text = "") {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  parent.appendChild(node);
  return node;
}
function tile(parent, k, thumbs) {
  const img = child(parent, "img", "unitArt");
  img.alt = "";
  img.src = thumbs[k];
}
function keyedButton(parent, cls, name, fn, description) {
  const node = child(parent, "button", cls, name);
  node.type = "button";
  if (description) node.title = description;
  node.onclick = fn;
  return node;
}
function section(parent, text, note = "") {
  const header = child(parent, "div", "fieldSection");
  child(header, "span", "", text);
  return child(header, "small", "", note);
}
function action(parent, id, art, text, fn, hint) {
  const b = keyedButton(parent, "fieldAction", "", fn, hint);
  b.dataset.command = id;
  b.dataset.art = art;
  child(b, "span", "", text);
  child(b, "b");
  return b;
}
function status(b, label, disabled = false, active = false) {
  set(b.lastChild, label);
  b.disabled = disabled;
  b.classList.toggle("ready", !disabled);
  b.classList.toggle("inUse", active);
}
function gauge(parent, cls = "") {
  const line = child(parent, "span", "meter " + cls),
    bar = child(line, "i");
  return (n) => {
    const val = percent(n);
    if (bar.style.width !== val) bar.style.width = val;
    if (!cls) line.dataset.alert = n < 0.33 ? "low" : n < 0.66 ? "mid" : "ok";
  };
}
function totalHp(group) {
  let now = 0,
    max = 0;
  for (const u of group) {
    now += Math.max(0, u.h);
    max += u.a[3];
  }
  return [Math.ceil(now), max];
}
export function selectionPanel({
  el,
  side,
  nation,
  tech,
  thumbs,
  duel,
  deck,
  choose,
  cast,
  train,
  openLine,
  service,
  sell,
  offer,
  locate,
  point,
  canExpand,
  rally,
  queues,
}) {
  const rail = el("production"),
    body = el("inspector"),
    tabs = el("contextSwitch"),
    info = el("inspectSelection"),
    production = el("showProduction");
  let mode = true,
    root = [],
    current = [],
    lastObject = null,
    dirty = true,
    watch = [];
  const listen = (fn) => watch.push(fn);
  const text = (k) => designation(side, k);
  const press = (id) => () => el(id).click();
  const note = (s) => child(body, "p", "fieldNote", s);
  const keep = () => root.filter(isLive);
  function pick(group, derived = false) {
    if (!derived) root = group.length > 1 ? group.slice() : [];
    mode = true;
    dirty = true;
    deck.hide();
    rail.scrollTop = 0;
    body.scrollTop = 0;
  }
  function switchMode(on) {
    mode = on;
    dirty = true;
    deck.hide();
    rail.scrollTop = 0;
  }
  info.onclick = () => switchMode(true);
  production.onclick = () => switchMode(false);
  function commandPair() {
    const bar = child(body, "div", "fieldPair");
    const attack = action(
      bar,
      "attack",
      "attack",
      "进攻",
      press("attack"),
      "右键指定进攻地点",
    );
    const stop = action(
      bar,
      "stop",
      "stop",
      current.every((v) => fixedWing(v.k)) ? "盘旋" : "警戒",
      press("stop"),
      current.every((v) => fixedWing(v.k))
        ? "在当前空域盘旋警戒，低油量自动返航"
        : "停止行进并原地警戒",
    );
    set(attack.lastChild, "A");
    set(stop.lastChild, "S");
  }
  function restore() {
    if (!root.length || keep().length <= current.length) return;
    const button = keyedButton(
      body,
      "returnGroup",
      "",
      () => choose(keep()),
      "重新选中本次框选中仍然可控的单位",
    );
    listen(() => {
      const n = keep().length;
      button.hidden = n <= current.length;
      set(button, "恢复原队　" + n);
    });
  }
  function roster(group, byUnit = false) {
    const parts = new Map();
    for (const u of group) {
      const key = byUnit ? u.netId : u.k;
      if (!parts.has(key)) parts.set(key, []);
      parts.get(key).push(u);
    }
    const label = section(
      body,
      byUnit ? "逐个选择" : parts.size + " 类部队",
      "左选 · 右移出",
    );
    label.title =
      "左键筛选，右键或 Shift + 左键从当前选择移出。右侧技能键仅作用于本行。";
    const list = child(body, "div", "unitRows");
    for (const listUnits of parts.values()) {
      const u = listUnits[0],
        k = u.k,
        def = u.skill;
      const row = child(list, "div", "unitRow");
      const subset = () => choose(listUnits.filter(isLive));
      const exclude = () =>
        choose(
          group.filter((x) => isLive(x) && (byUnit ? x !== u : x.k !== k)),
        );
      const cell = keyedButton(
        row,
        "unitPick",
        "",
        (e) => (e.shiftKey ? exclude() : subset()),
        text(k) + " · 左键选出，右键移出",
      );
      cell.dataset.pickUnit = k;
      cell.oncontextmenu = (e) => {
        e.preventDefault();
        exclude();
      };
      tile(cell, k, thumbs);
      const col = child(cell, "span", "rowBody");
      const top = child(col, "span", "rowLabel");
      child(top, "span", "", byUnit ? "#" + u.netId : text(k));
      const qty = child(top, "b", "", byUnit ? "" : "×" + listUnits.length);
      const level = gauge(col);
      const readout = child(col, "small");
      const skill =
        def &&
        keyedButton(
          row,
          "quickSkill",
          "",
          () => cast(listUnits.filter(isLive)),
          def[0] + " · " + def[2],
        );
      if (skill) {
        skill.dataset.cast = k;
        skill.setAttribute("aria-label", "仅施放" + def[0]);
        child(skill, "span", "", def[0].split("·")[0]);
        child(skill, "small");
      }
      listen(({ t }) => {
        const [hp, max] = totalHp(listUnits);
        level(hp / max);
        if (byUnit) set(qty, eligible(u) ? grades[u.rank || 0][0] : "");
        const ready = listUnits.filter(canTrain).length;
        set(
          readout,
          ready ? hp + "/" + max + " · 可升" + ready : hp + " / " + max,
        );
        if (!skill) return;
        const n = listUnits.filter((v) => usable(v, t)).length;
        const wait = Math.min(
          ...listUnits.map((v) => (v.parked || v.rtb ? Infinity : v.ready - t)),
        );
        skill.disabled = !n;
        set(
          skill.lastChild,
          n
            ? n + " 就绪"
            : isFinite(wait)
              ? secs(wait)
              : listUnits.every((v) => v.rtb)
                ? "返航"
                : "待起飞",
        );
      });
    }
  }
  function groupView(group) {
    const summary = child(body, "div", "unitSummary");
    const hp = child(summary, "div");
    const fill = gauge(summary);
    const urgent = keyedButton(
      summary,
      "weak",
      "",
      () => choose(group.filter((u) => isLive(u) && u.h < u.a[3] * 0.5)),
      "仅选中耐久不足一半的单位",
    );
    listen(() => {
      const [left, max] = totalHp(group);
      set(hp, "全队耐久  " + percent(left / max));
      fill(left / max);
      const n = group.filter((u) => u.h < u.a[3] * 0.5).length;
      set(urgent, n ? "重伤 " + n : "无重伤");
      urgent.disabled = !n;
    });
    commandPair();
    if (group.some((u) => aircraft(u.k))) recall(group);
    roster(group);
  }
  function header(u, group) {
    const k = u.k;
    const head = keyedButton(
      body,
      "unitHero",
      "",
      () => locate(u),
      "定位到战场中的" + text(k),
    );
    tile(head, k, thumbs);
    const box = child(head, "span", "heroCopy");
    const label = text(k);
    child(
      box,
      "small",
      "",
      group.length > 1
        ? "同型编队 ×" + group.length
        : role(side, k) === label
          ? nation.name
          : role(side, k),
    );
    child(box, "strong", "", label);
    const hp = child(box, "span", "hpText");
    const fill = gauge(box);
    listen(() => {
      const [left, max] = totalHp(group);
      set(hp, left + " / " + max);
      fill(left / max);
    });
    const stats = child(body, "div", "fieldStats");
    for (const [key, value] of [
      ["装甲", () => u.armor || 0],
      [k === 49 ? "视野" : "感知", () => Math.round(u.vision ?? awareness[k])],
      u.a[5]
        ? [u.a[6] < 0 ? "支援" : "射程", () => +u.a[5].toFixed(1)]
        : u.a[4]
          ? ["移速", () => +u.a[4].toFixed(1)]
          : ["状态", () => "运行"],
    ]) {
      const item = child(stats, "span", "", key);
      const val = child(item, "b");
      listen(() => set(val, value()));
    }
    fieldReadout(body, side, u, listen);
  }
  function recall(group) {
    const b = action(
      body,
      "recall",
      "plane",
      "返航",
      press("recall"),
      "返航至最近空位 · B　/　右键友军机场可指定降落",
    );
    const wing = group.filter((u) => aircraft(u.k));
    const fill = gauge(body, "fuel");
    listen(() => {
      const fuel = Math.min(...wing.map((u) => u.fuel ?? 1));
      status(b, percent(fuel) + " · B", !wing.some((u) => !u.rtb && !u.parked));
      set(
        b.firstChild,
        wing.length > 1
          ? "机群返航"
          : flightStatus(wing[0]) +
              (wing[0].parked || wing[0].rtb ? "" : " · 返航"),
      );
      fill(fuel);
    });
  }
  function veterans(u, group) {
    const single = group.length === 1;
    const title = section(body, "晋升强化");
    const fill = single && gauge(body, "experience");
    const hint = note("");
    const options = child(body, "div", "fieldPair training");
    const buttons = [1, 2].map((n) =>
      action(
        options,
        "training" + n,
        n === 1 ? "attack" : "shield",
        n === 1 ? "火力" : "承伤",
        () => train(group.filter(canTrain), n),
        trainingChoices[n] + " · 晋升老兵后免费二选一，本局不可更换",
      ),
    );
    set(buttons[0].lastChild, "+8%");
    set(buttons[1].lastChild, "−8%");
    listen(() => {
      const ready = group.filter(canTrain).length;
      if (single) {
        const rank = u.rank || 0,
          next = thresholds(u)[rank];
        set(
          title,
          grades[rank][0] + " · " + u.xp + (next ? " / " + next : " 已满级"),
        );
        fill(next ? u.xp / next : 1);
        set(
          hint,
          u.training
            ? trainingChoices[u.training] +
                (u.training === 1 ? " · 火力 +8%" : " · 承伤 −8%")
            : rank
              ? "免费二选一，选定后不可更换"
              : "击毁目标积累积分，老兵可选一项",
        );
      } else {
        const trained = group.filter((v) => v.training).length;
        set(title, ready + " 可强化 · " + trained + " 已强化");
        set(hint, "仅对本队未强化的老兵及以上成员生效，二选一");
      }
      options.hidden = single && !!u.training;
      for (const b of buttons) b.disabled = !ready;
    });
  }
  function unitView(u, group) {
    const k = u.k,
      def = u.skill;
    if (k === 32) {
      const b = action(body, "expand", "factory", "展开基地", press("expand"));
      listen(() => status(b, canExpand(u) ? "D" : "空间不足", !canExpand(u)));
      note("右键移动到开阔陆地，展开后可建设基地。");
      return;
    }
    if (aircraft(k)) recall(group);
    if (group.length === 1 && (k === 28 || k === 48)) {
      const cargo = note("");
      listen(() =>
        set(
          cargo,
          k === 28
            ? (u.state || "待命") + " · 载矿 " + percent((u.cargo || 0) / 100)
            : "供油储备 " + percent((u.supply ?? maxSupply) / maxSupply),
        ),
      );
    }
    if (k === 52) {
      const contact = note("");
      listen(({ t }) =>
        set(
          contact,
          (u.dived
            ? u.goal && !u.advance
              ? "静默航行"
              : "潜航 · 航速 −22%"
            : "水面航行") +
            (u.revealedUntil > t ? " · 暴露 " + secs(u.revealedUntil - t) : ""),
        ),
      );
    } else if (k === 53) {
      const contact = note("");
      listen(({ t }) =>
        set(contact, u.actionUntil > t ? "吊放搜索" : "轻型鱼雷"),
      );
    }
    if (k === 50) {
      const ammo = note("");
      listen(() =>
        set(
          ammo,
          "载弹 " +
            group.reduce((n, v) => n + (v.payload ?? 3), 0) +
            " / " +
            group.length * 3 +
            " 组 · 单次威力 " +
            u.a[6] +
            " · " +
            u.a[7] +
            " 秒",
        ),
      );
    }
    if (def) {
      const b = action(
        body,
        "skill",
        "skill",
        def[0],
        () => cast(group.filter(isLive)),
        def[2],
      );
      listen(({ t }) => {
        if (k === 52 && group.length === 1)
          set(b.firstChild, u.dived ? "上浮" : "下潜");
        const able = group.filter((v) => usable(v, t));
        const wait = Math.min(
          ...group.map((v) => (v.parked || v.rtb ? Infinity : v.ready - t)),
        );
        const running = group.length === 1 && u.actionUntil > t;
        status(
          b,
          running
            ? "生效 " + secs(u.actionUntil - t)
            : able.length
              ? group.length > 1
                ? able.length + " 就绪 · Q"
                : "Q"
              : isFinite(wait)
                ? secs(wait)
                : "起飞后使用",
          !able.length,
          running,
        );
      });
      note(def[2].replace(/^Q /, ""));
    } else note(details(k, side) || u.a[1]);
    if (eligible(u)) veterans(u, group);
    if (u.perk) note(u.perk.name + " · " + u.perk.effect);
    if (!duel && tech.units.includes(k)) {
      const state = note("");
      listen(({ research }) =>
        set(
          state,
          tech.title +
            " · " +
            (research ? "科技生效" : "建造" + text(47) + "解锁"),
        ),
      );
      state.title = tech.effect;
    }
    if (group.length > 1) roster(group, true);
  }
  function rallyControl(u) {
    const b = action(body, "rally", "flag", u.type ? "空降点" : "集结点", () =>
      point(u),
    );
    listen(() => {
      const picking = rally.active() === u;
      status(
        b,
        picking ? "左键选点" : u.manualRally ? "更改" : "设置",
        false,
        picking,
      );
      if (u.rally)
        b.title =
          "当前坐标 " + Math.round(u.rally.x) + " / " + Math.round(u.rally.z);
    });
  }
  function saleControl(u) {
    const row = child(body, "div", "saleRow");
    let confirming = false;
    const toggle = action(row, "sell", "coins", "变卖建筑", () => {
      confirming = !confirming;
      refresh();
      if (confirming) confirm.scrollIntoView({ block: "nearest" });
    });
    const help = child(row, "p", "fieldNote");
    const confirm = action(row, "confirmSale", "coins", "确认变卖", () => {
      if (confirming) sell(u);
    });
    const warning =
      u.k === 10
        ? "飞机将改降，缺少机位可能坠毁"
        : u.k === 8
          ? "保留矿车，回收价已扣除赠车差额"
          : "按当前耐久回收，失去前置的队列暂停";
    function refresh() {
      const quote = offer(u);
      row.hidden = !quote;
      if (!quote) return;
      const locked = !!quote.reason;
      if (locked) confirming = false;
      const amount = "+" + quote.refund;
      set(toggle.firstChild, confirming ? "取消变卖" : "变卖建筑");
      status(toggle, locked || confirming ? "" : amount, locked);
      if (toggle.getAttribute("aria-expanded") !== String(confirming))
        toggle.setAttribute("aria-expanded", String(confirming));
      help.hidden = !confirming && !locked;
      confirm.hidden = !confirming;
      if (!help.hidden) set(help, quote.reason || warning);
      if (confirming) status(confirm, amount);
    }
    listen(refresh);
  }
  function buildingView(u) {
    if (duel) {
      note("固定编队对决 · 守住指挥部");
      return;
    }
    const k = u.k,
      line = lines[k];
    if (line) {
      const [lane, label] = line;
      const b = action(body, "produce", icon(k), label, () =>
        openLine(lane, k === 8 ? 28 : null),
      );
      listen(() =>
        status(
          b,
          queues[lane]?.length ? "排队 " + queues[lane].length : "生产 ›",
        ),
      );
    }
    if (k === 3)
      action(body, "defense", "shield", "防御工事", () => openLine("defense"));
    if ([3, 9, 10, 17, 18].includes(k)) rallyControl(u);
    if (k === 10 || k === 19) {
      const b = action(
        body,
        "support",
        k === 10 ? "plane" : "radar",
        k === 10 ? "伞兵空降" : "区域侦察",
        press("skill"),
      );
      listen(({ aiming }) => {
        const origin = el("skill");
        status(
          b,
          aiming
            ? "取消选点"
            : origin.disabled
              ? origin.textContent.split(" ").at(-1)
              : "Q",
          origin.disabled,
          !!aiming,
        );
        b.title = origin.title;
      });
    }
    if (k === 10) {
      const slots = section(body, "停机坪");
      const grid = child(body, "div", "apronGrid");
      const planes = Array.from({ length: 8 }, (_, i) => {
        const b = keyedButton(grid, "bay", "", () => {
          if (isLive(b.plane || {})) choose([b.plane]);
        });
        b.setAttribute("aria-label", "机位 " + (i + 1));
        return b;
      });
      listen(({ units }) => {
        const occupied = units.filter((v) => v.h > 0 && v.homeId === u.netId);
        set(slots, occupied.length + " / " + stands(u) + " 已分配");
        planes.forEach((b, i) => {
          b.hidden = i >= stands(u);
          const v = occupied.find((p) => p.bay === i);
          if (v !== b.plane || !b.childNodes.length) {
            b.plane = v;
            b.disabled = !v || !!v.s;
            b.replaceChildren();
            if (v) tile(b, v.k, thumbs);
            else set(b, String(i + 1));
          }
          b.title = v
            ? text(v.k) + " · " + flightStatus(v) + " · " + percent(v.fuel)
            : "空闲机位";
          b.classList.toggle("out", !!v && !v.parked);
          const repairing = !!v && repairingAircraft(v);
          b.classList.toggle("servicing", repairing);
          if (repairing) b.style.setProperty("--repair", percent(v.h / v.a[3]));
        });
      });
      body.append(el("apron"));
      note("停机自动维修 · 每秒恢复约 3.3%");
    } else {
      const ability = describeSite(nation, k) || details(k, side) || u.a[1];
      if (ability && !u.a[6]) note(ability);
      if (u.a[6])
        note(
          describeSite(nation, k) ||
            u.a[1] + " · " + (u.a[6] > 0 ? "自动迎击" : "自动修复"),
        );
      if (k === 45) note("12 格内友方建筑承受导弹与航弹伤害 −32%，不叠加");
      if (k === tech.favored) {
        const buff = note("");
        listen(({ research }) =>
          set(
            buff,
            tech.title +
              " · " +
              (research ? "射程 +2" : "建造" + text(47) + "解锁"),
          ),
        );
      }
    }
    if (!supportsCrew(u)) return;
    const progress = section(body, "设施扩展");
    const svc = action(body, "service", "repair", "安装抢修组", () =>
      service(u),
    );
    const hint = note("");
    listen(({ t, money }) => {
      const busy = u.crewAt > t,
        repairing = u.repairUntil > t,
        wait = u.serviceReady > t;
      const cost = serviceCost(u),
        installed = !!u.crewAt;
      set(progress, installed ? (busy ? "施工中" : "已安装") : cost + " 资金");
      set(svc.firstChild, installed && !busy ? "应急抢修" : "安装抢修组");
      status(
        svc,
        !installed
          ? money < cost
            ? "资金不足"
            : "可安装"
          : busy
            ? Math.floor((1 - (u.crewAt - t) / installTime) * 100) + "%"
            : repairing
              ? secs(u.repairUntil - t)
              : wait
                ? secs(u.serviceReady - t)
                : u.h >= u.a[3]
                  ? "耐久已满"
                  : "启动",
        installed ? !canRepair(u, t) : money < cost,
        repairing || busy,
      );
      set(
        hint,
        repairing ? "抢修中 · 持续恢复耐久" : "8 秒内恢复 25% 耐久，冷却 60 秒",
      );
    });
  }
  function environment(o) {
    if (o.type) {
      section(body, "公共设施");
      child(body, "strong", "fieldName", o.name);
      note(o.text);
      const state = note("");
      if (o.type === "airfield" && o.s === 0) rallyControl(o);
      listen(({ t }) =>
        set(
          state,
          o.last === 0
            ? "我方控制" +
                (o.type === "airfield" ? " · 空降 " + secs(o.next - t) : "")
            : "工程兵驻留 5 秒可接管",
        ),
      );
    } else {
      section(body, "民房驻防");
      const state = note("");
      listen(() =>
        set(
          state,
          o.health <= 0
            ? "修缮中"
            : "驻军 " +
                o.people.length +
                " / " +
                o.slots +
                " · 耐久 " +
                Math.ceil(o.health),
        ),
      );
      if (o.s === 0)
        action(body, "evacuate", "users", "撤出驻军", press("evacuate"));
      else note("选中步兵，右键空置民房进驻。");
    }
  }
  function update(group, target, state) {
    const has = !!(group.length || target) && !state.blocked;
    const active = has && mode;
    if (!has && current.length) root = [];
    if (tabs.hidden === has) tabs.hidden = !has;
    if (active !== rail.classList.contains("inspecting")) {
      rail.classList.toggle("inspecting", active);
      body.hidden = !active;
      rail.scrollTop = 0;
      dirty = true;
    }
    if (has) {
      set(
        info,
        group.length ? "已选 " + group.length : target.a ? "建筑" : "设施",
      );
      set(
        production,
        duel ? "编队" : "生产" + (state.busy ? " · " + state.busy : ""),
      );
      if (info.getAttribute("aria-pressed") !== String(active)) {
        info.setAttribute("aria-pressed", active);
        production.setAttribute("aria-pressed", !active);
      }
    }
    if (!active) {
      if (body.contains(el("apron"))) el("bar").after(el("apron"));
      if (!has) {
        current = [];
        lastObject = null;
        watch = [];
        if (body.firstChild) body.replaceChildren();
      }
      return;
    }
    const changed =
      current.length !== group.length ||
      lastObject !== target ||
      group.some((u, i) => current[i] !== u);
    if (dirty || changed) {
      current = group;
      lastObject = target;
      if (body.contains(el("apron"))) el("bar").after(el("apron"));
      body.replaceChildren();
      watch = [];
      restore();
      if (target && !target.a) environment(target);
      else if (group.some((u) => u.k !== group[0].k)) groupView(group);
      else {
        const u = target || group[0];
        header(u, target ? [u] : group);
        if (target) {
          buildingView(target);
          if (isBattery(u.k)) {
            const alert = note("");
            listen(({ t }) => {
              const hot = u.alertUntil > t;
              set(
                alert,
                hot
                  ? "防区交战 · 装填时间 −20%"
                  : "20 格内友方建筑遇袭时加快装填",
              );
              alert.classList.toggle("defenseAlert", hot);
            });
          }
          if (!duel && target.s === 0) saleControl(target);
        } else unitView(u, group);
      }
      dirty = false;
    }
    // Numeric changes do not replace clickable nodes, move focus or reset scroll.
    for (const fn of watch) fn(state);
  }
  return {
    pick,
    update,
    production: () => switchMode(false),
    toggle: () => {
      if (!tabs.hidden) switchMode(!mode);
    },
  };
}
