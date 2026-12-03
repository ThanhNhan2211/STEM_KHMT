/**
 * MODULE 1: GAME GIẢI MẬT MÃ (DÀNH CHO HỌC SINH THPT)
 * Thiết kế trực quan với hướng dẫn 3 bước rõ ràng, không cần đoán mò,
 * tích hợp trực tiếp Phiếu Thông tin Google Form "STEM - Cà Mau".
 */
(function (global) {
  "use strict";

  var LEADERBOARD_KEY = "stem_khmt_leaderboard_v1";
  var CAESAR_DECK_KEY = "stem_khmt_caesar_deck_v1";
  var caesarDeckMem = null;
  var soundEnabled = false;
  var audioCtx = null;

  function playTone(freq, duration, type) {
    if (!soundEnabled) return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (duration || 0.15));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + (duration || 0.15));
    } catch (e) {}
  }

  function playWinSound() {
    playTone(523.25, 0.12, "triangle");
    setTimeout(function () { playTone(659.25, 0.12, "triangle"); }, 110);
    setTimeout(function () { playTone(783.99, 0.16, "triangle"); }, 220);
    setTimeout(function () { playTone(1046.5, 0.28, "triangle"); }, 340);
  }

  function getLeaderboard() {
    try {
      var raw = localStorage.getItem(LEADERBOARD_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveScore(entry, options) {
    var list = getLeaderboard();
    list.push({
      timestamp: new Date().toLocaleString("vi-VN"),
      name: entry.name,
      school: entry.school || "THPT",
      lop: entry.lop || "",
      phone: entry.phone || "",
      game: entry.game,
      score: entry.score,
      badge: entry.badge
    });
    list.sort(function (a, b) { return b.score - a.score; });
    if (list.length > 50) list = list.slice(0, 50);
    try {
      localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(list));
    } catch (e) {}

    if (global.StemApp && global.StemApp.postWebhook) {
      global.StemApp.postWebhook({
        type: "game",
        timestamp: new Date().toLocaleString("vi-VN"),
        ho_ten: entry.name,
        truong_thpt: entry.school || "THPT",
        lop: entry.lop || "",
        so_dien_thoai: entry.phone || "",
        tro_choi: entry.game,
        diem: entry.score,
        huy_hieu: entry.badge
      });
    }
    if (global.StemApp && global.StemApp.saveLead && entry.phone && !(options && options.skipLead)) {
      global.StemApp.saveLead({
        ho_ten: entry.name,
        truong_thpt: entry.school || "THPT",
        lop: entry.lop || "",
        dia_chi: entry.school || "THPT",
        so_dien_thoai: entry.phone,
        nguon: "Mini-game (" + entry.game + ")",
        nganh_quan_tam: "Đạt " + entry.score + "đ • " + entry.badge
      }, {
        skipWebhook: true,
        skipGoogleForm: !!(options && options.skipGoogleForm)
      });
    }
    renderLeaderboard();
  }

  function renderLeaderboard() {
    var el = document.getElementById("game-leaderboard-list");
    if (!el) return;
    var list = getLeaderboard().slice(0, 10);
    if (!list.length) {
      el.innerHTML = '<li class="leaderboard-item" style="color:#64748b;justify-content:center;">Chưa có kỷ lục hôm nay. Hãy chơi Đố vui Có thưởng để ghi danh đầu tiên!</li>';
      return;
    }
    el.innerHTML = list.map(function (item, idx) {
      var rankCls = idx < 3 ? " rank-" + (idx + 1) : "";
      return '<li class="leaderboard-item">' +
        '<div style="display:flex;align-items:center;gap:9px;min-width:0;">' +
          '<span class="rank-badge' + rankCls + '">' + (idx + 1) + '</span>' +
          '<div style="min-width:0;">' +
            '<div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + escapeHtml(item.name) + '</div>' +
            '<div style="font-size:0.75rem;color:#64748b;">' + escapeHtml(item.school) + ' • ' + escapeHtml(item.game) + '</div>' +
          '</div>' +
        '</div>' +
        '<div style="text-align:right;flex-shrink:0;">' +
          '<div style="font-weight:800;color:#0072ce;">' + item.score + ' đ</div>' +
          '<div style="font-size:0.72rem;color:#b45309;">' + escapeHtml(item.badge) + '</div>' +
        '</div>' +
      '</li>';
    }).join("");
  }

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }

  // ==================== GAME 1: GIẢI MẬT MÃ DỊCH CHỮ (CAESAR) ====================
  var CAESAR_LEVELS = {
    easy: [
      { plain: "NTTU", hint: "🎓 Tên viết tắt ngôi trường tổ chức gian hàng hôm nay (4 chữ)" },
      { plain: "STEM", hint: "🚀 Chủ đề ngày hội khoa học – công nghệ hôm nay (4 chữ)" },
      { plain: "GAME", hint: "🎮 Trò chơi điện tử ai cũng thích (4 chữ)" },
      { plain: "WIFI", hint: "📶 Mạng không dây dùng để lướt TikTok mỗi ngày (4 chữ)" },
      { plain: "TOAN", hint: "📐 Môn học tính toán, giải phương trình ở trường (4 chữ không dấu)" },
      { plain: "AI", hint: "🤖 Trí tuệ nhân tạo trong tiếng Anh viết tắt là 2 chữ gì?" },
      { plain: "CODE", hint: "💻 Viết lệnh cho máy tính chạy gọi là viết ... (4 chữ)" },
      { plain: "CNTT", hint: "🏫 Viết tắt của Khoa Công nghệ Thông tin (4 chữ)" },
      { plain: "KHMT", hint: "✨ Tên viết tắt Bộ môn Khoa học Máy tính (4 chữ)" },
      { plain: "DATA", hint: "📊 Dữ liệu trong tiếng Anh gọi là gì? (4 chữ)" },
      { plain: "CHIP", hint: "🔌 Bộ vi xử lý nhỏ xíu bên trong điện thoại, máy tính (4 chữ)" },
      { plain: "APP", hint: "📱 Ứng dụng cài trên điện thoại gọi ngắn gọn là gì? (3 chữ)" },
      { plain: "WEB", hint: "🌐 Trang thông tin truy cập bằng trình duyệt trên Internet (3 chữ)" },
      { plain: "MANG", hint: "🔗 Kết nối các máy tính với nhau gọi là ... máy tính (4 chữ không dấu)" },
      { plain: "USB", hint: "💾 Chiếc thẻ cắm nhỏ dùng để chép file thuyết trình PowerPoint (3 chữ)" },
      { plain: "JAVA", hint: "☕ Ngôn ngữ lập trình nổi tiếng có biểu tượng tách cà phê (4 chữ)" },
      { plain: "BYTE", hint: "🧮 Đơn vị đo dung lượng bộ nhớ gồm 8 bit (4 chữ)" },
      { plain: "BUG", hint: "🐞 Lỗi phần mềm khiến chương trình chạy sai gọi vui là con bọ (3 chữ)" }
    ],
    fun: [
      { plain: "ROBOT", hint: "🦾 Người máy thông minh có thể cử động (5 chữ)" },
      { plain: "LAPTOP", hint: "💻 Máy tính xách tay gọn nhẹ (6 chữ)" },
      { plain: "PYTHON", hint: "🐍 Ngôn ngữ lập trình AI rất phổ biến mang tên loài trăn (6 chữ)" },
      { plain: "CLOUD", hint: "☁️ Điện toán đám mây lưu trữ dữ liệu trực tuyến (5 chữ)" },
      { plain: "CYBER", hint: "🛡️ Tiền tố tiếng Anh chỉ không gian mạng và an ninh mạng (5 chữ)" },
      { plain: "PIXEL", hint: "🖼️ Điểm ảnh nhỏ nhất tạo nên bức ảnh kỹ thuật số (5 chữ)" },
      { plain: "SERVER", hint: "🖥️ Máy chủ chạy 24/7 phục vụ hàng ngàn người dùng (6 chữ)" },
      { plain: "CODING", hint: "⌨️ Hoạt động lập trình, viết mã lệnh tạo ra phần mềm (6 chữ)" },
      { plain: "CAMERA", hint: "📷 Thiết bị thu hình ảnh cho AI nhận diện bàn tay và khuôn mặt (6 chữ)" },
      { plain: "GITHUB", hint: "🐙 Nền tảng lưu trữ mã nguồn nổi tiếng dành cho lập trình viên (6 chữ)" },
      { plain: "TIN HOC", hint: "🖥️ Tên môn học về máy tính ở trường cấp 3 (7 chữ không dấu)" },
      { plain: "MAY TINH", hint: "⌨️ Thiết bị công nghệ giúp xử lý thông tin nhanh (8 chữ không dấu)" },
      { plain: "AN NINH", hint: "🔒 Bảo vệ hệ thống trước tin tặc gọi là ... mạng (6 chữ không dấu)" },
      { plain: "TRI TUE", hint: "🧠 Cụm từ đầu trong \"... nhân tạo\" giúp máy suy nghĩ (6 chữ không dấu)" },
      { plain: "DU LIEU", hint: "🗄️ Thông tin đầu vào để máy tính xử lý và phân tích (6 chữ không dấu)" },
      { plain: "PHAN MEM", hint: "💿 Các chương trình, ứng dụng chạy trên máy tính (7 chữ không dấu)" },
      { plain: "MANG XA HOI", hint: "📲 Facebook, TikTok, Instagram đều là ... (9 chữ không dấu)" },
      { plain: "KHOA HOC", hint: "🔬 Cụm từ đầu trong tên Bộ môn \"... Máy tính\" (7 chữ không dấu)" }
    ]
  };

  var g1State = {
    level: "easy",  // easy (K=1..5) | fun (K=1..9)
    plain: "STEM",
    hint: "",
    shift: 3,
    slider: 0,
    roundNumber: 0,
    startTime: 0,
    timerId: null,
    solved: false,
    guideOpen: true,
    lastScore: 0,
    lastBadge: "",
    formSubmittedForRound: false
  };

  function shuffleArray(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function createEmptyDecks() {
    return {
      easy: { queue: [], lastPlain: "", lastShift: 0 },
      fun: { queue: [], lastPlain: "", lastShift: 0 }
    };
  }

  function loadCaesarDecks() {
    try {
      var raw = localStorage.getItem(CAESAR_DECK_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            easy: parsed.easy || { queue: [], lastPlain: "", lastShift: 0 },
            fun: parsed.fun || { queue: [], lastPlain: "", lastShift: 0 }
          };
        }
      }
    } catch (e) {}
    return caesarDeckMem ? JSON.parse(JSON.stringify(caesarDeckMem)) : createEmptyDecks();
  }

  function saveCaesarDecks(decks) {
    caesarDeckMem = decks;
    try {
      localStorage.setItem(CAESAR_DECK_KEY, JSON.stringify(decks));
    } catch (e) {}
  }

  function pickNextCaesarPuzzle(level) {
    var lvl = CAESAR_LEVELS[level] ? level : "easy";
    var pool = CAESAR_LEVELS[lvl];
    var maxK = lvl === "easy" ? 5 : 9;
    var decks = loadCaesarDecks();
    var deck = decks[lvl] || { queue: [], lastPlain: "", lastShift: 0 };

    // Lọc các index hợp lệ và không trùng trong hàng đợi còn lại
    var cleanQueue = [];
    var seen = {};
    if (Array.isArray(deck.queue)) {
      for (var i = 0; i < deck.queue.length; i++) {
        var idxVal = parseInt(deck.queue[i], 10);
        if (!isNaN(idxVal) && idxVal >= 0 && idxVal < pool.length && !seen[idxVal]) {
          seen[idxVal] = true;
          cleanQueue.push(idxVal);
        }
      }
    }

    if (cleanQueue.length === 0) {
      var allIdx = [];
      for (var k = 0; k < pool.length; k++) allIdx.push(k);
      cleanQueue = shuffleArray(allIdx);
      if (pool.length > 1 && deck.lastPlain && pool[cleanQueue[0]].plain === deck.lastPlain) {
        var swapPos = 1 + Math.floor(Math.random() * (cleanQueue.length - 1));
        var t = cleanQueue[0];
        cleanQueue[0] = cleanQueue[swapPos];
        cleanQueue[swapPos] = t;
      }
    }

    var pickedIdx = cleanQueue.shift();
    var picked = pool[pickedIdx];

    var shift = Math.floor(Math.random() * maxK) + 1;
    if (maxK > 1 && shift === deck.lastShift) {
      shift = (shift % maxK) + 1;
    }

    decks[lvl] = {
      queue: cleanQueue,
      lastPlain: picked.plain,
      lastShift: shift
    };
    saveCaesarDecks(decks);

    return {
      plain: picked.plain,
      hint: picked.hint,
      shift: shift,
      remaining: cleanQueue.length,
      total: pool.length
    };
  }

  function caesarShiftText(str, shift) {
    var s = ((shift % 26) + 26) % 26;
    return str.replace(/[A-Z]/g, function (ch) {
      return String.fromCharCode(((ch.charCodeAt(0) - 65 + s) % 26) + 65);
    });
  }

  function startGame1(level) {
    if (g1State.timerId) clearInterval(g1State.timerId);
    g1State.level = level || g1State.level;
    g1State.solved = false;
    g1State.lastScore = 0;
    g1State.lastBadge = "";
    g1State.formSubmittedForRound = false;
    g1State.roundNumber += 1;
    g1State.startTime = Date.now();

    var nextPuzzle = pickNextCaesarPuzzle(g1State.level);
    g1State.plain = nextPuzzle.plain;
    g1State.hint = nextPuzzle.hint;
    g1State.shift = nextPuzzle.shift;
    g1State.slider = 0;

    renderGame1();
    g1State.timerId = setInterval(function () {
      var el = document.getElementById("g1-timer");
      if (!el || g1State.solved) return;
      var sec = Math.floor((Date.now() - g1State.startTime) / 1000);
      el.textContent = sec + "s";
    }, 500);
  }

  function buildCipherVisualData(cipher, slider) {
    var cipherMap = {};
    var firstCipherChar = "";
    for (var k = 0; k < cipher.length; k++) {
      var ch = cipher.charAt(k);
      if (ch >= "A" && ch <= "Z") {
        cipherMap[ch] = true;
        if (!firstCipherChar) firstCipherChar = ch;
      }
    }

    var alphabetHtml = "";
    for (var i = 0; i < 26; i++) {
      var cChar = String.fromCharCode(65 + i);
      var pChar = String.fromCharCode(((i - slider + 26) % 26) + 65);
      var cls = "alpha-cell";
      if (cChar === firstCipherChar) {
        cls += " first-cipher";
      } else if (cipherMap[cChar]) {
        cls += " in-cipher";
      }
      alphabetHtml += '<div class="' + cls + '"><span>' + cChar + '</span><strong>' + pChar + '</strong></div>';
    }

    var firstDecodedChar = firstCipherChar ? caesarShiftText(firstCipherChar, -slider) : "";
    var trackerHtml = "";
    if (firstCipherChar) {
      if (slider === 0) {
        trackerHtml =
          '🔎 <strong>Theo dõi chữ cái ĐẦU TIÊN:</strong> ' +
          '<span style="color:#00d4ff;font-weight:900;font-family:var(--font-mono);">' + firstCipherChar + '</span> ' +
          '(chưa dịch — hãy bấm <strong>Tiến 1 bước ▶</strong> để đếm xem <strong>' + firstCipherChar + '</strong> lùi về chữ đầu của đáp án mất mấy bước!)';
      } else {
        trackerHtml =
          '🔎 <strong>Theo dõi chữ cái ĐẦU TIÊN:</strong> ' +
          '<span style="color:#00d4ff;font-weight:900;font-family:var(--font-mono);">' + firstCipherChar + '</span> ' +
          'dịch lùi <strong>' + slider + '</strong> bước ➔ ' +
          '<span style="color:#fde047;font-weight:900;font-family:var(--font-mono);font-size:1.05rem;">' + firstDecodedChar + '</span>';
      }
    }

    return {
      firstCipherChar: firstCipherChar,
      firstDecodedChar: firstDecodedChar,
      alphabetHtml: alphabetHtml,
      trackerHtml: trackerHtml
    };
  }

  function renderGame1HowToPlay() {
    var bodyHtml =
      '<div class="htp-example">💡 Ví dụ nhanh: Chữ <strong>S</strong> dịch tiến 2 bước thành <strong>U</strong> (S → T → U). Muốn giải mã chữ <strong>U</strong>, ta <strong>dịch lùi lại 2 bước</strong>: U → T → S!</div>' +
      '<ol class="htp-steps">' +
        '<li><strong>Bước 1 — Đọc Câu đố gợi ý:</strong> Đoán từ khóa cần tìm (VD: ngày hội khoa học 4 chữ → <code>STEM</code>).</li>' +
        '<li><strong>Bước 2 — Soi chữ ĐẦU TIÊN:</strong> Nhìn chữ cái đầu của mật thư (ô viền <span style="color:#0284c7;font-weight:800;">xanh cyan</span> ở bảng chữ cái) rồi đếm xem nó đứng sau chữ đầu của đáp án mấy bước.</li>' +
        '<li><strong>Bước 3 — Bấm nút dịch chuyển:</strong> Nhấn <strong>Tiến 1 bước ▶</strong> đúng số bước vừa đếm, thấy các <strong>ô phát sáng màu vàng</strong> ghép thành đúng từ khóa thì bấm <strong>✅ Chốt đáp án này!</strong></li>' +
      '</ol>';

    return '<div class="how-to-play-box">' +
      '<div class="how-to-play-header">' +
        '<span class="how-to-play-title">📖 Cách chơi (không cần đoán mò!)</span>' +
        '<button type="button" id="g1-toggle-guide" class="btn btn-sm btn-outline">' +
          (g1State.guideOpen ? "▲ Thu gọn" : "▼ Xem hướng dẫn") +
        '</button>' +
      '</div>' +
      '<div id="g1-guide-body" style="display:' + (g1State.guideOpen ? "block" : "none") + ';">' +
        bodyHtml +
      '</div>' +
    '</div>';
  }

  function syncGame1FormCard() {
    if (!global.StemApp || !global.StemApp.setGoogleFormCardState) return;
    if (g1State.solved && g1State.lastScore > 0) {
      global.StemApp.setGoogleFormCardState("g1-gf", {
        highlight: true,
        bannerHtml:
          '🏆 <strong>Chúc mừng! Em đạt ' + g1State.lastScore + ' điểm — Huy hiệu: ' + escapeHtml(g1State.lastBadge) + '.</strong> ' +
          'Điền thông tin bên dưới để gửi về Google Form <em>"STEM - Cà Mau"</em> &amp; ghi danh lên Bảng Vàng!',
        submitText: "🏆 Gửi thông tin & Ghi danh Bảng Vàng (+" + g1State.lastScore + "đ)"
      });
    } else {
      global.StemApp.setGoogleFormCardState("g1-gf", {
        highlight: false,
        bannerHtml: "",
        submitText: "🚀 Gửi thông tin tham gia & Quan tâm CNTT"
      });
    }
  }

  function renderGame1() {
    var stage = document.getElementById("game-stage");
    if (!stage) return;

    var maxK = g1State.level === "easy" ? 5 : 9;
    var cipher = caesarShiftText(g1State.plain, g1State.shift);
    var preview = caesarShiftText(cipher, -g1State.slider);
    var visual = buildCipherVisualData(cipher, g1State.slider);

    var topBar =
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
          '<span style="font-size:0.88rem;font-weight:700;color:#475569;">Độ khó:</span>' +
          '<button type="button" class="btn btn-sm ' + (g1State.level === "easy" ? "btn-cyan" : "btn-outline") + '" data-g1-lvl="easy">😊 Dễ (Dịch 1–5 bước)</button>' +
          '<button type="button" class="btn btn-sm ' + (g1State.level === "fun" ? "btn-cyan" : "btn-outline") + '" data-g1-lvl="fun">🔥 Vui thêm (Dịch 1–9 bước)</button>' +
        '</div>' +
        '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
          '<span class="pill">🎯 Vòng #' + g1State.roundNumber + '</span>' +
          '<span class="pill">⏱️ <span id="g1-timer">0s</span></span>' +
          '<button type="button" id="g1-new" class="btn btn-sm btn-outline">🔄 Câu khác</button>' +
        '</div>' +
      '</div>';

    stage.innerHTML = topBar +
      renderGame1HowToPlay() +
      '<div class="cipher-box">' +
        '<div style="background:rgba(251,191,36,0.18);border:1px solid #fbbf24;color:#fef08a;padding:10px 14px;border-radius:10px;font-weight:700;font-size:0.98rem;margin-bottom:12px;">' +
          '💬 Câu đố gợi ý: ' + escapeHtml(g1State.hint) +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;align-items:center;">' +
          '<div>' +
            '<div style="font-size:0.82rem;color:#94a3b8;">MẬT THƯ BỊ KHÓA:</div>' +
            '<div class="cipher-text">' + cipher + '</div>' +
          '</div>' +
          '<div>' +
            '<div style="font-size:0.82rem;color:#94a3b8;">KẾT QUẢ KHI DỊCH LÙI <strong id="caesar-k-val" style="color:#00d4ff;">' + g1State.slider + '</strong> BƯỚC:</div>' +
            '<div id="caesar-preview" class="decoded-preview">' + preview + '</div>' +
          '</div>' +
        '</div>' +
        '<div id="caesar-step-tracker" class="cipher-step-tracker">' + visual.trackerHtml + '</div>' +
        '<div class="caesar-controls">' +
          '<button type="button" id="caesar-dec" class="btn btn-sm btn-outline">◀ Lùi 1 bước</button>' +
          '<input id="caesar-slider" class="caesar-slider-input" type="range" min="0" max="' + maxK + '" value="' + g1State.slider + '">' +
          '<button type="button" id="caesar-inc" class="btn btn-sm btn-outline">Tiến 1 bước ▶</button>' +
        '</div>' +
        '<div style="font-size:0.8rem;color:#94a3b8;margin-top:10px;">Bảng đối chiếu chữ cái (trên: chữ bị khóa → dưới: chữ thật; <span style="color:#00d4ff;">viền xanh = chữ đầu mật thư</span>, <span style="color:#fde047;">viền vàng = các chữ có trong mật thư</span>):</div>' +
        '<div class="alphabet-strip" id="caesar-strip">' + visual.alphabetHtml + '</div>' +
      '</div>' +
      '<div class="g1-submit-row">' +
        '<span style="font-size:0.88rem;color:#475569;">👉 Bấm nút <strong>Tiến 1 bước ▶</strong> theo số bước vừa đếm rồi bấm Chốt đáp án!</span>' +
        '<button type="button" id="g1-submit" class="btn btn-emerald">✅ Chốt đáp án này!</button>' +
      '</div>' +
      '<div id="g1-result"></div>' +
      '<div id="g1-form-host"></div>';

    var formHost = document.getElementById("g1-form-host");
    if (formHost && global.StemApp && global.StemApp.mountGoogleFormCard) {
      global.StemApp.mountGoogleFormCard(formHost, {
        idPrefix: "g1-gf",
        title: "📝 Phiếu Tham gia Đố vui Có thưởng & Quan tâm Ngành CNTT",
        subtitle: "Học sinh tham gia Đố vui Có thưởng (Giải mật mã) hãy gửi thông tin để ghi danh Bảng Vàng & nhận quà + tư vấn 6 ngành Khoa CNTT – NTTU:",
        sourceLabel: "Đố vui Có thưởng (Giải mật mã)",
        submitText: "🚀 Gửi thông tin tham gia & Quan tâm CNTT",
        getSubmitText: function () {
          return (g1State.solved && g1State.lastScore > 0)
            ? ("🏆 Gửi thông tin & Ghi danh Bảng Vàng (+" + g1State.lastScore + "đ)")
            : "🚀 Gửi thông tin tham gia & Quan tâm CNTT";
        },
        getNote: function () {
          return g1State.solved
            ? ("Đạt " + g1State.lastScore + "đ • " + g1State.lastBadge)
            : "Tham gia Đố vui Có thưởng";
        },
        onSubmitted: function (info) {
          var savedScore = false;
          if (g1State.solved && !g1State.formSubmittedForRound && g1State.lastScore > 0) {
            saveScore({
              name: info.ho_ten,
              school: info.dia_chi,
              lop: "",
              phone: info.so_dien_thoai,
              game: "Đố vui Có thưởng",
              score: g1State.lastScore,
              badge: g1State.lastBadge || "🔐 Thám tử Mật mã"
            }, { skipGoogleForm: true, skipLead: true });
            savedScore = true;
          }
          g1State.formSubmittedForRound = true;
          return savedScore ? " và ghi danh lên Bảng Vàng!" : "!";
        },
        onReset: function () {
          if (g1State.solved) {
            startGame1(g1State.level);
            return;
          }
          g1State.formSubmittedForRound = false;
          syncGame1FormCard();
        }
      });
      syncGame1FormCard();
    }

    var updateCaesarUI = function (newVal) {
      g1State.slider = Math.max(0, Math.min(maxK, newVal));
      document.getElementById("caesar-slider").value = g1State.slider;
      document.getElementById("caesar-k-val").textContent = g1State.slider;
      document.getElementById("caesar-preview").textContent = caesarShiftText(cipher, -g1State.slider);
      var nextVisual = buildCipherVisualData(cipher, g1State.slider);
      document.getElementById("caesar-step-tracker").innerHTML = nextVisual.trackerHtml;
      document.getElementById("caesar-strip").innerHTML = nextVisual.alphabetHtml;
      playTone(340 + g1State.slider * 28, 0.05, "sine");
    };

    document.getElementById("caesar-slider").addEventListener("input", function (e) {
      updateCaesarUI(parseInt(e.target.value, 10));
    });
    document.getElementById("caesar-dec").addEventListener("click", function () { updateCaesarUI(g1State.slider - 1); });
    document.getElementById("caesar-inc").addEventListener("click", function () { updateCaesarUI(g1State.slider + 1); });

    document.getElementById("g1-submit").addEventListener("click", function () {
      if (g1State.solved) return;
      var curPreview = caesarShiftText(cipher, -g1State.slider);
      var resEl = document.getElementById("g1-result");
      if (curPreview === g1State.plain) {
        g1State.solved = true;
        clearInterval(g1State.timerId);
        var elapsed = Math.max(1, Math.floor((Date.now() - g1State.startTime) / 1000));
        var score = Math.max(60, (g1State.level === "fun" ? 130 : 110) - elapsed);
        g1State.lastScore = score;
        g1State.lastBadge = "🔐 Thám tử Mật mã";
        playWinSound();
        resEl.innerHTML =
          '<div class="feedback-banner win">🎉 Chuẩn xác! Từ bí mật là <strong>' + g1State.plain +
          '</strong> (dịch lùi ' + g1State.shift + ' bước, mất ' + elapsed + 's — Đạt <strong>' + score +
          ' điểm</strong>).<br><span style="font-weight:500;">💡 Kiến thức CNTT: Mật mã Caesar dịch bảng chữ cái đi một số bước cố định — đây là ý tưởng nền tảng của bảo mật tin nhắn!</span>' +
          '<div style="margin-top:10px;"><button type="button" id="g1-next-round" class="btn btn-sm btn-cyan">🔄 Chơi vòng tiếp theo (Câu mới)</button></div></div>';
        var nextRoundBtn = document.getElementById("g1-next-round");
        if (nextRoundBtn) {
          nextRoundBtn.addEventListener("click", function () {
            startGame1(g1State.level);
          });
        }
        syncGame1FormCard();
      } else {
        playTone(200, 0.14, "sawtooth");
        resEl.innerHTML =
          '<div class="feedback-banner lose">❌ Từ đang hiện là "' + escapeHtml(curPreview) +
          '" chưa khớp câu đố. Em thử xem lại chữ cái ĐẦU TIÊN ở ô xanh cyan rồi bấm <strong>Tiến 1 bước ▶</strong> thêm vài lần nhé!</div>';
      }
    });

    var toggleGuideBtn = document.getElementById("g1-toggle-guide");
    if (toggleGuideBtn) {
      toggleGuideBtn.addEventListener("click", function () {
        g1State.guideOpen = !g1State.guideOpen;
        var bodyEl = document.getElementById("g1-guide-body");
        if (bodyEl) bodyEl.style.display = g1State.guideOpen ? "block" : "none";
        toggleGuideBtn.textContent = g1State.guideOpen ? "▲ Thu gọn" : "▼ Xem hướng dẫn";
      });
    }

    stage.querySelectorAll("[data-g1-lvl]").forEach(function (btn) {
      btn.addEventListener("click", function () { startGame1(btn.getAttribute("data-g1-lvl")); });
    });
    var newBtn = document.getElementById("g1-new");
    if (newBtn) newBtn.addEventListener("click", function () { startGame1(g1State.level); });
  }

  // ==================== KHỞI TẠO MODULE GAMES ====================
  function selectGame() {
    startGame1();
  }

  function initGames() {
    renderLeaderboard();
    startGame1();
  }

  global.StemGames = {
    init: initGames,
    selectGame: selectGame,
    getLeaderboard: getLeaderboard,
    renderLeaderboard: renderLeaderboard,
    getCurrentGame1State: function () {
      return {
        level: g1State.level,
        plain: g1State.plain,
        hint: g1State.hint,
        shift: g1State.shift,
        roundNumber: g1State.roundNumber,
        solved: g1State.solved
      };
    },
    clearLeaderboard: function () {
      localStorage.removeItem(LEADERBOARD_KEY);
      renderLeaderboard();
    }
  };
})(window);
