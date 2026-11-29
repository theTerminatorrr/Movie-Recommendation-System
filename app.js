(function () {
  "use strict";

  var DATA_URL = "data/movies.json";
  var PAGE = 5;                       // matches shown first; "Show more" reveals the rest
  var QUICK = ["Interstellar", "Inception", "The Dark Knight", "Frozen", "Get Out", "La La Land"];
  var STORE = "reelmatch-watchlist";

  var $ = function (id) { return document.getElementById(id); };
  var input = $("q"), go = $("go"), form = $("form"), list = $("suggest");
  var statusEl = $("status"), results = $("results");

  var movies = [], nbrs = [], norm = [], keyToIdx = {}, activeIdx = -1;
  var saved = loadSaved();

  /* GitHub link: edit it once in index.html; the footer copy follows it */
  $("github2").href = $("github").href;

  /* ---------- helpers ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function setStatus(msg, isError) { statusEl.textContent = msg; statusEl.className = "status" + (isError ? " error" : ""); }
  function keyOf(i) { return movies[i][0] + "|" + movies[i][1]; }
  function reduced() { return matchMedia("(prefers-reduced-motion: reduce)").matches; }

  /* ---------- watchlist (localStorage, optional) ---------- */
  function loadSaved() {
    try { var v = JSON.parse(localStorage.getItem(STORE) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function persist() { try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch (e) {} }
  function isSaved(i) { return saved.indexOf(keyOf(i)) > -1; }
  function toggleSave(i) {
    var k = keyOf(i), p = saved.indexOf(k);
    if (p > -1) saved.splice(p, 1); else saved.push(k);
    persist(); syncSaved();
  }
  function syncSaved() {
    document.querySelectorAll("[data-save]").forEach(function (b) {
      var on = isSaved(+b.dataset.save);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      if (b.classList.contains("save")) b.lastChild.textContent = on ? "Saved to watchlist" : "Save to watchlist";
    });
    var c = $("wcount");
    c.hidden = !saved.length; c.textContent = saved.length;
    renderWatchlist();
  }

  /* ---------- tile art (generated, no images needed) ---------- */
  var PAL = {
    "Action": ["#ff7a2e", "#ffd08a"], "Adventure": ["#2fd3a0", "#c8ff9a"], "Animation": ["#5fd8ff", "#ffd1f0"],
    "Comedy": ["#ffd166", "#ff9e6b"], "Crime": ["#8fa3ba", "#ff6b6b"], "Documentary": ["#9be3c4", "#e9f5a8"],
    "Drama": ["#b98cff", "#ff9ec8"], "Family": ["#7de0ff", "#ffe08a"], "Fantasy": ["#a78bfa", "#6ff3e0"],
    "History": ["#d6a56b", "#ffe3b8"], "Horror": ["#ff3b3b", "#8a2bd0"], "Music": ["#ff7ad9", "#7ab8ff"],
    "Mystery": ["#7aa2ff", "#c8b6ff"], "Romance": ["#ff8fb8", "#ffc9a0"], "Science Fiction": ["#4aa8ff", "#ffb067"],
    "TV Movie": ["#9aa7b8", "#d7c6ff"], "Thriller": ["#ff4d6d", "#4a7bff"], "War": ["#c9a15e", "#7f9a6a"],
    "Western": ["#e0894a", "#ffd58a"]
  };
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h; }
  function paint(node, mv) {
    var p1 = PAL[mv[3][0]] || ["#8fa3ba", "#ffb067"], p2 = PAL[mv[3][1]] || p1, h = hash(mv[0]);
    node.style.setProperty("--c1", p1[0]); node.style.setProperty("--c2", p2[1] === p1[1] ? p1[1] : p2[0]);
    node.style.setProperty("--x", (12 + (h % 62)) + "%"); node.style.setProperty("--y", (8 + ((h >> 8) % 40)) + "%");
  }

  var STAR = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.300l-5.900 3.200 1.200-6.500L2.500 9.400l6.600-.9z"/></svg>';
  var MARK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.500h12v17l-6-4.200-6 4.200z"/></svg>';

  function tile(i, matchPct, onClick) {
    var mv = movies[i], t = el("button", "tile" + (matchPct != null ? " has-match" : ""));
    t.type = "button"; paint(t, mv);
    var r = el("span", "rate"); r.innerHTML = STAR; r.appendChild(document.createTextNode(mv[2] ? mv[2].toFixed(1) : "–"));
    t.appendChild(r);
    t.appendChild(el("strong", "t", mv[0]));
    if (matchPct != null) t.appendChild(el("span", "match", matchPct + "% match"));
    if (onClick) t.addEventListener("click", onClick);
    return t;
  }
  function bookmark(i) {
    var b = el("button", "mark"); b.type = "button"; b.innerHTML = MARK; b.dataset.save = i;
    b.setAttribute("aria-label", "Save " + movies[i][0] + " to watchlist");
    b.setAttribute("aria-pressed", isSaved(i) ? "true" : "false");
    b.addEventListener("click", function () { toggleSave(i); });
    return b;
  }
  function card(i, matchPct) {
    var mv = movies[i], li = el("li", "card");
    var t = tile(i, matchPct, function () { choose(i); });
    t.setAttribute("aria-label", mv[0] + ". Find movies similar to this one.");
    li.append(t, bookmark(i));
    li.appendChild(el("p", "sub", [mv[1] || "", mv[3].slice(0, 2).join(", ")].filter(Boolean).join("  ·  ")));
    return li;
  }
  function fill(container, idxs, asRow) {
    container.innerHTML = "";
    var holder = asRow ? container : el("ul", "grid");
    idxs.forEach(function (i) { holder.appendChild(asRow ? asArticle(card(i)) : card(i)); });
    if (!asRow) container.appendChild(holder);
  }
  function asArticle(li) { var d = el("div", "card"); while (li.firstChild) d.appendChild(li.firstChild); return d; }

  /* ---------- load ---------- */
  fetch(DATA_URL)
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) {
      movies = d.m; nbrs = d.n;
      movies.forEach(function (m, i) { norm.push(normalize(m[0])); keyToIdx[keyOf(i)] = i; });
      saved = saved.filter(function (k) { return keyToIdx[k] != null; });
      input.disabled = false; go.disabled = false; setStatus("");
      renderPicks(); renderRows(); setupBrowse(); syncSaved();
    })
    .catch(function () {
      setStatus("Couldn’t load the movie data. If you opened index.html straight from a folder, run a local server instead (see README), or deploy the site.", true);
    });

  function renderPicks() {
    var box = $("picks");
    QUICK.forEach(function (name) {
      var i = norm.indexOf(normalize(name)); if (i < 0) return;
      var b = el("button", "chip", name); b.type = "button";
      b.addEventListener("click", function () { choose(i); });
      box.appendChild(b);
    });
  }
  function renderRows() {
    var pop = [], fresh = [];
    for (var i = 0; i < movies.length && (pop.length < 12 || fresh.length < 12); i++) {
      if (pop.length < 12) pop.push(i);
      if (fresh.length < 12 && movies[i][1] >= 2023) fresh.push(i);
    }
    fill($("popRow"), pop, true); fill($("newRow"), fresh, true);
  }

  /* ---------- search ---------- */
  function normalize(s) {
    return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function bigrams(s) { var m = {}, n = 0; s = " " + s + " "; for (var i = 0; i < s.length - 1; i++) { var g = s.substr(i, 2); m[g] = (m[g] || 0) + 1; n++; } return { m: m, n: n }; }
  function dice(a, b) { var sh = 0; for (var g in a.m) if (b.m[g]) sh += Math.min(a.m[g], b.m[g]); return (2 * sh) / (a.n + b.n); }

  function search(query, limit) {
    var q = normalize(query); if (!q) return [];
    var qn = q.replace(/^the /, ""), hits = [];
    for (var i = 0; i < norm.length; i++) {
      var t = norm[i], tn = t.replace(/^the /, ""), s = 0;
      if (t === q || tn === qn) s = 100;
      else if (t.indexOf(q) === 0 || tn.indexOf(qn) === 0) s = 80;
      else if (t.indexOf(" " + q) > -1) s = 65;
      else if (t.indexOf(q) > -1) s = 50;
      if (s) hits.push([i, s - i / 1e4]);
    }
    if (hits.length < limit && q.length > 2) {
      var qb = bigrams(q), seen = {};
      hits.forEach(function (h) { seen[h[0]] = 1; });
      for (var j = 0; j < norm.length; j++) { if (seen[j]) continue; var d = dice(qb, bigrams(norm[j])); if (d >= 0.45) hits.push([j, d * 40]); }
    }
    hits.sort(function (a, b) { return b[1] - a[1]; });
    return hits.slice(0, limit).map(function (h) { return h[0]; });
  }

  function openList(items) {
    list.innerHTML = ""; activeIdx = -1;
    if (!items.length) { closeList(); return; }
    items.forEach(function (idx, k) {
      var li = el("li"); li.id = "opt" + k; li.setAttribute("role", "option"); li.dataset.idx = idx;
      li.append(el("span", "", movies[idx][0]), el("small", "", movies[idx][1] || ""));
      list.appendChild(li);
    });
    list.hidden = false; input.setAttribute("aria-expanded", "true");
  }
  function closeList() { list.hidden = true; list.innerHTML = ""; activeIdx = -1; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); }
  function highlight(n) {
    var o = list.children; if (!o.length) return;
    activeIdx = (n + o.length) % o.length;
    for (var i = 0; i < o.length; i++) o[i].setAttribute("aria-selected", i === activeIdx ? "true" : "false");
    input.setAttribute("aria-activedescendant", o[activeIdx].id);
  }
  input.addEventListener("input", function () { setStatus(""); openList(search(input.value, 6)); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); if (list.hidden) openList(search(input.value, 6)); highlight(activeIdx + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); highlight(activeIdx - 1); }
    else if (e.key === "Escape") closeList();
    else if (e.key === "Enter" && activeIdx > -1) { e.preventDefault(); choose(+list.children[activeIdx].dataset.idx); }
  });
  list.addEventListener("mousedown", function (e) { var li = e.target.closest("li"); if (li) { e.preventDefault(); choose(+li.dataset.idx); } });
  document.addEventListener("click", function (e) { if (!form.contains(e.target)) closeList(); });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var q = input.value.trim();
    if (!q) { setStatus("Type a movie title to get started.", true); return; }
    var f = search(q, 1);
    if (!f.length) { notFound(q); return; }
    choose(f[0]);
  });

  /* ---------- results ---------- */
  function choose(i, count) {
    closeList(); input.value = movies[i][0]; setStatus("");
    renderResults(i, count || PAGE);
    results.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
  }

  function personLink(name) {
    var b = el("button", "link", name); b.type = "button";
    b.addEventListener("click", function () { browseBy(name); });
    return b;
  }

  function renderResults(i, count) {
    var mv = movies[i];
    results.hidden = false; results.innerHTML = "";

    var f = el("div", "feature");
    var t = tile(i, null); t.tabIndex = -1; t.setAttribute("aria-hidden", "true");
    f.appendChild(t);
    var info = el("div", "info");
    info.appendChild(el("p", "kicker", "Because you watched"));
    info.appendChild(el("h2", "", mv[0]));
    info.appendChild(el("p", "facts", [mv[1] || "", mv[2] ? "★ " + mv[2].toFixed(1) : "", mv[3].join(", ")].filter(Boolean).join("  ·  ")));
    info.appendChild(el("p", "", mv[4]));
    var cast = el("p", "facts"); cast.appendChild(el("b", "", "Cast"));
    mv[5].forEach(function (n, k) { if (k) cast.appendChild(document.createTextNode(", ")); cast.appendChild(personLink(n)); });
    info.appendChild(cast);
    if (mv[6]) { var dir = el("p", "facts"); dir.appendChild(el("b", "", "Director")); dir.appendChild(personLink(mv[6])); info.appendChild(dir); }
    var save = el("button", "save"); save.type = "button"; save.dataset.save = i;
    save.append(el("span", "", ""), el("span", "", isSaved(i) ? "Saved to watchlist" : "Save to watchlist"));
    save.firstChild.innerHTML = MARK;
    save.setAttribute("aria-pressed", isSaved(i) ? "true" : "false");
    save.addEventListener("click", function () { toggleSave(i); });
    info.appendChild(save);
    f.appendChild(info);
    results.appendChild(f);

    results.appendChild(el("h2", "sec", "Recommendations for you"));
    var recs = nbrs[i].slice(0, count), holder = el("ul", "grid");
    recs.forEach(function (r) { holder.appendChild(card(r[0], r[1])); });
    results.appendChild(holder);

    if (count < nbrs[i].length) {
      var more = el("button", "more glass", "Show " + (nbrs[i].length - count) + " more"); more.type = "button";
      more.addEventListener("click", function () { renderResults(i, nbrs[i].length); });
      results.appendChild(more);
    }
    syncSavedButtonsOnly();
  }
  function syncSavedButtonsOnly() {
    document.querySelectorAll("[data-save]").forEach(function (b) { b.setAttribute("aria-pressed", isSaved(+b.dataset.save) ? "true" : "false"); });
  }

  function notFound(q) {
    results.hidden = false; results.innerHTML = "";
    results.appendChild(el("h2", "sec", "No match for “" + q + "”"));
    results.appendChild(el("p", "empty", "Check the spelling or try a shorter title. The catalogue holds 9,937 popular films up to mid-2023, so newer releases won’t appear."));
    results.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
  }

  /* ---------- browse by genre / year / actor / director ---------- */
  var fGenre = $("fGenre"), fYear = $("fYear"), fActor = $("fActor"), fDir = $("fDir"), found = $("found");

  function setupBrowse() {
    var genres = {}, years = {}, actors = {}, dirs = {};
    movies.forEach(function (m) {
      m[3].forEach(function (g) { genres[g] = 1; });
      if (m[1]) years[m[1]] = 1;
      m[5].forEach(function (a) { actors[a] = (actors[a] || 0) + 1; });
      if (m[6]) dirs[m[6]] = (dirs[m[6]] || 0) + 1;
    });
    Object.keys(genres).sort().forEach(function (g) { var o = el("option", "", g); o.value = g; fGenre.appendChild(o); });
    Object.keys(years).sort(function (a, b) { return b - a; }).forEach(function (y) { var o = el("option", "", y); o.value = y; fYear.appendChild(o); });
    fillDatalist($("actors"), actors, 3); fillDatalist($("directors"), dirs, 2);

    var m = $("mosaic"), cols = Object.keys(PAL), n = 0;
    for (var r = 0; r < 7; r++) for (var c = 0; c < 16; c++) {
      var d = el("i", "dia"), p = PAL[cols[(r * 5 + c * 3) % cols.length]];
      d.style.left = (c * 122 + (r % 2) * 61) + "px"; d.style.top = (r * 61) + "px";
      d.style.background = "linear-gradient(" + (135 + n * 17) + "deg," + p[0] + "," + p[1] + ")"; n++;
      m.appendChild(d);
    }
  }
  function fillDatalist(dl, counts, min) {
    Object.keys(counts).filter(function (k) { return counts[k] >= min; }).sort().forEach(function (k) { var o = document.createElement("option"); o.value = k; dl.appendChild(o); });
  }

  function runFilters() {
    var g = fGenre.value, y = fYear.value, a = fActor.value.trim().toLowerCase(), d = fDir.value.trim().toLowerCase();
    found.hidden = false; found.innerHTML = "";
    if (!g && !y && !a && !d) {
      found.appendChild(el("p", "empty", "Pick at least one filter, then choose Show movies."));
      return;
    }
    var hits = [];
    for (var i = 0; i < movies.length; i++) {
      var m = movies[i];
      if (g && m[3].indexOf(g) < 0) continue;
      if (y && String(m[1]) !== y) continue;
      if (a && !m[5].some(function (n) { return n.toLowerCase().indexOf(a) > -1; })) continue;
      if (d && m[6].toLowerCase().indexOf(d) < 0) continue;
      hits.push(i);
    }
    found.appendChild(el("h2", "sec", hits.length ? hits.length + (hits.length === 1 ? " movie found" : " movies found") : "No movies match these filters"));
    if (hits.length) {
      var holder = el("div"); fill(holder, hits.slice(0, 12), false); found.appendChild(holder);
      if (hits.length > 12) found.appendChild(el("p", "empty", "Showing the 12 most popular. Add another filter to narrow it down."));
    } else found.appendChild(el("p", "empty", "Try removing a filter. Actor matches use the three top-billed cast of each film."));
    syncSavedButtonsOnly();
    if (!reduced()) found.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  $("filters").addEventListener("submit", function (e) { e.preventDefault(); runFilters(); });

  function browseBy(name) {
    fGenre.value = ""; fYear.value = ""; fActor.value = ""; fDir.value = "";
    var isDir = movies.some(function (m) { return m[6] === name; });
    if (isDir) fDir.value = name; else fActor.value = name;
    runFilters();
    $("browse").scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
  }

  /* ---------- watchlist ---------- */
  function renderWatchlist() {
    var box = $("wlist"); if (!box || !movies.length) return;
    box.innerHTML = "";
    if (!saved.length) { box.appendChild(el("p", "empty", "Nothing saved yet. Tap the bookmark on any film to keep it here.")); return; }
    var holder = el("div"); fill(holder, saved.map(function (k) { return keyToIdx[k]; }), false);
    box.appendChild(holder);
  }
})();
