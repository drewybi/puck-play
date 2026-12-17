/* Puck Play — regulation rink, action renderer, 60fps play animator. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const PP = (window.PP = window.PP || {});
  let uid = 0;

  const W = 85;
  const FULL = 200;
  const HALF = 100;
  const R = 28;
  PP.RINK = { W, FULL, HALF, R };

  const COL = {
    iceA: "#F7FBFE",
    iceB: "#E7F1F8",
    red: "#C8102E",
    blue: "#0B4EA2",
    crease: "#B7D4EC",
    ink: "#16181C",
    silver: "#C5CCD3",
    board: "#121418",
    kick: "#E2B340",
    rail: "#E10600"
  };
  PP.colors = COL;

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) {
      for (const k in attrs) {
        if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
      }
    }
    if (parent) parent.appendChild(e);
    return e;
  }
  PP.el = el;

  function rinkPath(H) {
    if (H >= FULL - 1) {
      return `M ${R} 0 H ${W - R} A ${R} ${R} 0 0 1 ${W} ${R} V ${H - R} A ${R} ${R} 0 0 1 ${W - R} ${H} H ${R} A ${R} ${R} 0 0 1 0 ${H - R} V ${R} A ${R} ${R} 0 0 1 ${R} 0 Z`;
    }
    return `M ${R} 0 H ${W - R} A ${R} ${R} 0 0 1 ${W} ${R} V ${H} H 0 V ${R} A ${R} ${R} 0 0 1 ${R} 0 Z`;
  }

  function boardX(y, H) {
    let left = 0;
    let right = W;
    if (y < R) {
      const dy = R - y;
      const dx = Math.sqrt(Math.max(0, R * R - dy * dy));
      left = R - dx;
      right = W - left;
    } else if (y > H - R) {
      const dy = y - (H - R);
      const dx = Math.sqrt(Math.max(0, R * R - dy * dy));
      left = R - dx;
      right = W - left;
    }
    return [left, right];
  }

  function drawNet(g, cx, gy, toward) {
    const back = gy + toward * 4;
    const flare = 0.7 * toward;
    const d = `M ${cx - 3} ${gy} L ${cx - 3 - flare} ${back} L ${cx + 3 + flare} ${back} L ${cx + 3} ${gy} Z`;
    el("path", { d, fill: "rgba(255,255,255,.9)", stroke: COL.red, "stroke-width": 0.72, "stroke-linejoin": "round" }, g);
    for (let i = -2; i <= 2; i++) {
      el("line", {
        x1: cx + i * 0.9, y1: gy, x2: cx + i * 1.15, y2: back,
        stroke: "rgba(140,24,36,.55)", "stroke-width": 0.22
      }, g);
    }
    el("line", {
      x1: cx - 3 - flare, y1: back, x2: cx + 3 + flare, y2: back,
      stroke: COL.red, "stroke-width": 0.7, "stroke-linecap": "round"
    }, g);
    el("line", {
      x1: cx - 3, y1: gy, x2: cx + 3, y2: gy,
      stroke: COL.red, "stroke-width": 0.95, "stroke-linecap": "round"
    }, g);
  }

  function drawCrease(g, cx, gy, toward) {
    const side = 4;
    const r = 6;
    const yA = Math.sqrt(r * r - side * side);
    const y1 = gy + toward * yA;
    const sweep = 1;
    const d = `M ${cx - side} ${gy} L ${cx - side} ${y1} A ${r} ${r} 0 0 ${sweep} ${cx + side} ${y1} L ${cx + side} ${gy} Z`;
    el("path", { d, fill: COL.crease, stroke: COL.red, "stroke-width": 0.28, "stroke-linejoin": "round" }, g);
  }

  function drawTrapezoid(g, cx, gy, endY) {
    const goalHalf = 11;
    const endHalf = 14;
    el("line", { x1: cx - goalHalf, y1: gy, x2: cx - endHalf, y2: endY, stroke: COL.red, "stroke-width": 0.28 }, g);
    el("line", { x1: cx + goalHalf, y1: gy, x2: cx + endHalf, y2: endY, stroke: COL.red, "stroke-width": 0.28 }, g);
  }

  function drawFaceoff(g, cx, cy, opts) {
    opts = opts || {};
    const spot = opts.spot || COL.red;
    const ring = opts.ring || COL.red;
    if (opts.circle !== false) {
      el("circle", { cx, cy, r: 15, fill: "none", stroke: ring, "stroke-width": 0.32 }, g);
      [-3.6, 3.6].forEach((dy) => {
        el("line", { x1: cx - 17.3, y1: cy + dy, x2: cx - 15.1, y2: cy + dy, stroke: ring, "stroke-width": 0.45, "stroke-linecap": "round" }, g);
        el("line", { x1: cx + 15.1, y1: cy + dy, x2: cx + 17.3, y2: cy + dy, stroke: ring, "stroke-width": 0.45, "stroke-linecap": "round" }, g);
      });
    }
    el("circle", { cx, cy, r: opts.dot || 1, fill: spot }, g);
  }

  function drawEnd(g, H, flip) {
    const gy = flip ? H - 11 : 11;
    const toward = flip ? -1 : 1;
    const endY = flip ? H : 0;
    const spotY = flip ? H - 31 : 31;
    drawCrease(g, 42.5, gy, toward);
    drawTrapezoid(g, 42.5, gy, endY);
    drawFaceoff(g, 20.5, spotY, { ring: COL.red, spot: COL.red });
    drawFaceoff(g, 64.5, spotY, { ring: COL.red, spot: COL.red });
    drawNet(g, 42.5, gy, -toward);
    const [x1, x2] = boardX(gy, H);
    el("line", { x1, y1: gy, x2, y2: gy, stroke: COL.red, "stroke-width": 0.38 }, g);
  }

  function watermark(g, H) {
    const crest = el("g", { opacity: 0.16, "pointer-events": "none" }, g);
    if (H > 150) {
      crest.setAttribute("transform", "translate(42.5 100) scale(0.18) translate(-40 -42)");
      el("path", {
        d: "M40 3.5 L71 16.5 V38.5 C71 55.5 58.2 67.8 40 77 C21.8 67.8 9 55.5 9 38.5 V16.5 Z",
        fill: "none", stroke: "#5C6770", "stroke-width": 3.2
      }, crest);
      el("ellipse", { cx: 40, cy: 42, rx: 14, ry: 8.2, fill: "none", stroke: "#5C6770", "stroke-width": 2.4 }, crest);
    } else {
      const label = el("text", {
        x: 42.5, y: 91, "text-anchor": "middle",
        "font-family": "Barlow Condensed, Arial Narrow, sans-serif",
        "font-size": 4.6, "font-weight": 800, fill: "#5C6770", "letter-spacing": 0.7
      }, crest);
      label.textContent = "PUCK PLAY";
    }
  }

  PP.drawRink = function (svg, mode, opts) {
    opts = opts || {};
    mode = mode === "full" ? "full" : mode === "dz" ? "dz" : "oz";
    const H = mode === "full" ? FULL : HALF;
    const pad = 6.5;
    svg.setAttribute("viewBox", `${-pad} ${-pad} ${W + pad * 2} ${H + pad * 2}`);
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    svg.innerHTML = "";
    const id = "r" + ++uid;
    svg.dataset.cid = id;
    const defs = el("defs", null, svg);
    const grad = el("linearGradient", { id: id + "ice", x1: "0", y1: "0", x2: "0", y2: "1" }, defs);
    el("stop", { offset: "0", "stop-color": COL.iceA }, grad);
    el("stop", { offset: "1", "stop-color": COL.iceB }, grad);
    const clip = el("clipPath", { id: id + "clip" }, defs);
    el("path", { d: rinkPath(H) }, clip);
    [["k", COL.ink], ["r", COL.red], ["s", "#5C6770"]].forEach(([k, c]) => {
      const m = el("marker", {
        id: id + "a" + k, viewBox: "0 0 10 10", refX: 8, refY: 5,
        markerWidth: 5, markerHeight: 5, orient: "auto"
      }, defs);
      el("path", { d: "M0 0.6 L9 5 L0 9.4 z", fill: c }, m);
    });

    el("rect", { x: -pad, y: -pad, width: W + pad * 2, height: H + pad * 2, fill: "#0E1013" }, svg);
    const cx = W / 2;
    const cy = H / 2;
    el("path", {
      d: rinkPath(H),
      fill: "#1A1D22",
      stroke: COL.rail,
      "stroke-width": 2.4,
      "stroke-linejoin": "round",
      transform: `translate(${cx} ${cy}) scale(1.045) translate(${-cx} ${-cy})`
    }, svg);
    el("path", {
      d: rinkPath(H),
      fill: COL.board,
      stroke: COL.kick,
      "stroke-width": 1.15,
      "stroke-linejoin": "round"
    }, svg);

    const iceG = el("g", { "clip-path": `url(#${id}clip)` }, svg);
    el("rect", { x: -2, y: -2, width: W + 4, height: H + 4, fill: `url(#${id}ice)` }, iceG);
    el("path", {
      d: `M 0 0 L ${W * 0.42} 0 L 0 ${H * 0.28} Z`,
      fill: "rgba(255,255,255,.28)"
    }, iceG);

    const lines = el("g", null, iceG);
    if (mode === "full") {
      drawEnd(lines, H, false);
      drawEnd(lines, H, true);
      el("rect", { x: 0, y: 74.5, width: W, height: 1, fill: COL.blue }, lines);
      el("rect", { x: 0, y: 124.5, width: W, height: 1, fill: COL.blue }, lines);
      el("rect", { x: 0, y: 99.5, width: W, height: 1, fill: COL.red }, lines);
      drawFaceoff(lines, 42.5, 100, { ring: COL.blue, spot: COL.blue, dot: 0.7 });
      [[20.5, 80], [64.5, 80], [20.5, 120], [64.5, 120]].forEach(([x, y]) => {
        drawFaceoff(lines, x, y, { circle: false, spot: COL.red, dot: 0.85 });
      });
      el("path", {
        d: `M ${W} 90 A 10 10 0 0 0 ${W} 110`,
        fill: "none", stroke: COL.red, "stroke-width": 0.28
      }, lines);
      el("path", {
        d: "M 0 90 A 10 10 0 0 1 0 110",
        fill: "none", stroke: COL.red, "stroke-width": 0.28
      }, lines);
    } else {
      drawEnd(lines, HALF, false);
      el("rect", { x: 0, y: 74.5, width: W, height: 1, fill: COL.blue }, lines);
      el("rect", { x: 0, y: 99.5, width: W, height: 1, fill: COL.red }, lines);
      el("path", {
        d: "M 27.5 100 A 15 15 0 0 1 57.5 100",
        fill: "none", stroke: COL.blue, "stroke-width": 0.32
      }, lines);
      el("circle", { cx: 42.5, cy: 100, r: 0.7, fill: COL.blue }, lines);
      drawFaceoff(lines, 20.5, 80, { circle: false, spot: COL.red, dot: 0.85 });
      drawFaceoff(lines, 64.5, 80, { circle: false, spot: COL.red, dot: 0.85 });
    }
    if (opts.mark !== false) watermark(lines, H);

    const goalGlow = el("radialGradient", { id: id + "goal", cx: "50%", cy: "50%", r: "50%" }, defs);
    el("stop", { offset: "0", "stop-color": "#FF2A3C", "stop-opacity": 0.95 }, goalGlow);
    el("stop", { offset: "0.45", "stop-color": COL.red, "stop-opacity": 0.55 }, goalGlow);
    el("stop", { offset: "1", "stop-color": COL.red, "stop-opacity": 0 }, goalGlow);
    const goals = el("g", { class: "goals", "pointer-events": "none" }, svg);
    const actions = el("g", { class: "actions" }, svg);
    const props = el("g", { class: "props" }, svg);
    const players = el("g", { class: "players" }, svg);
    const overlay = el("g", { class: "overlay" }, svg);
    return { svg, id, actions, props, players, overlay, goals, H, W, mode, ice: iceG };
  };

  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  PP.ease = ease;

  function pointOn(m, from, t) {
    const to = m.to;
    if (m.via) {
      const u = 1 - t;
      const v = m.via;
      return [
        u * u * from[0] + 2 * u * t * v[0] + t * t * to[0],
        u * u * from[1] + 2 * u * t * v[1] + t * t * to[1]
      ];
    }
    return [lerp(from[0], to[0], t), lerp(from[1], to[1], t)];
  }
  PP.pointOn = pointOn;

  function sample(m, from, n) {
    const a = [];
    for (let i = 0; i <= n; i++) a.push(pointOn(m, from, i / n));
    return a;
  }
  PP.sample = sample;

  function distSeg(p, a, b) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const L = dx * dx + dy * dy || 1;
    let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  PP.distSeg = distSeg;
  PP.distToMove = function (m, from, p) {
    const pts = sample(m, from, 18);
    let best = Infinity;
    for (let i = 0; i < pts.length - 1; i++) best = Math.min(best, distSeg(p, pts[i], pts[i + 1]));
    return best;
  };

  PP.dumpVia = function (from, to) {
    if (from[1] < 26 && to[1] < 26) return [42.5, 3];
    if (from[1] > 174 && to[1] > 174) return [42.5, 197];
    const midY = (from[1] + to[1]) / 2;
    if (from[0] < 32 && to[0] < 32) return [2.4, midY];
    if (from[0] > 53 && to[0] > 53) return [82.6, midY];
    return [(from[0] + to[0]) / 2 < 42.5 ? 2.4 : 82.6, midY];
  };

  function pathFrom(pts) {
    return "M" + pts.map((p) => p[0].toFixed(2) + " " + p[1].toFixed(2)).join(" L");
  }

  function wave(pts, amp, cycles) {
    const out = [];
    const n = pts.length - 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n, i + 1)];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const L = Math.hypot(dx, dy) || 1;
      const fade = Math.sin(t * Math.PI);
      const s = Math.sin(t * Math.PI * 2 * cycles) * amp * fade;
      out.push([pts[i][0] - (dy / L) * s, pts[i][1] + (dx / L) * s]);
    }
    return out;
  }

  function offset(pts, dist) {
    const out = [];
    const n = pts.length - 1;
    for (let i = 0; i <= n; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n, i + 1)];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const L = Math.hypot(dx, dy) || 1;
      out.push([pts[i][0] - (dy / L) * dist, pts[i][1] + (dx / L) * dist]);
    }
    return out;
  }

  PP.drawMove = function (ctx, m, from, opts) {
    opts = opts || {};
    const g = el("g", { class: "act", opacity: opts.opacity == null ? 1 : opts.opacity }, ctx.actions);
    const type = m.type || "skate";
    const pts = sample(m, from, type === "back" ? 8 : 28);
    const startCut = 0.08;
    const endCut = type === "screen" ? 1 : 0.92;
    const seg = [];
    for (let i = 0; i <= 26; i++) seg.push(pointOn(m, from, lerp(startCut, endCut, i / 26)));

    if (type === "carry") {
      const cycles = Math.max(3, Math.round(Math.hypot(m.to[0] - from[0], m.to[1] - from[1]) / 7));
      el("path", { d: pathFrom(wave(seg, 1.15, cycles)), fill: "none", stroke: COL.red, "stroke-width": 0.7, "stroke-linejoin": "round", "marker-end": `url(#${ctx.id}ar)` }, g);
      el("path", { d: pathFrom(wave(seg, 0.45, cycles)), fill: "none", stroke: COL.red, "stroke-width": 0.28, opacity: 0.85 }, g);
    } else if (type === "back") {
      const n = Math.max(5, Math.round(Math.hypot(m.to[0] - from[0], m.to[1] - from[1]) / 3.2));
      const zz = [];
      for (let i = 0; i <= n; i++) {
        const t = 0.08 + 0.8 * (i / n);
        const p = pointOn(m, from, t);
        const q = pointOn(m, from, Math.min(1, t + 0.02));
        const dx = q[0] - p[0];
        const dy = q[1] - p[1];
        const L = Math.hypot(dx, dy) || 1;
        const s = (i % 2 ? 1 : -1) * 1.35 * (i === 0 || i === n ? 0 : 1);
        zz.push([p[0] - (dy / L) * s, p[1] + (dx / L) * s]);
      }
      zz.push(pointOn(m, from, 0.92));
      el("path", { d: pathFrom(zz), fill: "none", stroke: COL.ink, "stroke-width": 0.7, "stroke-linejoin": "round", "marker-end": `url(#${ctx.id}ak)` }, g);
    } else if (type === "screen") {
      el("path", { d: pathFrom(seg), fill: "none", stroke: "#5C6770", "stroke-width": 0.65, "stroke-linecap": "round" }, g);
      const b = m.to;
      const a = pointOn(m, from, 0.9);
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const L = Math.hypot(dx, dy) || 1;
      const nx = (-dy / L) * 3.6;
      const ny = (dx / L) * 3.6;
      el("line", {
        x1: b[0] + nx, y1: b[1] + ny, x2: b[0] - nx, y2: b[1] - ny,
        stroke: COL.red, "stroke-width": 1.7, "stroke-linecap": "round"
      }, g);
    } else {
      el("path", {
        d: pathFrom(seg), fill: "none", stroke: COL.ink, "stroke-width": 0.62,
        "stroke-linecap": "round", "marker-end": `url(#${ctx.id}ak)`
      }, g);
    }
    if (opts.handle) {
      el("circle", {
        cx: m.to[0], cy: m.to[1], r: 1.7, fill: "rgba(200,16,46,.25)",
        stroke: COL.red, "stroke-width": 0.45, class: "handle", "data-p": m.p
      }, g);
    }
    return g;
  };

  PP.drawPuckPlay = function (ctx, pp, from, to, opts) {
    opts = opts || {};
    const g = el("g", { class: "act puckplay", opacity: opts.opacity == null ? 1 : opts.opacity }, ctx.actions);
    const via = pp.via || (pp.kind === "dump" ? PP.dumpVia(from, to) : null);
    const m = { to, via };
    const seg = [];
    for (let i = 0; i <= 24; i++) seg.push(pointOn(m, from, i / 24));
    if (pp.kind === "shot") {
      el("path", { d: pathFrom(offset(seg, 0.55)), fill: "none", stroke: COL.red, "stroke-width": 0.72, "stroke-linecap": "round" }, g);
      el("path", { d: pathFrom(offset(seg, -0.55)), fill: "none", stroke: COL.red, "stroke-width": 0.72, "stroke-linecap": "round", "marker-end": `url(#${ctx.id}ar)` }, g);
    } else if (pp.kind === "dump") {
      el("path", {
        d: pathFrom(seg), fill: "none", stroke: "#3E4650", "stroke-width": 0.7,
        "stroke-dasharray": "0.35 1.15", "stroke-linecap": "round", "marker-end": `url(#${ctx.id}as)`
      }, g);
    } else {
      el("path", {
        d: pathFrom(seg), fill: "none", stroke: COL.red, "stroke-width": 0.7,
        "stroke-dasharray": "1.8 1.15", "stroke-linecap": "round", "marker-end": `url(#${ctx.id}ar)`
      }, g);
    }
    if (opts.handle && Array.isArray(pp.to)) {
      el("circle", {
        cx: to[0], cy: to[1], r: 1.7, fill: "rgba(200,16,46,.25)",
        stroke: COL.red, "stroke-width": 0.45, class: "phandle"
      }, g);
    }
    return g;
  };

  function isGoalie(p) {
    return p.id === "G" || p.id === "XG";
  }

  PP.drawPlayer = function (ctx, p, x, y) {
    const g = el("g", {
      class: "pl", "data-id": p.id,
      transform: `translate(${x.toFixed(2)} ${y.toFixed(2)})`,
      style: "cursor:pointer"
    }, ctx.players);
    const ours = p.team !== "X";
    const goalie = isGoalie(p);
    if (goalie) {
      el("rect", {
        x: -3.15, y: -3.15, width: 6.3, height: 6.3, rx: 1.3,
        fill: ours ? COL.red : "#1A1D22",
        stroke: COL.silver, "stroke-width": 0.55
      }, g);
    } else {
      el("circle", {
        r: 2.55,
        fill: ours ? COL.red : "#1A1D22",
        stroke: ours ? "#3A0A10" : COL.silver,
        "stroke-width": 0.38
      }, g);
    }
    const label = p.label || p.id;
    const t = el("text", {
      y: goalie ? 1.15 : 0.95,
      "text-anchor": "middle",
      "font-size": label.length > 2 ? 1.85 : 2.15,
      "font-weight": 800,
      fill: "#fff",
      "font-family": "Barlow Condensed, Arial Narrow, sans-serif"
    }, g);
    t.textContent = label;
    return g;
  };

  PP.drawPuck = function (ctx, x, y) {
    const g = el("g", { class: "puck", transform: `translate(${x.toFixed(2)} ${y.toFixed(2)})`, "pointer-events": "none" }, ctx.overlay);
    el("ellipse", { cx: 0, cy: 0.35, rx: 1.25, ry: 0.72, fill: "#07080A" }, g);
    el("ellipse", { cx: 0, cy: 0, rx: 1.25, ry: 0.72, fill: "#1A1D22", stroke: "#E6EBF0", "stroke-width": 0.2 }, g);
    el("ellipse", { cx: -0.35, cy: -0.18, rx: 0.38, ry: 0.16, fill: "#fff", opacity: 0.45 }, g);
    return g;
  };

  PP.drawProp = function (ctx, prop) {
    const g = el("g", { class: "prop", "data-id": prop.id, transform: `translate(${prop.x} ${prop.y})` }, ctx.props);
    if (prop.type === "net") {
      el("path", {
        d: "M -2.2 1.4 L -2.5 -1.6 L 2.5 -1.6 L 2.2 1.4 Z",
        fill: "rgba(255,255,255,.8)", stroke: COL.red, "stroke-width": 0.4
      }, g);
      el("line", { x1: -2.2, y1: 1.4, x2: 2.2, y2: 1.4, stroke: COL.red, "stroke-width": 0.55 }, g);
    } else {
      el("path", { d: "M 0 -1.7 L 1.35 1.2 H -1.35 Z", fill: "#E8EDF2", stroke: COL.red, "stroke-width": 0.35, "stroke-linejoin": "round" }, g);
      el("path", { d: "M 0 -1.7 L 0.45 -0.2 L -0.15 1.2", fill: COL.red }, g);
    }
    return g;
  };

  function clonePos(pos) {
    const o = {};
    Object.keys(pos).forEach((k) => { o[k] = pos[k].slice(); });
    return o;
  }

  PP.statesOf = function (play) {
    const pos = {};
    (play.players || []).forEach((p) => { pos[p.id] = [p.x, p.y]; });
    let holder = play.puck || null;
    let loose = null;
    const out = [{ pos: clonePos(pos), holder, loose }];
    (play.frames || []).forEach((f) => {
      (f.moves || []).forEach((m) => { if (pos[m.p]) pos[m.p] = m.to.slice(); });
      const pp = f.puckPlay;
      if (pp && pp.kind === "pass" && pos[pp.to]) {
        holder = pp.to;
        loose = null;
      } else if (pp && pp.kind === "dump" && typeof pp.to === "string" && pos[pp.to]) {
        holder = pp.to;
        loose = null;
      } else if (pp && (pp.kind === "shot" || pp.kind === "dump") && Array.isArray(pp.to)) {
        holder = null;
        loose = pp.to.slice();
        if (pp.kind === "dump") {
          let best = null;
          let bd = 5;
          Object.keys(pos).forEach((id) => {
            const d = Math.hypot(pos[id][0] - loose[0], pos[id][1] - loose[1]);
            if (d < bd) { bd = d; best = id; }
          });
          if (best) { holder = best; loose = null; }
        }
      }
      out.push({ pos: clonePos(pos), holder, loose: loose ? loose.slice() : null });
    });
    return out;
  };

  const PUCK_OFF = [1.7, -1.55];

  function puckOf(state, pos) {
    if (!state) return null;
    if (state.holder && pos[state.holder]) return [pos[state.holder][0] + PUCK_OFF[0], pos[state.holder][1] + PUCK_OFF[1]];
    if (state.loose) return state.loose.slice();
    return null;
  }

  function destination(pp, st, next, curPos) {
    if (!pp) return null;
    if (Array.isArray(pp.to)) return pp.to.slice();
    if (curPos && curPos[pp.to]) return curPos[pp.to].slice();
    if (next && next.pos[pp.to]) return next.pos[pp.to].slice();
    if (st.pos[pp.to]) return st.pos[pp.to].slice();
    return null;
  }

  /* Goal detection. Top net: goal line y = 11, mesh back at y = 7. Bottom net (full ice): goal line y = H - 11, back at H - 7.
     The cage narrows from 3 ft either side of centre at the goal line to 2.3 ft at the back. */
  function netFor(pt, ctx) {
    if (!pt) return null;
    const nets = [{ gy: 11, dir: -1 }];
    if (ctx.mode === "full") nets.push({ gy: ctx.H - 11, dir: 1 });
    for (const n of nets) {
      const d = (pt[1] - n.gy) * n.dir;
      if (d <= 0.05 || d > 4.1) continue;
      const half = 3 - 0.7 * Math.min(1, d / 4);
      if (Math.abs(pt[0] - 42.5) <= half + 0.1) return { gy: n.gy, dir: n.dir, back: n.gy + n.dir * 4 };
    }
    return null;
  }

  function drawGoalLight(ctx, net) {
    const g = el("g", { class: "goal-light" }, ctx.goals);
    const lampY = net.back + net.dir * 1.7;
    const half = 3 - 0.7 * 0.05;
    const y1 = net.gy + net.dir * 0.15;
    const y2 = net.back;
    const hb = 2.3;
    el("path", {
      class: "goal-wash",
      d: "M " + (42.5 - half) + " " + y1 + " L " + (42.5 - hb) + " " + y2 + " L " + (42.5 + hb) + " " + y2 + " L " + (42.5 + half) + " " + y1 + " Z",
      fill: COL.red
    }, g);
    el("ellipse", { class: "goal-glow", cx: 42.5, cy: lampY, rx: 9.5, ry: 5.2, fill: "url(#" + ctx.id + "goal)" }, g);
    el("circle", { class: "goal-ring", cx: 42.5, cy: lampY, r: 3.1, fill: "none", stroke: COL.silver, "stroke-width": 0.26 }, g);
    el("rect", { x: 40.1, y: lampY - 1.15, width: 4.8, height: 2.3, rx: 1.15, fill: "#0B0C0F", stroke: COL.silver, "stroke-width": 0.32 }, g);
    el("rect", { class: "goal-lens", x: 40.55, y: lampY - 0.72, width: 3.9, height: 1.44, rx: 0.72, fill: "#FF1E33" }, g);
    el("rect", { x: 41.1, y: lampY - 0.5, width: 1.5, height: 0.42, rx: 0.21, fill: "#fff", opacity: 0.55 }, g);
    return g;
  }

  PP.PlayView = function (svg, play, opts) {
    opts = opts || {};
    const self = this;
    this.play = play;
    this.svg = svg;
    this.t = 0;
    this.playing = false;
    this.loop = !!opts.loop;
    this.speed = opts.speed || 1;
    this.frameDur = opts.frameDur || 1450;
    this.onframe = opts.onframe || function () {};
    this.onend = opts.onend || null;
    this.ctx = null;
    this._key = "";
    this._built = null;

    function setup() {
      self.ctx = PP.drawRink(svg, play.zone || "oz", { mark: opts.logo !== false });
      self.states = PP.statesOf(play);
      self._key = "";
    }
    setup();

    function nFrames() { return (play.frames || []).length; }

    this.renderAt = function (t) {
      const n = nFrames();
      const T = Math.max(0, Math.min(n, t));
      let idx = 0;
      let u = 0;
      let arrows = false;
      if (n === 0) {
        idx = 0; u = 0; arrows = false;
      } else if (T >= n) {
        idx = n - 1; u = 1; arrows = false;
      } else {
        idx = Math.floor(T);
        u = T - idx;
        arrows = true;
      }
      const key = idx + ":" + (arrows ? "a" : "b");
      if (self._key !== key) {
        build(idx, arrows);
        self._key = key;
      }
      place(idx, u, T >= n);
      self.t = T;
      self.frame = T >= n ? n : idx;
      self.onframe(self.frame, u, T >= n);
    };

    function build(idx, arrows) {
      const ctx = self.ctx;
      ctx.actions.innerHTML = "";
      ctx.props.innerHTML = "";
      ctx.players.innerHTML = "";
      ctx.overlay.innerHTML = "";
      const st = self.states[idx];
      const next = self.states[idx + 1] || st;
      const f = (play.frames || [])[idx];
      (play.props || []).forEach((pr) => PP.drawProp(ctx, pr));
      if (f && arrows) {
        (f.moves || []).forEach((m) => {
          if (st.pos[m.p]) PP.drawMove(ctx, m, st.pos[m.p], { opacity: 0.95 });
        });
        if (f.puckPlay && st.pos[f.puckPlay.from]) {
          const to = destination(f.puckPlay, st, next);
          if (to) PP.drawPuckPlay(ctx, f.puckPlay, st.pos[f.puckPlay.from], to);
        }
      }
      self._els = {};
      (play.players || []).forEach((p) => {
        const q = st.pos[p.id] || [p.x, p.y];
        self._els[p.id] = PP.drawPlayer(ctx, p, q[0], q[1]);
      });
      self._puck = PP.drawPuck(ctx, 42.5, 50);
      self._built = idx;
    }

    function place(idx, u, done) {
      const st = self.states[idx];
      const next = self.states[Math.min(idx + 1, self.states.length - 1)];
      const f = (play.frames || [])[idx] || { moves: [], puckPlay: null };
      const eu = ease(Math.max(0, Math.min(1, u)));
      const cur = {};
      (play.players || []).forEach((p) => {
        const m = (f.moves || []).find((mv) => mv.p === p.id);
        const from = st.pos[p.id];
        const q = m && from ? pointOn(m, from, done ? 1 : eu) : from;
        cur[p.id] = q;
        if (self._els[p.id] && q) {
          self._els[p.id].setAttribute("transform", `translate(${q[0].toFixed(2)} ${q[1].toFixed(2)})`);
        }
      });
      const pp = f.puckPlay;
      let bp = null;
      const endState = done ? next : null;
      if (done) {
        bp = puckOf(next, next.pos);
      } else if (!pp) {
        bp = puckOf(st, cur);
      } else {
        const hasMoves = (f.moves || []).length > 0;
        let p0 = 0.1;
        let p1 = 1;
        if (pp.kind === "pass" && pp.early) { p0 = 0.02; p1 = 0.5; }
        else if (pp.kind === "pass" && hasMoves) { p0 = 0.46; p1 = 1; }
        else if (pp.kind === "dump") { p0 = 0.04; p1 = 0.82; }
        else if (pp.kind === "shot") { p0 = 0.18; p1 = 0.92; }
        if (u <= p0) bp = puckOf(st, cur);
        else if (u >= p1) bp = puckOf(next, next.pos);
        else {
          const uu = ease(Math.min(1, (u - p0) / (p1 - p0)));
          const a = cur[pp.from] || st.pos[pp.from];
          let b;
          if (Array.isArray(pp.to)) b = pp.to;
          else b = cur[pp.to] || (next.pos[pp.to] || st.pos[pp.to]);
          if (a && b) {
            const start = [a[0] + PUCK_OFF[0], a[1] + PUCK_OFF[1]];
            const end = pp.kind === "shot" || !next.holder
              ? b.slice()
              : [b[0] + PUCK_OFF[0], b[1] + PUCK_OFF[1]];
            const via = pp.via || (pp.kind === "dump" ? PP.dumpVia(start, end) : null);
            const q = pointOn({ to: end, via }, start, uu);
            const lift = (pp.kind === "shot" ? 1.5 : pp.kind === "pass" ? 0.7 : 0) * Math.sin(uu * Math.PI);
            bp = [q[0], q[1] - lift];
          }
        }
      }
      // Goal finish: once a shot's puck has crossed into the net, light the lamp behind that net.
      let goalNet = null;
      if (bp && next.loose) {
        const shotNow = pp && pp.kind === "shot" && (done || u >= 0.92);
        const resting = !pp && st.loose && !st.holder;
        if (shotNow || resting) goalNet = netFor(bp, self.ctx);
      }
      if (goalNet) {
        const key = String(goalNet.gy);
        if (!self._goal || self._goalKey !== key || !self._goal.isConnected) {
          if (self._goal) self._goal.remove();
          self._goal = drawGoalLight(self.ctx, goalNet);
          self._goalKey = key;
        }
      } else if (self._goal) {
        self._goal.remove();
        self._goal = null;
        self._goalKey = null;
      }
      if (self._puck) {
        if (!bp) self._puck.setAttribute("opacity", "0");
        else {
          self._puck.setAttribute("opacity", "1");
          self._puck.setAttribute("transform", `translate(${bp[0].toFixed(2)} ${bp[1].toFixed(2)})`);
        }
      }
    }

    this.play = function () {
      const n = nFrames();
      if (!n) return;
      if (self.t >= n) self.t = 0;
      self.playing = true;
      let last = 0;
      const tick = (now) => {
        if (!self.playing) return;
        if (!last) last = now;
        const dt = Math.min(34, now - last);
        last = now;
        let T = self.t + (dt / self.frameDur) * self.speed;
        if (T >= n) {
          self.renderAt(n);
          if (self.loop) {
            self.playing = false;
            self.timer = setTimeout(() => {
              if (!self.loop) return;
              self.t = 0;
              self.renderAt(0);
              self.playing = true;
              last = 0;
              self.raf = requestAnimationFrame(tick);
            }, 820);
            return;
          }
          self.playing = false;
          if (self.onend) self.onend();
          return;
        }
        self.renderAt(T);
        self.raf = requestAnimationFrame(tick);
      };
      cancelAnimationFrame(self.raf);
      self.raf = requestAnimationFrame(tick);
    };

    this.pause = function () {
      self.playing = false;
      cancelAnimationFrame(self.raf);
      clearTimeout(self.timer);
    };

    this.toggle = function () {
      if (self.playing) self.pause();
      else self.play();
    };

    this.stop = function () {
      self.pause();
    };

    this.setSpeed = function (s) { self.speed = s || 1; };

    this.glideTo = function (dest) {
      self.pause();
      const from = self.t;
      const t0 = performance.now();
      const dur = Math.max(200, Math.abs(dest - from) * self.frameDur / self.speed * 0.85);
      const step = (now) => {
        const u = Math.min(1, (now - t0) / dur);
        const e = ease(u);
        self.renderAt(from + (dest - from) * e);
        if (u < 1) self.raf = requestAnimationFrame(step);
      };
      self.raf = requestAnimationFrame(step);
    };

    this.stepForward = function () {
      const n = nFrames();
      const dest = Math.min(n, Math.floor(self.t + 0.001) + 1);
      this.glideTo(dest);
    };
    this.stepBack = function () {
      const frac = self.t - Math.floor(self.t);
      const dest = frac > 0.06 ? Math.floor(self.t) : Math.max(0, Math.floor(self.t) - 1);
      this.glideTo(dest);
    };
    this.stepTo = function (i) {
      this.pause();
      this.renderAt(Math.max(0, Math.min(nFrames(), i)));
    };

    this.renderAt(opts.startAt || 0);
  };

  PP.fmtClock = function (sec) {
    sec = Math.max(0, Math.round(sec));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m + ":" + String(s).padStart(2, "0");
  };

  let fontCssPromise = null;
  function fontCss() {
    if (!fontCssPromise) {
      fontCssPromise = fetch("assets/fonts/barlow-condensed-800.woff2")
        .then((r) => r.blob())
        .then((b) => new Promise((res) => {
          const fr = new FileReader();
          fr.onload = () => res(fr.result);
          fr.readAsDataURL(b);
        }))
        .then((data) => `@font-face{font-family:'Barlow Condensed';src:url('${data}') format('woff2');font-weight:800;}`)
        .catch(() => "");
    }
    return fontCssPromise;
  }

  PP.exportPNG = async function (svg, filename, title) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const css = await fontCss();
    const clone = svg.cloneNode(true);
    clone.setAttribute("xmlns", NS);
    const style = document.createElementNS(NS, "style");
    style.textContent = css;
    clone.insertBefore(style, clone.firstChild);
    clone.querySelectorAll(".handle,.phandle").forEach((h) => h.remove());
    const vb = svg.viewBox.baseVal;
    const scale = 8;
    const w = Math.round(vb.width * scale);
    const h = Math.round(vb.height * scale);
    const head = title ? 96 : 0;
    clone.setAttribute("width", w);
    clone.setAttribute("height", h);
    const str = new XMLSerializer().serializeToString(clone);
    const img = new Image();
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = () => rej(new Error("Could not draw the rink"));
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(str);
    });
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h + head;
    const c = cv.getContext("2d");
    c.fillStyle = "#0C0D0F";
    c.fillRect(0, 0, cv.width, cv.height);
    if (title) {
      c.fillStyle = "#C8102E";
      c.fillRect(0, head - 8, cv.width, 8);
      c.fillStyle = "#fff";
      c.font = "800 48px 'Barlow Condensed', Arial Narrow, sans-serif";
      c.textBaseline = "middle";
      c.fillText(String(title).toUpperCase(), 28, head / 2 - 2);
      c.fillStyle = "#C5CCD3";
      c.font = "700 22px Inter, sans-serif";
      c.textAlign = "right";
      c.fillText("PUCK PLAY", w - 28, head / 2 - 2);
    }
    c.drawImage(img, 0, head, w, h);
    const a = document.createElement("a");
    a.download = filename || "puck-play.png";
    a.href = cv.toDataURL("image/png");
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  PP.download = function (text, filename, type) {
    const b = new Blob([text], { type: type || "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  PP.toast = function (msg) {
    let t = document.querySelector(".toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "toast";
      t.setAttribute("role", "status");
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("show"), 2600);
  };

  PP.b64e = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  PP.b64d = (s) => {
    s = String(s).replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    return decodeURIComponent(escape(atob(s)));
  };

  PP.store = {
    get(k, d) {
      try {
        const v = localStorage.getItem("pp_" + k);
        return v ? JSON.parse(v) : d;
      } catch (e) { return d; }
    },
    set(k, v) {
      try { localStorage.setItem("pp_" + k, JSON.stringify(v)); return true; }
      catch (e) { PP.toast("This browser blocked saving — free some space and try again"); return false; }
    }
  };

  PP.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  };
  PP.slug = function (s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "puck-play";
  };
  PP.reduceMotion = function () {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  };

  document.addEventListener("DOMContentLoaded", () => {
    const t = document.querySelector(".nav-toggle");
    const l = document.querySelector(".nav-links");
    if (t && l) {
      t.addEventListener("click", () => {
        const open = l.classList.toggle("open");
        t.setAttribute("aria-expanded", open ? "true" : "false");
        t.textContent = open ? "✕" : "☰";
      });
      l.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => {
        l.classList.remove("open");
        t.setAttribute("aria-expanded", "false");
        t.textContent = "☰";
      }));
    }
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  });
})();
