const channelTitle = document.getElementById("channelTitle");
const loginScreen = document.getElementById("loginScreen");
const loginForm = document.getElementById("loginForm");
const usernameInput = document.getElementById("usernameInput");
const emailInput = document.getElementById("emailInput");
const passwordInput = document.getElementById("passwordInput");
const loginError = document.getElementById("loginError");
let accountUsername = "";
let authMode = "login";
let currentUser = null;
let isAdminSession = false;
let installPrompt = null;
const settingsModal = document.getElementById("settingsModal");
const settingsForm = document.getElementById("settingsForm");
const adminModal = document.getElementById("adminModal");
const adminEntry = document.getElementById("adminEntry");
const adminRoomSettings = document.getElementById("adminRoomSettings");
const supabaseConfig = window.HOLOS_SUPABASE_CONFIG || {};
const supabaseClient = window.supabase?.createClient
  && supabaseConfig.url
  && supabaseConfig.publicKey
  ? window.supabase.createClient(supabaseConfig.url, supabaseConfig.publicKey)
  : null;
let siteTitle = "www.holos.com";
const audioPreferences = {
  noiseSuppression: localStorage.getItem("holos.audio.noiseSuppression") !== "false",
  echoCancellation: localStorage.getItem("holos.audio.echoCancellation") !== "false",
  autoGainControl: localStorage.getItem("holos.audio.autoGainControl") !== "false",
  lowLatency: localStorage.getItem("holos.audio.lowLatency") !== "false",
};
const defaultKeybinds = { microphone: "KeyM", deafen: "KeyD", leave: "Escape" };
const defaultRooms = {
  bulent: { name: "Bülent", theme: "purple" },
  game: { name: "Oyun Odası", theme: "teal" },
  afk: { name: "AFK", theme: "gold" },
};
const roomThemeClasses = ["theme-purple", "theme-teal", "theme-gold", "theme-blue", "theme-rose"];
const roomPreferences = Object.fromEntries(
  Object.entries(defaultRooms).map(([room, defaults]) => [
    room,
    { ...defaults },
  ]),
);
let currentRoomId = localStorage.getItem("holos.room.current") || "bulent";
let isInVoiceRoom = false;
const connectionId = crypto.randomUUID
  ? crypto.randomUUID()
  : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const lobbyUsers = new Map();
const peerConnections = new Map();
const pendingIceCandidates = new Map();
const pendingVoiceSignals = new Map();
const remoteAudioElements = new Map();
let lobbyChannel = null;
let voiceRoomChannel = null;
let voiceRoomId = null;
let isDeafened = false;
const keybinds = Object.fromEntries(
  Object.entries(defaultKeybinds).map(([action, fallback]) => [
    action,
    localStorage.getItem(`holos.keybind.${action}`) || fallback,
  ]),
);

function formatUsername(username) {
  return username.trim().replace(/[^a-zA-Z0-9_]/g, "");
}

function setAuthMode(mode) {
  authMode = mode;
  const registering = mode === "register";
  document.querySelectorAll("[data-auth-mode]").forEach((button) => {
    button.classList.toggle("active", button.dataset.authMode === mode);
  });
  document.getElementById("authTitle").textContent = registering ? "HOLOS'a katıl" : "Tekrar hoş geldin";
  document.getElementById("authSubtitle").textContent = registering
    ? "Ücretsiz hesabını oluştur, ses odalarına katıl."
    : "Arkadaşların seni bekliyor.";
  document.getElementById("authSubmit").textContent = registering ? "Hesap oluştur" : "Giriş Yap";
  document.getElementById("usernameRow").hidden = !registering;
  document.getElementById("confirmPasswordRow").hidden = !registering;
  document.getElementById("accountNote").textContent = supabaseClient
    ? "Hesabın güvenli şekilde sunucuda saklanır ve cihazlar arasında kullanılabilir."
    : "Giriş için önce ücretsiz Supabase projesini supabase-config.js dosyasına bağla.";
  emailInput.autocomplete = "email";
  passwordInput.autocomplete = registering ? "new-password" : "current-password";
  loginError.textContent = "";
}

document.querySelectorAll("[data-auth-mode]").forEach((button) => {
  button.addEventListener("click", () => setAuthMode(button.dataset.authMode));
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabaseClient) {
    loginError.textContent = "Sunucu bağlantısı yapılandırılmamış. supabase-config.js ayarlarını tamamla.";
    return;
  }
  const username = formatUsername(usernameInput.value);
  const email = emailInput.value.trim().toLowerCase();
  const password = passwordInput.value;
  if (authMode === "register" && username.length < 3) {
    loginError.textContent = "Kullanıcı adı en az 3 karakter olmalı.";
    return;
  }
  if (authMode === "register" && password.length < 6) {
    loginError.textContent = "Şifre en az 6 karakter olmalı.";
    return;
  }
  if (authMode === "register" && password !== document.getElementById("confirmPasswordInput").value) {
    loginError.textContent = "Şifreler eşleşmiyor.";
    return;
  }

  loginError.textContent = "";
  try {
    if (authMode === "register") {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: { data: { username } },
      });
      if (error) throw error;
      if (data.session && data.user) {
        await enterAuthenticatedSession(data.user);
      } else {
        loginError.textContent = "Kayıt oluşturuldu. Giriş yapmadan önce e-posta doğrulama bağlantısına tıkla.";
      }
    } else {
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.user) throw new Error("Giriş tamamlanamadı. Bilgilerini kontrol edip tekrar dene.");
      await enterAuthenticatedSession(data.user);
    }
  } catch (error) {
    loginError.textContent = error.message || "Sunucu isteği tamamlanamadı.";
  }
});

document.getElementById("togglePassword").addEventListener("click", (event) => {
  const show = passwordInput.type === "password";
  passwordInput.type = show ? "text" : "password";
  event.currentTarget.textContent = show ? "Gizle" : "Göster";
});

document.getElementById("settingsButton").addEventListener("click", () => {
  document.getElementById("settingsUsername").value = accountUsername;
  document.getElementById("settingsPassword").value = "";
  Object.entries(audioPreferences).forEach(([name, value]) => {
    document.getElementById(name).checked = value;
  });
  adminRoomSettings.hidden = !isAdminSession;
  if (isAdminSession) {
    Object.entries(roomPreferences).forEach(([room, preference]) => {
      document.querySelector(`[data-room-name="${room}"]`).value = preference.name;
      document.querySelector(`[data-room-theme="${room}"]`).value = preference.theme;
    });
  }
  document.querySelectorAll(".keybind-input").forEach((input) => {
    input.value = formatKeybind(keybinds[input.dataset.bind]);
  });
  settingsModal.classList.add("open");
  settingsModal.setAttribute("aria-hidden", "false");
});

document.getElementById("roomSettingsButton").addEventListener("click", () => {
  if (!isAdminSession) return;
  document.getElementById("settingsButton").click();
  document.querySelector(".room-name-input").focus();
});

document.getElementById("logoutButton").addEventListener("click", async () => {
  if (!supabaseClient) return;
  await disconnectVoice({ announce: false });
  try {
    await disconnectLobby();
  } catch (error) {
    showToast(`Çevrimiçi bağlantısı kapatılamadı: ${error.message}`);
  }
  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    showToast(`Çıkış yapılamadı: ${error.message}`);
    return;
  }
  disconnectVoice();
  settingsModal.classList.remove("open");
  settingsModal.setAttribute("aria-hidden", "true");
  adminModal.classList.remove("open");
  adminModal.setAttribute("aria-hidden", "true");
  currentUser = null;
  isAdminSession = false;
  setAdminVisibility();
  emailInput.value = "";
  usernameInput.value = "";
  passwordInput.value = "";
  document.getElementById("confirmPasswordInput").value = "";
  setAuthMode("login");
  loginScreen.classList.remove("hidden");
});

document.querySelectorAll("[data-close-settings]").forEach((element) => {
  element.addEventListener("click", () => {
    settingsModal.classList.remove("open");
    settingsModal.setAttribute("aria-hidden", "true");
  });
});

settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const username = formatUsername(document.getElementById("settingsUsername").value);
  const newPassword = document.getElementById("settingsPassword").value;
  if (username.length < 3) {
    showToast("Kullanıcı adı en az 3 karakter olmalı");
    return;
  }
  if (newPassword && newPassword.length < 6) {
    showToast("Yeni şifre en az 6 karakter olmalı");
    return;
  }
  const nextRooms = isAdminSession ? collectRoomSettings() : {};
  if (isAdminSession && !nextRooms) return;
  if (!currentUser || !supabaseClient) {
    showToast("Oturum bulunamadı. Yeniden giriş yap.");
    return;
  }

  try {
    if (newPassword) {
      const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
      if (error) throw error;
    }
    if (username !== accountUsername) {
      const { data, error } = await supabaseClient
        .from("profiles")
        .update({ username })
        .eq("id", currentUser.id)
        .select("username")
        .single();
      if (error) throw error;
      accountUsername = data.username;
      updateDisplayName(accountUsername);
    }
    if (isAdminSession) await saveSiteSettings({ rooms: nextRooms });
  } catch (error) {
    showToast(`Ayarlar kaydedilemedi: ${error.message}`);
    return;
  }
  const status = document.getElementById("statusSelect").value;
  document.querySelector(".user-meta span").textContent = status;
  Object.keys(audioPreferences).forEach((name) => {
    audioPreferences[name] = document.getElementById(name).checked;
    localStorage.setItem(`holos.audio.${name}`, String(audioPreferences[name]));
  });
  let audioSettingsApplied = true;
  if (microphoneStream) {
    try {
      await applyMicrophonePreferences();
    } catch {
      audioSettingsApplied = false;
    }
  }
  settingsModal.classList.remove("open");
  settingsModal.setAttribute("aria-hidden", "true");
  showToast(audioSettingsApplied ? "Ayarlar kaydedildi" : "Ayarlar kaydedildi; bazıları tarayıcıda desteklenmiyor");
});
const welcomeName = document.getElementById("welcomeName");
const messageInput = document.getElementById("messageInput");
const messageForm = document.getElementById("messageForm");
const messageArea = document.getElementById("messageArea");
const toast = document.getElementById("toast");

function showToast(text) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 1800);
}

function applySiteSettings(settings) {
  if (typeof settings.site_name === "string" && settings.site_name.trim()) {
    siteTitle = settings.site_name.trim().slice(0, 40);
    document.querySelector(".server-header h1").textContent = siteTitle;
    document.title = `${siteTitle} — Sesli Sohbet`;
  }
  if (settings.rooms && typeof settings.rooms === "object") {
    Object.entries(defaultRooms).forEach(([room, defaults]) => {
      const saved = settings.rooms[room];
      if (saved && typeof saved.name === "string" && roomThemeClasses.includes(`theme-${saved.theme}`)) {
        roomPreferences[room] = { name: saved.name.slice(0, 24), theme: saved.theme };
      } else {
        roomPreferences[room] = { ...defaults };
      }
    });
  }
  applyRoomPreferences();
}

async function loadSiteSettings() {
  if (!supabaseClient) return;
  const { data, error } = await supabaseClient
    .from("site_settings")
    .select("site_name, rooms")
    .eq("id", 1)
    .single();
  if (error) throw error;
  applySiteSettings(data);
}

async function saveSiteSettings(changes) {
  if (!isAdminSession || !currentUser) throw new Error("Yönetici oturumu gerekli.");
  const { data, error } = await supabaseClient
    .from("site_settings")
    .update(changes)
    .eq("id", 1)
    .select("site_name, rooms")
    .single();
  if (error) throw error;
  applySiteSettings(data);
}

async function enterAuthenticatedSession(user) {
  const { data: profile, error } = await supabaseClient
    .from("profiles")
    .select("username, role")
    .eq("id", user.id)
    .single();
  if (error) throw error;
  if (!profile) throw new Error("Hesap profili bulunamadı; yönetici yönergelerini kontrol et.");
  currentUser = user;
  accountUsername = profile.username;
  isAdminSession = profile.role === "owner";
  loginError.textContent = "";
  setAdminVisibility();
  updateDisplayName(accountUsername);
  loginScreen.classList.add("hidden");
  try {
    await loadSiteSettings();
  } catch (settingsError) {
    showToast(`Oda ayarları alınamadı: ${settingsError.message}`);
  }
  try {
    await connectLobby();
  } catch (presenceError) {
    showToast(`Çevrimiçi durumu açılamadı: ${presenceError.message}`);
  }
}

async function restoreBackendSession() {
  if (!supabaseClient) {
    document.getElementById("accountNote").textContent =
      "Giriş için ücretsiz Supabase projesi oluşturup supabase-config.js dosyasını ayarla.";
    return;
  }
  try {
    await loadSiteSettings();
  } catch (error) {
    loginError.textContent = `Sunucu ayarları alınamadı: ${error.message}`;
  }
  const { data, error } = await supabaseClient.auth.getSession();
  if (error) {
    loginError.textContent = `Oturum geri yüklenemedi: ${error.message}`;
    return;
  }
  if (data.session) {
    try {
      await enterAuthenticatedSession(data.session.user);
    } catch (profileError) {
      loginError.textContent = `Hesap profili alınamadı: ${profileError.message}`;
    }
  }
}

function setAdminVisibility() {
  adminEntry.hidden = !isAdminSession;
  document.getElementById("roomSettingsButton").hidden = !isAdminSession;
  document.querySelector(".chevron").hidden = !isAdminSession;
  if (!isAdminSession) adminRoomSettings.hidden = true;
}

function openAdminPanel() {
  if (!isAdminSession) {
    showToast("Yönetici alanına erişim izniniz yok");
    return;
  }
  document.getElementById("adminSiteName").value = siteTitle;
  adminModal.classList.add("open");
  adminModal.setAttribute("aria-hidden", "false");
}

adminEntry.addEventListener("click", openAdminPanel);
document.querySelector(".chevron").addEventListener("click", openAdminPanel);
document.querySelectorAll("[data-close-admin]").forEach((element) => {
  element.addEventListener("click", () => {
    adminModal.classList.remove("open");
    adminModal.setAttribute("aria-hidden", "true");
  });
});
document.getElementById("saveAdminSite").addEventListener("click", async () => {
  if (!isAdminSession) return;
  const title = document.getElementById("adminSiteName").value.trim();
  if (!title) {
    showToast("Site adı boş olamaz");
    return;
  }
  try {
    await saveSiteSettings({ site_name: title });
  } catch (error) {
    showToast(`Site adı kaydedilemedi: ${error.message}`);
    return;
  }
  adminModal.classList.remove("open");
  adminModal.setAttribute("aria-hidden", "true");
  showToast("Site adı kaydedildi");
});
document.getElementById("adminOpenSettings").addEventListener("click", () => {
  if (!isAdminSession) return;
  adminModal.classList.remove("open");
  adminModal.setAttribute("aria-hidden", "true");
  document.getElementById("settingsButton").click();
});

document.querySelector(".server-header h1").textContent = siteTitle;
document.title = `${siteTitle} — Sesli Sohbet`;
setAdminVisibility();

function updateDisplayName(username) {
  document.querySelector(".user-meta strong").textContent = username;
  document.querySelectorAll(".user-avatar").forEach((avatar) => {
    avatar.textContent = username.charAt(0).toUpperCase();
  });
  updateRoomMembership();
}

function updateRoomMembership() {
  renderPresenceViews();
}

function usersForRoom(roomId) {
  const users = new Map();
  lobbyUsers.forEach((presence) => {
    if (presence.room_id === roomId && !users.has(presence.user_id)) {
      users.set(presence.user_id, presence);
    }
  });
  return [...users.values()];
}

function createAvatar(initial, className, mini = false) {
  const avatar = document.createElement("div");
  avatar.className = `${mini ? "mini-avatar" : "avatar"} ${className}`;
  avatar.textContent = initial || "?";
  return avatar;
}

function renderPresenceViews() {
  document.querySelectorAll("[data-members-room]").forEach((list) => {
    const members = usersForRoom(list.dataset.membersRoom);
    list.replaceChildren();
    members.forEach((member, index) => {
      const row = document.createElement("div");
      row.className = "voice-member";
      row.append(
        createAvatar(
          member.username.charAt(0).toUpperCase(),
          member.user_id === currentUser?.id ? "user-avatar" : `ava-${(index % 4) + 1}`,
          true,
        ),
      );
      const name = document.createElement("span");
      name.textContent = member.user_id === currentUser?.id ? `${member.username} · Sen` : member.username;
      row.append(name);
      list.append(row);
    });
  });
  document.querySelectorAll("[data-room-count]").forEach((count) => {
    count.textContent = String(usersForRoom(count.dataset.roomCount).length);
  });

  const roomUsers = usersForRoom(currentRoomId);
  const membersList = document.getElementById("liveMembersList");
  const membersEmpty = document.getElementById("membersEmpty");
  document.getElementById("membersHeading").textContent = `ODADAKİLER — ${roomUsers.length}`;
  membersList.replaceChildren();
  roomUsers.forEach((member, index) => {
    const row = document.createElement("div");
    row.className = "member";
    const avatarWrap = document.createElement("div");
    avatarWrap.className = "avatar-wrap";
    avatarWrap.append(
      createAvatar(
        member.username.charAt(0).toUpperCase(),
        member.user_id === currentUser?.id ? "user-avatar" : `ava-${(index % 4) + 1}`,
      ),
    );
    const status = document.createElement("span");
    status.className = "status-dot";
    if (member.muted) status.classList.add("idle");
    avatarWrap.append(status);
    const details = document.createElement("div");
    const username = document.createElement("strong");
    username.textContent = member.user_id === currentUser?.id ? `${member.username} · Sen` : member.username;
    const state = document.createElement("span");
    state.textContent = member.muted ? "Mikrofon kapalı" : "Ses odasında";
    details.append(username, state);
    row.append(avatarWrap, details);
    membersList.append(row);
  });
  membersEmpty.hidden = roomUsers.length > 0;
  membersEmpty.textContent = currentUser ? "Bu odada henüz kimse yok." : "Çevrimiçi üyeleri görmek için giriş yap.";

  renderVoiceGrid();
  updateVoiceQuality();
  if (isInVoiceRoom && voiceRoomChannel) reconcileRoomConnections().catch((error) => {
    showToast(`Ses bağlantısı güncellenemedi: ${error.message}`);
  });
}

function renderVoiceGrid() {
  const grid = document.getElementById("voiceGrid");
  if (!grid) return;
  const users = usersForRoom(currentRoomId);
  grid.replaceChildren();
  const empty = document.createElement("div");
  empty.className = "voice-empty";
  if (users.length === 0) {
    empty.id = "voiceEmpty";
    empty.textContent = currentUser ? "Bu odada henüz kimse yok. İlk katılan sen ol." : "Canlı sohbete katılmak için giriş yap.";
    grid.append(empty);
    return;
  }
  users.forEach((user, index) => {
    const tile = document.createElement("div");
    tile.className = "voice-user";
    tile.dataset.userId = user.user_id;
    tile.dataset.connectionId = user.connection_id;
    const ring = document.createElement("div");
    ring.className = "voice-ring";
    ring.append(
      createAvatar(
        user.username.charAt(0).toUpperCase(),
        user.user_id === currentUser?.id ? "user-avatar" : `ava-${(index % 4) + 1}`,
      ),
    );
    if (user.user_id === currentUser?.id && !user.muted) {
      const mic = document.createElement("span");
      mic.className = "speaking-bars";
      mic.textContent = "▥";
      ring.append(mic);
    }
    const name = document.createElement("strong");
    name.textContent = user.username;
    const state = document.createElement("span");
    state.textContent = user.user_id === currentUser?.id
      ? (user.muted ? "Sen · Mikrofon kapalı" : "Sen · Mikrofon açık")
      : (user.muted ? "Mikrofon kapalı" : "Bağlanıyor…");
    tile.append(ring, name, state);
    grid.append(tile);
  });
}

function updateVoiceQuality() {
  const label = document.querySelector("#voiceQuality span");
  const count = document.querySelector("#voiceQuality b");
  const connectionTitle = document.querySelector(".voice-status strong");
  if (!isInVoiceRoom) {
    label.textContent = "ODA BEKLENİYOR";
    count.textContent = "—";
    return;
  }
  const total = usersForRoom(currentRoomId).length;
  const connected = [...peerConnections.values()]
    .filter((peer) => peer.connectionState === "connected").length;
  label.textContent = connected ? "CANLI SES" : total > 1 ? "BAĞLANIYOR" : "ODADA · BEKLİYOR";
  count.textContent = `${total} kişi`;
  connectionTitle.textContent = connected ? "Canlı ses bağlantısı" : total > 1 ? "Üye bağlanıyor" : "Ses odası açık";
}

function syncLobbyPresence() {
  if (!lobbyChannel) return;
  lobbyUsers.clear();
  const presenceState = lobbyChannel.presenceState();
  Object.entries(presenceState).forEach(([key, states]) => {
    states.forEach((state) => {
      if (!state.user_id || !state.username) return;
      const id = state.connection_id || key;
      lobbyUsers.set(id, { ...state, connection_id: id });
    });
  });
  renderPresenceViews();
  flushPendingVoiceSignals().catch((error) => {
    showToast(`Bekleyen ses sinyali işlenemedi: ${error.message}`);
  });
}

async function flushPendingVoiceSignals() {
  for (const [peerId, messages] of pendingVoiceSignals) {
    if (!lobbyUsers.has(peerId)) continue;
    pendingVoiceSignals.delete(peerId);
    for (const message of messages) await handleVoiceSignal(message);
  }
}

function currentPresence(roomId = isInVoiceRoom ? currentRoomId : null) {
  return {
    user_id: currentUser.id,
    connection_id: connectionId,
    username: accountUsername,
    room_id: roomId,
    muted: microphoneMuted,
  };
}

function subscribePrivateChannel(channel, label) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`${label} sunucusuna zaman aşımı nedeniyle bağlanılamadı.`));
    }, 12000);
    channel.subscribe((status, error) => {
      if (status === "SUBSCRIBED" && !settled) {
        settled = true;
        clearTimeout(timeout);
        resolve();
      } else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status) && !settled) {
        settled = true;
        clearTimeout(timeout);
        reject(error || new Error(`${label} kanalına bağlanılamadı (${status}).`));
      }
    });
  });
}

async function removeRealtimeChannel(channel, label) {
  const status = await supabaseClient.removeChannel(channel);
  if (status !== "ok") throw new Error(`${label} kapatılamadı (${status}).`);
}

async function connectLobby() {
  if (!supabaseClient || !currentUser) throw new Error("Giriş yapmış bir hesap gerekli.");
  if (lobbyChannel) return;
  const channel = supabaseClient.channel("holos:lobby", {
    config: { private: true, presence: { key: connectionId } },
  });
  channel
    .on("presence", { event: "sync" }, syncLobbyPresence)
    .on("presence", { event: "join" }, syncLobbyPresence)
    .on("presence", { event: "leave" }, syncLobbyPresence);
  lobbyChannel = channel;
  try {
    await subscribePrivateChannel(channel, "HOLOS çevrimiçi listesi");
    const result = await channel.track(currentPresence(null));
    if (result !== "ok") throw new Error(`Çevrimiçi durumu kaydedilemedi (${result}).`);
    syncLobbyPresence();
  } catch (error) {
    lobbyChannel = null;
    try {
      await removeRealtimeChannel(channel, "Çevrimiçi listesi");
    } catch (cleanupError) {
      throw new Error(`${error.message} Ayrıca kanal kapatılamadı: ${cleanupError.message}`);
    }
    throw error;
  }
}

async function updateLobbyPresence(roomId) {
  if (!lobbyChannel) throw new Error("Çevrimiçi bağlantısı kapalı.");
  const result = await lobbyChannel.track(currentPresence(roomId));
  if (result !== "ok") throw new Error(`Çevrimiçi durumu kaydedilemedi (${result}).`);
}

async function disconnectLobby() {
  if (!lobbyChannel) return;
  const channel = lobbyChannel;
  lobbyChannel = null;
  lobbyUsers.clear();
  await removeRealtimeChannel(channel, "Çevrimiçi listesi");
  renderPresenceViews();
}

function collectRoomSettings() {
  const nextRooms = {};
  const names = new Set();
  for (const room of Object.keys(defaultRooms)) {
    const name = document.querySelector(`[data-room-name="${room}"]`).value.trim();
    const theme = document.querySelector(`[data-room-theme="${room}"]`).value;
    if (!name) {
      showToast("Oda adı boş bırakılamaz");
      return null;
    }
    if (names.has(name.toLocaleLowerCase("tr-TR"))) {
      showToast("Oda adları birbirinden farklı olmalı");
      return null;
    }
    names.add(name.toLocaleLowerCase("tr-TR"));
    nextRooms[room] = { name, theme };
  }
  return nextRooms;
}

function applyRoomPreferences() {
  for (const [room, preference] of Object.entries(roomPreferences)) {
    document.querySelectorAll(`button[data-room="${room}"]`).forEach((button) => {
      button.dataset.join = preference.name;
      button.querySelector(".room-name-label").textContent = preference.name;
      button.classList.remove(...roomThemeClasses);
      button.classList.add(`theme-${preference.theme}`);
      button.classList.toggle("active", room === currentRoomId);
    });
  }
  const selectedRoom = roomPreferences[currentRoomId] ? currentRoomId : "bulent";
  const stage = document.getElementById("voiceStage");
  stage.dataset.room = selectedRoom;
  stage.classList.remove(...roomThemeClasses);
  stage.classList.add(`theme-${roomPreferences[selectedRoom].theme}`);
  document.getElementById("voiceStageTitle").textContent = roomPreferences[selectedRoom].name;
  document.querySelectorAll("[data-join]").forEach((button) => {
    button.classList.toggle("active", button.dataset.room === selectedRoom);
  });
  const connectionLabel = document.querySelector(".voice-status span:last-child");
  if (connectionLabel) connectionLabel.textContent = `${roomPreferences[selectedRoom].name} / ${siteTitle}`;
}

document.querySelectorAll("[data-channel]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-channel]").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    const name = button.dataset.channel;
    channelTitle.textContent = name;
    welcomeName.textContent = name;
    messageInput.placeholder = `#${name} kanalına mesaj gönder`;
  });
});

document.querySelectorAll("[data-toggle-section]").forEach((button) => {
  button.addEventListener("click", () => {
    const section = button.closest(".nav-section");
    const collapsed = section.classList.toggle("section-collapsed");
    const caret = button.querySelector(".section-caret");
    section.querySelectorAll(".channel, .voice-members").forEach((item) => {
      if (collapsed) {
        item.dataset.wasHidden = String(item.hidden);
        item.hidden = true;
      } else {
        item.hidden = item.dataset.wasHidden === "true";
        delete item.dataset.wasHidden;
      }
    });
    caret.style.transform = caret.style.transform === "rotate(-90deg)" ? "" : "rotate(-90deg)";
  });
});

messageForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = messageInput.value.trim();
  if (!text) return;

  const message = document.createElement("div");
  message.className = "message";
  const avatar = document.createElement("div");
  avatar.className = "avatar user-avatar";
  avatar.textContent = accountUsername.charAt(0).toUpperCase();
  const body = document.createElement("div");
  body.className = "message-body";
  const header = document.createElement("div");
  header.className = "message-head";
  const author = document.createElement("strong");
  author.textContent = accountUsername;
  const time = document.createElement("time");
  time.textContent = "Şimdi";
  header.append(author, time);
  const content = document.createElement("p");
  content.textContent = text;
  body.append(header, content);
  message.append(avatar, body);
  messageArea.appendChild(message);
  messageInput.value = "";
  messageArea.scrollTop = messageArea.scrollHeight;
});

document.querySelectorAll(".rail-action").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".rail-action").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    const action = button.dataset.railAction;
    if (action === "home") {
      messageArea.scrollTop = 0;
      showToast("HOLOS ana sayfası");
    } else if (action === "voice") {
      voiceStage.classList.remove("hidden");
      voiceStage.scrollIntoView({ behavior: "smooth", block: "center" });
      showToast(`${roomPreferences[currentRoomId].name} odası seçili`);
    } else if (action === "chat") {
      messageInput.focus();
      messageArea.scrollTop = messageArea.scrollHeight;
    } else if (action === "members") {
      toggleMembersPanel();
    } else if (action === "settings") {
      document.getElementById("settingsButton").click();
    }
  });
});

document.querySelectorAll(".header-icon").forEach((button) => {
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-label") === "Bildirimler") showToast("Yeni bildirim yok");
    if (button.getAttribute("aria-label") === "Üyeler") toggleMembersPanel();
  });
});

function toggleMembersPanel() {
  const members = document.querySelector(".members-panel");
  if (window.matchMedia("(max-width: 1100px)").matches) {
    const open = members.classList.toggle("mobile-open");
    showToast(open ? "Üye listesi açıldı" : "Üye listesi gizlendi");
    return;
  }
  members.classList.toggle("collapsed");
  const collapsed = members.classList.contains("collapsed");
  document.querySelector(".app-shell").style.gridTemplateColumns = collapsed
    ? "74px 248px minmax(420px, 1fr) 0"
    : "";
  showToast(collapsed ? "Üye listesi gizlendi" : "Üye listesi açıldı");
}

const searchInput = document.querySelector(".search-box input");
searchInput.addEventListener("input", () => {
  const term = searchInput.value.trim().toLowerCase();
  document.querySelectorAll(".message").forEach((message) => {
    message.hidden = term.length > 0 && !message.textContent.toLowerCase().includes(term);
  });
});

document.querySelectorAll(".reactions button").forEach((button) => {
  button.addEventListener("click", () => {
    const count = button.querySelector("span");
    const active = button.classList.toggle("reacted");
    count.textContent = String(Number(count.textContent) + (active ? 1 : -1));
  });
});

const fileButton = document.querySelector('[aria-label="Dosya ekle"]');
fileButton.addEventListener("click", () => {
  const input = document.createElement("input");
  input.type = "file";
  input.onchange = () => {
    if (input.files[0]) showToast(`${input.files[0].name} dosyası hazır`);
  };
  input.click();
});

const giftButton = document.querySelector('[aria-label="Hediye"]');
giftButton.addEventListener("click", () => {
  messageInput.value = `${messageInput.value}🎁 HOLOS hediyesi `;
  messageInput.focus();
});

const gifButton = document.querySelector('[aria-label="GIF"]');
gifButton.addEventListener("click", () => {
  messageInput.value = "/gif ";
  messageInput.focus();
});

const headphoneButton = document.querySelector('[aria-label="Kulaklık"]');
headphoneButton.addEventListener("click", () => {
  setDeafened(!isDeafened);
});

const stageMute = document.getElementById("stageMute");
const stageDeafen = document.getElementById("stageDeafen");
const stageDisconnect = document.getElementById("stageDisconnect");
const voiceStage = document.getElementById("voiceStage");
const muteButton = document.getElementById("muteButton");
let microphoneStream = null;
let microphoneMuted = true;
let activeKeybindInput = null;

function formatKeybind(code) {
  if (code === "Escape") return "Escape";
  if (code === "Space") return "Space";
  return code.replace(/^Key/, "").replace(/^Digit/, "");
}

function getMicrophoneConstraints() {
  const supported = navigator.mediaDevices?.getSupportedConstraints?.() || {};
  const constraints = {};
  ["noiseSuppression", "echoCancellation", "autoGainControl"].forEach((name) => {
    if (supported[name] !== false) constraints[name] = audioPreferences[name];
  });
  if (supported.latency) constraints.latency = { ideal: audioPreferences.lowLatency ? 0.02 : 0.1 };
  return constraints;
}

async function applyMicrophonePreferences() {
  const constraints = getMicrophoneConstraints();
  const tracks = microphoneStream?.getAudioTracks() || [];
  for (const track of tracks) {
    if (track.applyConstraints) await track.applyConstraints(constraints);
  }
}

async function sendVoiceSignal(peerId, signal) {
  if (!voiceRoomChannel) return;
  const status = await voiceRoomChannel.send({
    type: "broadcast",
    event: "signal",
    payload: { from: connectionId, to: peerId, signal },
  });
  if (status !== "ok") throw new Error(`Ses sinyali gönderilemedi (${status}).`);
}

function createPeerConnection(remote) {
  const peer = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  });
  peerConnections.set(remote.connection_id, peer);
  microphoneStream.getAudioTracks().forEach((track) => peer.addTrack(track, microphoneStream));
  peer.onicecandidate = ({ candidate }) => {
    if (candidate) {
      sendVoiceSignal(remote.connection_id, { candidate: candidate.toJSON() }).catch((error) => {
        showToast(`Ağ adayı gönderilemedi: ${error.message}`);
      });
    }
  };
  peer.ontrack = (event) => {
    let audio = remoteAudioElements.get(remote.connection_id);
    if (!audio) {
      audio = document.createElement("audio");
      audio.autoplay = true;
      audio.playsInline = true;
      audio.muted = isDeafened;
      audio.dataset.peerAudio = remote.connection_id;
      document.getElementById("remoteAudioContainer").append(audio);
      remoteAudioElements.set(remote.connection_id, audio);
    }
    audio.srcObject = event.streams[0] || new MediaStream([event.track]);
    audio.play().catch(() => showToast("Diğer üyelerin sesini açmak için sayfaya dokun."));
  };
  peer.onconnectionstatechange = () => {
    const tile = document.querySelector(`[data-connection-id="${remote.connection_id}"]`);
    if (tile) {
      const state = tile.querySelector("span");
      const presence = lobbyUsers.get(remote.connection_id);
      if (peer.connectionState === "connected" && !presence?.muted) state.textContent = "Bağlandı";
      if (peer.connectionState === "failed") state.textContent = "Bağlantı kurulamadı";
    }
    updateVoiceQuality();
    if (peer.connectionState === "failed") {
      showToast("Ses bağlantısı kurulamadı; bu ağda TURN sunucusu gerekebilir.");
    }
  };
  return peer;
}

async function ensurePeerConnection(remote) {
  if (!isInVoiceRoom || !voiceRoomChannel || !microphoneStream
      || remote.user_id === currentUser?.id || remote.room_id !== voiceRoomId) return;
  let peer = peerConnections.get(remote.connection_id);
  if (!peer) peer = createPeerConnection(remote);
  if (connectionId.localeCompare(remote.connection_id) < 0
      && peer.signalingState === "stable"
      && !peer.offering) {
    peer.offering = true;
    try {
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await sendVoiceSignal(remote.connection_id, { description: peer.localDescription });
    } finally {
      peer.offering = false;
    }
  }
}

async function handleVoiceSignal({ payload }) {
  if (!payload || payload.to !== connectionId || payload.from === connectionId || !payload.signal) return;
  const remote = lobbyUsers.get(payload.from);
  if (!isInVoiceRoom) return;
  if (!remote) {
    const queued = pendingVoiceSignals.get(payload.from) || [];
    if (queued.length < 10) queued.push({ payload });
    pendingVoiceSignals.set(payload.from, queued);
    return;
  }
  if (remote.room_id !== voiceRoomId) return;
  let peer = peerConnections.get(remote.connection_id);
  if (!peer) peer = createPeerConnection(remote);
  const { description, candidate } = payload.signal;
  if (description) {
    await peer.setRemoteDescription(description);
    if (description.type === "offer") {
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      await sendVoiceSignal(remote.connection_id, { description: peer.localDescription });
    }
    const queued = pendingIceCandidates.get(remote.connection_id) || [];
    pendingIceCandidates.delete(remote.connection_id);
    for (const iceCandidate of queued) await peer.addIceCandidate(iceCandidate);
  }
  if (candidate) {
    if (peer.remoteDescription) {
      await peer.addIceCandidate(candidate);
    } else {
      const queued = pendingIceCandidates.get(remote.connection_id) || [];
      queued.push(candidate);
      pendingIceCandidates.set(remote.connection_id, queued);
    }
  }
}

async function reconcileRoomConnections() {
  if (!voiceRoomChannel || !isInVoiceRoom) return;
  const remotes = usersForRoom(voiceRoomId).filter((presence) => presence.user_id !== currentUser?.id);
  const activeIds = new Set(remotes.map((presence) => presence.connection_id));
  for (const peerId of peerConnections.keys()) {
    if (!activeIds.has(peerId)) await closePeerConnection(peerId);
  }
  for (const remote of remotes) {
    try {
      await ensurePeerConnection(remote);
    } catch (error) {
      showToast(`Üye bağlantısı kurulamadı: ${error.message}`);
    }
  }
}

async function joinVoiceRoom(roomId) {
  if (!currentUser || !supabaseClient) {
    showToast("Ses odasına katılmak için hesapla giriş yap");
    return;
  }
  if (!defaultRooms[roomId]) {
    showToast("Bu ses odası kullanılamıyor");
    return;
  }
  if (!window.RTCPeerConnection || !navigator.mediaDevices?.getUserMedia) {
    showToast("Canlı ses için WebRTC destekleyen güncel bir HTTPS tarayıcısı gerekli");
    return;
  }
  if (isInVoiceRoom && voiceRoomId === roomId) {
    showToast(`${roomPreferences[roomId].name} odasındasın`);
    return;
  }
  if (isInVoiceRoom) {
    await disconnectVoice({ stopMicrophone: false, updatePresence: false, announce: false });
  }

  try {
    if (!lobbyChannel) await connectLobby();
    if (!microphoneStream) {
      microphoneStream = await navigator.mediaDevices.getUserMedia({
        audio: getMicrophoneConstraints(),
      });
      microphoneStream.getAudioTracks().forEach((track) => { track.enabled = !microphoneMuted; });
    }
    if (roomId === "afk" && !microphoneMuted) {
      microphoneStream.getAudioTracks().forEach((track) => { track.enabled = false; });
      microphoneMuted = true;
    }

    currentRoomId = roomId;
    voiceRoomId = roomId;
    localStorage.setItem("holos.room.current", roomId);
    applyRoomPreferences();
    const channel = supabaseClient.channel(`holos:room:${roomId}`, {
      config: {
        private: true,
        broadcast: { ack: true, self: false },
      },
    });
    channel.on("broadcast", { event: "signal" }, (message) => {
      handleVoiceSignal(message).catch((error) => {
        showToast(`Ses sinyali işlenemedi: ${error.message}`);
      });
    });
    voiceRoomChannel = channel;
    await subscribePrivateChannel(channel, `${roomPreferences[roomId].name} ses odası`);
    isInVoiceRoom = true;
    await updateLobbyPresence(roomId);
    document.getElementById("voiceConnection").hidden = false;
    document.querySelector(".voice-status span:last-child").textContent =
      `${roomPreferences[roomId].name} / ${siteTitle}`;
    document.getElementById("voiceQuality").querySelector("span").textContent = "BAĞLANIYOR";
    renderPresenceViews();
    await reconcileRoomConnections();
    renderMicrophoneState();
    showToast(`${roomPreferences[roomId].name} ses odasına bağlandın`);
  } catch (error) {
    await disconnectVoice({ stopMicrophone: true, updatePresence: true, announce: false });
    showToast(`Ses odasına bağlanılamadı: ${error.message}`);
  }
}

function renderMicrophoneState() {
  stageMute.classList.toggle("muted", microphoneMuted);
  muteButton.classList.toggle("muted", microphoneMuted);
  stageMute.querySelector("span").textContent = microphoneMuted ? "Kapalı" : "Mikrofon";
  muteButton.setAttribute("aria-label", microphoneMuted ? "Mikrofonu aç" : "Mikrofonu kapat");
  renderPresenceViews();
}

async function toggleMicrophone() {
  if (!isInVoiceRoom) {
    showToast("Mikrofonu kullanmak için önce bir ses odasına gir");
    return;
  }
  if (microphoneMuted) {
    microphoneStream.getAudioTracks().forEach((track) => { track.enabled = true; });
    microphoneMuted = false;
    showToast("Mikrofon açıldı");
  } else {
    if (microphoneStream) {
      microphoneStream.getAudioTracks().forEach((track) => { track.enabled = false; });
    }
    microphoneMuted = true;
    showToast("Mikrofon kapatıldı");
  }
  updateLobbyPresence(currentRoomId).catch((error) => {
    showToast(`Mikrofon durumu eşitlenemedi: ${error.message}`);
  });
  renderMicrophoneState();
}

function setDeafened(deafened) {
  isDeafened = deafened;
  stageDeafen.classList.toggle("active", deafened);
  stageDeafen.querySelector("span").textContent = deafened ? "Sessiz" : "Ses";
  headphoneButton.classList.toggle("muted", deafened);
  remoteAudioElements.forEach((audio) => { audio.muted = deafened; });
  showToast(deafened ? "Sesli çıkış kapatıldı" : "Sesli çıkış açıldı");
}

stageMute.addEventListener("click", toggleMicrophone);

stageDeafen.addEventListener("click", () => {
  setDeafened(!isDeafened);
});

stageDisconnect.addEventListener("click", () => disconnectVoice());
document.getElementById("disconnectVoice").addEventListener("click", () => disconnectVoice());

async function closePeerConnection(peerId) {
  const peer = peerConnections.get(peerId);
  if (peer) {
    peer.onicecandidate = null;
    peer.ontrack = null;
    peer.close();
    peerConnections.delete(peerId);
  }
  pendingIceCandidates.delete(peerId);
  pendingVoiceSignals.delete(peerId);
  const audio = remoteAudioElements.get(peerId);
  if (audio) {
    audio.srcObject = null;
    audio.remove();
    remoteAudioElements.delete(peerId);
  }
}

async function removeVoiceRoomChannel() {
  for (const peerId of [...peerConnections.keys()]) await closePeerConnection(peerId);
  voiceRoomId = null;
  if (voiceRoomChannel) {
    const channel = voiceRoomChannel;
    voiceRoomChannel = null;
    await removeRealtimeChannel(channel, "Ses odası");
  }
}

async function disconnectVoice(options = {}) {
  const { stopMicrophone = true, updatePresence = true, announce = true } = options;
  isInVoiceRoom = false;
  let closeError = null;
  try {
    await removeVoiceRoomChannel();
  } catch (error) {
    closeError = error;
  }
  if (stopMicrophone && microphoneStream) {
    microphoneStream.getTracks().forEach((track) => track.stop());
    microphoneStream = null;
    microphoneMuted = true;
  }
  if (updatePresence && lobbyChannel) {
    try {
      await updateLobbyPresence(null);
    } catch (error) {
      showToast(`Oda durumu güncellenemedi: ${error.message}`);
    }
  }
  isInVoiceRoom = false;
  document.querySelectorAll("[data-join]").forEach((item) => item.classList.remove("active"));
  document.getElementById("voiceConnection").hidden = true;
  applyRoomPreferences();
  renderMicrophoneState();
  renderPresenceViews();
  if (announce) showToast(closeError ? `Ses bağlantısı kapatılırken hata: ${closeError.message}` : "Sesli sohbetten ayrıldın");
}

document.querySelectorAll("[data-join]").forEach((button) => {
  button.addEventListener("click", () => joinVoiceRoom(button.dataset.room));
});

document.getElementById("shareScreen").addEventListener("click", async () => {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    showToast("Ekran paylaşımı bu tarayıcıda desteklenmiyor");
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
    document.getElementById("shareScreen").classList.add("active");
    showToast("Ekran paylaşımı başladı");
    stream.getVideoTracks()[0].addEventListener("ended", () => {
      document.getElementById("shareScreen").classList.remove("active");
      showToast("Ekran paylaşımı durdu");
    });
  } catch {
    showToast("Ekran paylaşımı iptal edildi");
  }
});

muteButton.addEventListener("click", toggleMicrophone);
renderMicrophoneState();
applyRoomPreferences();

document.querySelectorAll(".keybind-input").forEach((input) => {
  input.value = formatKeybind(keybinds[input.dataset.bind]);
  input.addEventListener("click", () => {
    if (activeKeybindInput) activeKeybindInput.classList.remove("listening");
    activeKeybindInput = input;
    input.classList.add("listening");
    input.value = "Tuşa basın…";
  });
});

document.addEventListener("keydown", (event) => {
  if (activeKeybindInput) {
    if (["ControlLeft", "ControlRight", "ShiftLeft", "ShiftRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight"].includes(event.code)) return;
    event.preventDefault();
    const action = activeKeybindInput.dataset.bind;
    keybinds[action] = event.code;
    localStorage.setItem(`holos.keybind.${action}`, event.code);
    activeKeybindInput.value = formatKeybind(event.code);
    activeKeybindInput.classList.remove("listening");
    activeKeybindInput = null;
    return;
  }
  if (!loginScreen.classList.contains("hidden") || settingsModal.classList.contains("open")) return;
  if (event.target instanceof Element && event.target.matches("input, textarea, select, [contenteditable='true']")) return;
  const action = Object.keys(keybinds).find((name) => keybinds[name] === event.code);
  if (!action) return;
  event.preventDefault();
  if (action === "microphone") toggleMicrophone();
  if (action === "deafen") stageDeafen.click();
  if (action === "leave" && !voiceStage.classList.contains("hidden")) disconnectVoice();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
});

document.getElementById("installApp").addEventListener("click", async () => {
  if (!installPrompt) {
    showToast("Tarayıcı menüsünden “Uygulamayı yükle” seçeneğini kullan");
    return;
  }
  await installPrompt.prompt();
  const result = await installPrompt.userChoice;
  installPrompt = null;
  showToast(result.outcome === "accepted" ? "HOLOS uygulaması yükleniyor" : "Yükleme iptal edildi");
});

window.addEventListener("appinstalled", () => {
  showToast("HOLOS uygulaması yüklendi");
});

restoreBackendSession();
