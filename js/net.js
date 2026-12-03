(function (root) {
  "use strict";
  const CFG = root.HKMJ_CONFIG;
  const TOKEN_KEY = "hkmj.playerToken";
  const NICK_KEY = "hkmj.nickname";

  function randomToken() {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function getToken() {
    let t = localStorage.getItem(TOKEN_KEY);
    if (!t || t.length < 32) {
      t = randomToken();
      localStorage.setItem(TOKEN_KEY, t);
    }
    return t;
  }

  const client = root.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  async function tryAnonymousAuth() {
    try {
      if (!client.auth || typeof client.auth.signInAnonymously !== "function") return { enabled: false };
      const { data, error } = await client.auth.signInAnonymously();
      if (error) return { enabled: false, error: error.message || String(error) };
      return { enabled: true, user: data && data.user };
    } catch (err) {
      return { enabled: false, error: err.message || String(err) };
    }
  }

  async function rpc(name, args) {
    const payload = Object.assign({ p_token: getToken() }, args || {});
    const { data, error } = await client.rpc(name, payload);
    if (error) {
      const err = new Error(error.message || "伺服器錯誤");
      err.code = error.code;
      err.details = error.details;
      throw err;
    }
    if (data && data.ok === false) {
      const err = new Error(data.error || "操作失敗");
      err.payload = data;
      throw err;
    }
    return data;
  }

  const api = {
    createRoom: (nickname) => rpc("mj_create_room", { p_nickname: nickname }),
    joinRoom: (code, nickname) => rpc("mj_join_room", { p_code: String(code || "").trim().toUpperCase(), p_nickname: nickname }),
    startGame: (gameId) => rpc("mj_start_game", { p_game_id: gameId }),
    draw: (gameId) => rpc("mj_draw", { p_game_id: gameId }),
    discard: (gameId, tile) => rpc("mj_discard", { p_game_id: gameId, p_tile: tile }),
    claim: (gameId, action, tiles) => rpc("mj_claim", { p_game_id: gameId, p_action: action, p_tiles: tiles || [] }),
    kongSelf: (gameId, kind, tile) => rpc("mj_kong_self", { p_game_id: gameId, p_kind: kind, p_tile: tile }),
    winSelf: (gameId) => rpc("mj_win_self", { p_game_id: gameId }),
    resolveClaims: (gameId) => rpc("mj_resolve_claims", { p_game_id: gameId }),
    nextHand: (gameId) => rpc("mj_next_hand", { p_game_id: gameId }),
    getState: (gameId) => rpc("mj_get_state", { p_game_id: gameId }),
    heartbeat: (gameId) => rpc("mj_heartbeat", { p_game_id: gameId }),
    leaveLobby: (gameId) => rpc("mj_leave_lobby", { p_game_id: gameId }),
  };

  let channel = null;

  async function joinChannel(code, onEvent) {
    await leaveChannel();
    const topic = "mj-room-" + String(code).toUpperCase();
    channel = client.channel(topic, {
      config: { broadcast: { self: false } },
    });
    channel.on("broadcast", { event: "sync" }, (payload) => {
      if (typeof onEvent === "function") onEvent(payload.payload || payload);
    });
    channel.on("broadcast", { event: "presence" }, (payload) => {
      if (typeof onEvent === "function") onEvent({ type: "presence", ...(payload.payload || {}) });
    });
    await new Promise((resolve, reject) => {
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") resolve(status);
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") reject(new Error("即時頻道連接失敗：" + status));
      });
    });
    return topic;
  }

  async function sendSync(info) {
    if (!channel) return;
    const body = Object.assign({ type: "refresh" }, info || {});
    /* Broadcast public action notices only — never hidden hands or the wall. */
    await channel.send({ type: "broadcast", event: "sync", payload: body });
  }

  async function sendPresence(info) {
    if (!channel) return;
    await channel.send({ type: "broadcast", event: "presence", payload: info || {} });
  }

  async function leaveChannel() {
    if (channel) {
      try {
        await client.removeChannel(channel);
      } catch (_) {}
      channel = null;
    }
  }

  root.HKNet = {
    client,
    getToken,
    tryAnonymousAuth,
    rpc,
    api,
    joinChannel,
    sendSync,
    sendPresence,
    leaveChannel,
    TOKEN_KEY,
    NICK_KEY,
  };
})(typeof self !== "undefined" ? self : this);
