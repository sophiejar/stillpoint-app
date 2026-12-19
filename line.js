// The line down the page. It wanders like a hand moving a mouse, with a 6 Hz shake added.
// The app's own engine steadies it, and more of that result is used the further down it goes.
(() => {
  const sheets = [...document.querySelectorAll(".sheet")];
  const rider = document.getElementById("rider"), still = document.getElementById("still");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const ns = "http://www.w3.org/2000/svg";
  let points = [], size = 0, width = 0, height = 0;

  const paths = sheets.map(sheet => {
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "trace");
    svg.setAttribute("aria-hidden", "true");
    const path = svg.appendChild(document.createElementNS(ns, "path"));
    sheet.prepend(svg);
    return path;
  });

  const top = el => el.getBoundingClientRect().top + scrollY;

  function draw() {
    const w = document.documentElement.clientWidth, h = document.body.scrollHeight;
    if (w === width && h === height) return;
    width = w; height = h;
    const end = still.getBoundingClientRect();
    const endX = end.left + end.width / 2, endY = end.top + scrollY + end.height / 2;
    const lane = parseFloat(getComputedStyle(sheets[0].querySelector(".in")).marginRight);
    const narrow = w <= 820, middle = w - lane / 2, sway = narrow ? 5 : lane * 0.19;
    size = narrow ? 13 : Math.min(58, lane * 0.13);

    const step = narrow ? 1.5 : 2.4, count = Math.ceil(endY / step);
    const smoother = new Stillpoint.Smoother(STILLPOINT_WEIGHTS, { minCutoff: 0.6, beta: 0.1 });
    points = [];
    for (let i = 0; i <= count; i++) {
      const y = i * step, done = i / count, t = i * Stillpoint.TICK;
      const settle = Math.min(1, Math.max(0, (done - 0.86) / 0.14));
      const wander = middle + sway * Math.sin(y / 330) + sway * 0.4 * Math.sin(y / 141 + 1);
      const x = wander + (endX - wander) * settle * settle * (3 - 2 * settle);
      // Real tremors come in bursts and never repeat exactly, so this one doesn't either.
      const burst = 0.62 + 0.28 * Math.sin(1.9 * t) + 0.2 * Math.sin(4.7 * t + 2);
      const reach = size * 1.25 * Math.max(0.12, burst) * (1 - settle);
      const beat = 2 * Math.PI * 6 * t + 1.3 * Math.sin(1.7 * t) + 0.9 * Math.sin(5.3 * t);
      const lean = 0.3 * Math.sin(2.6 * t + 1) + 0.12 * Math.sin(7.9 * t);
      const shaky = [x + reach * (Math.sin(beat) + 0.1 * Math.sin(2.3 * beat + 1)), y + reach * lean * Math.sin(beat + 0.5)];
      const steady = smoother.step(...shaky);
      const on = Math.min(1, done / 0.72);
      points.push([shaky[0] + on * (steady[0] - shaky[0]), shaky[1] + on * (steady[1] - shaky[1])]);
    }
    points.push([endX, endY]);

    sheets.forEach((sheet, i) => {
      const from = top(sheet), to = from + sheet.offsetHeight;
      const part = points.filter(p => p[1] > from - 90 && p[1] < to + 90);
      paths[i].setAttribute("d", part.length ? "M" + part.map(p => `${p[0].toFixed(1)} ${(p[1] - from).toFixed(1)}`).join("L") : "");
    });
    ride(performance.now());
  }

  // The dot sits a little above the middle of the window and trembles less as you go down.
  function ride(now) {
    if (!points.length) return;
    const limit = document.documentElement.scrollHeight - innerHeight;
    const last = points[points.length - 1][1];
    const progress = limit > 0 ? scrollY / limit : 0;
    const y = Math.min(last, scrollY + innerHeight * (0.3 + 0.4 * progress));
    const at = points[Math.min(points.length - 1, Math.round(y / last * (points.length - 1)))];
    const left = calm.matches ? 0 : Math.max(0, 1 - y / last / 0.8) * size * 0.16;
    const t = now / 1000 * 2 * Math.PI * 5;
    rider.style.transform = `translate(${at[0] + left * Math.sin(t)}px,${at[1] + left * 0.6 * Math.sin(t + 1.2)}px)`;
    rider.style.visibility = y >= last ? "hidden" : "visible";
  }

  function frame(now) {
    ride(now);
    if (!calm.matches) requestAnimationFrame(frame);
  }
  addEventListener("scroll", () => { if (calm.matches) ride(0); }, { passive: true });
  new ResizeObserver(draw).observe(document.body);
  draw();
  requestAnimationFrame(frame);
})();
