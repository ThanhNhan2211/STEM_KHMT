/**
 * CẤU HÌNH TRUNG TÂM - TRẠM TRẢI NGHIỆM STEM KHOA HỌC MÁY TÍNH (BM-KHMT NTTU)
 * -----------------------------------------------------------------------------
 * Thầy/Cô chỉ cần chỉnh sửa các đường dẫn dưới đây để đồng bộ toàn bộ Web Hub
 * và Bộ đồ họa in ấn QR (chạy print/cap_nhat_qr_va_xuat_in.bat sau khi sửa).
 *
 * Hiện tại: Gắn tạm link Google Drive & Google Sheets Webhook cá nhân của GV.
 * Khi Khoa CNTT gửi link chính thức: chỉ cần thay giá trị tương ứng và lưu file.
 */
window.STEM_CONFIG = {
  UNIT_NAME: "Trường Đại học Nguyễn Tất Thành • Khoa Công nghệ Thông tin • Bộ môn Khoa học Máy tính",
  SHORT_UNIT: "BM KHMT • Khoa CNTT • NTTU",
  EVENT_TITLE: "TRẠM GIẢI MÃ TƯƠNG LAI SỐ — NGÀY HỘI STEM THPT",

  // 1. Link Web Hub công khai cho mã QR trung tâm (HS quét chơi game, làm Quiz 6 ngành & gửi thông tin tuyển sinh)
  // Cách đưa lên mạng miễn phí trong 2 phút:
  //   - Cách A (Nhanh nhất): Kéo thả toàn bộ thư mục STEM_Day_KHMT (nên bỏ thư mục vendor/ hoặc giữ đều được) lên https://app.netlify.com/drop
  //   - Cách B: Đẩy lên GitHub Pages rồi dán URL https://<user>.github.io/<repo>/ vào đây
  //   - Hoặc dùng ngay tại chỗ cùng Wi-Fi/Hotspot qua nút "📡 Link Wi-Fi LAN tại chỗ" trong Tab Hướng dẫn & QR!
  HUB_PUBLIC_URL: "https://drive.google.com/drive/folders/THAY_LINK_WEB_HUB_HOAC_GITHUB_PAGES",

  // 2. Link Thư mục Tài liệu Giới thiệu 6 ngành Khoa CNTT trên Google Drive cá nhân GV (sau đổi sang link Khoa)
  DRIVE_RESOURCE_URL: "https://drive.google.com/drive/folders/THAY_LINK_THU_MUC_DRIVE_CUA_BAN",

  // 3. URL Web App Google Apps Script để lưu Thông tin Tuyển sinh (Họ tên, Trường, Lớp, SĐT), Quiz & Bảng Vàng về Google Sheets
  // Xem hướng dẫn 5 bước trong file google_apps_script_stem_webhook.gs (tự tạo sheet "ThongTin_TuyenSinh").
  GSHEET_WEBHOOK_URL: "",

  // 3b. Google Form thu thập thông tin học sinh tham gia STEM & quan tâm ngành CNTT (gửi trực tiếp không cần Apps Script)
  GOOGLE_FORM: {
    TITLE: "STEM - Cà Mau",
    VIEW_URL: "https://docs.google.com/forms/d/e/1FAIpQLScSyz_KZbzu80LEwjeBmDCTa1h-Ym1UaF2gO_azjFbWMZP84A/viewform",
    RESPONSE_URL: "https://docs.google.com/forms/d/e/1FAIpQLScSyz_KZbzu80LEwjeBmDCTa1h-Ym1UaF2gO_azjFbWMZP84A/formResponse",
    ENTRIES: {
      ho_ten: "entry.1967362687",
      so_dien_thoai: "entry.870549244",
      dia_chi: "entry.657824360",
      nganh_hoc: "entry.2106053461"
    },
    FIELDS: [
      {
        entry: "entry.1967362687",
        label: "Họ và tên",
        type: "text",
        required: true,
        role: "name",
        placeholder: "VD: Nguyễn Minh Anh",
        options: []
      },
      {
        entry: "entry.870549244",
        label: "Số điện thoại",
        type: "tel",
        required: true,
        role: "phone",
        placeholder: "VD: 0901234567",
        options: []
      },
      {
        entry: "entry.657824360",
        label: "Địa chỉ",
        type: "text",
        required: true,
        role: "address",
        placeholder: "VD: Cà Mau (hoặc Trường THPT - Lớp)",
        options: []
      },
      {
        entry: "entry.2106053461",
        label: "Ngành học em quan tâm",
        type: "checkbox",
        required: true,
        role: "major",
        placeholder: "",
        options: [
          "Khoa học máy tính",
          "Mạng máy tính  và Truyền thông dữ liệu",
          "Kỹ thuuật phần mềm",
          "Trí tuệ nhân tạo",
          "Công nghệ thông tin",
          "An ninh mạng"
        ]
      }
    ]
  },

  // 4. URL ứng dụng Trợ giảng Socratic AI bản Live (chạy song song từ thư mục ../Soratic_AI)
  SOCRATIC_AI_URL: "http://localhost:8501",

  // 5. Mật khẩu mở bảng Cấu hình nhanh cho Giảng viên / CTV ngay trên giao diện Web Hub
  ADMIN_PASSWORD: "khmt2026",

  // 6. Thông tin liên hệ hiển thị ở Footer & Poster/Standee in ấn
  CONTACT_LINES: [
    "Bộ môn Khoa học Máy tính — Khoa Công nghệ Thông tin — Trường ĐH Nguyễn Tất Thành",
    "Cơ sở An Phú Đông: 331 Quốc lộ 1A, P. An Phú Đông, Q.12, TP.HCM | Cơ sở Q.4: 300A Nguyễn Tất Thành, Q.4",
    "Tư vấn tuyển sinh & Trải nghiệm STEM: Khoacntt@ntt.edu.vn | https://cntt.ntt.edu.vn"
  ]
};

if (window.STEM_CONFIG) { window.STEM_CONFIG.STATIC_HOSTING = true; }
