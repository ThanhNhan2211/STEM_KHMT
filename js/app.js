/**
 * BỘ ĐIỀU PHỐI TRUNG TÂM - TRẠM TRẢI NGHIỆM STEM KHMT (NTTU)
 * Quản lý: Điều hướng Tab, Form động đồng bộ trực tiếp Google Form (Cloudflare Function + KV + LAN Server),
 * PWA Service Worker, Hàng đợi Offline & Tự động đồng bộ khi có Internet.
 */
(function (global) {
  "use strict";

  var OVERRIDE_KEY = "stem_khmt_config_overrides_v1";
  var LEADS_KEY = "stem_khmt_leads_v1";
  var PROFILE_KEY = "stem_khmt_student_profile_v1";
  var PENDING_GFORM_KEY = "stem_khmt_pending_gform_v1";
  var FORM_SCHEMA_KEY = "stem_khmt_form_schema_v1";

  var mountedFormRegistry = [];
  var liveSchemaSyncPromise = null;

  function getConfig() {
    var base = Object.assign({}, global.STEM_CONFIG || {});
    try {
      var raw = localStorage.getItem(OVERRIDE_KEY);
      if (raw) {
        var ov = JSON.parse(raw);
        Object.keys(ov).forEach(function (k) {
          if (ov[k] !== undefined && ov[k] !== null && String(ov[k]).trim() !== "") {
            base[k] = ov[k];
          }
        });
      }
    } catch (e) {}
    return base;
  }

  function saveOverrides(obj) {
    try {
      var raw = localStorage.getItem(OVERRIDE_KEY);
      var cur = raw ? JSON.parse(raw) : {};
      var merged = Object.assign({}, cur, obj || {});
      localStorage.setItem(OVERRIDE_KEY, JSON.stringify(merged));
    } catch (e) {}
  }

  function getCachedFormSchema() {
    try {
      var raw = localStorage.getItem(FORM_SCHEMA_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveCachedFormSchema(schema) {
    try {
      localStorage.setItem(FORM_SCHEMA_KEY, JSON.stringify(schema));
    } catch (e) {}
  }

  function validatePhone(phone) {
    var clean = String(phone || "").replace(/[\s\.\-\(\)]/g, "");
    return /^(\+84|0)\d{8,10}$/.test(clean);
  }

  function escapeHtmlAttr(str) {
    return String(str || "").replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }

  function normalizeTextForMatch(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/thuuật/g, "thuật")
      .replace(/\s+/g, " ")
      .trim();
  }

  function matchMajorOption(targetMajor, options) {
    if (!targetMajor || !Array.isArray(options) || !options.length) return "";
    var tNorm = normalizeTextForMatch(targetMajor);
    for (var i = 0; i < options.length; i++) {
      if (normalizeTextForMatch(options[i]) === tNorm) return options[i];
    }
    for (var j = 0; j < options.length; j++) {
      var oNorm = normalizeTextForMatch(options[j]);
      if (oNorm.indexOf(tNorm) !== -1 || tNorm.indexOf(oNorm) !== -1) return options[j];
    }
    return "";
  }

  function inferFieldRole(label, type) {
    var s = String(label || "").toLowerCase();
    if (/điện thoại|sđt|sdt|phone|zalo/.test(s)) return "phone";
    if (/họ và tên|họ tên|fullname|name/.test(s)) return "name";
    if (/địa chỉ|trường|lớp|address|school/.test(s)) return "address";
    if (/ngành|chuyên ngành|major/.test(s)) return "major";
    if (/email|mail/.test(s) || type === "email") return "email";
    return "extra";
  }

  function normalizeGoogleFormUrl(rawUrl, fallbackResponseUrl) {
    var clean = String(rawUrl || "").trim();
    if (!clean) return null;
    var baseNoQuery = clean.split("?")[0].split("#")[0].replace(/\/+$/, "");
    var dMatch = baseNoQuery.match(/^(https:\/\/docs\.google\.com\/forms\/d\/e\/[^\/]+)(?:\/(viewform|formResponse|edit))?$/i);
    if (dMatch) {
      return {
        VIEW_URL: dMatch[1] + "/viewform",
        RESPONSE_URL: dMatch[1] + "/formResponse"
      };
    }
    var responseUrl = fallbackResponseUrl || clean;
    if (/\/viewform$/i.test(baseNoQuery)) {
      responseUrl = baseNoQuery.replace(/\/viewform$/i, "/formResponse");
    } else if (/\/formResponse$/i.test(baseNoQuery)) {
      responseUrl = baseNoQuery;
    }
    return {
      VIEW_URL: clean,
      RESPONSE_URL: responseUrl
    };
  }

  function getStudentProfile() {
    try {
      var raw = localStorage.getItem(PROFILE_KEY);
      var empty = { ho_ten: "", truong_thpt: "", lop: "", so_dien_thoai: "", dia_chi: "", nganh_hoc: "", email: "", extra_entries: {} };
      if (!raw) return empty;
      return Object.assign(empty, JSON.parse(raw) || {});
    } catch (e) {
      return { ho_ten: "", truong_thpt: "", lop: "", so_dien_thoai: "", dia_chi: "", nganh_hoc: "", email: "", extra_entries: {} };
    }
  }

  function saveStudentProfile(p) {
    var cur = getStudentProfile();
    var merged = {
      ho_ten: (p.ho_ten !== undefined ? p.ho_ten : cur.ho_ten) || "",
      truong_thpt: (p.truong_thpt !== undefined ? p.truong_thpt : cur.truong_thpt) || "",
      lop: (p.lop !== undefined ? p.lop : cur.lop) || "",
      so_dien_thoai: (p.so_dien_thoai !== undefined ? p.so_dien_thoai : cur.so_dien_thoai) || "",
      dia_chi: (p.dia_chi !== undefined ? p.dia_chi : cur.dia_chi) || "",
      nganh_hoc: (p.nganh_hoc !== undefined ? p.nganh_hoc : cur.nganh_hoc) || "",
      email: (p.email !== undefined ? p.email : cur.email) || "",
      extra_entries: Object.assign({}, cur.extra_entries || {}, p.extra_entries || {})
    };
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(merged)); } catch (e) {}
    return merged;
  }

  function buildDefaultFieldsFromEntries(entries) {
    var e = entries || {};
    return [
      { entry: e.ho_ten || "entry.1967362687", label: "Họ và tên", type: "text", required: true, role: "name", placeholder: "VD: Nguyễn Minh Anh", options: [] },
      { entry: e.so_dien_thoai || "entry.870549244", label: "Số điện thoại", type: "tel", required: true, role: "phone", placeholder: "VD: 0901234567", options: [] },
      { entry: e.dia_chi || "entry.657824360", label: "Địa chỉ", type: "text", required: true, role: "address", placeholder: "VD: Cà Mau (hoặc Trường THPT - Lớp)", options: [] },
      { entry: e.nganh_hoc || "entry.2106053461", label: "Ngành học em quan tâm", type: "checkbox", required: true, role: "major", placeholder: "", options: ["Khoa học máy tính", "Mạng máy tính  và Truyền thông dữ liệu", "Kỹ thuuật phần mềm", "Trí tuệ nhân tạo", "Công nghệ thông tin", "An ninh mạng"] }
    ];
  }

  function getGoogleFormConfig() {
    var cfg = getConfig();
    if (!cfg || !cfg.GOOGLE_FORM) return null;
    var base = cfg.GOOGLE_FORM;
    var gf = {
      TITLE: base.TITLE || "Google Form",
      VIEW_URL: base.VIEW_URL || "",
      RESPONSE_URL: base.RESPONSE_URL || "",
      ENTRIES: Object.assign({}, base.ENTRIES || {}),
      FIELDS: Array.isArray(base.FIELDS) && base.FIELDS.length
        ? base.FIELDS.slice()
        : buildDefaultFieldsFromEntries(base.ENTRIES)
    };

    var cached = getCachedFormSchema();
    if (cached && Array.isArray(cached.fields) && cached.fields.length) {
      if (cached.title) gf.TITLE = cached.title;
      if (cached.view_url) gf.VIEW_URL = cached.view_url;
      if (cached.response_url) gf.RESPONSE_URL = cached.response_url;
      gf.FIELDS = cached.fields.map(function (f) {
        return {
          entry: f.entry,
          label: f.label || f.entry,
          type: f.type || "text",
          required: !!f.required,
          role: f.role || inferFieldRole(f.label, f.type),
          placeholder: f.placeholder || "",
          options: Array.isArray(f.options) ? f.options.slice() : []
        };
      });
    }

    if (cfg.GOOGLE_FORM_VIEW_URL) gf.VIEW_URL = cfg.GOOGLE_FORM_VIEW_URL;
    if (cfg.GOOGLE_FORM_RESPONSE_URL) gf.RESPONSE_URL = cfg.GOOGLE_FORM_RESPONSE_URL;
    return gf;
  }

  function schemaSignature(gf) {
    if (!gf) return "";
    return JSON.stringify({
      v: gf.VIEW_URL,
      r: gf.RESPONSE_URL,
      f: (gf.FIELDS || []).map(function (x) {
        return [x.entry, x.label, x.type, x.required, x.options];
      })
    });
  }

  function applySchemaFromApiData(data) {
    if (!data || !data.ok || !Array.isArray(data.fields) || !data.fields.length) return false;
    var prevSig = schemaSignature(getGoogleFormConfig());
    saveCachedFormSchema({
      title: data.title || "Google Form",
      view_url: data.view_url || "",
      response_url: data.response_url || "",
      fields: data.fields,
      fetched_at: Date.now()
    });
    if (data.view_url && data.response_url) {
      saveOverrides({
        GOOGLE_FORM_VIEW_URL: data.view_url,
        GOOGLE_FORM_RESPONSE_URL: data.response_url
      });
    }
    var nextGf = getGoogleFormConfig();
    var nextSig = schemaSignature(nextGf);
    if (prevSig !== nextSig) {
      remountRegisteredFormCards();
    }
    return true;
  }

  function syncLiveFormSchema(opts) {
    var options = opts || {};
    if (window.location.protocol === "file:") return Promise.resolve(false);
    if (global.navigator && global.navigator.onLine === false) return Promise.resolve(false);

    var cfg = getConfig();
    if (cfg && cfg.DISABLE_PARSE_FORM) return Promise.resolve(false);
    if (!options.force && liveSchemaSyncPromise) return liveSchemaSyncPromise;

    var cached = getCachedFormSchema();
    if (!options.force && cached && cached.fetched_at && (Date.now() - cached.fetched_at < 5 * 60 * 1000)) {
      return Promise.resolve(true);
    }

    var endpoint = "/api/parse-form" + (options.refresh ? "?refresh=1" : "");
    liveSchemaSyncPromise = fetch(endpoint, { method: "GET" })
      .then(function (r) {
        if (!r.ok) return null;
        return r.json();
      })
      .then(function (data) {
        if (data && data.ok) {
          return applySchemaFromApiData(data);
        }
        return false;
      })
      .catch(function () {
        return false;
      });

    return liveSchemaSyncPromise;
  }

  function getPendingGoogleForms() {
    try {
      var raw = localStorage.getItem(PENDING_GFORM_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function savePendingGoogleForms(list) {
    try {
      localStorage.setItem(PENDING_GFORM_KEY, JSON.stringify(list || []));
    } catch (e) {}
  }

  function enqueuePendingGoogleForm(rec) {
    var list = getPendingGoogleForms();
    var exists = list.some(function (item) { return item && item.id && item.id === rec.id; });
    if (!exists) {
      list.push(rec);
      savePendingGoogleForms(list);
    }
    updateNetworkStatusBar();
    return list.length;
  }

  function updateNetworkStatusBar() {
    var bar = document.getElementById("network-status-bar");
    if (!bar) return;
    var pending = getPendingGoogleForms().length;
    var isOffline = (global.navigator && global.navigator.onLine === false);

    if (isOffline) {
      bar.style.display = "flex";
      bar.className = "network-status-bar offline";
      bar.innerHTML =
        '<span>📶 <strong>Đang ngoại tuyến (Offline):</strong> Em vẫn chơi 2 game &amp; gửi thông tin bình thường' +
        (pending > 0 ? (' — đang giữ <strong>' + pending + '</strong> phiếu chờ đồng bộ.') : '.') +
        '</span>';
      return;
    }

    if (pending > 0) {
      bar.style.display = "flex";
      bar.className = "network-status-bar syncing";
      bar.innerHTML =
        '<span>☁️ Có <strong>' + pending + '</strong> phiếu ngoại tuyến đang chờ đồng bộ lên Google Form.</span>' +
        '<button type="button" id="btn-bar-sync-now" class="btn btn-sm btn-primary">☁️ Đồng bộ ngay</button>';
      var btn = document.getElementById("btn-bar-sync-now");
      if (btn) {
        btn.addEventListener("click", function () {
          btn.disabled = true;
          btn.textContent = "⏳ Đang đồng bộ...";
          flushPendingGoogleForms().then(function () {
            updateNetworkStatusBar();
          });
        });
      }
      return;
    }

    bar.style.display = "none";
    bar.className = "network-status-bar";
    bar.innerHTML = "";
  }

  function registerServiceWorker() {
    if (window.location.protocol === "file:") return;
    if (!("serviceWorker" in navigator)) return;
    try {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    } catch (e) {}
  }

  function hasLocalServerApi() {
    var cfg = getConfig();
    if (cfg && cfg.STATIC_HOSTING) return false;
    if (window.location.protocol !== "http:") return false;
    var h = window.location.hostname || "";
    return h === "127.0.0.1" || h === "localhost" || /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
  }

  function backupLeadToLocalServer(rec) {
    if (!hasLocalServerApi()) return;
    try {
      fetch("/api/save-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json;charset=UTF-8" },
        body: JSON.stringify(rec)
      }).catch(function () {});
    } catch (e) {}
  }

  function buildGoogleFormParams(gf, rec) {
    var params = new URLSearchParams();
    if (rec.entries && typeof rec.entries === "object") {
      Object.keys(rec.entries).forEach(function (entryKey) {
        var val = rec.entries[entryKey];
        if (Array.isArray(val)) {
          val.forEach(function (sub) {
            if (String(sub || "").trim() !== "") params.append(entryKey, String(sub));
          });
        } else if (val !== undefined && val !== null && String(val).trim() !== "") {
          params.append(entryKey, String(val));
        }
      });
    } else {
      var entries = (gf && gf.ENTRIES) || {};
      if (entries.ho_ten) params.append(entries.ho_ten, rec.ho_ten || "");
      if (entries.so_dien_thoai) params.append(entries.so_dien_thoai, rec.so_dien_thoai || "");
      if (entries.dia_chi) params.append(entries.dia_chi, rec.dia_chi || "");
      if (entries.nganh_hoc) params.append(entries.nganh_hoc, rec.nganh_hoc || "");
    }
    params.append("submit", "Submit");
    return params;
  }

  function submitToGoogleForm(data) {
    var gf = getGoogleFormConfig();
    var recId = (data && data.id) ? data.id : ("gf_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8));
    var hoTen = String((data && data.ho_ten) || "").trim();
    var sdt = String((data && data.so_dien_thoai) || "").trim();
    var diaChi = String((data && data.dia_chi) || "").trim();
    var nganhHoc = String((data && data.nganh_hoc) || "").trim();
    var entriesMap = (data && data.entries && typeof data.entries === "object") ? data.entries : null;
    var responseUrl = (data && data.response_url) || (gf && gf.RESPONSE_URL) || "";

    if (!gf || !responseUrl || (!entriesMap && (!hoTen || !sdt || !diaChi))) {
      return { status: "disabled", id: recId };
    }

    var rec = {
      id: recId,
      timestamp: (data && data.timestamp) || new Date().toLocaleString("vi-VN"),
      ho_ten: hoTen,
      so_dien_thoai: sdt,
      dia_chi: diaChi,
      nganh_hoc: nganhHoc,
      entries: entriesMap,
      response_url: responseUrl,
      extra_summary: (data && data.extra_summary) || "",
      nguon: (data && data.nguon) || "",
      ghi_chu: (data && data.ghi_chu) || ""
    };

    var isOffline = (global.navigator && global.navigator.onLine === false);
    if (isOffline) {
      enqueuePendingGoogleForm(rec);
      backupLeadToLocalServer(Object.assign({ synced_to_gform: false }, rec));
      return { status: "queued_offline", id: recId };
    }

    try {
      var params = buildGoogleFormParams(gf, rec);
      fetch(responseUrl, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: params.toString()
      }).then(function () {
        backupLeadToLocalServer(Object.assign({ synced_to_gform: true }, rec));
      }).catch(function () {
        enqueuePendingGoogleForm(rec);
        backupLeadToLocalServer(Object.assign({ synced_to_gform: false }, rec));
      });
      return { status: "sent", id: recId };
    } catch (e) {
      enqueuePendingGoogleForm(rec);
      backupLeadToLocalServer(Object.assign({ synced_to_gform: false }, rec));
      return { status: "queued_offline", id: recId };
    }
  }

  function flushPendingGoogleForms() {
    var gf = getGoogleFormConfig();
    var queue = getPendingGoogleForms();
    if (!queue.length || !gf || !gf.RESPONSE_URL) {
      return Promise.resolve({ synced: 0, remaining: queue.length });
    }
    if (global.navigator && global.navigator.onLine === false) {
      return Promise.resolve({ synced: 0, remaining: queue.length });
    }

    var remaining = [];
    var syncedCount = 0;
    var tasks = queue.map(function (item) {
      try {
        var targetUrl = (item && item.response_url) || gf.RESPONSE_URL;
        var params = buildGoogleFormParams(gf, item);
        return fetch(targetUrl, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
          body: params.toString()
        }).then(function () {
          syncedCount++;
        }).catch(function () {
          remaining.push(item);
        });
      } catch (e) {
        remaining.push(item);
        return Promise.resolve();
      }
    });

    return Promise.all(tasks).then(function () {
      savePendingGoogleForms(remaining);
      updateNetworkStatusBar();
      return { synced: syncedCount, remaining: remaining.length };
    });
  }

  function setGoogleFormCardState(idPrefix, stateOpts) {
    var p = idPrefix || "gf";
    var card = document.getElementById(p + "-card");
    var banner = document.getElementById(p + "-score-banner");
    var submitBtn = document.getElementById(p + "-submit");
    if (!card || !banner || !submitBtn) return;

    var opts = stateOpts || {};
    card.classList.toggle("highlight", !!opts.highlight);
    if (opts.bannerHtml) {
      banner.style.display = "block";
      banner.innerHTML = opts.bannerHtml;
    } else if (opts.bannerHtml === "") {
      banner.style.display = "none";
      banner.innerHTML = "";
    }
    if (opts.allowResubmit) {
      submitBtn.disabled = false;
    }
    if (opts.submitText && !submitBtn.disabled) {
      submitBtn.textContent = opts.submitText;
    }
  }

  function readCardFieldValues(cardEl) {
    var map = {};
    if (!cardEl) return map;
    cardEl.querySelectorAll("[data-gf-entry]").forEach(function (el) {
      var entry = el.getAttribute("data-gf-entry");
      var tag = (el.tagName || "").toLowerCase();
      var type = (el.getAttribute("type") || "").toLowerCase();
      if (tag === "input" && type === "checkbox") {
        if (!Array.isArray(map[entry])) map[entry] = [];
        if (el.checked) map[entry].push(el.value);
      } else if (tag === "input" && type === "radio") {
        if (el.checked) map[entry] = el.value;
      } else {
        map[entry] = el.value;
      }
    });
    return map;
  }

  function registerMountedCard(container, options) {
    mountedFormRegistry = mountedFormRegistry.filter(function (item) {
      return item && item.container && document.body.contains(item.container) && item.container !== container;
    });
    mountedFormRegistry.push({ container: container, options: options });
  }

  function remountRegisteredFormCards() {
    mountedFormRegistry = mountedFormRegistry.filter(function (item) {
      return item && item.container && document.body.contains(item.container);
    });
    mountedFormRegistry.forEach(function (item) {
      var existingCard = document.getElementById((item.options.idPrefix || "gf") + "-card");
      var savedDraft = existingCard ? readCardFieldValues(existingCard) : null;
      var submitBtn = existingCard ? document.getElementById((item.options.idPrefix || "gf") + "-submit") : null;
      if (submitBtn && submitBtn.disabled) return;
      mountGoogleFormCard(item.container, Object.assign({}, item.options, { _draftValues: savedDraft, _skipRegister: true }));
    });
  }

  function renderSingleFieldControl(p, field, idx, initialVal) {
    var fieldId = p + "-f-" + idx;
    var labelHtml =
      '<label class="gf-field-label" for="' + fieldId + '">' +
        escapeHtmlAttr(field.label) + (field.required ? ' <span style="color:#be123c;">*</span>' : '') +
      '</label>';
    var roleAttr = ' data-gf-entry="' + escapeHtmlAttr(field.entry) + '" data-gf-role="' + escapeHtmlAttr(field.role || "extra") + '" data-gf-label="' + escapeHtmlAttr(field.label) + '"' + (field.required ? ' data-gf-required="1"' : '');

    if (field.type === "textarea") {
      return '<div class="gf-field-group">' + labelHtml +
        '<textarea id="' + fieldId + '" class="form-input gf-textarea"' + roleAttr + ' placeholder="' + escapeHtmlAttr(field.placeholder || "Nhập nội dung...") + '">' + escapeHtmlAttr(initialVal || "") + '</textarea>' +
      '</div>';
    }

    if (field.type === "select") {
      var opts = Array.isArray(field.options) ? field.options : [];
      var selected = Array.isArray(initialVal) ? (initialVal[0] || "") : (initialVal || "");
      return '<div class="gf-field-group">' + labelHtml +
        '<select id="' + fieldId + '" class="form-input"' + roleAttr + '>' +
          opts.map(function (opt) {
            var disp = String(opt).replace(/\s+/g, " ").trim();
            return '<option value="' + escapeHtmlAttr(opt) + '"' + (opt === selected ? ' selected' : '') + '>' + escapeHtmlAttr(disp) + '</option>';
          }).join("") +
        '</select>' +
      '</div>';
    }

    if (field.type === "checkbox" || field.type === "radio") {
      var choices = Array.isArray(field.options) ? field.options : [];
      var selectedArr = Array.isArray(initialVal) ? initialVal : (initialVal ? [initialVal] : []);
      var inputType = field.type;
      var groupName = p + "-grp-" + idx;
      return '<div class="gf-field-group">' +
        '<div class="gf-field-label">' + escapeHtmlAttr(field.label) + (field.required ? ' <span style="color:#be123c;">*</span>' : '') + '</div>' +
        '<div class="gf-choice-group">' +
          choices.map(function (opt, cIdx) {
            var isChecked = selectedArr.indexOf(opt) !== -1;
            var disp = String(opt).replace(/\s+/g, " ").trim();
            return '<label class="gf-choice-item' + (isChecked ? ' checked' : '') + '">' +
              '<input type="' + inputType + '" name="' + groupName + '" id="' + fieldId + '-' + cIdx + '"' +
                roleAttr + ' value="' + escapeHtmlAttr(opt) + '"' + (isChecked ? ' checked' : '') + '>' +
              '<span>' + escapeHtmlAttr(disp) + '</span>' +
            '</label>';
          }).join("") +
        '</div>' +
      '</div>';
    }

    var htmlType = (field.type === "tel" || field.type === "email") ? field.type : "text";
    var ph = field.placeholder || (field.role === "phone" ? "VD: 0901234567" : (field.role === "email" ? "VD: hocsinh@gmail.com" : "Nhập " + field.label.toLowerCase() + "..."));
    var strVal = Array.isArray(initialVal) ? (initialVal[0] || "") : (initialVal || "");
    return '<div class="gf-field-group">' + labelHtml +
      '<input type="' + htmlType + '" id="' + fieldId + '" class="form-input"' + roleAttr + ' value="' + escapeHtmlAttr(strVal) + '" placeholder="' + escapeHtmlAttr(ph) + '">' +
    '</div>';
  }

  function resolveInitialFieldValue(field, prof, opts, draftValues) {
    if (draftValues && draftValues[field.entry] !== undefined) {
      return draftValues[field.entry];
    }
    if (field.role === "name") return prof.ho_ten || "";
    if (field.role === "phone") return prof.so_dien_thoai || "";
    if (field.role === "address") {
      return prof.dia_chi || [prof.truong_thpt, prof.lop ? ("Lớp " + prof.lop) : ""].filter(Boolean).join(" - ");
    }
    if (field.role === "email") return prof.email || "";
    if (field.role === "major") {
      var candidate = opts.defaultMajor || prof.nganh_hoc || "";
      if (candidate && Array.isArray(field.options) && field.options.length) {
        var matched = matchMajorOption(candidate, field.options);
        if (matched) return field.type === "checkbox" ? [matched] : matched;
      }
      if (prof.extra_entries && prof.extra_entries[field.entry]) {
        return prof.extra_entries[field.entry];
      }
      return field.type === "checkbox" ? [] : "";
    }
    if (prof.extra_entries && prof.extra_entries[field.entry] !== undefined) {
      return prof.extra_entries[field.entry];
    }
    return field.type === "checkbox" ? [] : "";
  }

  function mountGoogleFormCard(container, options) {
    if (!container) return null;
    var opts = options || {};
    var p = opts.idPrefix || "gf";
    var prof = getStudentProfile();
    var gfCfg = getGoogleFormConfig();
    var viewUrl = (gfCfg && gfCfg.VIEW_URL) ? gfCfg.VIEW_URL : "";
    var formTitle = (gfCfg && gfCfg.TITLE) ? gfCfg.TITLE : "STEM - Cà Mau";
    var fields = (gfCfg && Array.isArray(gfCfg.FIELDS) && gfCfg.FIELDS.length)
      ? gfCfg.FIELDS
      : buildDefaultFieldsFromEntries(gfCfg && gfCfg.ENTRIES);
    var defaultSubmitText = opts.submitText || "🚀 Gửi thông tin tham gia & Quan tâm CNTT";

    var existing = document.getElementById(p + "-card");
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }

    if (!opts._skipRegister) {
      registerMountedCard(container, opts);
    }

    var fieldsHtml = "";
    var i = 0;
    while (i < fields.length) {
      var f1 = fields[i];
      var isCompact1 = (f1.type === "text" || f1.type === "tel" || f1.type === "email" || f1.type === "select");
      var f2 = (i + 1 < fields.length) ? fields[i + 1] : null;
      var isCompact2 = f2 && (f2.type === "text" || f2.type === "tel" || f2.type === "email" || f2.type === "select");

      if (isCompact1 && isCompact2) {
        var v1 = resolveInitialFieldValue(f1, prof, opts, opts._draftValues);
        var v2 = resolveInitialFieldValue(f2, prof, opts, opts._draftValues);
        fieldsHtml += '<div class="grid-2">' +
          renderSingleFieldControl(p, f1, i, v1) +
          renderSingleFieldControl(p, f2, i + 1, v2) +
        '</div>';
        i += 2;
      } else {
        var vSingle = resolveInitialFieldValue(f1, prof, opts, opts._draftValues);
        fieldsHtml += renderSingleFieldControl(p, f1, i, vSingle);
        i += 1;
      }
    }

    var card = document.createElement("div");
    card.id = p + "-card";
    card.className = "g1-form-card stem-gform-card" + (opts.highlight ? " highlight" : "");
    card.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px;">' +
        '<div style="font-weight:800;color:#002b55;font-size:1.02rem;">' + escapeHtmlAttr(opts.title || "📝 Phiếu Thông tin Tham gia & Tư vấn Ngành CNTT") + '</div>' +
        '<span class="pill">📋 Google Form: ' + escapeHtmlAttr(formTitle) + '</span>' +
      '</div>' +
      '<p style="margin:0 0 10px;font-size:0.86rem;color:#475569;">' +
        escapeHtmlAttr(opts.subtitle || "Điền thông tin để tham gia nhận quà, ghi danh & nhận tư vấn 6 ngành Khoa CNTT – ĐH Nguyễn Tất Thành:") +
      '</p>' +
      '<div id="' + p + '-score-banner" class="gform-highlight-banner" style="display:' + (opts.highlightBannerHtml ? "block" : "none") + ';">' +
        (opts.highlightBannerHtml || "") +
      '</div>' +
      '<div style="display:grid;gap:9px;">' +
        fieldsHtml +
        '<div class="g1-form-actions">' +
          '<button type="button" id="' + p + '-submit" class="btn btn-primary">' + escapeHtmlAttr(defaultSubmitText) + '</button>' +
          (viewUrl ? '<a id="' + p + '-viewlink" href="' + escapeHtmlAttr(viewUrl) + '" target="_blank" rel="noopener" class="btn btn-sm btn-outline">🔗 Mở Google Form gốc</a>' : '') +
          '<button type="button" id="' + p + '-reset" class="btn btn-sm btn-outline" style="display:none;">🔄 Nhập cho bạn khác</button>' +
        '</div>' +
        '<div id="' + p + '-msg" style="font-size:0.88rem;font-weight:700;"></div>' +
      '</div>';

    container.appendChild(card);

    card.querySelectorAll(".gf-choice-item input").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var nameAttr = inp.getAttribute("name");
        if (inp.type === "radio" && nameAttr) {
          card.querySelectorAll('input[name="' + nameAttr + '"]').forEach(function (sib) {
            if (sib.parentNode) sib.parentNode.classList.toggle("checked", sib.checked);
          });
        } else if (inp.parentNode) {
          inp.parentNode.classList.toggle("checked", inp.checked);
        }
      });
    });

    var submitBtn = document.getElementById(p + "-submit");
    var resetBtn = document.getElementById(p + "-reset");
    var msgEl = document.getElementById(p + "-msg");

    submitBtn.addEventListener("click", function () {
      var latestGf = getGoogleFormConfig();
      var activeFields = (latestGf && latestGf.FIELDS) ? latestGf.FIELDS : fields;
      var valuesByEntry = readCardFieldValues(card);

      var hoTen = "";
      var sdt = "";
      var diaChi = "";
      var nganhHoc = "";
      var emailVal = "";
      var extraParts = [];

      for (var k = 0; k < activeFields.length; k++) {
        var f = activeFields[k];
        var rawV = valuesByEntry[f.entry];
        var isEmpty = Array.isArray(rawV) ? rawV.length === 0 : !String(rawV || "").trim();
        if (f.required && isEmpty) {
          msgEl.style.color = "#be123c";
          msgEl.textContent = "⚠️ Em vui lòng điền / chọn mục \"" + f.label + "\" nhé!";
          return;
        }
        var strVal = Array.isArray(rawV) ? rawV.join(", ") : String(rawV || "").trim();
        if (f.role === "phone" && strVal && !validatePhone(strVal)) {
          msgEl.style.color = "#be123c";
          msgEl.textContent = "⚠️ Số điện thoại chưa đúng (VD: 0901234567). Em kiểm tra lại nhé!";
          return;
        }
        if (f.role === "name") hoTen = strVal;
        else if (f.role === "phone") sdt = strVal;
        else if (f.role === "address") diaChi = strVal;
        else if (f.role === "major") nganhHoc = strVal;
        else if (f.role === "email") {
          emailVal = strVal;
          if (strVal) extraParts.push(f.label + ": " + strVal);
        } else if (strVal) {
          extraParts.push(f.label + ": " + strVal);
        }
      }

      if (!hoTen) hoTen = "Học sinh";
      if (!diaChi && extraParts.length) diaChi = extraParts[0];

      saveStudentProfile({
        ho_ten: hoTen,
        so_dien_thoai: sdt,
        dia_chi: diaChi,
        truong_thpt: diaChi,
        nganh_hoc: nganhHoc,
        email: emailVal,
        extra_entries: valuesByEntry
      });

      var noteVal = typeof opts.getNote === "function" ? opts.getNote() : (opts.extraNote || "");
      var extraSummary = extraParts.join(" | ");
      var submitResult = submitToGoogleForm({
        ho_ten: hoTen,
        so_dien_thoai: sdt,
        dia_chi: diaChi,
        nganh_hoc: nganhHoc,
        entries: valuesByEntry,
        response_url: latestGf ? latestGf.RESPONSE_URL : "",
        extra_summary: extraSummary,
        nguon: opts.sourceLabel || "Mini-game STEM",
        ghi_chu: noteVal
      });

      saveLead({
        ho_ten: hoTen,
        truong_thpt: diaChi,
        lop: "",
        dia_chi: diaChi,
        so_dien_thoai: sdt,
        nguon: opts.sourceLabel || "Mini-game STEM",
        nganh_quan_tam: nganhHoc,
        nganh_hoc: nganhHoc,
        ghi_chu: [noteVal, extraSummary].filter(Boolean).join(" | ")
      }, { skipGoogleForm: true });

      var extraSuffix = "";
      if (typeof opts.onSubmitted === "function") {
        extraSuffix = opts.onSubmitted({
          ho_ten: hoTen,
          so_dien_thoai: sdt,
          dia_chi: diaChi,
          nganh_hoc: nganhHoc,
          entries: valuesByEntry,
          postedForm: submitResult.status === "sent",
          gformStatus: submitResult.status
        }) || "";
      }

      submitBtn.disabled = true;
      resetBtn.style.display = "inline-flex";
      msgEl.style.color = "#059669";

      if (submitResult.status === "sent") {
        submitBtn.textContent = "✅ Đã gửi Google Form '" + formTitle + "'!";
        msgEl.textContent = "✅ Đã gửi thông tin thành công về Google Form '" + formTitle + "'" + extraSuffix;
      } else if (submitResult.status === "queued_offline") {
        submitBtn.textContent = "✅ Đã lưu hồ sơ Offline (chờ đồng bộ)!";
        msgEl.textContent = "✅ Đã lưu thông tin thành công (Chế độ Ngoại tuyến — tự động đồng bộ về Google Form khi có mạng)" + extraSuffix;
      } else {
        submitBtn.textContent = "✅ Đã lưu thông tin trên máy!";
        msgEl.textContent = "✅ Đã lưu thông tin tham gia trên máy" + extraSuffix;
      }
    });

    resetBtn.addEventListener("click", function () {
      card.querySelectorAll("[data-gf-entry]").forEach(function (el) {
        if (el.type === "checkbox" || el.type === "radio") {
          el.checked = false;
          if (el.parentNode) el.parentNode.classList.remove("checked");
        } else if (el.tagName === "SELECT") {
          el.selectedIndex = 0;
        } else {
          el.value = "";
        }
      });
      saveStudentProfile({ ho_ten: "", so_dien_thoai: "", dia_chi: "", truong_thpt: "", lop: "", nganh_hoc: "", email: "", extra_entries: {} });
      submitBtn.disabled = false;
      submitBtn.textContent = opts.getSubmitText ? opts.getSubmitText() : defaultSubmitText;
      resetBtn.style.display = "none";
      msgEl.textContent = "";
      if (typeof opts.onReset === "function") {
        opts.onReset();
      }
    });

    return card;
  }

  function getLeads() {
    try {
      var raw = localStorage.getItem(LEADS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveLead(lead, skipWebhookOrOpts) {
    var opts = (skipWebhookOrOpts && typeof skipWebhookOrOpts === "object")
      ? skipWebhookOrOpts
      : { skipWebhook: !!skipWebhookOrOpts, skipGoogleForm: false };
    var diaChi = lead.dia_chi || [lead.truong_thpt, lead.lop ? ("Lớp " + lead.lop) : ""].filter(Boolean).join(" - ");
    var rec = {
      timestamp: lead.timestamp || new Date().toLocaleString("vi-VN"),
      ho_ten: lead.ho_ten || "",
      truong_thpt: lead.truong_thpt || "",
      lop: lead.lop || "",
      dia_chi: diaChi,
      so_dien_thoai: lead.so_dien_thoai || "",
      nguon: lead.nguon || "Form Tuyển sinh",
      nganh_quan_tam: lead.nganh_quan_tam || "",
      ghi_chu: lead.ghi_chu || ""
    };
    var list = getLeads();
    list.push(rec);
    try { localStorage.setItem(LEADS_KEY, JSON.stringify(list)); } catch (e) {}
    if (!opts.skipWebhook) {
      postWebhook(Object.assign({ type: "lead" }, rec));
    }
    if (!opts.skipGoogleForm) {
      var res = submitToGoogleForm({
        ho_ten: rec.ho_ten,
        so_dien_thoai: rec.so_dien_thoai,
        dia_chi: diaChi,
        nganh_hoc: lead.nganh_hoc || rec.nganh_quan_tam,
        nguon: rec.nguon,
        ghi_chu: rec.ghi_chu,
        timestamp: rec.timestamp
      });
      rec._gformStatus = res.status;
    }
    return rec;
  }

  function postWebhook(payload) {
    var cfg = getConfig();
    var url = (cfg.GSHEET_WEBHOOK_URL || "").trim();
    if (!url) return false;
    try {
      fetch(url, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      }).catch(function () {});
      return true;
    } catch (e) {
      return false;
    }
  }

  function switchTab(tabId, skipHash) {
    var valid = ["quiz", "games", "demos"];
    if (valid.indexOf(tabId) === -1) tabId = "quiz";

    if (tabId !== "demos" && global.StemDemos && global.StemDemos.stopAll) {
      global.StemDemos.stopAll();
    }

    document.querySelectorAll(".nav-tab").forEach(function (t) {
      t.classList.toggle("active", t.getAttribute("data-tab") === tabId);
    });
    document.querySelectorAll(".tab-panel").forEach(function (p) {
      p.classList.toggle("active", p.id === "panel-" + tabId);
    });

    if (tabId === "demos" && global.StemDemos && global.StemDemos.activateIfVisible) {
      global.StemDemos.activateIfVisible();
    }
    if (!skipHash && window.location.hash !== "#" + tabId) {
      try { history.replaceState(null, "", "#" + tabId); } catch (e) { window.location.hash = tabId; }
    }
  }

  function downloadCSV(filename, headers, rows) {
    var escapeCell = function (val) {
      var s = String(val === undefined || val === null ? "" : val).replace(/"/g, '""');
      return '"' + s + '"';
    };
    var lines = [headers.map(escapeCell).join(",")];
    rows.forEach(function (r) {
      lines.push(r.map(escapeCell).join(","));
    });
    var bom = "\uFEFF";
    var blob = new Blob([bom + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function setupRegisterModal() {
    var modal = document.getElementById("register-modal");
    var openBtn = document.getElementById("btn-open-register");
    var closeBtn = document.getElementById("btn-close-register");
    var host = document.getElementById("register-modal-form-host");
    if (!modal || !openBtn || !host) return;

    function renderModalForm() {
      mountGoogleFormCard(host, {
        idPrefix: "reg-gf",
        title: "📝 Phiếu Thông tin Tuyển sinh & Nhận Quà STEM",
        subtitle: "Điền thông tin khớp theo Google Form để nhận quà và tài liệu tư vấn 6 ngành Khoa CNTT – NTTU:",
        sourceLabel: "Form Đăng ký Tuyển sinh",
        submitText: "🚀 Gửi thông tin Tuyển sinh"
      });
    }

    openBtn.addEventListener("click", function () {
      renderModalForm();
      modal.classList.add("open");
      syncLiveFormSchema();
    });
    closeBtn.addEventListener("click", function () { modal.classList.remove("open"); });
    modal.addEventListener("click", function (e) {
      if (e.target === modal) modal.classList.remove("open");
    });
  }

  function setupAdminModal() {
    var modal = document.getElementById("admin-modal");
    var openBtn = document.getElementById("btn-open-admin");
    var closeBtn = document.getElementById("btn-close-admin");
    var authBox = document.getElementById("admin-auth-box");
    var panelBox = document.getElementById("admin-panel-box");
    var passInp = document.getElementById("admin-pass-input");
    var loginBtn = document.getElementById("admin-login-btn");

    function refreshStats() {
      var cfg = getConfig();
      var gf = getGoogleFormConfig();
      var gformEl = document.getElementById("cfg-gform-url");
      var driveEl = document.getElementById("cfg-drive-url");
      var webhookEl = document.getElementById("cfg-webhook-url");
      if (gformEl) gformEl.value = (gf && gf.VIEW_URL) ? gf.VIEW_URL : "";
      if (driveEl) driveEl.value = cfg.DRIVE_RESOURCE_URL || "";
      if (webhookEl) webhookEl.value = cfg.GSHEET_WEBHOOK_URL || "";

      var lCount = getLeads().length;
      var qCount = global.StemQuiz ? global.StemQuiz.getRecords().length : 0;
      var gCount = global.StemGames ? global.StemGames.getLeaderboard().length : 0;
      var colCount = (gf && Array.isArray(gf.FIELDS)) ? gf.FIELDS.length : 0;
      var pendingBrowser = getPendingGoogleForms().length;
      var statsEl = document.getElementById("admin-stats-text");
      statsEl.textContent =
        "Form: " + colCount + " cột • Trình duyệt: " + lCount + " Tuyển sinh • " + qCount + " Quiz • " + gCount + " Bảng Vàng" +
        (pendingBrowser ? (" • " + pendingBrowser + " chờ đồng bộ") : "") + ".";

      if (hasLocalServerApi()) {
        fetch("/api/offline-stats")
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (st) {
            if (st && st.ok) {
              statsEl.textContent =
                "Form: " + colCount + " cột | Trình duyệt: " + lCount + " (" + pendingBrowser + " chờ) | Laptop: " +
                st.total_saved + " CSV (" + st.pending_sync + " chờ đồng bộ).";
            }
          })
          .catch(function () {});
      }
    }

    openBtn.addEventListener("click", function () {
      authBox.style.display = "block";
      panelBox.style.display = "none";
      passInp.value = "";
      var saveMsg = document.getElementById("admin-gform-save-msg");
      if (saveMsg) saveMsg.textContent = "";
      var syncMsg = document.getElementById("admin-offline-sync-msg");
      if (syncMsg) syncMsg.textContent = "";
      modal.classList.add("open");
    });

    closeBtn.addEventListener("click", function () { modal.classList.remove("open"); });
    modal.addEventListener("click", function (e) {
      if (e.target === modal) modal.classList.remove("open");
    });

    function attemptLogin() {
      var cfg = getConfig();
      if (passInp.value.trim() === (cfg.ADMIN_PASSWORD || "khmt2026")) {
        authBox.style.display = "none";
        panelBox.style.display = "block";
        refreshStats();
      } else {
        alert("Mật khẩu quản trị không đúng.");
      }
    }

    loginBtn.addEventListener("click", attemptLogin);
    passInp.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        attemptLogin();
      }
    });

    function fallbackLocalSaveUrl(rawUrl, msgEl, gformInp) {
      var curGf = getGoogleFormConfig();
      var normalized = normalizeGoogleFormUrl(rawUrl, curGf && curGf.RESPONSE_URL);
      if (!normalized) return;
      saveOverrides({
        GOOGLE_FORM_VIEW_URL: normalized.VIEW_URL,
        GOOGLE_FORM_RESPONSE_URL: normalized.RESPONSE_URL
      });
      var cached = getCachedFormSchema();
      if (cached) {
        cached.view_url = normalized.VIEW_URL;
        cached.response_url = normalized.RESPONSE_URL;
        saveCachedFormSchema(cached);
      }
      gformInp.value = normalized.VIEW_URL;
      document.querySelectorAll('a[id$="-viewlink"]').forEach(function (a) {
        a.href = normalized.VIEW_URL;
      });
      msgEl.style.color = "#059669";
      msgEl.textContent = "✅ Đã lưu link Form mới trên trình duyệt!";
      refreshStats();
    }

    function saveNewGoogleFormUrl() {
      var gformInp = document.getElementById("cfg-gform-url");
      var msgEl = document.getElementById("admin-gform-save-msg");
      var saveBtn = document.getElementById("cfg-save-gform-btn");
      if (!gformInp || !msgEl) return;
      var rawUrl = (gformInp.value || "").trim();
      if (!/^https?:\/\/.+/i.test(rawUrl)) {
        msgEl.style.color = "#be123c";
        msgEl.textContent = "⚠️ Vui lòng nhập đường link hợp lệ (bắt đầu bằng https:// hoặc http://).";
        return;
      }

      if (window.location.protocol === "file:" || (global.navigator && global.navigator.onLine === false)) {
        fallbackLocalSaveUrl(rawUrl, msgEl, gformInp);
        return;
      }

      var cfg = getConfig();
      var cfgDisable = !!(cfg && cfg.DISABLE_PARSE_FORM);
      if (cfgDisable) {
        fallbackLocalSaveUrl(rawUrl, msgEl, gformInp);
        return;
      }

      if (saveBtn) saveBtn.disabled = true;
      msgEl.style.color = "#0369a1";
      msgEl.textContent = "⏳ Đang quét cột câu hỏi từ Google Form & lưu cấu hình...";

      fetch("/api/parse-form", {
        method: "POST",
        headers: { "Content-Type": "application/json;charset=UTF-8" },
        body: JSON.stringify({
          url: rawUrl,
          password: passInp.value.trim() || (cfg.ADMIN_PASSWORD || "khmt2026")
        })
      })
        .then(function (r) {
          if (!r.ok) return null;
          return r.json();
        })
        .then(function (data) {
          if (data && data.ok && Array.isArray(data.fields) && data.fields.length) {
            applySchemaFromApiData(data);
            gformInp.value = data.view_url || rawUrl;
            document.querySelectorAll('a[id$="-viewlink"]').forEach(function (a) {
              a.href = data.view_url || rawUrl;
            });
            msgEl.style.color = "#059669";
            msgEl.textContent =
              "✅ Đã lưu & đồng bộ " + data.fields.length + " cột câu hỏi mới!" +
              (data.kv_saved ? " (Đã lưu dùng chung cho mọi thiết bị)" : "");
            refreshStats();
          } else {
            fallbackLocalSaveUrl(rawUrl, msgEl, gformInp);
          }
        })
        .catch(function () {
          fallbackLocalSaveUrl(rawUrl, msgEl, gformInp);
        })
        .then(function () {
          if (saveBtn) saveBtn.disabled = false;
        });
    }

    var saveGformBtn = document.getElementById("cfg-save-gform-btn");
    var gformInpEl = document.getElementById("cfg-gform-url");
    if (saveGformBtn) saveGformBtn.addEventListener("click", saveNewGoogleFormUrl);
    if (gformInpEl) {
      gformInpEl.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          saveNewGoogleFormUrl();
        }
      });
    }

    document.getElementById("cfg-save-btn").addEventListener("click", function () {
      saveOverrides({
        DRIVE_RESOURCE_URL: (document.getElementById("cfg-drive-url").value || "").trim(),
        GSHEET_WEBHOOK_URL: (document.getElementById("cfg-webhook-url").value || "").trim()
      });
      alert("✅ Đã lưu cấu hình trên trình duyệt!");
    });

    var syncBtn = document.getElementById("btn-sync-offline-gform");
    if (syncBtn) {
      syncBtn.addEventListener("click", function () {
        var syncMsg = document.getElementById("admin-offline-sync-msg");
        if (global.navigator && global.navigator.onLine === false) {
          syncMsg.style.color = "#be123c";
          syncMsg.textContent = "⚠️ Thiết bị đang ngoại tuyến. Hãy kết nối Internet rồi bấm đồng bộ lại!";
          return;
        }
        syncBtn.disabled = true;
        syncMsg.style.color = "#0369a1";
        syncMsg.textContent = "⏳ Đang đồng bộ hồ sơ offline lên Google Form...";

        var browserPromise = flushPendingGoogleForms();
        var serverPromise = hasLocalServerApi()
          ? fetch("/api/sync-google-form", {
              method: "POST",
              headers: { "Content-Type": "application/json;charset=UTF-8" },
              body: JSON.stringify({})
            }).then(function (r) { return r.ok ? r.json() : { synced: 0, remaining: 0 }; }).catch(function () { return { synced: 0, remaining: 0 }; })
          : Promise.resolve({ synced: 0, remaining: 0 });

        Promise.all([browserPromise, serverPromise]).then(function (results) {
          var bRes = results[0] || { synced: 0, remaining: 0 };
          var sRes = results[1] || { synced: 0, remaining: 0 };
          var totalSynced = (bRes.synced || 0) + (sRes.synced || 0);
          var totalRemaining = (bRes.remaining || 0) + (sRes.remaining || 0);
          syncMsg.style.color = totalRemaining > 0 ? "#b45309" : "#059669";
          syncMsg.textContent = totalSynced > 0
            ? ("✅ Đã đồng bộ " + totalSynced + " hồ sơ lên Google Form! Còn chờ: " + totalRemaining + ".")
            : (totalRemaining > 0
                ? ("⚠️ Còn " + totalRemaining + " hồ sơ chưa đồng bộ được — kiểm tra lại kết nối mạng.")
                : "✅ Không có hồ sơ offline nào đang chờ đồng bộ.");
          syncBtn.disabled = false;
          refreshStats();
        });
      });
    }

    var testBtn = document.getElementById("btn-test-webhook");
    if (testBtn) {
      testBtn.addEventListener("click", function () {
        var url = (document.getElementById("cfg-webhook-url").value || "").trim();
        if (!url) {
          alert("⚠️ Thầy/Cô chưa dán URL Google Apps Script Webhook.");
          return;
        }
        saveOverrides({
          DRIVE_RESOURCE_URL: (document.getElementById("cfg-drive-url").value || "").trim(),
          GSHEET_WEBHOOK_URL: url
        });
        postWebhook({
          type: "lead",
          timestamp: new Date().toLocaleString("vi-VN"),
          ho_ten: "Thử nghiệm kết nối GV",
          truong_thpt: "THPT Demo",
          lop: "12A1",
          so_dien_thoai: "0900000000",
          nguon: "Kiểm tra Webhook",
          nganh_quan_tam: "Khoa học máy tính",
          ghi_chu: "Dòng kiểm tra từ Cấu hình GV"
        });
        alert("✅ Đã gửi 1 dòng thử nghiệm!");
      });
    }

    document.getElementById("cfg-reset-override").addEventListener("click", function () {
      localStorage.removeItem(OVERRIDE_KEY);
      localStorage.removeItem(FORM_SCHEMA_KEY);
      remountRegisteredFormCards();
      refreshStats();
      alert("Đã khôi phục theo file config.js gốc.");
    });

    var expLeadsBtn = document.getElementById("btn-export-leads-csv");
    if (expLeadsBtn) {
      expLeadsBtn.addEventListener("click", function () {
        var rows = getLeads().map(function (r) {
          return [r.timestamp, r.ho_ten, r.truong_thpt, r.lop, r.so_dien_thoai, r.nguon, r.nganh_quan_tam, r.ghi_chu];
        });
        downloadCSV("ThongTin_TuyenSinh_STEM_KHMT.csv",
          ["Thời gian", "Họ và tên", "Trường THPT", "Lớp", "Số điện thoại", "Nguồn", "Ngành quan tâm / Kết quả", "Ghi chú"],
          rows);
      });
    }

    document.getElementById("btn-export-quiz-csv").addEventListener("click", function () {
      var rows = (global.StemQuiz ? global.StemQuiz.getRecords() : []).map(function (r) {
        return [r.timestamp, r.ho_ten, r.truong_thpt, r.lop, r.so_dien_thoai || r.lien_he, r.nganh_phu_hop, r.nganh_goi_y_2, r.do_tuong_thich];
      });
      downloadCSV("KetQua_Quiz_STEM_KHMT.csv",
        ["Thời gian", "Họ tên", "Trường THPT", "Lớp", "Số điện thoại", "Ngành phù hợp nhất", "Ngành gợi ý 2", "Độ tương thích"],
        rows);
    });

    document.getElementById("btn-export-game-csv").addEventListener("click", function () {
      var rows = (global.StemGames ? global.StemGames.getLeaderboard() : []).map(function (r) {
        return [r.timestamp, r.name, r.school, r.lop || "", r.phone || "", r.game, r.score, r.badge];
      });
      downloadCSV("BangXepHang_Game_STEM_KHMT.csv",
        ["Thời gian", "Họ tên", "Trường THPT", "Lớp", "Số điện thoại", "Trò chơi", "Điểm", "Huy hiệu"],
        rows);
    });

    document.getElementById("btn-clear-local-data").addEventListener("click", function () {
      if (confirm("Xóa toàn bộ hồ sơ tuyển sinh, bảng xếp hạng & lịch sử quiz trên trình duyệt này?")) {
        localStorage.removeItem(LEADS_KEY);
        localStorage.removeItem(PENDING_GFORM_KEY);
        if (global.StemGames) global.StemGames.clearLeaderboard();
        if (global.StemQuiz) global.StemQuiz.clearRecords();
        refreshStats();
      }
    });
  }

  function init() {
    var cfg = getConfig();
    var footerEl = document.getElementById("footer-contacts");
    if (footerEl && Array.isArray(cfg.CONTACT_LINES)) {
      footerEl.innerHTML = cfg.CONTACT_LINES.map(function (l) { return "<div>" + l + "</div>"; }).join("");
    }

    document.querySelectorAll(".nav-tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        switchTab(tab.getAttribute("data-tab"));
      });
    });

    if (global.StemQuiz) global.StemQuiz.init();
    if (global.StemGames) global.StemGames.init();
    if (global.StemDemos) global.StemDemos.init();
    setupRegisterModal();
    setupAdminModal();

    var hashTab = (window.location.hash || "").replace("#", "");
    switchTab(hashTab || "quiz", true);

    window.addEventListener("hashchange", function () {
      var h = (window.location.hash || "").replace("#", "");
      if (h) switchTab(h, true);
    });

    registerServiceWorker();
    updateNetworkStatusBar();

    window.addEventListener("offline", function () {
      updateNetworkStatusBar();
    });
    window.addEventListener("online", function () {
      updateNetworkStatusBar();
      flushPendingGoogleForms();
      syncLiveFormSchema();
    });
    if (!global.navigator || global.navigator.onLine !== false) {
      flushPendingGoogleForms();
      syncLiveFormSchema();
    }
  }

  global.StemApp = {
    getConfig: getConfig,
    getGoogleFormConfig: getGoogleFormConfig,
    syncLiveFormSchema: syncLiveFormSchema,
    submitToGoogleForm: submitToGoogleForm,
    getPendingGoogleForms: getPendingGoogleForms,
    flushPendingGoogleForms: flushPendingGoogleForms,
    updateNetworkStatusBar: updateNetworkStatusBar,
    mountGoogleFormCard: mountGoogleFormCard,
    setGoogleFormCardState: setGoogleFormCardState,
    postWebhook: postWebhook,
    switchTab: switchTab,
    validatePhone: validatePhone,
    getStudentProfile: getStudentProfile,
    saveStudentProfile: saveStudentProfile,
    saveLead: saveLead,
    getLeads: getLeads,
    clearLeads: function () { localStorage.removeItem(LEADS_KEY); }
  };

  document.addEventListener("DOMContentLoaded", init);
})(window);
