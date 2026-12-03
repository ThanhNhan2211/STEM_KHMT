/**
 * MODULE 3: TRÒ CHƠI / QUIZ HƯỚNG NGHIỆP "EM HỢP NGÀNH NÀO?"
 * Đồng bộ đúng 6 ngành đào tạo chính thức của Khoa CNTT – ĐH Nguyễn Tất Thành:
 * 1. Khoa học máy tính (KHMT)
 * 2. Mạng máy tính và truyền thông dữ liệu (MMT)
 * 3. Kỹ thuật phần mềm (KTPM)
 * 4. Trí tuệ nhân tạo (TTNT)
 * 5. Công nghệ thông tin (CNTT)
 * 6. An ninh mạng (ANM)
 */
(function (global) {
  "use strict";

  var QUIZ_LOG_KEY = "stem_khmt_quiz_records_v1";

  var MAJORS = {
    KHMT: {
      code: "KHMT",
      name: "Khoa học máy tính",
      short: "Khoa học máy tính",
      title: "Kiến trúc sư Thuật toán & Khoa học Dữ liệu",
      color: "#00d4ff",
      desc: "Em có tư duy logic sắc bén, thích khám phá bản chất thuật toán, xử lý dữ liệu và tối ưu cách máy tính giải quyết các bài toán phức tạp.",
      careers: "Kỹ sư Khoa học Dữ liệu (Data Scientist), Kỹ sư Thị giác Máy tính, Kiến trúc sư Giải thuật, Nghiên cứu & Phát triển Công nghệ lõi.",
      prep: [
        "Rèn tư duy Toán học (Tổ hợp, Xác suất thống kê, Hàm số) & Giải thuật.",
        "Làm quen Python hoặc C++ qua các bài toán tư duy chia đôi, tìm đường.",
        "Thực hành lập trình giải thuật, AI và nghiên cứu ứng dụng tại Bộ môn KHMT – NTTU."
      ]
    },
    MMT: {
      code: "MMT",
      name: "Mạng máy tính và truyền thông dữ liệu",
      short: "Mạng & Truyền thông",
      title: "Kỹ sư Hạ tầng Mạng & Truyền thông Số",
      color: "#38bdf8",
      desc: "Em hứng thú với cách Internet vận hành: kết nối hàng tỷ thiết bị, truyền dữ liệu siêu tốc, điện toán đám mây và hạ tầng IoT thông minh.",
      careers: "Kỹ sư Quản trị Hệ thống & Mạng (Network Engineer), Kỹ sư Điện toán Đám mây (Cloud), Kỹ sư Hạ tầng IoT & Viễn thông.",
      prep: [
        "Tìm hiểu cách dữ liệu di chuyển qua Wi-Fi, IP, Router và máy chủ Cloud.",
        "Thử lắp ráp các mạch cảm biến thông minh (Nhà Thông minh, IoT cơ bản).",
        "Rèn tư duy hệ thống và kỹ năng xử lý sự cố kết nối thực tế."
      ]
    },
    KTPM: {
      code: "KTPM",
      name: "Kỹ thuật phần mềm",
      short: "Kỹ thuật phần mềm",
      title: "Nhà Kiến tạo Sản phẩm Phần mềm",
      color: "#10b981",
      desc: "Em thích biến ý tưởng thành sản phẩm chạy được ngay: từ app điện thoại, website hiện đại đến phần mềm, trò chơi phục vụ hàng triệu người dùng.",
      careers: "Lập trình viên Full-stack (Web/Mobile), Kỹ sư Phát triển Phần mềm & Game, Kiến trúc sư Phần mềm, Kỹ sư Kiểm thử & DevOps.",
      prep: [
        "Thử xây dựng một trang web nhỏ hoặc mini-game giải quyết nhu cầu lớp học.",
        "Rèn kỹ năng chia nhỏ bài toán, làm việc nhóm và quản lý mã nguồn (Git).",
        "Làm quen HTML/CSS/JavaScript, Python hoặc Java từ cấp THPT."
      ]
    },
    TTNT: {
      code: "TTNT",
      name: "Trí tuệ nhân tạo",
      short: "Trí tuệ nhân tạo",
      title: "Chuyên gia Trí tuệ Nhân tạo (AI)",
      color: "#a78bfa",
      desc: "Em say mê cách máy tính 'nhìn', 'nghe', 'hiểu' và học hỏi như con người — từ nhận diện ngón tay qua camera, xe tự hành đến trợ lý AI tạo sinh.",
      careers: "Kỹ sư Trí tuệ Nhân tạo (AI Engineer), Kỹ sư Học máy (Machine Learning), Kỹ sư Xử lý Ngôn ngữ Tự nhiên & Robot Thông minh.",
      prep: [
        "Nắm chắc nền tảng Toán THPT (Đại số, Vectơ, Xác suất) để hiểu mô hình AI.",
        "Thực hành lập trình Python và khám phá các ứng dụng Computer Vision / AI.",
        "Học cách đặt câu hỏi và kiểm chứng kết quả AI thay vì phụ thuộc thụ động."
      ]
    },
    CNTT: {
      code: "CNTT",
      name: "Công nghệ thông tin",
      short: "Công nghệ thông tin",
      title: "Chiến lược gia Ứng dụng & Chuyển đổi số",
      color: "#60a5fa",
      desc: "Em giỏi kết nối giữa công nghệ và con người, thích triển khai hệ thống thông tin, phân tích dữ liệu và thúc đẩy chuyển đổi số trong doanh nghiệp, giáo dục.",
      careers: "Chuyên viên Phân tích Nghiệp vụ (BA), Quản trị Cơ sở dữ liệu, Quản lý Dự án CNTT, Chuyên gia Chuyển đổi số Doanh nghiệp.",
      prep: [
        "Rèn kỹ năng tổng hợp bảng biểu, trực quan hóa số liệu và quy trình số.",
        "Luyện kỹ năng giao tiếp, thuyết trình và làm việc nhóm đa vai trò.",
        "Tìm hiểu cách ứng dụng phần mềm vào quản lý học tập, thương mại điện tử."
      ]
    },
    ANM: {
      code: "ANM",
      name: "An ninh mạng",
      short: "An ninh mạng",
      title: "Chiến binh Bảo vệ Không gian Mạng",
      color: "#f59e0b",
      desc: "Em có óc quan sát tinh tường, tò mò với mật mã, thích truy tìm lỗ hổng hệ thống và bảo vệ dữ liệu trước các cuộc tấn công mạng.",
      careers: "Chuyên gia Kiểm thử Xâm nhập (Pentester), Kỹ sư Giám sát An toàn mạng (SOC), Chuyên gia Mật mã & Phòng chống tấn công mạng.",
      prep: [
        "Tìm hiểu nguyên lý mã hóa (từ mật mã Caesar đến bảo mật tài khoản 2 lớp).",
        "Rèn tính cẩn thận, tư duy phản biện và đạo đức nghề nghiệp an ninh mạng.",
        "Thử sức với các bài toán giải mã, suy luận logic & CTF dành cho học sinh."
      ]
    }
  };

  var MAJOR_ORDER = ["KHMT", "MMT", "KTPM", "TTNT", "CNTT", "ANM"];

  var QUESTIONS = [
    {
      q: "Khi điện thoại hoặc máy tính gặp lỗi lạ, phản xạ đầu tiên của em là gì?",
      opts: [
        { text: "Tìm hiểu nguyên nhân gốc rễ xem thuật toán hay dữ liệu bị sai ở bước nào", scores: { KHMT: 3, TTNT: 1 } },
        { text: "Kiểm tra kết nối Wi-Fi, đường truyền mạng hoặc thử chỉnh sửa lại ứng dụng", scores: { MMT: 2, KTPM: 2 } },
        { text: "Kiểm tra ngay xem có dấu hiệu virus, rò rỉ mật khẩu hay lỗ hổng bảo mật không", scores: { ANM: 3, MMT: 1 } },
        { text: "Tìm giải pháp phần mềm thay thế dễ dùng hơn và hướng dẫn lại cho bạn bè", scores: { CNTT: 3, KTPM: 1 } }
      ]
    },
    {
      q: "Nếu được chọn làm một dự án STEM cấp trường trong 1 tuần, em hào hứng nhất với đề tài nào?",
      opts: [
        { text: "AI nhận diện cử chỉ ngón tay qua Webcam để giải Toán hoặc điều khiển không chạm", scores: { TTNT: 3, KHMT: 1 } },
        { text: "Website / App di động đặt đồ ăn căn-tin và quản lý hoạt động câu lạc bộ", scores: { KTPM: 3, CNTT: 1 } },
        { text: "Hệ thống cảm biến Nhà Thông minh kết nối Wi-Fi & bảo mật khóa cửa chống trộm", scores: { MMT: 2, ANM: 2 } },
        { text: "Mô hình phân tích dữ liệu học tập giúp tối ưu phương pháp ôn thi cho cả lớp", scores: { KHMT: 2, CNTT: 2 } }
      ]
    },
    {
      q: "Trong một nhóm làm bài tập thuyết trình, em thường đảm nhận vai trò nào?",
      opts: [
        { text: "Người giải các phần logic khó, phân tích số liệu và kiểm tra độ chính xác", scores: { KHMT: 3, TTNT: 1 } },
        { text: "Người trực tiếp lập trình, lắp ghép sản phẩm demo chạy mượt từ đầu đến cuối", scores: { KTPM: 3, MMT: 1 } },
        { text: "Người lên kế hoạch phân việc, kết nối thành viên và tổng hợp quy trình trình bày", scores: { CNTT: 3, KTPM: 1 } },
        { text: "Người rà soát rủi ro kỹ thuật, bảo vệ dữ liệu chung và sao lưu an toàn", scores: { ANM: 2, MMT: 2 } }
      ]
    },
    {
      q: "Môn học hoặc dạng bài tập nào khiến em cảm thấy 'đã' nhất khi giải ra?",
      opts: [
        { text: "Toán tư duy, tìm quy luật dãy số, tối ưu bước giải ngắn nhất (Tìm kiếm nhị phân)", scores: { KHMT: 3, TTNT: 1 } },
        { text: "Tin học lập trình tạo ra phần mềm hoặc trò chơi chạy đúng ý mình", scores: { KTPM: 3, CNTT: 1 } },
        { text: "Bài toán giải mật thư Caesar, suy luận thám tử truy tìm điểm bất thường", scores: { ANM: 3, KHMT: 1 } },
        { text: "Khám phá cách mạng Internet, máy chủ và trí tuệ nhân tạo giao tiếp với nhau", scores: { MMT: 2, TTNT: 2 } }
      ]
    },
    {
      q: "Em tò mò nhất về điều gì đằng sau các ứng dụng như ChatGPT, TikTok hay ngân hàng số?",
      opts: [
        { text: "Cách AI tự học từ hàng tỷ hình ảnh, văn bản và trả lời thông minh như con người", scores: { TTNT: 3, KHMT: 1 } },
        { text: "Cách đội ngũ kỹ sư viết app chạy mượt mà cho hàng triệu người cùng lúc", scores: { KTPM: 3, CNTT: 1 } },
        { text: "Cách hệ thống mạng truyền video siêu nhanh khắp thế giới không bị gián đoạn", scores: { MMT: 3, CNTT: 1 } },
        { text: "Cách họ mã hóa, ngăn chặn hacker bảo vệ tài khoản và tiền của người dùng", scores: { ANM: 3, MMT: 1 } }
      ]
    },
    {
      q: "Trong các trải nghiệm tại gian hàng STEM hôm nay, em thích nhất hoạt động nào?",
      opts: [
        { text: "Demo AI Đếm ngón tay làm Toán & Vẽ không khí bằng camera", scores: { TTNT: 3, KHMT: 1 } },
        { text: "Demo AI Tìm đường ngắn nhất (BFS / A*) qua mê cung", scores: { KHMT: 3, CNTT: 1 } },
        { text: "Trò chơi Đố vui Có thưởng (phá khóa mật mã) & khám phá bảo mật thông tin", scores: { ANM: 3, KHMT: 1 } },
        { text: "Khám phá cách xây dựng phần mềm, kết nối mạng & tìm hiểu ứng dụng 6 ngành CNTT", scores: { MMT: 2, KTPM: 2 } }
      ]
    },
    {
      q: "Nếu phải tổ chức hệ thống cho 1.000 học sinh tham gia ngày hội STEM của trường, em sẽ phụ trách mảng nào?",
      opts: [
        { text: "Xây dựng thuật toán gợi ý ngành học và phân tích dữ liệu sở thích học sinh", scores: { KHMT: 2, TTNT: 2 } },
        { text: "Lập trình trang web quét QR check-in và chơi mini-game trực tuyến", scores: { KTPM: 3, CNTT: 1 } },
        { text: "Thiết lập hạ tầng mạng Wi-Fi, máy chủ ổn định cho toàn bộ khu vực ngày hội", scores: { MMT: 3, ANM: 1 } },
        { text: "Quản lý quy trình vận hành, điều phối dữ liệu và bảo mật thông tin học sinh", scores: { CNTT: 2, ANM: 2 } }
      ]
    },
    {
      q: "Phong cách làm việc tương lai nào mô tả đúng nhất về con người em?",
      opts: [
        { text: "Đào sâu nghiên cứu thuật toán, dữ liệu và công nghệ cốt lõi", scores: { KHMT: 3, TTNT: 1 } },
        { text: "Thích tạo ra sản phẩm phần mềm mới mỗi tháng, thấy người dùng sử dụng ngay", scores: { KTPM: 3 } },
        { text: "Làm chủ hạ tầng kết nối, thiết bị thông minh và hệ thống đám mây", scores: { MMT: 3 } },
        { text: "Tỉ mỉ phòng thủ bảo mật hoặc điều phối chuyển đổi số toàn diện cho tổ chức", scores: { ANM: 2, CNTT: 2 } }
      ]
    },
    {
      q: "Khi thấy một hệ thống công nghệ chạy chậm hoặc gặp sự cố, em muốn làm gì trước?",
      opts: [
        { text: "Tối ưu thuật toán hoặc huấn luyện lại mô hình AI thông minh hơn", scores: { TTNT: 2, KHMT: 2 } },
        { text: "Kiểm tra băng thông mạng, cấu hình đường truyền và máy chủ kết nối", scores: { MMT: 3, CNTT: 1 } },
        { text: "Mở mã nguồn tìm lỗi (debug) và nâng cấp giao diện phần mềm cho mượt hơn", scores: { KTPM: 3 } },
        { text: "Kiểm tra xem có ai đang tấn công làm quá tải hệ thống hay không", scores: { ANM: 3, MMT: 1 } }
      ]
    },
    {
      q: "Hình ảnh nghề nghiệp sau 4 năm đại học nào khiến em hào hứng nhất?",
      opts: [
        { text: "Kỹ sư Khoa học máy tính / Chuyên gia Dữ liệu giải các bài toán quy mô lớn", scores: { KHMT: 3 } },
        { text: "Kỹ sư Trí tuệ nhân tạo phát triển trợ lý ảo, thị giác máy tính, robot", scores: { TTNT: 3 } },
        { text: "Kỹ sư Phần mềm tạo ứng dụng triệu lượt tải hoặc Chuyên gia CNTT Chuyển đổi số", scores: { KTPM: 2, CNTT: 2 } },
        { text: "Kỹ sư An ninh mạng hoặc Kỹ sư Hệ thống Mạng & Điện toán Đám mây", scores: { ANM: 2, MMT: 2 } }
      ]
    }
  ];

  var qState = {
    step: 0,
    scores: { KHMT: 0, MMT: 0, KTPM: 0, TTNT: 0, CNTT: 0, ANM: 0 },
    lastResult: null
  };

  function getQuizRecords() {
    try {
      var raw = localStorage.getItem(QUIZ_LOG_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function startQuiz() {
    qState.step = 0;
    qState.scores = { KHMT: 0, MMT: 0, KTPM: 0, TTNT: 0, CNTT: 0, ANM: 0 };
    qState.lastResult = null;
    renderQuiz();
  }

  function buildRadarSVG(scoresMap) {
    var keys = MAJOR_ORDER;
    var labels = ["KHMT", "Mạng & TT", "Phần mềm", "Trí tuệ NT", "CNTT", "An ninh mạng"];
    var maxVal = Math.max(12, Math.max.apply(null, keys.map(function (k) { return scoresMap[k] || 0; })));
    var cx = 180, cy = 135, rMax = 78;

    function pt(i, ratio) {
      var angle = -Math.PI / 2 + (i * 2 * Math.PI) / 6;
      return [cx + Math.cos(angle) * rMax * ratio, cy + Math.sin(angle) * rMax * ratio];
    }

    var rings = [0.33, 0.66, 1.0].map(function (ratio) {
      var pts = keys.map(function (_, i) { return pt(i, ratio).map(function (v) { return v.toFixed(1); }).join(","); }).join(" ");
      return '<polygon points="' + pts + '" fill="none" stroke="rgba(186,230,253,0.28)" stroke-width="1"/>';
    }).join("");

    var axes = keys.map(function (_, i) {
      var p = pt(i, 1.0);
      var lp = pt(i, 1.2);
      var anchor = "middle";
      if (i === 1 || i === 2) anchor = "start";
      else if (i === 4 || i === 5) anchor = "end";
      return '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="rgba(186,230,253,0.3)" stroke-width="1"/>' +
        '<text x="' + lp[0].toFixed(1) + '" y="' + (lp[1] + 4).toFixed(1) + '" fill="#e0f2fe" font-size="11.5" font-weight="700" text-anchor="' + anchor + '">' + labels[i] + '</text>';
    }).join("");

    var polyPts = keys.map(function (k, i) {
      var ratio = Math.max(0.2, (scoresMap[k] || 0) / maxVal);
      return pt(i, ratio).map(function (v) { return v.toFixed(1); }).join(",");
    }).join(" ");

    return '<svg viewBox="0 0 360 270" style="width:100%;max-width:340px;display:block;margin:0 auto;">' +
      rings + axes +
      '<polygon points="' + polyPts + '" fill="rgba(0,212,255,0.35)" stroke="#00d4ff" stroke-width="2.5"/>' +
    '</svg>';
  }

  function downloadProfileCardPNG(result) {
    var canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    var ctx = canvas.getContext("2d");

    var grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, "#001933");
    grad.addColorStop(0.55, "#002b55");
    grad.addColorStop(1, "#00509e");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.fillStyle = "rgba(0, 212, 255, 0.12)";
    ctx.beginPath(); ctx.arc(930, 180, 220, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(245, 158, 11, 0.12)";
    ctx.beginPath(); ctx.arc(140, 1180, 190, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = "rgba(0, 212, 255, 0.55)";
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, 1008, 1278);

    ctx.fillStyle = "#7dd3fc";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("ĐH NGUYỄN TẤT THÀNH • KHOA CÔNG NGHỆ THÔNG TIN", 76, 105);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 52px sans-serif";
    ctx.fillText("THẺ HỒ SƠ CÔNG NGHỆ STEM", 76, 175);

    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText("Danh hiệu: " + result.top.title, 76, 255);

    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.fillRect(76, 295, 928, 220);
    ctx.fillStyle = "#00d4ff";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText("NGÀNH PHÙ HỢP NHẤT (" + result.pct + "% TƯƠNG THÍCH):", 104, 355);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 42px sans-serif";
    wrapCanvasText(ctx, result.top.name, 104, 420, 870, 52);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "27px sans-serif";
    var nextY = wrapCanvasText(ctx, result.top.desc, 76, 580, 928, 40);

    ctx.fillStyle = "#00d4ff";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("CƠ HỘI NGHỀ NGHIỆP TIÊU BIỂU:", 76, nextY + 45);
    ctx.fillStyle = "#ffffff";
    ctx.font = "26px sans-serif";
    var nextY2 = wrapCanvasText(ctx, result.top.careers, 76, nextY + 90, 928, 38);

    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("GỢI Ý CHUẨN BỊ TỪ THPT:", 76, nextY2 + 45);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "25px sans-serif";
    var py = nextY2 + 90;
    result.top.prep.forEach(function (p) {
      py = wrapCanvasText(ctx, "• " + p, 76, py, 928, 36) + 12;
    });

    ctx.fillStyle = "#bae6fd";
    ctx.font = "24px sans-serif";
    ctx.fillText("Ngành gợi ý thứ 2: " + result.second.name, 76, 1215);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "22px sans-serif";
    ctx.fillText("Ngày hội STEM THPT • Khoa Công nghệ Thông tin – ĐH Nguyễn Tất Thành", 76, 1265);

    var a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "HoSo_STEM_NTTU_" + result.top.code + ".png";
    a.click();
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
    var words = text.split(" ");
    var line = "";
    for (var i = 0; i < words.length; i++) {
      var testLine = line + words[i] + " ";
      if (ctx.measureText(testLine).width > maxWidth && i > 0) {
        ctx.fillText(line, x, y);
        line = words[i] + " ";
        y += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, x, y);
    return y + lineHeight;
  }

  function renderQuiz() {
    var root = document.getElementById("quiz-stage");
    if (!root) return;

    if (qState.step < QUESTIONS.length) {
      var qObj = QUESTIONS[qState.step];
      var pct = Math.round(((qState.step) / QUESTIONS.length) * 100);
      var letters = ["A", "B", "C", "D"];

      root.innerHTML =
        '<div class="quiz-play-wrap">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">' +
            '<span class="pill">Câu ' + (qState.step + 1) + ' / ' + QUESTIONS.length + '</span>' +
            '<button type="button" id="quiz-reset-early" class="btn btn-sm btn-outline">🔄 Làm lại từ đầu</button>' +
          '</div>' +
          '<div class="quiz-progress-bar"><div class="quiz-progress-fill" style="width:' + pct + '%;"></div></div>' +
          '<h3 style="margin:0 0 16px;font-size:1.25rem;color:#002b55;">' + qObj.q + '</h3>' +
          '<div>' +
            qObj.opts.map(function (opt, idx) {
              return '<button type="button" class="quiz-option" data-q-opt="' + idx + '">' +
                '<span class="quiz-option-letter">' + letters[idx] + '</span>' +
                '<span>' + opt.text + '</span>' +
              '</button>';
            }).join("") +
          '</div>' +
        '</div>';

      root.querySelectorAll("[data-q-opt]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var idx = parseInt(btn.getAttribute("data-q-opt"), 10);
          var sc = qObj.opts[idx].scores;
          Object.keys(sc).forEach(function (k) {
            qState.scores[k] = (qState.scores[k] || 0) + sc[k];
          });
          qState.step++;
          renderQuiz();
        });
      });
      document.getElementById("quiz-reset-early").addEventListener("click", startQuiz);
      return;
    }

    var ranked = MAJOR_ORDER.map(function (k) {
      return { key: k, score: qState.scores[k] || 0, major: MAJORS[k] };
    }).sort(function (a, b) { return b.score - a.score; });

    var top = ranked[0].major;
    var second = ranked[1].major;
    var totalPts = ranked.reduce(function (acc, item) { return acc + item.score; }, 0) || 1;
    var matchPct = Math.min(98, Math.max(74, Math.round(64 + (ranked[0].score / totalPts) * 95)));

    var result = { top: top, second: second, pct: matchPct, ranked: ranked };
    qState.lastResult = result;

    var cfg = (global.StemApp && global.StemApp.getConfig) ? global.StemApp.getConfig() : (global.STEM_CONFIG || {});
    var driveUrl = cfg.DRIVE_RESOURCE_URL || "#";

    root.innerHTML =
      '<div class="quiz-result-grid">' +
        '<div class="profile-card-result">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
            '<span class="pill" style="background:rgba(0,212,255,0.2);color:#7dd3fc;">✨ THẺ HỒ SƠ CÔNG NGHỆ</span>' +
            '<span class="pill pill-gold">Độ hợp: ' + matchPct + '%</span>' +
          '</div>' +
          '<h2 style="margin:12px 0 4px;font-size:1.55rem;color:#ffffff;">' + top.name + '</h2>' +
          '<div style="color:#fde047;font-weight:700;margin-bottom:12px;">Danh hiệu: ' + top.title + '</div>' +
          buildRadarSVG(qState.scores) +
          '<p style="color:#e2e8f0;font-size:0.94rem;margin:10px 0;">' + top.desc + '</p>' +
          '<div style="background:rgba(255,255,255,0.08);border-radius:12px;padding:12px;font-size:0.88rem;">' +
            '<div style="color:#7dd3fc;font-weight:700;margin-bottom:4px;">💼 Nghề nghiệp tiêu biểu:</div>' +
            '<div>' + top.careers + '</div>' +
            '<div style="color:#fde047;font-weight:700;margin:8px 0 4px;">🧭 Ngành gợi ý thứ 2:</div>' +
            '<div>' + second.name + '</div>' +
          '</div>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;">' +
            '<button type="button" id="btn-dl-card" class="btn btn-cyan">📸 Tải Thẻ Kết Quả (PNG)</button>' +
            '<button type="button" id="btn-retry-quiz" class="btn btn-outline">🔄 Làm lại Quiz</button>' +
          '</div>' +
        '</div>' +

        '<div class="card">' +
          '<h3 class="card-title">🎓 Lộ trình Chuẩn bị từ THPT &amp; Nhận Tài liệu Ngành</h3>' +
          '<ul style="padding-left:20px;margin:0 0 16px;color:#334155;">' +
            top.prep.map(function (p) { return '<li style="margin-bottom:6px;">' + p + '</li>'; }).join("") +
          '</ul>' +
          '<div style="padding:14px;border-radius:14px;background:#f0f9ff;border:1px solid #bae6fd;margin-bottom:14px;">' +
            '<div style="font-weight:800;color:#002b55;margin-bottom:6px;">📂 Tài liệu Giới thiệu 6 ngành Khoa CNTT – NTTU</div>' +
            '<p style="margin:0 0 10px;font-size:0.88rem;color:#475569;">Xem chi tiết chương trình đào tạo, học bổng và cơ hội việc làm của 6 ngành trên Google Drive:</p>' +
            '<a href="' + driveUrl + '" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Mở kho tài liệu trên Drive →</a>' +
          '</div>' +
          '<div id="qz-result-form-host"></div>' +
        '</div>' +
      '</div>';

    var resultFormHost = document.getElementById("qz-result-form-host");
    if (resultFormHost && global.StemApp && global.StemApp.mountGoogleFormCard) {
      global.StemApp.mountGoogleFormCard(resultFormHost, {
        idPrefix: "qz-res-gf",
        highlight: true,
        defaultMajor: top.name,
        title: "📝 Gửi thông tin Tuyển sinh & Lưu kết quả hướng nghiệp",
        subtitle: "Hoàn tất thông tin để gửi về Google Form 'STEM - Cà Mau', nhận quà & tài liệu tư vấn ngành:",
        highlightBannerHtml:
          '🎯 Kết quả: Em hợp nhất với ngành <strong>' + top.name + ' (' + matchPct + '%)</strong>! ' +
          'Kiểm tra ngành bên dưới và bấm gửi để nhận quà + tài liệu tư vấn!',
        submitText: "🎁 Gửi thông tin Tư vấn & Lưu kết quả Quiz",
        sourceLabel: "Game Em hợp ngành nào?",
        extraNote: "Độ hợp " + matchPct + "% • Gợi ý 2: " + second.name,
        onSubmitted: function (info) {
          var record = {
            timestamp: new Date().toLocaleString("vi-VN"),
            ho_ten: info.ho_ten,
            truong_thpt: info.dia_chi,
            lop: "",
            so_dien_thoai: info.so_dien_thoai,
            lien_he: info.so_dien_thoai,
            nganh_phu_hop: top.name,
            nganh_goi_y_2: second.name,
            do_tuong_thich: matchPct + "%",
            diem_chi_tiet: JSON.stringify(qState.scores)
          };
          var records = getQuizRecords();
          records.push(record);
          try { localStorage.setItem(QUIZ_LOG_KEY, JSON.stringify(records)); } catch (e) {}
          if (global.StemApp && global.StemApp.postWebhook) {
            global.StemApp.postWebhook(Object.assign({ type: "quiz" }, record));
          }
          return " và lưu kết quả Quiz!";
        }
      });
    }

    document.getElementById("btn-dl-card").addEventListener("click", function () {
      downloadProfileCardPNG(result);
    });
    document.getElementById("btn-retry-quiz").addEventListener("click", startQuiz);
  }

  global.StemQuiz = {
    init: startQuiz,
    getRecords: getQuizRecords,
    clearRecords: function () { localStorage.removeItem(QUIZ_LOG_KEY); }
  };
})(window);
