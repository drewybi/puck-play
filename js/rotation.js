(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  if (!$("#rotGrid") || !window.PP) return;

  const FORMATS = {
    "3x20": { periods: 3, mins: 20, name: "3 × 20 min periods" },
    "3x15": { periods: 3, mins: 15, name: "3 × 15 min periods" },
    "3x12": { periods: 3, mins: 12, name: "3 × 12 min periods" }
  };
  const FORDER = ["F1", "F2", "F3", "F4"];
  const DORDER = ["D1", "D2", "D3"];
  const GORDER = ["G1", "G2"];
  const sk = (num, name) => ({ num, name });

  function demoLines() {
    return {
      F1: { LW: sk("12", "Jake Moreau"), C: sk("9", "Owen Hale"), RW: sk("17", "Nolan Briggs") },
      F2: { LW: sk("19", "Sam Keefe"), C: sk("11", "Marcus Lind"), RW: sk("22", "Tyrell Boone") },
      F3: { LW: sk("7", "Evan Cho"), C: sk("14", "Drew Paley"), RW: sk("21", "Cole Ibarra") },
      F4: { LW: sk("28", "Nate Russo"), C: sk("10", "Will Harper"), RW: sk("18", "Josh Adeyemi") },
      D1: { LD: sk("5", "Alex Morin"), RD: sk("4", "Chris Dallaire") },
      D2: { LD: sk("8", "Ben Kovacs"), RD: sk("2", "Riley Shaw") },
      D3: { LD: sk("6", "Matt Esposito"), RD: sk("3", "Quinn Adler") },
      G1: sk("31", "Logan Price"),
      G2: sk("35", "Ethan Walsh")
    };
  }
  function demoUnits() {
    return {
      PP1: [sk("12", "Jake Moreau"), sk("9", "Owen Hale"), sk("17", "Nolan Briggs"), sk("5", "Alex Morin"), sk("4", "Chris Dallaire")],
      PP2: [sk("19", "Sam Keefe"), sk("11", "Marcus Lind"), sk("22", "Tyrell Boone"), sk("8", "Ben Kovacs"), sk("2", "Riley Shaw")],
      PK1: [sk("9", "Owen Hale"), sk("7", "Evan Cho"), sk("5", "Alex Morin"), sk("4", "Chris Dallaire")],
      PK2: [sk("11", "Marcus Lind"), sk("18", "Josh Adeyemi"), sk("8", "Ben Kovacs"), sk("2", "Riley Shaw")]
    };
  }
  function fresh() {
    return { team: "Harbour U16", opp: "North Shore", format: "3x20", shift: 60, lines: demoLines(), units: demoUnits(), shifts: [] };
  }
  function planOf(S) {
    const f = FORMATS[S.format] || FORMATS["3x20"];
    const total = f.mins * 60;
    const n = Math.max(1, Math.round(total / (+S.shift || 60)));
    return { periods: f.periods, mins: f.mins, name: f.name, n, len: total / n, total };
  }
  function pick(keys, count, prev) {
    const sorted = keys.slice().sort((a, b) => (count[a] - count[b]) || (keys.indexOf(a) - keys.indexOf(b)));
    const choice = sorted.find((k) => k !== prev) || sorted[0];
    count[choice]++;
    return choice;
  }
  function autoShifts(S) {
    const plan = planOf(S);
    const fCount = { F1: 0, F2: 0, F3: 0, F4: 0 };
    const dCount = { D1: 0, D2: 0, D3: 0 };
    const shifts = [];
    for (let p = 0; p < plan.periods; p++) {
      const row = [];
      let prevF = null;
      let prevD = null;
      for (let s = 0; s < plan.n; s++) {
        const f = pick(FORDER, fCount, prevF);
        const d = pick(DORDER, dCount, prevD);
        row.push({ f, d, g: p === 1 ? "G2" : "G1" });
        prevF = f;
        prevD = d;
      }
      shifts.push(row);
    }
    return shifts;
  }
  function migrate(raw) {
    const S = Object.assign(fresh(), raw || {});
    if (!FORMATS[S.format]) S.format = "3x20";
    if (![45, 60, 90].includes(+S.shift)) S.shift = 60;
    S.shift = +S.shift;
    S.lines = Object.assign(demoLines(), S.lines || {});
    FORDER.forEach((id) => { S.lines[id] = Object.assign(demoLines()[id], (S.lines[id] || {})); });
    DORDER.forEach((id) => { S.lines[id] = Object.assign(demoLines()[id], (S.lines[id] || {})); });
    S.lines.G1 = Object.assign(sk("31", "Logan Price"), S.lines.G1 || {});
    S.lines.G2 = Object.assign(sk("35", "Ethan Walsh"), S.lines.G2 || {});
    S.units = Object.assign(demoUnits(), S.units || {});
    const plan = planOf(S);
    const ok = Array.isArray(S.shifts) && S.shifts.length === plan.periods && S.shifts.every((row) => row && row.length === plan.n);
    if (!ok) S.shifts = autoShifts(S);
    return S;
  }

  let S = migrate(PP.store.get("rotation", null));
  let currentId = PP.store.get("rotationId", null);

  function saveCurrent() {
    PP.store.set("rotation", S);
    if (currentId) PP.store.set("rotationId", currentId);
  }
  function cycle(cur, order, dir) {
    let i = order.indexOf(cur);
    if (i < 0) i = 0;
    return order[(i + (dir || 1) + order.length * 4) % order.length];
  }
  function blanks() {
    const missing = [];
    FORDER.forEach((line) => ["LW", "C", "RW"].forEach((pos) => {
      if (!S.lines[line][pos].name) missing.push(line + " " + pos);
    }));
    DORDER.forEach((line) => ["LD", "RD"].forEach((pos) => {
      if (!S.lines[line][pos].name) missing.push(line + " " + pos);
    }));
    return missing;
  }

  function renderMatrix() {
    const plan = planOf(S);
    let h = "<thead><tr><th class='lab'></th>";
    for (let p = 0; p < plan.periods; p++) h += "<th class='q' colspan='" + plan.n + "'>P" + (p + 1) + "</th>";
    h += "</tr><tr><th class='lab'></th>";
    for (let p = 0; p < plan.periods; p++) {
      for (let s = 0; s < plan.n; s++) {
        const start = plan.total * (1 - s / plan.n);
        const end = plan.total * (1 - (s + 1) / plan.n);
        h += "<th class='tick'><span>" + PP.fmtClock(start) + "–" + PP.fmtClock(end) + "</span></th>";
      }
    }
    h += "</tr></thead><tbody>";
    const rows = [
      ["Forwards", "f"],
      ["Defence", "d"],
      ["Goalie", "g"]
    ];
    rows.forEach(([label, key]) => {
      h += "<tr><td class='lab'>" + label + "</td>";
      S.shifts.forEach((period, pi) => {
        period.forEach((sh, si) => {
          const val = sh[key];
          h += "<td class='cell " + val + "' data-p='" + pi + "' data-s='" + si + "' data-k='" + key + "'>" + val + "</td>";
        });
      });
      h += "</tr>";
    });
    h += "</tbody>";
    $("#rotGrid").innerHTML = h;
  }

  function usage() {
    const plan = planOf(S);
    const map = {};
    const touch = (key, p, s) => {
      if (!map[key]) map[key] = [];
      map[key].push({ p, s });
    };
    S.shifts.forEach((period, p) => {
      period.forEach((sh, s) => {
        touch(sh.f, p, s);
        touch(sh.d, p, s);
        touch(sh.g, p, s);
      });
    });
    return { plan, map };
  }

  function restOf(list) {
    if (!list || list.length < 2) return { avg: null, min: null, doubles: 0 };
    const gaps = [];
    let doubles = 0;
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1];
      const b = list[i];
      if (a.p !== b.p) continue;
      if (b.s === a.s + 1) doubles++;
      gaps.push((b.s - a.s - 1) * planOf(S).len);
    }
    if (!gaps.length) return { avg: null, min: null, doubles };
    return { avg: gaps.reduce((s, n) => s + n, 0) / gaps.length, min: Math.min.apply(null, gaps), doubles };
  }

  function renderIce() {
    const { plan, map } = usage();
    const fTarget = plan.periods * plan.total / 4;
    const dTarget = plan.periods * plan.total / 3;
    const rows = [];
    FORDER.forEach((line) => ["LW", "C", "RW"].forEach((pos) => rows.push({ line, pos, sk: S.lines[line][pos], kind: "F" })));
    DORDER.forEach((line) => ["LD", "RD"].forEach((pos) => rows.push({ line, pos, sk: S.lines[line][pos], kind: "D" })));
    rows.push({ line: "G1", pos: "G", sk: S.lines.G1, kind: "G" });
    rows.push({ line: "G2", pos: "G", sk: S.lines.G2, kind: "G" });
    let doubles = 0;
    const gMax = Math.max((map.G1 || []).length, (map.G2 || []).length, 1) * plan.len;
    const body = rows.map((r) => {
      const list = map[r.line] || [];
      const ice = list.length * plan.len;
      const target = r.kind === "F" ? fTarget : r.kind === "D" ? dTarget : gMax;
      const rest = restOf(list);
      if (r.kind !== "G") doubles += rest.doubles;
      const pct = Math.max(4, Math.min(100, (ice / target) * 100));
      const cls = r.kind === "G" ? "" : ice > target * 1.12 ? "over" : ice < target * 0.88 ? "low" : "";
      const restTxt = r.kind === "G"
        ? (list.length ? "in net" : "—")
        : (rest.min == null ? "—" : PP.fmtClock(rest.min) + (rest.doubles ? " · no rest" : ""));
      return "<tr><td class='who'>" + PP.esc(r.sk.num) + " " + PP.esc(r.sk.name || "—") + "<div class='pos'>" + r.line + " · " + r.pos + "</div></td><td>" + PP.fmtClock(ice) + "</td><td>" + restTxt + "</td><td><div class='minbar " + cls + "'><div style='width:" + pct.toFixed(1) + "%'></div></div></td></tr>";
    }).join("");
    $("#iceBody").innerHTML = body;
    const act = rows.filter((r) => r.kind !== "G" && r.sk.name).length;
    $("#rPlayers").textContent = String(act);
    $("#rTarget").textContent = PP.fmtClock(fTarget) + " F · " + PP.fmtClock(dTarget) + " D";
    $("#rShifts").textContent = plan.n + " × " + PP.fmtClock(plan.len);
    const miss = blanks();
    const status = $("#rStatus");
    if (miss.length) status.innerHTML = "<span class='tag defense'>Name missing: " + PP.esc(miss.slice(0, 3).join(", ")) + "</span>";
    else if (doubles) status.innerHTML = "<span class='tag breakout'>" + doubles + " double-shift" + (doubles > 1 ? "s" : "") + "</span>";
    else status.innerHTML = "<span class='tag offense'>Even strength balanced</span>";
    $("#printHead").textContent = S.team + " vs " + S.opp + " — " + plan.name + " · " + S.shift + "s shifts";
  }

  function renderLines() {
    const block = (id, positions) => {
      const slots = positions.map((pos) => {
        const s = S.lines[id][pos];
        return "<div class='slot'><span class='poslab'>" + pos + "</span><input data-line='" + id + "' data-pos='" + pos + "' data-f='num' value='" + PP.esc(s.num) + "' aria-label='" + id + " " + pos + " number'><input data-line='" + id + "' data-pos='" + pos + "' data-f='name' value='" + PP.esc(s.name) + "' aria-label='" + id + " " + pos + " name'></div>";
      }).join("");
      return "<div class='line'><div class='tagline'>" + id + "</div><div class='slots " + (positions.length === 3 ? "three" : positions.length === 2 ? "two" : "one") + "'>" + slots + "</div></div>";
    };
    let html = "<h3>Forward lines</h3>";
    FORDER.forEach((id) => { html += block(id, ["LW", "C", "RW"]); });
    html += "<h3 style='margin-top:1rem'>Defence pairs</h3>";
    DORDER.forEach((id) => { html += block(id, ["LD", "RD"]); });
    html += "<h3 style='margin-top:1rem'>Goalies</h3>";
    ["G1", "G2"].forEach((id) => {
      const s = S.lines[id];
      html += "<div class='line'><div class='tagline'>" + id + "</div><div class='slots one'><div class='slot'><span class='poslab'>G</span><input data-line='" + id + "' data-f='num' value='" + PP.esc(s.num) + "' aria-label='" + id + " number'><input data-line='" + id + "' data-f='name' value='" + PP.esc(s.name) + "' aria-label='" + id + " name'></div></div></div>";
    });
    $("#lineEditor").innerHTML = html;
    const unit = (id, n) => {
      const arr = S.units[id] || [];
      while (arr.length < n) arr.push(sk("", ""));
      S.units[id] = arr.slice(0, n);
      const slots = arr.slice(0, n).map((s, i) => "<div class='slot'><span class='poslab'>" + (i + 1) + "</span><input data-unit='" + id + "' data-i='" + i + "' data-f='num' value='" + PP.esc(s.num) + "' aria-label='" + id + " number " + (i + 1) + "'><input data-unit='" + id + "' data-i='" + i + "' data-f='name' value='" + PP.esc(s.name) + "' aria-label='" + id + " name " + (i + 1) + "'></div>").join("");
      return "<div class='unit'><h4>" + id + "</h4><div class='slots one'>" + slots + "</div></div>";
    };
    $("#unitEditor").innerHTML = unit("PP1", 5) + unit("PP2", 5) + unit("PK1", 4) + unit("PK2", 4);
  }

  function renderBench() {
    const plan = planOf(S);
    const { map } = usage();
    const lineRow = (id, positions) => {
      const names = positions.map((pos) => {
        const s = S.lines[id][pos];
        return PP.esc(s.num) + " " + PP.esc(s.name);
      }).join(" · ");
      const ice = ((map[id] || []).length * plan.len);
      return "<tr><td><b>" + id + "</b></td><td>" + names + "</td><td>" + PP.fmtClock(ice) + "</td></tr>";
    };
    let forwards = FORDER.map((id) => lineRow(id, ["LW", "C", "RW"])).join("");
    let defence = DORDER.map((id) => lineRow(id, ["LD", "RD"])).join("");
    const g1 = (map.G1 || []).length * plan.len;
    const g2 = (map.G2 || []).length * plan.len;
    const unitLine = (id) => "<div><b>" + id + "</b> " + (S.units[id] || []).filter((s) => s.name).map((s) => PP.esc(s.num) + " " + PP.esc(s.name)).join(", ") + "</div>";
    const order = S.shifts.map((period, i) => {
      return "<div><b>P" + (i + 1) + "</b> " + period.map((sh) => sh.f + "/" + sh.d).join("  ") + "</div>";
    }).join("");
    $("#benchCard").innerHTML =
      "<div class='bench'><div><h3>Even strength</h3><table><tbody>" + forwards + defence +
      "<tr><td><b>G1</b></td><td>" + PP.esc(S.lines.G1.num) + " " + PP.esc(S.lines.G1.name) + "</td><td>" + PP.fmtClock(g1) + "</td></tr>" +
      "<tr><td><b>G2</b></td><td>" + PP.esc(S.lines.G2.num) + " " + PP.esc(S.lines.G2.name) + "</td><td>" + PP.fmtClock(g2) + "</td></tr>" +
      "</tbody></table></div><div><h3>Special teams</h3>" + unitLine("PP1") + unitLine("PP2") + unitLine("PK1") + unitLine("PK2") +
      "<h3 style='margin-top:1rem'>Shift order</h3><div class='shift-order'>" + order + "</div></div></div>";
  }

  function renderAll() {
    $("#rTeam").value = S.team;
    $("#rOpp").value = S.opp;
    $("#rFormat").value = S.format;
    $("#rShift").value = String(S.shift);
    renderMatrix();
    renderIce();
    renderLines();
    renderBench();
    saveCurrent();
    refreshSaves();
  }

  function refreshSaves() {
    const sel = $("#rMine");
    if (!sel) return;
    const list = PP.store.get("rotations", []);
    const cur = sel.value;
    sel.innerHTML = "<option value=''>Saved rotations (" + list.length + ")</option>" +
      list.map((r) => "<option value='" + PP.esc(r.id) + "'>" + PP.esc(r.title) + "</option>").join("");
    if (currentId) sel.value = currentId;
    else sel.value = cur || "";
  }

  $("#rotGrid").addEventListener("click", (e) => {
    const cell = e.target.closest("td.cell");
    if (!cell) return;
    const p = +cell.dataset.p;
    const s = +cell.dataset.s;
    const k = cell.dataset.k;
    const order = k === "f" ? FORDER : k === "d" ? DORDER : GORDER;
    const dir = e.shiftKey || e.altKey ? -1 : 1;
    S.shifts[p][s][k] = cycle(S.shifts[p][s][k], order, dir);
    renderMatrix();
    renderIce();
    renderBench();
    saveCurrent();
  });
  $("#rotGrid").addEventListener("contextmenu", (e) => {
    const cell = e.target.closest("td.cell");
    if (!cell) return;
    e.preventDefault();
    const p = +cell.dataset.p;
    const s = +cell.dataset.s;
    const k = cell.dataset.k;
    const order = k === "f" ? FORDER : k === "d" ? DORDER : GORDER;
    S.shifts[p][s][k] = cycle(S.shifts[p][s][k], order, -1);
    renderMatrix();
    renderIce();
    renderBench();
    saveCurrent();
  });

  $("#lineEditor").addEventListener("input", (e) => {
    const line = e.target.dataset.line;
    const f = e.target.dataset.f;
    if (!line || !f) return;
    if (line === "G1" || line === "G2") S.lines[line][f] = e.target.value;
    else S.lines[line][e.target.dataset.pos][f] = e.target.value;
    renderIce();
    renderBench();
    saveCurrent();
  });
  $("#unitEditor").addEventListener("input", (e) => {
    const id = e.target.dataset.unit;
    if (!id) return;
    const i = +e.target.dataset.i;
    S.units[id][i][e.target.dataset.f] = e.target.value;
    renderBench();
    saveCurrent();
  });

  function applySetup(rebuild) {
    S.team = $("#rTeam").value;
    S.opp = $("#rOpp").value;
    S.format = $("#rFormat").value;
    S.shift = +$("#rShift").value;
    if (rebuild) S.shifts = autoShifts(S);
    renderAll();
  }
  $("#rTeam").addEventListener("input", () => { S.team = $("#rTeam").value; $("#printHead").textContent = S.team + " vs " + S.opp; saveCurrent(); renderBench(); });
  $("#rOpp").addEventListener("input", () => { S.opp = $("#rOpp").value; saveCurrent(); renderBench(); });
  $("#rFormat").addEventListener("change", () => {
    if (!confirm("Change the period length and rebuild an even rotation?")) { $("#rFormat").value = S.format; return; }
    applySetup(true);
    PP.toast("Rotation rebuilt for " + FORMATS[S.format].name);
  });
  $("#rShift").addEventListener("change", () => {
    if (!confirm("Change the shift length and rebuild an even rotation?")) { $("#rShift").value = String(S.shift); return; }
    applySetup(true);
    PP.toast("Shifts rebuilt around " + S.shift + " seconds");
  });
  $("#rEqual").onclick = () => { S.shifts = autoShifts(S); renderAll(); PP.toast("Ice time balanced across lines and pairs"); };
  $("#rClear").onclick = () => {
    S.shifts = S.shifts.map((period) => period.map(() => ({ f: "F1", d: "D1", g: "G1" })));
    renderAll();
  };
  $("#rDemo").onclick = () => {
    if (!confirm("Reset lineup, special teams, and shifts to the demo?")) return;
    const team = S.team;
    const opp = S.opp;
    S = fresh();
    S.team = team;
    S.opp = opp;
    S.shifts = autoShifts(S);
    currentId = null;
    renderAll();
    PP.toast("Demo lineup loaded");
  };
  $("#rPrint").onclick = () => window.print();
  $("#rExport").onclick = () => {
    PP.download(JSON.stringify({ app: "puck-play", kind: "rotation", v: 1, rotation: S }, null, 2), PP.slug(S.team + "-rotation") + ".json");
    PP.toast("Rotation JSON downloaded");
  };
  $("#rImport").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        const rot = data.rotation || data;
        if (!rot.lines || !rot.shifts) throw new Error("Not a line rotation");
        S = migrate(rot);
        currentId = null;
        renderAll();
        PP.toast("Rotation imported");
      } catch (err) { PP.toast("That file is not a line rotation"); }
    };
    r.readAsText(f);
    e.target.value = "";
  });
  $("#rSave").onclick = () => {
    const title = ($("#rTitle").value || "").trim() || (S.team + " vs " + S.opp);
    const list = PP.store.get("rotations", []);
    if (!currentId) currentId = "r" + Date.now();
    const item = { id: currentId, title, rotation: JSON.parse(JSON.stringify(S)), savedAt: Date.now() };
    const i = list.findIndex((r) => r.id === currentId);
    if (i >= 0) list[i] = item;
    else list.unshift(item);
    PP.store.set("rotations", list);
    PP.store.set("rotationId", currentId);
    if (PP.auth && PP.auth.isSignedIn()) PP.auth.saveRotation(item);
    $("#rTitle").value = title;
    refreshSaves();
    PP.toast((PP.auth && PP.auth.isSignedIn() ? "Saved & synced: " : "Saved: ") + title);
  };
  $("#rMine").addEventListener("change", (e) => {
    const id = e.target.value;
    if (!id) return;
    const item = PP.store.get("rotations", []).find((r) => r.id === id);
    if (!item) return;
    S = migrate(item.rotation);
    currentId = item.id;
    $("#rTitle").value = item.title || "";
    renderAll();
    PP.toast("Loaded: " + item.title);
  });
  $("#rDel").onclick = () => {
    if (!currentId) return PP.toast("Save the rotation first, or pick one from the list");
    if (!confirm("Delete this saved rotation?")) return;
    const delId = currentId;
    const list = PP.store.get("rotations", []).filter((r) => r.id !== delId);
    PP.store.set("rotations", list);
    if (PP.auth && PP.auth.isSignedIn()) PP.auth.deleteRotation(delId);
    currentId = null;
    PP.store.set("rotationId", null);
    $("#rTitle").value = "";
    refreshSaves();
    PP.toast("Deleted");
  };

  function loadByParam() {
    const rid = new URLSearchParams(location.search).get("rot");
    if (!rid) return;
    const item = PP.store.get("rotations", []).find((r) => r.id === rid);
    if (!item) return;
    S = migrate(item.rotation);
    currentId = item.id;
    $("#rTitle").value = item.title || "";
    renderAll();
  }
  window.addEventListener("pp:synced", () => { refreshSaves(); loadByParam(); });
  loadByParam();
  renderAll();
})();
