// The click test: 24 targets, 12 with smoothing and 12 without, shuffled.
(() => {
  const $ = id => document.getElementById(id);
  const arena = $("arena"), target = $("target"), pointer = $("cursor");
  const EACH = 12, RADIUS = 16;
  const smoother = new Stillpoint.Smoother(window.STILLPOINT_WEIGHTS);
  let running = false, order, round, results, goal, began, shown = [0, 0], raw = [0, 0], queue = [], clock, ready;

  const place = (el, [x, y]) => { el.style.transform = `translate(${x}px,${y}px)`; };
  const inside = e => { const b = arena.getBoundingClientRect(); return [e.clientX - b.left - arena.clientLeft, e.clientY - b.top - arena.clientTop]; };

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function nextTarget() {
    const w = arena.clientWidth, h = arena.clientHeight, old = goal || shown;
    const far = Math.min(170, w / 3);
    do goal = [40 + Math.random() * (w - 80), 40 + Math.random() * (h - 80)];
    while (Math.hypot(goal[0] - old[0], goal[1] - old[1]) < far);
    place(target, goal);
    target.className = "";
    began = performance.now();
    ready = true;
    $("count").textContent = `Dot ${round + 1} of ${order.length}`;
  }

  function start(e) {
    order = shuffle([...Array(EACH).fill(true), ...Array(EACH).fill(false)]);
    results = { true: { miss: 0, time: [] }, false: { miss: 0, time: [] } };
    round = 0; goal = null; queue = [];
    raw = shown = e.clientX || e.clientY ? inside(e) : [arena.clientWidth / 2, arena.clientHeight / 2];
    smoother.reset();
    clock = performance.now();
    running = true;
    arena.classList.add("live");
    nextTarget();
    requestAnimationFrame(loop);
  }

  // Mouse events arrive unevenly, so replay them onto the engine's steady 125 a second.
  function loop(now) {
    if (!running) return;
    if (now - clock > 250) clock = now - 8; // the tab was hidden
    while (clock < now) {
      clock += Stillpoint.TICK * 1000;
      while (queue.length && queue[0].time <= clock) raw = queue.shift().at;
      let p = raw;
      if ($("fake").checked) {
        const t = clock / 1000, size = 20 + 6 * Math.sin(1.3 * t);
        p = [p[0] + size * Math.sin(36 * t + Math.sin(t)), p[1] + 0.7 * size * Math.sin(36 * t + 1.2)];
      }
      const steady = smoother.step(...p);
      shown = order[round] ? steady : p;
    }
    place(pointer, shown);
    requestAnimationFrame(loop);
  }

  function press(e) {
    if (!running || !ready || e.button !== 0) return;
    const r = results[order[round]];
    if (Math.hypot(shown[0] - goal[0], shown[1] - goal[1]) > RADIUS) { r.miss++; return; }
    r.time.push((performance.now() - began) / 1000);
    target.className = "hit";
    ready = false;
    setTimeout(() => {
      if (!running) return;
      round++;
      round < order.length ? nextTarget() : finish();
    }, 250);
  }

  function finish() {
    running = false;
    arena.classList.remove("live");
    $("count").textContent = "";
    const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
    const on = results[true], off = results[false];
    const line = off.miss > on.miss ? `You missed ${off.miss - on.miss} fewer with Stillpoint on.`
      : off.miss < on.miss ? `You missed ${on.miss - off.miss} more with Stillpoint on. The app can be fitted to your hand, which may help.`
      : "You missed the same number either way.";
    $("result").innerHTML = `<p><strong>${line}</strong></p><table><tr><th></th><th scope="col">Missed clicks</th><th scope="col">Time per dot</th></tr>
      <tr><th scope="row">Stillpoint off</th><td>${off.miss}</td><td>${mean(off.time).toFixed(1)} s</td></tr>
      <tr><th scope="row">Stillpoint on</th><td>${on.miss}</td><td>${mean(on.time).toFixed(1)} s</td></tr></table>`;
    const copy = document.createElement("button");
    copy.className = "button"; copy.id = "copy"; copy.textContent = "Copy my result";
    copy.style.marginBottom = "14px";
    const score = `Stillpoint click test${$("fake").checked ? " (pretend shake)" : ""}: off ${off.miss} missed, ${mean(off.time).toFixed(1)} s per dot. On ${on.miss} missed, ${mean(on.time).toFixed(1)} s per dot.`;
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(score); copy.textContent = "Copied"; }
      catch { copy.replaceWith(score); }
    };
    $("result").append(copy);
    $("start").textContent = "Take it again";
    $("start").focus({ preventScroll: true });
  }

  arena.addEventListener("pointermove", e => {
    if (!running) return;
    for (const c of (e.getCoalescedEvents?.() || [e])) queue.push({ time: c.timeStamp, at: inside(c) });
  });
  arena.addEventListener("pointerdown", press);
  $("start").onclick = start;
  addEventListener("keydown", e => {
    if (e.key === "Escape" && running) {
      running = false; arena.classList.remove("live"); $("count").textContent = "Test stopped.";
    }
  });
})();
