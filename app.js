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
  settingsModal.classList.add("open");
  settingsModal.setAttribute("aria-hidden", "false");
});

document.querySelectorAll("[data-close-settings]").forEach((element) => {
  element.addEventListener("click", () => {
    settingsModal.classList.remove("open");
    settingsModal.setAttribute("aria-hidden", "true");
  });
});

settingsForm.addEventListener("submit", (event) => {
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
  settingsModal.classList.remove("open");
  settingsModal.setAttribute("aria-hidden", "true");
  showToast("Ayarlar kaydedildi");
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

document.querySelectorAll("[data-join]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-join]").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    document.querySelector(".voice-status span:last-child").textContent =
      `${button.dataset.join} / HOLOS`;
    showToast(`${button.dataset.join} odasına katılındı`);
  });
});

document.getElementById("disconnectVoice").addEventListener("click", () => {
  document.querySelectorAll("[data-join]").forEach((item) => item.classList.remove("active"));
  document.getElementById("voiceConnection").hidden = true;
  showToast("Sesli sohbetten ayrıldın");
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

const muteButton = document.getElementById("muteButton");
muteButton.addEventListener("click", () => {
  muteButton.classList.toggle("muted");
  showToast(muteButton.classList.contains("muted") ? "Mikrofon kapatıldı" : "Mikrofon açıldı");
});

document.querySelectorAll(".server-icon").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".server-icon").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
  });
});
