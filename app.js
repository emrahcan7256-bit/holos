const channelTitle = document.getElementById("channelTitle");
const loginScreen = document.getElementById("loginScreen");
const loginForm = document.getElementById("loginForm");
const usernameInput = document.getElementById("usernameInput");
const passwordInput = document.getElementById("passwordInput");
const loginError = document.getElementById("loginError");
let accountUsername = "emrahcan72";
let accountPassword = "1222";
const settingsModal = document.getElementById("settingsModal");
const settingsForm = document.getElementById("settingsForm");
const audioPreferences = {
  noiseSuppression: localStorage.getItem("holos.audio.noiseSuppression") !== "false",
  echoCancellation: localStorage.getItem("holos.audio.echoCancellation") !== "false",
  autoGainControl: localStorage.getItem("holos.audio.autoGainControl") !== "false",
  lowLatency: localStorage.getItem("holos.audio.lowLatency") !== "false",
};
const defaultKeybinds = { microphone: "KeyM", deafen: "KeyD", leave: "Escape" };
const keybinds = Object.fromEntries(
  Object.entries(defaultKeybinds).map(([action, fallback]) => [
    action,
    localStorage.getItem(`holos.keybind.${action}`) || fallback,
  ]),
);

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (usernameInput.value.trim() === accountUsername && passwordInput.value === accountPassword) {
    loginError.textContent = "";
    loginScreen.classList.add("hidden");
  } else {
    loginError.textContent = "Kullanıcı adı veya şifre hatalı.";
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
  document.querySelectorAll(".keybind-input").forEach((input) => {
    input.value = formatKeybind(keybinds[input.dataset.bind]);
  });
  settingsModal.classList.add("open");
  settingsModal.setAttribute("aria-hidden", "false");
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
  accountUsername = username;
  if (newPassword) accountPassword = newPassword;
  document.querySelector(".user-meta strong").textContent = username;
  document.getElementById("memberEmrahcan").textContent = username;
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
    voiceStage.classList.remove("room-bulent", "room-game", "room-afk");
    voiceStage.classList.add(`room-${button.dataset.room}`);
    document.getElementById("voiceStageTitle").textContent = button.dataset.join;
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
