/* Sudoku hint page. Each puzzle page sets window.PUZZLE = {id, book, no, level, n, br, bc,
   puzzle, solution, steps:[{t, p:[cell,d]|null, e:[[cell,d]...], f:[cells], h1, h2, h3, x, lp}]}.
   Hints use the precomputed logical path: the next move is the first placement step whose cell
   is still empty in the reader's grid. Every step before it is then valid in the reader's grid. */
(function () {
  "use strict";
  const P = window.PUZZLE;
  const N = P.n, BR = P.br, BC = P.bc;
  const KEY = "sdk-hint-" + P.id;
  const givens = [...P.puzzle].map(ch => (ch === "." ? 0 : +ch));
  const sol = [...P.solution].map(Number);
  const KIDS = P.book === "k";

  const T = KIDS ? {
    intro: "Hi! I'm Prof. Bamboo. Copy the numbers you've already written into this grid (tap a cell, then a number). Then press <b>Give me a hint</b> and I'll help with your next step!",
    hint: "Give me a hint", more: "More help, please", check: "Check my numbers", clear: "Start again",
    reveal: "Show this cell's answer", put: "Write it in for me",
    lvl: ["Hint 1: where to look", "Hint 2: which trick", "Hint 3: the answer"],
    wrong: n => `Oops! ${n} number${n > 1 ? "s are" : " is"} not right (shown in red). Fix ${n > 1 ? "them" : "it"} first, then ask for a hint.`,
    allGood: "Everything you wrote is correct. Great job! ⭐",
    solved: "You solved it! Amazing work! 🎉",
    notes: "This one is tricky! You may need to cross out these tiny helper numbers first:",
    lesson: p => `Need a reminder? See page ${p} in your book.`,
    how: "How do we know?", cellSel: "Tap an empty cell first.",
    steps: "All the steps (to find your place)", stepsHelp: "Find the first step whose cell is still empty in your book. That is your next move! Steps for cells you've filled here are crossed out.",
    note: "Crossing-out step",
    helpTitle: "How does this page work?",
    help: `<ol><li><b>Copy your numbers:</b> tap an empty cell, then tap a number. ⌫ rubs one out.</li>
<li><b>Give me a hint</b> shows where to look. Press <b>More help, please</b> for the trick, then again for the answer. <b>Write it in for me</b> puts it in.</li>
<li><b>Check my numbers</b> shows wrong numbers in red.</li>
<li><b>Show this cell's answer:</b> tap a cell first.</li>
<li><b>All the steps</b> (at the bottom) lists every move. Tap one to see its hints.</li>
<li>Your numbers are saved on this device. <b>Start again</b> wipes them.</li></ol>`,
  } : {
    intro: "Optional: enter the digits you've already placed (tap a cell, then a digit) so the hint matches exactly where you are. Then press <b>Hint</b>.",
    hint: "Hint", more: "More", check: "Check my grid", clear: "Clear", reveal: "Reveal cell", put: "Place it",
    lvl: ["Hint 1 · Where to look", "Hint 2 · Technique", "Hint 3 · The move"],
    wrong: n => `${n} entr${n > 1 ? "ies are" : "y is"} incorrect (in red). Fix ${n > 1 ? "them" : "it"} first — hints assume a correct grid.`,
    allGood: "All entries correct so far.",
    solved: "Solved. Well done!",
    notes: "Earlier eliminations this move may rely on (for cells still empty in your grid):",
    lesson: p => `Technique explained on page ${p}.`,
    how: "Why this digit", cellSel: "Select an empty cell first.",
    steps: "Full solving path", stepsHelp: "Find the first step whose cell is still empty in your grid — that is a valid next move. Steps for cells filled here are struck through.",
    note: "Elimination",
    helpTitle: "How to use this page",
    help: `<ol><li><b>Enter your placed digits</b> (tap a cell, then a digit; on a keyboard, digits, arrows and Backspace). Pencil marks aren't needed.</li>
<li><b>Hint</b> gives the next logical move: where to look → technique (with the book page) → the move and its reasoning. <b>Place it</b> enters the digit.</li>
<li><b>Check my grid</b> marks wrong entries in red; Hint runs the same check first.</li>
<li><b>Reveal cell</b> shows the selected cell's digit and why.</li>
<li><b>Full solving path</b> (below) lists every move; completed ones are struck through, and tapping one opens its hints.</li>
<li>Entries are saved in this browser only. <b>Clear</b> resets them.</li></ol>`,
  };

  let grid = load() || givens.slice();
  let sel = -1, hint = null, wrong = new Set(), revealed = new Set();
  const $ = s => document.querySelector(s);

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.length === N * N) return s.map((v, i) => givens[i] || v);
    } catch (e) { /* ignore */ }
    return null;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(grid)); } catch (e) { /* ignore */ } }
  const rc = c => (KIDS ? `row ${Math.floor(c / N) + 1}, column ${c % N + 1}` : `R${Math.floor(c / N) + 1}C${c % N + 1}`);

  function firstOpen() { return P.steps.findIndex(s => s.p && !grid[s.p[0]]); }
  function notesFor(k) {
    return P.steps.slice(0, k).filter(s => !s.p && s.e.some(([c]) => !grid[c]));
  }

  // ------------------------------------------------------------------ rendering
  function renderGrid() {
    const g = $("#grid");
    g.style.gridTemplateColumns = `repeat(${N}, 1fr)`;
    g.innerHTML = "";
    const st = hint ? P.steps[hint.k] : null;
    const area = new Set(st && hint.level >= 1 ? st.f : []);
    const target = st && hint.level >= 3 && st.p ? st.p[0] : -1;
    for (let i = 0; i < N * N; i++) {
      const r = Math.floor(i / N), c = i % N;
      const d = document.createElement("button");
      d.className = "cell";
      if (c % BC === BC - 1 && c !== N - 1) d.classList.add("br");
      if (r % BR === BR - 1 && r !== N - 1) d.classList.add("bb");
      if (givens[i]) d.classList.add("given");
      else if (grid[i]) d.classList.add("user");
      if (revealed.has(i)) d.classList.add("revealed");
      if (wrong.has(i)) d.classList.add("wrong");
      if (area.has(i)) d.classList.add("area");
      if (i === sel) d.classList.add("sel");
      if (i === target) { d.classList.add("target"); d.textContent = st.p[1]; }
      else d.textContent = grid[i] || "";
      d.setAttribute("aria-label", rc(i));
      d.onclick = () => { sel = i; renderGrid(); };
      g.appendChild(d);
    }
    renderSteps();
  }

  function renderPad() {
    const pad = $("#pad");
    pad.innerHTML = "";
    for (let d = 1; d <= N; d++) {
      const b = document.createElement("button");
      b.textContent = d;
      b.onclick = () => enter(d);
      pad.appendChild(b);
    }
    const x = document.createElement("button");
    x.textContent = "⌫"; x.title = "Erase"; x.className = "erase";
    x.onclick = () => enter(0);
    pad.appendChild(x);
  }

  function enter(d) {
    if (sel < 0 || givens[sel]) return;
    grid[sel] = d;
    wrong.delete(sel); revealed.delete(sel);
    if (hint && P.steps[hint.k].p && P.steps[hint.k].p[0] === sel) hint = null;
    save(); renderGrid();
    if (!grid.includes(0) && grid.every((v, i) => v === sol[i])) say(T.solved, "ok");
  }

  function say(html, cls) {
    const h = $("#hint");
    h.className = "panel " + (cls || "");
    h.innerHTML = html;
  }

  function lessonLine(st) { return st.lp ? `<p class="lesson">📖 ${T.lesson(st.lp)}</p>` : ""; }

  function renderHint() {
    const st = P.steps[hint.k];
    const notes = notesFor(hint.k);
    let html = `<div class="lvl">${T.lvl[hint.level - 1]}</div><p>${st.h1}</p>`;
    if (hint.level >= 2) html += `<p><b>${st.h2}</b></p>` + lessonLine(st);
    if (hint.level >= 3) {
      if (notes.length) {
        html += `<p class="small">${T.notes}</p><ul class="notes">` +
          notes.map(s => `<li><b>${s.t}:</b> ${s.x}</li>`).join("") + "</ul>";
      }
      html += `<p>${st.x}</p>`;
      html += `<button class="primary" id="putit">${T.put}</button>`;
    } else {
      if (hint.level === 1 && notes.length) html += `<p class="small">${KIDS ? "(This one is tricky — it needs tiny helper numbers.)" : "(Requires candidate eliminations first.)"}</p>`;
      html += `<button class="primary" id="more">${T.more}</button>`;
    }
    say(html);
    const more = $("#more");
    if (more) more.onclick = () => { hint.level++; renderHint(); renderGrid(); };
    const put = $("#putit");
    if (put) put.onclick = () => {
      const [c, d] = st.p;
      grid[c] = d; revealed.add(c); hint = null; save(); renderGrid();
      say(KIDS ? "Done! Now try to find the next one yourself. 💪" : "Placed. Carry on!");
    };
  }

  // ------------------------------------------------------------------ actions
  function onHint() {
    wrong = new Set(grid.map((v, i) => (v && v !== sol[i] ? i : -1)).filter(i => i >= 0));
    if (wrong.size) { hint = null; renderGrid(); say(T.wrong(wrong.size), "bad"); return; }
    const k = firstOpen();
    if (k < 0) { hint = null; renderGrid(); say(T.solved, "ok"); return; }
    if (!hint || hint.k !== k) hint = { k, level: 1 };
    renderHint(); renderGrid();
  }

  function onCheck() {
    wrong = new Set(grid.map((v, i) => (v && v !== sol[i] ? i : -1)).filter(i => i >= 0));
    renderGrid();
    say(wrong.size ? T.wrong(wrong.size) : T.allGood, wrong.size ? "bad" : "ok");
  }

  function onReveal() {
    if (sel < 0 || givens[sel]) { say(T.cellSel); return; }
    const c = sel;
    grid[c] = sol[c]; revealed.add(c); wrong.delete(c); hint = null; save(); renderGrid();
    const st = P.steps.find(s => s.p && s.p[0] === c);
    say(`<p><b>${rc(c)} = ${sol[c]}</b></p>` + (st ? `<p class="small">${T.how}:</p><p>${st.x}</p>` + lessonLine(st) : ""));
  }

  function onClear() {
    if (!confirm(KIDS ? "Clear your numbers and start again?" : "Clear all your entries?")) return;
    grid = givens.slice(); wrong.clear(); revealed.clear(); hint = null; save(); renderGrid();
    say(T.intro);
  }

  function renderSteps() {
    const ol = $("#steps");
    if (!ol) return;
    ol.innerHTML = "";
    P.steps.forEach((s, i) => {
      const li = document.createElement("li");
      if (s.p) {
        li.innerHTML = `${rc(s.p[0])} <span class="tag">${s.t}</span>`;
        if (grid[s.p[0]]) li.classList.add("done");
      } else {
        li.innerHTML = `<i>${T.note}</i> <span class="tag">${s.t}</span>`;
        li.classList.add("note");
        if (!s.e.some(([c]) => !grid[c])) li.classList.add("done");
      }
      li.onclick = () => { hint = { k: i, level: 1 }; renderHint(); renderGrid(); window.scrollTo({ top: 0, behavior: "smooth" }); };
      ol.appendChild(li);
    });
  }

  document.addEventListener("keydown", e => {
    if (sel < 0) return;
    if (/^[1-9]$/.test(e.key) && +e.key <= N) enter(+e.key);
    else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") enter(0);
    else if (e.key.startsWith("Arrow")) {
      const r = Math.floor(sel / N), c = sel % N;
      const m = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      sel = ((r + m[0] + N) % N) * N + ((c + m[1] + N) % N);
      renderGrid(); e.preventDefault();
    }
  });

  $("#b-hint").textContent = T.hint; $("#b-hint").onclick = onHint;
  $("#b-check").textContent = T.check; $("#b-check").onclick = onCheck;
  $("#b-reveal").textContent = T.reveal; $("#b-reveal").onclick = onReveal;
  $("#b-clear").textContent = T.clear; $("#b-clear").onclick = onClear;
  $("#help-title").textContent = T.helpTitle; $("#help-body").innerHTML = T.help;
  $("#steps-title").textContent = T.steps; $("#steps-help").textContent = T.stepsHelp;
  renderPad(); renderGrid(); say(T.intro);
})();
