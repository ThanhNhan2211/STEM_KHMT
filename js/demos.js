/**
 * MODULE 2: SẢN PHẨM / ỨNG DỤNG CNTT – CHUYỂN ĐỔI SỐ DEMO TÌM HIỂU THÊM
 * 1. Phòng Lab Thị giác Máy tính Webcam (100% Offline, có Synthetic Camera dự phòng)
 * 2. Trực quan hóa AI Tìm đường trong Mê cung (BFS / Dijkstra / A* + Đấu tay đôi)
 */
(function (global) {
  "use strict";

  // ==================== DEMO 1: COMPUTER VISION & AI HAND TRACKING LAB ====================
  var HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17]
  ];

  var MATH_CHALLENGES = [
    { q: "3 + 4 = ?", ans: 7 },
    { q: "9 - 5 = ?", ans: 4 },
    { q: "2 × 3 = ?", ans: 6 },
    { q: "10 - 2 = ?", ans: 8 },
    { q: "√9 = ?", ans: 3 },
    { q: "2³ = ?", ans: 8 },
    { q: "101₂ (nhị phân) = ?", ans: 5 },
    { q: "1 + 1 + 2 = ?", ans: 4 },
    { q: "12 : 4 = ?", ans: 3 },
    { q: "5 + 5 = ?", ans: 10 },
    { q: "1001₂ (nhị phân) = ?", ans: 9 },
    { q: "7 - 5 = ?", ans: 2 },
    { q: "4 + 5 = ?", ans: 9 },
    { q: "8 - 7 = ?", ans: 1 },
    { q: "2 × 5 = ?", ans: 10 },
    { q: "110₂ (nhị phân) = ?", ans: 6 },
    { q: "√16 = ?", ans: 4 },
    { q: "15 : 3 = ?", ans: 5 },
    { q: "6 + 2 = ?", ans: 8 },
    { q: "10 - 3 = ?", ans: 7 }
  ];

  var AIR_PALETTE_BUTTONS = [
    { id: "cyan",   label: "Xanh Cyan", color: "#00d4ff", x: 18,  y: 16, w: 112, h: 44 },
    { id: "yellow", label: "Vàng",      color: "#fde047", x: 141, y: 16, w: 112, h: 44 },
    { id: "pink",   label: "Hồng",      color: "#fb7185", x: 264, y: 16, w: 112, h: 44 },
    { id: "green",  label: "Xanh lá",   color: "#34d399", x: 387, y: 16, w: 112, h: 44 },
    { id: "clear",  label: "Xóa bảng",  color: "#ef4444", action: "clear", x: 510, y: 16, w: 112, h: 44 }
  ];

  var MATH_REPLAY_BTN = { x: 205, y: 256, w: 230, h: 44 };

  var cvState = {
    mode: "hand-math", // hand-math | air-draw | bubbles | matrix | edges | trail
    running: false,
    useSynthetic: false,
    stream: null,
    rafId: null,
    video: null,
    prevGray: null,
    trailLayer: null,
    drawLayer: null,
    lastDrawPt: null,
    drawColor: "#00d4ff",
    hoveredPaletteId: null,
    clearBtnHoldStart: 0,
    clearHoldStart: 0,
    bubbles: [],
    score: 0,
    fps: 0,
    lastTs: 0,
    frameCount: 0,
    simT: 0,
    // MediaPipe HandLandmarker offline state
    landmarker: null,
    landmarkerLoading: false,
    landmarkerError: "",
    lastVideoTime: -1,
    lastDetectMs: 0,
    lastHands: [],
    detectError: "",
    mathIdx: 0,
    mathScore: 0,
    mathDurationSec: 45,
    mathPerQSec: 10,
    mathRoundActive: false,
    mathRoundOver: false,
    mathRoundEndMs: 0,
    mathQStartMs: 0,
    mathCorrectCount: 0,
    mathCombo: 0,
    mathMaxCombo: 0,
    mathFeedbackText: "",
    mathFeedbackColor: "#10b981",
    mathHoldStart: 0,
    mathOkHoldStart: 0,
    mathFlashUntil: 0,
    lastDetectedFingers: 0
  };

  function nextMathQuestion(nowMs) {
    var next = Math.floor(Math.random() * MATH_CHALLENGES.length);
    if (MATH_CHALLENGES.length > 1 && next === cvState.mathIdx) {
      next = (next + 1) % MATH_CHALLENGES.length;
    }
    cvState.mathIdx = next;
    cvState.mathHoldStart = 0;
    cvState.mathQStartMs = nowMs || performance.now();
  }

  function startMathRound(nowMs) {
    var t = nowMs || performance.now();
    cvState.mathScore = 0;
    cvState.mathCorrectCount = 0;
    cvState.mathCombo = 0;
    cvState.mathMaxCombo = 0;
    cvState.mathRoundActive = true;
    cvState.mathRoundOver = false;
    cvState.mathOkHoldStart = 0;
    cvState.mathRoundEndMs = t + cvState.mathDurationSec * 1000;
    cvState.mathFlashUntil = 0;
    nextMathQuestion(t);
  }

  function playBeep() {
    // Âm thanh đã tắt theo yêu cầu
  }

  function showProtocolWarn(show) {
    var warn = document.getElementById("cv-protocol-warn");
    if (warn) warn.style.display = show ? "block" : "none";
  }

  function loadHandLandmarker() {
    if (cvState.landmarker) return Promise.resolve(cvState.landmarker);
    if (cvState.landmarkerLoading) return Promise.resolve(null);
    if (window.location.protocol === "file:") {
      cvState.landmarkerError = "Chạy file:// bị chặn AI WASM — hãy mở chay_web_stem.bat!";
      showProtocolWarn(true);
      updateCVStatusTag();
      return Promise.resolve(null);
    }

    showProtocolWarn(false);
    cvState.landmarkerLoading = true;
    cvState.landmarkerError = "";
    updateCVStatusTag();

    var bundleUrl = new URL("vendor/mediapipe/vision_bundle.mjs", window.location.href).href;
    var wasmRoot = new URL("vendor/mediapipe/wasm", window.location.href).href;
    var modelUrl = new URL("vendor/mediapipe/hand_landmarker.task", window.location.href).href;

    return import(bundleUrl)
      .then(function (vision) {
        return vision.FilesetResolver.forVisionTasks(wasmRoot)
          .then(function (filesetResolver) {
            return vision.HandLandmarker.createFromOptions(filesetResolver, {
              baseOptions: {
                modelAssetPath: modelUrl,
                delegate: "CPU"
              },
              runningMode: "VIDEO",
              numHands: 2,
              minHandDetectionConfidence: 0.4,
              minHandPresenceConfidence: 0.4,
              minTrackingConfidence: 0.4
            });
          });
      })
      .then(function (landmarker) {
        cvState.landmarker = landmarker;
        cvState.landmarkerLoading = false;
        updateCVStatusTag();
        return landmarker;
      })
      .catch(function (err) {
        cvState.landmarkerLoading = false;
        cvState.landmarkerError = "Không nạp được AI bàn tay: " + (err && err.message ? err.message : "Lỗi WASM");
        updateCVStatusTag();
        return null;
      });
  }

  function updateCVStatusTag() {
    var statusEl = document.getElementById("cv-status-tag");
    if (!statusEl) return;
    if (cvState.useSynthetic) {
      if (cvState.landmarkerError && (cvState.mode === "hand-math" || cvState.mode === "air-draw")) {
        statusEl.textContent = "⚠️ " + cvState.landmarkerError;
      } else {
        statusEl.textContent = "🤖 CHẾ ĐỘ MÔ PHỎNG (Bấm Bật Webcam để thử thật)";
      }
      return;
    }
    if (cvState.mode === "hand-math" || cvState.mode === "air-draw") {
      if (cvState.detectError) statusEl.textContent = "⚠️ Lỗi AI: " + cvState.detectError;
      else if (cvState.landmarkerError) statusEl.textContent = "⚠️ " + cvState.landmarkerError;
      else if (cvState.landmarkerLoading) statusEl.textContent = "⏳ Đang nạp AI nhận diện 21 khớp tay...";
      else if (cvState.landmarker) statusEl.textContent = "🖐️ AI HAND TRACKING LIVE (100% Offline)";
      else statusEl.textContent = "🟢 WEBCAM LIVE";
    } else {
      statusEl.textContent = "🟢 WEBCAM LIVE (100% Offline)";
    }
  }

  function lmDist(a, b) {
    var dx = a.x - b.x;
    var dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function countRaisedFingers(lm) {
    var thumb = lmDist(lm[4], lm[17]) > lmDist(lm[3], lm[17]) * 1.06 &&
                lmDist(lm[4], lm[5]) > lmDist(lm[3], lm[5]) * 1.03;
    var index = lm[8].y < lm[6].y && lmDist(lm[8], lm[0]) > lmDist(lm[6], lm[0]) * 1.08;
    var middle = lm[12].y < lm[10].y && lmDist(lm[12], lm[0]) > lmDist(lm[10], lm[0]) * 1.08;
    var ring = lm[16].y < lm[14].y && lmDist(lm[16], lm[0]) > lmDist(lm[14], lm[0]) * 1.08;
    var pinky = lm[20].y < lm[18].y && lmDist(lm[20], lm[0]) > lmDist(lm[18], lm[0]) * 1.08;
    var total = (thumb ? 1 : 0) + (index ? 1 : 0) + (middle ? 1 : 0) + (ring ? 1 : 0) + (pinky ? 1 : 0);
    return { total: total, thumb: thumb, index: index, middle: middle, ring: ring, pinky: pinky };
  }

  function isOkOrThumbsUp(lm) {
    var palmSize = lmDist(lm[0], lm[9]) || 0.1;
    var fg = countRaisedFingers(lm);
    // Dấu tròn OK (👌): đầu ngón cái chạm gần đầu ngón trỏ & ít nhất 2 ngón còn lại giơ lên
    var otherUp = (fg.middle ? 1 : 0) + (fg.ring ? 1 : 0) + (fg.pinky ? 1 : 0);
    var okSign = lmDist(lm[4], lm[8]) < palmSize * 0.45 && otherUp >= 2;
    // Ngón cái OK (👍): ngón cái dựng lên rõ & 4 ngón còn lại gập
    var thumbUp = lm[4].y < lm[3].y && lm[4].y < lm[5].y &&
                  lmDist(lm[4], lm[5]) > palmSize * 0.42 &&
                  !fg.index && !fg.middle && !fg.ring && !fg.pinky;
    return okSign || thumbUp;
  }

  function drawHandSkeleton(ctx, lm, w, h, mirrorX) {
    var toX = function (x) { return (mirrorX ? (1 - x) : x) * w; };
    var toY = function (y) { return y * h; };

    ctx.strokeStyle = "#00d4ff";
    ctx.lineWidth = 3;
    for (var i = 0; i < HAND_CONNECTIONS.length; i++) {
      var a = lm[HAND_CONNECTIONS[i][0]];
      var b = lm[HAND_CONNECTIONS[i][1]];
      ctx.beginPath();
      ctx.moveTo(toX(a.x), toY(a.y));
      ctx.lineTo(toX(b.x), toY(b.y));
      ctx.stroke();
    }
    for (var j = 0; j < lm.length; j++) {
      var isTip = (j === 4 || j === 8 || j === 12 || j === 16 || j === 20);
      ctx.fillStyle = isTip ? "#fde047" : "#ffffff";
      ctx.beginPath();
      ctx.arc(toX(lm[j].x), toY(lm[j].y), isTip ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function buildSyntheticHandLandmarks(raisedCount, t) {
    // Tạo khung xương bàn tay 21 điểm giả lập sinh động cho chế độ mô phỏng
    var cx = 0.5 + Math.sin(t * 1.1) * 0.08;
    var cy = 0.46 + Math.cos(t * 1.4) * 0.03;
    var lm = new Array(21);
    lm[0] = { x: cx, y: cy + 0.16 };
    // Ngón cái (1-4)
    var thumbUp = raisedCount >= 5;
    lm[1] = { x: cx - 0.06, y: cy + 0.09 };
    lm[2] = { x: cx - 0.10, y: cy + 0.03 };
    lm[3] = { x: cx - (thumbUp ? 0.14 : 0.07), y: cy - (thumbUp ? 0.02 : 0.01) };
    lm[4] = { x: cx - (thumbUp ? 0.17 : 0.03), y: cy - (thumbUp ? 0.07 : 0.01) };

    var specs = [
      { base: 5, xOff: -0.055, up: raisedCount >= 1, len: 0.21 },
      { base: 9, xOff: -0.015, up: raisedCount >= 2, len: 0.23 },
      { base: 13, xOff: 0.025, up: raisedCount >= 3, len: 0.21 },
      { base: 17, xOff: 0.065, up: raisedCount >= 4, len: 0.17 }
    ];
    for (var s = 0; s < specs.length; s++) {
      var sp = specs[s];
      var bIdx = sp.base;
      lm[bIdx] = { x: cx + sp.xOff, y: cy - 0.02 };
      if (sp.up) {
        lm[bIdx + 1] = { x: cx + sp.xOff * 1.08, y: cy - sp.len * 0.45 };
        lm[bIdx + 2] = { x: cx + sp.xOff * 1.14, y: cy - sp.len * 0.75 };
        lm[bIdx + 3] = { x: cx + sp.xOff * 1.18, y: cy - sp.len };
      } else {
        lm[bIdx + 1] = { x: cx + sp.xOff, y: cy - 0.06 };
        lm[bIdx + 2] = { x: cx + sp.xOff, y: cy + 0.01 };
        lm[bIdx + 3] = { x: cx + sp.xOff, y: cy + 0.05 };
      }
    }
    return lm;
  }

  function spawnBubble(w, h) {
    var labels = ["1", "0", "AI", "2²", "10₂", "KHMT", "BIT"];
    return {
      x: 50 + Math.random() * (w - 100),
      y: h + 30,
      r: 24 + Math.random() * 14,
      vy: 1.2 + Math.random() * 1.6,
      vx: (Math.random() - 0.5) * 1.2,
      label: labels[Math.floor(Math.random() * labels.length)],
      color: Math.random() > 0.35 ? "#00d4ff" : "#fbbf24"
    };
  }

  function stopCV() {
    cvState.running = false;
    if (cvState.rafId) {
      cancelAnimationFrame(cvState.rafId);
      cvState.rafId = null;
    }
    if (cvState.stream) {
      cvState.stream.getTracks().forEach(function (t) { t.stop(); });
      cvState.stream = null;
    }
  }

  function ensureHiddenVideo() {
    var v = document.getElementById("cv-hidden-video");
    if (!v) {
      v = document.createElement("video");
      v.id = "cv-hidden-video";
      v.playsInline = true;
      v.muted = true;
      v.autoplay = true;
      v.style.cssText = "position:fixed;left:-9999px;top:0;width:640px;height:360px;opacity:0;pointer-events:none;";
      document.body.appendChild(v);
    }
    return v;
  }

  function startCV(forceSynthetic) {
    stopCV();
    cvState.useSynthetic = !!forceSynthetic;
    cvState.prevGray = null;
    cvState.trailLayer = null;
    cvState.lastDrawPt = null;
    cvState.lastVideoTime = -1;
    cvState.lastHands = [];
    cvState.detectError = "";
    cvState.bubbles = [];
    cvState.score = 0;

    var canvas = document.getElementById("cv-canvas");
    if (!canvas) return;
    if (!cvState.drawLayer) {
      cvState.drawLayer = document.createElement("canvas");
      cvState.drawLayer.width = canvas.width;
      cvState.drawLayer.height = canvas.height;
    }

    if (!forceSynthetic && (cvState.mode === "hand-math" || cvState.mode === "air-draw")) {
      loadHandLandmarker();
    }

    if (!forceSynthetic && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      var statusEl = document.getElementById("cv-status-tag");
      if (statusEl) statusEl.textContent = "📷 Đang kết nối Webcam...";
      navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 360 }, audio: false })
        .then(function (stream) {
          cvState.stream = stream;
          cvState.video = ensureHiddenVideo();
          cvState.video.srcObject = stream;
          return cvState.video.play();
        })
        .then(function () {
          cvState.useSynthetic = false;
          cvState.running = true;
          if (cvState.mode === "hand-math") startMathRound(performance.now());
          updateCVStatusTag();
          loopCV();
        })
        .catch(function () {
          cvState.useSynthetic = true;
          cvState.running = true;
          cvState.mathRoundActive = false;
          updateCVStatusTag();
          loopCV();
        });
    } else {
      cvState.useSynthetic = true;
      cvState.running = true;
      cvState.mathRoundActive = false;
      updateCVStatusTag();
      loopCV();
    }
  }

  function drawSyntheticFrame(ctx, w, h, t) {
    var grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#071529");
    grad.addColorStop(1, "#0f294a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(0, 212, 255, 0.2)";
    ctx.lineWidth = 1;
    for (var gx = 0; gx < w; gx += 40) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
    }
    for (var gy = 0; gy < h; gy += 40) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
    }

    if (cvState.mode === "hand-math" || cvState.mode === "air-draw") return;

    var cx = w * 0.5 + Math.sin(t * 1.4) * (w * 0.28);
    var cy = h * 0.5 + Math.cos(t * 2.1) * (h * 0.22);
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(cx - 10, cy - 10, 12, 0, Math.PI * 2); ctx.fill();

    var cx2 = w * 0.5 + Math.cos(t * 1.8) * (w * 0.25);
    var cy2 = h * 0.5 + Math.sin(t * 1.2) * (h * 0.24);
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath(); ctx.arc(cx2, cy2, 22, 0, Math.PI * 2); ctx.fill();
  }

  function detectHandsFrame(nowMs) {
    if (cvState.useSynthetic) {
      return { simulated: true, loading: false, hands: null };
    }
    if (!cvState.landmarker) {
      return { simulated: false, loading: true, hands: [] };
    }
    if (cvState.video && cvState.video.readyState >= 2 && cvState.video.videoWidth > 0) {
      if (cvState.video.currentTime !== cvState.lastVideoTime) {
        cvState.lastVideoTime = cvState.video.currentTime;
        var ts = Math.max(Math.round(nowMs), cvState.lastDetectMs + 1);
        cvState.lastDetectMs = ts;
        try {
          var res = cvState.landmarker.detectForVideo(cvState.video, ts);
          cvState.lastHands = (res && res.landmarks) ? res.landmarks : [];
          if (cvState.detectError) {
            cvState.detectError = "";
            updateCVStatusTag();
          }
        } catch (e) {
          cvState.detectError = (e && e.message) ? e.message : "detectForVideo error";
          updateCVStatusTag();
        }
      }
      return { simulated: false, loading: false, hands: cvState.lastHands };
    }
    return { simulated: false, loading: false, hands: [] };
  }

  function loopCV() {
    if (!cvState.running) return;
    var canvas = document.getElementById("cv-canvas");
    if (!canvas) { stopCV(); return; }
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    var w = canvas.width;
    var h = canvas.height;
    var nowMs = performance.now();

    if (!cvState.trailLayer) {
      cvState.trailLayer = document.createElement("canvas");
      cvState.trailLayer.width = w;
      cvState.trailLayer.height = h;
    }
    if (!cvState.drawLayer) {
      cvState.drawLayer = document.createElement("canvas");
      cvState.drawLayer.width = w;
      cvState.drawLayer.height = h;
    }

    if (!cvState.useSynthetic && cvState.video && cvState.video.readyState >= 2) {
      ctx.save();
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(cvState.video, 0, 0, w, h);
      ctx.restore();
    } else {
      cvState.simT += 0.035;
      drawSyntheticFrame(ctx, w, h, cvState.simT);
    }

    if (cvState.mode === "hand-math") {
      var challenge = MATH_CHALLENGES[cvState.mathIdx % MATH_CHALLENGES.length];
      var detM = detectHandsFrame(nowMs);
      var totalFingers = 0;

      if (detM.simulated) {
        var simCount = (Math.floor(cvState.simT * 0.45) % 5) + 1;
        var simLm = buildSyntheticHandLandmarks(simCount, cvState.simT);
        drawHandSkeleton(ctx, simLm, w, h, false);
        totalFingers = simCount;
      } else {
        for (var hi = 0; hi < detM.hands.length; hi++) {
          drawHandSkeleton(ctx, detM.hands[hi], w, h, true);
          totalFingers += countRaisedFingers(detM.hands[hi]).total;
        }
        if (!detM.loading && detM.hands.length === 0 && !cvState.mathRoundOver) {
          ctx.fillStyle = "rgba(0, 25, 51, 0.72)";
          ctx.fillRect(w / 2 - 175, 48, 350, 32);
          ctx.fillStyle = "#bae6fd";
          ctx.font = "bold 14px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("🖐️ Hãy giơ bàn tay rõ trước Webcam", w / 2, 64);
        }
      }
      cvState.lastDetectedFingers = totalFingers;

      var roundRemain = cvState.mathRoundActive
        ? Math.max(0, (cvState.mathRoundEndMs - nowMs) / 1000)
        : cvState.mathDurationSec;
      var qRemain = cvState.mathRoundActive
        ? Math.max(0, cvState.mathPerQSec - (nowMs - cvState.mathQStartMs) / 1000)
        : cvState.mathPerQSec;

      if (cvState.mathRoundActive && !cvState.mathRoundOver) {
        if (roundRemain <= 0) {
          cvState.mathRoundActive = false;
          cvState.mathRoundOver = true;
          cvState.mathHoldStart = 0;
          playBeep(523, 0.25);
        } else if (qRemain <= 0) {
          cvState.mathCombo = 0;
          cvState.mathFeedbackText = "⏰ Hết giờ câu! Đáp án đúng: " + challenge.ans;
          cvState.mathFeedbackColor = "#ef4444";
          cvState.mathFlashUntil = nowMs + 850;
          playBeep(220, 0.18);
          nextMathQuestion(nowMs);
          challenge = MATH_CHALLENGES[cvState.mathIdx % MATH_CHALLENGES.length];
          qRemain = cvState.mathPerQSec;
        }
      }

      if (cvState.mathRoundOver) {
        ctx.fillStyle = "rgba(0, 18, 42, 0.90)";
        ctx.fillRect(46, 52, w - 92, h - 84);
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 3;
        ctx.strokeRect(46, 52, w - 92, h - 84);

        var rankTitle = cvState.mathScore >= 70 ? "🏆 SIÊU TỐC AI" : (cvState.mathScore >= 35 ? "⚡ CAO THỦ TOÁN TAY" : "🌟 TÂN BINH TỐC ĐỘ");
        ctx.fillStyle = "#fde047";
        ctx.font = "bold 26px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🏁 HẾT GIỜ! " + rankTitle, w / 2, 92);

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 38px sans-serif";
        ctx.fillText("⭐ " + cvState.mathScore + " ĐIỂM", w / 2, 142);

        ctx.fillStyle = "#7dd3fc";
        ctx.font = "bold 17px sans-serif";
        ctx.fillText("✅ Trả lời đúng: " + cvState.mathCorrectCount + " câu  •  🔥 Combo tối đa: x" + cvState.mathMaxCombo, w / 2, 188);

        var okDetected = false;
        if (!detM.simulated && detM.hands.length > 0) {
          for (var oh = 0; oh < detM.hands.length; oh++) {
            if (isOkOrThumbsUp(detM.hands[oh])) {
              okDetected = true;
              break;
            }
          }
        }
        var okPct = 0;
        if (okDetected) {
          if (!cvState.mathOkHoldStart) cvState.mathOkHoldStart = nowMs;
          okPct = Math.min(1, (nowMs - cvState.mathOkHoldStart) / 600);
          if (okPct >= 1) {
            playBeep(880, 0.16);
            startMathRound(nowMs);
          }
        } else {
          cvState.mathOkHoldStart = 0;
        }

        ctx.fillStyle = "#fde68a";
        ctx.font = "bold 14.5px sans-serif";
        ctx.fillText("Giơ tay 👌 / 👍 trước Webcam hoặc bấm nút dưới để chơi tiếp!", w / 2, 228);

        // Nút CHƠI TIẾP ngay trong khung tổng kết
        ctx.save();
        fillRoundRect(ctx, MATH_REPLAY_BTN.x, MATH_REPLAY_BTN.y, MATH_REPLAY_BTN.w, MATH_REPLAY_BTN.h, 12);
        ctx.fillStyle = okPct > 0 ? "#059669" : "#10b981";
        ctx.shadowColor = "rgba(16, 185, 129, 0.5)";
        ctx.shadowBlur = 14;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
        ctx.restore();

        if (okPct > 0) {
          ctx.fillStyle = "#fde047";
          ctx.fillRect(MATH_REPLAY_BTN.x + 8, MATH_REPLAY_BTN.y + MATH_REPLAY_BTN.h - 7, (MATH_REPLAY_BTN.w - 16) * okPct, 4);
        }
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 17px sans-serif";
        ctx.fillText(okPct > 0 ? ("👌 Đang vào lượt mới... " + Math.round(okPct * 100) + "%") : "▶️ CHƠI TIẾP", w / 2, MATH_REPLAY_BTN.y + MATH_REPLAY_BTN.h / 2);

        if (!detM.simulated && detM.hands.length > 0) {
          for (var hi2 = 0; hi2 < detM.hands.length; hi2++) {
            drawHandSkeleton(ctx, detM.hands[hi2], w, h, true);
          }
        }
      } else {
        // Vẽ hộp bài toán phía dưới + thanh thời gian câu hỏi
        ctx.fillStyle = "rgba(0, 20, 45, 0.88)";
        ctx.fillRect(16, h - 98, w - 32, 82);
        ctx.strokeStyle = "#00d4ff";
        ctx.lineWidth = 2;
        ctx.strokeRect(16, h - 98, w - 32, 82);

        var qRatio = Math.max(0, Math.min(1, qRemain / cvState.mathPerQSec));
        var barColor = qRemain > 5 ? "#10b981" : (qRemain > 2.5 ? "#f59e0b" : "#ef4444");
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        ctx.fillRect(16, h - 98, w - 32, 6);
        ctx.fillStyle = barColor;
        ctx.fillRect(16, h - 98, (w - 32) * qRatio, 6);

        ctx.fillStyle = "#fde047";
        ctx.font = "bold 25px sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("Bài toán: " + challenge.q, 32, h - 55);

        ctx.fillStyle = barColor;
        ctx.font = "bold 16px sans-serif";
        ctx.textAlign = "center";
        var qLabel = cvState.mathRoundActive ? ("⏱️ Câu: " + Math.ceil(qRemain) + "s") : "⏸️ Sẵn sàng";
        ctx.fillText(qLabel + (cvState.mathCombo >= 2 ? " • 🔥 x" + cvState.mathCombo : ""), w / 2 + 40, h - 72);

        ctx.fillStyle = "#7dd3fc";
        ctx.font = "bold 20px sans-serif";
        ctx.textAlign = "right";
        ctx.fillText("AI đếm: " + totalFingers + " ngón", w - 32, h - 46);

        if (!detM.simulated && !detM.loading && cvState.mathRoundActive && totalFingers === challenge.ans) {
          if (!cvState.mathHoldStart) cvState.mathHoldStart = nowMs;
          var pct = Math.min(1, (nowMs - cvState.mathHoldStart) / 550);
          ctx.fillStyle = "#10b981";
          ctx.fillRect(16, h - 22, (w - 32) * pct, 6);
          if (pct >= 1) {
            var speedBonus = Math.ceil(qRemain / 2);
            cvState.mathCombo++;
            if (cvState.mathCombo > cvState.mathMaxCombo) cvState.mathMaxCombo = cvState.mathCombo;
            var comboBonus = cvState.mathCombo >= 3 ? 2 : 0;
            var pts = 10 + speedBonus + comboBonus;
            cvState.mathScore += pts;
            cvState.mathCorrectCount++;
            cvState.mathFeedbackText = "🎉 CHÍNH XÁC! +" + pts + "đ" + (cvState.mathCombo >= 2 ? " (🔥 Combo x" + cvState.mathCombo + ")" : "");
            cvState.mathFeedbackColor = "#10b981";
            cvState.mathFlashUntil = nowMs + 750;
            playBeep(880, 0.16);
            nextMathQuestion(nowMs);
          }
        } else {
          cvState.mathHoldStart = 0;
        }
      }

      if (nowMs < cvState.mathFlashUntil && cvState.mathFeedbackText) {
        ctx.fillStyle = cvState.mathFeedbackColor === "#ef4444" ? "rgba(239, 68, 68, 0.28)" : "rgba(16, 185, 129, 0.28)";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 28px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(cvState.mathFeedbackText, w / 2, h / 2 - 20);
      }

      var mScoreTag = document.getElementById("cv-score-tag");
      if (mScoreTag) {
        var timerStr = cvState.mathRoundOver ? "🏁 Hết giờ" : ("⏱️ " + Math.ceil(roundRemain) + "s");
        mScoreTag.textContent = timerStr + " • ⭐ " + cvState.mathScore + "đ" + (cvState.mathCombo >= 2 ? " • 🔥 x" + cvState.mathCombo : "");
      }
    } else if (cvState.mode === "air-draw") {
      var dCtx = cvState.drawLayer.getContext("2d");
      var detD = detectHandsFrame(nowMs);
      var gestureText = "✊ Cụp tay chọn màu • ☝️ 1 ngón vẽ • ✌️ 2 ngón nhấc bút";
      var hoveredId = null;
      var clearBtnPct = 0;
      var fistPt = null;

      if (detD.simulated) {
        var simLmD = buildSyntheticHandLandmarks(1, cvState.simT);
        drawHandSkeleton(ctx, simLmD, w, h, false);
        var sx = simLmD[8].x * w;
        var sy = simLmD[8].y * h;
        if (cvState.lastDrawPt && sy > 68) {
          dCtx.strokeStyle = cvState.drawColor;
          dCtx.lineWidth = 5;
          dCtx.lineCap = "round";
          dCtx.beginPath();
          dCtx.moveTo(cvState.lastDrawPt.x, cvState.lastDrawPt.y);
          dCtx.lineTo(sx, sy);
          dCtx.stroke();
        }
        cvState.lastDrawPt = sy > 68 ? { x: sx, y: sy } : null;
      } else if (detD.hands.length > 0) {
        var h0 = detD.hands[0];
        drawHandSkeleton(ctx, h0, w, h, true);
        var fg = countRaisedFingers(h0);
        var tipX = (1 - h0[8].x) * w;
        var tipY = h0[8].y * h;
        var isFist = !fg.index && !fg.middle && !fg.ring && !fg.pinky;

        if (isFist) {
          // Cụp hết ngón tay: di chuyển nắm đấm vào ô màu / nút xóa trên bảng vẽ
          cvState.lastDrawPt = null;
          cvState.clearHoldStart = 0;
          var fistX = (1 - (h0[5].x + h0[9].x + h0[13].x) / 3) * w;
          var fistY = ((h0[5].y + h0[9].y + h0[13].y) / 3) * h;
          fistPt = { x: fistX, y: fistY };

          var hitBtn = hitTestAirPalette(fistX, fistY, 8);
          if (hitBtn) {
            hoveredId = hitBtn.id;
            if (hitBtn.action === "clear") {
              if (!cvState.clearBtnHoldStart) cvState.clearBtnHoldStart = nowMs;
              clearBtnPct = Math.min(1, (nowMs - cvState.clearBtnHoldStart) / 350);
              gestureText = "✊ Giữ trên ô Xóa bảng (" + Math.round(clearBtnPct * 100) + "%)";
              if (clearBtnPct >= 1) {
                dCtx.clearRect(0, 0, w, h);
                cvState.clearBtnHoldStart = 0;
                clearBtnPct = 0;
                playBeep(420, 0.14);
                gestureText = "🧹 Đã xóa bảng! Giơ 1 ngón trỏ để vẽ tiếp";
              }
            } else {
              cvState.clearBtnHoldStart = 0;
              if (cvState.drawColor !== hitBtn.color) {
                cvState.drawColor = hitBtn.color;
                playBeep(680, 0.08);
              }
              gestureText = "✊ Đã chọn màu " + hitBtn.label + " — Giơ 1 ngón trỏ để vẽ!";
            }
          } else {
            cvState.clearBtnHoldStart = 0;
            gestureText = "✊ Đang cụp tay — Rê lên ô màu phía trên để đổi màu!";
          }
        } else if (fg.index && !fg.middle) {
          cvState.clearHoldStart = 0;
          cvState.clearBtnHoldStart = 0;
          gestureText = "✍️ Đang vẽ bằng ngón trỏ";
          if (tipY > 68) {
            if (cvState.lastDrawPt) {
              dCtx.strokeStyle = cvState.drawColor;
              dCtx.lineWidth = 6;
              dCtx.lineCap = "round";
              dCtx.beginPath();
              dCtx.moveTo(cvState.lastDrawPt.x, cvState.lastDrawPt.y);
              dCtx.lineTo(tipX, tipY);
              dCtx.stroke();
            }
            cvState.lastDrawPt = { x: tipX, y: tipY };
          } else {
            cvState.lastDrawPt = null;
          }
          ctx.fillStyle = cvState.drawColor;
          ctx.beginPath(); ctx.arc(tipX, tipY, 8, 0, Math.PI * 2); ctx.fill();
        } else if (fg.total >= 5) {
          cvState.lastDrawPt = null;
          cvState.clearBtnHoldStart = 0;
          if (!cvState.clearHoldStart) cvState.clearHoldStart = nowMs;
          var clrPct = Math.min(1, (nowMs - cvState.clearHoldStart) / 800);
          gestureText = "🖐️ Giữ 5 ngón để xóa bảng (" + Math.round(clrPct * 100) + "%)";
          if (clrPct >= 1) {
            dCtx.clearRect(0, 0, w, h);
            cvState.clearHoldStart = 0;
            playBeep(440, 0.12);
          }
        } else {
          cvState.lastDrawPt = null;
          cvState.clearHoldStart = 0;
          cvState.clearBtnHoldStart = 0;
          if (fg.index && fg.middle) {
            gestureText = "✌️ Đang nhấc bút (Di chuyển tự do)";
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(tipX, tipY, 9, 0, Math.PI * 2); ctx.stroke();
          } else {
            gestureText = "☝️ Giơ 1 ngón trỏ để vẽ • ✊ Cụp tay để chọn màu";
          }
        }
      } else {
        cvState.lastDrawPt = null;
        cvState.clearHoldStart = 0;
        cvState.clearBtnHoldStart = 0;
        if (!detD.loading) gestureText = "🖐️ Hãy giơ bàn tay rõ trước Webcam";
      }

      ctx.drawImage(cvState.drawLayer, 0, 0);
      drawAirPalette(ctx, hoveredId, clearBtnPct);

      if (fistPt) {
        ctx.save();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.fillStyle = cvState.drawColor;
        ctx.shadowColor = cvState.drawColor;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(fistPt.x, fistPt.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      var aTag = document.getElementById("cv-score-tag");
      if (aTag) aTag.textContent = gestureText;
    } else {
      // 4 chế độ Computer Vision xử lý ảnh trực tiếp (không cần model ngoài)
      var img = ctx.getImageData(0, 0, w, h);
      var data = img.data;
      var n = w * h;
      var gray = new Uint8Array(n);
      for (var i = 0; i < n; i++) {
        var idx = i * 4;
        gray[i] = (data[idx] * 77 + data[idx + 1] * 150 + data[idx + 2] * 29) >> 8;
      }

      var motionGridW = 32;
      var motionGridH = 18;
      var motionCells = new Uint8Array(motionGridW * motionGridH);
      var cellW = w / motionGridW;
      var cellH = h / motionGridH;

      if (cvState.prevGray) {
        for (var gy = 0; gy < motionGridH; gy++) {
          for (var gx = 0; gx < motionGridW; gx++) {
            var sx = Math.floor((gx + 0.5) * cellW);
            var sy = Math.floor((gy + 0.5) * cellH);
            var pIdx = sy * w + sx;
            if (Math.abs(gray[pIdx] - cvState.prevGray[pIdx]) > 28) {
              motionCells[gy * motionGridW + gx] = 1;
            }
          }
        }
      }

      if (cvState.mode === "matrix") {
        ctx.fillStyle = "#030b17";
        ctx.fillRect(0, 0, w, h);
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "center";
        var stepX = 12, stepY = 13;
        for (var y = 8; y < h; y += stepY) {
          for (var x = 6; x < w; x += stepX) {
            var lum = gray[y * w + x];
            if (lum > 35) {
              var bit = ((x + y + Math.floor(lum / 20)) % 2 === 0) ? "1" : "0";
              var alpha = Math.min(1, lum / 220);
              ctx.fillStyle = lum > 165 ? "rgba(186, 230, 253, " + alpha + ")" : "rgba(0, 212, 255, " + alpha + ")";
              ctx.fillText(bit, x, y);
            }
          }
        }
      } else if (cvState.mode === "edges") {
        var out = ctx.createImageData(w, h);
        var od = out.data;
        for (var y = 1; y < h - 1; y++) {
          for (var x = 1; x < w - 1; x++) {
            var p = y * w + x;
            var gxVal = -gray[p - w - 1] + gray[p - w + 1] - 2 * gray[p - 1] + 2 * gray[p + 1] - gray[p + w - 1] + gray[p + w + 1];
            var gyVal = -gray[p - w - 1] - 2 * gray[p - w] - gray[p - w + 1] + gray[p + w - 1] + 2 * gray[p + w] + gray[p + w + 1];
            var mag = Math.min(255, Math.abs(gxVal) + Math.abs(gyVal));
            var oIdx = p * 4;
            od[oIdx] = mag > 65 ? 0 : 4;
            od[oIdx + 1] = mag > 65 ? mag : 16;
            od[oIdx + 2] = mag > 65 ? 255 : 38;
            od[oIdx + 3] = 255;
          }
        }
        ctx.putImageData(out, 0, 0);
      } else if (cvState.mode === "trail") {
        var tCtx = cvState.trailLayer.getContext("2d");
        tCtx.fillStyle = "rgba(0, 0, 0, 0.08)";
        tCtx.fillRect(0, 0, w, h);
        for (var gy = 0; gy < motionGridH; gy++) {
          for (var gx = 0; gx < motionGridW; gx++) {
            if (motionCells[gy * motionGridW + gx]) {
              tCtx.fillStyle = "#00d4ff";
              tCtx.beginPath();
              tCtx.arc((gx + 0.5) * cellW, (gy + 0.5) * cellH, 10, 0, Math.PI * 2);
              tCtx.fill();
            }
          }
        }
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = "#020617";
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
        ctx.drawImage(cvState.trailLayer, 0, 0);
      } else {
        if (cvState.bubbles.length < 7 && Math.random() < 0.06) {
          cvState.bubbles.push(spawnBubble(w, h));
        }
        for (var b = cvState.bubbles.length - 1; b >= 0; b--) {
          var bb = cvState.bubbles[b];
          bb.y -= bb.vy;
          bb.x += bb.vx;
          if (bb.x < bb.r || bb.x > w - bb.r) bb.vx *= -1;

          var gx = Math.max(0, Math.min(motionGridW - 1, Math.floor(bb.x / cellW)));
          var gy = Math.max(0, Math.min(motionGridH - 1, Math.floor(bb.y / cellH)));
          var hit = false;
          for (var dy = -1; dy <= 1 && !hit; dy++) {
            for (var dx = -1; dx <= 1; dx++) {
              var nx = gx + dx, ny = gy + dy;
              if (nx >= 0 && nx < motionGridW && ny >= 0 && ny < motionGridH && motionCells[ny * motionGridW + nx]) {
                hit = true;
                break;
              }
            }
          }
          if (hit) {
            cvState.score += 10;
            ctx.fillStyle = "rgba(16, 185, 129, 0.7)";
            ctx.beginPath();
            ctx.arc(bb.x, bb.y, bb.r * 1.4, 0, Math.PI * 2);
            ctx.fill();
            cvState.bubbles.splice(b, 1);
            continue;
          }
          if (bb.y < -40) {
            cvState.bubbles.splice(b, 1);
            continue;
          }
          ctx.fillStyle = "rgba(0, 34, 68, 0.78)";
          ctx.strokeStyle = bb.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(bb.x, bb.y, bb.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 14px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(bb.label, bb.x, bb.y);
        }
        var scoreTag = document.getElementById("cv-score-tag");
        if (scoreTag) scoreTag.textContent = "⭐ Điểm AR: " + cvState.score;
      }

      cvState.prevGray = gray;
    }

    cvState.frameCount++;
    if (!cvState.lastTs) cvState.lastTs = nowMs;
    if (nowMs - cvState.lastTs >= 600) {
      cvState.fps = Math.round((cvState.frameCount * 1000) / (nowMs - cvState.lastTs));
      cvState.frameCount = 0;
      cvState.lastTs = nowMs;
      var fpsTag = document.getElementById("cv-fps-tag");
      if (fpsTag) fpsTag.textContent = cvState.fps + " FPS • " + w + "x" + h;
    }
    cvState.rafId = requestAnimationFrame(loopCV);
  }

  function hitTestAirPalette(x, y, pad) {
    var p = pad || 0;
    for (var i = 0; i < AIR_PALETTE_BUTTONS.length; i++) {
      var b = AIR_PALETTE_BUTTONS[i];
      if (x >= b.x - p && x <= b.x + b.w + p && y >= b.y - p && y <= b.y + b.h + p) {
        return b;
      }
    }
    return null;
  }

  function fillRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawAirPalette(ctx, hoveredId, clearPct) {
    for (var i = 0; i < AIR_PALETTE_BUTTONS.length; i++) {
      var b = AIR_PALETTE_BUTTONS[i];
      var isSelected = !b.action && cvState.drawColor === b.color;
      var isHovered = hoveredId === b.id;
      var lit = isSelected || isHovered;

      ctx.save();
      fillRoundRect(ctx, b.x, b.y, b.w, b.h, 11);
      if (lit) {
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 18;
        ctx.fillStyle = b.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
      } else {
        ctx.fillStyle = "rgba(0, 18, 40, 0.78)";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = b.color;
        ctx.stroke();
      }
      ctx.restore();

      if (b.action === "clear") {
        if (clearPct > 0) {
          ctx.fillStyle = "#fde047";
          ctx.fillRect(b.x + 6, b.y + b.h - 6, (b.w - 12) * clearPct, 4);
        }
        ctx.fillStyle = lit ? "#ffffff" : "#fecaca";
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🧹 " + b.label, b.x + b.w / 2, b.y + b.h / 2);
      } else {
        ctx.fillStyle = lit ? "#001933" : b.color;
        ctx.beginPath();
        ctx.arc(b.x + 19, b.y + b.h / 2, 7.5, 0, Math.PI * 2);
        ctx.fill();
        if (lit) {
          ctx.strokeStyle = "#001933";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        ctx.fillStyle = lit ? "#001933" : "#ffffff";
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(b.label, b.x + 33, b.y + b.h / 2);
      }
    }
  }

  function renderCVDemo(stage) {
    var mathControls =
      '<div id="hand-math-controls" style="display:' + (cvState.mode === "hand-math" ? "flex" : "none") + ';gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:10px;padding:8px 12px;border-radius:10px;background:#f8fafc;border:1px solid #dbe4f0;">' +
        '<span style="font-size:0.86rem;font-weight:700;color:#002b55;">⏱️ Trả lời nhanh 10s/câu để nhận thưởng tốc độ &amp; Combo!</span>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
          '<span style="font-size:0.82rem;font-weight:700;color:#475569;">Thời lượng:</span>' +
          [30, 45, 60].map(function (sec) {
            return '<button type="button" class="btn btn-sm ' + (cvState.mathDurationSec === sec ? "btn-cyan" : "btn-outline") + '" data-math-dur="' + sec + '">' + sec + 's</button>';
          }).join("") +
          '<button type="button" id="hand-math-start" class="btn btn-sm btn-emerald">▶️ Bắt đầu / Chơi lại</button>' +
          '<button type="button" id="hand-math-next" class="btn btn-sm btn-outline">🔄 Đổi câu</button>' +
        '</div>' +
      '</div>';

    var drawControls =
      '<div id="air-draw-controls" style="display:' + (cvState.mode === "air-draw" ? "flex" : "none") + ';gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:10px;padding:8px 12px;border-radius:10px;background:#f0f9ff;border:1px solid #bae6fd;">' +
        '<span style="font-size:0.88rem;font-weight:700;color:#002b55;">✊ Cụp hết ngón tay di chuyển lên các ô màu ngay trong bảng vẽ để đổi màu / xóa bảng • ☝️ Giơ 1 ngón trỏ để vẽ tiếp!</span>' +
      '</div>';

    var protocolWarn =
      '<div id="cv-protocol-warn" style="display:none;margin-bottom:10px;padding:12px 14px;border-radius:12px;background:#fef3c7;border:1.5px solid #f59e0b;color:#92400e;font-weight:700;font-size:0.9rem;">' +
        '⚠️ Thầy/Cô đang mở trực tiếp file <code>index.html</code> (<code>file://</code>) nên trình duyệt chặn Webcam &amp; mô hình AI MediaPipe. Hãy đóng tab này và nhấp đúp file <code>chay_web_stem.bat</code> để chạy tại <code>http://127.0.0.1:8080</code>!' +
      '</div>';

    stage.innerHTML =
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">' +
        '<div>' +
          '<h3 style="margin:0;color:#002b55;">👁️ Phòng Lab Thị giác Máy tính & AI Nhận diện Ngón tay</h3>' +
          '<p style="margin:4px 0 0;font-size:0.9rem;color:#475569;">Tích hợp mô hình AI MediaPipe 21 khớp bàn tay chạy <strong>100% offline</strong> — chỉ cần Webcam thường! Bấm <strong>📷 Bật Webcam</strong> để học sinh giơ tay làm Toán hoặc vẽ không khí.</p>' +
        '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" id="cv-btn-cam" class="btn btn-sm btn-primary">📷 Bật Webcam</button>' +
          '<button type="button" id="cv-btn-sim" class="btn btn-sm btn-outline">🤖 Chế độ Mô phỏng</button>' +
        '</div>' +
      '</div>' +
      '<div class="cv-mode-bar">' +
        '<button type="button" class="btn btn-sm ' + (cvState.mode === "hand-math" ? "btn-cyan" : "btn-outline") + '" data-cv-mode="hand-math">🖐️ AI Đếm ngón tay làm Toán</button>' +
        '<button type="button" class="btn btn-sm ' + (cvState.mode === "air-draw" ? "btn-cyan" : "btn-outline") + '" data-cv-mode="air-draw">✍️ Vẽ không khí bằng Ngón trỏ</button>' +
        '<button type="button" class="btn btn-sm ' + (cvState.mode === "bubbles" ? "btn-cyan" : "btn-outline") + '" data-cv-mode="bubbles">🫧 AR Đập bong bóng</button>' +
        '<button type="button" class="btn btn-sm ' + (cvState.mode === "matrix" ? "btn-cyan" : "btn-outline") + '" data-cv-mode="matrix">🟩 Ma trận Nhị phân 0-1</button>' +
        '<button type="button" class="btn btn-sm ' + (cvState.mode === "edges" ? "btn-cyan" : "btn-outline") + '" data-cv-mode="edges">⚡ AI Tách biên Sobel</button>' +
        '<button type="button" class="btn btn-sm ' + (cvState.mode === "trail" ? "btn-cyan" : "btn-outline") + '" data-cv-mode="trail">✨ Vẽ ánh sáng Neon</button>' +
      '</div>' +
      protocolWarn +
      mathControls +
      drawControls +
      '<div class="cv-shell">' +
        '<div class="cv-hud">' +
          '<span id="cv-status-tag" class="hud-tag hud-status">Sẵn sàng</span>' +
          '<div class="cv-hud-meta">' +
            '<span id="cv-score-tag" class="hud-tag">⭐ Điểm Toán Tay: 0</span>' +
            '<span id="cv-fps-tag" class="hud-tag hud-fps">-- FPS</span>' +
          '</div>' +
        '</div>' +
        '<div class="cv-stage">' +
          '<canvas id="cv-canvas" width="640" height="360"></canvas>' +
        '</div>' +
      '</div>' +
      '<div style="margin-top:12px;padding:12px;border-radius:12px;background:#f0f9ff;border:1px solid #bae6fd;font-size:0.88rem;color:#0c4a6e;">' +
        '<strong>💡 Kiến thức KHMT:</strong> Mô hình AI <em>HandLandmarker</em> dự đoán tọa độ 3D của <strong>21 khớp xương bàn tay</strong> theo thời gian thực ngay trên trình duyệt, từ đó suy ra số ngón tay đang giơ hoặc vị trí đầu ngón trỏ để điều khiển ứng dụng không chạm.' +
      '</div>';

    stage.querySelectorAll("[data-cv-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        cvState.mode = btn.getAttribute("data-cv-mode");
        stage.querySelectorAll("[data-cv-mode]").forEach(function (b) {
          b.className = "btn btn-sm " + (b.getAttribute("data-cv-mode") === cvState.mode ? "btn-cyan" : "btn-outline");
        });
        var mc = document.getElementById("hand-math-controls");
        if (mc) mc.style.display = cvState.mode === "hand-math" ? "flex" : "none";
        var dc = document.getElementById("air-draw-controls");
        if (dc) dc.style.display = cvState.mode === "air-draw" ? "flex" : "none";
        if (!cvState.useSynthetic && (cvState.mode === "hand-math" || cvState.mode === "air-draw")) {
          loadHandLandmarker();
        }
        updateCVStatusTag();
        var sc = document.getElementById("cv-score-tag");
        if (sc) {
          if (cvState.mode === "hand-math") sc.textContent = "⏱️ " + cvState.mathDurationSec + "s • ⭐ " + cvState.mathScore + "đ";
          else if (cvState.mode === "bubbles") sc.textContent = "⭐ Điểm AR: " + cvState.score;
          else if (cvState.mode === "air-draw") sc.textContent = "✊ Cụp tay chọn màu • ☝️ 1 ngón vẽ";
          else sc.textContent = "Real-time Filter";
        }
      });
    });

    stage.querySelectorAll("[data-math-dur]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        cvState.mathDurationSec = parseInt(btn.getAttribute("data-math-dur"), 10);
        stage.querySelectorAll("[data-math-dur]").forEach(function (b) {
          b.className = "btn btn-sm " + (parseInt(b.getAttribute("data-math-dur"), 10) === cvState.mathDurationSec ? "btn-cyan" : "btn-outline");
        });
        startMathRound(performance.now());
      });
    });

    var startMathBtn = document.getElementById("hand-math-start");
    if (startMathBtn) {
      startMathBtn.addEventListener("click", function () {
        startMathRound(performance.now());
      });
    }

    var nextMathBtn = document.getElementById("hand-math-next");
    if (nextMathBtn) {
      nextMathBtn.addEventListener("click", function () {
        nextMathQuestion(performance.now());
      });
    }

    var canvasEl = document.getElementById("cv-canvas");
    if (canvasEl) {
      canvasEl.addEventListener("click", function (ev) {
        var rect = canvasEl.getBoundingClientRect();
        var cx = (ev.clientX - rect.left) * (canvasEl.width / rect.width);
        var cy = (ev.clientY - rect.top) * (canvasEl.height / rect.height);
        if (cvState.mode === "hand-math" && cvState.mathRoundOver) {
          if (cx >= MATH_REPLAY_BTN.x && cx <= MATH_REPLAY_BTN.x + MATH_REPLAY_BTN.w &&
              cy >= MATH_REPLAY_BTN.y && cy <= MATH_REPLAY_BTN.y + MATH_REPLAY_BTN.h) {
            playBeep(780, 0.12);
            startMathRound(performance.now());
          }
          return;
        }
        if (cvState.mode !== "air-draw") return;
        var btn = hitTestAirPalette(cx, cy, 2);
        if (!btn) return;
        if (btn.action === "clear") {
          if (cvState.drawLayer) {
            cvState.drawLayer.getContext("2d").clearRect(0, 0, cvState.drawLayer.width, cvState.drawLayer.height);
          }
          playBeep(420, 0.12);
        } else {
          cvState.drawColor = btn.color;
          playBeep(680, 0.08);
        }
      });
    }

    document.getElementById("cv-btn-cam").addEventListener("click", function () { startCV(false); });
    document.getElementById("cv-btn-sim").addEventListener("click", function () { startCV(true); });
    startCV(true); // Khởi chạy mô phỏng mượt ngay khi mở tab, nhấn "Bật Webcam" để dùng camera thật
  }

  // ==================== DEMO 2: TRỰC QUAN HÓA TÌM ĐƯỜNG BFS / DIJKSTRA / A* ====================
  var ROWS = 13, COLS = 21;
  var pfState = {
    grid: [],
    start: [6, 2],
    end: [6, 18],
    drawing: false,
    drawMode: 1, // 1=wall, 0=erase
    animTimers: [],
    algo: "astar"
  };

  function resetPfGrid(withMaze) {
    clearPfTimers();
    pfState.grid = [];
    for (var r = 0; r < ROWS; r++) {
      var row = [];
      for (var c = 0; c < COLS; c++) row.push(0);
      pfState.grid.push(row);
    }
    if (withMaze) {
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          if ((r === pfState.start[0] && c === pfState.start[1]) || (r === pfState.end[0] && c === pfState.end[1])) continue;
          if (Math.random() < 0.28) pfState.grid[r][c] = 1;
        }
      }
    }
  }

  function clearPfTimers() {
    pfState.animTimers.forEach(function (id) { clearTimeout(id); });
    pfState.animTimers = [];
  }

  function runSearch(algo) {
    var s = pfState.start, e = pfState.end;
    var key = function (r, c) { return r + "," + c; };
    var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    var visitedOrder = [];
    var parent = {};
    var dist = {};
    var closed = {};
    var open = [{ r: s[0], c: s[1], g: 0, f: 0 }];
    dist[key(s[0], s[1])] = 0;
    var found = false;

    while (open.length > 0) {
      if (algo === "astar" || algo === "dijkstra") {
        open.sort(function (a, b) { return a.f - b.f; });
      }
      var cur = open.shift();
      var k = key(cur.r, cur.c);
      if (closed[k]) continue;
      closed[k] = true;
      visitedOrder.push([cur.r, cur.c]);
      if (cur.r === e[0] && cur.c === e[1]) {
        found = true;
        break;
      }
      for (var d = 0; d < 4; d++) {
        var nr = cur.r + dirs[d][0];
        var nc = cur.c + dirs[d][1];
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        if (pfState.grid[nr][nc] === 1) continue;
        var nk = key(nr, nc);
        if (closed[nk]) continue;
        var ng = cur.g + 1;
        if (dist[nk] === undefined || ng < dist[nk]) {
          dist[nk] = ng;
          parent[nk] = [cur.r, cur.c];
          var h = algo === "astar" ? (Math.abs(nr - e[0]) + Math.abs(nc - e[1])) : 0;
          open.push({ r: nr, c: nc, g: ng, f: ng + h });
        }
      }
    }

    var path = [];
    if (found) {
      var curr = [e[0], e[1]];
      while (curr) {
        path.unshift(curr);
        if (curr[0] === s[0] && curr[1] === s[1]) break;
        curr = parent[key(curr[0], curr[1])];
      }
    }
    return { visited: visitedOrder, path: path, found: found };
  }

  function drawGridDOM(containerId) {
    var wrap = document.getElementById(containerId);
    if (!wrap) return;
    wrap.style.gridTemplateColumns = "repeat(" + COLS + ", minmax(14px, 1fr))";
    var html = "";
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var cls = "path-cell";
        if (r === pfState.start[0] && c === pfState.start[1]) cls += " start";
        else if (r === pfState.end[0] && c === pfState.end[1]) cls += " end";
        else if (pfState.grid[r][c] === 1) cls += " wall";
        html += '<div class="' + cls + '" data-r="' + r + '" data-c="' + c + '"></div>';
      }
    }
    wrap.innerHTML = html;
  }

  function animateGrid(containerId, res, statsId, label) {
    var wrap = document.getElementById(containerId);
    if (!wrap) return;
    wrap.querySelectorAll(".path-cell").forEach(function (cell) {
      cell.classList.remove("visited", "path");
    });

    var delayStep = 10;
    res.visited.forEach(function (pos, i) {
      var tid = setTimeout(function () {
        var cell = wrap.querySelector('[data-r="' + pos[0] + '"][data-c="' + pos[1] + '"]');
        if (cell && !cell.classList.contains("start") && !cell.classList.contains("end")) {
          cell.classList.add("visited");
        }
      }, i * delayStep);
      pfState.animTimers.push(tid);
    });

    var base = res.visited.length * delayStep;
    res.path.forEach(function (pos, i) {
      var tid = setTimeout(function () {
        var cell = wrap.querySelector('[data-r="' + pos[0] + '"][data-c="' + pos[1] + '"]');
        if (cell && !cell.classList.contains("start") && !cell.classList.contains("end")) {
          cell.classList.remove("visited");
          cell.classList.add("path");
        }
      }, base + i * 24);
      pfState.animTimers.push(tid);
    });

    var stats = document.getElementById(statsId);
    if (stats) {
      stats.textContent = label + ": Đã duyệt " + res.visited.length + " ô | Đường ngắn nhất: " +
        (res.found ? (res.path.length - 1) + " bước" : "Bị chặn!");
    }
  }

  function renderPathDemo(stage) {
    if (!pfState.grid.length) resetPfGrid(true);
    stage.innerHTML =
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">' +
        '<div>' +
          '<h3 style="margin:0;color:#002b55;">🧭 Thuật toán AI Tìm đường (Google Maps & Robot Tự hành)</h3>' +
          '<p style="margin:4px 0 0;font-size:0.9rem;color:#475569;">Bấm/kéo trên ô trắng để vẽ tường cản (🟩 Xuất phát, 🟥 Đích). Sau đó chạy thử các thuật toán!</p>' +
        '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" id="pf-maze" class="btn btn-sm btn-outline">🧱 Tạo mê cung</button>' +
          '<button type="button" id="pf-clear" class="btn btn-sm btn-outline">🧹 Xóa tường</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">' +
        '<button type="button" id="pf-run-bfs" class="btn btn-sm btn-primary">🌊 Chạy BFS (Tìm loang)</button>' +
        '<button type="button" id="pf-run-dijk" class="btn btn-sm btn-primary">📐 Chạy Dijkstra</button>' +
        '<button type="button" id="pf-run-astar" class="btn btn-sm btn-emerald">🚀 Chạy A* (Thông minh)</button>' +
        '<button type="button" id="pf-race" class="btn btn-sm btn-gold">🏁 Đua BFS vs A*</button>' +
      '</div>' +
      '<div id="pf-single-wrap">' +
        '<div id="pf-stats" class="pill" style="margin-bottom:8px;">Sẵn sàng — Hãy bấm nút thuật toán phía trên</div>' +
        '<div class="path-grid-wrap"><div id="pf-grid" class="path-grid"></div></div>' +
      '</div>' +
      '<div id="pf-race-wrap" class="grid-2" style="display:none;margin-top:10px;">' +
        '<div><div id="pf-stats-bfs" class="pill" style="margin-bottom:6px;">BFS</div><div class="path-grid-wrap"><div id="pf-grid-bfs" class="path-grid"></div></div></div>' +
        '<div><div id="pf-stats-astar" class="pill pill-emerald" style="margin-bottom:6px;">A*</div><div class="path-grid-wrap"><div id="pf-grid-astar" class="path-grid"></div></div></div>' +
      '</div>';

    drawGridDOM("pf-grid");
    var gridEl = document.getElementById("pf-grid");
    gridEl.addEventListener("pointerdown", function (ev) {
      var cell = ev.target.closest(".path-cell");
      if (!cell) return;
      var r = parseInt(cell.getAttribute("data-r"), 10);
      var c = parseInt(cell.getAttribute("data-c"), 10);
      if ((r === pfState.start[0] && c === pfState.start[1]) || (r === pfState.end[0] && c === pfState.end[1])) return;
      pfState.drawing = true;
      pfState.drawMode = pfState.grid[r][c] ? 0 : 1;
      pfState.grid[r][c] = pfState.drawMode;
      cell.classList.toggle("wall", pfState.drawMode === 1);
    });
    gridEl.addEventListener("pointerover", function (ev) {
      if (!pfState.drawing) return;
      var cell = ev.target.closest(".path-cell");
      if (!cell) return;
      var r = parseInt(cell.getAttribute("data-r"), 10);
      var c = parseInt(cell.getAttribute("data-c"), 10);
      if ((r === pfState.start[0] && c === pfState.start[1]) || (r === pfState.end[0] && c === pfState.end[1])) return;
      pfState.grid[r][c] = pfState.drawMode;
      cell.classList.toggle("wall", pfState.drawMode === 1);
    });
    window.addEventListener("pointerup", function () { pfState.drawing = false; });

    function runSingle(algo, label) {
      document.getElementById("pf-single-wrap").style.display = "block";
      document.getElementById("pf-race-wrap").style.display = "none";
      clearPfTimers();
      drawGridDOM("pf-grid");
      animateGrid("pf-grid", runSearch(algo), "pf-stats", label);
    }

    document.getElementById("pf-run-bfs").addEventListener("click", function () { runSingle("bfs", "BFS"); });
    document.getElementById("pf-run-dijk").addEventListener("click", function () { runSingle("dijkstra", "Dijkstra"); });
    document.getElementById("pf-run-astar").addEventListener("click", function () { runSingle("astar", "A* Heuristic"); });
    document.getElementById("pf-race").addEventListener("click", function () {
      document.getElementById("pf-single-wrap").style.display = "none";
      document.getElementById("pf-race-wrap").style.display = "grid";
      clearPfTimers();
      drawGridDOM("pf-grid-bfs");
      drawGridDOM("pf-grid-astar");
      animateGrid("pf-grid-bfs", runSearch("bfs"), "pf-stats-bfs", "BFS (Tìm mù)");
      animateGrid("pf-grid-astar", runSearch("astar"), "pf-stats-astar", "A* (Có định hướng)");
    });
    document.getElementById("pf-maze").addEventListener("click", function () { resetPfGrid(true); renderPathDemo(stage); });
    document.getElementById("pf-clear").addEventListener("click", function () { resetPfGrid(false); renderPathDemo(stage); });
  }

  // ==================== KHỞI TẠO MODULE DEMOS ====================
  var currentDemo = "cv";

  function selectDemo(id) {
    currentDemo = id;
    if (id !== "cv") stopCV();
    document.querySelectorAll("[data-demo-tab]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-demo-tab") === id);
    });
    var stage = document.getElementById("demo-stage");
    if (!stage) return;
    if (id === "cv") renderCVDemo(stage);
    else if (id === "path") renderPathDemo(stage);
  }

  function initDemos() {
    document.querySelectorAll("[data-demo-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        selectDemo(btn.getAttribute("data-demo-tab"));
      });
    });
  }

  global.StemDemos = {
    init: initDemos,
    selectDemo: selectDemo,
    stopAll: stopCV,
    loadHandLandmarker: loadHandLandmarker,
    activateIfVisible: function () {
      var stage = document.getElementById("demo-stage");
      if (!stage || !stage.hasChildNodes() || (currentDemo === "cv" && !cvState.running)) {
        selectDemo(currentDemo || "cv");
      }
    }
  };
})(window);
