/**
 * Hong Kong mahjong rules (三番起糊). Pure functions for browser and Node tests.
 * House-rule choices are documented in analyzeWin.HOUSE_RULES and the in-game help.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.HKMahjong = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SUITS = ["m", "p", "s"];
  const WINDS = ["we", "ws", "ww", "wn"];
  const DRAGONS = ["dr", "dg", "dw"];
  const HONORS = [...WINDS, ...DRAGONS];
  const FLOWERS = ["f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8"];
  const FLOWER_NAMES = {
    f1: "春",
    f2: "夏",
    f3: "秋",
    f4: "冬",
    f5: "梅",
    f6: "蘭",
    f7: "菊",
    f8: "竹",
  };
  const TILE_NAMES = {
    m1: "一萬萬",
    m2: "貳萬",
    m3: "參萬",
    m4: "肆萬",
    m5: "伍萬",
    m6: "陸萬",
    m7: "柒萬",
    m8: "捌萬",
    m9: "玖萬",
    p1: "一筒",
    p2: "二筒",
    p3: "三筒",
    p4: "四筒",
    p5: "五筒",
    p6: "六筒",
    p7: "七筒",
    p8: "八筒",
    p9: "九筒",
    s1: "一索",
    s2: "二索",
    s3: "三索",
    s4: "四索",
    s5: "五索",
    s6: "六索",
    s7: "七索",
    s8: "八索",
    s9: "九索",
    we: "東",
    ws: "南",
    ww: "西",
    wn: "北",
    dr: "紅中",
    dg: "發財",
    dw: "白板",
    ...FLOWER_NAMES,
  };
  const TERMINALS = ["m1", "m9", "p1", "p9", "s1", "s9"];
  const ORPHAN_SET = [...TERMINALS, ...HONORS];
  const WIND_TO_FLOWERS = {
    0: ["f1", "f5"],
    1: ["f2", "f6"],
    2: ["f3", "f7"],
    3: ["f4", "f8"],
  };
  const WIND_TILE = { 0: "we", 1: "ws", 2: "ww", 3: "wn" };
  const WIND_NAMES = ["東", "南", "西", "北"];
  const MIN_FAN = 3;

  const HOUSE_RULES = [
    "四人香港麻雀，144 張（含花牌春夏秋冬梅蘭菊竹）。",
    "三番起糊，雞糊（少於三番）不算勝局。",
    "不設七對子。標準糊牌為四組加將眼，或十三么。",
    "吃只可食上家打出嘅牌；碰、明槓、出衝任何一家都得。",
    "聽牌唔使正式宣告，接近糊牌時只會提示。",
    "花牌各計 1 番；正花（對應門風：東春／梅、南夏／蘭、西秋／菊、北冬／竹）再加 1 番；集齊春夏秋冬或梅蘭菊竹再加 1 番（一台花）。",
    "1 番：自摸、門前清（食出衝且無明吃／碰／明槓；暗槓仍算門前清）、無花、平糊（四組全為順子，對子不限）、圈風刻、門風刻、三元刻（中發白各 1）。圈風兼門風嘅風刻計 2 番。",
    "3 番：對對糊、混一色、三暗刻、搶槓、槓上自摸、海底撈月、河底撈魚。",
    "6 番：清一色、混么九、小三元、小四喜。",
    "8 番：大三元、字一色、清老頭。",
    "13 番：大四喜、十三么、四暗刻、天糊（莊家起手自摸）、地糊（閒家第一次摸牌自摸）。",
    "計番可疊加（例如清一色 + 對對糊），但大三元不再另加三元刻、大／小四喜不再另加圈門風刻、清老頭／混么九／字一色不再另加平糊或對對糊基本型。",
    "出衝由放銃者付分；自摸由其餘三位各付同樣分數。",
    "分數：3番=8、之後每多一番加倍，10番或以上封頂 1024。出衝付一次；自摸收三家（共三倍）。",
    "起始分為 0，只計籌碼／分數，不涉及金錢。",
    "連莊：莊家贏或流局則連莊（圈風不變）；閒家贏則莊權順時針移一位，四個莊走完就轉下一圈風。東西南北四圈打完結束。",
    "流局：牆牌再無牌可摸（補花／補槓亦無牌）即流局。",
    "一炮多響：同一張出衝可以多過一人同時糊，放銃者向每位贏家分別付分。",
    "搶槓只適用於加槓（在已公開碰牌再杠）。暗槓唔可以搶，十三么亦不例外（本家規）。",
  ];

  function canon(tile) {
    if (!tile) return "";
    const s = String(tile);
    const i = s.lastIndexOf("-");
    if (i > 0 && /^\d+$/.test(s.slice(i + 1))) return s.slice(0, i);
    return s;
  }

  function isFlower(tile) {
    return FLOWERS.includes(canon(tile));
  }

  function isHonor(tile) {
    return HONORS.includes(canon(tile));
  }

  function isTerminal(tile) {
    return TERMINALS.includes(canon(tile));
  }

  function isTerminalOrHonor(tile) {
    return isTerminal(tile) || isHonor(tile);
  }

  function isSuited(tile) {
    const c = canon(tile);
    return SUITS.includes(c[0]) && c.length === 2 && c[1] >= "1" && c[1] <= "9";
  }

  function suitOf(tile) {
    const c = canon(tile);
    return isSuited(c) ? c[0] : null;
  }

  function rankOf(tile) {
    const c = canon(tile);
    if (!isSuited(c)) return null;
    return Number(c[1]);
  }

  function nextInSuit(tile) {
    const c = canon(tile);
    if (!isSuited(c)) return null;
    const r = Number(c[1]);
    if (r >= 9) return null;
    return c[0] + (r + 1);
  }

  function tileName(tile) {
    return TILE_NAMES[canon(tile)] || canon(tile);
  }

  function buildTileSet() {
    const tiles = [];
    for (const s of SUITS) {
      for (let r = 1; r <= 9; r++) {
        for (let i = 0; i < 4; i++) tiles.push(`${s}${r}-${i}`);
      }
    }
    for (const w of WINDS) {
      for (let i = 0; i < 4; i++) tiles.push(`${w}-${i}`);
    }
    for (const d of DRAGONS) {
      for (let i = 0; i < 4; i++) tiles.push(`${d}-${i}`);
    }
    for (const f of FLOWERS) tiles.push(`${f}-0`);
    return tiles;
  }

  function shuffle(array, rng) {
    const rand = rng || Math.random;
    const a = array.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function sortTiles(tiles) {
    const order = (t) => {
      const c = canon(t);
      if (isFlower(c)) return 300 + FLOWERS.indexOf(c);
      if (c[0] === "m") return 0 + Number(c[1]);
      if (c[0] === "p") return 20 + Number(c[1]);
      if (c[0] === "s") return 40 + Number(c[1]);
      const wi = WINDS.indexOf(c);
      if (wi >= 0) return 60 + wi;
      const di = DRAGONS.indexOf(c);
      if (di >= 0) return 70 + di;
      return 90;
    };
    return tiles.slice().sort((a, b) => {
      const d = order(a) - order(b);
      return d !== 0 ? d : String(a).localeCompare(String(b));
    });
  }

  function countsOf(tiles) {
    const m = Object.create(null);
    for (const t of tiles) {
      const c = canon(t);
      m[c] = (m[c] || 0) + 1;
    }
    return m;
  }

  function removeN(tiles, c, n) {
    const out = [];
    let left = n;
    for (const t of tiles) {
      if (left > 0 && canon(t) === c) left--;
      else out.push(t);
    }
    return out;
  }

  function replaceFlowers(hands, wall, startSeat) {
    const flowers = [[], [], [], []];
    let seat = startSeat;
    let progressed = true;
    while (progressed) {
      progressed = false;
      for (let k = 0; k < 4; k++) {
        const s = (startSeat + k) % 4;
        const idx = hands[s].findIndex(isFlower);
        if (idx < 0) continue;
        if (wall.length === 0) break;
        const flower = hands[s].splice(idx, 1)[0];
        flowers[s].push(flower);
        const drawn = wall.pop();
        hands[s].push(drawn);
        progressed = true;
        seat = s;
      }
    }
    return { hands, wall, flowers, lastSeat: seat };
  }

  function deal(wall, dealerSeat) {
    const hands = [[], [], [], []];
    let w = wall.slice();
    for (let r = 0; r < 13; r++) {
      for (let k = 0; k < 4; k++) {
        const s = (dealerSeat + k) % 4;
        hands[s].push(w.shift());
      }
    }
    hands[dealerSeat].push(w.shift());
    const replaced = replaceFlowers(hands, w, dealerSeat);
    for (let s = 0; s < 4; s++) replaced.hands[s] = sortTiles(replaced.hands[s]);
    return replaced;
  }

  function canFormChow(hand, discarded) {
    const d = canon(discarded);
    if (!isSuited(d)) return [];
    const suit = d[0];
    const r = Number(d[1]);
    const have = countsOf(hand);
    const patterns = [];
    const tryPat = (ranks) => {
      if (!ranks.includes(r)) return;
      if (ranks.some((x) => x < 1 || x > 9)) return;
      const need = ranks.filter((x) => x !== r);
      if (need.every((x) => have[suit + x] >= 1)) {
        patterns.push(need.map((x) => suit + x));
      }
    };
    tryPat([r - 2, r - 1, r]);
    tryPat([r - 1, r, r + 1]);
    tryPat([r, r + 1, r + 2]);
    const uniq = [];
    const seen = new Set();
    for (const p of patterns) {
      const k = p.slice().sort().join(",");
      if (!seen.has(k)) {
        seen.add(k);
        uniq.push(p);
      }
    }
    return uniq;
  }

  function canPong(hand, discarded) {
    return (countsOf(hand)[canon(discarded)] || 0) >= 2;
  }

  function canMingKong(hand, discarded) {
    return (countsOf(hand)[canon(discarded)] || 0) >= 3;
  }

  function concealedKongs(hand) {
    const c = countsOf(hand);
    return Object.keys(c).filter((k) => !isFlower(k) && c[k] >= 4);
  }

  function canAddKong(hand, melds) {
    const c = countsOf(hand);
    const out = [];
    for (const m of melds || []) {
      if (m.type === "pong") {
        const t = canon(m.tiles[0]);
        if ((c[t] || 0) >= 1) out.push(t);
      }
    }
    return out;
  }

  function previousSeat(seat) {
    return (seat + 3) % 4;
  }

  function nextSeat(seat) {
    return (seat + 1) % 4;
  }

  function seatWindOf(seat, dealerSeat) {
    return (seat - dealerSeat + 4) % 4;
  }

  function isThirteenOrphans(canonicalTiles) {
    if (canonicalTiles.length !== 14) return false;
    const c = countsOf(canonicalTiles);
    const keys = Object.keys(c);
    if (keys.length !== 13) return false;
    if (keys.some((k) => !ORPHAN_SET.includes(k))) return false;
    if (ORPHAN_SET.some((k) => !c[k])) return false;
    const pairs = keys.filter((k) => c[k] === 2);
    const singles = keys.filter((k) => c[k] === 1);
    return pairs.length === 1 && singles.length === 12 && pairs[0] && c[pairs[0]] === 2;
  }

  function searchStandard(tilesCanon, accSets, results) {
    if (tilesCanon.length === 0) {
      results.push(accSets.map((s) => ({ type: s.type, tiles: s.tiles.slice() })));
      return;
    }
    const sorted = tilesCanon.slice().sort();
    const first = sorted[0];
    const c = countsOf(sorted);
    if (c[first] >= 3) {
      searchStandard(removeN(sorted, first, 3), accSets.concat([{ type: "pong", tiles: [first, first, first] }]), results);
    }
    if (isSuited(first)) {
      const n1 = nextInSuit(first);
      const n2 = n1 ? nextInSuit(n1) : null;
      if (n1 && n2 && (c[n1] || 0) >= 1 && (c[n2] || 0) >= 1) {
        let rest = removeN(sorted, first, 1);
        rest = removeN(rest, n1, 1);
        rest = removeN(rest, n2, 1);
        searchStandard(rest, accSets.concat([{ type: "chow", tiles: [first, n1, n2] }]), results);
      }
    }
  }

  function decompositions(concealedCanon, exposedMelds) {
    const tiles = concealedCanon.map(canon).filter((t) => !isFlower(t)).sort();
    const meldSets = (exposedMelds || []).map((m) => ({
      type: m.type === "chow" ? "chow" : m.type === "kong" || m.type === "ankong" || m.type === "jiakong" || m.type === "mingkong" ? "kong" : "pong",
      tiles: (m.tiles || []).map(canon),
      concealed: m.type === "ankong" || m.concealed === true,
      rawType: m.type,
    }));
    const needLen = 14 - meldSets.length * 3;
    if (tiles.length !== needLen && !(meldSets.length === 0 && tiles.length === 14)) {
      if (tiles.length !== 14 - meldSets.length * 3) {
        /* still try if length is 2,5,8,11,14 */
        if (![2, 5, 8, 11, 14].includes(tiles.length)) return [];
      }
    }
    const results = [];
    const c = countsOf(tiles);
    const uniq = Object.keys(c);
    for (const t of uniq) {
      if (c[t] >= 2) {
        const rest = removeN(tiles, t, 2);
        const acc = [{ type: "pair", tiles: [t, t] }];
        if (rest.length === 0) {
          results.push(acc.concat(meldSets));
        } else {
          const inner = [];
          searchStandard(rest, [], inner);
          for (const sets of inner) results.push(acc.concat(sets, meldSets));
        }
      }
    }
    return results;
  }

  function uniqueDecomps(decomps) {
    const seen = new Set();
    const out = [];
    for (const d of decomps) {
      const key = d
        .map((s) => s.type + ":" + s.tiles.map(canon).sort().join(""))
        .sort()
        .join("|");
      if (!seen.has(key)) {
        seen.add(key);
        out.push(d);
      }
    }
    return out;
  }

  function meldIsConcealed(m) {
    return m.rawType === "ankong" || m.concealed === true || (m.type === "kong" && m.rawType === "ankong");
  }

  function isExposedChowPongMingKong(m) {
    const t = m.rawType || m.type;
    return t === "chow" || t === "pong" || t === "mingkong" || t === "jiakong" || (t === "kong" && !meldIsConcealed(m));
  }

  function scoreDecomposition(sets, ctx) {
    const patterns = [];
    const add = (name, fan) => {
      if (fan) patterns.push({ name, fan });
    };

    const pair = sets.find((s) => s.type === "pair");
    const groups = sets.filter((s) => s.type !== "pair");
    const allTiles = sets.flatMap((s) => s.tiles.map(canon));
    const pungs = groups.filter((s) => s.type === "pong" || s.type === "kong");
    const chows = groups.filter((s) => s.type === "chow");
    const concealedPungs = pungs.filter((s) => {
      let concealed = false;
      if (s.rawType === "ankong" || s.concealed) concealed = true;
      else if (s.rawType === "pong" || s.rawType === "mingkong" || s.rawType === "jiakong" || s.rawType === "chow") concealed = false;
      else if (s.type === "pong" && !s.rawType) concealed = true;
      else concealed = !s.rawType;
      if (concealed && !ctx.isSelfDraw && ctx.winTile && s.type === "pong" && s.tiles.map(canon).includes(canon(ctx.winTile))) {
        const alreadyExposed = s.rawType === "pong" || s.rawType === "mingkong" || s.rawType === "jiakong";
        if (!alreadyExposed) concealed = false;
      }
      return concealed;
    });

    const suitsPresent = new Set(allTiles.filter(isSuited).map(suitOf));
    const hasHonor = allTiles.some(isHonor);
    const allHonor = allTiles.every(isHonor);
    const allTerminal = allTiles.every(isTerminal);
    const allTermHonor = allTiles.every(isTerminalOrHonor);
    const allPungs = chows.length === 0 && pungs.length === 4;
    const allChows = chows.length === 4;

    const exposed = (ctx.melds || []).some(isExposedChowPongMingKong);
    const menQianQing = !exposed;

    let skipPungBonuses = false;
    let skipAllPungsFan = false;
    let skipPingHu = false;

    if (allHonor) {
      add("字一色", 8);
      skipPungBonuses = true;
      skipAllPungsFan = true;
      skipPingHu = true;
    }
    if (allTerminal) {
      add("清老頭", 8);
      skipPungBonuses = true;
      skipAllPungsFan = true;
      skipPingHu = true;
    } else if (allTermHonor && !allHonor) {
      add("混么九", 6);
      skipPungBonuses = true;
      skipAllPungsFan = true;
      skipPingHu = true;
    }

    const dragonPungs = pungs.filter((p) => DRAGONS.includes(canon(p.tiles[0])));
    const windPungs = pungs.filter((p) => WINDS.includes(canon(p.tiles[0])));
    const dragonPair = pair && DRAGONS.includes(canon(pair.tiles[0]));
    const windPair = pair && WINDS.includes(canon(pair.tiles[0]));

    if (dragonPungs.length === 3) {
      add("大三元", 8);
      skipPungBonuses = true;
    } else if (dragonPungs.length === 2 && dragonPair) {
      add("小三元", 6);
      skipPungBonuses = true;
    }

    if (windPungs.length === 4) {
      add("大四喜", 13);
      skipPungBonuses = true;
    } else if (windPungs.length === 3 && windPair) {
      add("小四喜", 6);
      skipPungBonuses = true;
    }

    if (suitsPresent.size === 1 && !hasHonor && !allTerminal) add("清一色", 6);
    else if (suitsPresent.size === 1 && hasHonor && !allHonor) add("混一色", 3);

    if (allPungs && !skipAllPungsFan) add("對對糊", 3);
    if (allChows && !skipPingHu) add("平糊", 1);

    if (concealedPungs.length === 4) add("四暗刻", 13);
    else if (concealedPungs.length === 3) add("三暗刻", 3);

    if (!skipPungBonuses) {
      const seatTile = WIND_TILE[ctx.seatWind];
      const roundTile = WIND_TILE[ctx.roundWind];
      for (const p of pungs) {
        const t = canon(p.tiles[0]);
        if (DRAGONS.includes(t)) {
          const names = { dr: "紅中刻", dg: "發財刻", dw: "白板刻" };
          add(names[t], 1);
        }
        if (t === seatTile && t === roundTile) {
          add("圈風門風刻", 2);
        } else if (t === seatTile) {
          add("門風刻", 1);
        } else if (t === roundTile) {
          add("圈風刻", 1);
        }
      }
    }

    const flowers = (ctx.flowers || []).map(canon);
    for (const f of flowers) add("花牌・" + (FLOWER_NAMES[f] || f), 1);
    const matching = WIND_TO_FLOWERS[ctx.seatWind] || [];
    for (const f of flowers) {
      if (matching.includes(f)) add("正花・" + FLOWER_NAMES[f], 1);
    }
    const seasons = ["f1", "f2", "f3", "f4"];
    const plants = ["f5", "f6", "f7", "f8"];
    if (seasons.every((x) => flowers.includes(x))) add("一台花・四季", 1);
    if (plants.every((x) => flowers.includes(x))) add("一台花・四君子", 1);
    if (flowers.length === 0) add("無花", 1);

    if (ctx.isSelfDraw) add("自摸", 1);
    if (menQianQing && !ctx.isSelfDraw) add("門前清", 1);
    if (menQianQing && ctx.isSelfDraw) {
      /* 自摸 already counted; 門前清 on self-draw is also awarded in many HK tables as 門清 */
      add("門前清", 1);
    }
    if (ctx.isRobKong) add("搶槓", 3);
    if (ctx.isKongReplacement && ctx.isSelfDraw) add("槓上自摸", 3);
    if (ctx.isLastTile && ctx.isSelfDraw) add("海底撈月", 3);
    if (ctx.isLastDiscard && !ctx.isSelfDraw) add("河底撈魚", 3);
    if (ctx.isHeaven) add("天糊", 13);
    if (ctx.isEarth) add("地糊", 13);

    const fan = patterns.reduce((s, p) => s + p.fan, 0);
    return { fan, patterns };
  }

  function pointsForFan(fan) {
    const f = Math.max(0, fan);
    if (f < MIN_FAN) return 0;
    const capped = Math.min(f, 10);
    return 8 * Math.pow(2, capped - 3);
  }

  function analyzeWin(input) {
    const concealed = (input.concealed || []).map(canon).filter((t) => !isFlower(t));
    const flowers = (input.flowers || []).map(canon);
    const melds = input.melds || [];
    const winTile = canon(input.winTile);
    const ctx = {
      flowers,
      melds,
      winTile,
      seatWind: input.seatWind || 0,
      roundWind: input.roundWind || 0,
      isSelfDraw: !!input.isSelfDraw,
      isRobKong: !!input.isRobKong,
      isKongReplacement: !!input.isKongReplacement,
      isLastTile: !!input.isLastTile,
      isLastDiscard: !!input.isLastDiscard,
      isHeaven: !!input.isHeaven,
      isEarth: !!input.isEarth,
    };

    if (melds.length === 0 && isThirteenOrphans(concealed)) {
      const patterns = [{ name: "十三么", fan: 13 }];
      if (ctx.isSelfDraw) patterns.push({ name: "自摸", fan: 1 });
      if (ctx.isRobKong) patterns.push({ name: "搶槓", fan: 3 });
      if (ctx.isHeaven) patterns.push({ name: "天糊", fan: 13 });
      if (ctx.isEarth) patterns.push({ name: "地糊", fan: 13 });
      for (const f of flowers) patterns.push({ name: "花牌・" + (FLOWER_NAMES[f] || f), fan: 1 });
      const fan = patterns.reduce((s, p) => s + p.fan, 0);
      return {
        ok: true,
        kind: "thirteen_orphans",
        fan,
        patterns,
        points: pointsForFan(fan),
        reason: null,
      };
    }

    const decomps = uniqueDecomps(decompositions(concealed, melds));
    if (decomps.length === 0) {
      return { ok: false, kind: null, fan: 0, patterns: [], points: 0, reason: "不是糊牌" };
    }

    let best = null;
    for (const d of decomps) {
      const scored = scoreDecomposition(d, ctx);
      if (!best || scored.fan > best.fan) best = { ...scored, sets: d };
    }

    if (best.fan < MIN_FAN) {
      return {
        ok: false,
        kind: "chicken",
        fan: best.fan,
        patterns: best.patterns,
        points: 0,
        reason: "雞糊（少於三番）",
        sets: best.sets,
      };
    }
    return {
      ok: true,
      kind: "standard",
      fan: best.fan,
      patterns: best.patterns,
      points: pointsForFan(best.fan),
      reason: null,
      sets: best.sets,
    };
  }

  function isTenpai(concealed, melds) {
    const tiles = (concealed || []).map(canon).filter((t) => !isFlower(t));
    const all = [];
    for (const s of SUITS) for (let r = 1; r <= 9; r++) all.push(s + r);
    all.push(...HONORS);
    const waits = [];
    for (const t of all) {
      const r = analyzeWin({
        concealed: tiles.concat([t]),
        melds,
        flowers: ["f1", "f2", "f3"],
        winTile: t,
        isSelfDraw: true,
        seatWind: 0,
        roundWind: 0,
      });
      if (r.ok || r.kind === "chicken") waits.push(t);
    }
    return waits;
  }

  function claimPriority(type) {
    if (type === "win") return 3;
    if (type === "kong" || type === "mingkong") return 2;
    if (type === "pong") return 2;
    if (type === "chi" || type === "chow") return 1;
    return 0;
  }

  function resolveClaims(claims, discardSeat) {
    const wins = claims.filter((c) => c.type === "win");
    if (wins.length) return { type: "win", winners: wins.map((w) => w.seat) };
    const pongs = claims.filter((c) => c.type === "pong" || c.type === "kong" || c.type === "mingkong");
    if (pongs.length) {
      pongs.sort((a, b) => ((a.seat - discardSeat + 4) % 4) - ((b.seat - discardSeat + 4) % 4));
      return pongs[0];
    }
    const chi = claims.find((c) => (c.type === "chi" || c.type === "chow") && c.seat === nextSeat(discardSeat));
    if (chi) return chi;
    return null;
  }

  function takeTilesFromHand(hand, canons, countMapNeeded) {
    const need = countMapNeeded || countsOf(canons);
    const remaining = hand.slice();
    const taken = [];
    for (const k of Object.keys(need)) {
      let n = need[k];
      for (let i = remaining.length - 1; i >= 0 && n > 0; i--) {
        if (canon(remaining[i]) === k) {
          taken.push(remaining.splice(i, 1)[0]);
          n--;
        }
      }
      if (n > 0) return null;
    }
    return { hand: remaining, taken };
  }

  /**
   * Claim-phase action list for one seat. 'pass' is added only when the seat
   * has at least one real claim (chi / pong / mingkong / win).
   */
  function claimPromptActions(input) {
    const hand = input.hand || [];
    const discarded = input.discarded;
    const seat = input.seat;
    const discardSeat = input.discardSeat;
    const fromAddKong = !!input.fromAddKong;
    if (seat === discardSeat) return [];
    const acts = [];
    if (!fromAddKong && canPong(hand, discarded)) acts.push("pong");
    if (!fromAddKong && canMingKong(hand, discarded)) acts.push("mingkong");
    if (!fromAddKong && seat === nextSeat(discardSeat)) {
      for (const pat of canFormChow(hand, discarded)) {
        acts.push("chi:" + pat.join(","));
      }
    }
    if (input.canWin) acts.push("win");
    if (acts.length === 0) return [];
    return ["pass"].concat(acts);
  }

  function shouldEnterClaimPhase(eligibleSeats) {
    return Array.isArray(eligibleSeats) && eligibleSeats.length > 0;
  }

  /**
   * Wait only for eligible seats. After a win is submitted, wait only for
   * other eligible winners (一炮多響). Ineligible seats are ignored.
   */
  function mustWaitForClaims(input) {
    if (input.deadlinePassed) return false;
    const eligible = input.eligible || [];
    const responded = new Set(input.responded || []);
    const pending = eligible.filter((s) => !responded.has(s));
    if (pending.length === 0) return false;
    const submittedWins = input.submittedWins || [];
    const canWinSeats = input.canWinSeats || [];
    if (submittedWins.length > 0) {
      return pending.some((s) => canWinSeats.includes(s));
    }
    return true;
  }

  const api = {
    SUITS,
    WINDS,
    DRAGONS,
    HONORS,
    FLOWERS,
    FLOWER_NAMES,
    TILE_NAMES,
    TERMINALS,
    ORPHAN_SET,
    WIND_TO_FLOWERS,
    WIND_TILE,
    WIND_NAMES,
    MIN_FAN,
    HOUSE_RULES,
    canon,
    isFlower,
    isHonor,
    isTerminal,
    isTerminalOrHonor,
    isSuited,
    suitOf,
    rankOf,
    nextInSuit,
    tileName,
    buildTileSet,
    shuffle,
    sortTiles,
    countsOf,
    replaceFlowers,
    deal,
    canFormChow,
    canPong,
    canMingKong,
    concealedKongs,
    canAddKong,
    previousSeat,
    nextSeat,
    seatWindOf,
    isThirteenOrphans,
    decompositions,
    analyzeWin,
    pointsForFan,
    isTenpai,
    claimPriority,
    resolveClaims,
    takeTilesFromHand,
    claimPromptActions,
    shouldEnterClaimPhase,
    mustWaitForClaims,
  };
  return api;
});
