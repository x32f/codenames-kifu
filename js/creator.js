// 棋譜の作成・編集パネル。
// スクショ・ログは、どちらか一方だけでも、どちらもなしでもよい。ターンは畳まれた欄で編集できる。
(() => {
  const $ = (id) => document.getElementById(id);
  const { parseLog, readImage, buildKifu, validateCards, renderCells, cellsFromLog, defaultCells, JA } = window.KifuImporter;
  const TEAM = { red: "赤", blue: "青" };
  const ITEM = { guess: "カード選択", check: "✓", timeout: "⏱" };

  let cells = defaultCells();
  let turns = [];
  let logTurns = null; // ログから読み取ったターン（「作り直す」用）
  let mode = "create"; // create | edit
  let original = null; // 編集中の棋譜のハッシュ
  let busy = false;

  const sayRead = (msg, error = false) => { $("importStatus").textContent = msg; $("importStatus").classList.toggle("error", error); };
  const sayCreate = (msg, error = false) => { $("createStatus").textContent = msg; $("createStatus").classList.toggle("error", error); };

  // ---------- ターンの編集モデル ----------
  // 1ターン = { team, hasClue, word, count, items: [{type, cardIndex?}], ended }
  function toTurns(actions) {
    const out = [];
    let cur = null;
    const begin = (team, extra = {}) => { cur = { team, hasClue: false, word: "", count: 1, items: [], ended: false, ...extra }; out.push(cur); };
    for (const a of actions) {
      if (a.type === "clue") begin(a.team, { hasClue: true, word: a.word, count: a.count });
      else if (a.type === "endTurn") { if (!cur) begin(a.team); cur.ended = true; cur = null; }
      else {
        if (!cur) begin(a.team);
        cur.items.push(a.type === "guess" ? { type: "guess", cardIndex: a.cardIndex } : { type: a.type });
      }
    }
    return out;
  }

  function toActions(list) {
    const out = [];
    list.forEach((t, n) => {
      if (t.hasClue) out.push({ type: "clue", team: t.team, word: t.word.trim(), count: t.count });
      for (const it of t.items) out.push(it.type === "guess" ? { type: "guess", team: t.team, cardIndex: it.cardIndex } : { type: it.type, team: t.team });
      if (t.ended || n < list.length - 1) out.push({ type: "endTurn", team: t.team });
    });
    return out;
  }

  const firstTeam = () => {
    const n = (c) => cells.filter((x) => x.color === c).length;
    return n("blue") > n("red") ? "blue" : "red";
  };
  const opposite = (t) => (t === "red" ? "blue" : "red");

  // カード選択の上限：ヒントの枚数+1（0と∞は上限なし）
  const limitOf = (t) => (t.hasClue && Number.isFinite(t.count) && t.count >= 1 ? t.count + 1 : Infinity);
  const guessesOf = (t) => t.items.filter((it) => it.type === "guess").length;

  // 空欄のカードは「#番号」で表す
  const cardLabel = (i) => {
    const w = cells[i].word.trim();
    return `${w ? `${i + 1}. ${w}` : `#${i + 1}`}（${JA[cells[i].color]}）`;
  };

  function freeCard() {
    const picked = new Set(turns.flatMap((t) => t.items.filter((it) => it.type === "guess").map((it) => it.cardIndex)));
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

  function button(text, title, onClick, disabled = false) {
    const b = el("button", { type: "button", textContent: text, title, ariaLabel: title, disabled });
    b.addEventListener("click", onClick);
    return b;
  }

  const swap = (list, i, j) => { [list[i], list[j]] = [list[j], list[i]]; };

  function newTurn(team, skipped = false) {
    return skipped
      ? { team, hasClue: false, word: "", count: 1, items: [{ type: "timeout" }], ended: true }
      : { team, hasClue: true, word: "", count: 1, items: [], ended: true };
  }

  // ---------- 画面 ----------
  // 2枚のカードを入れ替える。カードを選んでいたターンの内容も、カードに合わせて付け替える
  function swapCells(i, j) {
    [cells[i], cells[j]] = [cells[j], cells[i]];
    for (const t of turns) for (const it of t.items) {
      if (it.type !== "guess") continue;
      if (it.cardIndex === i) it.cardIndex = j;
      else if (it.cardIndex === j) it.cardIndex = i;
    }
    renderBoard();
    renderTurns();
  }

  function renderBoard() { renderCells($("importBoard"), cells, { onSwap: swapCells }); }

  function renderTurns() {
    const box = $("editTurns");
    box.innerHTML = "";
    turns.forEach((t, n) => {
      const block = el("div", { className: `turn-block team-${t.team}` });
      const limit = limitOf(t), g = guessesOf(t);

      const head = el("div", { className: "turn-head" },
        el("span", { className: "turn-title", textContent: `ターン${n + 1}` }),
        select(Object.entries(TEAM), t.team, (v) => { t.team = v; renderTurns(); }, `ターン${n + 1}のチーム`),
        el("label", { className: "turn-end" }, el("input", { type: "checkbox", checked: t.hasClue }), "ヒントあり"),
        el("span", { className: "tools" },
          button("↑", "ターンを上へ", () => { swap(turns, n - 1, n); renderTurns(); }, n === 0),
          button("↓", "ターンを下へ", () => { swap(turns, n, n + 1); renderTurns(); }, n === turns.length - 1),
          button("＋", "この下にターンを追加", () => { turns.splice(n + 1, 0, newTurn(opposite(t.team))); renderTurns(); }),
          button("✕", "このターンを削除", () => { turns.splice(n, 1); renderTurns(); }))
      );
      head.querySelector("input").addEventListener("change", (e) => { t.hasClue = e.target.checked; renderTurns(); });
      block.append(head);

      if (t.hasClue) {
        const word = el("input", { type: "text", value: t.word, placeholder: "ヒントの単語", ariaLabel: `ターン${n + 1}のヒント` });
        word.addEventListener("input", () => { t.word = word.value; });
        const counts = [...Array.from({ length: 10 }, (_, k) => [k, String(k)]), ["inf", "∞"]];
        const info = el("span", { className: `turn-limit${g > limit ? " over" : ""}`, textContent: Number.isFinite(limit) ? `カード選択 ${g} / ${limit}` : `カード選択 ${g}（上限なし）` });
        block.append(el("div", { className: "turn-clue" }, word,
          select(counts, t.count === Infinity ? "inf" : t.count, (v) => { t.count = v === "inf" ? Infinity : Number(v); renderTurns(); }, `ターン${n + 1}の枚数`), info));
      }

      const items = el("div", { className: "turn-items" });
      t.items.forEach((it, k) => {
        const row = el("div", { className: "turn-item" }, el("span", { className: "item-no", textContent: `${k + 1}.` }));
        row.append(select(Object.entries(ITEM), it.type, (v) => {
          if (v === "guess") {
            if (!t.hasClue) { sayCreate("ヒントのないターンでは、カード選択できません", true); return renderTurns(); }
            if (g >= limit) { sayCreate(`カード選択は、ヒントの枚数+1（${limit}個）までです`, true); return renderTurns(); }
            t.items[k] = { type: "guess", cardIndex: freeCard() };
          } else t.items[k] = { type: v };
          renderTurns();
        }, `ターン${n + 1}の${k + 1}番目の種類`));
        row.append(el("span", { className: "tools" },
          button("↑", "上へ", () => { swap(t.items, k - 1, k); renderTurns(); }, k === 0),
          button("↓", "下へ", () => { swap(t.items, k, k + 1); renderTurns(); }, k === t.items.length - 1),
          button("✕", "削除", () => { t.items.splice(k, 1); renderTurns(); })));
        // カードの選択欄は、単語が読めるよう2段目に広く出す
        if (it.type === "guess") row.append(select(cells.map((_, i) => [i, cardLabel(i)]), it.cardIndex, (v) => { it.cardIndex = Number(v); }, `ターン${n + 1}の${k + 1}番目のカード`, "item-card"));
        items.append(row);
      });
      block.append(items);

      const addItem = (type) => { t.items.push(type === "guess" ? { type, cardIndex: freeCard() } : { type }); renderTurns(); };
      block.append(el("div", { className: "turn-add" },
        button("＋カード選択", "カード選択を追加", () => addItem("guess"), !t.hasClue || g >= limit),
        button("＋✓", "チェックを追加", () => addItem("check")),
        button("＋⏱", "時間切れを追加", () => addItem("timeout"))));

      // 最後のターンだけ、終了するかどうかを選べる（途中のターンは必ず終了する）
      if (n === turns.length - 1) {
        const end = el("label", { className: "turn-end" }, el("input", { type: "checkbox", checked: t.ended }), "このターンの最後に「ターン終了」を入れる");
        end.querySelector("input").addEventListener("change", (e) => { t.ended = e.target.checked; });
        block.append(end);
      }
      box.append(block);
    });
    if (!turns.length) box.append(el("p", { className: "shortcut-hint", textContent: "ターンがありません（盤面だけの棋譜になります）" }));
  }

  function renderModeUI() {
    const edit = mode === "edit";
    $("createTitle").textContent = edit ? "棋譜を編集" : "棋譜を作成";
    $("editNote").hidden = !edit;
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
      const info = {};
      turns = toTurns(buildKifu(cells, logTurns, info).actions);
      renderTurns();
      const sk = skippedText(info.timeouts);
      return { text: `ログからターンを作りました（${turns.length}ターン）。${sk.length ? `時間切れとして補った箇所：${sk.join("、")}。` : ""}${info.blankLinesIgnored ? "ログの空行（チームの切り替わり）とカードの色が食い違うため、空行は使わずに判定しました。" : ""}`, error: false };
    } catch (err) {
      renderTurns();
      return { text: `ログからターンを作れませんでした：${err.message}　配置を直して「ログからターンを作り直す」を押してください。`, error: true };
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
      if (!file && !text) throw new Error("スクショかログのどちらかを選んでください（どちらもなしで作る場合は、そのまま配置とターンを入力できます）");
      const parsed = text ? parseLog(text) : null;
      sayRead("読み取り中…");
      await new Promise((r) => setTimeout(r, 30));
      cells = file ? await readImage(file, parsed ?? undefined) : cellsFromLog(parsed);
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
    } catch (err) { sayRead(err.message, true); }
    busy = false;
  }

  async function rederive() {
    try {
      const text = await logText();
      if (!text) throw new Error("ログがありません");
      logTurns = parseLog(text);
      const r = deriveTurns();
      sayRead(r.text, r.error);
    } catch (err) { sayRead(err.message, true); }
  }

  // ---------- 作成・保存 ----------
  function buildFromEditor() {
    const { firstTeam: first, words } = validateCards(cells);
    const picked = new Map();
    turns.forEach((t, n) => {
      const at = `ターン${n + 1}`;
      if (t.hasClue && !t.word.trim()) throw new Error(`${at}：ヒントの単語が空です`);
      const limit = limitOf(t);
      if (guessesOf(t) > limit) throw new Error(`${at}：カード選択が上限（ヒントの枚数+1＝${limit}個）を超えています`);
      for (const it of t.items) {
        if (it.type !== "guess") continue;
        if (!t.hasClue) throw new Error(`${at}：ヒントのないターンでは、カード選択できません`);
        if (!Number.isInteger(it.cardIndex) || it.cardIndex < 0 || it.cardIndex > 24) throw new Error(`${at}：カードを選んでください`);
        if (picked.has(it.cardIndex)) throw new Error(`${at}：${it.cardIndex + 1}枚目「${words[it.cardIndex]}」は、ターン${picked.get(it.cardIndex)}ですでに選ばれています`);
        picked.set(it.cardIndex, n + 1);
      }
    });
    const actions = toActions(turns);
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
  $("cancelEditBtn").addEventListener("click", () => { resetBlank(); sayCreate(""); });
  $("addTurnBtn").addEventListener("click", () => addTurn(false));
  $("addSkipBtn").addEventListener("click", () => addTurn(true));
  $("importBoard").addEventListener("cellchange", () => {
    // 単語や色を直したら、カード選択の候補の表示も更新する
    document.querySelectorAll("#editTurns select.item-card").forEach((s) => [...s.options].forEach((o, i) => { o.textContent = cardLabel(i); }));
  });

  function addTurn(skipped) {
    const last = turns.at(-1);
    if (last) last.ended = true; // 次のターンがあるので、前のターンは終了している
    turns.push(newTurn(last ? opposite(last.team) : firstTeam(), skipped));
    $("turnDetails").open = true;
    renderTurns();
    $("editTurns").lastElementChild?.scrollIntoView({ block: "nearest" });
  }

  window.KifuCreator = { edit };
  resetBlank();
})();
