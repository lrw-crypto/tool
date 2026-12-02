import { getInventory, updateInventory, type InventoryEnvironment } from "./inventory";

declare const CLIENT_JS: string;
declare const CLIENT_CSS: string;
declare const ASSET_KEY: string;

const policy = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com";
const html = `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#132344"><meta name="description" content="掃描共用入口 QR Code，填寫姓名、選擇材料與數量，再出示核可憑證取件。"><title>材料管理系統</title><link rel="stylesheet" href="/app.css?v=${ASSET_KEY}"><script defer src="/app.js?v=${ASSET_KEY}"></script></head><body><div id="root"></div><noscript>請啟用 JavaScript 以使用材料管理系統。</noscript></body></html>`;

export default {
  async fetch(request: Request, env: InventoryEnvironment) {
    const path = new URL(request.url).pathname;
    if (path === "/api/inventory") {
      try {
        if (request.method === "GET") return await getInventory(request, env);
        if (request.method === "POST") return await updateInventory(request, env);
        return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
      } catch (error) {
        console.error("Inventory request failed", error);
        return Response.json({ message: "系統暫時無法處理資料，請稍後重試。" }, { status: 503, headers: { "Cache-Control": "no-store" } });
      }
    }
    if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    const headers: Record<string, string> = { "Content-Security-Policy": policy, "X-Content-Type-Options": "nosniff" };
    const asset = path === "/app.js" ? { body: CLIENT_JS, type: "text/javascript" } : path === "/app.css" ? { body: CLIENT_CSS, type: "text/css" } : undefined;
    if (asset) {
      return new Response(request.method === "HEAD" ? null : asset.body, { headers: { ...headers, "Content-Type": asset.type + "; charset=utf-8", "Cache-Control": "private, max-age=86400" } });
    }
    if (path !== "/") return new Response("找不到此頁面", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    return new Response(request.method === "HEAD" ? null : html, {
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
};
