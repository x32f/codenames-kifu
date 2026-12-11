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

  function render() {
    const list = load();
    $("historyList").innerHTML = "";
    for (const item of list) {
      const li = document.createElement("li");
      const name = Object.assign(document.createElement("span"), { textContent: item.name });
      li.append(
        name,
        button("開く", () => { location.hash = item.hash; window.scrollTo({ top: 0, behavior: "smooth" }); }),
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

  window.KifuHistory = { add };
  $("saveKifuBtn").addEventListener("click", () => add(location.hash));
  render();

  // 共有リンクを直接開いた場合も保存する
  const addFromUrl = () => { if (location.hash.startsWith("#d=")) add(location.hash, true); };
  window.addEventListener("hashchange", addFromUrl);
  addFromUrl();
})();
