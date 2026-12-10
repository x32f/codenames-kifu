(() => {
  const rawWords = [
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
  for (const w of rawWords) {
    const str = String(w ?? "");
    if (!str || seenWords.has(str)) continue;
    seenWords.add(str);
    WORD_DICT.push(str);
    if (WORD_DICT.length >= 32768) break;
  }

  const WORD_TO_ID = new Map(WORD_DICT.map((w, idx) => [w, idx]));

  const COLOR_TO_NUM = {
    neutral: 0,
    red: 1,
    blue: 2,
    assassin: 3
  };

  const NUM_TO_COLOR = {
    0: "neutral",
    1: "red",
    2: "blue",
    3: "assassin"
  };

  const TEAM_TO_NUM = { red: 0, blue: 1 };
  const NUM_TO_TEAM = { 0: "red", 1: "blue" };

  function bytesToBase64Url(bytes) {
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlToBytes(base64url) {
    const padded = base64url.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (padded.length % 4)) % 4;
    const base64 = padded + "=".repeat(padLen);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  async function compressBytes(bytes) {
    if (typeof CompressionStream === "function") {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
      const buf = await new Response(stream).arrayBuffer();
      return new Uint8Array(buf);
    }
    return bytes;
  }

  async function decompressBytes(bytes) {
    if (typeof DecompressionStream === "function") {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      const buf = await new Response(stream).arrayBuffer();
      return new Uint8Array(buf);
    }
    return bytes;
  }

  function encodeWord(word, encoder) {
    const str = String(word ?? "");
    const dictId = WORD_TO_ID.get(str);
    if (dictId !== undefined) {
      if (dictId < 128) {
        return [new Uint8Array([dictId])];
      }
      const rel = dictId - 128;
      if (rel < 32768) {
        return [new Uint8Array([0x80 | ((rel >> 8) & 0x7f), rel & 0xff])];
      }
    }
    const wBytes = encoder.encode(str);
    const len = Math.min(255, wBytes.length);
    return [new Uint8Array([0xff, len]), wBytes.subarray(0, len)];
  }

  function decodeWord(bytes, posRef, decoder) {
    if (posRef.pos >= bytes.length) {
      throw new Error("単語データが途中で切れています");
    }
    const first = bytes[posRef.pos++];

    if (first < 0x80) {
      const word = WORD_DICT[first];
      if (word === undefined) {
        throw new Error("未知の1バイト単語辞書IDです");
      }
      return word;
    }

    if (first < 0xff) {
      if (posRef.pos >= bytes.length) {
        throw new Error("2バイト単語辞書IDが不足しています");
      }
      const second = bytes[posRef.pos++];
      const rel = ((first & 0x7f) << 8) | second;
      const dictId = 128 + rel;
      const word = WORD_DICT[dictId];
      if (word === undefined) {
        throw new Error("未知の2バイト単語辞書IDです（辞書不一致の可能性）");
      }
      return word;
    }

    if (posRef.pos >= bytes.length) {
      throw new Error("単語長データが不足しています");
    }
    const len = bytes[posRef.pos++];
    if (posRef.pos + len > bytes.length) {
      throw new Error("単語文字列が途中で切れています");
    }
    const word = decoder.decode(bytes.subarray(posRef.pos, posRef.pos + len));
    posRef.pos += len;
    return word;
  }

  function packKifuToBytes(kifu) {
    const encoder = new TextEncoder();
    const parts = [];

    const actionLimit = Math.min(255, kifu.actions.length);
    const header = new Uint8Array(3);
    header[0] = 4;
    header[1] = (TEAM_TO_NUM[kifu.firstTeam] ?? 0) & 1;
    header[2] = actionLimit;

    const colorBytes = new Uint8Array(7);
    for (let i = 0; i < 25; i++) {
      const cVal = COLOR_TO_NUM[kifu.cards[i]?.color] ?? 0;
      const bitPos = i * 2;
      const byteIdx = Math.floor(bitPos / 8);
      const shift = 6 - (bitPos % 8);
      if (shift >= 0) {
        colorBytes[byteIdx] |= (cVal & 3) << shift;
      } else {
        colorBytes[byteIdx] |= (cVal & 3) >> 1;
        colorBytes[byteIdx + 1] |= (cVal & 1) << 7;
      }
    }

    parts.push(header, colorBytes);

    for (let i = 0; i < 25; i++) {
      parts.push(...encodeWord(kifu.cards[i]?.word, encoder));
    }

    for (let i = 0; i < actionLimit; i++) {
      const act = kifu.actions[i];
      const tBit = ((TEAM_TO_NUM[act.team] ?? 0) & 1) << 1;

      if (act.type === "guess") {
        parts.push(new Uint8Array([0x00 | tBit, Number(act.cardIndex) & 0xff]));
      } else if (act.type === "endTurn") {
        parts.push(new Uint8Array([0x01 | tBit]));
      } else if (act.type === "clue") {
        parts.push(
          new Uint8Array([0x02 | tBit, Number(act.count) & 0xff]),
          ...encodeWord(act.word, encoder)
        );
      }
    }

    const totalLen = parts.reduce((sum, arr) => sum + arr.length, 0);
    const out = new Uint8Array(totalLen);
    let offset = 0;
    for (const arr of parts) {
      out.set(arr, offset);
      offset += arr.length;
    }
    return out;
  }

  function unpackBytesToKifu(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length < 10) {
      throw new Error("不正な棋譜データです");
    }

    const version = bytes[0];
    if (version !== 4) {
      throw new Error("未対応の棋譜バージョンです");
    }

    const firstTeam = NUM_TO_TEAM[bytes[1] & 1] || "red";
    const actionCount = bytes[2];

    const colorBytes = bytes.subarray(3, 10);
    const colors = [];
    for (let i = 0; i < 25; i++) {
      const bitPos = i * 2;
      const byteIdx = Math.floor(bitPos / 8);
      const shift = 6 - (bitPos % 8);
      let cVal = 0;
      if (shift >= 0) {
        cVal = (colorBytes[byteIdx] >> shift) & 3;
      } else {
        cVal = ((colorBytes[byteIdx] & 1) << 1) | ((colorBytes[byteIdx + 1] >> 7) & 1);
      }
      colors.push(NUM_TO_COLOR[cVal] || "neutral");
    }

    const decoder = new TextDecoder();
    const posRef = { pos: 10 };
    const cards = [];

    for (let i = 0; i < 25; i++) {
      const word = decodeWord(bytes, posRef, decoder);
      cards.push({ index: i, word, color: colors[i] });
    }

    const actions = [];
    for (let i = 0; i < actionCount; i++) {
      if (posRef.pos >= bytes.length) {
        throw new Error("進行ログが途中で切れています");
      }
      const ctrl = bytes[posRef.pos++];
      const kind = ctrl & 0x03;
      const team = NUM_TO_TEAM[(ctrl >> 1) & 1] || "red";

      if (kind === 0) {
        if (posRef.pos >= bytes.length) {
          throw new Error("選択カード情報が不足しています");
        }
        const cardIndex = bytes[posRef.pos++];
        actions.push({ type: "guess", team, cardIndex });
      } else if (kind === 1) {
        actions.push({ type: "endTurn", team });
      } else if (kind === 2) {
        if (posRef.pos >= bytes.length) {
          throw new Error("ヒント数字が不足しています");
        }
        const count = bytes[posRef.pos++];
        const word = decodeWord(bytes, posRef, decoder);
        actions.push({ type: "clue", team, word, count });
      } else {
        throw new Error("未知の操作種別です");
      }
    }

    return {
      version: 1,
      firstTeam,
      cards,
      actions
    };
  }

  function isValidKifu(obj) {
    return (
      obj &&
      typeof obj === "object" &&
      (obj.firstTeam === "red" || obj.firstTeam === "blue") &&
      Array.isArray(obj.cards) &&
      obj.cards.length === 25 &&
      Array.isArray(obj.actions)
    );
  }

  async function encodeKifuToHash(kifu) {
    const rawBytes = packKifuToBytes(kifu);
    const compressed = await compressBytes(rawBytes);
    const encoded = bytesToBase64Url(compressed);
    return `#d=${encoded}`;
  }

  async function decodeKifuFromHash(hashStr = window.location.hash) {
    if (!hashStr || !hashStr.startsWith("#")) return null;
    const raw = hashStr.slice(1);
    const params = new URLSearchParams(raw);
    const encoded = params.get("d");
    if (!encoded) return null;

    const compressedBytes = base64UrlToBytes(encoded);
    const plainBytes = await decompressBytes(compressedBytes);
    const kifu = unpackBytesToKifu(plainBytes);

    if (!isValidKifu(kifu)) {
      throw new Error("棋譜データの形式が正しくありません");
    }
    return kifu;
  }

  function extractHashFromInput(input) {
    const trimmed = (input || "").trim();
    if (!trimmed) return "";
    const hashIdx = trimmed.indexOf("#");
    if (hashIdx >= 0) return trimmed.slice(hashIdx);
    if (trimmed.startsWith("d=")) return `#${trimmed}`;
    return `#d=${trimmed}`;
  }

  window.KifuCodec = {
    encodeKifuToHash,
    decodeKifuFromHash,
    extractHashFromInput
  };
})();
