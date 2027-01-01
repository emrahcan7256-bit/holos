const channelTitle = document.getElementById("channelTitle");
const loginScreen = document.getElementById("loginScreen");
const loginForm = document.getElementById("loginForm");
const usernameInput = document.getElementById("usernameInput");
const passwordInput = document.getElementById("passwordInput");
const loginError = document.getElementById("loginError");
let accountUsername = "emrahcan72";
let accountPassword = "1222";
let authMode = "login";
let installPrompt = null;
const settingsModal = document.getElementById("settingsModal");
const settingsForm = document.getElementById("settingsForm");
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
    {
      name: localStorage.getItem(`holos.room.${room}.name`) || defaults.name,
      theme: localStorage.getItem(`holos.room.${room}.theme`) || defaults.theme,
    },
  ]),
);
let currentRoomId = localStorage.getItem("holos.room.current") || "bulent";
const keybinds = Object.fromEntries(
  Object.entries(defaultKeybinds).map(([action, fallback]) => [
    action,
    localStorage.getItem(`holos.keybind.${action}`) || fallback,
  ]),
);

function accountStorageKey(username) {
  return `holos.account.${username.trim().toLowerCase()}`;
}

function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
  return new Uint8Array(hex.match(/.{1,2}/g).map((byte) => parseInt(byte, 16)));
}

async function hashPassword(password, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 120000, hash: "SHA-256" },
    key,
    256,
  );
  return { salt: bytesToHex(salt), hash: bytesToHex(new Uint8Array(bits)) };
}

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
  document.getElementById("confirmPasswordRow").hidden = !registering;
  passwordInput.autocomplete = registering ? "new-password" : "current-password";
  loginError.textContent = "";
}

document.querySelectorAll("[data-auth-mode]").forEach((button) => {
  button.addEventListener("click", () => setAuthMode(button.dataset.authMode));
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const username = formatUsername(usernameInput.value);
  const password = passwordInput.value;
  if (username.length < 3) {
    loginError.textContent = "Kullanıcı adı en az 3 karakter olmalı.";
    return;
  }

  if (authMode === "register") {
    if (password.length < 6) {
      loginError.textContent = "Şifre en az 6 karakter olmalı.";
      return;
    }
    if (password !== document.getElementById("confirmPasswordInput").value) {
      loginError.textContent = "Şifreler eşleşmiyor.";
      return;
    }
    if (!crypto.subtle) {
      loginError.textContent = "Güvenli hesap oluşturma için HTTPS bağlantısı gerekiyor.";
      return;
    }
    const key = accountStorageKey(username);
    if (localStorage.getItem(key)) {
      loginError.textContent = "Bu kullanıcı adı zaten bu cihazda kayıtlı.";
      return;
    }
    const credentials = await hashPassword(password);
    localStorage.setItem(key, JSON.stringify({ username, ...credentials }));
    accountUsername = username;
    accountPassword = password;
  } else {
    const saved = localStorage.getItem(accountStorageKey(username));
    let validLogin = false;
    if (saved) {
      try {
        const record = JSON.parse(saved);
        const result = await hashPassword(password, hexToBytes(record.salt));
        validLogin = result.hash === record.hash;
      } catch {
        loginError.textContent = "Hesap kaydı okunamadı; bu cihazdaki kayıt bozulmuş.";
        return;
      }
    } else if (username.toLowerCase() === "emrahcan72" && password === "1222") {
      const credentials = await hashPassword(password);
      localStorage.setItem(accountStorageKey(username), JSON.stringify({ username, ...credentials }));
      validLogin = true;
    }
    if (!validLogin) {
      loginError.textContent = "Kullanıcı adı veya şifre hatalı. Hesabın yoksa ücretsiz kayıt ol.";
      return;
    }
    accountUsername = username;
    accountPassword = password;
  }

  loginError.textContent = "";
  document.querySelector(".user-meta strong").textContent = accountUsername;
  document.getElementById("memberEmrahcan").textContent = accountUsername;
  loginScreen.classList.add("hidden");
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
  Object.entries(roomPreferences).forEach(([room, preference]) => {
    document.querySelector(`[data-room-name="${room}"]`).value = preference.name;
    document.querySelector(`[data-room-theme="${room}"]`).value = preference.theme;
  });
  document.querySelectorAll(".keybind-input").forEach((input) => {
    input.value = formatKeybind(keybinds[input.dataset.bind]);
  });
  settingsModal.classList.add("open");
  settingsModal.setAttribute("aria-hidden", "false");
});

document.getElementById("roomSettingsButton").addEventListener("click", () => {
  document.getElementById("settingsButton").click();
  document.querySelector(".room-name-input").focus();
});

document.getElementById("logoutButton").addEventListener("click", () => {
  disconnectVoice();
  settingsModal.classList.remove("open");
  settingsModal.setAttribute("aria-hidden", "true");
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
  const username = document.getElementById("settingsUsername").value.trim();
  const newPassword = document.getElementById("settingsPassword").value;
  if (!username) {
    showToast("Kullanıcı adı boş olamaz");
    return;
  }
  if (newPassword && newPassword.length < 6) {
    showToast("Yeni şifre en az 6 karakter olmalı");
    return;
  }
  const nextRooms = collectRoomSettings();
  if (!nextRooms) return;
  const previousUsername = accountUsername;
  const previousAccount = localStorage.getItem(accountStorageKey(previousUsername));
  if (username.toLowerCase() !== previousUsername.toLowerCase()
      && localStorage.getItem(accountStorageKey(username))) {
    showToast("Bu kullanıcı adı bu cihazda zaten kayıtlı");
    return;
  }
  if (previousAccount) {
    const credentials = await hashPassword(newPassword || accountPassword);
    localStorage.setItem(
      accountStorageKey(username),
      JSON.stringify({ username, ...credentials }),
    );
    if (username.toLowerCase() !== previousUsername.toLowerCase()) {
      localStorage.removeItem(accountStorageKey(previousUsername));
    }
  }
  accountUsername = username;
  if (newPassword) accountPassword = newPassword;
  document.querySelector(".user-meta strong").textContent = username;
  document.getElementById("memberEmrahcan").textContent = username;
  const status = document.getElementById("statusSelect").value;
  document.querySelector(".user-meta span").textContent = status;
  Object.entries(nextRooms).forEach(([room, preference]) => {
    roomPreferences[room] = preference;
    localStorage.setItem(`holos.room.${room}.name`, preference.name);
    localStorage.setItem(`holos.room.${room}.theme`, preference.theme);
  });
  applyRoomPreferences();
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
  if (connectionLabel) connectionLabel.textContent = `${roomPreferences[selectedRoom].name} / HOLOS`;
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
    const section = button.parentElement;
    const caret = button.querySelector(".section-caret");
    section.querySelectorAll(".channel, .voice-members").forEach((item) => {
      item.hidden = !item.hidden;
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
  message.innerHTML = `
    <div class="avatar user-avatar">M</div>
    <div class="message-body">
      <div class="message-head"><strong>Emrahcan72</strong><time>Şimdi</time></div>
      <p></p>
    </div>`;
  message.querySelector("p").textContent = text;
  messageArea.appendChild(message);
  messageInput.value = "";
  messageArea.scrollTop = messageArea.scrollHeight;
});

document.querySelectorAll(".server-icon").forEach((button) => {
  button.addEventListener("click", () => activateServer(button));
});

function activateServer(button) {
  document.querySelectorAll(".server-icon").forEach((item) => item.classList.remove("active"));
  button.classList.add("active");
  if (!button.classList.contains("home-icon") && !button.classList.contains("add-server")) {
    const name = button.getAttribute("aria-label");
    document.querySelector(".server-header h1").textContent = name;
    showToast(`${name} sunucusu açıldı`);
  }
}

document.querySelector(".add-server").addEventListener("click", () => {
  const name = window.prompt("Yeni sunucunun adı:");
  if (!name?.trim()) return;
  const server = document.createElement("button");
  server.className = "server-icon";
  server.textContent = name.trim().charAt(0).toUpperCase();
  server.setAttribute("aria-label", name.trim());
  server.addEventListener("click", () => activateServer(server));
  document.querySelector(".rail-divider").after(server);
  activateServer(server);
});

document.querySelector(".chevron").addEventListener("click", () => {
  const name = window.prompt("Sunucu adını değiştir:", document.querySelector(".server-header h1").textContent);
  if (!name?.trim()) return;
  document.querySelector(".server-header h1").textContent = name.trim();
  showToast("Sunucu adı güncellendi");
});

document.querySelectorAll(".header-icon").forEach((button) => {
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-label") === "Bildirimler") showToast("Yeni bildirim yok");
    if (button.getAttribute("aria-label") === "Üyeler") {
      const members = document.querySelector(".members-panel");
      members.classList.toggle("collapsed");
      const collapsed = members.classList.contains("collapsed");
      document.querySelector(".app-shell").style.gridTemplateColumns = collapsed
        ? "74px 248px minmax(420px, 1fr) 0"
        : "";
      showToast(collapsed ? "Üye listesi gizlendi" : "Üye listesi açıldı");
    }
  });
});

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
  const deafened = stageDeafen.classList.toggle("active");
  headphoneButton.classList.toggle("muted", deafened);
  stageDeafen.querySelector("span").textContent = deafened ? "Sessiz" : "Ses";
  showToast(deafened ? "Kulaklık sessize alındı" : "Kulaklık sesi açıldı");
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

function renderMicrophoneState() {
  stageMute.classList.toggle("muted", microphoneMuted);
  muteButton.classList.toggle("muted", microphoneMuted);
  stageMute.querySelector("span").textContent = microphoneMuted ? "Kapalı" : "Mikrofon";
  muteButton.setAttribute("aria-label", microphoneMuted ? "Mikrofonu aç" : "Mikrofonu kapat");
}

async function toggleMicrophone() {
  if (microphoneMuted) {
    if (!microphoneStream) {
      if (!navigator.mediaDevices?.getUserMedia) {
        showToast("Mikrofon bu tarayıcıda kullanılamıyor");
        return;
      }
      try {
        microphoneStream = await navigator.mediaDevices.getUserMedia({
          audio: getMicrophoneConstraints(),
        });
      } catch {
        showToast("Mikrofon izni verilmedi");
        return;
      }
    }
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
  renderMicrophoneState();
}

stageMute.addEventListener("click", toggleMicrophone);

stageDeafen.addEventListener("click", () => {
  const deafened = stageDeafen.classList.toggle("active");
  stageDeafen.querySelector("span").textContent = deafened ? "Sessiz" : "Ses";
  headphoneButton.classList.toggle("muted", deafened);
  showToast(deafened ? "Sesli çıkış kapatıldı" : "Sesli çıkış açıldı");
});

stageDisconnect.addEventListener("click", () => disconnectVoice());
document.getElementById("disconnectVoice").addEventListener("click", () => disconnectVoice());

function disconnectVoice() {
  document.querySelectorAll("[data-join]").forEach((item) => item.classList.remove("active"));
  document.getElementById("voiceConnection").hidden = true;
  voiceStage.classList.add("hidden");
  if (microphoneStream) {
    microphoneStream.getTracks().forEach((track) => track.stop());
    microphoneStream = null;
  }
  microphoneMuted = true;
  renderMicrophoneState();
  showToast("Sesli sohbetten ayrıldın");
}

document.querySelectorAll("[data-join]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-join]").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    document.getElementById("voiceConnection").hidden = false;
    voiceStage.classList.remove("hidden");
    currentRoomId = button.dataset.room;
    localStorage.setItem("holos.room.current", currentRoomId);
    applyRoomPreferences();
    document.querySelector(".voice-status span:last-child").textContent =
      `${button.dataset.join} / www.holos.com`;
    showToast("Oda önizlemesi açıldı. Grup ses aktarımı için ses sunucusu gerekiyor.");
    if (button.dataset.room === "afk" && !microphoneMuted) toggleMicrophone();
  });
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
