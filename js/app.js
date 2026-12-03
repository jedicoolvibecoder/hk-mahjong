(function () {
  "use strict";
  const Net = window.HKNet;
  const UI = window.HKUI;
  const appEl = document.getElementById("app");

  const state = {
    screen: "lobby",
    nickname: localStorage.getItem(Net.NICK_KEY) || "",
    codeInput: "",
    error: "",
    notice: "",
    game: null,
    selected: null,
    busy: false,
  };

  let claimTimer = null;
  let hbTimer = null;
  let pollTimer = null;
  let loopGameId = null;
  const POLL_MS = 2000;

  function qsRoom() {
    const u = new URL(location.href);
    return (u.searchParams.get("room") || "").trim().toUpperCase();
  }

  function setRoomInUrl(code) {
    const u = new URL(location.href);
    if (code) u.searchParams.set("room", code);
    else u.searchParams.delete("room");
    history.replaceState(null, "", u.pathname + u.search + u.hash);
  }

  function nick() {
    const input = document.getElementById("nick");
    const value = (input ? input.value : state.nickname).trim();
    state.nickname = value.slice(0, 16);
    localStorage.setItem(Net.NICK_KEY, state.nickname);
    return state.nickname;
  }

  function render() {
    appEl.innerHTML = "";
    if (state.screen === "lobby" || !state.game) {
      const view = UI.lobbyView({
        nickname: state.nickname,
        code: state.codeInput || qsRoom(),
        error: state.error,
        notice: state.notice,
      });
      appEl.appendChild(view);
      return;
    }
    appEl.appendChild(UI.tableView(state.game));
    const hand = appEl.querySelector(".hand");
    if (hand && state.selected) {
      const btn = hand.querySelector(`[data-tile="${CSS.escape(state.selected)}"]`);
      if (btn) {
        btn.classList.add("is-selected");
        btn.setAttribute("aria-pressed", "true");
        const svg = btn.querySelector(".tile-svg");
        if (svg) svg.classList.add("is-selected");
      }
    }
    armClaimTimer();
  }

  function armClaimTimer() {
    if (claimTimer) {
      clearTimeout(claimTimer);
      claimTimer = null;
    }
    const g = state.game && state.game.game;
    if (!g || g.phase !== "claim") return;
    const deadline = g.publicState && g.publicState.claimDeadline;
    if (!deadline) return;
    const ms = new Date(deadline).getTime() - Date.now() + 250;
    claimTimer = setTimeout(() => {
      run("resolve", () => Net.api.resolveClaims(g.id));
    }, Math.max(200, ms));
  }

  function startLoops(gameId) {
    stopLoops();
    loopGameId = gameId;
    hbTimer = setInterval(() => {
      Net.api.heartbeat(gameId).catch(() => {});
      Net.sendPresence({ type: "presence", at: Date.now() }).catch(() => {});
    }, 15000);
    pollTimer = setInterval(() => {
      refresh(true).catch(() => {});
    }, POLL_MS);
  }

  function ensureLoops(gameId) {
    if (loopGameId === gameId && pollTimer) return;
    startLoops(gameId);
  }

  function stopLoops() {
    if (hbTimer) clearInterval(hbTimer);
    if (pollTimer) clearInterval(pollTimer);
    if (claimTimer) clearTimeout(claimTimer);
    hbTimer = pollTimer = claimTimer = null;
    loopGameId = null;
  }

  /* Join is fire-and-forget: never await subscribe on the action path (busy flag). */
  function ensureChannel(code) {
    if (!code) return;
    Net.joinChannel(code, onBroadcast).catch(() => {
      state.notice = "即時同步尚未連上，會改用定期更新。";
    });
  }

  function applyState(data, opts) {
    if (!data || !data.game) return;
    state.game = data;
    state.screen = "table";
    state.error = "";
    const code = data.room && data.room.code;
    if (code) setRoomInUrl(code);
    if (!opts || !opts.silentRender) render();
    if (!opts || !opts.skipChannel) ensureChannel(code);
    if (data.game && data.game.id) ensureLoops(data.game.id);
  }

  async function refresh(silent) {
    if (!state.game || !state.game.game) return;
    const data = await Net.api.getState(state.game.game.id);
    const prev = state.selected;
    applyState(data, { silentRender: !!silent, skipChannel: true });
    state.selected = prev;
    if (silent) render();
  }

  function onBroadcast(payload) {
    if (!payload) return;
    if (payload.type === "presence") return;
    refresh(true).catch(() => {});
  }

  async function afterAction(data) {
    applyState(data);
    Net.sendSync({
      type: "refresh",
      gameId: data.game && data.game.id,
      phase: data.game && data.game.phase,
    }).catch(() => {});
  }

  async function run(label, fn) {
    if (state.busy) return;
    state.busy = true;
    state.error = "";
    try {
      const data = await fn();
      if (data) await afterAction(data);
    } catch (err) {
      state.error = err.message || String(err);
      if (state.screen === "lobby") render();
      else {
        const dock = appEl.querySelector(".actions");
        if (dock) {
          const note = document.createElement("div");
          note.className = "error";
          note.textContent = state.error;
          dock.after(note);
          setTimeout(() => note.remove(), 4000);
        } else render();
      }
    } finally {
      state.busy = false;
    }
  }

  async function createRoom() {
    const name = nick();
    if (!name) {
      state.error = "請先填寫暱稱。";
      render();
      return;
    }
    await run("create", () => Net.api.createRoom(name));
  }

  async function joinRoom(code) {
    const name = nick();
    if (!name) {
      state.error = "請先填寫暱稱。";
      render();
      return;
    }
    const c = (code || (document.getElementById("code") && document.getElementById("code").value) || "").trim().toUpperCase();
    if (!c) {
      state.error = "請輸入房號。";
      render();
      return;
    }
    await run("join", () => Net.api.joinRoom(c, name));
  }

  function selectedOrLast() {
    if (state.selected) return state.selected;
    const hand = (state.game && state.game.you && state.game.you.hand) || [];
    return hand[hand.length - 1] || null;
  }

  document.addEventListener("click", (ev) => {
    const actEl = ev.target.closest("[data-act]");
    const tileBtn = ev.target.closest(".tile[data-tile]");
    if (tileBtn && !actEl) {
      ev.preventDefault();
      const id = tileBtn.getAttribute("data-tile");
      state.selected = state.selected === id ? null : id;
      render();
      return;
    }
    if (!actEl) return;
    const act = actEl.getAttribute("data-act");
    const gameId = state.game && state.game.game && state.game.game.id;
    if (act === "create") createRoom();
    else if (act === "join") joinRoom();
    else if (act === "start") run("start", () => Net.api.startGame(gameId));
    else if (act === "draw") run("draw", () => Net.api.draw(gameId));
    else if (act === "discard") {
      const tile = selectedOrLast();
      if (!tile) {
        state.error = "請先選一張牌再打出。";
        render();
        return;
      }
      run("discard", () => Net.api.discard(gameId, tile));
      state.selected = null;
    } else if (act === "pass") run("pass", () => Net.api.claim(gameId, "pass", []));
    else if (act === "pong") run("pong", () => Net.api.claim(gameId, "pong", []));
    else if (act === "mingkong") run("mingkong", () => Net.api.claim(gameId, "mingkong", []));
    else if (act === "chi") {
      const tiles = (actEl.getAttribute("data-tiles") || "").split(",").filter(Boolean);
      run("chi", () => Net.api.claim(gameId, "chi", tiles));
    } else if (act === "win") run("win", () => Net.api.claim(gameId, "win", []));
    else if (act === "win-self") run("win-self", () => Net.api.winSelf(gameId));
    else if (act === "ankong") run("ankong", () => Net.api.kongSelf(gameId, "ankong", actEl.getAttribute("data-tile")));
    else if (act === "jiakong") run("jiakong", () => Net.api.kongSelf(gameId, "jiakong", actEl.getAttribute("data-tile")));
    else if (act === "next") run("next", () => Net.api.nextHand(gameId));
    else if (act === "leave") run("leave", () => Net.api.leaveLobby(gameId)).then(() => {
      if (state.game && state.game.game && state.game.game.phase === "lobby") return;
    });
    else if (act === "home") {
      stopLoops();
      Net.leaveChannel();
      state.screen = "lobby";
      state.game = null;
      state.error = "";
      render();
    } else if (act === "copy") {
      const url = location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
          actEl.textContent = "已複製";
          setTimeout(() => (actEl.textContent = "複製連結"), 1500);
        });
      }
    } else if (act === "help") {
      document.body.appendChild(UI.helpModal());
    } else if (act === "close-modal") {
      const m = ev.target.closest(".modal-back");
      if (m) m.remove();
    }
  });

  document.addEventListener("dblclick", (ev) => {
    const tileBtn = ev.target.closest(".hand .tile[data-tile]");
    if (!tileBtn || !state.game) return;
    const legal = (state.game.you && state.game.you.legal) || [];
    if (!legal.includes("discard")) return;
    const gameId = state.game.game.id;
    run("discard", () => Net.api.discard(gameId, tileBtn.getAttribute("data-tile")));
    state.selected = null;
  });

  async function boot() {
    render();
    const auth = await Net.tryAnonymousAuth();
    if (!auth.enabled) {
      state.notice = "已用本機玩家令牌登入（無須密碼）。同一個瀏覽器關閉頁面後可以用同一房號返回續玩。";
      if (state.screen === "lobby") render();
    }
    const room = qsRoom();
    if (room) {
      state.codeInput = room;
      const name = state.nickname;
      if (name) {
        try {
          await joinRoom(room);
        } catch (_) {}
      } else {
        state.notice = (state.notice ? state.notice + " " : "") + "填寫暱稱後就可以加入房號 " + room + "。";
        render();
      }
    }
  }

  boot();
})();
