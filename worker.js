/**
 * Cloudflare Worker entrypoint (Workers Static Assets + API)
 * Điều phối các yêu cầu /api/parse-form về logic xử lý Google Form động,
 * các tệp tĩnh còn lại phục vụ trực tiếp qua env.ASSETS.
 */
import { onRequestGet, onRequestPost } from "./functions/api/parse-form.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/parse-form") {
      if (request.method === "GET") {
        return onRequestGet({ request, env, ctx });
      }
      if (request.method === "POST") {
        return onRequestPost({ request, env, ctx });
      }
      return new Response(JSON.stringify({ ok: false, error: "Method Not Allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    if (env && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not Found", { status: 404 });
  },
};
