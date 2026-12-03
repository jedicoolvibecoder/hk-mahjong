(function (root) {
  "use strict";
  const MJ = root.HKMahjong;
  const T = root.HKTiles;

  function el(html) {
    const box = document.createElement("div");
    box.innerHTML = html.trim();
    return box.firstElementChild;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function lobbyView(opts) {
    const nick = escapeHtml(opts.nickname || "");
    const code = escapeHtml(opts.code || "");
    const err = opts.error ? `<div class="error" role="alert">${escapeHtml(opts.error)}</div>` : "";
    const notice = opts.notice ? `<div class="notice">${escapeHtml(opts.notice)}</div>` : "";
    const rules = MJ.HOUSE_RULES.map((r) => `<li>${escapeHtml(r)}</li>`).join("");
    return el(`
      <main class="lobby">
        <section class="lobby-card">
          <h1>香港麻雀</h1>
          <p class="subtitle">三番起糊　朋友局</p>
          <label for="nick">暱稱</label>
          <input id="nick" type="text" maxlength="16" value="${nick}" placeholder="例如：東家" autocomplete="nickname" />
          <div class="row">
            <button type="button" class="btn" data-act="create">開新牌局</button>
          </div>
          <label for="code">房號</label>
          <input id="code" type="text" maxlength="8" value="${code}" placeholder="輸入六位房號" autocapitalize="characters" />
          <div class="row">
            <button type="button" class="btn ghost" data-act="join">加入牌局</button>
          </div>
          ${err}${notice}
          <details class="rules">
            <summary>計番同家規</summary>
            <ol>${rules}</ol>
          </details>
        </section>
      </main>`);
  }

  function windName(i) {
    return MJ.WIND_NAMES[i] || "?";
  }

  function tileRow(ids, opts) {
    const o = opts || {};
    return (ids || [])
      .map((id) => T.faceSVG(id, { last: o.last && id === o.last }))
      .join("");
  }

  function backs(n) {
    const count = Math.max(0, Math.min(14, n | 0));
    return Array.from({ length: count }, () => T.backSVG()).join("");
  }

  function meldHtml(melds) {
    return (melds || [])
      .map((m) => `<span class="meld-group">${(m.tiles || []).map((t) => T.faceSVG(t)).join("")}</span>`)
      .join(" ");
  }

  function seatLabel(state, seat) {
    const s = (state.seats || []).find((x) => x.seat === seat);
    if (!s) return `<div class="seat-tag">空位</div>`;
    const wind = windName(MJ.seatWindOf(seat, state.game.dealerSeat));
    const you = s.you ? "（你）" : "";
    const turn = state.game.turnSeat === seat && state.game.phase !== "lobby" && state.game.phase !== "hand_over" && state.game.phase !== "finished";
    return `<div class="seat-tag${turn ? " turn" : ""}">${escapeHtml(s.nickname)}${you}<br>門風${wind}　<span class="score">${s.score}分</span></div>`;
  }

  function statusText(state) {
    const ps = state.game.publicState || {};
    if (ps.message) return ps.message;
    const phase = state.game.phase;
    if (phase === "lobby") return "等待四位玩家入座";
    if (phase === "draw") return "等待 " + ((state.seats || []).find((s) => s.seat === state.game.turnSeat) || {}).nickname + " 摸牌";
    if (phase === "discard") return "等待出牌";
    if (phase === "claim") return "可以碰、槓、吃或糊";
    if (phase === "hand_over") return "呢局已經結束";
    if (phase === "finished") return "四圈打完";
    return "";
  }

  function legalButtons(legal) {
    const items = legal || [];
    const btns = [];
    for (const item of items) {
      if (item === "draw") btns.push(`<button class="btn" data-act="draw">摸牌</button>`);
      else if (item === "discard") btns.push(`<button class="btn" data-act="discard">出牌</button>`);
      else if (item === "pass") btns.push(`<button class="btn ghost" data-act="pass">跳過</button>`);
      else if (item === "win") btns.push(`<button class="btn danger" data-act="win">糊</button>`);
      else if (item === "win_self") btns.push(`<button class="btn danger" data-act="win-self">自摸</button>`);
      else if (item === "pong") btns.push(`<button class="btn" data-act="pong">碰</button>`);
      else if (item === "mingkong") btns.push(`<button class="btn" data-act="mingkong">明槓</button>`);
      else if (item.startsWith("chi:")) {
        const tiles = item.slice(4);
        btns.push(`<button class="btn" data-act="chi" data-tiles="${escapeHtml(tiles)}">吃 ${escapeHtml(tiles)}</button>`);
      } else if (item.startsWith("ankong:")) {
        const t = item.slice(7);
        btns.push(`<button class="btn" data-act="ankong" data-tile="${escapeHtml(t)}">暗槓 ${escapeHtml(MJ.tileName(t))}</button>`);
      } else if (item.startsWith("jiakong:")) {
        const t = item.slice(8);
        btns.push(`<button class="btn" data-act="jiakong" data-tile="${escapeHtml(t)}">加槓 ${escapeHtml(MJ.tileName(t))}</button>`);
      } else if (item === "start") btns.push(`<button class="btn" data-act="start">開局發牌</button>`);
      else if (item === "next_hand") btns.push(`<button class="btn" data-act="next">下一局</button>`);
      else if (item === "leave") btns.push(`<button class="btn ghost" data-act="leave">離開座位</button>`);
    }
    return btns.join("");
  }

  function resultModal(state) {
    const wr = (state.game.publicState || {}).winResult;
    if (!wr || (state.game.phase !== "hand_over" && state.game.phase !== "finished")) return "";
    const title = wr.kind === "draw" ? "流局" : "糊牌結果";
    const lines = (wr.lines || []).map((x) => `<li>${escapeHtml(x)}</li>`).join("");
    const next = state.game.phase === "finished" ? "四圈已經打完" : "可以開下一局";
    const btn = state.game.phase === "finished" ? "" : `<button class="btn" data-act="next">下一局</button>`;
    return `<div class="modal-back"><div class="modal" role="dialog" aria-labelledby="res-title">
      <h2 id="res-title">${title}</h2>
      <ul>${lines || `<li>${next}</li>`}</ul>
      <div class="row">${btn}<button class="btn ghost" data-act="close-modal">關閉</button></div>
    </div></div>`;
  }

  function tableView(state) {
    const youSeat = (state.you && typeof state.you.seat === "number") ? state.you.seat : 0;
    const rel = (abs) => (abs - youSeat + 4) % 4;
    const absOf = { 0: youSeat, 1: (youSeat + 1) % 4, 2: (youSeat + 2) % 4, 3: (youSeat + 3) % 4 };
    const ps = state.game.publicState || {};
    const discards = ps.discards || [[], [], [], []];
    const melds = ps.melds || [[], [], [], []];
    const flowers = ps.flowers || [[], [], [], []];
    const counts = ps.concealedCounts || [13, 13, 13, 13];
    const last = ps.lastDiscard && ps.lastDiscard.tile;
    const hand = (state.you && state.you.hand) || [];
    const legal = (state.you && state.you.legal) || [];
    const lastDrawn = state.you && state.you.lastDrawn;

    function hidden(seat) {
      if (seat === youSeat) return "";
      return `<div class="hidden-row">${backs(counts[seat] || 0)}</div>`;
    }

    const g = state.game;
    return el(`
      <main class="table-page">
        <header class="hud">
          <div>
            <div class="hud-brand">香港麻雀</div>
            <div class="hud-meta">
              <span class="code-chip" title="房號">房 ${escapeHtml(state.room.code)}</span>
              <span>${windName(g.roundWind)}風圈</span>
              <span>莊：${windName(0)}（${escapeHtml(((state.seats||[]).find(s => s.seat===g.dealerSeat)||{}).nickname || "")}）</span>
              <span>連莊 ${g.lianZhuang || 0}</span>
              <span>餘牌 ${ps.wallRemaining ?? "—"}</span>
            </div>
          </div>
          <div class="share-row">
            <button class="btn small ghost" data-act="copy">複製連結</button>
            <button class="btn small ghost" data-act="help">規則</button>
            <button class="btn small ghost" data-act="home">離開</button>
          </div>
        </header>
        <section class="arena">
          <div class="opp">
            ${seatLabel(state, absOf[2])}
            ${hidden(absOf[2])}
            <div class="flower-line">${tileRow(flowers[absOf[2]])}</div>
            <div class="meld-line">${meldHtml(melds[absOf[2]])}</div>
          </div>
          <div class="center-well">
            <div class="discard-line">${tileRow(discards[absOf[2]], { last })}</div>
            <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:6px;align-items:center;">
              <div>
                ${seatLabel(state, absOf[3])}
                ${hidden(absOf[3])}
                <div class="discard-line">${tileRow(discards[absOf[3]], { last })}</div>
                <div class="meld-line">${meldHtml(melds[absOf[3]])}</div>
              </div>
              <div class="status-line">${escapeHtml(statusText(state))}</div>
              <div>
                ${seatLabel(state, absOf[1])}
                ${hidden(absOf[1])}
                <div class="discard-line">${tileRow(discards[absOf[1]], { last })}</div>
                <div class="meld-line">${meldHtml(melds[absOf[1]])}</div>
              </div>
            </div>
            <div class="discard-line">${tileRow(discards[absOf[0]], { last })}</div>
          </div>
          <div></div>
        </section>
        <footer class="player-dock">
          <div class="actions">${legalButtons(legal)}</div>
          <div class="flower-line">${tileRow(flowers[youSeat])}</div>
          <div class="meld-line">${meldHtml(melds[youSeat])}</div>
          ${seatLabel(state, youSeat)}
          <div class="hand" role="listbox" aria-label="你嘅手牌">
            ${MJ.sortTiles(hand).map((id) => T.tileButton(id, { selected: false, last: id === lastDrawn, className: id === lastDrawn ? "is-drawn" : "" })).join("")}
          </div>
        </footer>
        ${resultModal(state)}
      </main>`);
  }

  function helpModal() {
    const rules = MJ.HOUSE_RULES.map((r) => `<li>${escapeHtml(r)}</li>`).join("");
    return el(`<div class="modal-back" data-act="close-modal"><div class="modal" role="dialog">
      <h2>計番同家規</h2>
      <ol>${rules}</ol>
      <button class="btn" data-act="close-modal">關閉</button>
    </div></div>`);
  }

  root.HKUI = { lobbyView, tableView, helpModal, escapeHtml, statusText };
})(typeof self !== "undefined" ? self : this);
