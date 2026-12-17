import { validate, edgeAt } from "./format.mjs";

export function layoutEditor(el, source, add) {
  const panel = el("layout"),
    canvas = el("layoutChart"),
    ctx = canvas.getContext("2d");
  const tools = el("toolRow"),
    message = el("layoutMessage");
  const { width: W, height: H } = canvas;
  let draft,
    mode = "spawns",
    mineral = "gold",
    history = [],
    drag;
  let w, h;
  const project = (v) => {
    const [x, z] = typeof v[0] === "string" ? v.slice(1) : v;
    return [(x / w + 0.5) * W, (z / h + 0.5) * H];
  };
  function locate(e) {
    const box = canvas.getBoundingClientRect();
    return [
      Math.round(((e.clientX - box.left) / box.width - 0.5) * w),
      Math.round(((e.clientY - box.top) / box.height - 0.5) * h),
    ];
  }
  function nearest(p) {
    const [x, y] = project(p);
    let best = w > 576 ? 8 : 19,
      i = -1;
    draft[mode].forEach((v, j) => {
      let [a, b] = project(v),
        d = Math.hypot(x - a, y - b);
      if (d < best) {
        best = d;
        i = j;
      }
    });
    return i;
  }
  function draw() {
    ctx.drawImage(el("plainChart"), 0, 0, W, H);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#fff2c255";
    for (const road of draft.roads) {
      ctx.beginPath();
      for (const p of road) ctx.lineTo(...project(p));
      ctx.stroke();
    }
    for (let k of ["groves", "mines", "facilities", "spawns"]) {
      for (let [i, v] of draft[k].entries()) {
        const [x, y] = project(v);
        ctx.beginPath();
        if (k === "facilities") {
          ctx.fillStyle = {
            refinery: "#f2bb59",
            hospital: "#a0db9a",
            airfield: "#67c6fd",
          }[v[0]];
          ctx.strokeStyle =
            i === 0 && draft.theater?.landmark ? "#ffcb5b" : "#0e2730";
          ctx.rect(x - 7, y - 7, 14, 14);
        } else if (k === "groves") {
          ctx.fillStyle = "#233e27";
          ctx.strokeStyle = "#acbf8888";
          ctx.arc(x, y, Math.max(4, (2.5 * W) / w), 0, Math.PI * 2);
        } else if (k === "mines") {
          ctx.fillStyle = v[2] === "diamond" ? "#7cecff" : "#f2ca57";
          ctx.strokeStyle = "#4b3b24";
          ctx.moveTo(x, y - 8);
          ctx.lineTo(x + 8, y);
          ctx.lineTo(x, y + 8);
          ctx.lineTo(x - 8, y);
          ctx.closePath();
        } else {
          ctx.fillStyle = i ? "#a1dcf6" : "#ffb954";
          ctx.strokeStyle = "#0b1721";
          const r = w > 576 ? 11 : 15;
          ctx.rect(x - r, y - r, 2 * r, 2 * r);
        }
        ctx.fill();
        ctx.stroke();
        if (k === "facilities") {
          ctx.textAlign = "center";
          ctx.font = "bold 13px Arial";
          ctx.fillStyle = "#0e1b21";
          ctx.fillText(
            { refinery: "$", hospital: "+", airfield: "✈" }[v[0]],
            x,
            y + 4,
          );
        }
        if (k === "spawns") {
          ctx.textAlign = "center";
          ctx.font = w > 576 ? "bold 16px sans-serif" : "bold 20px sans-serif";
          ctx.fillStyle = "#132027";
          ctx.fillText(i + 1, x, y + (w > 576 ? 5 : 7));
        }
      }
    }
    el("counts").textContent =
      draft.spawns.length +
      " 个基地　" +
      draft.mines.length +
      " 片矿区　" +
      draft.groves.length +
      " 片障碍区　" +
      draft.facilities.length +
      " 处公共建筑";
    el("undoPoint").disabled = !history.length;
    for (let b of tools.querySelectorAll("[data-mode]"))
      b.classList.toggle(
        "active",
        b.dataset.mode === mode &&
          (!b.dataset.mineral || b.dataset.mineral === mineral),
      );
  }
  function remember() {
    if (history.length > 79) history.shift();
    history.push([
      mode,
      structuredClone(draft[mode]),
      mineral,
      draft.theater?.landmark,
    ]);
  }
  function undo() {
    if (!history.length) return;
    const [k, prev, oldType, landmark] = history.pop();
    if (draft.theater) draft.theater.landmark = landmark;
    mineral = oldType;
    draft[k] = prev;
    mode = k;
    message.textContent = "";
    draw();
  }
  function check() {
    try {
      validate(draft);
      message.textContent = "";
      return true;
    } catch (e) {
      message.textContent = e.message;
      return false;
    }
  }
  el("editMap").onclick = () => {
    draft = structuredClone(source());
    draft.facilities ??= [];
    [w, h] = draft.size;
    draft.id = "custom-" + Date.now().toString(36);
    draft.name = draft.name.slice(0, 21) + " · 副本";
    el("mapName").value = draft.name;
    history = [];
    drag = null;
    mode = "spawns";
    message.textContent = "";
    draw();
    panel.showModal();
  };
  tools.onclick = (e) => {
    if (!e.target.dataset.mode) return;
    mode = e.target.dataset.mode;
    mineral = e.target.dataset.mineral || "gold";
    draw();
  };
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    if (drag || ![0, 2].includes(e.button)) return;
    const p = locate(e),
      i = nearest(p);
    if (e.button === 2) {
      if (i < 0) return;
      remember();
      if (mode === "facilities" && i === 0 && draft.theater)
        draft.theater.landmark = "";
      draft[mode].splice(i, 1);
      draw();
      check();
      return;
    }
    if (
      i < 0 &&
      draft[mode].length >=
        { spawns: 8, mines: 64, groves: 540, facilities: 96 }[mode]
    ) {
      message.textContent = "该类别已达上限，可拖动标记或右键删除。";
      return;
    }
    remember();
    drag = { i: i < 0 ? draft[mode].length : i, id: e.pointerId };
    if (
      draft.theater &&
      mode === "facilities" &&
      i === 0 &&
      draft.facilities[0][0] !== mineral
    )
      draft.theater.landmark = "";
    canvas.setPointerCapture(e.pointerId);
    draft[mode][drag.i] =
      mode === "facilities"
        ? [mineral, ...p]
        : mode === "mines"
          ? [...p, mineral]
          : p;
    draw();
  };
  canvas.onpointermove = (e) => {
    let [x, z] = locate(e);
    el("coords").textContent = "X " + x + "　Z " + z;
    if (!drag || drag.id !== e.pointerId) return;
    draft[mode][drag.i] =
      mode === "facilities"
        ? [mineral, x, z]
        : mode === "mines"
          ? [x, z, mineral]
          : [x, z];
    draw();
  };
  canvas.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return;
    const [x, z] = draft[mode][drag.i];
    drag = null;
    if (
      check() &&
      mode === "spawns" &&
      draft.coast &&
      edgeAt(draft, x) - z > 18
    )
      message.textContent = "这里离海岸较远，建议先移动基地车或向海边扩建。";
  };
  canvas.onpointercancel = () => {
    if (drag) {
      drag = null;
      undo();
    }
  };
  el("undoPoint").onclick = undo;
  el("cancelLayout").onclick = () => panel.close();
  el("saveLayout").onclick = () => {
    draft.name = el("mapName").value.trim();
    if (!check()) return;
    try {
      add(draft);
      panel.close();
    } catch (e) {
      message.textContent = e.message;
    }
  };
}
