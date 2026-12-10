(() => {
  const COLORS = ["neutral", "red", "blue", "assassin"];
  const COLOR_LABEL = {
    neutral: "中立",
    red: "赤",
    blue: "青",
    assassin: "暗殺者"
  };

  function createOcrController(options = {}) {
    const dictWords = Array.isArray(options.dictWords) ? options.dictWords : [];
    const importer = window.KifuImporter.createImporterState();

    const state = {
      firstTeam: "red",
      cards: Array.from({ length: 25 }, (_, index) => ({
        index,
        raw: "",
        word: "",
        color: "neutral",
        confidence: 0
      })),
      actions: []
    };

    const els = {
      fileInput: document.getElementById(options.fileInputId || "ocrFileInput"),
      runBtn: document.getElementById(options.runBtnId || "ocrRunBtn"),
      progress: document.getElementById(options.progressId || "ocrProgress"),
      imageList: document.getElementById(options.imageListId || "ocrImageList"),
      boardEditor: document.getElementById(options.boardEditorId || "ocrBoardEditor"),
      actionEditor: document.getElementById(options.actionEditorId || "ocrActionEditor"),
      buildUrlBtn: document.getElementById(options.buildUrlBtnId || "ocrBuildUrlBtn"),
      urlOutput: document.getElementById(options.urlOutputId || "ocrGeneratedUrl")
    };

    function setProgress(msg) {
      if (els.progress) els.progress.textContent = msg;
    }

    function renderImages() {
      if (!els.imageList) return;
      const items = importer.getItems();
      els.imageList.innerHTML = "";

      for (const item of items) {
        const row = document.createElement("div");
        row.className = "ocr-img-row";

        const thumb = document.createElement("img");
        thumb.src = item.previewUrl;
        thumb.alt = item.name;
        thumb.style.width = "64px";
        thumb.style.height = "64px";
        thumb.style.objectFit = "cover";

        const kindSelect = document.createElement("select");
        for (const [val, label] of [["board", "盤面"], ["log", "ログ"]]) {
          const opt = document.createElement("option");
          opt.value = val;
          opt.textContent = label;
          opt.selected = item.kind === val;
          kindSelect.appendChild(opt);
        }
        kindSelect.addEventListener("change", () => {
          importer.setKind(item.id, kindSelect.value);
          renderImages();
        });

        const upBtn = document.createElement("button");
        upBtn.type = "button";
        upBtn.textContent = "↑";
        upBtn.addEventListener("click", () => {
          importer.moveItem(item.id, -1);
          renderImages();
        });

        const downBtn = document.createElement("button");
        downBtn.type = "button";
        downBtn.textContent = "↓";
        downBtn.addEventListener("click", () => {
          importer.moveItem(item.id, 1);
          renderImages();
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.textContent = "削除";
        delBtn.addEventListener("click", () => {
          importer.removeItem(item.id);
          renderImages();
        });

        const status = document.createElement("span");
        status.textContent = `${item.name} [${item.status}]`;

        row.append(thumb, kindSelect, upBtn, downBtn, delBtn, status);
        els.imageList.appendChild(row);
      }
    }

    function renderBoardEditor() {
      if (!els.boardEditor) return;
      els.boardEditor.innerHTML = "";

      state.cards.forEach((card, idx) => {
        const cell = document.createElement("div");
        cell.className = "ocr-card-cell";

        const num = document.createElement("span");
        num.textContent = `#${idx} `;

        const input = document.createElement("input");
        input.type = "text";
        input.value = card.word;
        input.addEventListener("change", () => {
          const parser = window.KifuOcrParser;
          if (parser && typeof parser.matchDictionaryWord === "function") {
            const matched = parser.matchDictionaryWord(input.value, dictWords);
            card.word = matched.word || input.value.trim();
          } else {
            card.word = input.value.trim();
          }
          input.value = card.word;
        });

        const colorSelect = document.createElement("select");
        for (const c of COLORS) {
          const opt = document.createElement("option");
          opt.value = c;
          opt.textContent = COLOR_LABEL[c];
          opt.selected = card.color === c;
          colorSelect.appendChild(opt);
        }
        colorSelect.addEventListener("change", () => {
          card.color = colorSelect.value;
        });

        cell.append(num, input, colorSelect);
        els.boardEditor.appendChild(cell);
      });
    }

    function renderActionEditor() {
      if (!els.actionEditor) return;
      els.actionEditor.innerHTML = "";

      state.actions.forEach((act, idx) => {
        const row = document.createElement("div");
        row.className = "ocr-action-row";

        const label = document.createElement("span");
        if (act.type === "clue") {
          label.textContent = `${idx + 1}. [${act.team}] ヒント: ${act.word} (${act.count})`;
        } else if (act.type === "guess") {
          const w = state.cards[act.cardIndex]?.word ?? `#${act.cardIndex}`;
          label.textContent = `${idx + 1}. [${act.team}] 選択: ${w} (#${act.cardIndex})`;
        } else {
          label.textContent = `${idx + 1}. [${act.team}] ターン終了`;
        }

        const upBtn = document.createElement("button");
        upBtn.type = "button";
        upBtn.textContent = "↑";
        upBtn.addEventListener("click", () => {
          if (idx <= 0) return;
          const [picked] = state.actions.splice(idx, 1);
          state.actions.splice(idx - 1, 0, picked);
          renderActionEditor();
        });

        const downBtn = document.createElement("button");
        downBtn.type = "button";
        downBtn.textContent = "↓";
        downBtn.addEventListener("click", () => {
          if (idx >= state.actions.length - 1) return;
          const [picked] = state.actions.splice(idx, 1);
          state.actions.splice(idx + 1, 0, picked);
          renderActionEditor();
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.textContent = "削除";
        delBtn.addEventListener("click", () => {
          state.actions.splice(idx, 1);
          renderActionEditor();
        });

        row.append(label, upBtn, downBtn, delBtn);
        els.actionEditor.appendChild(row);
      });
    }

    async function runOcrAll() {
      const parser = window.KifuOcrParser;
      if (!parser) {
        setProgress("OCRエラー: js/ocr-parser.js が読み込まれていません。配置と構文を確認してください。");
        return;
      }

      const items = importer.getItems();
      if (!items.length) {
        setProgress("画像が選択されていません。");
        return;
      }

      const logTexts = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        item.status = "処理中";
        renderImages();

        if (item.kind === "board" && typeof parser.parseBoardFromImage === "function") {
          setProgress(`盤面OCR中 (${i + 1}/${items.length}): ${item.name}`);
          state.cards = await parser.parseBoardFromImage(
            item.processedDataUrl,
            dictWords,
            (info) => {
              const pct = Math.round((info.progress || 0) * 100);
              setProgress(`盤面OCR中 (${i + 1}/${items.length}) ${item.name}: ${pct}%`);
            }
          );
        } else if (item.kind === "log" && typeof parser.recognizeGameLogFromImage === "function") {
          setProgress(`ログOCR中 (${i + 1}/${items.length}): ${item.name}`);
          const text = await parser.recognizeGameLogFromImage(item.processedDataUrl, (m) => {
            const pct = Math.round((m.progress || 0) * 100);
            setProgress(`ログOCR中 (${i + 1}/${items.length}) ${item.name}: ${pct}%`);
          });
          logTexts.push(text);
        } else if (typeof parser.recognizeText === "function") {
          setProgress(`OCR実行中 (${i + 1}/${items.length}): ${item.name}`);
          const text = await parser.recognizeText(item.processedDataUrl, (m) => {
            const pct = Math.round((m.progress || 0) * 100);
            setProgress(`OCR実行中 (${i + 1}/${items.length}) ${item.name}: ${pct}%`);
          });
          if (item.kind === "board" && typeof parser.parseBoardFromText === "function") {
            state.cards = parser.parseBoardFromText(text, dictWords);
          } else {
            logTexts.push(text);
          }
        } else {
          throw new Error("OCRメソッドが見つかりません");
        }

        item.status = "完了";
        renderImages();
      }

      const dedupedLines = parser.mergeAndDedupeLogLines(logTexts);
      state.actions = parser.parseActionsFromLogLines(dedupedLines, state.cards, dictWords);

      renderBoardEditor();
      renderActionEditor();
      setProgress(`完了: 盤面25枚 / ログ${state.actions.length}件を抽出しました。`);
    }

    async function buildShareUrl() {
      if (!window.KifuCodec || typeof window.KifuCodec.encodeKifuToHash !== "function") {
        setProgress("KifuCodec が見つかりません。");
        return;
      }
      const kifu = {
        version: 1,
        firstTeam: state.firstTeam,
        cards: state.cards.map((c, index) => ({
          index,
          word: c.word,
          color: c.color
        })),
        actions: state.actions.map((act) => {
          if (act.type === "clue") {
            return { type: "clue", team: act.team, word: act.word, count: act.count };
          }
          if (act.type === "guess") {
            return { type: "guess", team: act.team, cardIndex: act.cardIndex };
          }
          return { type: "endTurn", team: act.team };
        })
      };

      const hash = await window.KifuCodec.encodeKifuToHash(kifu);
      const baseUrl = `${location.origin}${location.pathname}`;
      const fullUrl = `${baseUrl}${hash}`;
      if (els.urlOutput) els.urlOutput.value = fullUrl;
      if (typeof options.onUrlGenerated === "function") {
        options.onUrlGenerated(fullUrl, hash, kifu);
      }
      setProgress("共有URLを生成しました。");
    }

    if (els.fileInput) {
      els.fileInput.addEventListener("change", async () => {
        await importer.addFiles(els.fileInput.files);
        renderImages();
        els.fileInput.value = "";
      });
    }
    if (els.runBtn) {
      els.runBtn.addEventListener("click", () => {
        runOcrAll().catch((err) => setProgress(`OCRエラー: ${err.message}`));
      });
    }
    if (els.buildUrlBtn) {
      els.buildUrlBtn.addEventListener("click", () => {
        buildShareUrl().catch((err) => setProgress(`URL生成エラー: ${err.message}`));
      });
    }

    renderImages();
    renderBoardEditor();
    renderActionEditor();

    return {
      state,
      runOcrAll,
      buildShareUrl,
      renderBoardEditor,
      renderActionEditor
    };
  }

  window.KifuOcrUi = { createOcrController };
})();
