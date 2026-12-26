(() => {
  const KEY = "codenames-kifu:history";
  const $ = (id) => document.getElementById(id);
  const say = (msg, error = false) => { $("shareFeedback").textContent = msg; $("shareFeedback").classList.toggle("error", error); };

  function load() {
    try {
      const list = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(list) ? list : [];
    } catch { return []; }
  }

  function store(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); return true; }
    catch { say("このブラウザには保存できませんでした", true); return false; }
  }

  function button(label, onClick) {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: label });
    b.addEventListener("click", onClick);
    return b;
  }

  // URLのハッシュと一致する棋譜に「表示中」の印を付ける
  function mark() {
    for (const li of $("historyList").children) {
      const current = li.dataset.hash === location.hash;
      li.classList.toggle("current", current);
      li.openBtn.hidden = current;
      li.editBtn.hidden = !current;
      li.querySelector(".current-badge").hidden = !current;
    }
  }

  function render() {
    const list = load();
    $("historyList").innerHTML = "";
    for (const item of list) {
      const li = document.createElement("li");
      const name = Object.assign(document.createElement("span"), { textContent: item.name });
      li.dataset.hash = item.hash;
      name.prepend(Object.assign(document.createElement("strong"), { className: "current-badge", textContent: "表示中" }));
      // 表示中の行は、すでに開いているので「開く」の代わりに「編集」を出す
      const openBtn = button("開く", () => { location.hash = item.hash; window.scrollTo({ top: 0, behavior: "smooth" }); });
      const editBtn = button("編集", async () => {
        try { window.KifuCreator.edit(await window.KifuCodec.decodeKifuFromHash(item.hash), item.hash); }
        catch (err) { say(err.message, true); }
      });
      li.openBtn = openBtn; li.editBtn = editBtn;
      li.append(
        name,
        openBtn,
        editBtn,
        button("共有", async () => {
          const url = `${location.origin}${location.pathname}${item.hash}`;
          try {
            await navigator.clipboard.writeText(url);
            say("共有URLをコピーしました");
          } catch {
            $("shareUrlInput").value = url;
            $("shareUrlInput").select();
            say("入力欄のURLをコピーしてください", true);
          }
        }),
        button("削除", () => {
          if (confirm(`「${item.name}」を削除しますか？`) && store(load().filter((x) => x.hash !== item.hash))) render();
        })
      );
      $("historyList").append(li);
    }
    $("historyEmpty").hidden = list.length > 0;
    mark();
  }

  async function add(hash, silent = false) {
    try {
      if (!hash.startsWith("#d=")) throw new Error("保存できる棋譜がありません（サンプルは保存しません）");
      const kifu = await window.KifuCodec.decodeKifuFromHash(hash);
      const clues = kifu.actions.filter((a) => a.type === "clue").slice(0, 3).map((a) => a.word).join("・");
      const date = new Date().toLocaleString("ja-JP", { dateStyle: "short", timeStyle: "short" });
      // 重複確認は読み取りの後に行う（同時に呼ばれても二重にならない）
      if (load().some((x) => x.hash === hash)) { if (!silent) say("保存済みです"); return true; }
      if (store([{ hash, name: `${date}　${clues}` }, ...load()])) { render(); if (!silent) say("保存しました"); return true; }
    } catch (err) { say(err.message, true); }
    return false;
  }

  // 1行に「名前 [タブ] 共有URL」で書き出す
  function exportList() {
    const list = load();
    if (!list.length) return report("保存した棋譜がありません", true);
    const text = list.map((x) => `${x.name}\t${location.origin}${location.pathname}${x.hash}`).join("\r\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const day = new Date().toLocaleDateString("sv-SE").replaceAll("-", "");
    Object.assign(document.createElement("a"), { href: url, download: `codenames-kifu-${day}.txt` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    report(`${list.length}件の棋譜をファイルに書き出しました`);
  }

  // ファイル内の #d=... をすべて取り込む（URLだけの行やコードだけの行も可）
  async function importList(file) {
    const found = new Map();
    for (const line of (await file.text()).split(/\r?\n/)) {
      const tab = line.indexOf("\t");
      for (const [hash] of line.matchAll(/#d=[A-Za-z0-9_-]+/g)) {
        if (!found.has(hash)) found.set(hash, tab > 0 ? line.slice(0, tab).trim() : "");
      }
    }
    if (!found.size) return report("ファイルに棋譜コードがありません", true);
    const items = [];
    let broken = 0;
    for (const [hash, name] of found) {
      try {
        const kifu = await window.KifuCodec.decodeKifuFromHash(hash);
        const clues = kifu.actions.filter((a) => a.type === "clue").slice(0, 3).map((a) => a.word).join("・");
        items.push({ hash, name: name || `読込　${clues}` });
      } catch { broken++; }
    }
    const list = load();
    const added = items.filter((x) => !list.some((y) => y.hash === x.hash));
    if (!store([...list, ...added])) return;
    render();
    const skipped = items.length - added.length;
    report(`${added.length}件を追加しました${skipped ? `（保存済み${skipped}件）` : ""}${broken ? `（読めないコード${broken}件）` : ""}`, broken > 0);
  }

  // 一覧の下のボタンから操作しても、メッセージが見えるようにする
  function report(msg, error = false) {
    say(msg, error);
    $("shareFeedback").scrollIntoView({ block: "nearest" });
  }

  $("exportListBtn").addEventListener("click", exportList);
  $("importListBtn").addEventListener("click", () => $("importListFile").click());
  $("importListFile").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (file) await importList(file);
    e.target.value = "";
  });

  window.KifuHistory = { add, mark };
  window.addEventListener("hashchange", mark);
  render();

  // 共有リンクを直接開いた場合も保存する
  const addFromUrl = () => { if (location.hash.startsWith("#d=")) add(location.hash, true); };
  window.addEventListener("hashchange", addFromUrl);
  addFromUrl();
})();
