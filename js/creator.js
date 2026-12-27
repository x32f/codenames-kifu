// 棋譜の作成・編集パネル。
// スクショ・ログは省略できる（何も入れずに「読み取る」を押すと、空の盤面から始まる）。編集画面は、読み取り後・編集の開始後に出る。
(() => {
  const $ = (id) => document.getElementById(id);
  const { parseLog, readImage, buildTurns, turnsToActions, isGameOver, validateCards, renderCells, cellsFromLog, defaultCells, JA } = window.KifuImporter;
  const TEAM = { red: "赤", blue: "青" };

  let cells = defaultCells();
  let turns = [];
  let logTurns = null; // ログから読み取ったターン（「作り直す」用）
  let mode = "create"; // create | edit
  let original = null; // 編集中の棋譜のハッシュ
  let busy = false;

  const sayRead = (msg, error = false) => { $("importStatus").textContent = msg; $("importStatus").classList.toggle("error", error); };
  const sayCreate = (msg, error = false) => { $("createStatus").textContent = msg; $("createStatus").classList.toggle("error", error); };

  // ---------- ターンの編集モデル ----------
  // 1ターン = { team, skipped（時間切れ：ヒントを出せなかった）, word, count, cards（選んだカードの番号の列）, ended（推測終了） }
  // 「ターン終了」と、途中の時間切れ（⏱）は、保存するときに規則で自動で決める（importer.js の turnsToActions）。
  function toTurns(actions) {
    const out = [];
    let cur = null;
    const begin = (team, extra = {}) => { cur = { team, skipped: false, word: "", count: 1, cards: [], ended: false, ...extra }; out.push(cur); };
    for (const a of actions) {
      if (a.type === "clue") begin(a.team, { word: a.word, count: a.count });
      else if (a.type === "endTurn") cur = null;
      else if (a.type === "timeout") { if (!cur) begin(a.team, { skipped: true }); } // ターンの途中の時間切れは、自動で決めるので読み飛ばす
      else {
        if (!cur) begin(a.team);
        if (a.type === "guess") cur.cards.push(a.cardIndex);
        else if (a.type === "check") cur.ended = true;
      }
    }
    return out;
  }

  const firstTeam = () => {
    const n = (c) => cells.filter((x) => x.color === c).length;
    return n("blue") > n("red") ? "blue" : "red";
  };
  const opposite = (t) => (t === "red" ? "blue" : "red");

  // カード選択の上限：ヒントの枚数+1（0と∞は上限なし）
  const limitOf = (t) => (Number.isFinite(t.count) && t.count >= 1 ? t.count + 1 : Infinity);

  // 空欄のカードは「#番号」で表す
  const cardLabel = (i) => {
    const w = cells[i].word.trim();
    return `${w ? `${i + 1}. ${w}` : `#${i + 1}`}（${JA[cells[i].color]}）`;
  };

  function freeCard() {
    const picked = new Set(turns.filter((t) => !t.skipped).flatMap((t) => t.cards)); // 時間切れのターンの内容は、保存されないので除く
    const free = cells.findIndex((_, i) => !picked.has(i));
    return free < 0 ? 0 : free;
  }

  // ---------- 部品 ----------
  function el(tag, props = {}, ...kids) {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  }

  function select(options, value, onChange, label, className = "") {
    const s = el("select", { ariaLabel: label, className });
    for (const [v, text] of options) s.add(new Option(text, v, false, String(v) === String(value)));
    s.addEventListener("change", () => onChange(s.value));
    return s;
  }

  function button(text, title, onClick, disabled = false, className = "") {
    const b = el("button", { type: "button", textContent: text, title, ariaLabel: title, disabled, className });
    b.addEventListener("click", onClick);
    return b;
  }

  function checkbox(label, checked, onChange, disabled = false) {
    const input = el("input", { type: "checkbox", checked, disabled });
    input.addEventListener("change", () => onChange(input.checked));
    return el("label", { className: "turn-check" }, input, label);
  }

  // ---------- ドラッグでの並べ替え ----------
  // 取っ手（⠿）をつかんで、入れたい位置で離す。マウスでも指でも動く（ポインターイベント）。
  // container の子（selector に合うもの）を並べ替え、離したときに onMove(元の位置, 新しい位置) を呼ぶ。
  function startReorder(e, { container, selector, from, label, onMove }) {
    const handle = e.currentTarget;
    if (e.button || handle.getAttribute("aria-disabled") === "true") return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    const items = [...container.querySelectorAll(selector)];
    const src = items[from];
    src.classList.add("dragging");
    const ghost = el("div", { className: "drag-ghost", textContent: label });
    document.body.append(ghost);
    let ins = from, last = e, raf = 0, marked = null;
    const mark = () => {
      marked?.classList.remove("drop-before", "drop-after");
      marked = null;
      if ((ins > from ? ins - 1 : ins) === from) return; // 元の位置に戻るだけなら、印は出さない
      marked = ins < items.length ? items[ins] : items.at(-1);
      marked.classList.add(ins < items.length ? "drop-before" : "drop-after");
    };
    const move = (ev) => {
      last = ev;
      ghost.style.left = `${ev.clientX + 12}px`;
      ghost.style.top = `${ev.clientY + 12}px`;
      // 指（カーソル）より上に中心がある要素の数 = 入れたい位置
      ins = items.filter((it) => { const r = it.getBoundingClientRect(); return r.top + r.height / 2 < ev.clientY; }).length;
      // リストから大きく外れた位置では、動かさない（誤って先頭や末尾に移ってしまうのを防ぐ）
      const area = container.getBoundingClientRect();
      if (ev.clientY < area.top - 60 || ev.clientY > area.bottom + 60) ins = from;
      mark();
    };
    // 画面の上下の端に近づけている間は、自動でスクロールする
    const tick = () => {
      const y = last.clientY, dy = y < 70 ? -6 : y > window.innerHeight - 70 ? 6 : 0;
      if (dy) { window.scrollBy(0, dy); move(last); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const end = (commit) => {
      cancelAnimationFrame(raf);
      for (const [type, fn] of [["pointermove", move], ["pointerup", up], ["pointercancel", cancel], ["lostpointercapture", cancel]]) handle.removeEventListener(type, fn);
      ghost.remove();
      src.classList.remove("dragging");
      marked?.classList.remove("drop-before", "drop-after");
      const to = ins > from ? ins - 1 : ins;
      if (commit && to !== from) onMove(from, to);
    };
    const up = () => end(true);
    const cancel = () => end(false);
    for (const [type, fn] of [["pointermove", move], ["pointerup", up], ["pointercancel", cancel], ["lostpointercapture", cancel]]) handle.addEventListener(type, fn);
    move(e);
  }

  // 並べ替えの取っ手は左側（「ターン1」「1.」の位置）に、削除の✕は右端に置く（押し間違いを防ぐため、離して配置する）
  function reorderHandle(label, options) {
    const h = el("span", { className: "reorder-handle", textContent: "⠿", title: "ドラッグして並べ替え", ariaLabel: label });
    h.setAttribute("role", "button");
    h.addEventListener("pointerdown", (e) => startReorder(e, options));
    return h;
  }

  const moveItem = (list, from, to) => { const [x] = list.splice(from, 1); list.splice(to, 0, x); };

  // ---------- 画面 ----------
  // 2枚のカードを入れ替える。カードを選んでいたターンの内容も、カードに合わせて付け替える
  function swapCells(i, j) {
    [cells[i], cells[j]] = [cells[j], cells[i]];
    for (const t of turns) t.cards = t.cards.map((c) => (c === i ? j : c === j ? i : c));
    renderBoard();
    renderTurns();
  }

  function renderBoard() { renderCells($("importBoard"), cells, { onSwap: swapCells }); }

  function renderTurns() {
    const box = $("editTurns");
    box.innerHTML = "";
    turns.forEach((t, n) => {
      const limit = limitOf(t), g = t.cards.length, full = !t.skipped && g >= limit;
      if (full) t.ended = false; // 上限に達したターンは自動で終わるので、推測終了は付けられない
      const block = el("div", { className: `turn-block team-${t.team}` });

      block.append(el("div", { className: "turn-head" },
        reorderHandle(`ターン${n + 1}をドラッグして並べ替え`, { container: box, selector: ":scope > .turn-block", from: n, label: `ターン${n + 1}`, onMove: (f, to) => { moveItem(turns, f, to); renderTurns(); } }),
        el("span", { className: "turn-title", textContent: `ターン${n + 1}` }),
        select(Object.entries(TEAM), t.team, (v) => { t.team = v; renderTurns(); }, `ターン${n + 1}のチーム`),
        checkbox("時間切れ", t.skipped, (v) => { t.skipped = v; renderTurns(); }),
        button("✕", "このターンを削除", () => { turns.splice(n, 1); renderTurns(); }, false, "del")));

      if (t.skipped) {
        block.append(el("p", { className: "shortcut-hint", textContent: "ヒントを出せないまま、時間切れでスキップされたターンです。" }));
        box.append(block);
        return;
      }

      const word = el("input", { type: "text", value: t.word, placeholder: "ヒントの単語", ariaLabel: `ターン${n + 1}のヒント` });
      word.addEventListener("input", () => { t.word = word.value; });
      const counts = [...Array.from({ length: 10 }, (_, k) => [k, String(k)]), ["inf", "∞"]];
      block.append(el("div", { className: "turn-clue" }, word,
        select(counts, t.count === Infinity ? "inf" : t.count, (v) => { t.count = v === "inf" ? Infinity : Number(v); renderTurns(); }, `ターン${n + 1}の枚数`),
        el("span", { className: `turn-limit${g > limit ? " over" : ""}`, textContent: Number.isFinite(limit) ? `カード選択 ${g} / ${limit}` : `カード選択 ${g}（上限なし）` })));

      const items = el("div", { className: "turn-items" });
      t.cards.forEach((ci, k) => items.append(el("div", { className: "turn-item" },
        reorderHandle(`${k + 1}番目のカード選択をドラッグして並べ替え`, { container: items, selector: ":scope > .turn-item", from: k, label: cardLabel(ci), onMove: (f, to) => { moveItem(t.cards, f, to); renderTurns(); } }),
        el("span", { className: "item-no", textContent: `${k + 1}.` }),
        select(cells.map((_, i) => [i, cardLabel(i)]), ci, (v) => { t.cards[k] = Number(v); }, `ターン${n + 1}の${k + 1}番目のカード`, "item-card"),
        button("✕", "このカード選択を削除", () => { t.cards.splice(k, 1); renderTurns(); }, false, "del"))));
      block.append(items);

      block.append(el("div", { className: "turn-add" },
        button("＋カード選択", "カード選択を追加", () => { t.cards.push(freeCard()); renderTurns(); }, full),
        checkbox("推測終了", t.ended, (v) => { t.ended = v; }, full)));

      box.append(block);
    });
    if (!turns.length) box.append(el("p", { className: "shortcut-hint", textContent: "ターンがありません（盤面だけの棋譜になります）" }));
  }

  // 編集画面（カードの配置・ターンの編集・作成ボタン）は、読み取り後、または編集の開始後に出す
  const showWorkArea = (show) => { $("workArea").hidden = !show; };

  function renderModeUI() {
    const edit = mode === "edit";
    $("createTitle").textContent = edit ? "棋譜を編集" : "棋譜を作成";
    $("cancelEditBtn").hidden = !edit;
    $("createBtn").textContent = edit ? "新しい棋譜として保存" : "棋譜を作成して表示";
  }

  // 前に選んだスクショ・ログが残って、別の棋譜の読み取りに使われないようにする
  function clearInputs() {
    $("shotFile").value = ""; $("logFile").value = ""; $("logText").value = "";
  }

  function resetBlank() {
    mode = "create"; original = null; logTurns = null;
    clearInputs();
    cells = defaultCells(); turns = [];
    $("turnDetails").open = false;
    showWorkArea(false);
    renderModeUI(); renderBoard(); renderTurns();
    sayRead("");
  }

  function edit(kifu, hash) {
    mode = "edit"; original = hash; logTurns = null;
    clearInputs();
    // 「#番号」と同じ単語は、空欄（灰色の初期表示）として扱う
    cells = kifu.cards.map((c, i) => ({ word: c.word === `#${i + 1}` ? "" : c.word, color: c.color, sure: true }));
    turns = toTurns(kifu.actions);
    $("turnDetails").open = true;
    showWorkArea(true);
    renderModeUI(); renderBoard(); renderTurns();
    sayRead(""); sayCreate("");
    $("createPanel").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ---------- 読み取り ----------
  const skippedText = (timeouts) => timeouts.map((x) => (x.kind === "skip"
    ? `${JA[x.team]}チームのターン（${x.prev ? `「${x.prev}」と` : "最初の"}「${x.next}」の間）`
    : `${JA[x.team]}チームの「${x.word}」のターン途中`));

  // ログからターンを作る（盤面は今の内容を使う）。結果の案内文を返す
  function deriveTurns() {
    try {
      const info = { timeouts: [] };
      turns = buildTurns(cells, logTurns, info).model;
      turnsToActions(turns, cells, info); // 時間切れとして補った箇所を、案内用に集める
      renderTurns();
      const sk = skippedText(info.timeouts);
      return { text: `ログからターンを作りました（${turns.length}ターン）。${sk.length ? `時間切れとして補った箇所：${sk.join("、")}。` : ""}${info.blankLinesIgnored ? "ログの空行（チームの切り替わり）とカードの色が食い違うため、空行は使わずに判定しました。" : ""}`, error: false };
    } catch (err) {
      renderTurns();
      return { text: `ログからターンを作れませんでした：${err.message}　配置を直して「ログを再読み込み」を押してください。`, error: true };
    }
  }

  async function logText() {
    // ログファイルを選んだ直後に押された場合に備えて、入力欄が空ならファイルから読む
    if (!$("logText").value.trim() && $("logFile").files[0]) $("logText").value = await $("logFile").files[0].text();
    return $("logText").value.trim();
  }

  async function read() {
    if (busy) return;
    busy = true;
    try {
      const file = $("shotFile").files[0];
      const text = await logText();
      if (!file && !text) {
        // どちらもなし：空の盤面から始める。編集の途中で押された場合は、内容を消さずに知らせる
        if (!$("workArea").hidden) throw new Error("スクショかログを選んでください（今の編集内容は、そのまま残しています）");
        cells = defaultCells(); turns = []; logTurns = null;
        showWorkArea(true);
        renderBoard(); renderTurns();
        sayRead("空の盤面から始めます。");
        $("workArea").scrollIntoView({ behavior: "smooth", block: "start" });
        busy = false;
        return;
      }
      const parsed = text ? parseLog(text) : null;
      sayRead("読み取り中…");
      await new Promise((r) => setTimeout(r, 30));
      cells = file ? await readImage(file, parsed ?? undefined) : cellsFromLog(parsed);
      showWorkArea(true);
      renderBoard();
      let msg = file
        ? "単語と色を確認してください。オレンジ枠は、ログで裏付けできないマスです。"
        : "ログに出た単語を、出た順に並べました（実際の位置とは異なります）。出なかったカードは空欄で、色は枚数が合うように仮に割り当てています。必要に応じて直してください。";
      let error = false;
      if (parsed) {
        logTurns = parsed;
        const r = deriveTurns();
        msg += ` ${r.text}`; error = r.error;
      }
      sayRead(msg, error);
      $("workArea").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) { sayRead(err.message, true); }
    busy = false;
  }

  async function rederive() {
    try {
      const text = await logText();
      if (!text) throw new Error("ログがありません");
      const parsed = parseLog(text);
      if (turns.length && !window.confirm("ログを再読み込みすると、今のターンの編集内容は、ログの内容で置き換わります。よろしいですか？")) return;
      logTurns = parsed;
      const r = deriveTurns();
      sayRead(r.text, r.error);
    } catch (err) { sayRead(err.message, true); }
  }

  // ---------- 作成・保存 ----------
  function buildFromEditor() {
    const { firstTeam: first, words } = validateCards(cells);
    const picked = new Map(), revealed = new Set();
    let overAt = 0;
    turns.forEach((t, n) => {
      const at = `ターン${n + 1}`;
      if (overAt) throw new Error(`${at}：ゲームはターン${overAt}で決着しているので、これ以降のターンは入れられません`);
      if (t.skipped) return;
      if (!t.word.trim()) throw new Error(`${at}：ヒントの単語が空です`);
      const limit = limitOf(t);
      if (t.cards.length > limit) throw new Error(`${at}：カード選択が上限（ヒントの枚数+1＝${limit}個）を超えています`);
      t.cards.forEach((ci, k) => {
        if (!Number.isInteger(ci) || ci < 0 || ci > 24) throw new Error(`${at}：カードを選んでください`);
        if (picked.has(ci)) throw new Error(`${at}：${ci + 1}枚目「${words[ci]}」は、ターン${picked.get(ci)}ですでに選ばれています`);
        // 外れたカード（自チームの色ではないカード）を選んだ時点で、ターンは終わる
        if (k < t.cards.length - 1 && cells[ci].color !== t.team) throw new Error(`${at}：${k + 1}番目の「${words[ci]}」は自チームの色ではないので、ここでターンが終わります。この後のカード選択は入れられません`);
        picked.set(ci, n + 1); revealed.add(ci);
      });
      if (isGameOver(revealed, cells)) overAt = n + 1;
    });
    const actions = turnsToActions(turns, cells);
    if (actions.length > 255) throw new Error(`操作が多すぎます（${actions.length}個。255個まで）`);
    return { version: 1, firstTeam: first, cards: cells.map((c, index) => ({ index, word: words[index], color: c.color })), actions };
  }

  async function create() {
    try {
      const hash = await window.KifuCodec.encodeKifuToHash(buildFromEditor());
      if (mode === "edit" && hash === original) return sayCreate("元の棋譜から変更がありません", true);
      // 上書きはしない：新しい棋譜として一覧に追加し、表示を切り替える
      location.hash = hash;
      const saved = await window.KifuHistory.add(hash, true);
      $("shareUrlInput").value = `${location.origin}${location.pathname}${hash}`;
      const wasEdit = mode === "edit";
      resetBlank();
      sayCreate(saved ? (wasEdit ? "新しい棋譜として保存しました。" : "棋譜を作成しました。") + "共有は、下の一覧の「共有」から行えます。" : "保存できませんでした", !saved);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) { sayCreate(err.message, true); }
  }

  $("logFile").addEventListener("change", async (e) => { if (e.target.files[0]) $("logText").value = await e.target.files[0].text(); });
  $("readBtn").addEventListener("click", read);
  $("rederiveBtn").addEventListener("click", rederive);
  $("createBtn").addEventListener("click", create);
  $("cancelEditBtn").addEventListener("click", () => {
    if (!window.confirm("編集内容を破棄して、編集をやめますか？")) return;
    resetBlank(); sayCreate("");
  });
  $("addTurnBtn").addEventListener("click", addTurn);
  $("importBoard").addEventListener("cellchange", () => {
    // 単語や色を直したら、カード選択の候補の表示も更新する
    document.querySelectorAll("#editTurns select.item-card").forEach((s) => [...s.options].forEach((o, i) => { o.textContent = cardLabel(i); }));
  });

  function addTurn() {
    const last = turns.at(-1);
    turns.push({ team: last ? opposite(last.team) : firstTeam(), skipped: false, word: "", count: 1, cards: [], ended: false });
    $("turnDetails").open = true;
    renderTurns();
    $("editTurns").lastElementChild?.scrollIntoView({ block: "nearest" });
  }

  window.KifuCreator = { edit };
  resetBlank();
})();
