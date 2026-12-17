// Camera gestures use the playable canvas bounds. The top bar and build panel are outside.
export function cameraControls(
  canvas,
  map,
  { world, shift, locate, center, isSelecting },
) {
  let drag = null,
    mini = null,
    dx = 0,
    dy = 0,
    entered = 0;
  const edge = 28;
  const reset = () => {
    dx = dy = 0;
    entered = 0;
  };
  const stop = () => {
    reset();
    drag = mini = null;
    map.style.cursor = "";
    canvas.style.cursor = "";
  };
  const strength = (d) => Math.min(1, Math.max(0, 1 - d / edge)) ** 1.4;
  function edgeMove(e) {
    if (
      drag ||
      mini !== null ||
      isSelecting() ||
      e.target !== canvas ||
      e.pointerType === "touch" ||
      e.buttons
    ) {
      reset();
      return;
    }
    const box = canvas.getBoundingClientRect();
    let x = strength(box.right - e.clientX) - strength(e.clientX - box.left);
    let y = strength(box.bottom - e.clientY) - strength(e.clientY - box.top);
    if (!x && !y) return reset();
    if (!dx && !dy) entered = performance.now();
    dx = x;
    dy = y;
  }
  canvas.addEventListener("pointerdown", (e) => {
    reset();
    if (e.button !== 1 || isSelecting()) return;
    e.preventDefault();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  });
  canvas.addEventListener("auxclick", (e) => e.preventDefault());
  canvas.addEventListener("mousedown", (e) => {
    if (e.button === 1) e.preventDefault();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!(e.buttons & 4)) return stop();
    const delta = world(drag.x, drag.y, true).sub(
      world(e.clientX, e.clientY, true),
    );
    shift(delta.x, delta.z);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  for (let name of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(name, (e) => {
      if (drag?.id === e.pointerId) stop();
    });
    map.addEventListener(name, (e) => {
      if (mini === e.pointerId) stop();
    });
  }
  map.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || drag) return;
    e.preventDefault();
    reset();
    mini = e.pointerId;
    map.setPointerCapture(mini);
    map.style.cursor = "grabbing";
    center(locate(e));
  });
  map.addEventListener("pointermove", (e) => {
    if (e.pointerId === mini) center(locate(e));
  });
  window.addEventListener("pointermove", edgeMove);
  window.addEventListener("blur", stop);
  document.addEventListener("mouseleave", reset);
  canvas.addEventListener("pointerleave", reset);
  function speed(now) {
    // A short dwell avoids accidental scrolling when crossing to the sidebar.
    const factor =
      Math.max(0, Math.min(1, (now - entered - 70) / 105)) /
      Math.max(1, Math.hypot(dx, dy));
    return [dx * factor, dy * factor];
  }
  function cursor() {
    if (drag) return "grabbing";
    if (!dx && !dy) return "";
    return (
      (dy < 0 ? "n" : dy > 0 ? "s" : "") +
      (dx < 0 ? "w" : dx > 0 ? "e" : "") +
      "-resize"
    );
  }
  return { speed, cursor, reset: stop, dragging: () => !!drag || mini !== null };
}
