(() => {
  const MAX_IMAGE_WIDTH = 1600;

  // 画像をCanvasへ読み込み、サイズ制限と簡易コントラスト強調を行う
  async function preprocessImageFile(file) {
    const dataUrl = await readFileAsDataUrl(file);
    const img = await loadImage(dataUrl);

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > MAX_IMAGE_WIDTH) {
      const ratio = MAX_IMAGE_WIDTH / width;
      width = MAX_IMAGE_WIDTH;
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, width, height);

    // 簡易グレースケール＆コントラスト強調（OCR向け）
    const imageData = ctx.getImageData(0, 0, width, height);
    const d = imageData.data;
    const contrast = 1.25;
    const intercept = 128 * (1 - contrast);

    for (let i = 0; i < d.length; i += 4) {
      const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const adjusted = Math.max(0, Math.min(255, gray * contrast + intercept));
      d[i] = adjusted;
      d[i + 1] = adjusted;
      d[i + 2] = adjusted;
    }
    ctx.putImageData(imageData, 0, 0);

    return {
      width,
      height,
      previewUrl: dataUrl,
      processedDataUrl: canvas.toDataURL("image/png"),
      canvas
    };
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error(`画像の読み込みに失敗しました: ${file.name}`));
      reader.readAsDataURL(file);
    });
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("画像のデコードに失敗しました"));
      img.src = src;
    });
  }

  // アスペクト比などから「盤面」か「ログ」かをざっくり仮判定する
  function guessKindFromDimensions(width, height) {
    if (!width || !height) return "log";
    const ratio = width / height;
    // 横長〜正方形に近い画面は盤面寄り、縦長スクショはログ寄りとして仮置き
    return ratio >= 1.15 ? "board" : "log";
  }

  function createImporterState() {
    let seq = 1;
    const items = []; // { id, file, name, kind: "board"|"log", width, height, previewUrl, processedDataUrl, status, rawText }

    async function addFiles(fileList) {
      const files = Array.from(fileList || []).filter((f) => f && f.type.startsWith("image/"));
      for (const file of files) {
        const processed = await preprocessImageFile(file);
        items.push({
          id: `shot_${Date.now()}_${seq++}`,
          file,
          name: file.name,
          kind: guessKindFromDimensions(processed.width, processed.height),
          width: processed.width,
          height: processed.height,
          previewUrl: processed.previewUrl,
          processedDataUrl: processed.processedDataUrl,
          status: "待機中",
          rawText: ""
        });
      }
      return getItems();
    }

    function setKind(id, kind) {
      const target = items.find((x) => x.id === id);
      if (target && (kind === "board" || kind === "log")) {
        target.kind = kind;
      }
      return getItems();
    }

    function moveItem(id, delta) {
      const idx = items.findIndex((x) => x.id === id);
      if (idx < 0) return getItems();
      const nextIdx = idx + delta;
      if (nextIdx < 0 || nextIdx >= items.length) return getItems();
      const [picked] = items.splice(idx, 1);
      items.splice(nextIdx, 0, picked);
      return getItems();
    }

    function removeItem(id) {
      const idx = items.findIndex((x) => x.id === id);
      if (idx >= 0) items.splice(idx, 1);
      return getItems();
    }

    function clearItems() {
      items.length = 0;
      return getItems();
    }

    function getItems() {
      return items.map((x) => ({ ...x }));
    }

    return {
      addFiles,
      setKind,
      moveItem,
      removeItem,
      clearItems,
      getItems
    };
  }

  window.KifuImporter = {
    createImporterState,
    preprocessImageFile
  };
})();
