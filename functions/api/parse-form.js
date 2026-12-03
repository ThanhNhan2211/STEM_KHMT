/**
 * Cloudflare Pages Function: /api/parse-form
 * Đọc trực tiếp cấu trúc câu hỏi (tên cột, loại ô nhập, bắt buộc, đáp án, mã entry.*)
 * của Google Form để Web tự động hiển thị cột mới mà không cần sửa code/upload lại.
 *
 * Hỗ trợ tùy chọn Cloudflare KV binding tên "STEM_KV" để đồng bộ link Form mới
 * cho mọi thiết bị học sinh khi Giảng viên đổi link trong ⚙️ Cấu hình GV.
 */

const DEFAULT_FORM_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLScSyz_KZbzu80LEwjeBmDCTa1h-Ym1UaF2gO_azjFbWMZP84A/viewform";
const DEFAULT_ADMIN_PASSWORD = "khmt2026";
const KV_KEY = "active_form_url";

function jsonResponse(obj, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
  });
}

function isAllowedGoogleFormUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || "").trim());
    if (u.protocol !== "https:") return false;
    if (u.hostname === "docs.google.com" && u.pathname.startsWith("/forms/")) return true;
    if (u.hostname === "forms.gle" && u.pathname.length > 1) return true;
    return false;
  } catch (e) {
    return false;
  }
}

function normalizeCandidateUrl(rawUrl) {
  const raw = String(rawUrl || "").trim();
  const baseNoQuery = raw.split("?")[0].split("#")[0].replace(/\/+$/, "");
  const m = baseNoQuery.match(/^(https:\/\/docs\.google\.com\/forms\/d\/e\/[^/]+)(?:\/(viewform|formResponse|edit))?$/i);
  if (m) return m[1] + "/viewform";
  return raw;
}

function inferFieldRole(label, fieldType) {
  const s = String(label || "").toLowerCase();
  if (/điện thoại|sđt|sdt|phone|zalo/.test(s)) return "phone";
  if (/họ và tên|họ tên|fullname|name/.test(s)) return "name";
  if (/địa chỉ|trường|lớp|address|school/.test(s)) return "address";
  if (/ngành|chuyên ngành|major/.test(s)) return "major";
  if (/email|mail/.test(s) || fieldType === "email") return "email";
  return "extra";
}

function mapQuestionType(qType, label) {
  const s = String(label || "").toLowerCase();
  if (qType === 1) return "textarea";
  if (qType === 2) return "radio";
  if (qType === 3) return "select";
  if (qType === 4) return "checkbox";
  if (/điện thoại|sđt|sdt|phone|zalo/.test(s)) return "tel";
  if (/email|mail/.test(s)) return "email";
  return "text";
}

function extractLoadDataJson(html) {
  const marker = "var FB_PUBLIC_LOAD_DATA_";
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const start = html.indexOf("[", idx);
  if (start === -1) return null;
  const endScript = html.indexOf("</script>", start);
  if (endScript === -1) return null;
  let snippet = html.slice(start, endScript).trim();
  if (snippet.endsWith(";")) snippet = snippet.slice(0, -1).trim();
  return JSON.parse(snippet);
}

async function parseGoogleForm(rawUrl) {
  const targetUrl = normalizeCandidateUrl(rawUrl || DEFAULT_FORM_URL);
  if (!isAllowedGoogleFormUrl(targetUrl)) {
    throw new Error("Chỉ hỗ trợ liên kết Google Form chính thức (docs.google.com/forms hoặc forms.gle).");
  }

  const res = await fetch(targetUrl, {
    method: "GET",
    redirect: "follow",
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; STEM-NTTU-FormSync/1.0)",
    },
  });

  if (!res.ok) {
    throw new Error("Không tải được Google Form (HTTP " + res.status + "). Hãy kiểm tra quyền chia sẻ công khai.");
  }

  const finalUrl = res.url || targetUrl;
  const html = await res.text();
  const data = extractLoadDataJson(html);
  if (!data || !Array.isArray(data) || !Array.isArray(data[1])) {
    throw new Error("Không tìm thấy cấu trúc câu hỏi công khai trong Google Form.");
  }

  const title = String((data[1] && data[1][8]) || "Google Form").trim();
  const rawItems = Array.isArray(data[1][1]) ? data[1][1] : [];
  const fields = [];

  for (const it of rawItems) {
    if (!Array.isArray(it) || it.length < 5 || !Array.isArray(it[4]) || !Array.isArray(it[4][0])) {
      continue;
    }
    const label = String(it[1] || "").trim();
    const qType = it[3];
    const meta = it[4][0];
    const entryId = meta[0];
    if (!entryId) continue;

    const rawOpts = Array.isArray(meta[1]) ? meta[1] : [];
    const options = [];
    for (const o of rawOpts) {
      if (Array.isArray(o) && o[0] !== null && o[0] !== undefined && String(o[0]).trim() !== "") {
        options.push(String(o[0]));
      }
    }

    const required = Boolean(meta[2]);
    const fieldType = mapQuestionType(qType, label);
    const role = inferFieldRole(label, fieldType);

    fields.push({
      entry: "entry." + entryId,
      label,
      type: fieldType,
      required,
      role,
      options,
    });
  }

  const baseFinal = finalUrl.split("?")[0].split("#")[0].replace(/\/+$/, "");
  const viewUrl = /\/viewform$/i.test(baseFinal)
    ? baseFinal
    : baseFinal.replace(/\/(edit|formResponse)$/i, "") + "/viewform";
  const responseUrl = viewUrl.replace(/\/viewform$/i, "/formResponse");

  return {
    title,
    view_url: viewUrl,
    response_url: responseUrl,
    fields,
  };
}

export async function onRequestGet({ request, env }) {
  try {
    const reqUrl = new URL(request.url);
    const queryUrl = reqUrl.searchParams.get("url");
    const refresh = reqUrl.searchParams.get("refresh") === "1";

    let targetUrl = queryUrl;
    if (!targetUrl && env && env.STEM_KV) {
      try {
        targetUrl = await env.STEM_KV.get(KV_KEY);
      } catch (e) {}
    }
    if (!targetUrl) {
      targetUrl = (env && env.DEFAULT_FORM_URL) || DEFAULT_FORM_URL;
    }

    const parsed = await parseGoogleForm(targetUrl);
    return jsonResponse(
      {
        ok: true,
        kv_enabled: Boolean(env && env.STEM_KV),
        ...parsed,
      },
      200,
      {
        "Cache-Control": refresh ? "no-store" : "public, max-age=300",
      }
    );
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        kv_enabled: Boolean(env && env.STEM_KV),
        error: err && err.message ? err.message : "parse_failed",
      },
      400,
      { "Cache-Control": "no-store" }
    );
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => ({}));
    const rawUrl = String((body && body.url) || "").trim();
    const password = String((body && body.password) || "").trim();

    if (!rawUrl) {
      return jsonResponse({ ok: false, error: "Thiếu đường dẫn Google Form." }, 400);
    }

    const parsed = await parseGoogleForm(rawUrl);
    let kvSaved = false;
    const kvEnabled = Boolean(env && env.STEM_KV);
    const expectedPassword = (env && env.ADMIN_PASSWORD) || DEFAULT_ADMIN_PASSWORD;

    if (kvEnabled && password && password === expectedPassword) {
      try {
        await env.STEM_KV.put(KV_KEY, parsed.view_url);
        kvSaved = true;
      } catch (e) {}
    }

    return jsonResponse(
      {
        ok: true,
        kv_enabled: kvEnabled,
        kv_saved: kvSaved,
        ...parsed,
      },
      200,
      { "Cache-Control": "no-store" }
    );
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err && err.message ? err.message : "parse_failed",
      },
      400,
      { "Cache-Control": "no-store" }
    );
  }
}
