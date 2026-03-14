/* ═══════════════════════════════════════════════
   HandSpeak – script.js
   Gesture translator frontend logic
   - WebSocket live updates
   - Speech synthesis
   - Sentence builder
   - Detection log
   ═══════════════════════════════════════════════ */

"use strict";

// ─── State ───────────────────────────────────────
const state = {
  currentGesture: null,
  currentConfidence: 0,
  confidences: [],        // for rolling avg confidence stat
  sentence: [],
  totalDetections: 0,
  logItems: [],
  speaking: false,
  room: null,
  role: "signer", // 'signer' or 'host'
};
let cameraStream = null;
let captureInterval = null;
let fpsCounter = 0;
let fpsTimer = null;

// Start FPS counter
function startFPSCounter() {
  if (fpsTimer) clearInterval(fpsTimer);
  fpsTimer = setInterval(() => {
    if (els.fpsBadge) els.fpsBadge.textContent = `${fpsCounter} FPS`;
    fpsCounter = 0;
  }, 1000);
}
startFPSCounter();

const GESTURE_EMOJIS = {
  hello:    "👋",
  yes:      "👍",
  no:       "❌",
  thanks:   "🙏",
  stop:     "✋",
  iloveyou: "🤟",
  peace:    "✌️",
  eat:      "🍕",
  ok:       "👌",
  a: "✊", b: "✋", 
  c: "🅲", d: "☝️", 
  e: "🅴", f: "👌",
  g: "🅶", h: "🅷",
  i: "🅸", k: "🅺",
  l: "👆", m: "🅼",
  n: "🅽", o: "🅾️",
  p: "🅿️", u: "🤞",
  v: "✌️", w: "🆆",
  x: "🆇", y: "🤙",
  z: "🆉"
};

// ─── DOM refs ─────────────────────────────────────
const els = {
  gestureBig:    document.getElementById("gesture-big"),
  gestureBadge:  document.getElementById("gesture-badge"),
  confBar:       document.getElementById("conf-bar"),
  confValue:     document.getElementById("conf-value"),
  logList:       document.getElementById("log-list"),
  statDetected:  document.getElementById("stat-detected"),
  statConf:      document.getElementById("stat-confidence"),
  statHand:      document.getElementById("stat-hand"),
  statModel:     document.getElementById("stat-model"),
  fpsBadge:      document.getElementById("fps-badge"),
  connStatus:    document.getElementById("connection-status"),
  sentenceDisplay: document.getElementById("sentence-display"),
  guideGrid:     document.getElementById("guide-grid"),
  localVideoDisplay: document.getElementById("local-video-display"),
  toast:         document.getElementById("toast"),
  toggleCamBtn:  document.getElementById("toggle-camera-btn")
};

// ─── Socket.IO ────────────────────────────────────
const socket = io({
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
});

socket.on("connect", () => {
  setConnectionStatus("online", "Connected");
  console.log("🔗 Socket connected:", socket.id);
});

socket.on("disconnect", () => {
  setConnectionStatus("offline", "Disconnected");
});

socket.on("connect_error", () => {
  setConnectionStatus("offline", "Reconnecting…");
});

// Real-time state update from server
socket.on("state_update", (s) => {
  if (els.statDetected) els.statDetected.textContent = s.history ? s.history.length : "N/A";
  if (els.statConf) els.statConf.textContent = s.confidence ? s.confidence + "%" : "0%";
  
  if (els.statHand) {
    els.statHand.innerHTML = s.hand_detected 
      ? `<span style="color:var(--success)">Detected</span>` 
      : `<span style="color:var(--text-3)">Looking...</span>`;
  }
  
  if (els.statModel && s.model_loaded !== undefined) {
    els.statModel.innerHTML = s.model_loaded 
        ? `<span style="color:var(--success)">Active</span>` 
        : `<span style="color:var(--success)">Neural Net</span>`;
  }
});

// New detection event
socket.on("new_detection", (entry) => {
  appendLogItem(entry, true);
});

// Labels update
socket.on("labels_update", (labels) => {
  renderGuideGrid(labels);
});

// Remote Room Sync
socket.on("sentence_sync", (data) => {
  state.sentence = data.sentence;
  renderSentence();
  showToast(`Sentence updated by remote`, "success");
});

socket.on("typing_sync", (data) => {
  const inputEl = document.getElementById("tts-input");
  inputEl.value = data.text;
  playTextToSign(false);
});

// Receive my own processed video frames back
socket.on("local_video_processed", (data) => {
  window.isFrameSending = false; // Release lock to send next frame immediately!
  fpsCounter++;
  document.getElementById("local-video-display").src = data.image;
  if(data.state) {
    updateGestureDisplay(data.state.gesture, data.state.confidence, data.state.hand_detected);
  }
});

// Receive peer video frame
socket.on("peer_video", (data) => {
  const remoteBox = document.getElementById("remote-box");
  remoteBox.style.display = "flex";
  document.getElementById("remote-video-display").src = data.image;
  document.getElementById("remote-label").textContent = `Remote (${data.role})`;
});

// ─── Status helpers ───────────────────────────────
function setConnectionStatus(type, label) {
  els.connStatus.className = `status-pill ${type}`;
  els.connStatus.querySelector(".status-label").textContent = label;
}

function updateFPS(fps) {
  els.fpsBadge.textContent = `${fps} FPS`;
}

// ─── Poll /api/state every 2s ─────────────────────
// (Light poll: model status + labels only.
//  Gesture state arrives via WebSocket in real-time.)
async function pollState() {
  try {
    const res = await fetch("/api/state");
    const data = await res.json();

    // Model status
    if (els.statModel) {
      els.statModel.innerHTML = data.model_loaded
        ? `<span style="color:var(--success)">Active</span>`
        : `<span style="color:var(--success)">Neural Net</span>`;
    }

    // Update labels if not yet loaded
    if (data.labels && Object.keys(data.labels).length > 0 &&
        els.guideGrid && els.guideGrid.querySelector(".guide-loading")) {
      renderGuideGrid(data.labels);
    }

  } catch (e) { /* network error – skip */ }
}

setInterval(pollState, 2000);
// Initial poll
pollState();

// ─── Gesture Display ──────────────────────────────
function updateGestureDisplay(gesture, confidence, handDetected) {
  if (gesture && confidence > 0) {
    if (gesture !== state.currentGesture) {
      // Animate change
      els.gestureBig.style.opacity = "0";
      els.gestureBig.style.transform = "translateY(8px)";
      setTimeout(() => {
        els.gestureBig.textContent = gesture.toUpperCase();
        els.gestureBig.style.opacity = "1";
        els.gestureBig.style.transform = "translateY(0)";
        els.gestureBig.style.transition = "all 0.25s ease";
        highlightGuideItem(gesture);
      }, 200);
      state.currentGesture = gesture;

      // Auto-speak if high confidence
      if (confidence > 85) {
        scheduleAutoSpeak(gesture);
      }
    }

    const pct = Math.round(confidence);
    els.confBar.style.width = `${pct}%`;
    els.confValue.textContent = `${pct}%`;
    state.currentConfidence = pct;

    const badgeClass = pct >= 70 ? "badge-active" : "badge-detecting";
    els.gestureBadge.className = `gesture-badge ${badgeClass}`;
    els.gestureBadge.textContent = pct >= 70 ? "DETECTED" : "LOW CONF";

    // Track for stats
    state.confidences.push(pct);
    if (state.confidences.length > 50) state.confidences.shift();

  } else if (handDetected) {
    els.gestureBadge.className = "gesture-badge badge-detecting";
    els.gestureBadge.textContent = "DETECTING";
    els.confBar.style.width = "0%";
    els.confValue.textContent = "—%";

  } else {
    if (state.currentGesture) {
      els.gestureBig.style.opacity = "0.3";
    }
    els.gestureBadge.className = "gesture-badge badge-idle";
    els.gestureBadge.textContent = "IDLE";
    els.confBar.style.width = "0%";
    els.confValue.textContent = "0%";
    state.currentGesture = null;
  }
}

function updateStats(data) {
  els.statHand.textContent = data.hand_detected ? "✅ Detected" : "❌ None";
  const avgConf = state.confidences.length
    ? Math.round(state.confidences.reduce((a, b) => a + b, 0) / state.confidences.length)
    : 0;
  els.statConf.textContent = `${avgConf}%`;
}

// ─── Detection Log ────────────────────────────────
function appendLogItem(entry, isNew = false) {
  const empty = els.logList.querySelector(".log-empty");
  if (empty) empty.remove();

  state.totalDetections += 1;
  els.statDetected.textContent = state.totalDetections;

  const item = document.createElement("div");
  item.className = `log-item${isNew ? " log-new" : ""}`;
  item.innerHTML = `
    <span class="log-gesture">${entry.gesture.toUpperCase()}</span>
    <span class="log-conf">${entry.confidence}%</span>
    <span class="log-time">${entry.time}</span>
  `;
  els.logList.prepend(item);

  // Remove "new" highlight after animation
  setTimeout(() => item.classList.remove("log-new"), 1200);

  // Limit log items shown
  const items = els.logList.querySelectorAll(".log-item");
  if (items.length > 50) items[items.length - 1].remove();
}

async function clearLog() {
  await fetch("/api/clear_history", { method: "POST" });
  els.logList.innerHTML = `<div class="log-empty">Log cleared.</div>`;
  state.totalDetections = 0;
  els.statDetected.textContent = "0";
  showToast("Log cleared", "success");
}

// ─── Guide Grid ───────────────────────────────────
function renderGuideGrid(labels) {
  if (!labels || Object.keys(labels).length === 0) {
    els.guideGrid.innerHTML = `
      <div style="grid-column:1/-1;padding:16px;text-align:center;color:var(--text-3);font-size:0.82rem;">
        Train the model first to see available gestures.
      </div>`;
    return;
  }

  els.guideGrid.innerHTML = Object.entries(labels).map(([idx, name]) => {
    const emoji = GESTURE_EMOJIS[name.toLowerCase()] || "🤙";
    return `
      <div class="guide-item" id="guide-${name.toLowerCase()}" data-gesture="${name.toLowerCase()}">
        <span class="guide-emoji">${emoji}</span>
        <span class="guide-name">${name}</span>
      </div>`;
  }).join("");
}

function highlightGuideItem(gesture) {
  document.querySelectorAll(".guide-item").forEach(el => el.classList.remove("active"));
  const el = document.getElementById(`guide-${gesture.toLowerCase()}`);
  if (el) el.classList.add("active");
}

// ─── Speech Synthesis ─────────────────────────────
let autoSpeakTimer = null;
let lastSpokenGesture = null;

function scheduleAutoSpeak(gesture) {
  if (gesture === lastSpokenGesture) return;
  clearTimeout(autoSpeakTimer);
  autoSpeakTimer = setTimeout(() => {
    if (state.currentGesture === gesture) {
      speak(gesture);
      lastSpokenGesture = gesture;
    }
  }, 1500); // Speak after gesture is held for 1.5s
}

function speak(text) {
  if (!text || state.speaking) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.pitch = 1.0;
  utterance.rate = 0.9;
  utterance.volume = 1.0;
  utterance.onstart = () => { state.speaking = true; };
  utterance.onend   = () => { state.speaking = false; };
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

function speakGesture() {
  const g = state.currentGesture || els.gestureBig.textContent;
  if (!g || g === "—") {
    showToast("No gesture detected yet!", "warning");
    return;
  }
  speak(g);
  showToast(`Speaking: "${g}"`, "success");
}

function speakSentence() {
  const text = state.sentence.join(" ");
  if (!text) {
    showToast("Sentence is empty!", "warning");
    return;
  }
  speak(text);
  showToast(`Speaking sentence!`, "success");
}

// ─── Sentence Builder ─────────────────────────────
function addToSentence() {
  const g = state.currentGesture;
  if (!g) {
    showToast("No gesture detected yet!", "warning");
    return;
  }
  state.sentence.push(g.toLowerCase());
  renderSentence();
  showToast(`Added: "${g}"`, "success");
  
  if (state.room) {
    socket.emit("sync_sentence", { room: state.room, sentence: state.sentence });
  }
}

function renderSentence() {
  if (state.sentence.length === 0) {
    els.sentenceDisplay.innerHTML = `<span class="sentence-placeholder">Tap "Add to Sentence" to build a phrase...</span>`;
  } else {
    els.sentenceDisplay.innerHTML = state.sentence
      .map((w, i) => `<span class="sentence-word" style="animation-delay:${i*0.05}s">${w}</span>`)
      .join(" ");
  }
}

function clearSentence() {
  state.sentence = [];
  renderSentence();
  showToast("Sentence cleared", "success");
  if (state.room) {
    socket.emit("sync_sentence", { room: state.room, sentence: state.sentence });
  }
}

function copyToClipboard() {
  const text = state.sentence.join(" ");
  if (!text) { showToast("Nothing to copy!", "warning"); return; }
  navigator.clipboard.writeText(text).then(() => showToast("Copied to clipboard!", "success"));
}

async function toggleCamera() {
  const btn         = document.getElementById("toggle-camera-btn");
  const placeholder = document.getElementById("cam-placeholder");
  const camWrapper  = document.querySelector(".camera-wrapper");
  const localDisplay = document.getElementById("local-video-display");
  const videoEl     = document.getElementById("hidden-video");
  const canvas      = document.getElementById("hidden-canvas");

  if (cameraStream) {
    // ── TURN OFF ──
    cameraStream.getTracks().forEach(t => t.stop());
    cameraStream = null;
    clearInterval(captureInterval);
    captureInterval = null;
    videoEl.srcObject = null;
    // Set video display to a 1x1 transparent/black pixel so the last frame vanishes entirely
    localDisplay.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    localDisplay.style.opacity = "0";

    // Reset UI state to "IDLE" when camera turns off
    updateGestureDisplay("IDLE", 0, false);
    fpsCounter = 0;
    if (els.fpsBadge) els.fpsBadge.textContent = "0 FPS";

    btn.textContent = "Turn On Camera";
    btn.className = "btn btn-primary btn-sm";
    btn.disabled = false;
    if (placeholder) placeholder.style.display = "flex";
    if (camWrapper) camWrapper.classList.remove("active");
    showToast("Camera turned off - Screen Cleared", "warning");
    return;
  }

  // ── TURN ON ──
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast("Camera API not available. Use Chrome on localhost.", "warning");
    return;
  }

  btn.textContent = "⏳ Starting...";
  btn.disabled = true;

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      audio: false
    });

    videoEl.srcObject = cameraStream;

    // Wait for video to be ready (more reliable than onloadedmetadata)
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("timeout")), 8000);
      videoEl.oncanplay = () => { clearTimeout(t); resolve(); };
      videoEl.onerror   = (e) => { clearTimeout(t); reject(new Error("Video element error")); };
    });

    // Explicitly play (required even with autoplay attribute in some browsers)
    try { await videoEl.play(); } catch (_) {}

    canvas.width  = videoEl.videoWidth  || 640;
    canvas.height = videoEl.videoHeight || 480;

    // Create a smaller canvas just for sending to the server to heavily reduce lag
    const sendCanvas = document.createElement("canvas");
    sendCanvas.width = 300; 
    sendCanvas.height = Math.floor(canvas.height * (300 / canvas.width));
    const sendCtx = sendCanvas.getContext("2d", { willReadFrequently: true });


    window.isFrameSending = false; // Throttle to prevent overwhelming the server

    captureInterval = setInterval(() => {
      if (!cameraStream || videoEl.readyState < 2) return;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);

      // Show local preview immediately (so user sees themselves right away)
      if (!localDisplay.src || localDisplay.naturalWidth === 0 || localDisplay.style.opacity === "0") {
        localDisplay.style.opacity = "1";
        localDisplay.src = canvas.toDataURL("image/jpeg", 0.6);
      }

      // Send to server only if not waiting on previous frame
      if (!window.isFrameSending) {
        window.isFrameSending = true;
        
        // Draw to the smaller sendCanvas
        sendCtx.drawImage(canvas, 0, 0, sendCanvas.width, sendCanvas.height);
        
        // Highly compressed, low-res image for ultra-fast websocket transmission
        const imageData = sendCanvas.toDataURL("image/jpeg", 0.5); 
        
        socket.emit("video_frame", {
          image: imageData,
          role: state.role,
          room: state.room
        });
        
        // Auto-release throttle after 1000ms as a safety fallback in case server drops it
        setTimeout(() => { window.isFrameSending = false; }, 1000);
      }
    }, 60); // Loop roughly ~16fps (server processes as fast as it can)

    btn.textContent = "Turn Off Camera";
    btn.className = "btn btn-secondary btn-sm";
    btn.disabled = false;
    if (placeholder) placeholder.style.display = "none";
    if (camWrapper) camWrapper.classList.add("active");
    showToast("Camera on! Show your hand 🤟", "success");

  } catch (e) {
    console.error("Camera error:", e.name, e.message);
    if (cameraStream) { cameraStream.getTracks().forEach(t => t.stop()); cameraStream = null; }
    btn.textContent = "Turn On Camera";
    btn.className = "btn btn-primary btn-sm";
    btn.disabled = false;

    const name = e.name || "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      showToast("❌ Camera blocked! Click the 🔒 in the address bar → allow Camera.", "warning");
    } else if (name === "NotReadableError" || name === "TrackStartError") {
      showToast("❌ Camera busy! Close Zoom/Teams/Skype then try again.", "warning");
    } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      showToast("❌ No camera found. Please connect a webcam.", "warning");
    } else if (e.message === "timeout") {
      showToast("❌ Camera timed out. Reload and try again.", "warning");
    } else {
      showToast("❌ " + (e.message || name || "Unknown camera error"), "warning");
    }
  }
}

function joinRoomPrompt() {
  const code = prompt("Enter a 4-digit room code to link 2 laptops (e.g. 1234):");
  if (!code || code.trim().length === 0) return;
  
  let roleInput = prompt("Are you the 'host' or 'signer'?").toLowerCase();
  if (roleInput !== "host" && roleInput !== "signer") {
    alert("Role must be 'host' or 'signer'. Defaulting to signer.");
    roleInput = "signer";
  }

  state.room = code.trim();
  state.role = roleInput;
  socket.emit("join_session", { room: state.room });
  
  document.getElementById("room-btn").textContent = `🚪 Room: ${state.room}`;
  document.getElementById("local-label").textContent = `You (${state.role})`;
  
  showToast(`Joined Room: ${state.room} as ${state.role} ✅`, "success");
  
  // Auto-sync our current stuff if any
  if (state.sentence.length > 0) {
     socket.emit("sync_sentence", { room: state.room, sentence: state.sentence });
  }
}

// ─── Global button handlers ───────────────────────
window.speakGesture   = speakGesture;
window.addToSentence  = addToSentence;
window.clearHistory   = clearLog;
window.clearSentence  = clearSentence;
window.speakSentence  = speakSentence;
window.copyToClipboard = copyToClipboard;
window.clearLog       = clearLog;
window.toggleCamera   = toggleCamera;
window.playTextToSign = playTextToSign;
window.joinRoomPrompt = joinRoomPrompt;

// ─── Silent Typing (Text -> Sign/Voice) ───────────
document.getElementById("tts-input")?.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    playTextToSign();
  }
});

async function playTextToSign(emitSync = true) {
  const inputEl = document.getElementById("tts-input");
  const text = inputEl.value.trim().toLowerCase();
  if (!text) return;
  
  if (emitSync && state.room) {
    socket.emit("sync_typing", { room: state.room, text: text });
  }
  
  // 1. Speak the text (Autoplay sound)
  speak(text);
  
  // 2. Display 3D Sign Projection
  const viewer = document.getElementById("hologram-viewer");
  viewer.innerHTML = ""; // Clear existing
  
  // Create animated word label
  const wordLabel = document.createElement("div");
  wordLabel.className = "holo-word";
  wordLabel.textContent = text;
  viewer.appendChild(wordLabel);
  
  // Dictionary fallback mapping for exact known words
  const gestureMap = {
    "hello": "👋", "hi": "👋",
    "yes": "👍", "yeah": "👍",
    "no": "❌", "nope": "❌",
    "thanks": "🙏", "thank you": "🙏",
    "stop": "✋", "wait": "✋",
    "love": "🤟", "i love you": "🤟",
    "peace": "✌️",
    "eat": "🍕", "food": "🍕",
    "ok": "👌", "okay": "👌",
    "good": "👍",
    "bad": "👎"
  };
  
  // Advanced letter to emoji mapping for ASL alphabet approximation
  const alphabetMap = {
    'a': '✊', 'b': '✋', 'c': '🗜️', 'd': '☝️', 'e': '✊', 'f': '👌',
    'g': '🤏', 'h': '✌️', 'i': '🤘', 'j': '🪝', 'k': '✌️', 'l': '👆',
    'm': '✊', 'n': '✊', 'o': '⭕', 'p': '👇', 'q': '👇', 'r': '🤞',
    's': '✊', 't': '✊', 'u': '🤞', 'v': '✌️', 'w': '🖐️', 'x': '🤞',
    'y': '🤙', 'z': '✍️', ' ': ' '
  };

  const words = text.split(" ");
  
  const showSign = (emoji) => {
    return new Promise(resolve => {
      // remove old signs
      const oldSigns = viewer.querySelectorAll('.holo-sign');
      oldSigns.forEach(s => s.remove());
      
      const el = document.createElement("div");
      el.className = "holo-sign";
      el.textContent = emoji;
      viewer.appendChild(el);
      
      setTimeout(resolve, 800); // 0.8-second delay between signs
    });
  };

  inputEl.value = ""; // Clear input immediately
  
  // Process each word
  for (const w of words) {
    if (gestureMap[w]) {
      // Known whole-word gesture
      await showSign(gestureMap[w]);
    } else {
      // Spell it out letter by letter
      for (const char of w) {
        if (alphabetMap[char]) {
          await showSign(alphabetMap[char]);
        } else {
          // fallback to displaying just the character
          await showSign(char.toUpperCase());
        }
      }
    }
    await new Promise(r => setTimeout(r, 400)); // Small pause between words
  }
  
  // Clear after done
  setTimeout(() => {
    viewer.innerHTML = '<span class="hologram-placeholder">3D Gesture Projection Area</span>';
  }, 1000);
}

// ─── Mirror button ────────────────────────────────
document.getElementById("mirror-btn")?.addEventListener("click", () => {
  const feed = document.getElementById("video-feed");
  const isFlipped = feed.style.transform === "scaleX(-1)";
  feed.style.transform = isFlipped ? "" : "scaleX(-1)";
  showToast(isFlipped ? "Mirror off" : "Mirror on");
});

// ─── Screenshot button ────────────────────────────
document.getElementById("screenshot-btn")?.addEventListener("click", () => {
  const feed  = document.getElementById("video-feed");
  const canvas = document.getElementById("screenshot-canvas");
  const ctx   = canvas.getContext("2d");
  canvas.width  = feed.naturalWidth  || feed.width;
  canvas.height = feed.naturalHeight || feed.height;
  ctx.drawImage(feed, 0, 0, canvas.width, canvas.height);
  const link = document.createElement("a");
  link.download = `handspeak_${Date.now()}.jpg`;
  link.href = canvas.toDataURL("image/jpeg", 0.9);
  link.click();
  showToast("Screenshot saved!", "success");
});

// ─── Toast ────────────────────────────────────────
let toastTimer;
function showToast(msg, type = "") {
  clearTimeout(toastTimer);
  els.toast.textContent = msg;
  els.toast.className = `toast show ${type}`;
  toastTimer = setTimeout(() => {
    els.toast.classList.remove("show");
  }, 2500);
}

// ─── Load initial history from server ─────────────
async function loadHistory() {
  try {
    const res = await fetch("/api/history");
    const items = await res.json();
    items.slice(-10).forEach(item => appendLogItem(item, false));
  } catch (e) {}
}

// ─── Init ──────────────────────────────────────────
(async function init() {
  await loadHistory();
  // Try loading labels for guide
  try {
    const res = await fetch("/api/labels");
    const labels = await res.json();
    renderGuideGrid(labels);
  } catch (e) {}
  showToast("HandSpeak ready! Show your hand 🤟", "success");
})();
