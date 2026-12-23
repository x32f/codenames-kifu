(() => {
  const RAW_WORDS = [
    "列", "コート", "スポット", "バナナ", "サークル", "アメリカ",
    "風", "アマゾン", "忍者", "キャンプ", "イギリス", "火",
    "プラスチック", "宝", "スーパーヒーロー", "教師", "海賊", "ラケット",
    "フランス", "象牙", "ガス", "ポイント", "ライン", "リンゴ",
    "ハード", "アイスクリーム", "アジ", "アフリカ", "アルプス", "イス",
    "イヌ", "ウェーブ", "ウォッチ", "ウサギ", "ウシ", "ウマ",
    "エイリアン", "エース", "エジプト", "エンジン", "オイル", "オペラ",
    "オリーブ", "オリンピック", "オルガン", "オレンジ", "カード", "カエデ",
    "カギ", "カジノ", "カッパ", "カナダ", "カバー", "カボチャ",
    "カモ", "ガラス", "かわら", "カン", "カンガルー", "キーパー",
    "キウイ", "キャプテン", "キリン", "キング", "クイーン", "クール",
    "くじ", "クジラ", "くち", "クツ", "クマ", "クモ",
    "クラッシュ", "クラブ", "グリーン", "クロス", "ゲーム", "ケチャップ",
    "ゴースト", "コード", "コップ", "コミック", "ゴム", "コンサート",
    "サーバー", "サイクル", "サウンド", "サギ", "サケ", "サソリ",
    "サメ", "サラダ", "シール", "ジェット機", "しっぽ", "ジム",
    "ジャック", "シャドウ", "ジャム", "ジャングル", "ジャンプ", "シュート",
    "ジョッキ", "ショップ", "スイカ", "スイッチ", "スイング", "スーツ",
    "スクリーン", "スター", "スタジアム", "スタッフ", "スティック", "ステージ",
    "ストック", "ストライク", "ストロー", "スナック", "スパイ", "スパイク",
    "スプリング", "スペース", "スリップ", "センター", "ソウル", "ソーダ",
    "タイ", "タイガー", "ダイス", "たいまつ", "タイム", "ダイヤ",
    "タカ", "タグ", "タコ", "タップ", "タブレット", "タワー",
    "タンス", "ダンス", "チェコ", "チェック", "チャージ", "チューブ",
    "チョーク", "チョコレート", "ツメ", "つり", "ツル", "デート",
    "デザート", "デッキ", "ドイツ", "トキ", "トライアングル", "ドライブ",
    "ドラゴン", "トラック", "ドラフト", "トランク", "ドリル", "ドレス",
    "ドロップ", "ナイフ", "ナッツ", "ニューヨーク", "ニンジン", "ネクタイ",
    "ネコ", "ネズミ", "ネット", "ノート", "ノミ", "バー",
    "パーツ", "パーティー", "ハート", "ハーフ", "パイ", "パイプ",
    "パイロット", "ハウス", "バス", "パス", "ハチミツ", "バッテリー",
    "バット", "バッファロー", "ハム", "バラ", "パラシュート", "ハリウッド",
    "パン", "パンク", "パンツ", "ハンド", "バンド", "ピアノ",
    "ピース", "ビート", "ピストル", "ビタミン", "ヒマラヤ", "ピラミッド",
    "ビル", "ビン", "ファイター", "ファイル", "ファン", "フィギュア",
    "フィルム", "フード", "プール", "フェニックス", "フェンス", "フォーク",
    "フック", "フライ", "プリンセス", "プリント", "フルート", "プレート",
    "ブレス", "プレス", "ブレンド", "ブロック", "ペースト", "ヘッド",
    "ベッド", "ペット", "ヘリコプター", "ベル", "ベルト", "ベルリン",
    "ペンギン", "ホーム", "ボール", "ポール", "ポケット", "ボス",
    "ポスト", "ボタン", "ホテル", "ボルト", "ボンド", "マーク",
    "マーチ", "マウス", "マス", "マスク", "マッチ", "マンモス",
    "ミサイル", "ミント", "ムチ", "メール", "めざめ", "モール",
    "モデル", "ヤシ", "ユニコーン", "ヨーロッパ", "ライオン", "ライター",
    "ライト", "ラウンド", "ラップ", "ランプ", "リムジン", "リンク",
    "リング", "ルート", "ルーム", "ルール", "ルーレット", "レーザー",
    "レース", "レジェンド", "レベル", "レモン", "ローマ", "ロック",
    "ロボット", "ロンドン", "ワシ", "医者", "衛星", "王冠",
    "億万長者", "科学者", "角", "看護師", "顔", "騎士",
    "救急車", "巨人", "魚", "恐竜", "教会", "橋",
    "金", "銀行", "空気", "靴下", "軍隊", "警察",
    "穴", "月", "工場", "幸運", "港", "死",
    "糸", "紙", "歯", "時間", "車", "手袋",
    "森", "親指", "針", "水", "水星", "雪",
    "雪だるま", "川", "戦争", "洗濯", "潜水艦", "船",
    "掃除機", "草原", "葬儀屋", "足", "大使館", "中国",
    "昼", "調理師", "泥棒", "鉄", "鉄道", "天才",
    "天使", "東京", "毒", "南極", "日記", "爆弾",
    "板", "皮", "飛行機", "美人", "氷", "病院",
    "病気", "浜", "兵士", "壁", "弁護士", "望遠鏡",
    "魔女", "密売人", "命", "木星", "木綿", "目",
    "夜", "遊び", "アーサー王", "アイスランド", "アインシュタイン", "アポロ",
    "アラスカ", "アリ", "イースター", "いかさま師", "イカリ", "イクラ",
    "イモ", "インク", "ヴァンパイア", "ヴィーナス", "ウィザード", "ウィルス",
    "ウール", "ウエイトレス", "ウッド", "ウミガメ", "ウメ", "エスパー",
    "エデン", "オアシス", "オウム", "カウボーイ", "カエサル", "カエル",
    "カッコウ", "カニ", "カフェ", "かまくら", "カミソリ", "ガム",
    "カモメ", "カラス", "カレー", "カンフー", "ギア", "キス",
    "きずな", "ギター", "キック", "きもの", "キャッチャー", "ギャング",
    "キルト", "クォーター", "クシ", "くすり", "クラゲ", "クリーニング",
    "クリスタル", "クリスマス", "クレオパトラ", "ケーキ", "ケーブル", "ケンカ",
    "コーチ", "コーヒー", "コーン", "コケ", "ゴルフ", "コロンブス",
    "コンピューター", "サイン", "サトウ", "サドル", "サハラ", "さび",
    "サル", "サルサ", "サロン", "サンタ", "シート", "ジャッジ",
    "シャワー", "ジャンヌ・ダルク", "ジャンパー", "シャンプー", "ジュース", "シュレッダー",
    "ジョーカー", "ジョッキー", "スープ", "スキー", "スクラッチ", "スケート",
    "スタンプ", "ストーリー", "ストリート", "スナップ", "スピリット", "スフィンクス",
    "スプーン", "スプレー", "スミレ", "スムージー", "スリッパ", "セイウチ",
    "ゾウ", "ソリ", "ゾンビ", "ダイコン", "ダイズ", "タイヤ",
    "タキシード", "ダッシュ", "タトゥー", "タマネギ", "タンク", "チーズ",
    "チーム", "チップ", "チュチュ", "チョウ", "つばさ", "ツバメ",
    "つや", "ディスク", "ディレクター", "テキサス", "デスク", "デルタ",
    "テント", "ドア", "トースト", "どくろ", "トナカイ", "ドライバー",
    "ドライヤー", "ドラム", "トリック", "ドル", "トルネード", "ドレッシング",
    "トロール", "ドローン", "トンネル", "どんぶり", "ナイロン", "ナポレオン",
    "ナマケモノ", "におい", "ニュートン", "ノア", "ノコギリ", "のぞみ",
    "のり", "バーベキュー", "パール", "バイオリン", "バイキング", "はしご",
    "バスケット", "バター", "ハチ", "パチンコ", "バッタ", "パッド",
    "パプリカ", "バブル", "パペット", "パレード", "バレンタイン", "ハロウィン",
    "ハワイ", "パンダ", "ハンバーガー", "ハンマー", "ピーナッツ", "ビール",
    "ビキニ", "ヒゲ", "ピザ", "ビスケット", "ビッグバン", "ピッチャー",
    "ヒット", "ビニール", "ひも", "ヒョウ", "フィーバー", "ブーツ",
    "フォーム", "ブタ", "ブラインド", "ブラジャー", "ブラジル", "ブラックホール",
    "ブリキ", "ブルース", "ブレーキ", "ベーコン", "ページ", "ベース",
    "ペダル", "ヘビ", "ベビー", "ヘラクレス", "ヘルメット", "ペン",
    "ペンキ", "ペンタゴン", "ベンチ", "ホイッスル", "ポーカー", "ボクサー",
    "ほこり", "ポップコーン", "ポテトチップス", "ホメロス", "ボリューム", "ポロ",
    "マイル", "マグマ", "マジシャン", "マスタード", "マツ", "マニキュア",
    "マラカス", "マラソン", "ミイラ", "ミス", "ミノタウロス", "ミルク",
    "メーター", "メガネ", "メモリー", "もち", "モナリザ", "モヒカン",
    "モモ", "ヤギ", "ライフル", "ラジオ", "ラム", "ランチ",
    "リーダー", "リス", "リュックサック", "レール", "レコード", "レター",
    "レモネード", "レンガ", "ロード", "ロープ", "ロケット", "ロシア",
    "ロデオ", "ワゴン", "愛", "悪", "案山子", "稲妻",
    "隠れ家", "宇宙飛行士", "厩舎", "運河", "煙", "塩",
    "屋上", "温室", "化粧", "家", "火山", "花嫁",
    "花婿", "蚊", "回転", "海岸", "灰", "階段",
    "貝殻", "鎧", "巻物", "患者", "汗", "旗",
    "騎馬武者", "鬼", "議員", "鏡", "襟", "刑務所",
    "兄弟", "結婚式", "剣", "剣道", "絹", "光線",
    "洪水", "鋼", "国", "砂", "鎖", "座布団",
    "財布", "雑誌", "賛美歌", "歯医者", "寺", "時計",
    "時計台", "耳", "自転車", "車いす", "手芸", "十字軍",
    "小屋", "小銭", "床", "沼", "城", "蒸気",
    "唇", "真鍮", "神経", "人形", "人狼", "吹雪",
    "睡眠", "聖徳太子", "石けん", "石灰", "雪崩", "戦艦",
    "窓", "草", "霜", "足軽", "太陽", "体操",
    "台所", "大学", "探偵", "炭酸", "鍛冶屋", "弾丸",
    "知事", "地球", "地震", "地図", "聴診器", "庭",
    "泥", "電球", "電子レンジ", "刀", "豆", "逃亡",
    "陶芸", "洞窟", "虹", "燃料", "脳", "農園",
    "農家", "拍車", "帆", "美女", "鼻", "標識",
    "氷河", "氷河期", "秒", "斧", "風車", "風船",
    "風呂", "沸騰", "分", "粉", "平", "平和",
    "米", "母", "宝石商", "本", "盆栽", "魔人",
    "妹", "枕", "味", "夢", "霧", "毛",
    "木こり", "野菜", "勇者", "遊園地", "葉", "雷",
    "嵐", "涙", "脇", "湾", "彗星"
  ];

  const WORD_DICT = [];
  const seenWords = new Set();
  for (const w of RAW_WORDS) {
    if (w && !seenWords.has(w)) {
      seenWords.add(w);
      WORD_DICT.push(w);
    }
  }

  const WORD_TO_ID = new Map();
  WORD_DICT.forEach((w, idx) => WORD_TO_ID.set(w, idx));

  const COLOR_TO_NUM = { neutral: 0, red: 1, blue: 2, assassin: 3 };
  const NUM_TO_COLOR = ["neutral", "red", "blue", "assassin"];
  const TEAM_TO_NUM = { red: 0, blue: 1 };
  const NUM_TO_TEAM = ["red", "blue"];
  const textEncoder = new TextEncoder();
  const textDecoder = new TextDecoder();

  function encodeWord(word) {
    const str = String(word ?? "");
    const id = WORD_TO_ID.get(str);
    if (id !== undefined) {
      if (id < 128) return Uint8Array.of(id);
      const rel = id - 128;
      return Uint8Array.of(0x80 | ((rel >> 8) & 0x7f), rel & 0xff);
    }
    const utf8 = textEncoder.encode(str);
    const len = Math.min(255, utf8.length);
    const out = new Uint8Array(2 + len);
    out[0] = 0xff;
    out[1] = len;
    out.set(utf8.subarray(0, len), 2);
    return out;
  }

  function decodeWord(bytes, posRef) {
    if (posRef.pos >= bytes.length) return "";
    const first = bytes[posRef.pos++];
    if (first < 0x80) {
      return WORD_DICT[first] ?? "";
    }
    if (first < 0xff) {
      if (posRef.pos >= bytes.length) return "";
      const second = bytes[posRef.pos++];
      const rel = ((first & 0x7f) << 8) | second;
      return WORD_DICT[128 + rel] ?? "";
    }
    if (posRef.pos >= bytes.length) return "";
    const len = bytes[posRef.pos++];
    const end = Math.min(bytes.length, posRef.pos + len);
    const word = textDecoder.decode(bytes.subarray(posRef.pos, end));
    posRef.pos = end;
    return word;
  }

  function packKifuToBytes(kifu) {
    const validActions = (Array.isArray(kifu.actions) ? kifu.actions : []).filter(
      (act) => act && (act.type === "guess" || act.type === "check" || act.type === "timeout" || act.type === "endTurn" || act.type === "clue")
    );
    const header = Uint8Array.of(
      validActions.some((a) => a.type === "timeout") ? 7 : 6, // v7: 「時間切れ」(ctrl bit3)を追加（含む棋譜のみ）。v6: 「チェック」(ctrl=3)を追加。v5: チームはbit2（v4はbit1で操作種別と重なっていた）
      TEAM_TO_NUM[kifu.firstTeam] ?? 0,
      Math.min(255, validActions.length)
    );

    const colorBytes = new Uint8Array(7);
    const cards = Array.isArray(kifu.cards) ? kifu.cards : [];
    for (let i = 0; i < 25; i++) {
      const cVal = COLOR_TO_NUM[cards[i]?.color] ?? 0;
      const bitPos = i * 2;
      const byteIdx = Math.floor(bitPos / 8);
      const shift = 6 - (bitPos % 8);
      if (shift >= 0) {
        colorBytes[byteIdx] |= (cVal & 0x03) << shift;
      } else {
        colorBytes[byteIdx] |= (cVal & 0x03) >> 1;
        colorBytes[byteIdx + 1] |= (cVal & 0x01) << 7;
      }
    }

    const chunks = [header, colorBytes];
    for (let i = 0; i < 25; i++) {
      chunks.push(encodeWord(cards[i]?.word ?? ""));
    }

    for (const act of validActions) {
      const tBit = ((TEAM_TO_NUM[act.team] ?? 0) & 0x01) << 2;
      if (act.type === "guess") {
        chunks.push(Uint8Array.of(0x00 | tBit, Math.max(0, Math.min(24, Number(act.cardIndex) || 0))));
      } else if (act.type === "check") {
        chunks.push(Uint8Array.of(0x03 | tBit));
      } else if (act.type === "timeout") {
        chunks.push(Uint8Array.of(0x08 | tBit));
      } else if (act.type === "endTurn") {
        chunks.push(Uint8Array.of(0x01 | tBit));
      } else if (act.type === "clue") {
        // 0〜9はそのまま、∞（Infinity）は255で保存する
        const count = act.count === Infinity ? 255 : Math.max(0, Math.min(9, Number(act.count) || 0));
        chunks.push(Uint8Array.of(0x02 | tBit, count), encodeWord(act.word ?? ""));
      }
    }

    const totalLen = chunks.reduce((sum, arr) => sum + arr.length, 0);
    const out = new Uint8Array(totalLen);
    let offset = 0;
    for (const arr of chunks) {
      out.set(arr, offset);
      offset += arr.length;
    }
    return out;
  }

  function unpackBytesToKifu(bytes) {
    if (!bytes || bytes.length < 10) {
      throw new Error("データが短すぎます");
    }
    const version = bytes[0];
    if (version < 4 || version > 7) {
      throw new Error(`未対応のバージョンです (v${version})`);
    }
    const firstTeam = NUM_TO_TEAM[bytes[1]] ?? "red";
    const actionCount = bytes[2];

    const cards = [];
    const posRef = { pos: 10 };
    for (let i = 0; i < 25; i++) {
      const bitPos = i * 2;
      const byteIdx = Math.floor(bitPos / 8);
      const shift = 6 - (bitPos % 8);
      let cVal = 0;
      if (shift >= 0) {
        cVal = (bytes[3 + byteIdx] >> shift) & 0x03;
      } else {
        cVal = ((bytes[3 + byteIdx] & 0x01) << 1) | ((bytes[4 + byteIdx] >> 7) & 0x01);
      }
      const word = decodeWord(bytes, posRef);
      cards.push({
        index: i,
        word,
        color: NUM_TO_COLOR[cVal] ?? "neutral"
      });
    }

    const actions = [];
    for (let i = 0; i < actionCount; i++) {
      if (posRef.pos >= bytes.length) break;
      const ctrl = bytes[posRef.pos++];
      const kind = ctrl & 0x03;
      const team = NUM_TO_TEAM[(ctrl >> (version === 4 ? 1 : 2)) & 0x01] ?? "red";

      if (version >= 7 && (ctrl & 0x08)) {
        actions.push({ type: "timeout", team });
        continue;
      }

      if (kind === 0) {
        if (posRef.pos >= bytes.length) break;
        const cardIndex = bytes[posRef.pos++];
        actions.push({ type: "guess", team, cardIndex });
      } else if (kind === 1) {
        actions.push({ type: "endTurn", team });
      } else if (kind === 2) {
        if (posRef.pos >= bytes.length) break;
        const rawCount = bytes[posRef.pos++];
        const count = rawCount === 255 ? Infinity : rawCount;
        const word = decodeWord(bytes, posRef);
        actions.push({ type: "clue", team, word, count });
      } else {
        actions.push({ type: "check", team });
      }
    }

    // v6より前は「チェック」を記録していないので、従来のルールで補う
    return {
      version: 1,
      firstTeam,
      cards,
      actions: version < 6 ? addLegacyChecks(cards, actions) : actions
    };
  }

  // 旧形式（v4・v5）用：自分たちで回答を終えたターンの終わりに「チェック」を補う。
  // 最後に選んだカードが自チームの色で、ヒントの枚数+1枚に達していなければ自分たちで終えたとみなす。
  function addLegacyChecks(cards, actions) {
    const out = [];
    let clue = null;
    let guesses = [];
    for (const act of actions) {
      if (act.type === "clue") {
        clue = act;
        guesses = [];
      } else if (act.type === "guess") {
        guesses.push(act);
      } else if (act.type === "endTurn") {
        let voluntary = false;
        if (clue) {
          const last = guesses.length ? cards[guesses[guesses.length - 1].cardIndex] : null;
          voluntary = !guesses.length || (last?.color === act.team &&
            (clue.count === Infinity || clue.count === 0 || guesses.length < clue.count + 1));
        }
        if (voluntary) out.push({ type: "check", team: act.team });
        clue = null;
        guesses = [];
      }
      out.push(act);
    }
    return out;
  }

  function bytesToBase64Url(bytes) {
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlToBytes(b64url) {
    const clean = String(b64url || "").trim().replace(/[^A-Za-z0-9\-_]/g, "");
    if (!clean) return new Uint8Array(0);
    const padded = clean.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (clean.length % 4)) % 4);
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }

  async function compressDeflateRaw(bytes) {
    if (typeof CompressionStream === "undefined") {
      return bytes;
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function decompressDeflateRaw(bytes) {
    if (typeof DecompressionStream === "undefined") {
      return bytes;
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function encodeKifuToHash(kifu) {
    const packed = packKifuToBytes(kifu);
    const compressed = await compressDeflateRaw(packed);
    return `#d=${bytesToBase64Url(compressed)}`;
  }

  function extractHashFromInput(input) {
    const raw = String(input || "").trim();
    if (!raw) return "";
    const hashIdx = raw.indexOf("#");
    if (hashIdx >= 0) return raw.slice(hashIdx);
    if (raw.startsWith("d=")) return `#${raw}`;
    return `#d=${raw}`;
  }

  async function decodeKifuFromHash(hashStr) {
    const raw = String(hashStr || "").trim();
    if (!raw) return null;
    const cleaned = raw.startsWith("#") ? raw.slice(1) : raw;
    const params = new URLSearchParams(cleaned);
    const d = params.get("d");
    if (!d) return null;

    const compBytes = base64UrlToBytes(d);
    if (!compBytes.length) return null;
    const plainBytes = await decompressDeflateRaw(compBytes);
    return unpackBytesToKifu(plainBytes);
  }

  window.KifuCodec = {
    encodeKifuToHash,
    decodeKifuFromHash,
    extractHashFromInput,
    words: WORD_DICT
  };
})();
