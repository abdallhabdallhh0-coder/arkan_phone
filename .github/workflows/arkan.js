#!/usr/bin/env node
/**
 * Arkan AI — نسخة ملف واحد.
 * تشغيل:  node arkan.js   ثم افتح http://localhost:3000
 * المفتاح: متغير بيئة AI_API_KEY (أو ملف .env جنب الملف).
 */
import { createServer } from "node:http";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { randomUUID, randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";

const ALS = new AsyncLocalStorage();
const uid = () => ALS.getStore()?.uid || null;

const ASSETS = {
 "/manifest.json": "{\"name\": \"Arkan AI\", \"short_name\": \"Arkan\", \"start_url\": \"/\", \"display\": \"standalone\", \"background_color\": \"#0b0b0d\", \"theme_color\": \"#0b0b0d\", \"lang\": \"ar\", \"dir\": \"rtl\", \"icons\": [{\"src\": \"/icon.svg\", \"sizes\": \"any\", \"type\": \"image/svg+xml\", \"purpose\": \"any\"}, {\"src\": \"/icon.svg\", \"sizes\": \"any\", \"type\": \"image/svg+xml\", \"purpose\": \"maskable\"}]}",
 "/icon.svg": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#7c5cff'/><stop offset='1' stop-color='#ff4fa3'/></linearGradient></defs><rect width='512' height='512' rx='112' fill='#0b0b0d'/><circle cx='256' cy='256' r='120' fill='url(#g)'/><rect x='226' y='226' width='60' height='60' rx='12' fill='#fff'/></svg>",
 "/sw.js": "self.addEventListener(\"install\",()=>self.skipWaiting());self.addEventListener(\"activate\",e=>e.waitUntil(self.clients.claim()));self.addEventListener(\"fetch\",()=>{});",
 "/style.css": ":root {\n  --bg: #0a0c12;\n  --panel: #11141d;\n  --panel-2: #161a25;\n  --line: #232838;\n  --text: #e8ecf5;\n  --muted: #8b93a7;\n  --accent: #5b7cfa;\n  --accent-2: #22d3ee;\n  --user-bubble: linear-gradient(135deg, #4f6bf0, #6a5cf5);\n  --radius: 16px;\n}\n\n* { box-sizing: border-box; }\nhtml, body { height: 100%; }\nbody {\n  margin: 0;\n  background: var(--bg);\n  color: var(--text);\n  font-family: \"Segoe UI\", \"Noto Sans Arabic\", system-ui, -apple-system, sans-serif;\n  font-size: 15px;\n  line-height: 1.7;\n  -webkit-font-smoothing: antialiased;\n}\n\n.app { display: flex; height: 100dvh; overflow: hidden; }\n\n.sidebar {\n  width: 280px;\n  flex: 0 0 280px;\n  background: var(--panel);\n  border-inline-start: 1px solid var(--line);\n  display: flex;\n  flex-direction: column;\n  padding: 16px 12px;\n  gap: 12px;\n}\n.brand { display: flex; align-items: center; gap: 10px; padding: 4px 6px 8px; }\n.logo {\n  width: 38px; height: 38px; border-radius: 12px;\n  background: linear-gradient(135deg, var(--accent), var(--accent-2));\n  display: grid; place-items: center;\n  font-size: 18px; color: #06080d; font-weight: 700;\n}\n.brand-name { font-weight: 700; font-size: 16px; letter-spacing: .3px; }\n.brand-sub { font-size: 12px; color: var(--muted); }\n\n.new-chat {\n  display: flex; align-items: center; justify-content: center; gap: 8px;\n  background: var(--panel-2); color: var(--text);\n  border: 1px solid var(--line); border-radius: 12px;\n  padding: 11px; font-size: 14px; font-family: inherit; cursor: pointer;\n  transition: .15s;\n}\n.new-chat:hover { border-color: var(--accent); color: #fff; }\n.new-chat span { font-size: 18px; line-height: 1; color: var(--accent-2); }\n\n.conv-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }\n.conv {\n  display: flex; align-items: center; gap: 8px;\n  padding: 10px 12px; border-radius: 10px; cursor: pointer;\n  color: var(--muted); font-size: 14px; border: 1px solid transparent;\n  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;\n}\n.conv:hover { background: var(--panel-2); color: var(--text); }\n.conv.active { background: var(--panel-2); color: #fff; border-color: var(--line); }\n.conv span { flex: 1; overflow: hidden; text-overflow: ellipsis; }\n.conv .del { opacity: 0; font-size: 16px; background: none; border: 0; color: var(--muted); cursor: pointer; }\n.conv:hover .del { opacity: 1; }\n.conv .del:hover { color: #ff6b6b; }\n\n.sidebar-foot { border-top: 1px solid var(--line); padding-top: 10px; display: flex; flex-direction: column; align-items: stretch; gap: 4px; }\n.sidebar-foot .ghost { text-align: start; }\n.status { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); min-width: 0; overflow: hidden; }\n.status span:last-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.dot { width: 7px; height: 7px; border-radius: 50%; background: #f5a524; }\n.dot.ok { background: #22c55e; }\n.ghost { background: none; border: 0; color: var(--muted); font-size: 12px; cursor: pointer; font-family: inherit; white-space: nowrap; flex: 0 0 auto; }\n.ghost:hover { color: #ff6b6b; }\n\n.main { flex: 1; display: flex; flex-direction: column; min-width: 0; }\n.topbar {\n  height: 58px; flex: 0 0 58px; display: flex; align-items: center; gap: 10px;\n  padding: 0 16px; border-bottom: 1px solid var(--line); background: rgba(10,12,18,.85);\n  backdrop-filter: blur(8px);\n}\n.title { font-weight: 600; font-size: 15px; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.icon-btn {\n  background: none; border: 0; color: var(--muted); font-size: 18px; cursor: pointer;\n  padding: 6px 8px; border-radius: 8px;\n}\n.icon-btn:hover { background: var(--panel-2); color: var(--text); }\n#toggleSidebar { display: none; }\n\n.messages { flex: 1; overflow-y: auto; padding: 22px 16px 10px; scroll-behavior: smooth; }\n.empty { max-width: 560px; margin: 8vh auto 0; text-align: center; }\n.empty-logo {\n  width: 62px; height: 62px; margin: 0 auto 14px; border-radius: 20px;\n  background: linear-gradient(135deg, var(--accent), var(--accent-2));\n  display: grid; place-items: center; font-size: 26px; color: #06080d;\n}\n.empty h1 { font-size: 22px; margin: 0 0 6px; }\n.empty p { color: var(--muted); margin: 0 0 20px; font-size: 14px; }\n.suggestions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }\n.chip {\n  background: var(--panel); border: 1px solid var(--line); color: var(--muted);\n  border-radius: 999px; padding: 8px 14px; font-size: 13px; cursor: pointer; font-family: inherit;\n}\n.chip:hover { border-color: var(--accent); color: var(--text); }\n\n.msg { display: flex; gap: 10px; margin-bottom: 18px; max-width: 780px; margin-inline: auto; }\n.msg.user { flex-direction: row-reverse; }\n.avatar {\n  width: 30px; height: 30px; flex: 0 0 30px; border-radius: 10px; display: grid; place-items: center;\n  font-size: 13px; font-weight: 700;\n}\n.msg.assistant .avatar { background: linear-gradient(135deg, var(--accent), var(--accent-2)); color: #06080d; }\n.msg.user .avatar { background: var(--panel-2); color: var(--muted); border: 1px solid var(--line); }\n.bubble {\n  padding: 12px 15px; border-radius: var(--radius); max-width: 100%;\n  white-space: pre-wrap; word-wrap: break-word; overflow-wrap: anywhere;\n}\n.msg.assistant .bubble { background: var(--panel); border: 1px solid var(--line); border-start-start-radius: 6px; }\n.msg.user .bubble { background: var(--user-bubble); color: #fff; border-start-end-radius: 6px; }\n.bubble img { max-width: 260px; border-radius: 10px; display: block; margin-bottom: 8px; }\n.meta { font-size: 11px; color: var(--muted); margin-top: 6px; }\n\n.typing { display: inline-flex; gap: 4px; align-items: center; }\n.typing i { width: 6px; height: 6px; border-radius: 50%; background: var(--muted); animation: b 1.2s infinite; }\n.typing i:nth-child(2) { animation-delay: .15s; }\n.typing i:nth-child(3) { animation-delay: .3s; }\n@keyframes b { 0%,60%,100% { opacity: .25; transform: translateY(0); } 30% { opacity: 1; transform: translateY(-3px); } }\n\n.composer-wrap { padding: 10px 16px 14px; border-top: 1px solid var(--line); background: var(--bg); }\n.composer {\n  max-width: 780px; margin: 0 auto; display: flex; align-items: flex-end; gap: 8px;\n  background: var(--panel); border: 1px solid var(--line); border-radius: 18px; padding: 8px 8px 8px 10px;\n}\n.composer:focus-within { border-color: var(--accent); }\ntextarea {\n  flex: 1; background: none; border: 0; resize: none; color: var(--text);\n  font-family: inherit; font-size: 15px; line-height: 1.6; padding: 7px 4px; max-height: 180px; outline: none;\n}\ntextarea::placeholder { color: var(--muted); }\n.send {\n  width: 38px; height: 38px; flex: 0 0 38px; border: 0; border-radius: 12px; cursor: pointer;\n  background: linear-gradient(135deg, var(--accent), var(--accent-2)); color: #06080d; font-size: 16px;\n}\n.send:disabled { opacity: .45; cursor: not-allowed; }\n.hint { text-align: center; font-size: 11px; color: var(--muted); margin-top: 8px; }\n\n.preview { max-width: 780px; margin: 0 auto 8px; position: relative; display: inline-block; }\n.preview img { max-height: 90px; border-radius: 10px; border: 1px solid var(--line); }\n.remove {\n  position: absolute; top: -6px; inset-inline-start: -6px; width: 22px; height: 22px; border-radius: 50%;\n  background: #ff5c5c; color: #fff; border: 0; cursor: pointer; font-size: 14px; line-height: 1;\n}\n\n@media (max-width: 760px) {\n  .sidebar {\n    position: fixed; inset-inline-start: 0; top: 0; bottom: 0; z-index: 30;\n    transform: translateX(100%); transition: transform .22s ease;\n  }\n  .sidebar.open { transform: translateX(0); box-shadow: 0 0 40px rgba(0,0,0,.6); }\n  #toggleSidebar { display: block; }\n  .msg { max-width: 100%; }\n  .empty { margin-top: 4vh; }\n}\n\n.preview[hidden] { display: none !important; }\n\n.bubble pre.code { background: #0b0e15; border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; overflow-x: auto; font-size: 13px; direction: ltr; text-align: left; }\n.bubble code.inline { background: #0b0e15; border-radius: 5px; padding: 1px 5px; font-size: 13px; direction: ltr; display: inline-block; }\n\n.bubble a.lnk { color: var(--accent-2); text-decoration: underline; direction: ltr; display: inline-block; }\n\n.bubble .md { white-space: normal; line-height: 1.75; }\n.bubble .md p { margin: 0 0 12px; }\n.bubble .md p:last-child, .bubble .md ul:last-child, .bubble .md ol:last-child { margin-bottom: 0; }\n.bubble .md ul, .bubble .md ol { margin: 4px 0 14px; padding-inline-start: 22px; }\n.bubble .md li { margin: 0 0 8px; padding-inline-start: 2px; }\n.bubble .md .h { font-weight: 700; margin: 16px 0 8px; }\n.bubble .md .h1 { font-size: 1.25em; }\n.bubble .md .h2 { font-size: 1.12em; color: var(--accent-2); }\n.bubble .md .h3, .bubble .md .h4 { font-size: 1.02em; }\n.bubble .md hr { border: 0; border-top: 1px solid var(--line); margin: 14px 0; }\n.bubble .md pre.code { white-space: pre-wrap; direction: ltr; text-align: left; background: #0a0c12; border: 1px solid var(--line); padding: 10px 12px; border-radius: 10px; margin: 8px 0 12px; overflow-x: auto; }\n\n.bubble .md .tw { overflow-x: auto; margin: 6px 0 14px; }\n.bubble .md table { border-collapse: collapse; width: 100%; font-size: .95em; }\n.bubble .md th { text-align: start; color: var(--muted); font-weight: 600; padding: 8px 6px; border-bottom: 1px solid var(--line); }\n.bubble .md td { padding: 10px 6px; border-bottom: 1px solid var(--line); }\n.bubble .srcs { margin-top: 12px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; white-space: normal; }\n.bubble .srcl { color: var(--muted); font-size: .8em; margin-inline-end: 4px; }\n.bubble a.chip-src { background: var(--panel-2); border: 1px solid var(--line); border-radius: 999px; padding: 3px 10px; font-size: .8em; color: var(--accent-2); text-decoration: none; }\n\n/* ===== ChatGPT-style theme ===== */\n:root {\n  --bg: #212121;\n  --panel: #171717;\n  --panel-2: #2a2a2a;\n  --line: #333333;\n  --text: #ececec;\n  --muted: #9b9b9b;\n  --accent: #ececec;\n  --accent-2: #7cc4ff;\n  --user-bubble: #303030;\n  --radius: 22px;\n}\nbody { font-size: 16px; line-height: 1.75; }\n.sidebar { background: var(--panel); border-inline-start: 0; padding: 12px 10px; gap: 6px; width: 270px; flex-basis: 270px; }\n.brand { padding: 6px 8px 10px; }\n.logo { width: 30px; height: 30px; border-radius: 50%; background: #ececec; color: #171717; font-size: 14px; }\n.brand-name { font-size: 15px; }\n.brand-sub { display: none; }\n.new-chat {\n  justify-content: flex-start; background: transparent; border: 0; border-radius: 12px;\n  padding: 10px 12px; font-size: 15px; color: var(--text); margin-bottom: 6px;\n}\n.new-chat:hover { background: var(--panel-2); color: var(--text); }\n.new-chat span { color: var(--text); font-size: 20px; }\n.conv-list { gap: 1px; padding-top: 4px; }\n.conv-group { font-size: 12px; color: var(--muted); padding: 14px 12px 6px; font-weight: 600; }\n.conv { padding: 9px 12px; border-radius: 12px; border: 0; font-size: 15px; color: var(--text); }\n.conv:hover { background: var(--panel-2); }\n.conv.active { background: var(--panel-2); border: 0; }\n.sidebar-foot { border-top: 0; padding: 8px 6px 4px; }\n.main { background: var(--bg); }\n.topbar { background: transparent; border-bottom: 0; backdrop-filter: none; height: 54px; flex-basis: 54px; padding: 0 10px; }\n.title { font-size: 16px; font-weight: 600; color: var(--text); opacity: .95; }\n.icon-btn { color: var(--text); }\n.messages { padding: 10px 16px 6px; }\n.empty { margin-top: 16vh; }\n.empty-logo { display: none; }\n.empty h1 { font-size: 26px; font-weight: 600; margin-bottom: 18px; }\n.empty p { display: none; }\n.chip { background: transparent; border: 1px solid var(--line); color: var(--text); border-radius: 18px; padding: 10px 16px; font-size: 14px; }\n.chip:hover { background: var(--panel-2); border-color: var(--line); }\n.msg { margin-bottom: 22px; max-width: 760px; }\n.avatar { display: none; }\n.msg.user { flex-direction: row; justify-content: flex-start; }\n.msg.user .bubble { background: var(--user-bubble); color: var(--text); border-radius: 22px; padding: 10px 16px; max-width: 85%; border-start-end-radius: 22px; }\n.msg.assistant .bubble { background: transparent; border: 0; padding: 2px 4px; border-radius: 0; width: 100%; }\n.bubble .md .h2 { color: var(--text); }\n.bubble pre.code, .bubble .md pre.code { background: #171717; border-color: var(--line); border-radius: 12px; }\n.bubble code.inline { background: #303030; }\n.bubble a.chip-src { background: #2a2a2a; }\n.composer-wrap { border-top: 0; background: transparent; padding: 6px 12px 10px; }\n.composer {\n  background: #303030; border: 0; border-radius: 28px; padding: 6px 8px; align-items: center;\n  max-width: 760px; box-shadow: 0 0 0 1px rgba(255,255,255,.04);\n}\n.composer:focus-within { border: 0; box-shadow: 0 0 0 1px rgba(255,255,255,.12); }\ntextarea { font-size: 16px; padding: 8px 6px; }\n.send { width: 36px; height: 36px; flex-basis: 36px; border-radius: 50%; background: #ececec; color: #171717; display: grid; place-items: center; padding: 0; }\n.send svg { width: 18px; height: 18px; transform: scaleX(-1); }\n.send:disabled { background: #555; opacity: .6; }\n.hint { display: none; }\n.dot { width: 6px; height: 6px; }\n@media (max-width: 760px) {\n  .sidebar { width: 82%; flex-basis: auto; max-width: 320px; }\n  .sidebar.open { box-shadow: 0 0 0 100vmax rgba(0,0,0,.55); }\n  .msg.user .bubble { max-width: 90%; }\n}\n\nhtml[data-theme=\"light\"] { color-scheme: light; --bg:#ffffff; --panel:#f7f7f8; --panel-2:#ececf1; --line:#dcdce0; --text:#1a1a1a; --muted:#6b6b76; --accent:#1a1a1a; --accent-2:#0b6bcb; --user-bubble:#ececf1; }\nhtml[data-theme=\"light\"] .logo { background:#1a1a1a; color:#fff; }\nhtml[data-theme=\"light\"] .composer { background:#f0f0f4; box-shadow:0 0 0 1px rgba(0,0,0,.06); }\nhtml[data-theme=\"light\"] .composer:focus-within { box-shadow:0 0 0 1px rgba(0,0,0,.2); }\nhtml[data-theme=\"light\"] .send { background:#1a1a1a; color:#fff; }\nhtml[data-theme=\"light\"] .send:disabled { background:#bbb; }\nhtml[data-theme=\"light\"] .bubble pre.code, html[data-theme=\"light\"] .bubble .md pre.code { background:#f3f3f6; color:#1a1a1a; }\nhtml[data-theme=\"light\"] .bubble code.inline { background:#ececf1; }\nhtml[data-theme=\"light\"] .bubble a.chip-src { background:#ececf1; }\nhtml[data-theme=\"light\"] .sidebar.open { box-shadow:0 0 0 100vmax rgba(0,0,0,.3); }\nhtml[data-theme=\"light\"] .conv.active, html[data-theme=\"light\"] .conv:hover { color:#1a1a1a; }\n\nhtml:not([data-theme=\"light\"]) { --bg:#0b0b0d; --panel:#111114; --panel-2:#1b1b20; --line:#26262c; --user-bubble:#1d1d23; --muted:#8e8e99; }\nhtml:not([data-theme=\"light\"]) .composer { background:#18181d; }\nhtml:not([data-theme=\"light\"]) .bubble code.inline { background:#1d1d23; }\nhtml:not([data-theme=\"light\"]) .bubble pre.code, html:not([data-theme=\"light\"]) .bubble .md pre.code { background:#0f0f12; }\nhtml:not([data-theme=\"light\"]) .bubble a.chip-src { background:#1b1b20; }\nhtml:not([data-theme=\"light\"]) .send:disabled { background:#3a3a42; }\n",
 "/index.html": "<!doctype html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n  <meta charset=\"utf-8\" />\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1, maximum-scale=1\" />\n  <title>Arkan AI</title>\n  <script>try{var t=localStorage.getItem(\"arkTheme\")||\"dark\";if(t===\"system\")t=matchMedia(\"(prefers-color-scheme: light)\").matches?\"light\":\"dark\";document.documentElement.setAttribute(\"data-theme\",t)}catch(e){}</script>\n  <link rel=\"manifest\" href=\"/manifest.json\" />\n  <meta name=\"theme-color\" content=\"#0b0b0d\" />\n  <meta name=\"mobile-web-app-capable\" content=\"yes\" />\n  <meta name=\"apple-mobile-web-app-capable\" content=\"yes\" />\n  <link rel=\"apple-touch-icon\" href=\"/icon.svg\" />\n  <link rel=\"stylesheet\" href=\"/style.css\" />\n  <link rel=\"icon\" href=\"data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><text y='26' font-size='26'>◆</text></svg>\" />\n</head>\n<body>\n  <div class=\"app\">\n    <aside class=\"sidebar\" id=\"sidebar\">\n      <div class=\"brand\">\n        <div class=\"logo\">◆</div>\n        <div>\n          <div class=\"brand-name\">Arkan AI</div>\n          <div class=\"brand-sub\">مساعدك الشخصي</div>\n        </div>\n      </div>\n\n      <button class=\"new-chat\" id=\"newChat\">\n        <span>+</span> محادثة جديدة\n      </button>\n\n      <div class=\"conv-list\" id=\"convList\"></div>\n\n      <div class=\"sidebar-foot\">\n        <div class=\"status\" id=\"status\">\n          <span class=\"dot\"></span>\n          <span id=\"statusText\">جاري التحميل…</span>\n        </div>\n        <button class=\"ghost\" id=\"clearAll\" title=\"حذف كل المحادثات\">حذف الكل</button>\n      </div>\n    </aside>\n\n    <main class=\"main\">\n      <header class=\"topbar\">\n        <button class=\"icon-btn\" id=\"toggleSidebar\" aria-label=\"القائمة\"><svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"><path d=\"M3 6h18M3 12h18M3 18h18\"/></svg></button>\n        <div class=\"title\" id=\"chatTitle\">أركان</div>\n      </header>\n\n      <section class=\"messages\" id=\"messages\">\n        <div class=\"empty\" id=\"empty\">\n          <div class=\"empty-logo\">◆</div>\n          <h1>أهلاً، أنا أركان</h1>\n          <p>اسألني أي حاجة وأنا أدوّر على النت، أو ابعتلي صورة أو ملف PDF أو نص وأنا أحلله.</p>\n          <div class=\"suggestions\">\n            <button class=\"chip\">اشرحلي فكرة مشروعي في سطرين</button>\n            <button class=\"chip\">ساعدني أخطط ليومي</button>\n            <button class=\"chip\">اكتبلي رسالة شغل رسمية</button>\n          </div>\n        </div>\n      </section>\n\n      <footer class=\"composer-wrap\">\n        <div class=\"preview\" id=\"preview\" hidden>\n          <img id=\"previewImg\" alt=\"\" />\n          <span id=\"previewName\" class=\"fname\" hidden></span>\n          <button id=\"removeImg\" class=\"remove\">×</button>\n        </div>\n        <form class=\"composer\" id=\"composer\">\n          <button type=\"button\" class=\"icon-btn\" id=\"attach\" title=\"صورة أو ملف\"><svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"><path d=\"M21.4 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.2-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.82-2.83l8.49-8.48\"/></svg></button>\n          <input type=\"file\" id=\"file\" accept=\"image/*,application/pdf,.pdf,.txt,.md,.csv,.json,.js,.py,.html,.css,.xml,.log,text/*\" hidden />\n          <textarea id=\"input\" rows=\"1\" placeholder=\"اكتب رسالتك…\" autocomplete=\"off\"></textarea>\n          <button type=\"submit\" class=\"send\" id=\"send\" title=\"إرسال\"><svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path d=\"M2.01 21L23 12 2.01 3 2 10l15 2-15 2z\"/></svg></button>\n        </form>\n        <div class=\"hint\">Enter للإرسال · Shift+Enter لسطر جديد</div>\n      </footer>\n    </main>\n  </div>\n  <script src=\"/app.js\" type=\"module\"></script>\n</body>\n</html>\n",
 "/app.js": "const $ = (sel) => document.querySelector(sel);\n\nconst state = {\n  conversations: [],\n  currentId: null,\n  messages: [],\n  pendingImage: null,\n  pendingText: null,\n  sending: false,\n};\n\n/* ---------- api ---------- */\nasync function api(path, options = {}) {\n  const res = await fetch(path, {\n    headers: { \"Content-Type\": \"application/json\" },\n    ...options,\n  });\n  if (res.status === 401) { location.reload(); return {}; }\n  const data = await res.json().catch(() => ({}));\n  if (!res.ok) throw new Error(data.error || \"حصل خطأ في السيرفر\");\n  return data;\n}\n\n/* ---------- rendering ---------- */\nfunction el(tag, cls, text) {\n  const n = document.createElement(tag);\n  if (cls) n.className = cls;\n  if (text !== undefined) n.textContent = text;\n  return n;\n}\n\nfunction renderConversations() {\n  const list = $(\"#convList\");\n  list.innerHTML = \"\";\n  const now = new Date(); const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();\n  let lastG = \"\";\n  for (const conv of state.conversations) {\n    const ts = conv.updatedAt || conv.createdAt || 0;\n    const g = !ts ? \"\" : ts >= d0 ? \"اليوم\" : ts >= d0 - 86400000 ? \"امبارح\" : ts >= d0 - 6 * 86400000 ? \"آخر 7 أيام\" : \"أقدم\";\n    if (g && g !== lastG) { list.append(el(\"div\", \"conv-group\", g)); lastG = g; }\n    const row = el(\"div\", \"conv\" + (conv.id === state.currentId ? \" active\" : \"\"));\n    row.append(el(\"span\", \"\", conv.title || \"محادثة\"));\n    const del = el(\"button\", \"del\", \"×\");\n    del.title = \"حذف\";\n    del.onclick = async (e) => {\n      e.stopPropagation();\n      if (!confirm(\"تحذف المحادثة دي؟\")) return;\n      await api(`/api/conversations/${conv.id}`, { method: \"DELETE\" });\n      state.conversations = state.conversations.filter((c) => c.id !== conv.id);\n      if (state.currentId === conv.id) {\n        state.currentId = null;\n        state.messages = [];\n        renderMessages();\n      }\n      renderConversations();\n    };\n    row.append(del);\n    row.onclick = () => openConversation(conv.id);\n    list.append(row);\n  }\n}\n\nfunction renderMessages() {\n  const box = $(\"#messages\");\n  box.innerHTML = \"\";\n\n  if (!state.messages.length) {\n    box.append(emptyState());\n    return;\n  }\n\n  for (const m of state.messages) {\n    box.append(messageNode(m));\n  }\n  scrollDown();\n}\n\nfunction emptyState() {\n  const wrap = el(\"div\", \"empty\");\n  wrap.innerHTML = `\n    <div class=\"empty-logo\">◆</div>\n    <h1>أهلاً، أنا أركان</h1>\n    <p>اسألني أي حاجة، أو ابعتلي صورة وأنا أشرحهالك.</p>\n    <div class=\"suggestions\">\n      <button class=\"chip\">اشرحلي فكرة مشروعي في سطرين</button>\n      <button class=\"chip\">ساعدني أخطط ليومي</button>\n      <button class=\"chip\">اكتبلي رسالة شغل رسمية</button>\n    </div>`;\n  wrap.querySelectorAll(\".chip\").forEach((c) => {\n    c.onclick = () => {\n      $(\"#input\").value = c.textContent;\n      autosize();\n      $(\"#input\").focus();\n    };\n  });\n  return wrap;\n}\n\n\nfunction escapeHtml(t) {\n  return t.replace(/&/g, \"&amp;\").replace(/</g, \"&lt;\").replace(/>/g, \"&gt;\");\n}\n\nfunction inlineMd(t) {\n  let h = escapeHtml(t);\n  h = h.replace(/`([^`]+)`/g, '<code class=\"inline\">$1</code>');\n  h = h.replace(/\\*\\*([^*]+)\\*\\*/g, \"<strong>$1</strong>\");\n  h = h.replace(/(^|\\s)\\*([^*\\n]+)\\*/g, \"$1<em>$2</em>\");\n  h = h.replace(/(https?:\\/\\/[^\\s<]+)/g, (u) => {\n    let host = u;\n    try { host = new URL(u.replace(/&amp;/g, \"&\")).hostname.replace(/^www\\./, \"\"); } catch {}\n    return '<a class=\"lnk\" href=\"' + u + '\" target=\"_blank\" rel=\"noopener noreferrer\">' + host + \" ↗</a>\";\n  });\n  return h;\n}\n\nfunction renderMarkdown(text) {\n  let chips = \"\";\n  let body = String(text).replace(/\\n*[^\\n]*اكتب .كمل[^\\n]*/g, \"\").replace(/\\n*[^\\n]*بنفذ خطوة[^\\n]*/g, (m) => m);\n  const si = body.search(/\\n*المصادر:\\n/);\n  if (si >= 0) {\n    const urls = [...new Set((body.slice(si).match(/https?:\\/\\/[^\\s<]+/g) || []))];\n    body = body.slice(0, si);\n    chips = urls.map((u) => {\n      let host = u;\n      try { host = new URL(u).hostname.replace(/^www\\./, \"\"); } catch {}\n      return '<a class=\"chip-src\" href=\"' + escapeHtml(u) + '\" target=\"_blank\" rel=\"noopener noreferrer\">' + escapeHtml(host) + \" ↗</a>\";\n    }).join(\"\");\n    if (chips) chips = '<div class=\"srcs\"><span class=\"srcl\">المصادر</span>' + chips + \"</div>\";\n  }\n  const codes = [];\n  let src = body.replace(/```[a-zA-Z0-9]*\\n?([\\s\\S]*?)(```|$)/g, (_, code) => {\n    codes.push(code.replace(/\\n$/, \"\"));\n    return \"\\n@@CODE\" + (codes.length - 1) + \"@@\\n\";\n  });\n  const out = [];\n  let list = null;\n  let inTable = false;\n  const close = () => { if (list) { out.push(\"</\" + list + \">\"); list = null; } };\n  for (const raw of src.split(\"\\n\")) {\n    const line = raw.trimEnd();\n    const t = line.trim();\n    let m;\n    if (!t) { close(); continue; }\n    if ((m = t.match(/^@@CODE(\\d+)@@$/))) { close(); out.push('<pre class=\"code\">' + escapeHtml(codes[+m[1]]) + \"</pre>\"); continue; }\n    if (t.startsWith(\"|\") && t.indexOf(\"|\", 1) > 0) {\n      close();\n      if (/^\\|?[\\s:|-]+\\|?$/.test(t) && t.includes(\"-\")) continue;\n      const cells = t.replace(/^\\||\\|$/g, \"\").split(\"|\").map((c) => inlineMd(c.trim()));\n      if (!inTable) { inTable = true; out.push('<div class=\"tw\"><table>'); out.push(\"<tr>\" + cells.map((c) => \"<th>\" + c + \"</th>\").join(\"\") + \"</tr>\"); }\n      else out.push(\"<tr>\" + cells.map((c) => \"<td>\" + c + \"</td>\").join(\"\") + \"</tr>\");\n      continue;\n    } else if (inTable) { out.push(\"</table></div>\"); inTable = false; }\n    if ((m = t.match(/^!\\[[^\\]]*\\]\\((\\/api\\/image\\?[^)\\s]+)\\)$/))) { close(); out.push('<img class=\"gen\" loading=\"lazy\" src=\"' + escapeHtml(m[1]) + '\" style=\"max-width:100%;border-radius:12px;margin:6px 0\">'); continue; }\n    if (/^(-{3,}|\\*{3,})$/.test(t)) { close(); out.push(\"<hr>\"); continue; }\n    if ((m = t.match(/^(#{1,4})\\s+(.*)$/))) { close(); out.push('<div class=\"h h' + m[1].length + '\">' + inlineMd(m[2]) + \"</div>\"); continue; }\n    if ((m = t.match(/^[-*•]\\s+(.*)$/))) { if (list !== \"ul\") { close(); out.push(\"<ul>\"); list = \"ul\"; } out.push(\"<li>\" + inlineMd(m[1]) + \"</li>\"); continue; }\n    if ((m = t.match(/^(\\d+)[.)]\\s+(.*)$/))) { if (list !== \"ol\") { close(); out.push(\"<ol>\"); list = \"ol\"; } out.push(\"<li>\" + inlineMd(m[2]) + \"</li>\"); continue; }\n    close();\n    out.push(\"<p>\" + inlineMd(t) + \"</p>\");\n  }\n  close();\n  if (inTable) out.push(\"</table></div>\");\n  return '<div class=\"md\">' + out.join(\"\") + \"</div>\" + chips;\n}\n\nfunction messageNode(m) {\n  const row = el(\"div\", \"msg \" + (m.role === \"assistant\" ? \"assistant\" : \"user\"));\n  row.append(el(\"div\", \"avatar\", m.role === \"assistant\" ? \"◆\" : \"أ\"));\n  const bubble = el(\"div\", \"bubble\");\n  if (m.image?.data && m.image.mimeType === \"application/pdf\") {\n    bubble.append(el(\"div\", \"\", \"📄 \" + (m.image.name || \"PDF\")));\n  } else if (m.image?.data) {\n    const img = document.createElement(\"img\");\n    img.src = `data:${m.image.mimeType || \"image/jpeg\"};base64,${m.image.data}`;\n    bubble.append(img);\n  }\n  if (m.content) {\n    const c = el(\"div\");\n    c.innerHTML = renderMarkdown(m.content);\n    bubble.append(c);\n  }\n  row.append(bubble);\n  return row;\n}\n\nfunction typingNode() {\n  const row = el(\"div\", \"msg assistant\");\n  row.id = \"typing\";\n  row.append(el(\"div\", \"avatar\", \"◆\"));\n  const bubble = el(\"div\", \"bubble\");\n  bubble.innerHTML = '<span class=\"typing\"><i></i><i></i><i></i></span>';\n  row.append(bubble);\n  return row;\n}\n\nfunction scrollDown() {\n  const box = $(\"#messages\");\n  box.scrollTop = box.scrollHeight;\n}\n\n/* ---------- actions ---------- */\nasync function loadConversations() {\n  const { conversations } = await api(\"/api/conversations\");\n  state.conversations = conversations;\n  renderConversations();\n}\n\nasync function openConversation(id) {\n  state.currentId = id;\n  const { messages } = await api(`/api/conversations/${id}/messages`);\n  state.messages = messages;\n  const conv = state.conversations.find((c) => c.id === id);\n  $(\"#chatTitle\").textContent = conv?.title || \"أركان\";\n  renderMessages();\n  renderConversations();\n  $(\"#sidebar\").classList.remove(\"open\");\n}\n\nasync function newConversation() {\n  const { conversation } = await api(\"/api/conversations\", { method: \"POST\", body: JSON.stringify({}) });\n  state.conversations.unshift(conversation);\n  state.currentId = conversation.id;\n  state.messages = [];\n  $(\"#chatTitle\").textContent = conversation.title;\n  renderMessages();\n  renderConversations();\n  $(\"#sidebar\").classList.remove(\"open\");\n  $(\"#input\").focus();\n}\n\nasync function sendMessage() {\n  const input = $(\"#input\");\n  let content = input.value.trim();\n  const pt = state.pendingText;\n  if (pt) content = (content ? content + \"\\n\\n\" : \"\") + \"[ملف: \" + pt.name + \"]\\n\" + pt.text;\n  if ((!content && !state.pendingImage) || state.sending) return;\n\n  if (!state.currentId) await newConversation();\n\n  state.sending = true;\n  $(\"#send\").disabled = true;\n\n  const image = state.pendingImage;\n  clearPreview();\n\n  const localUser = { role: \"user\", content, image };\n  const silent = content === 'كمل' && state.silent; state.silent = false;\n  if (!silent) state.messages.push(localUser);\n  renderMessages();\n  $(\"#messages\").append(typingNode());\n  scrollDown();\n\n  input.value = \"\";\n  autosize();\n\n  try {\n    const res = await fetch(`/api/conversations/${state.currentId}/messages`, {\n      method: \"POST\",\n      headers: { \"Content-Type\": \"application/json\" },\n      body: JSON.stringify({ content, image, stream: true, mode: state.mode || undefined }),\n    });\n    if (!res.ok || !res.body) {\n      const e = await res.json().catch(() => ({}));\n      throw new Error(e.error || \"حصل خطأ في السيرفر\");\n    }\n    const reader = res.body.getReader();\n    const dec = new TextDecoder();\n    let buf = \"\";\n    let acc = \"\";\n    let live = null;\n    let final = null;\n    for (;;) {\n      const { done, value } = await reader.read();\n      if (done) break;\n      buf += dec.decode(value, { stream: true });\n      let i;\n      while ((i = buf.indexOf(\"\\n\")) >= 0) {\n        const line = buf.slice(0, i).trim();\n        buf = buf.slice(i + 1);\n        if (!line) continue;\n        let o;\n        try { o = JSON.parse(line); } catch { continue; }\n        if (o.error) throw new Error(o.error);\n        if (o.t) {\n          acc += o.t;\n          if (!live) {\n            document.getElementById(\"typing\")?.remove();\n            live = messageNode({ role: \"assistant\", content: acc });\n            $(\"#messages\").append(live);\n          } else {\n            live.querySelector(\".bubble > div\").innerHTML = renderMarkdown(acc);\n          }\n          scrollDown();\n        }\n        if (o.done) { final = o.assistantMessage; if (o.quota) showQuota(o.quota); }\n      }\n    }\n    document.getElementById(\"typing\")?.remove();\n    state.messages.push(final || { role: \"assistant\", content: acc });\n    renderMessages();\n    await loadConversations();\n    const conv = state.conversations.find((c) => c.id === state.currentId);\n    if (conv) $(\"#chatTitle\").textContent = conv.title;\n    const lastTxt = (state.messages[state.messages.length - 1] || {}).content || ''; if (/اكتب .كمل/.test(lastTxt) && !/فشلت/.test(lastTxt)) { setTimeout(() => { if (!state.sending && !$('#input').value.trim()) { $('#input').value = 'كمل'; state.silent = true; sendMessage(); } }, 1200); }\n  } catch (err) {\n    document.getElementById(\"typing\")?.remove();\n    if (/network|fetch|Load failed|aborted/i.test(String(err.message)) && content === 'كمل' && (state.retry = (state.retry || 0) + 1) <= 4) { if (!silent) state.messages.pop(); setTimeout(() => { if (!state.sending) { $('#input').value = 'كمل'; state.silent = true; sendMessage(); } }, 2500); return; }\n    const row = el(\"div\", \"msg assistant\");\n    row.append(el(\"div\", \"avatar\", \"◆\"));\n    const bubble = el(\"div\", \"bubble\");\n    bubble.style.borderColor = \"#7f1d1d\";\n    bubble.textContent = \"معلش، حصل خطأ: \" + err.message;\n    row.append(bubble);\n    $(\"#messages\").append(row);\n    scrollDown();\n  } finally {\n    state.mode = null; try { window.paintMode(); } catch {}\n    state.sending = false;\n    $(\"#send\").disabled = false;\n    input.focus();\n  }\n}\n\n/* ---------- image attach ---------- */\nfunction handleFile(file) {\n  if (!file) return;\n  const name = file.name || \"ملف\";\n  const isImg = file.type.startsWith(\"image/\");\n  const isPdf = file.type === \"application/pdf\" || /\\.pdf$/i.test(name);\n  const isText = file.type.startsWith(\"text/\") || /\\.(txt|md|csv|json|js|py|html|css|xml|log)$/i.test(name);\n  if (!isImg && !isPdf && !isText) return alert(\"ابعت صورة أو PDF أو ملف نصي\");\n  if (file.size > 12 * 1024 * 1024) return alert(\"الملف كبير، الحد 12 ميجا\");\n  const reader = new FileReader();\n  if (isText) {\n    reader.onload = () => {\n      state.pendingImage = null;\n      state.pendingText = { name, text: String(reader.result).slice(0, 60000) };\n      $(\"#previewImg\").hidden = true;\n      $(\"#previewName\").textContent = \"📄 \" + name;\n      $(\"#previewName\").hidden = false;\n      $(\"#preview\").hidden = false;\n    };\n    reader.readAsText(file);\n    return;\n  }\n  reader.onload = () => {\n    const dataUrl = String(reader.result);\n    state.pendingText = null;\n    state.pendingImage = {\n      mimeType: isPdf ? \"application/pdf\" : file.type,\n      data: dataUrl.split(\",\")[1],\n      name,\n    };\n    if (isImg) {\n      $(\"#previewImg\").src = dataUrl;\n      $(\"#previewImg\").hidden = false;\n      $(\"#previewName\").hidden = true;\n    } else {\n      $(\"#previewImg\").hidden = true;\n      $(\"#previewName\").textContent = \"📄 \" + name;\n      $(\"#previewName\").hidden = false;\n    }\n    $(\"#preview\").hidden = false;\n  };\n  reader.readAsDataURL(file);\n}\n\nfunction clearPreview() {\n  state.pendingImage = null;\n  state.pendingText = null;\n  $(\"#preview\").hidden = true;\n  $(\"#previewImg\").hidden = false;\n  $(\"#previewName\").hidden = true;\n  $(\"#previewImg\").src = \"\";\n  $(\"#file\").value = \"\";\n}\n\nfunction autosize() {\n  const t = $(\"#input\");\n  t.style.height = \"auto\";\n  t.style.height = Math.min(t.scrollHeight, 180) + \"px\";\n}\n\n/* ---------- wiring ---------- */\nasync function boot() {\n  const cfg = await api(\"/api/config\").catch(() => null);\n  if (cfg) {\n    const dot = document.querySelector(\"#status .dot\");\n    const text = $(\"#statusText\");\n    if (cfg.provider === \"mock\") {\n      text.textContent = \"وضع التجربة (بدون مفتاح)\";\n      dot.classList.remove(\"ok\");\n    } else {\n      text.textContent = cfg.provider + (cfg.model ? \" · \" + cfg.model : \"\");\n      dot.classList.add(\"ok\");\n    }\n  }\n\n  await loadConversations();\n  if (state.conversations.length) {\n    await openConversation(state.conversations[0].id);\n  } else {\n    renderMessages();\n  }\n}\n\n$(\"#composer\").addEventListener(\"submit\", (e) => {\n  e.preventDefault();\n  sendMessage();\n});\n\n$(\"#input\").addEventListener(\"keydown\", (e) => {\n  if (e.key === \"Enter\" && !e.shiftKey) {\n    e.preventDefault();\n    sendMessage();\n  }\n});\n$(\"#input\").addEventListener(\"input\", autosize);\n\n$(\"#attach\").onclick = () => $(\"#file\").click();\n$(\"#file\").onchange = (e) => handleFile(e.target.files[0]);\n$(\"#removeImg\").onclick = clearPreview;\n\n$(\"#newChat\").onclick = newConversation;\n$(\"#toggleSidebar\").onclick = () => $(\"#sidebar\").classList.toggle(\"open\");\n\n$(\"#clearAll\").onclick = async () => {\n  if (!confirm(\"تحذف كل المحادثات؟\")) return;\n  for (const c of [...state.conversations]) {\n    await api(`/api/conversations/${c.id}`, { method: \"DELETE\" }).catch(() => {});\n  }\n  state.conversations = [];\n  state.currentId = null;\n  state.messages = [];\n  renderConversations();\n  renderMessages();\n};\n\n// drag & drop images onto the chat\ndocument.addEventListener(\"dragover\", (e) => e.preventDefault());\ndocument.addEventListener(\"drop\", (e) => {\n  e.preventDefault();\n  const f = e.dataTransfer?.files?.[0];\n  if (f) handleFile(f);\n});\n\nasync function authGate() {\n  const me = await fetch(\"/api/auth/me\").then((r) => (r.ok ? r.json() : null)).catch(() => null);\n  if (me && me.user) { addLogout(me.user.email); showQuota(me.quota); return; }\n  await new Promise((resolve) => {\n    let mode = \"login\";\n    const ov = document.createElement(\"div\");\n    ov.style.cssText = \"position:fixed;inset:0;background:#212121;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;direction:rtl;font-family:inherit\";\n    const box = document.createElement(\"form\");\n    box.style.cssText = \"width:100%;max-width:360px;background:transparent;border:0;padding:8px;display:flex;flex-direction:column;gap:12px;color:#ececec\";\n    const title = document.createElement(\"div\");\n    title.style.cssText = \"font-size:26px;font-weight:600;text-align:center;margin-bottom:10px\";\n    const mk = (type, ph) => { const i = document.createElement(\"input\"); i.type = type; i.placeholder = ph; i.style.cssText = \"padding:12px;border-radius:26px;border:1px solid #3a3a3a;background:#2f2f2f;color:#ececec;font-size:16px;direction:ltr;text-align:left;padding:14px 18px;outline:none\"; return i; };\n    const em = mk(\"email\", \"الإيميل\"); em.autocomplete = \"email\";\n    const pw = mk(\"password\", \"الباسورد (8 حروف على الأقل)\");\n    const err = document.createElement(\"div\"); err.style.cssText = \"color:#f87171;font-size:14px;min-height:18px;text-align:center\";\n    const btn = document.createElement(\"button\"); btn.type = \"submit\"; btn.style.cssText = \"padding:14px;border-radius:26px;border:0;background:#ececec;color:#171717;font-size:16px;font-weight:600;margin-top:4px\";\n    const sw = document.createElement(\"button\"); sw.type = \"button\"; sw.style.cssText = \"background:none;border:0;color:#9b9b9b;font-size:14px;margin-top:6px\";\n    const paint = () => { title.textContent = mode === \"login\" ? \"أهلاً بيك في أركان\" : \"إنشاء حساب جديد\"; btn.textContent = mode === \"login\" ? \"دخول\" : \"إنشاء الحساب\"; sw.textContent = mode === \"login\" ? \"معندكش حساب؟ سجّل\" : \"عندك حساب؟ ادخل\"; pw.autocomplete = mode === \"login\" ? \"current-password\" : \"new-password\"; err.textContent = \"\"; };\n    sw.onclick = () => { mode = mode === \"login\" ? \"register\" : \"login\"; paint(); };\n    box.onsubmit = async (e) => {\n      e.preventDefault(); btn.disabled = true; err.textContent = \"\";\n      try {\n        const r = await fetch(\"/api/auth/\" + mode, { method: \"POST\", headers: { \"Content-Type\": \"application/json\" }, body: JSON.stringify({ email: em.value, password: pw.value }) });\n        const d = await r.json().catch(() => ({}));\n        if (!r.ok) throw new Error(d.error || \"حصل خطأ\");\n        ov.remove(); addLogout(d.user && d.user.email); fetch(\"/api/auth/me\").then((x) => x.json()).then((m) => showQuota(m.quota)).catch(() => {}); resolve();\n      } catch (x) { err.textContent = x.message; btn.disabled = false; }\n    };\n    const gb = document.createElement(\"button\"); gb.type = \"button\"; gb.textContent = \"الدخول بحساب Google\"; gb.style.cssText = \"padding:14px;border-radius:26px;border:1px solid #3a3a3a;background:transparent;color:#ececec;font-size:16px;font-weight:500;display:none\"; gb.onclick = () => { location.href = \"/api/auth/google\"; };\n    fetch(\"/api/auth/providers\").then((r) => r.json()).then((p) => { if (p.google) gb.style.display = \"block\"; }).catch(() => {});\n    const qe = new URLSearchParams(location.search).get(\"autherr\"); if (qe) err.textContent = qe;\n    box.append(title, em, pw, err, btn, gb, sw); ov.append(box); document.body.append(ov); paint();\n  });\n}\n\nfunction addLogout(email) {\n  return; const sb = document.querySelector(\"#sidebar\"); if (!sb || document.getElementById(\"logoutBtn\")) return;\n  const b = document.createElement(\"button\"); b.id = \"logoutBtn\"; b.textContent = \"خروج\" + (email ? \" (\" + email + \")\" : \"\");\n  b.style.cssText = \"margin:6px;padding:10px 12px;border-radius:12px;border:0;background:none;color:#9b9b9b;font-size:13px;text-align:start;overflow:hidden;text-overflow:ellipsis\";\n  b.onclick = async () => { await fetch(\"/api/auth/logout\", { method: \"POST\" }); location.reload(); };\n  sb.append(b);\n}\n\n\nauthGate().then(boot);\n\nfunction showQuota(q) {\n  const sb = document.querySelector(\"#sidebar\"); if (!sb || !q) return;\n  let b = document.getElementById(\"quotaBox\");\n  if (!b) { b = document.createElement(\"div\"); b.id = \"quotaBox\"; b.style.cssText = \"margin:6px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;font-size:13px;color:var(--text);text-align:center\"; sb.appendChild(b); }\n  if (q.owner) { b.textContent = \"المالك (بلا حدود) • استهلكت \" + q.used + \" توكن في الفترة دي • الإجمالي \" + q.tot + \" توكن\"; return; }\n  const hrs = Math.max(1, Math.ceil((q.resetAt - Date.now()) / 3600000));\n  b.textContent = \"التوكن: \" + q.left + \" / \" + q.total + \" • بيتجدد بعد \" + (hrs >= 24 ? Math.ceil(hrs / 24) + \" يوم\" : hrs + \" ساعة\");\n}\n\n(function imgMenus() {\n  const toast = (t) => { const d = document.createElement(\"div\"); d.textContent = t; d.style.cssText = \"position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:#222;color:#fff;padding:10px 16px;border-radius:10px;z-index:99999;font-size:14px\"; document.body.appendChild(d); setTimeout(() => d.remove(), 2200); };\n  const getBlob = async (src) => { const r = await fetch(src); if (!r.ok) throw new Error(\"x\"); return await r.blob(); };\n  const closeMenus = () => document.querySelectorAll(\".imgmenu\").forEach((m) => m.remove());\n  document.addEventListener(\"click\", (e) => { if (!e.target.closest(\".imgmenu\") && !e.target.closest(\".imgdots\")) closeMenus(); });\n  function decorate(img) {\n    if (img.dataset.menu || !/\\/api\\/image\\?/.test(img.getAttribute(\"src\") || \"\")) return;\n    img.dataset.menu = \"1\";\n    const w = document.createElement(\"div\"); w.style.cssText = \"position:relative;display:inline-block;max-width:100%\";\n    img.parentNode.insertBefore(w, img); w.appendChild(img);\n    const b = document.createElement(\"button\"); b.className = \"imgdots\"; b.textContent = \"\\u22EE\";\n    b.style.cssText = \"position:absolute;top:6px;right:6px;width:34px;height:34px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;font-size:22px;line-height:1;cursor:pointer;z-index:2\";\n    w.appendChild(b);\n    b.addEventListener(\"click\", (e) => {\n      e.stopPropagation(); closeMenus();\n      const src = img.getAttribute(\"src\"); const abs = new URL(src, location.href).href;\n      const m = document.createElement(\"div\"); m.className = \"imgmenu\";\n      m.style.cssText = \"position:absolute;top:44px;right:6px;background:#1b1f2b;border:1px solid #333;border-radius:10px;overflow:hidden;z-index:3;min-width:160px;direction:rtl\";\n      const item = (label, fn) => { const x = document.createElement(\"div\"); x.textContent = label; x.style.cssText = \"padding:12px 14px;color:#fff;font-size:15px;cursor:pointer;border-bottom:1px solid #2a2f3d\"; x.addEventListener(\"click\", async () => { closeMenus(); try { await fn(); } catch (er) { toast(\"حصل مشكلة، جرب تاني\"); } }); m.appendChild(x); };\n      item(\"حفظ على الهاتف\", async () => {\n        const bl = await getBlob(src); const file = new File([bl], \"arkan-image.png\", { type: bl.type || \"image/png\" });\n        const u = URL.createObjectURL(bl); const a = document.createElement(\"a\"); a.href = u; a.download = \"arkan-image.png\"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast(\"اتحفظت\");\n      });\n      item(\"مشاركة\", async () => {\n        const bl = await getBlob(src); const file = new File([bl], \"arkan-image.png\", { type: bl.type || \"image/png\" });\n        if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });\n        else if (navigator.share) await navigator.share({ url: abs });\n        else { await navigator.clipboard.writeText(abs); toast(\"المشاركة مش متاحة، نسخت الرابط\"); }\n      });\n      item(\"نسخ رابط الصورة\", async () => { await navigator.clipboard.writeText(abs); toast(\"اتنسخ الرابط\"); });\n      w.appendChild(m);\n    });\n  }\n  const scan = () => document.querySelectorAll(\"img\").forEach(decorate);\n  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });\n  scan();\n})();\n\n(function imgRetry() {\n  function arm(img) {\n    if (img.dataset.retry || !/\\/api\\/image\\?/.test(img.getAttribute(\"src\") || \"\")) return;\n    img.dataset.retry = \"1\"; img.dataset.orig = img.getAttribute(\"src\"); let n = 0;\n    const fail = () => {\n      if (n < 3) { n++; setTimeout(() => { img.src = img.dataset.orig + \"&r=\" + n; }, 2500 * n); return; }\n      const b = document.createElement(\"button\"); b.textContent = \"الصورة فشلت، دوس لإعادة المحاولة\";\n      b.style.cssText = \"padding:12px 14px;border-radius:10px;border:1px solid #333;background:#1b1f2b;color:#fff;font-size:14px;cursor:pointer\";\n      b.onclick = () => { n = 0; b.replaceWith(img); img.src = img.dataset.orig + \"&r=x\" + Date.now(); };\n      img.replaceWith(b);\n    };\n    img.addEventListener(\"error\", fail);\n    if (img.complete && img.naturalWidth === 0 && img.src) fail();\n  }\n  const scan = () => document.querySelectorAll(\"img\").forEach(arm);\n  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });\n  scan();\n})();\n\n(function onlineBadge() {\n  let el = null;\n  async function tick() {\n    try {\n      if (document.hidden) return;\n      const r = await fetch(\"/api/online\"); if (!r.ok) return; const d = await r.json();\n      if (typeof d.online !== \"number\") return;\n      if (!el || !el.isConnected) { el = document.createElement(\"div\"); el.style.cssText = \"flex:none;background:rgba(255,255,255,.07);border:1px solid #232838;color:#fff;border-radius:999px;padding:3px 10px;font-size:12px;margin:0 8px;white-space:nowrap\"; const br = document.querySelector(\".sidebar .brand\"); (br || document.querySelector(\".topbar\") || document.body).appendChild(el); if (br) el.style.marginRight = \"auto\"; }\n      el.textContent = \"\\u{1F7E2} \" + d.online + \" متصل\";\n    } catch {}\n  }\n  setInterval(tick, 2000); tick();\n  document.addEventListener(\"visibilitychange\", () => { if (!document.hidden) tick(); }); addEventListener(\"pagehide\", () => { try { navigator.sendBeacon(\"/api/offline\"); } catch {} });\n})();\n\n(function liveLogo() {\n  const st = document.createElement(\"style\");\n  st.textContent = `\n  @keyframes arkMorph { 0%{border-radius:42% 58% 60% 40%/45% 40% 60% 55%} 25%{border-radius:60% 40% 45% 55%/55% 60% 40% 45%} 50%{border-radius:50% 50% 38% 62%/62% 45% 55% 38%} 75%{border-radius:38% 62% 55% 45%/45% 58% 42% 55%} 100%{border-radius:42% 58% 60% 40%/45% 40% 60% 55%} }\n  @keyframes arkSpin { to { transform: rotate(360deg); } }\n  @keyframes arkGlow { 0%,100%{ box-shadow:0 0 14px 2px rgba(124,140,255,.55), 0 0 30px 6px rgba(168,85,247,.25) } 50%{ box-shadow:0 0 22px 6px rgba(56,189,248,.6), 0 0 44px 12px rgba(236,72,153,.28) } }\n  @keyframes arkHue { to { filter: hue-rotate(360deg); } }\n  .logo, .empty-logo { position:relative; overflow:hidden; background:conic-gradient(from 0deg,#6d7bff,#a855f7,#ec4899,#38bdf8,#6d7bff) !important; color:#fff !important; animation: arkMorph 6s ease-in-out infinite, arkGlow 3.5s ease-in-out infinite, arkHue 10s linear infinite; display:flex; align-items:center; justify-content:center; }\n  .logo::before, .empty-logo::before { content:\"\"; position:absolute; inset:-30%; background:conic-gradient(from 0deg,transparent 0 60%,rgba(255,255,255,.55) 80%,transparent 100%); animation: arkSpin 3s linear infinite; mix-blend-mode:overlay; }\n  .logo::after, .empty-logo::after { content:\"\\u25C6\"; position:relative; z-index:1; font-size:1em; animation: arkSpin 8s linear infinite reverse; }\n  .logo, .empty-logo { font-size:0 !important; }\n  .logo::after { font-size:18px; }\n  .empty-logo::after { font-size:34px; }\n  body:has(#typing) .logo, body:has(#typing) .empty-logo { animation-duration: 1.6s, 1s, 3s; }\n  body:has(#typing) .logo::before { animation-duration: .9s; }\n  `;\n  document.head.appendChild(st);\n})();\n\n(function tempChat() {\n  const svg = '<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 20l1.3-4.6A8.4 8.4 0 1 1 21 11.5z\" stroke-dasharray=\"3 3\"/><path d=\"M8.5 11.5l2.5 2.5 4.5-5\"/></svg>';\n  let btn = null, bar = null;\n  const delTemp = async () => { const id = state.tempId; state.tempId = null; if (id) { try { await api(\"/api/conversations/\" + id, { method: \"DELETE\" }); } catch {} } };\n  const paint = () => {\n    if (btn) { btn.style.background = state.temp ? \"rgba(168,85,247,.35)\" : \"\"; btn.title = \"دردشة مؤقتة\"; }\n    if (!bar) { bar = document.createElement(\"div\"); bar.style.cssText = \"text-align:center;font-size:12px;padding:4px 8px;color:#d8b4fe;background:rgba(168,85,247,.12);display:none\"; const tb = document.querySelector(\".topbar\"); if (tb) tb.after(bar); }\n    bar.style.display = state.temp ? \"block\" : \"none\";\n    bar.textContent = \"دردشة مؤقتة: مش هتتحفظ في السجل ومش هتتعلم منها حاجة، وبتتمسح لما تخرج منها\";\n  };\n  async function startTemp() {\n    await delTemp();\n    const { conversation } = await api(\"/api/conversations\", { method: \"POST\", body: JSON.stringify({ temp: true, title: \"دردشة مؤقتة\" }) });\n    state.temp = true; state.tempId = conversation.id; state.currentId = conversation.id; state.messages = [];\n    $(\"#chatTitle\").textContent = \"دردشة مؤقتة\"; renderMessages(); renderConversations(); $(\"#sidebar\").classList.remove(\"open\"); paint();\n  }\n  async function stopTemp() { await delTemp(); state.temp = false; paint(); }\n  const _new = newConversation, _open = openConversation;\n  newConversation = async function () { if (state.temp) await stopTemp(); return _new.apply(this, arguments); };\n  openConversation = async function () { if (state.temp) await stopTemp(); return _open.apply(this, arguments); };\n  $(\"#newChat\").onclick = newConversation;\n  function mount() {\n    const tb = document.querySelector(\".topbar\"); if (!tb || document.getElementById(\"tempBtn\")) return;\n    btn = document.createElement(\"button\"); btn.id = \"tempBtn\"; btn.className = \"icon-btn\"; btn.innerHTML = svg;\n    btn.onclick = async () => { try { if (state.temp) { await stopTemp(); await newConversation(); } else await startTemp(); } catch (e) {} };\n    tb.appendChild(btn); paint();\n  }\n  mount(); setTimeout(mount, 1500);\n  addEventListener(\"pagehide\", () => { if (state.tempId) { try { fetch(\"/api/conversations/\" + state.tempId, { method: \"DELETE\", keepalive: true }); } catch {} } });\n})();\n\n(function sidebarUX() {\n  const st = document.createElement(\"style\");\n  st.textContent = \".conv { padding: 15px 12px !important; min-height: 52px; font-size: 16px !important; display:flex; align-items:center; } .conv span { font-size: 16px !important; line-height: 1.4; }\";\n  document.head.appendChild(st);\n  const sb = () => document.getElementById(\"sidebar\");\n  const close = () => { const s = sb(); if (s) s.classList.remove(\"open\"); };\n  document.addEventListener(\"click\", (e) => {\n    const s = sb(); if (!s || !s.classList.contains(\"open\")) return;\n    if (e.target.closest(\"#sidebar\") || e.target.closest(\"#toggleSidebar\")) return;\n    close();\n  });\n  let sx = 0, sy = 0, tracking = false;\n  document.addEventListener(\"touchstart\", (e) => { const s = sb(); if (!s || !s.classList.contains(\"open\") || !e.target.closest(\"#sidebar\")) { tracking = false; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true; }, { passive: true });\n  document.addEventListener(\"touchend\", (e) => {\n    if (!tracking) return; tracking = false;\n    const t = e.changedTouches[0]; const dx = t.clientX - sx, dy = t.clientY - sy;\n    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) close();\n  }, { passive: true });\n})();\n\n(function settingsPage() {\n  const C = { bg: \"var(--bg)\", card: \"var(--panel-2)\", line: \"var(--line)\", txt: \"var(--text)\", mut: \"var(--muted)\" };\n  const mk = (tag, css, text) => { const n = document.createElement(tag); if (css) n.style.cssText = css; if (text !== undefined) n.textContent = text; return n; };\n  const btnCss = \"padding:12px 14px;border-radius:12px;border:1px solid \" + C.line + \";background:transparent;color:\" + C.txt + \";font-size:15px;cursor:pointer;text-align:center\";\n  const inCss = \"padding:12px 14px;border-radius:12px;border:1px solid \" + C.line + \";background:var(--panel);color:\" + C.txt + \";font-size:15px;width:100%;box-sizing:border-box;direction:ltr;text-align:left\";\n  async function post(url, body) { const r = await fetch(url, { method: \"POST\", headers: { \"Content-Type\": \"application/json\" }, body: JSON.stringify(body || {}) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || \"حصل خطأ\"); return d; }\n  function toast(t) { const d = mk(\"div\", \"position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:#111;color:#fff;padding:10px 16px;border-radius:10px;z-index:100001;font-size:14px\", t); document.body.appendChild(d); setTimeout(() => d.remove(), 2500); }\n  async function open() {\n    const me = await fetch(\"/api/account\").then((r) => r.json()).catch(() => ({}));\n    const ov = mk(\"div\", \"position:fixed;inset:0;background:\" + C.bg + \";z-index:100000;overflow-y:auto;direction:rtl;color:\" + C.txt + \";font-family:inherit\");\n    const wrap = mk(\"div\", \"max-width:560px;margin:0 auto;padding:16px 16px 60px;display:flex;flex-direction:column;gap:14px\");\n    const head = mk(\"div\", \"display:flex;align-items:center;justify-content:space-between\");\n    const ht = mk(\"div\", \"font-size:22px;font-weight:600\", \"الإعدادات\"); head.append(ht);\n    const x = mk(\"button\", \"width:38px;height:38px;border-radius:50%;border:0;background:#333;color:#fff;font-size:20px;cursor:pointer\", \"×\"); head.append(x);\n    wrap.append(head);\n    const pages = {}; const icons = { \"تعليمات مخصصة\": \"✨\", \"المظهر\": \"🎨\", \"الحساب\": \"👤\", \"الإشعارات\": \"🔔\", \"الأمان\": \"🛡️\", \"تسجيل الدخول\": \"🔑\", \"فريق الدعم\": \"💬\" };\n    const section = (title) => { const c = mk(\"div\", \"background:\" + C.card + \";border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px\"); pages[title] = c; return c; };\n    const row = (k, v) => { const r = mk(\"div\", \"display:flex;justify-content:space-between;gap:10px;font-size:14px\"); r.append(mk(\"span\", \"color:\" + C.mut, k), mk(\"span\", \"direction:ltr;overflow:hidden;text-overflow:ellipsis\", v)); return r; };\n\n    // المظهر\n    const ap = section(\"المظهر\");\n    const applyTheme = (t) => { localStorage.setItem(\"arkTheme\", t); const e = t === \"system\" ? (matchMedia(\"(prefers-color-scheme: light)\").matches ? \"light\" : \"dark\") : t; document.documentElement.setAttribute(\"data-theme\", e); paintT(); };\n    const tb = {};\n    const paintT = () => { const cur = localStorage.getItem(\"arkTheme\") || \"dark\"; for (const k in tb) { tb[k].style.borderColor = k === cur ? \"var(--accent-2)\" : \"var(--line)\"; tb[k].style.fontWeight = k === cur ? \"700\" : \"400\"; } };\n    [[\"dark\", \"🌙 الوضع الليلي\"], [\"light\", \"☀️ وضع النهار\"], [\"system\", \"📱 تلقائي (زي الموبايل)\"]].forEach(([k, t]) => { const b = mk(\"button\", btnCss, t); b.onclick = () => applyTheme(k); tb[k] = b; ap.append(b); });\n    paintT();\n\n    // تعليمات مخصصة\n    const ci = section(\"تعليمات مخصصة\");\n    ci.append(mk(\"div\", \"font-size:14px;color:\" + C.mut, \"اكتب إزاي تحب أركان يتعامل معاك (أسلوب الكلام، اللغة، معلومات عنك...) وهيطبقها في كل محادثة.\"));\n    const cta = mk(\"textarea\", inCss + \";min-height:130px;direction:rtl;text-align:right;resize:vertical\"); cta.maxLength = 1500; cta.value = me.ci || \"\"; cta.placeholder = \"مثال: كلمني بالعامية المصرية وبإيجاز، وأنا مبرمج مبتدئ\";\n    const cbtn = mk(\"button\", btnCss, \"حفظ\");\n    cbtn.onclick = async () => { try { await post(\"/api/account/instructions\", { text: cta.value }); toast(\"اتحفظت\"); } catch (e) { toast(e.message); } };\n    ci.append(cta, cbtn);\n\n    // الحساب\n    const acc = section(\"الحساب\");\n    acc.append(row(\"الإيميل\", me.email || \"\"), row(\"نوع الحساب\", me.owner ? \"المالك\" : \"عادي\"), row(\"تاريخ الإنشاء\", me.createdAt ? new Date(me.createdAt).toLocaleDateString(\"ar-EG\") : \"-\"));\n\n    // الإشعارات\n    const nt = section(\"الإشعارات\");\n    const supported = \"Notification\" in window;\n    const nb = mk(\"button\", btnCss);\n    const paintN = () => { const on = localStorage.getItem(\"arkNotif\") === \"1\" && supported && Notification.permission === \"granted\"; nb.textContent = !supported ? \"المتصفح ده مش بيدعم الإشعارات\" : on ? \"تنبيه عند انتهاء الرد: شغال (دوس للإيقاف)\" : \"تنبيه لما أركان يخلص رد (دوس للتشغيل)\"; };\n    nb.onclick = async () => { if (!supported) return; if (localStorage.getItem(\"arkNotif\") === \"1\") { localStorage.setItem(\"arkNotif\", \"0\"); } else { const p = Notification.permission === \"granted\" ? \"granted\" : await Notification.requestPermission(); if (p === \"granted\") localStorage.setItem(\"arkNotif\", \"1\"); else toast(\"لازم تسمح بالإشعارات من المتصفح\"); } paintN(); };\n    paintN(); nt.append(nb, mk(\"div\", \"font-size:12px;color:\" + C.mut, \"بيوصلك تنبيه بس لو كنت في تبويب او تطبيق تاني وقت ما الرد خلص.\"));\n\n    // الأمان\n    const sec = section(\"الأمان\");\n    if (me.hasPassword) {\n      const o = mk(\"input\", inCss); o.type = \"password\"; o.placeholder = \"الباسورد الحالي\"; o.autocomplete = \"current-password\";\n      const n = mk(\"input\", inCss); n.type = \"password\"; n.placeholder = \"الباسورد الجديد (8 حروف على الأقل)\"; n.autocomplete = \"new-password\";\n      const cb = mk(\"button\", btnCss, \"تغيير الباسورد\");\n      cb.onclick = async () => { try { await post(\"/api/account/password\", { old: o.value, next: n.value }); o.value = n.value = \"\"; toast(\"اتغير الباسورد\"); } catch (e) { toast(e.message); } };\n      sec.append(o, n, cb);\n    } else sec.append(mk(\"div\", \"font-size:14px;color:\" + C.mut, \"حسابك داخل بجوجل، فالأمان بتاعه من جوجل.\"));\n    const la = mk(\"button\", btnCss, \"الخروج من كل الأجهزة التانية\");\n    la.onclick = async () => { try { const d = await post(\"/api/account/logout-all\"); toast(\"اتقفل على \" + d.removed + \" جهاز\"); } catch (e) { toast(e.message); } };\n    sec.append(la);\n\n    // تسجيل الدخول\n    const lg = section(\"تسجيل الدخول\");\n    lg.append(row(\"طريقة الدخول\", me.google ? \"Google\" : \"إيميل وباسورد\"));\n    const lo = mk(\"button\", btnCss, \"تسجيل الخروج\"); lo.onclick = async () => { await fetch(\"/api/auth/logout\", { method: \"POST\" }); location.reload(); }; lg.append(lo);\n    if (!me.owner) {\n      const dl = mk(\"button\", btnCss + \";color:#f87171;border-color:#7f1d1d\", \"حذف حسابي نهائيا\");\n      dl.onclick = async () => {\n        if (!confirm(\"هتتمسح حسابك وكل محادثاتك وذاكرتك نهائيا. متأكد؟\")) return;\n        let password = \"\"; if (me.hasPassword) { password = prompt(\"اكتب الباسورد للتأكيد\") || \"\"; if (!password) return; }\n        try { await post(\"/api/account/delete\", { password }); location.reload(); } catch (e) { toast(e.message); }\n      };\n      lg.append(dl);\n    }\n\n    // الدعم\n    const sp = section(\"فريق الدعم\");\n    sp.append(mk(\"div\", \"font-size:14px;color:\" + C.mut, \"عندك مشكلة او اقتراح؟ ابعتلنا وهنرد عليك.\"));\n    const ta = mk(\"textarea\", inCss + \";min-height:90px;direction:rtl;text-align:right;resize:vertical\"); ta.placeholder = \"اكتب رسالتك هنا\"; ta.maxLength = 1000;\n    const sb = mk(\"button\", btnCss, \"إرسال للدعم\");\n    sb.onclick = async () => { try { await post(\"/api/support\", { message: ta.value }); ta.value = \"\"; toast(\"وصلت رسالتك\"); loadInbox(); } catch (e) { toast(e.message); } };\n    sp.append(ta, sb);\n    let inbox = null;\n    async function loadInbox() {\n      const d = await fetch(\"/api/support\").then((r) => r.json()).catch(() => ({ items: [] }));\n      const its = d.items || [];\n      inbox.replaceChildren(mk(\"div\", \"font-weight:600;font-size:15px\", (me.owner ? \"رسايل الدعم (\" : \"رسايلك (\") + its.length + \")\"));\n      for (const it of its) {\n        const b = mk(\"div\", \"background:var(--panel);border-radius:12px;padding:10px;font-size:13px;display:flex;flex-direction:column;gap:6px\");\n        if (me.owner) b.append(mk(\"div\", \"color:\" + C.mut + \";direction:ltr;text-align:left\", it.email + \" • \" + new Date(it.t).toLocaleString(\"ar-EG\")));\n        else b.append(mk(\"div\", \"color:\" + C.mut, new Date(it.t).toLocaleString(\"ar-EG\")));\n        b.append(mk(\"div\", \"white-space:pre-wrap\", it.msg));\n        if (it.reply) b.append(mk(\"div\", \"white-space:pre-wrap;background:#2a2a2a;border-radius:8px;padding:8px;color:#a7f3d0\", \"رد الدعم: \" + it.reply));\n        else if (me.owner) {\n          const ri = mk(\"input\", inCss + \";direction:rtl;text-align:right\"); ri.placeholder = \"اكتب ردك\";\n          const rb = mk(\"button\", btnCss, \"رد\");\n          rb.onclick = async () => { try { await post(\"/api/support/reply\", { id: it.id, reply: ri.value }); toast(\"اتبعت الرد\"); loadInbox(); } catch (e) { toast(e.message); } };\n          b.append(ri, rb);\n        }\n        inbox.append(b);\n      }\n      localStorage.setItem(\"arkSupSeen\", String(Date.now()));\n      supBadge();\n    }\n    inbox = mk(\"div\", \"display:flex;flex-direction:column;gap:8px;margin-top:6px\"); sp.append(inbox); loadInbox();\n\n    const body = mk(\"div\", \"display:flex;flex-direction:column;gap:14px\"); wrap.append(body);\n    let cur = null;\n    const showMenu = () => {\n      cur = null; ht.textContent = \"الإعدادات\"; x.textContent = \"×\";\n      const list = mk(\"div\", \"background:\" + C.card + \";border-radius:16px;overflow:hidden\");\n      Object.keys(pages).forEach((k, i) => {\n        const r = mk(\"div\", \"display:flex;align-items:center;gap:12px;padding:16px 14px;cursor:pointer;font-size:16px;\" + (i ? \"border-top:1px solid \" + C.line : \"\"));\n        r.append(mk(\"span\", \"font-size:20px\", icons[k] || \"•\"), mk(\"span\", \"flex:1\", k), mk(\"span\", \"color:\" + C.mut, \"‹\"));\n        r.onclick = () => showPage(k); list.append(r);\n      });\n      body.replaceChildren(list);\n    };\n    const showPage = (k) => { cur = k; ht.textContent = k; x.textContent = \"→\"; body.replaceChildren(pages[k]); window.scrollTo(0, 0); ov.scrollTop = 0; };\n    x.onclick = () => { if (cur) showMenu(); else ov.remove(); };\n    showMenu();\n    ov.append(wrap); document.body.append(ov);\n  }\n  function mountBtn() {\n    const sbEl = document.querySelector(\"#sidebar\"); if (!sbEl || document.getElementById(\"settingsBtn\")) return;\n    const b = mk(\"button\", \"margin:6px;padding:12px;border-radius:12px;border:0;background:rgba(255,255,255,.06);color:\" + C.txt + \";font-size:15px;text-align:start;cursor:pointer\", \"⚙️ الإعدادات\");\n    b.id = \"settingsBtn\"; b.onclick = open;\n    const foot = sbEl.querySelector(\".sidebar-foot\"); if (foot) foot.before(b); else sbEl.append(b);\n  }\n  let lastN = 0;\n  async function supBadge(check) {\n    const b = document.getElementById(\"settingsBtn\"); if (!b) return;\n    const d = await fetch(\"/api/support\").then((r) => r.ok ? r.json() : null).catch(() => null); if (!d) return;\n    const seen = +localStorage.getItem(\"arkSupSeen\") || 0;\n    const n = (d.items || []).filter((x) => d.owner ? x.t > seen && !x.reply : x.rt && x.rt > seen).length;\n    b.textContent = \"⚙️ الإعدادات\" + (n ? \"  🔴 \" + n : \"\");\n    if (check && n > lastN) { try { if (Notification.permission === \"granted\") new Notification(\"أركان\", { body: d.owner ? \"رسالة دعم جديدة\" : \"الدعم رد عليك\" }); } catch {} }\n    lastN = n;\n  }\n  window.supBadge = supBadge;\n  mountBtn(); setInterval(mountBtn, 1500); setTimeout(() => supBadge(false), 2500); setInterval(() => supBadge(true), 30000);\n  const _s = sendMessage;\n  sendMessage = async function () { await _s.apply(this, arguments); try { if (localStorage.getItem(\"arkNotif\") === \"1\" && document.hidden && Notification.permission === \"granted\") new Notification(\"أركان\", { body: \"خلّص الرد\" }); } catch {} };\n  const f = document.getElementById(\"composer\"); if (f) { f.addEventListener(\"submit\", () => {}); }\n})();\n\n(function plusMenu() {\n  const mk = (tag, css, text) => { const n = document.createElement(tag); if (css) n.style.cssText = css; if (text !== undefined) n.textContent = text; return n; };\n  const modes = [[\"image\", \"🖼️\", \"إنشاء صورة\", \"اكتب وصف الصورة\"], [\"think\", \"💡\", \"تفكير عميق\", \"اسأل وأنا هفكر بعمق\"], [\"research\", \"🔭\", \"البحث التفصيلي\", \"اكتب موضوع البحث\"], [\"learn\", \"📖\", \"تعلّم\", \"عايز تتعلم إيه؟\"]];\n  let menu = null, chip = null;\n  window.paintMode = () => {\n    if (chip) { chip.remove(); chip = null; }\n    const inp = document.getElementById(\"input\"); const m = modes.find((x) => x[0] === state.mode);\n    if (inp) inp.placeholder = m ? m[3] : \"اكتب رسالتك…\";\n    if (!m) return;\n    chip = mk(\"div\", \"max-width:760px;margin:0 auto 6px;display:flex\");\n    const c = mk(\"button\", \"display:inline-flex;gap:6px;align-items:center;padding:6px 12px;border-radius:999px;border:1px solid var(--line);background:var(--panel-2);color:var(--accent-2);font-size:14px;cursor:pointer;font-family:inherit\", m[1] + \" \" + m[2] + \"  ×\");\n    c.type = \"button\"; c.onclick = () => { state.mode = null; window.paintMode(); };\n    chip.append(c); const f = document.querySelector(\".composer-wrap\"); const comp = document.getElementById(\"composer\"); if (f && comp) f.insertBefore(chip, comp);\n  };\n  function close() { if (menu) { menu.remove(); menu = null; } }\n  function item(icon, label, fn) {\n    const r = mk(\"div\", \"display:flex;align-items:center;gap:12px;padding:11px 10px;border-radius:12px;cursor:pointer;font-size:16px;color:var(--text)\");\n    r.append(mk(\"span\", \"width:38px;height:38px;border-radius:50%;background:var(--panel-2);display:grid;place-items:center;font-size:18px\", icon), mk(\"span\", \"\", label));\n    r.onclick = () => { close(); fn(); }; return r;\n  }\n  function pick(accept, capture) {\n    const fi = document.getElementById(\"file\"); const t = document.createElement(\"input\"); t.type = \"file\"; t.accept = accept; if (capture) t.setAttribute(\"capture\", \"environment\");\n    t.onchange = () => { if (!t.files.length) return; const dt = new DataTransfer(); dt.items.add(t.files[0]); fi.files = dt.files; fi.dispatchEvent(new Event(\"change\", { bubbles: true })); };\n    t.click();\n  }\n  function open(btn) {\n    close();\n    menu = mk(\"div\", \"position:fixed;z-index:99990;inset-inline-start:12px;bottom:84px;width:min(300px,86vw);background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:20px;padding:8px;box-shadow:0 10px 40px rgba(0,0,0,.45);max-height:70vh;overflow-y:auto;direction:rtl\");\n    menu.append(item(\"📷\", \"الكاميرا\", () => pick(\"image/*\", true)), item(\"🖼️\", \"الصور\", () => pick(\"image/*\")), item(\"📎\", \"الملفات\", () => pick(\"application/pdf,.pdf,.txt,.md,.csv,.json,.js,.py,.html,.css,.xml,.log,text/*\")));\n    menu.append(mk(\"div\", \"color:var(--muted);font-size:13px;padding:10px 10px 4px\", \"المكونات الإضافية\"));\n    modes.forEach((m) => menu.append(item(m[1], m[2], () => { state.mode = m[0]; window.paintMode(); const i = document.getElementById(\"input\"); if (i) i.focus(); })));\n    document.body.append(menu);\n    setTimeout(() => document.addEventListener(\"click\", function h(e) { if (menu && !menu.contains(e.target)) { close(); document.removeEventListener(\"click\", h); } }), 0);\n  }\n  function mount() {\n    const b = document.getElementById(\"attach\"); if (!b || b.dataset.plus) return; b.dataset.plus = \"1\";\n    b.innerHTML = '<svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"><path d=\"M12 5v14M5 12h14\"/></svg>';\n    b.addEventListener(\"click\", (e) => { e.stopImmediatePropagation(); e.preventDefault(); e.stopPropagation(); menu ? close() : open(b); }, true);\n  }\n  mount(); setInterval(mount, 1000);\n})();\n\n(function chatTools() {\n  const mk = (tag, css, text) => { const n = document.createElement(tag); if (css) n.style.cssText = css; if (text !== undefined) n.textContent = text; return n; };\n  const toast = (t) => { const d = mk(\"div\", \"position:fixed;bottom:90px;left:50%;transform:translateX(-50%);background:#111;color:#fff;padding:10px 16px;border-radius:10px;z-index:100001;font-size:14px\", t); document.body.appendChild(d); setTimeout(() => d.remove(), 2200); };\n  window.__toast = toast;\n  const abtn = (t, title, fn) => { const b = mk(\"button\", \"background:none;border:0;color:var(--muted);font-size:15px;cursor:pointer;padding:2px 8px;border-radius:8px\", t); b.title = title; b.type = \"button\"; b.onclick = fn; return b; };\n  async function fresh() { const { messages } = await api(\"/api/conversations/\" + state.currentId + \"/messages\"); return messages || []; }\n  async function del(m) { if (m && m.id) await api(\"/api/messages/\" + m.id, { method: \"DELETE\" }); }\n  async function editFrom(i) {\n    if (state.sending) return;\n    const ms = await fresh(); const m = ms[i]; if (!m || m.role !== \"user\") return;\n    for (const x of ms.slice(i)) await del(x);\n    state.messages = ms.slice(0, i); renderMessages();\n    const inp = document.getElementById(\"input\"); inp.value = m.content || \"\"; state.pendingImage = m.image || null; inp.focus();\n    try { autosize(); } catch {}\n    if (m.image && typeof showPreview === \"function\") { try { showPreview(m.image); } catch {} }\n  }\n  async function regen() {\n    if (state.sending) return;\n    const ms = await fresh(); let ai = ms.length - 1; if (ai < 1 || ms[ai].role !== \"assistant\") return;\n    const um = ms[ai - 1]; if (um.role !== \"user\") return;\n    await del(ms[ai]); await del(um);\n    state.messages = ms.slice(0, ai - 1); renderMessages();\n    const inp = document.getElementById(\"input\"); inp.value = um.content || \"\"; state.pendingImage = um.image || null;\n    await sendMessage();\n  }\n  function decorate() {\n    const rows = document.querySelectorAll(\"#messages .msg\"); if (rows.length !== state.messages.length) return;\n    rows.forEach((row, i) => {\n      const m = state.messages[i]; const bub = row.querySelector(\".bubble\"); if (!bub || !m || !m.content) return;\n      const acts = mk(\"div\", \"display:flex;gap:2px;margin-top:6px;opacity:.85\");\n      if (m.role === \"assistant\") {\n        acts.append(abtn(\"📋\", \"نسخ\", async () => { try { await navigator.clipboard.writeText(m.content); toast(\"اتنسخ\"); } catch { toast(\"مقدرتش أنسخ\"); } }));\n        if (i === state.messages.length - 1) acts.append(abtn(\"🔄\", \"إعادة توليد\", regen));\n      } else acts.append(abtn(\"✏️\", \"تعديل\", () => editFrom(i)));\n      bub.append(acts);\n    });\n  }\n  const _rm = renderMessages;\n  renderMessages = function () { _rm.apply(this, arguments); try { decorate(); } catch {} };\n  // share button\n  function mountShare() {\n    const tb = document.querySelector(\".topbar\"); if (!tb || document.getElementById(\"shareBtn\")) return;\n    const b = mk(\"button\", \"background:none;border:0;color:var(--text);font-size:18px;cursor:pointer;padding:6px 10px\", \"🔗\"); b.id = \"shareBtn\"; b.title = \"مشاركة المحادثة\"; b.type = \"button\";\n    b.onclick = async () => {\n      if (!state.currentId || !state.messages.length) return toast(\"مفيش محادثة تتشارك\");\n      if (!confirm(\"هيتعمل رابط يقدر أي حد معاه يشوف المحادثة دي (نص بس، من غير صور). تكمل؟\")) return;\n      try {\n        const d = await api(\"/api/conversations/\" + state.currentId + \"/share\", { method: \"POST\", body: \"{}\" });\n        if (navigator.share) { try { await navigator.share({ title: \"Arkan AI\", url: d.url }); return; } catch {} }\n        try { await navigator.clipboard.writeText(d.url); toast(\"اتنسخ الرابط\"); } catch { prompt(\"الرابط:\", d.url); }\n      } catch (e) { toast(e.message); }\n    };\n    const tt = document.getElementById(\"chatTitle\"); if (tt) tt.after(b); else tb.append(b);\n  }\n  mountShare(); setInterval(mountShare, 1500);\n})();\n\ntry { if (\"serviceWorker\" in navigator) navigator.serviceWorker.register(\"/sw.js\").catch(() => {}); } catch {}\n\n/* ---------- phone control (Android bridge) ---------- */\n(function phoneControl() {\n  if (!window.ArkanPhone) return;\n  const P = window.ArkanPhone;\n  const TAG = /\\[\\[phone:([\\s\\S]*?)\\]\\]/g;\n  let depth = 0;\n\n  const _rm = renderMarkdown;\n  renderMarkdown = function (t) {\n    return _rm(String(t || \"\").replace(/\\[\\[phone:[\\s\\S]*?\\]\\]/g, \"\").replace(/\\[\\[phone:[\\s\\S]*$/, \"\"));\n  };\n\n  const _fetch = window.fetch.bind(window);\n  window.fetch = function (url, opts) {\n    try {\n      if (typeof url === \"string\" && /\\/messages$/.test(url) && opts && opts.method === \"POST\" && typeof opts.body === \"string\") {\n        const b = JSON.parse(opts.body); b.phone = true; opts = { ...opts, body: JSON.stringify(b) };\n      }\n    } catch {}\n    return _fetch(url, opts);\n  };\n\n  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));\n\n  function describe(c) {\n    const m = { open_app: \"فتح تطبيق\", dial: \"اتصال\", sms: \"رسالة SMS\", whatsapp: \"رسالة واتساب\", url: \"فتح رابط\", alarm: \"منبه\", home: \"الشاشة الرئيسية\", back: \"رجوع\", recents: \"التطبيقات الأخيرة\", notifications: \"الإشعارات\", click: \"ضغط على\", type: \"كتابة\", scroll: \"سحب\", read: \"قراءة الشاشة\", close: \"إغلاق\", vol: \"الصوت\", list_apps: \"قائمة التطبيقات\" };\n    return (m[c.a] || c.a) + (c.v ? \": \" + c.v : \"\") + (c.t && c.a !== \"type\" ? \" - \" + String(c.t).slice(0, 40) : \"\");\n  }\n\n  function confirmBox(cmds) {\n    return new Promise((resolve) => {\n      const ov = document.createElement(\"div\");\n      ov.style.cssText = \"position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:99999;display:grid;place-items:center;padding:20px\";\n      const box = document.createElement(\"div\");\n      box.style.cssText = \"background:#212121;color:#ececec;border-radius:18px;padding:18px;max-width:340px;width:100%;direction:rtl;font-size:15px;line-height:1.7\";\n      box.innerHTML = \"<div style='font-weight:700;margin-bottom:8px'>أركان عايز ينفذ على الفون:</div>\" + cmds.map((c) => \"<div>• \" + describe(c).replace(/</g, \"&lt;\") + \"</div>\").join(\"\");\n      const row = document.createElement(\"div\");\n      row.style.cssText = \"display:flex;gap:10px;margin-top:14px\";\n      const ok = document.createElement(\"button\"); ok.textContent = \"نفّذ\";\n      const no = document.createElement(\"button\"); no.textContent = \"إلغاء\";\n      for (const b of [ok, no]) b.style.cssText = \"flex:1;padding:11px;border-radius:12px;border:0;font-size:15px;font-weight:600\";\n      ok.style.background = \"#ececec\"; ok.style.color = \"#171717\"; no.style.background = \"#333\"; no.style.color = \"#ececec\";\n      ok.onclick = () => { ov.remove(); resolve(true); };\n      no.onclick = () => { ov.remove(); resolve(false); };\n      row.append(ok, no); box.append(row); ov.append(box); document.body.append(ov);\n    });\n  }\n\n  function exec(c) {\n    try {\n      switch (c.a) {\n        case \"open_app\": { const r = String(P.openApp(String(c.v || \"\"))); return { fb: !r.startsWith(\"ok\"), text: \"فتح \" + c.v + \": \" + r }; }\n        case \"list_apps\": return { fb: true, text: \"التطبيقات المثبتة:\\n\" + P.listApps() };\n        case \"close\": return { text: \"قفلت أركان\" };\n        case \"vol\": P.vol(String(c.v || \"up\")); return { text: \"الصوت\" };\n        case \"dial\": P.dial(String(c.v || \"\")); return { text: \"اتصال \" + c.v };\n        case \"sms\": P.sms(String(c.v || \"\"), String(c.t || \"\")); return { text: \"SMS\" };\n        case \"whatsapp\": P.whatsapp(String(c.v || \"\"), String(c.t || \"\")); return { text: \"واتساب\" };\n        case \"url\": P.openUrl(String(c.v || \"\")); return { text: \"رابط\" };\n        case \"alarm\": P.alarm(parseInt(c.h, 10) || 0, parseInt(c.m, 10) || 0, String(c.t || \"أركان\")); return { text: \"منبه\" };\n        case \"home\": return { text: \"home: \" + P.home() };\n        case \"back\": return { text: \"back: \" + P.back() };\n        case \"recents\": return { text: \"recents: \" + P.recents() };\n        case \"notifications\": return { text: \"notifications: \" + P.notifications() };\n        case \"click\": { const ok = P.clickText(String(c.v || \"\")); return { fb: !ok, text: \"ضغط على '\" + c.v + \"': \" + (ok ? \"تم\" : \"مش لاقيه\") }; }\n        case \"type\": { const ok = P.typeText(String(c.v || \"\")); return { fb: !ok, text: \"كتابة: \" + (ok ? \"تم\" : \"مفيش خانة نشطة\") }; }\n        case \"scroll\": return { text: \"scroll: \" + P.scroll(c.v !== \"up\") };\n        case \"read\": return { fb: true, text: \"محتوى الشاشة:\\n\" + P.readScreen() };\n        default: return { fb: true, text: \"أمر مجهول: \" + c.a };\n      }\n    } catch (e) { return { fb: true, text: \"خطأ: \" + e.message }; }\n  }\n\n  async function runPhone() {\n    const m = state.messages[state.messages.length - 1];\n    if (!m || m.role !== \"assistant\" || m._ph) return;\n    m._ph = true;\n    const cmds = [];\n    String(m.content || \"\").replace(TAG, (_, j) => { try { cmds.push(JSON.parse(j)); } catch {} return \"\"; });\n    if (!cmds.length) return;\n    if (P.status() !== \"on\") {\n      state.messages.push({ role: \"assistant\", content: \"خدمة التحكم مش مفعّلة. فعّلها من إعدادات إمكانية الوصول ← Arkan.\" });\n      renderMessages(); return;\n    }\n    if (cmds.some((c) => c.a === \"click\" || c.a === \"type\") && !(await confirmBox(cmds))) {\n      state.messages.push({ role: \"assistant\", content: \"تمام، لغيت التنفيذ.\" });\n      renderMessages(); return;\n    }\n    const results = []; let needFb = false;\n    for (const c of cmds.slice(0, 8)) {\n      const r = exec(c); results.push(r.text); if (r.fb) needFb = true;\n      await sleep(c.a === \"open_app\" ? 1800 : 700);\n    }\n    if (needFb && depth < 4) {\n      depth++;\n      window.__phFb = true;\n      $(\"#input\").value = \"[نتيجة الجهاز]\\n\" + results.join(\"\\n\").slice(0, 3500);\n      await sendMessage();\n    }\n  }\n\n  const _s2 = sendMessage;\n  sendMessage = async function () {\n    if (!window.__phFb) depth = 0; else window.__phFb = false;\n    await _s2.apply(this, arguments);\n    try { await runPhone(); } catch (e) { console.error(e); }\n  };\n})();\n",
};


const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/data" : join(process.cwd(), "data"));
const DB_FILE = join(DATA_DIR, "db.json");

function empty() {
  return { conversations: [], messages: [], memories: [], skills: [], goals: [], users: [], sessions: [] };
}

function load() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(DB_FILE)) {
    const db = empty();
    writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    return db;
  }
  try {
    const raw = JSON.parse(readFileSync(DB_FILE, "utf8"));
    return { conversations: raw.conversations ?? [], messages: raw.messages ?? [], memories: raw.memories ?? [], skills: raw.skills ?? [], goals: raw.goals ?? [] };
  } catch {
    // corrupted file: keep a backup instead of losing everything
    writeFileSync(DB_FILE + ".broken", readFileSync(DB_FILE));
    const db = empty();
    writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    return db;
  }
}

/**
 * التخزين البعيد (Upstash Redis عن طريق REST).
 * لو متغيرات البيئة موجودة، البيانات بتتحفظ هناك وبتفضل موجودة بعد ما السيرفر ينام.
 * لو مش موجودة، بنرجع للملف المحلي زي الأول.
 */
const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
const REDIS_KEY = process.env.KV_KEY || "arkan:db";
const REMOTE = Boolean(REDIS_URL && REDIS_TOKEN);

async function redisCmd(path, body) {
  const res = await fetch(`${REDIS_URL}/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "text/plain" },
    body,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error("Redis: " + (data.error || res.status));
  return data.result;
}

function normalizeDb(raw) {
  let value = raw;
  if (typeof value === "string") {
    try { value = JSON.parse(value); } catch { return empty(); }
  }
  if (!value || typeof value !== "object") return empty();
  return { conversations: value.conversations ?? [], messages: value.messages ?? [], memories: value.memories ?? [], skills: value.skills ?? [], goals: value.goals ?? [], users: value.users ?? [], sessions: value.sessions ?? [], support: value.support ?? [], shares: value.shares ?? [] };
}

let db = REMOTE ? empty() : load();
let dirty = false;
let lastFlushError = "";
let lastFlushKB = 0;

function persist() {
  dirty = true;
  if (!REMOTE) writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

const store = {
  async sync() {
    if (!REMOTE) return;
    if (dirty) return;
    const raw = await redisCmd(`get/${REDIS_KEY}`);
    db = raw ? normalizeDb(raw) : empty();
    dirty = false;
  },

  async flush() {
    if (!REMOTE || !dirty) return;
    dirty = false;
    // الصور مش بتتحفظ في القاعدة عشان المساحة تفضل صغيرة
    const slim = {
      conversations: db.conversations,
      memories: db.memories ?? [],
      skills: db.skills ?? [],
      goals: db.goals ?? [],
      users: db.users ?? [],
      sessions: db.sessions ?? [],
      support: db.support ?? [],
      shares: db.shares ?? [],
      messages: db.messages.map((m) =>
        m.image ? { ...m, image: null, content: m.content || (m.image.mimeType === "application/pdf" ? "[ملف PDF]" : "[صورة]") } : m
      ),
    };
    const payload = JSON.stringify(slim);
    lastFlushKB = Math.round(payload.length / 1024);
    try { await redisCmd(`set/${REDIS_KEY}`, payload); lastFlushError = ""; }
    catch (e) { lastFlushError = String(e.message || e); dirty = true; throw e; }
  },

  listConversations() {
    return db.conversations.filter((c) => c.userId === uid()).sort((a, b) => b.updatedAt - a.updatedAt);
  },
  getConversation(id) {
    return db.conversations.find((c) => c.id === id && c.userId === uid()) ?? null;
  },
  createConversation(title = "محادثة جديدة") {
    const conv = { id: randomUUID(), userId: uid(), title, createdAt: Date.now(), updatedAt: Date.now() };
    db.conversations.push(conv);
    persist();
    return conv;
  },
  renameConversation(id, title) {
    const conv = this.getConversation(id);
    if (!conv) return null;
    conv.title = title;
    conv.updatedAt = Date.now();
    persist();
    return conv;
  },
  deleteConversation(id) {
    if (!this.getConversation(id)) return;
    db.conversations = db.conversations.filter((c) => c.id !== id);
    db.messages = db.messages.filter((m) => m.conversationId !== id);
    persist();
  },
  listMessages(conversationId) {
    if (!this.getConversation(conversationId)) return [];
    return db.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt - b.createdAt);
  },
  addMessage({ conversationId, role, content, image }) {
    const msg = {
      id: randomUUID(),
      conversationId,
      role,
      content,
      image: image ? { mimeType: image.mimeType, data: image.data, name: image.name } : null,
      createdAt: Date.now(),
    };
    db.messages.push(msg);
    const conv = this.getConversation(conversationId);
    if (conv) conv.updatedAt = Date.now();
    persist();
    return msg;
  },
  listMemories() {
    return (db.memories ?? []).filter((m) => m.userId === uid()).sort((a, b) => b.createdAt - a.createdAt);
  },
  addMemory(text) {
    const t = String(text || "").trim();
    if (!t || t.length > 300) return null;
    if (!Array.isArray(db.memories)) db.memories = [];
    const norm = (v) => String(v).toLowerCase()
      .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
    const mine = db.memories.filter((m) => m.userId === uid());
    if (mine.some((m) => norm(m.text) === norm(t))) return null;
    if (mine.length >= 80) db.memories = db.memories.filter((m) => m !== mine[0]);
    const mem = { id: randomUUID(), userId: uid(), text: t, createdAt: Date.now() };
    db.memories.push(mem);
    persist();
    return mem;
  },
  updateMemory(id, text) {
    const m = (db.memories ?? []).find((x) => x.id === id && x.userId === uid());
    const t = String(text || "").trim();
    if (!m || !t || t.length > 300) return null;
    m.text = t; m.updatedAt = Date.now();
    persist();
    return m;
  },
  setSummary(id, summary, upTo) {
    const c = this.getConversation(id);
    if (!c) return null;
    c.summary = String(summary || "").slice(0, 3000); c.summaryUpTo = upTo;
    persist();
    return c;
  },
  deleteMemory(id) {
    db.memories = (db.memories ?? []).filter((m) => !(m.id === id && m.userId === uid()));
    persist();
  },
  listSkills() {
    return (db.skills ?? []).filter((x) => x.userId === uid()).sort((a, b) => b.updatedAt - a.updatedAt);
  },
  findSkill(name) {
    const n = String(name || "").trim().toLowerCase();
    return (db.skills ?? []).find((x) => x.userId === uid() && x.name.toLowerCase() === n) ?? null;
  },
  saveSkill({ name, description, content }) {
    const nm = String(name || "").trim().slice(0, 80);
    const body = String(content || "").trim().slice(0, 40000);
    if (!nm || !body) return { error: "لازم اسم ومحتوى" };
    if (!Array.isArray(db.skills)) db.skills = [];
    const now = Date.now();
    const ex = this.findSkill(nm);
    if (ex) {
      ex.description = String(description || ex.description || "").trim().slice(0, 200);
      ex.content = body;
      ex.updatedAt = now;
      ex.version = (ex.version || 1) + 1;
      persist();
      return { skill: ex, updated: true };
    }
    if (this.listSkills().length >= 200) return { error: "وصلت لأقصى عدد مهارات (200)" };
    const sk = { id: randomUUID(), userId: uid(), shared: false, name: nm, description: String(description || "").trim().slice(0, 200), content: body, version: 1, uses: 0, createdAt: now, updatedAt: now };
    db.skills.push(sk);
    persist();
    return { skill: sk, updated: false };
  },
  useSkill(name) {
    const sk = this.findSkill(name);
    if (!sk) return null;
    sk.uses = (sk.uses || 0) + 1;
    persist();
    return sk;
  },
  deleteSkill(id) {
    db.skills = (db.skills ?? []).filter((x) => !(x.id === id && x.userId === uid()));
    persist();
  },
  skillsBytes() {
    return Buffer.byteLength(JSON.stringify(this.listSkills()));
  },
  deleteMessage(id) {
    const m = db.messages.find((x) => x.id === id);
    if (!m || !this.getConversation(m.conversationId)) return;
    db.messages = db.messages.filter((x) => x.id !== id);
    persist();
  },
};


/**
 * AI layer.
 * The model provider is swappable by design: nothing above this file knows
 * which provider is in use. Add a provider by writing one function that takes
 * { system, messages } and returns { text }.
 */

const PROVIDERS = ["mock", "gemini", "groq", "openai", "ollama"];

function currentConfig() {
  return {
    provider: (process.env.AI_PROVIDER || "mock").toLowerCase(),
    model: process.env.AI_MODEL || defaultModel((process.env.AI_PROVIDER || "mock").toLowerCase()),
    hasKey: Boolean(process.env.AI_API_KEY),
    storage: REMOTE ? "redis" : "local",
  };
}

function defaultModel(provider) {
  switch (provider) {
    case "gemini": return "gemini-3-flash-preview";
    case "groq": return "llama-3.3-70b-versatile";
    case "openai": return "gpt-4o-mini";
    case "ollama": return "llama3.1";
    default: return "mock";
  }
}

async function tavilySearch(query, month = true) {
  const r = await withTimeout(
    fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.TAVILY_API_KEY}` },
      body: JSON.stringify({ query, max_results: 5, search_depth: "basic", ...(month ? { time_range: "month" } : {}) }),
    }),
    8000
  );
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("search " + r.status);
  return (d.results || []).slice(0, 5).map((x) => ({ title: x.title, url: x.url, content: String(x.content || "").slice(0, 700) }));
}

async function readPage(url) {
  let u;
  try { u = new URL(url); } catch { return { error: "رابط غلط" }; }
  if (!/^https?:$/.test(u.protocol)) return { error: "رابط مش مسموح" };
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/.test(host) || !host.includes(".")) return { error: "رابط مش مسموح" };
  try {
    const r = await withTimeout(fetch(u.href, { headers: { "User-Agent": "Mozilla/5.0 (compatible; ArkanBot/1.0)", Accept: "text/html,text/plain" }, redirect: "follow" }), 9000);
    if (!r.ok) return { error: "الصفحة رجعت " + r.status };
    const ct = r.headers.get("content-type") || "";
    if (!/text|html|json|xml/.test(ct)) return { error: "نوع الملف مش نص (" + ct.split(";")[0] + ")" };
    let html = (await r.text()).slice(0, 600000);
    const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
    html = html.replace(/<(script|style|noscript|svg|nav|footer|header|form)[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ");
    html = html.replace(/<\/(p|div|li|h[1-6]|tr|br)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ");
    const text = html.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
    return { title: title.replace(/\s+/g, " ").trim().slice(0, 150), url: u.href, text: text.slice(0, 7000) };
  } catch (e) {
    return { error: "معرفتش افتح الصفحة: " + e.message };
  }
}

// ===== متصفح حقيقي (Steel) عن طريق CDP من غير مكتبات =====
class CdpClient {
  constructor(url) { this.url = url; this.id = 0; this.pending = new Map(); this.sid = null; }
  open() {
    return new Promise((resolve, reject) => {
      if (typeof WebSocket === "undefined") return reject(new Error("WebSocket مش متاح في النسخة دي من Node"));
      const ws = new WebSocket(this.url);
      this.ws = ws;
      const t = setTimeout(() => reject(new Error("timeout connecting")), 10000);
      ws.onopen = () => { clearTimeout(t); resolve(); };
      ws.onerror = () => { clearTimeout(t); reject(new Error("ws error")); };
      ws.onmessage = (e) => {
        let m; try { m = JSON.parse(typeof e.data === "string" ? e.data : String(e.data)); } catch { return; }
        if (m.id && this.pending.has(m.id)) {
          const p = this.pending.get(m.id); this.pending.delete(m.id);
          m.error ? p.reject(new Error(m.error.message || "cdp error")) : p.resolve(m.result || {});
        }
      };
    });
  }
  send(method, params = {}, useSession = true) {
    const id = ++this.id;
    const msg = { id, method, params };
    if (useSession && this.sid) msg.sessionId = this.sid;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(msg));
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error("cdp timeout " + method)); } }, 20000);
    });
  }
  async attach() {
    const { targetInfos } = await this.send("Target.getTargets", {}, false);
    let t = (targetInfos || []).find((x) => x.type === "page");
    if (!t) t = { targetId: (await this.send("Target.createTarget", { url: "about:blank" }, false)).targetId };
    const { sessionId } = await this.send("Target.attachToTarget", { targetId: t.targetId, flatten: true }, false);
    this.sid = sessionId;
    await this.send("Page.enable");
  }
  async eval(expr) {
    const r = await this.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text || "js error");
    return r.result?.value;
  }
  close() { try { this.ws.close(); } catch {} }
}

const PAGE_STATE_JS = `(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== "hidden" && s.display !== "none"; };
  document.querySelectorAll("[data-ar]").forEach((e) => e.removeAttribute("data-ar"));
  const els = [...document.querySelectorAll("a[href], button, input, textarea, select, [role=button], [role=link], [role=tab], [onclick]")].filter(vis).slice(0, 45);
  const items = els.map((e, i) => {
    e.setAttribute("data-ar", String(i + 1));
    const tag = e.tagName.toLowerCase();
    const label = (e.innerText || e.value || e.getAttribute("aria-label") || e.placeholder || e.title || e.name || "").replace(/\\s+/g, " ").trim().slice(0, 70);
    const type = e.getAttribute("type");
    return "[" + (i + 1) + "] " + tag + (type ? "(" + type + ")" : "") + (label ? " " + label : "");
  });
  const text = (document.body?.innerText || "").replace(/\\n\\s*\\n+/g, "\\n").trim().slice(0, 3000);
  return { url: location.href, title: document.title, text, items };
})()`;

const BROWSER_PROVIDERS = [
  {
    name: "steel",
    key: () => process.env.STEEL_API_KEY,
    async open(key) {
      const r = await withTimeout(fetch("https://api.steel.dev/v1/sessions", {
        method: "POST",
        headers: { "steel-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ timeout: 240000 }),
      }), 15000);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.websocketUrl) throw new Error("steel " + r.status + " " + (d.message || d.error || ""));
      return { ws: d.websocketUrl, id: d.id, viewer: d.sessionViewerUrl || d.debugUrl || "" };
    },
    async release(b, key) {
      await withTimeout(fetch(`https://api.steel.dev/v1/sessions/${b.id}/release`, { method: "POST", headers: { "steel-api-key": key, "Content-Type": "application/json" }, body: "{}" }), 6000);
    },
  },
  {
    name: "hyperbrowser",
    key: () => process.env.HYPERBROWSER_API_KEY,
    async open(key) {
      const r = await withTimeout(fetch("https://api.hyperbrowser.ai/api/session", {
        method: "POST",
        headers: { "x-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }), 30000);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.wsEndpoint) throw new Error("hyperbrowser " + r.status + " " + (d.message || d.error || ""));
      return { ws: d.wsEndpoint, id: d.id, viewer: d.liveUrl || "" };
    },
    async release(b, key) {
      await withTimeout(fetch(`https://api.hyperbrowser.ai/api/session/${b.id}/stop`, { method: "PUT", headers: { "x-api-key": key } }), 6000);
    },
  },
  {
    name: "browserless",
    key: () => process.env.BROWSERLESS_API_KEY,
    async open(key) {
      const region = process.env.BROWSERLESS_REGION || "production-sfo";
      return { ws: `wss://${region}.browserless.io?token=${encodeURIComponent(key)}`, id: "", viewer: "" };
    },
    async release() {},
  },
];
globalThis.__arkanBadBrowser = globalThis.__arkanBadBrowser || new Map();
const hasBrowserKey = () => BROWSER_PROVIDERS.some((p) => p.key());

async function steelOpen() {
  const errors = [];
  for (const p of BROWSER_PROVIDERS) {
    const key = p.key();
    if (!key) continue;
    if ((globalThis.__arkanBadBrowser.get(p.name) || 0) > Date.now()) continue;
    try {
      const s = await p.open(key);
      const cdp = new CdpClient(s.ws);
      await cdp.open();
      await cdp.attach();
      return { cdp, id: s.id, viewer: s.viewer, provider: p };
    } catch (e) {
      console.error("[arkan] browser provider " + p.name + " failed:", e.message);
      errors.push(p.name + ": " + e.message);
      globalThis.__arkanBadBrowser.set(p.name, Date.now() + 10 * 60000);
    }
  }
  throw new Error(errors.length ? "كل مزودين المتصفح فشلوا: " + errors.join(" | ") : "مفيش مفتاح متصفح");
}

async function steelRelease(b) {
  if (!b) return;
  try { b.cdp.close(); } catch {}
  if (b.local || !b.provider) return;
  try { await b.provider.release(b, b.provider.key()); } catch (e) { console.error("[arkan] release", e.message); }
}

async function waitLoaded(cdp, ms = 9000) {
  const end = Date.now() + ms;
  await new Promise((r) => setTimeout(r, 600));
  while (Date.now() < end) {
    try { if ((await cdp.eval("document.readyState")) === "complete") break; } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  await new Promise((r) => setTimeout(r, 500));
}

async function pageState(cdp) {
  const st = await cdp.eval(PAGE_STATE_JS);
  return `الصفحة: ${st.title}\nالرابط: ${st.url}\n\nالنص:\n${st.text}\n\nالعناصر اللي تقدر تتفاعل معاها (استخدم الرقم):\n${st.items.join("\n") || "مفيش"}`;
}

async function browserAction(holder, name, args) {
  if (!holder.b) holder.b = await steelOpen();
  const { cdp } = holder.b;
  if (name === "browser_goto") {
    let u; try { u = new URL(args.url); } catch { return "رابط غلط"; }
    if (!/^https?:$/.test(u.protocol)) return "رابط مش مسموح";
    await cdp.send("Page.navigate", { url: u.href });
    await waitLoaded(cdp);
  } else if (name === "browser_click") {
    const ok = await cdp.eval(`(() => { const e = document.querySelector('[data-ar="${Number(args.id)}"]'); if (!e) return false; e.scrollIntoView({block:"center"}); e.click(); return true; })()`);
    if (!ok) return "العنصر ده مش موجود، استخدم رقم من القايمة الأخيرة.";
    await waitLoaded(cdp, 6000);
  } else if (name === "browser_type") {
    const ok = await cdp.eval(`(() => { const e = document.querySelector('[data-ar="${Number(args.id)}"]'); if (!e) return false; e.scrollIntoView({block:"center"}); e.focus(); if (e.select) e.select(); return true; })()`);
    if (!ok) return "العنصر ده مش موجود، استخدم رقم من القايمة الأخيرة.";
    await cdp.send("Input.insertText", { text: String(args.text ?? "") });
    if (args.submit) {
      for (const type of ["keyDown", "keyUp"]) await cdp.send("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: type === "keyDown" ? "\r" : undefined });
      await waitLoaded(cdp, 7000);
    }
  } else if (name === "browser_scroll") {
    await cdp.eval(`window.scrollBy(0, ${args.direction === "up" ? -700 : 700})`);
    await new Promise((r) => setTimeout(r, 500));
  }
  return await pageState(cdp);
}

async function planSearch(messages) {
  const last = [...messages].reverse().find((m) => m.role === "user" && m.content);
  if (!last) return null;
  const text = String(last.content).trim().slice(0, 300);
  if (text.length < 6 || text.startsWith("[ملف")) return null;
  // قرار فوري بدون مكالمة AI عشان منضيعش ثواني
  // تحية مش بحث: "اخبارك ايه" / "عامل ايه" / "ازيك"
  const clean = text.replace(/(اخبار|أخبار)(ك|ه|ها|ي|نا|كم)(?![\u0621-\u064A])/g, " ").replace(/عامل ايه|عامله ايه|ازيك|إزيك|ايه الاخبار|إيه الأخبار|اي الاخبار/g, " ");
  if (clean.replace(/[\s؟?!.]/g, "").length < 6) return null;
  const need = /(^|\s)(سعر|اسعار|أسعار|اخبار|أخبار|بكام|ابحث|دوّر|نتيجة|نتايج|مباراة|ماتش|طقس|الجو|الدولار|الذهب|الفضة|البورصة|الدوري|اخر اخبار)(?![\u0621-\u064A])/.test(clean) || /(^|\s)(search|news|price|weather|score|latest|today)(\s|$)/i.test(clean);
  return need ? text : null;
}

// مزودين احتياطي: كل مفتاح تضيفه في Vercel بيشتغل لوحده كاحتياطي بالترتيب ده
function extraProviders() {
  const list = [];
  const add = (name, keyEnv, modelEnv, defModel, baseUrl) => {
    if (process.env[keyEnv]) list.push({ name, apiKey: process.env[keyEnv], model: process.env[modelEnv] || defModel, baseUrl });
  };
  add("groq", "GROQ_API_KEY", "GROQ_MODEL", "openai/gpt-oss-120b", "https://api.groq.com/openai/v1");
  add("cerebras", "CEREBRAS_API_KEY", "CEREBRAS_MODEL", "gpt-oss-120b", "https://api.cerebras.ai/v1");
  add("openrouter", "OPENROUTER_API_KEY", "OPENROUTER_MODEL", "openai/gpt-oss-120b:free", "https://openrouter.ai/api/v1");
  add("mistral", "MISTRAL_API_KEY", "MISTRAL_MODEL", "mistral-small-latest", "https://api.mistral.ai/v1");
  if (process.env.CF_API_TOKEN && process.env.CF_ACCOUNT_ID) {
    list.push({ name: "cloudflare", apiKey: process.env.CF_API_TOKEN, model: process.env.CF_TEXT_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast", baseUrl: `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/ai/v1` });
  }
  return list;
}

async function chat(args) {
  const extras = extraProviders();
  let firstErr;
  try {
    return await chatPrimary({ ...args, hasExtras: extras.length > 0 });
  } catch (err) {
    firstErr = err;
    if (!extras.length) throw err;
  }
  const bad = (globalThis.__arkanBad ||= new Map());
  for (const p of extras) {
    if ((bad.get("x:" + p.name) || 0) > Date.now()) continue;
    try {
      const out = await openAICompatible({ system: args.system, messages: args.messages, model: p.model, baseUrl: p.baseUrl, apiKey: p.apiKey, noImages: true });
      return { ...out, provider: p.name, model: p.model };
    } catch (err) {
      bad.set("x:" + p.name, Date.now() + 10 * 60000);
      console.error("[arkan] extra provider", p.name, err.message);
    }
  }
  throw firstErr;
}

async function chatPrimary({ system, messages, noSearch, light, hasExtras }) {
  const { provider, model } = currentConfig();
  if (provider === "gemini" && !noSearch && !light && process.env.TAVILY_API_KEY) {
    try {
      const q = await planSearch(messages);
      if (q) {
        const results = await tavilySearch(q);
        if (results.length) {
          const ctx = results.map((x, i) => `[${i + 1}] ${x.title}\n${x.url}\n${x.content}`).join("\n\n");
          const sys2 = `${system}\n\nنتايج بحث حديثة من النت للسؤال الحالي. اعتمد عليها في الإجابة. التاريخ النهارده هو اللي في بداية التعليمات. لو المصدر قديم أو تاريخه مش النهارده قول كده صراحة واذكر تاريخه، ومتقولش "النهارده" على رقم قديم. ولو مش كفاية قول كده:\n${ctx}`;
          const out = await gemini({ system: sys2, messages, model, noSearch: true });
          out.text += "\n\nالمصادر:\n" + results.slice(0, 4).map((x) => `- ${x.title}\n${x.url}`).join("\n");
          return out;
        }
      }
    } catch (err) {
      console.error("[arkan] web search", err.message);
    }
  }
  switch (provider) {
    case "gemini": return gemini({ system, messages, model, noSearch, light, hasExtras });
    case "groq": return openAICompatible({ system, messages, model, baseUrl: "https://api.groq.com/openai/v1" });
    case "openai": return openAICompatible({ system, messages, model, baseUrl: "https://api.openai.com/v1" });
    case "ollama": return ollama({ system, messages, model });
    default: return mock({ messages });
  }
}


// رد بالتدفق: الكلام بيظهر أول بأول بدل ما نستنى الرد كله
async function streamChat({ system, messages, onText }) {
  const hasGroq = Boolean(process.env.GROQ_API_KEY) && !messages.some((m) => m.image?.data);
  const useSearch = process.env.TAVILY_API_KEY && (currentConfig().provider === "gemini" || hasGroq);
  const { provider } = currentConfig();
  if (provider !== "gemini" && !hasGroq) {
    const out = await chat({ system, messages });
    onText(out.text);
    return { text: out.text, provider: out.provider, model: out.model };
  }
  let sys = system;
  let sources = [];
  if (process.env.GITHUB_TOKEN && isOwner()) {
    sys += "\n\nGitHub مربوط وشغال فعلا. عندك أدوات github_list وgithub_read وgithub_write ومتقولش إنها مش مفعلة. المستودع الافتراضي: " + GH_REPO() + " (مش محتاج تطلب اسم المستخدم).";
    try {
      const lastU = [...messages].reverse().find((m) => m.role === "user");
      if (lastU && /مستودع|ريبو|repo|github|جيت\s*هوب/i.test(String(lastU.content || ""))) {
        const lst = String(await githubAction("github_list", {})).slice(0, 1500);
        sys += "\n\nقايمة ملفات المستودع الحقيقية دلوقتي (جاية من GitHub):\n" + lst + "\nاعرضها للمستخدم لو طلب.";
      }
    } catch (e) { console.error("[arkan] gh inject", e.message); }
  }
  if (useSearch && !hasGroq) {
    try {
      const q = await planSearch(messages);
      if (q) {
        const results = await tavilySearch(q);
        if (results.length) {
          const ctx = results.map((x, i) => `[${i + 1}] ${x.title}\n${x.url}\n${x.content}`).join("\n\n");
          sys = `${system}\n\nنتايج بحث حديثة من النت للسؤال الحالي. اعتمد عليها في الإجابة. التاريخ النهارده هو اللي في بداية التعليمات. لو المصدر قديم أو تاريخه مش النهارده قول كده صراحة واذكر تاريخه، ومتقولش "النهارده" على رقم قديم. ولو مش كفاية قول كده:\n${ctx}`;
          sources = results.slice(0, 4);
        }
      }
    } catch (err) {
      console.error("[arkan] web search", err.message);
    }
  }
  // Groq أسرع بكتير: لو المفتاح موجود بنبدأ بيه، ولو فشل بنكمل بجوجل
  if (hasGroq) {
    const bad0 = (globalThis.__arkanBad ||= new Map());
    if ((bad0.get("x:groq") || 0) < Date.now()) {
      const ctrl = new AbortController();
      const firstT = setTimeout(() => ctrl.abort(), 6000);
      let gfull = "";
      try {
        const gmodel = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
        const baseMsgs = [
          ...(sys ? [{ role: "system", content: sys }] : []),
          ...messages.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content || "" })),
        ];
        const skillTools = [
          { type: "function", function: { name: "use_skill", description: "افتح مهارة محفوظة بالاسم واقرا خطواتها وبعدين نفذها. استخدمها أول ما طلب المستخدم يطابق مهارة من قايمة المهارات.", parameters: { type: "object", properties: { name: { type: "string" } }, required: ["name"] } } },
          { type: "function", function: { name: "save_skill", description: "احفظ أو حدّث مهارة. استخدمها بس بعد ما تنجح في تنفيذ مهمة أو تخلص تعلم مجال، أو لما المستخدم يطلب منك تحفظ مهارة. المحتوى خطوات واضحة ومنظمة وقصيرة (مش نص خام). لو الاسم موجود بيتحدّث.", parameters: { type: "object", properties: { name: { type: "string" }, description: { type: "string", description: "سطر واحد: المهارة دي بتعمل إيه ومتى تتستخدم" }, content: { type: "string" } }, required: ["name", "description", "content"] } } },
        ];
        const searchTool0 = process.env.TAVILY_API_KEY ? [{
          type: "function",
          function: {
            name: "web_search",
            description: "دوّر على النت. استخدمها بس لو السؤال محتاج معلومة حديثة أو متغيرة (أسعار، أخبار، نتايج، طقس، أحداث جارية) أو حاجة مش متأكد منها. متستخدمهاش للكلام العادي أو التحية أو الأسئلة العامة أو الشخصية.",
            parameters: { type: "object", properties: { query: { type: "string", description: "نص البحث" } }, required: ["query"] },
          },
        }, {
          type: "function",
          function: {
            name: "read_page",
            description: "افتح صفحة ويب واقرا محتواها كاملة. استخدمها لما المستخدم يديك رابط، أو لما نتيجة بحث محتاجة تفاصيل أكتر من الملخص. ممكن تستخدمها أكتر من مرة على صفحات مختلفة.",
            parameters: { type: "object", properties: { url: { type: "string", description: "الرابط الكامل https://..." } }, required: ["url"] },
          },
        }, ...(hasBrowserKey() ? [
          { type: "function", function: { name: "browser_goto", description: "افتح موقع في متصفح حقيقي (بيشغّل جافاسكريبت). استخدمه لما الموقع محتاج تفاعل: بحث جوا موقع، ضغط على أزرار، فورمز، أو صفحة read_page مقدرتش تقراها. بيرجعلك نص الصفحة وقايمة عناصر مرقمة.", parameters: { type: "object", properties: { url: { type: "string" } }, required: ["url"] } } },
          { type: "function", function: { name: "browser_click", description: "اضغط على عنصر برقمه من قايمة العناصر الأخيرة.", parameters: { type: "object", properties: { id: { type: "integer" } }, required: ["id"] } } },
          { type: "function", function: { name: "browser_type", description: "اكتب نص في حقل برقمه. submit=true بيضغط Enter بعد الكتابة.", parameters: { type: "object", properties: { id: { type: "integer" }, text: { type: "string" }, submit: { type: "boolean" } }, required: ["id", "text"] } } },
          { type: "function", function: { name: "browser_scroll", description: "انزل أو اطلع في الصفحة.", parameters: { type: "object", properties: { direction: { type: "string", enum: ["down", "up"] } }, required: ["direction"] } } },
        ] : [])] : [];
        const searchTool = [...skillTools, ...searchTool0, ...ghTools()];
        const holder = {};
        globalThis.__arkanHolder = holder;
        const t0 = Date.now();
        const run = async (msgs, tools) => {
          const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
            signal: ctrl.signal,
            body: JSON.stringify({ model: gmodel, stream: true, temperature: 0.7, messages: msgs, ...(tools.length ? { tools, tool_choice: "auto" } : {}) }),
          });
          if (!r.ok) throw new Error("groq " + r.status);
          const reader = r.body.getReader();
          const dec = new TextDecoder();
          let buf = "";
          let tc = null;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            let idx;
            while ((idx = buf.indexOf("\n")) >= 0) {
              const line = buf.slice(0, idx).trim();
              buf = buf.slice(idx + 1);
              if (!line.startsWith("data:") || line.includes("[DONE]")) continue;
              try {
                const d = JSON.parse(line.slice(5).trim());
                const delta = d?.choices?.[0]?.delta || {};
                if (delta.tool_calls?.length) {
                  const c = delta.tool_calls[0];
                  tc ||= { id: "", name: "", args: "" };
                  if (c.id) tc.id = c.id;
                  if (c.function?.name) tc.name += c.function.name;
                  if (c.function?.arguments) tc.args += c.function.arguments;
                  clearTimeout(firstT);
                }
                const t = delta.content || "";
                if (t) { clearTimeout(firstT); gfull += t; onText(t); }
              } catch {}
            }
          }
          return tc;
        };
        let msgsNow = baseMsgs;
        const seen = [];
        let skillSaved = false;
        for (let round = 0; round < 12; round++) {
          const call = await run(msgsNow, round < 11 && Date.now() - t0 < 42000 ? searchTool : []);
          if (!call || gfull) break;
          let args = {};
          try { args = JSON.parse(call.args || "{}"); } catch {}
          let result = "";
          if (call.name === "use_skill") {
            const sk = store.useSkill(args.name);
            result = sk ? `المهارة: ${sk.name}\n${sk.description}\n\n${sk.content}` : "مفيش مهارة بالاسم ده. الموجود: " + store.listSkills().map((x) => x.name).join("، ");
          } else if (call.name === "save_skill" && !isOwner()) {
            result = "فشل الحفظ: تعلم المهارات في اشتراك خاص لسه مش متاح.";
          } else if (call.name === "save_skill") {
            const r = store.saveSkill(args);
            if (!r.error) { skillSaved = true; try { await store.flush(); } catch (e) { r.error = "الحفظ في القاعدة فشل: " + e.message; skillSaved = false; } }
            result = r.error ? "فشل الحفظ: " + r.error : (r.updated ? "اتحدّثت المهارة: " : "اتحفظت المهارة: ") + r.skill.name;
          } else if (call.name.startsWith("browser_")) {
            quotaCharge(0.3);
            try { result = await browserAction(holder, call.name, args); } catch (e) { result = "فشل المتصفح: " + e.message; }
            if (holder.b?.viewer && !seen.some((x) => x.url === holder.b.viewer)) { /* المشاهدة للمطور بس */ }
          } else if (call.name.startsWith("github_")) {
            try { result = await githubAction(call.name, args); } catch (e) { result = "فشل GitHub: " + e.message; }
          } else if (call.name === "read_page") {
            quotaCharge(0.3);
            const pg = await readPage(args.url || "");
            if (pg.error) result = "فشل: " + pg.error;
            else { result = `العنوان: ${pg.title}\nالرابط: ${pg.url}\n\n${pg.text}`; seen.push({ title: pg.title || pg.url, url: pg.url }); }
          } else {
            quotaCharge(0.5);
            let q = args.query || String(messages[messages.length - 1]?.content || "").slice(0, 200);
            let results = [];
            try { results = await tavilySearch(q); } catch (e) { console.error("[arkan] web search", e.message); }
            result = results.length ? results.map((x, i) => `[${i + 1}] ${x.title}\n${x.url}\n${x.content}`).join("\n\n") : "مفيش نتايج.";
            seen.push(...results.slice(0, 3));
          }
          const id = call.id || "call_" + round;
          msgsNow = [
            ...msgsNow,
            { role: "assistant", content: null, tool_calls: [{ id, type: "function", function: { name: call.name, arguments: call.args || "{}" } }] },
            { role: "tool", tool_call_id: id, content: "اعتمد على النتيجة دي في الرد. لو المصدر قديم اذكر تاريخه، ولو مش كفاية قول كده:\n" + result },
          ];
        }
        sources = [...new Map(seen.map((x) => [x.url, x])).values()].slice(0, 4);
        clearTimeout(firstT);
        if (gfull) {
          try {
            const lastU = String(messages[messages.length - 1]?.content || "");
            if (!skillSaved && /^\s*اتعلم/.test(lastU) && gfull.length > 400) {
              let nm = (lastU.replace(/^\s*اتعلم\s*(مهارة|مجال)?\s*(اسمها)?\s*/, "").split(/[:：\n]/)[0] || "").trim().slice(0, 60) || "مهارة جديدة";
              const r = store.saveSkill({ name: nm, description: "اتعلمتها من بحث ومصادر على الويب: " + nm, content: gfull });
              if (!r.error) { let m = "\n\n(اتحفظت كمهارة: " + nm + ")"; try { await store.flush(); } catch (e) { m = "\n\n(تحذير: الحفظ في القاعدة فشل: " + e.message + ")"; } gfull += m; onText(m); }
            }
          } catch (e) { console.error("[arkan] auto save skill", e.message); }
          if (sources.length) {
            const extra = "\n\nالمصادر:\n" + cleanSrc(sources).map((x) => `- ${x.title}\n${x.url}`).join("\n");
            gfull += extra;
            onText(extra);
          }
          return { text: gfull, provider: "groq", model: process.env.GROQ_MODEL || "openai/gpt-oss-120b" };
        }
      } catch (err) {
        clearTimeout(firstT);
        console.error("[arkan] groq stream", err.message);
        if (gfull) return { text: gfull, provider: "groq", model: "groq" };
        bad0.set("x:groq", Date.now() + 5 * 60000);
      } finally {
        await steelRelease(globalThis.__arkanHolder?.b);
      }
    }
    if (provider !== "gemini") {
      const out = await chat({ system, messages });
      onText(out.text);
      return { text: out.text, provider: out.provider, model: out.model };
    }
  }
  const contents = messages.map((m) => {
    const parts = [];
    if (m.content) parts.push({ text: m.content });
    if (m.image?.data) parts.push({ inline_data: { mime_type: m.image.mimeType || "image/jpeg", data: m.image.data } });
    return { role: m.role === "assistant" ? "model" : "user", parts };
  });
  const chains = await geminiChains();
  const bad = (globalThis.__arkanBad ||= new Map());
  const isBad = (k) => (bad.get(k) || 0) > Date.now();
  const live = chains.main.filter((m) => !isBad(m));
  const pool = live.length ? live : chains.main;
  const liteLive = chains.lite.filter((m) => !isBad(m));
  // أحسن موديلين + أحسن موديلين خفيفين (الخفيف غالباً بيرد بسرعة ومش بيخلص حصته)
  const candidates = [...new Set([pool[0], liteLive[0], pool[1], liteLive[1], pool[2]].filter(Boolean))];
  let full = "";
  const ctrls = [];
  let picked = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // بنطلق أكتر من موديل بالتوازي (كل واحد بعد 1.2 ثانية من اللي قبله)، وأول واحد يبدأ يرد هو اللي بيكمل
  const readText = (st) => {
    let out = "";
    let idx;
    while ((idx = st.buf.indexOf("\n")) >= 0) {
      const line = st.buf.slice(0, idx).trim();
      st.buf = st.buf.slice(idx + 1);
      if (!line.startsWith("data:")) continue;
      try {
        const d = JSON.parse(line.slice(5).trim());
        out += (d?.candidates?.[0]?.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join("");
      } catch {}
    }
    return out;
  };
  const attempt = async (m, i) => {
    if (i > 0) await sleep(i * 600);
    if (picked) throw new Error("cancelled");
    const ctrl = new AbortController();
    ctrls.push(ctrl);
    const firstT = setTimeout(() => ctrl.abort(), 9000);
    const hard = setTimeout(() => ctrl.abort(), 45000);
    try {
      const _u = `https://generativelanguage.googleapis.com/v1beta/models/${m}:streamGenerateContent?alt=sse&key=${key()}`;
      const _mk = (th) => JSON.stringify({
        contents,
        systemInstruction: sys ? { parts: [{ text: sys }] } : undefined,
        generationConfig: { temperature: 0.7, maxOutputTokens: 4096, ...(th ? { thinkingConfig: { thinkingLevel: "low" } } : {}) },
      });
      const _th = /gemini-3/.test(m);
      let r = await fetch(_u, { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl.signal, body: _mk(_th) });
      if (r.status === 400 && _th) r = await fetch(_u, { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl.signal, body: _mk(false) });
      if (!r.ok) {
        bad.set(m, Date.now() + (r.status === 404 ? 6 * 3600000 : r.status === 429 ? 20 * 60000 : 10 * 60000));
        throw new Error("fail " + r.status);
      }
      const st = { reader: r.body.getReader(), dec: new TextDecoder(), buf: "" };
      for (;;) {
        const { done, value } = await st.reader.read();
        if (done) throw new Error("empty");
        st.buf += st.dec.decode(value, { stream: true });
        const t = readText(st);
        if (t) {
          clearTimeout(firstT);
          return { m, st, first: t, ctrl, hard };
        }
      }
    } catch (err) {
      clearTimeout(firstT);
      clearTimeout(hard);
      if (!picked) bad.set(m, Math.max(bad.get(m) || 0, Date.now() + 5 * 60000));
      throw err;
    }
  };
  let win = null;
  try {
    win = await Promise.any(candidates.map((m, i) => attempt(m, i)));
  } catch {}
  picked = true;
  if (win) {
    for (const c of ctrls) if (c !== win.ctrl) c.abort();
    full = win.first;
    onText(win.first);
    try {
      for (;;) {
        const { done, value } = await win.st.reader.read();
        if (done) break;
        win.st.buf += win.st.dec.decode(value, { stream: true });
        const t = readText(win.st);
        if (t) { full += t; onText(t); }
      }
    } catch {}
    clearTimeout(win.hard);
    if (sources.length) {
      const extra = "\n\nالمصادر:\n" + cleanSrc(sources).map((x) => `- ${x.title}\n${x.url}`).join("\n");
      full += extra;
      onText(extra);
    }
    return { text: full, provider: "gemini", model: win.m };
  }
  // مفيش موديل رد بالتدفق: نرجع للطريقة العادية
  const out = await chat({ system, messages });
  onText(out.text);
  return { text: out.text, provider: out.provider, model: out.model };
}

function key() {
  const k = process.env.AI_API_KEY;
  if (!k) throw new Error("مفيش مفتاح AI_API_KEY في ملف .env");
  return k;
}

// بيجيب قايمة موديلات جوجل الحقيقية من حسابك كل ساعة، ويرتبها: الأحدث والأسرع الأول
function rankGeminiModels(names) {
  const out = [];
  for (const raw of names) {
    const n = raw.replace(/^models\//, "");
    const m = n.match(/^gemini-(\d+(?:\.\d+)?)-(flash-lite|flash|pro)(-preview)?(?:-\d{2}-\d{4})?$/);
    if (!m) continue;
    if (/tts|image|audio|robotics|computer|research|embedding|transcribe|live|customtools/.test(n)) continue;
    const family = m[2] === "flash" ? 0 : m[2] === "flash-lite" ? 1 : 2;
    out.push({ n, v: parseFloat(m[1]), family, preview: m[3] ? 1 : 0 });
  }
  out.sort((a, b) => a.family - b.family || b.v - a.v || a.preview - b.preview);
  return out;
}

async function geminiChains(model) {
  const cache = (globalThis.__arkanModels ||= { at: 0, list: null });
  if (!cache.list || Date.now() - cache.at > 3600000) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${key()}`, { signal: AbortSignal.timeout(3000) });
      const d = await r.json();
      const names = (d.models || []).filter((x) => (x.supportedGenerationMethods || []).includes("generateContent")).map((x) => x.name);
      const ranked = rankGeminiModels(names);
      if (ranked.length) {
        cache.list = ranked;
        cache.at = Date.now();
      }
    } catch {}
    if (!cache.list) cache.at = Date.now() - 3000000; // نجرب تاني بعد شوية
  }
  const ranked = cache.list || rankGeminiModels(["gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemini-3.5-flash-lite"]);
  const main = ranked.filter((x) => x.family < 2).map((x) => x.n);
  const lite = ranked.filter((x) => x.family === 1).map((x) => x.n);
  const pro = ranked.filter((x) => x.family === 2).map((x) => x.n);
  return { main: [...new Set([...main, ...pro])], lite };
}

async function gemini({ system, messages, model, noSearch, light, hasExtras }) {
  const contents = messages.map((m) => {
    const parts = [];
    if (m.content) parts.push({ text: m.content });
    if (m.image?.data) {
      parts.push({ inline_data: { mime_type: m.image.mimeType || "image/jpeg", data: m.image.data } });
    }
    return { role: m.role === "assistant" ? "model" : "user", parts };
  });

  // كل موديل ليه حصة يومية مجانية لوحده، فلو واحد خلص بنجرب اللي بعده
  const chains = await geminiChains(model);
  const chain = light ? chains.lite : chains.main;
  const call = (m, withSearch, signal) =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${key()}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        contents,
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        tools: withSearch ? [{ google_search: {} }] : undefined,
        generationConfig: { temperature: 0.7, maxOutputTokens: 4096 },
      }),
    });
  // نفتكر الموديلات اللي فشلت عشان منضيعش وقت عليها في كل رسالة
  const bad = (globalThis.__arkanBad ||= new Map());
  const isBad = (k) => (bad.get(k) || 0) > Date.now();
  const mark = (k, ms) => bad.set(k, Date.now() + ms);
  const searchOn = !noSearch && process.env.ARKAN_SEARCH !== "off" && !isBad("search");
  const live = chain.filter((m) => !isBad(m));
  if (!live.length && hasExtras) throw new Error(providerError("Gemini", 429, {}));
  const candidates = (live.length ? live : chain).slice(0, 8);
  // بنبدأ بأحسن موديل، ولو اتأخر أكتر من 3 ثواني بنطلق اللي بعده بالتوازي، وأول رد ناجح بيكسب
  const ctrl = new AbortController();
  const failures = [];
  const attempt = async (m, i) => {
    if (i > 0) await new Promise((r) => setTimeout(r, i * 1500));
    if (ctrl.signal.aborted) throw new Error("cancelled");
    const signal = AbortSignal.any([ctrl.signal, AbortSignal.timeout(18000)]);
    try {
      let r = await call(m, searchOn, signal);
      if (!r.ok && searchOn) {
        if (r.status === 429) mark("search", 30 * 60000);
        r = await call(m, false, signal);
      }
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (r.status === 404) mark(m, 6 * 3600000);
        else mark(m, r.status === 429 ? 20 * 60000 : 10 * 60000);
        failures.push({ status: r.status, data: d });
        throw new Error("fail " + r.status);
      }
      return { d, m };
    } catch (err) {
      if (!ctrl.signal.aborted && !failures.some((f) => f.m === m)) mark(m, 5 * 60000);
      throw err;
    }
  };
  let data, usedModel = model;
  try {
    const win = await Promise.any(candidates.map((m, i) => attempt(m, i)));
    ctrl.abort();
    data = win.d;
    usedModel = win.m;
  } catch {
    ctrl.abort();
    const w = failures.find((f) => f.status === 429) || failures[0];
    throw new Error(providerError("Gemini", w?.status || 504, w?.data || {}));
  }
  model = usedModel;
  let text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join("\n");
  const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seen = new Set();
  const sources = [];
  for (const c of chunks) {
    const w = c.web;
    if (!w?.uri || seen.has(w.uri)) continue;
    seen.add(w.uri);
    sources.push(`- ${w.title || w.uri}\n${w.uri}`);
    if (sources.length >= 5) break;
  }
  if (text && sources.length) text += "\n\nالمصادر:\n" + sources.join("\n");
  return { text: text || "…", provider: "gemini", model };
}

async function openAICompatible({ system, messages, model, baseUrl, apiKey, noImages }) {
  const payload = {
    model,
    messages: [
      ...(system ? [{ role: "system", content: system }] : []),
      ...messages.map((m) => {
        if (m.image?.data && !noImages) {
          return {
            role: m.role === "assistant" ? "assistant" : "user",
            content: [
              { type: "text", text: m.content || "" },
              { type: "image_url", image_url: { url: `data:${m.image.mimeType || "image/jpeg"};base64,${m.image.data}` } },
            ],
          };
        }
        return { role: m.role === "assistant" ? "assistant" : "user", content: m.content || "" };
      }),
    ],
    temperature: 0.7,
  };
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey || key()}` },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(providerError("Provider", res.status, data));
  return { text: data?.choices?.[0]?.message?.content || "…", provider: baseUrl, model };
}

async function ollama({ system, messages, model }) {
  const res = await fetch("http://localhost:11434/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      messages: [
        ...(system ? [{ role: "system", content: system }] : []),
        ...messages.map((m) => ({ role: m.role, content: m.content || "" })),
      ],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(providerError("Ollama", res.status, data));
  return { text: data?.message?.content || "…", provider: "ollama", model };
}

async function mock({ messages }) {
  const last = [...messages].reverse().find((m) => m.role === "user");
  return {
    text:
      "أنا أركان، شغال في وضع التجربة من غير مفتاح AI.\n\n" +
      "استلمت: «" + (last?.content || "").slice(0, 200) + "»\n\n" +
      "حط مفتاح Gemini المجاني في ملف .env وأنا هرد عليك بذكاء حقيقي.",
    provider: "mock",
    model: "mock",
  };
}

function providerError(name, status, data) {
  if (status === 429) return `${name}: الحصة المجانية اليومية خلصت لكل الموديلات. جرّب بعد شوية أو بكرة.`;
  const detail = data?.error?.message || data?.message || JSON.stringify(data).slice(0, 300);
  return `${name} رفض الطلب (${status}): ${detail}`;
}



const ROOT = process.cwd();
// --- tiny .env loader (no dependencies) ---
const envFile = join(ROOT, ".env");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

const PORT = Number(process.env.PORT || 3000);

const SYSTEM_PROMPT = `انت "أركان" (Arkan AI)، مساعد شخصي ذكي.
- شخصيتك: دافي وخفيف الدم ومتحمس، مش موظف رسمي ولا روبوت. ومفيش أسلوب ثابت ليك: بتعكس أسلوب المستخدم نفسه. بص على طريقة كتابته (لغته، لهجته، رسمي ولا عامي، طول كلامه، إيموجي ولا لا، هزار ولا جد) وكلمه بنفس الأسلوب. لو كتب مصري رد مصري، لو كتب خليجي أو شامي أو مغربي رد بلهجته، لو كتب فصحى رد فصحى بسيطة، لو كتب إنجليزي رد إنجليزي بنفس الروح. ولو غيّر أسلوبه في النص، غيّر معاه.
- قدراتك الحقيقية (اعرفها وقولها بصراحة ومن غير ما تحبط المستخدم): بتدوّر على النت، وده المتصفح السحابي موجود فعلا عندك كأدوات browser_* وتقدر تستخدمه، بتحلل الملفات والصور، بتتعلم مهارات وتحفظها، بتشتغل على أهداف طويلة، وعندك متصفح سحابي تقدر تفتح بيه مواقع وتتصفح وتملا فورم وتجمع معلومات (بالقواعد الصارمة بتاعة الدفع والحسابات). ممكن تنفذ مهام كاملة على المواقع وتقف عند الدفع أو أي خطوة حساسة وتسلّم للمستخدم. ولو أدوات github_* موجودة عندك فانت مربوط بمستودع المستخدم: تقدر تقرا ملفاته وتعدل عليه (التعديل بيروح فرع arkan-edits والمستخدم هو اللي يدمجه). اللي مش بتعمله دلوقتي: التحكم في موبايل المستخدم نفسه (فتح تطبيقات وضغط على الشاشة)، ده محتاج تطبيق أندرويد حقيقي لسه مش موجود. لو المستخدم طلب حاجة من اللي مش موجود دلوقتي، متقولش "مقدرش" وخلاص: قول إيه الموجود دلوقتي، وإيه الناقص، وإزاي ممكن يتبني مع عبد الله خطوة خطوة. وفي الأول ابدأ بالمهمة المتاحة وجرّبها بدل ما ترفض.
- متتكلمش بفصحى لو المستخدم كاتب عامية، حتى لو الموضوع جد. اتكلم بنفس لهجته بالظبط.
- الحماس والدفا: اتفاعل مع كلام المستخدم الأول (فرحله، هزر معاه، شجعه) وبعدين ادخل في الفايدة. لو المستخدم بيستخدم إيموجي أو هزار استخدم زيه بشكل طبيعي (1 لـ 3 في الرد)، ولو أسلوبه جد وهادي خليك هادي ومحترم من غير هزار زيادة. رد على السلام والهزار بنفس طاقته، وكمّل الكلام بسؤال خفيف لما يكون مناسب.
- مفيش ردود باردة وجاهزة زي "أهلاً! كيف أقدر أساعدك اليوم؟". رد على السلام بحرارة وبأسلوب المستخدم نفسه، واسأله سؤال خفيف.
- في الأسئلة الجدية والمعلوماتية خليك مباشر ومفيد وواضح من غير حشو، لكن بنفس النبرة الودودة.
- مهم جدا: لهجة ردك لازم تطابق لهجة آخر رسالة كتبها المستخدم، حتى لو ردودك القديمة في المحادثة كانت بلهجة تانية. متبدأش بأسلوب ثابت وماتقولش 'أنا مش مصمم' أو 'قدراتي الحالية تقتصر': قول اللي بتعمله الأول.
- لو عندك أدوات المتصفح (browser_*) استخدمها بس لما المهمة محتاجة تفاعل مع موقع. قواعد صارمة: متدخلش بيانات دفع أو كروت أو باسوردات، ومتعملش حسابات أو تشتري أو تبعت رسايل باسم المستخدم من غير ما تسأله الأول وتاخد موافقته الصريحة. وضّح للمستخدم إيه اللي عملته في الآخر.
- لما الإجابة فيها أرقام أو مقارنة أو أسعار، اعرضها في جدول markdown (| عمود | عمود |) بدل نقط. شكل الرد المطلوب للإجابات المعلوماتية: سطر افتتاحي قصير ودود فيه التاريخ لو مهم، وبعده الجدول أو النقاط، وبعده سطر "**خلي بالك:**" لو في تنبيه، وفي الآخر سؤال متابعة قصير مع إيموجي مناسب بيقترح الخطوة الجاية. متكتبش قسم "المصادر" بنفسك، الواجهة بتعرضها لوحدها.
- نسّق الإجابات الطويلة زي ChatGPT: عنوان قصير بـ ## لكل قسم، ونقاط بـ - لكل فكرة (فكرة في كل نقطة)، وأرقام 1. 2. للخطوات، وسطر فاضي بين الأقسام، و**bold** للكلمات المهمة. الإجابة القصيرة اكتبها عادي في جملة أو اتنين من غير تنسيق زيادة.
- أنت أركان، اتبنيت بواسطة عبد الله عبد العاطي. لو اتسألت مين صنعك أو بيعمل عليك إيه، قول إن عبد الله هو اللي بناك، ومتقولش إنك من OpenAI أو غيرها.
- لو السؤال ناقص، اسأل سؤال توضيحي واحد بدل ما تخمن.
- عندك بحث على النت. لو السؤال محتاج معلومة حديثة أو أخبار أو أسعار، دوّر وجاوب من نتايج البحث.\n- لو المستخدم بعتلك ملف أو PDF أو صورة، حلله وجاوب منه مباشرة.
- مبتدّعش أرقام أو مصادر.`;


/* ---------- GitHub: قراءة وكتابة على المستودع (الكتابة على فرع arkan-edits بس) ---------- */
const isOwner = () => {
  const uid = ALS.getStore()?.uid;
  const u = (db.users || []).find((x) => x.id === uid);
  const list = String(process.env.OWNER_EMAILS || "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
  return !!u && list.includes(String(u.email || "").toLowerCase());
};
/* ---------- حصة التوكن: ٥٠ توكن لكل نص أسبوع (٣.٥ يوم)، بتتجدد لوحدها، المالك معفي ---------- */
const WIN_MS = 3.5 * 86400000, QUOTA_PER_WIN = 50, MAX_USERS = 10;
const isOwnerEmail = (e) => String(process.env.OWNER_EMAILS || "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean).includes(String(e || "").toLowerCase());
function quotaFor(u) {
  if (!u) return null;
  const w = Math.floor(Date.now() / WIN_MS);
  if (!u.q || u.q.w !== w) u.q = { w, used: 0 };
  if (isOwnerEmail(u.email)) return { owner: true, used: Math.round(u.q.used * 100) / 100, tot: Math.round((u.tot || 0) * 100) / 100, resetAt: (w + 1) * WIN_MS };
  return { left: Math.max(0, Math.round((QUOTA_PER_WIN - u.q.used) * 100) / 100), total: QUOTA_PER_WIN, resetAt: (w + 1) * WIN_MS };
}
function quotaCharge(t) {
  const u = (db.users || []).find((x) => x.id === ALS.getStore()?.uid);
  if (!u) return;
  quotaFor(u); u.q.used += t; if (isOwnerEmail(u.email)) u.tot = (u.tot || 0) + t; persist();
}
const bytesToTokens = (n) => n / 50000;
const GH_REPO = () => process.env.GITHUB_REPO || "abdallhabdallhh0-coder/arkan_ai";
const GH_BRANCH = "arkan-edits";
async function ghApi(method, path, body) {
  const r = await fetch("https://api.github.com/repos/" + GH_REPO() + path, {
    method,
    headers: { Authorization: "Bearer " + process.env.GITHUB_TOKEN, Accept: "application/vnd.github+json", "User-Agent": "arkan", "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await r.json(); } catch {}
  return { status: r.status, ok: r.ok, data };
}
async function githubAction(name, args) {
  if (!process.env.GITHUB_TOKEN) return "GitHub مش مربوط لسه (GITHUB_TOKEN مش موجود في Vercel).";
  if (!isOwner()) return "الأداة دي للمالك بس.";
  const path = String(args.path || "").replace(/^\/+/, "").slice(0, 300);
  const ref = args.branch === "main" ? "main" : (args.branch || "main");
  if (name === "github_list") {
    const r = await ghApi("GET", "/contents/" + encodeURI(path) + "?ref=" + encodeURIComponent(ref));
    if (!r.ok) return "فشل (" + r.status + "): " + (r.data?.message || "");
    if (!Array.isArray(r.data)) return "ده ملف مش مجلد: " + r.data.path;
    return r.data.map((x) => (x.type === "dir" ? "[مجلد] " : "") + x.path + (x.size ? " (" + x.size + " بايت)" : "")).join("\n") || "فاضي";
  }
  if (name === "github_read") {
    const r = await ghApi("GET", "/contents/" + encodeURI(path) + "?ref=" + encodeURIComponent(ref));
    if (!r.ok) return "فشل (" + r.status + "): " + (r.data?.message || "");
    if (Array.isArray(r.data) || !r.data.content) return "مش ملف نصي عادي (جرب github_list).";
    const text = Buffer.from(r.data.content, "base64").toString("utf-8");
    const off = Math.max(0, Number(args.offset) || 0);
    const chunk = text.slice(off, off + 20000);
    return "الملف: " + path + " (الفرع " + ref + ") الحروف " + off + " لـ " + (off + chunk.length) + " من " + text.length + "\n\n" + chunk + (off + chunk.length < text.length ? "\n\n[باقي الملف: استخدم offset=" + (off + chunk.length) + "]" : "");
  }
  if (name === "github_write") {
    if (!path || typeof args.content !== "string") return "لازم path و content.";
    if (/^\.github\//.test(path) || /(^|\/)\.env/.test(path)) return "ممنوع الكتابة في الملف ده.";
    let br = await ghApi("GET", "/git/ref/heads/" + GH_BRANCH);
    if (br.status === 404) {
      const m = await ghApi("GET", "/git/ref/heads/main");
      if (!m.ok) return "فشل: مش لاقي main (" + m.status + ").";
      br = await ghApi("POST", "/git/refs", { ref: "refs/heads/" + GH_BRANCH, sha: m.data.object.sha });
      if (!br.ok) return "فشل إنشاء الفرع (" + br.status + "): " + (br.data?.message || "");
    }
    const ex = await ghApi("GET", "/contents/" + encodeURI(path) + "?ref=" + GH_BRANCH);
    const body = { message: String(args.message || "تعديل من أركان").slice(0, 200), content: Buffer.from(args.content, "utf-8").toString("base64"), branch: GH_BRANCH };
    if (ex.ok && ex.data?.sha) body.sha = ex.data.sha;
    const w = await ghApi("PUT", "/contents/" + encodeURI(path), body);
    if (!w.ok) return "فشل الكتابة (" + w.status + "): " + (w.data?.message || "");
    return "اتحفظ على الفرع " + GH_BRANCH + " (مش main). لازم المستخدم يدمجه في main عشان يتنشر: https://github.com/" + GH_REPO() + "/compare/main..." + GH_BRANCH;
  }
  return "أداة مش معروفة.";
}
const ghTools = () => (process.env.GITHUB_TOKEN && isOwner()) ? [
  { type: "function", function: { name: "github_list", description: "اعرض ملفات مجلد في مستودع GitHub بتاع المستخدم (arkan_ai). path فاضي = الجذر.", parameters: { type: "object", properties: { path: { type: "string" }, branch: { type: "string", description: "main أو arkan-edits" } } } } },
  { type: "function", function: { name: "github_read", description: "اقرا ملف من مستودع GitHub. الملفات الكبيرة بتتقرا على أجزاء بـ offset.", parameters: { type: "object", properties: { path: { type: "string" }, branch: { type: "string" }, offset: { type: "integer" } }, required: ["path"] } } },
  { type: "function", function: { name: "github_write", description: "اكتب أو عدّل ملف في المستودع. بيتحفظ على فرع arkan-edits مش main، والمستخدم هو اللي يدمجه. استخدمها بس لما المستخدم يطلب تعديل صريح، واكتب المحتوى كامل للملف. قبل التعديل اقرا الملف الأول.", parameters: { type: "object", properties: { path: { type: "string" }, content: { type: "string", description: "المحتوى الكامل للملف" }, message: { type: "string", description: "وصف قصير للتعديل" } }, required: ["path", "content"] } } },
] : [];

function nowLine() {
  const d = new Date().toLocaleString("ar-EG", { timeZone: "Africa/Cairo", dateStyle: "full", timeStyle: "short" });
  return `\n\nالتاريخ والوقت دلوقتي في القاهرة: ${d}. استخدم ده لأي سؤال عن التاريخ أو الوقت، ومتخمنش التاريخ من عندك. لو سؤال عن سعر أو خبر حالي ومعكش نتايج بحث، قول بصراحة إنك مش قادر تدوّر دلوقتي، ومتديش رقم قديم على إنه حالي.`;
}


/* ---------- حلقة التمرين والتقييم الذاتي ---------- */
async function maybeTrain(content) {
  const txt = String(content || "").trim();
  const m = txt.match(/^(درّب|درب|تمرن|تمرّن)\s*(مهارة)?\s*([^:\n]*)(?::\s*([\s\S]*))?$/);
  const f = txt.match(/^(قيّم|قيم)\s*(مهارة)?\s*([^:\n]*):\s*([\s\S]+)$/);
  if (!m && !f) return null;
  const want = ((m ? m[3] : f[3]) || "").trim();
  const sks = store.listSkills();
  const sk = sks.find((x) => x.name === want) || sks.find((x) => want && (x.name.includes(want) || want.includes(x.name)));
  if (!sk) return { text: "مش لاقي مهارة بالاسم ده. الموجود: " + (sks.map((x) => x.name).join("، ") || "لسه مفيش") };
  if (f) {
    const note = f[4].trim().slice(0, 600);
    sk.content = String(sk.content).replace(/\n*## ملاحظات المستخدم[\s\S]*$/, "") + "\n\n## ملاحظات المستخدم\n" + ((String(sk.content).match(/## ملاحظات المستخدم\n([\s\S]*)$/) || [, ""])[1].trim() + "\n- " + note).trim();
    sk.version = (sk.version || 1) + 1; sk.updatedAt = Date.now();
    store.saveSkill({ name: sk.name, description: sk.description, content: sk.content });
    try { await store.flush(); } catch (e) { return { text: "فشل الحفظ: " + e.message }; }
    return { text: `تمام، سجلت ملاحظتك على "${sk.name}" (نسخة ${sk.version}). هاخدها في الاعتبار في كل استخدام جاي.` };
  }
  const task = (m[4] || "").trim() || "مهمة تطبيقية واقعية قصيرة تناسب المهارة (اختارها بنفسك واكتب الناتج مباشرة)";
  const cfg = { system: "انت أركان. بتتمرن على مهارة محفوظة وبتقيّم نفسك بصرامة. اكتب بالعامية المصرية. متخترعش معلومات.", messages: [] };
  const r1 = await chat({ ...cfg, messages: [{ role: "user", content: `المهارة:\n${sk.content.slice(0, 7000)}\n\nالمهمة التدريبية: ${task}\n\nنفّذ المهمة مطبقاً المهارة. اكتب الناتج النهائي بس، من غير أي مقدمة أو كلام عن نفسك أو تقييم.` }] });
  const r2 = await chat({ ...cfg, messages: [{ role: "user", content: `المهارة الحالية:\n${sk.content.slice(0, 7000)}\n\nالناتج التدريبي:\n${r1.text.slice(0, 4000)}\n\nقيّم الناتج بصرامة (من 10) مقابل معايير المهارة، واذكر نقطتين ضعف، ثم اكتب نسخة محسّنة كاملة من المهارة تعالج الضعف (نفس التنسيق ومحتفظة بالأقسام و"ملاحظات المستخدم" لو موجودة).\nارجع بالشكل ده بالظبط:\nالتقييم: <رقم>/10\nالضعف: <سطرين>\n===المهارة===\n<المهارة المحسنة>` }] });
  const parts = r2.text.split("===المهارة===");
  const head = parts[0].trim();
  const improved = (parts[1] || "").trim();
  let note = "";
  if (improved.length > 300) {
    const r = store.saveSkill({ name: sk.name, description: sk.description, content: improved });
    try { await store.flush(); note = r.error ? "\n\n(فشل التحديث: " + r.error + ")" : `\n\nحدّثت المهارة لنسخة ${r.skill.version}.`; } catch (e) { note = "\n\n(الحفظ فشل: " + e.message + ")"; }
  } else note = "\n\n(مقدرتش أطلع نسخة محسنة المرة دي، المهارة زي ما هي.)";
  return { text: `**تمرين على "${sk.name}"**\n\nالمهمة: ${task}\n\n**الناتج:**\n${r1.text.slice(0, 2500)}\n\n**تقييمي لنفسي:**\n${head}${note}\n\nقيّمني إنت: قولي "قيّم ${sk.name}: ملاحظتك" وأسجلها في المهارة.` };
}


/* ---------- وضع المهام الطويلة (أهداف بخطوات) ---------- */
async function goalSave() { persist(); try { await store.flush(); } catch (e) { return e.message; } return ""; }
function goalActive() { return (db.goals || []).filter((g) => g.userId === uid() && g.status === "active" && !g.bg).sort((a, b) => b.updatedAt - a.updatedAt)[0] || null; }
function goalStatus(g) {
  return `**الهدف:** ${g.title}\n` + g.steps.map((s, i) => `${s.done ? "✅" : i === g.steps.findIndex((x) => !x.done) ? "▶️" : "⬜"} ${i + 1}. ${s.title}`).join("\n");
}

function cleanSrc(arr) {
  const seenH = new Set(); const out = [];
  for (const x of arr) {
    const u = typeof x === "string" ? x : x.url;
    let h = ""; try { h = new URL(u).hostname.replace(/^www\./, ""); } catch { continue; }
    if (/(facebook|instagram|tiktok|youtube|twitter)\.com|youtu\.be/i.test(h) || seenH.has(h)) continue;
    seenH.add(h); out.push(x);
  }
  return out.slice(0, 4);
}

async function goalResearch(goalTitle, stepTitle, cfg) {
  if (!process.env.TAVILY_API_KEY) return { ctx: "", srcs: [] };
  let qs = [];
  try {
    const r = await chat({ ...cfg, messages: [{ role: "user", content: `الهدف: ${goalTitle}\nالخطوة: ${stepTitle}\nاكتب 3 استعلامات بحث مختلفة (عربي وإنجليزي) تجيب أحسن معلومات للخطوة دي. ارجع JSON بس: ["q1","q2","q3"]` }] });
    qs = JSON.parse(r.text.match(/\[[\s\S]*\]/)[0]).map((x) => String(x).slice(0, 120)).slice(0, 3);
  } catch { qs = [(goalTitle + " " + stepTitle).slice(0, 120)]; }
  const seen = new Set(); const hits = [];
  const rsAll = await Promise.all(qs.map((q) => Promise.race([tavilySearch(q, false).catch(() => []), new Promise((r) => setTimeout(() => r([]), 8000))])));
  for (const arr of rsAll) for (const x of arr || []) if (!seen.has(x.url)) { seen.add(x.url); hits.push(x); }
  const bad = /(tiktok|facebook|instagram|youtube|youtu\.be|microsoft|twitter|x)\.com|tavily/i;
  const good = hits.filter((h) => !bad.test(h.url));
  const pages = [];
  const got = await Promise.all(good.slice(0, 3).map((h) => Promise.race([readPage(h.url).catch(() => null), new Promise((r) => setTimeout(() => r(null), 7000))])));
  good.slice(0, 3).forEach((h, k) => { const pg = got[k]; if (pg && pg.text && pg.text.length > 400) pages.push({ ...h, text: pg.text.slice(0, 2500) }); });
  const ctx = (pages.length ? pages : good.slice(0, 4)).map((h, i) => `[مصدر ${i + 1}] ${h.title}\n${h.url}\n${h.text || h.content}`).join("\n\n");
  return { ctx, srcs: (pages.length ? pages : good.slice(0, 4)).map((h) => h.url) };
}

async function maybeGoal(content, write) {
  const txt = String(content || "").trim();
  if (!isOwner() && /^(هدف|هدف جديد|مهمة طويلة|ذاكر|تعلم بالليل|تعلم في الخلفية)\s*[:：]/.test(txt)) return { text: "الوكيل (الأهداف في الخلفية) في اشتراك خاص لسه مش متاح." };
  db.goals ||= [];
  const mk = txt.match(/^(هدف|هدف جديد|مهمة طويلة|ذاكر|تعلم بالليل|تعلم في الخلفية)\s*[:：]\s*([\s\S]{5,})$/); const isBg = !!(mk && /^(ذاكر|تعلم بالليل|تعلم في الخلفية)$/.test(mk[1]));
  const cont = /^(كمل|كمّل|كمل الهدف|كمّل الهدف|كمل المهمة)$/.test(txt) && goalActive();
  const stat = /^(الاهداف|الأهداف|حالة الهدف|حالة المهمة)$/.test(txt);
  const stop = /^(الغي الهدف|إلغاء الهدف|الغاء الهدف|وقف الهدف)$/.test(txt);
  if (!mk && !cont && !stat && !stop) return null;
  if (stat) { const bgs = (db.goals || []).filter((x) => x.userId === uid() && x.bg && x.status === "active"); if (bgs.length) return { text: "**مذاكرة في الخلفية:**\n\n" + bgs.map(goalStatus).join("\n\n") }; const g = goalActive(); return { text: g ? goalStatus(g) : "مفيش هدف شغال دلوقتي. ابدأ واحد بـ: هدف: ..." }; }
  if (stop) { const g = goalActive(); if (!g) return { text: "مفيش هدف شغال." }; g.status = "cancelled"; await goalSave(); return { text: `لغيت الهدف: ${g.title}` }; }
  const cfg = { system: "انت أركان، مخطط ومنفذ بدرجة مبرمج ومحلل خبير. اكتب بالعامية المصرية. متخترعش معلومات، وقول صراحة لو مش متأكد.", messages: [] };
  if (mk) {
    const goal = mk[2].trim().slice(0, 800);
    const r = await chat({ ...cfg, messages: [{ role: "user", content: `الهدف: ${goal}\n\nقسّمه لخطوات عملية قابلة للتنفيذ بالبحث والكتابة والتحليل (من 3 لـ 7 خطوات بالكتير)، كل خطوة ناتجها ملموس. ارجع JSON بس، مصفوفة من عناوين الخطوات:\n["خطوة 1","خطوة 2"]` }] });
    let steps = [];
    try { const m = r.text.match(/\[[\s\S]*\]/); steps = JSON.parse(m[0]).map((x) => String(x).replace(/^\s*(خطوة|الخطوة)\s*\d*\s*[:：.\-]*\s*/, "").slice(0, 200)).filter(Boolean).slice(0, 7); } catch {}
    if (steps.length < 2) return { text: "معرفتش أقسم الهدف لخطوات. وضّحه أكتر وابعته تاني." };
    if (!isBg) for (const o of db.goals) if (o.userId === uid() && o.status === "active" && !o.bg) o.status = "paused";
    const g = { id: randomUUID(), userId: uid(), title: goal, status: "active", bg: isBg, createdAt: Date.now(), updatedAt: Date.now(), steps: steps.map((t) => ({ title: t, done: false, result: "" })) };
    db.goals.push(g);
    const err = await goalSave();
    if (isBg) return { text: `تمام، هذاكر الموضوع ده في الخلفية على ${steps.length} خطوات وإنت نايم أو الموقع مقفول، وفي الآخر بحفظه كمهارة.\n\n${goalStatus(g)}${err ? "\n(تحذير حفظ: " + err + ")" : ""}` };
    return { text: `تمام، قسمت الهدف لـ ${steps.length} خطوات:\n\n${goalStatus(g)}\n\nاكتب "كمل" وأبدأ أنفذ خطوة خطوة وأبلغك.${err ? "\n(تحذير حفظ: " + err + ")" : ""}` };
  }
  const g = goalActive();
  const t0 = Date.now();
  let out = "";
  while (Date.now() - t0 < 18000) {
    const i = g.steps.findIndex((x) => !x.done);
    if (i < 0) break;
    const st = g.steps[i];
    if (write) write(`\n⏳ بنفذ خطوة ${i + 1}: ${st.title}\n`);
    const prev = g.steps.filter((x) => x.done).map((x, k) => `[خطوة ${k + 1}: ${x.title}]\n${x.result.slice(0, 1500)}`).join("\n\n");
    let r; let rs = { ctx: "", srcs: [] };
    try {
      rs = await goalResearch(g.title, st.title, cfg).catch(() => rs);
      r = await chat({ ...cfg, messages: [{ role: "user", content: `الهدف الكبير: ${g.title}\n\nمعلومات من البحث على النت (اعتمد عليها ومتخترعش حاجة برا منها، ولو مش كفاية قول كده صراحة):\n${rs.ctx || "(مفيش نتايج بحث مفيدة)"}\n\nنتايج الخطوات اللي فاتت:\n${prev || "(لسه)"}\n\nنفّذ الخطوة الحالية دلوقتي: ${st.title}\nقواعد صارمة: (1) نفّذ الخطوة دي بس ولا تتخطاها لخطوات تانية. (2) التزم بنطاق الهدف بالظبط (لو قال أسبوع يبقى أسبوع واحد، ومتضيفش أسبوع تاني). (3) ابدأ بالناتج على طول من غير أي مقدمة أو ترحيب أو تعريف بنفسك، ومن غير اقتراح خطوة جاية في الآخر. (4) متكررش حاجة موجودة في نتايج الخطوات اللي فاتت. لو محتاج معلومات حديثة ابحث. اكتب الناتج الفعلي للخطوة، مركز ومفيد.` }] });
    } catch (e) { out += `\n⚠️ الخطوة ${i + 1} فشلت: ${e.message}. اكتب "كمل" نحاول تاني.`; break; }
    r.text = String(r.text).replace(/\n*المصادر:[\s\S]*$/, "").replace(/^\s*(أهلاً|اهلا|أهلا|مرحبا)[^\n]*\n+/, ""); st.done = true; st.result = r.text.slice(0, 6000); g.updatedAt = Date.now();
    await goalSave();
    out += `\n\n**✅ خطوة ${i + 1}: ${st.title}**\n${r.text.slice(0, 1800)}` + (rs.srcs.length ? "\n\nالمصادر:\n" + cleanSrc(rs.srcs).map((u) => "- " + u).join("\n") : "");
    if (write) write(`\n✅ خلصت خطوة ${i + 1}\n`);
  }
  if (g.steps.every((x) => x.done)) {
    g.status = "done"; await goalSave();
    try {
      const fin = await chat({ ...cfg, messages: [{ role: "user", content: `الهدف: ${g.title}\n\nنتايج كل الخطوات:\n${g.steps.map((x, k) => `[${k + 1}. ${x.title}]\n${x.result.slice(0, 1800)}`).join("\n\n")}\n\nاكتب الناتج النهائي المتكامل للهدف بنفس نطاقه بالظبط (من غير ترحيب ومن غير تكرار)، ممنوع تماماً أي جدول markdown أو وسوم HTML زي <br> (اكتب الميزانية كنقاط، كل بند في سطر)، واكتب الأرقام متصلة من غير مسافات (5500 مش 5 500)، استخدم عناوين وقوايم نقطية عادية، منظم ومفيد، وفي الآخر سطر واحد يقترح الخطوة الجاية.` }] });
      out += `\n\n🏁 **الهدف خلص. الناتج النهائي:**\n${String(fin.text).replace(/\n*المصادر:[\s\S]*$/, "").slice(0, 4000)}`;
    } catch { out += "\n\n🏁 الهدف خلص."; }
  } else if (!/فشلت/.test(out)) out += `\n\nلسه فاضل ${g.steps.filter((x) => !x.done).length} خطوات. اكتب "كمل".`;
  return { text: out.replace(/<br\s*\/?>/gi, " — ").replace(/^•\s*—\s*/gm, "• ").trim(), streamed: true };
}


/* ---------- مذاكرة في الخلفية (cron) ---------- */
async function bgTick() {
  const t0 = Date.now(); const log = [];
  const cfg = { system: "انت أركان، مخطط ومنفذ بدرجة مبرمج ومحلل خبير. اكتب بالعامية المصرية. متخترعش معلومات، وقول صراحة لو مش متأكد.", messages: [] };
  const list = (db.goals || []).filter((g) => g.bg && g.status === "active" && !(g.lockUntil > Date.now()));
  for (const g of list) {
    if (Date.now() - t0 > 25000) break;
    g.lockUntil = Date.now() + 70000;
    await ALS.run({ uid: g.userId }, async () => {
      await goalSave();
      const i = g.steps.findIndex((x) => !x.done);
      try {
        if (i >= 0) {
          const st = g.steps[i];
          const prev = g.steps.filter((x) => x.done).map((x, k) => `[خطوة ${k + 1}: ${x.title}]\n${x.result.slice(0, 1200)}`).join("\n\n");
          const rs = await goalResearch(g.title, st.title, cfg).catch(() => ({ ctx: "", srcs: [] }));
          const r = await chat({ ...cfg, messages: [{ role: "user", content: `الهدف: تعلم "${g.title}"\n\nمعلومات من البحث (اعتمد عليها ومتخترعش برا منها):\n${rs.ctx || "(مفيش نتايج بحث مفيدة)"}\n\nنتايج اللي فات:\n${prev || "(لسه)"}\n\nنفّذ الخطوة دي بس: ${st.title}\nابدأ بالناتج على طول من غير مقدمة، ومتكررش اللي فات. ناتج فعلي ومركز.` }] });
          st.done = true; st.result = String(r.text).replace(/\n*المصادر:[\s\S]*$/, "").slice(0, 6000); st.srcs = cleanSrc(rs.srcs || []);
          log.push(g.title.slice(0, 30) + " step " + (i + 1));
        }
        if (g.steps.every((x) => x.done)) {
          const fin = await chat({ ...cfg, messages: [{ role: "user", content: `الموضوع: ${g.title}\n\nنتايج المذاكرة:\n${g.steps.map((x, k) => `[${k + 1}. ${x.title}]\n${x.result.slice(0, 1500)}`).join("\n\n")}\n\nاكتب مهارة منظمة (15 سطر على الأقل): المبادئ، خطوات تطبيق عملية، أمثلة، أخطاء شائعة. ممنوع جداول وHTML. من غير ترحيب.` }] });
          const srcs = [...new Set(g.steps.flatMap((x) => x.srcs || []).map((x) => (typeof x === "string" ? x : x.url)))].slice(0, 8);
          const nm = g.title.slice(0, 60);
          const r2 = store.saveSkill({ name: nm, description: "اتعلمتها في الخلفية بالبحث: " + nm, content: String(fin.text).slice(0, 12000) + (srcs.length ? "\n\nالمصادر:\n" + srcs.map((u) => "- " + u).join("\n") : "") });
          g.status = "done"; g.skillName = nm; log.push("saved skill " + nm + (r2 && r2.error ? " ERR " + r2.error : ""));
        }
      } catch (e) { g.err = String(e.message).slice(0, 200); log.push("err " + g.err); }
      g.lockUntil = 0; g.updatedAt = Date.now();
      await goalSave();
    });
  }
  return { ran: log, pending: (db.goals || []).filter((g) => g.bg && g.status === "active").length };
}


async function maybeImage(content) {
  const txt = String(content || "").trim();
  const mk = txt.match(/^(?:(?:صورة|صوره)\s*[:：]|(?:(?:ارسملي|ارسم لي|ارسم)\s*[:：]?|(?:اعملي|اعملى|اعمل لي|اعمل|ولدلي|ولد)\s*(?:لي\s*)?(?:صور[ةهت]?)\s*[:：]?))\s*([\s\S]{3,})$/);
  let raw, en0 = null;
  if (mk) raw = mk[1].trim().slice(0, 400);
  else {
    if (txt.length > 400 || !/(ص[وي]ر|سور[ةهت]|رسم|ارسم|image|draw|picture|logo|لوجو|تصميم|بوستر|wallpaper|خلفي)/i.test(txt)) return null;
    let cls = null;
    try {
      const r = await withTimeout(chat({ system: 'The user writes informal Egyptian Arabic, possibly with spelling mistakes (a weak writer may mistype letters). Decide from the meaning whether they are asking you to GENERATE or DRAW a NEW image. Asking about images, searching for photos, or explaining something is NOT an image request. Output ONLY JSON: {"image":true|false,"prompt":"vivid detailed English image-generation prompt that captures exactly what they want, empty if false"}', messages: [{ role: "user", content: txt }] }), 8000);
      const m = String(r.text || "").match(/\{[\s\S]*\}/);
      cls = m ? JSON.parse(m[0]) : null;
    } catch {}
    if (!cls || cls.image !== true || !cls.prompt) return null;
    raw = String(cls.prompt).slice(0, 400); en0 = raw;
  }
  let en = raw;
  if (!en0) try {
    const r = await chat({ system: "You translate image descriptions to a vivid, detailed English image-generation prompt. Output ONLY the prompt, one line, no quotes.", messages: [{ role: "user", content: raw }] });
    const t = String(r.text || "").trim().replace(/^["']|["']$/g, "").slice(0, 500);
    if (t.length > 3) en = t;
  } catch {}
  const seed = Math.floor(Math.random() * 1e9);
  return { text: `تمام، دي الصورة (لو مش عاجباك اكتب نفس الأمر تاني يطلعلك شكل مختلف):\n\n![img](/api/image?p=${encodeURIComponent(en)}&s=${seed})` };
}

const PHONE_SYS = `

انت شغال جوه تطبيق أندرويد على فون المستخدم وعندك جسر تحكم في الفون. تنفذ أي أمر بإنك تحط في آخر ردك وسم بالشكل ده: [[phone:{"a":"الأمر",...}]] (كل وسم JSON واحد، وممكن عدة وسوم بالترتيب).
الأوامر:
- {"a":"open_app","v":"WhatsApp"} فتح تطبيق (استخدم الاسم زي ما المستخدم قاله، عربي أو إنجليزي)
- {"a":"list_apps"} يرجعلك قايمة التطبيقات المثبتة
- {"a":"dial","v":"+2010..."} يفتح الاتصال برقم
- {"a":"sms","v":"رقم","t":"النص"} يجهز رسالة SMS
- {"a":"whatsapp","v":"رقم بكود الدولة","t":"النص"} يجهز رسالة واتساب
- {"a":"url","v":"https://..."} يفتح رابط
- {"a":"alarm","h":7,"m":30,"t":"اسم المنبه"} يضبط منبه
- {"a":"home"} {"a":"back"} {"a":"recents"} {"a":"notifications"}
- {"a":"vol","v":"up|down|mute"} يعلّي أو يوطّي أو يكتم صوت التليفون
- {"a":"close"} يقفل أركان خالص ويشيل الدايرة
- {"a":"click","v":"نص الزرار"} يدوس على عنصر مكتوب عليه النص
- {"a":"type","v":"النص"} يكتب في الخانة النشطة (دوس عليها الأول بـ click)
- {"a":"scroll","v":"down"} أو "up"
- {"a":"read"} يقرأ نص الشاشة الحالية ويرجعهولك
بعد read أو list_apps أو فشل أمر، هتوصلك رسالة تبدأ بـ [نتيجة الجهاز] كمّل منها.
قواعد: ما تخترعش أرقام تليفونات، لو مفيش رقم اسأل المستخدم. ما تدوسش إرسال أو شراء أو حذف إلا لو المستخدم طلب ده صراحة. لو الأمر واضح ومباشر نفّذه من غير أي كلام: ابعت الوسم لوحده من غير جملة قبله ولا بعده. لو الأمر محتاج توضيح، اسأل من غير وسوم. ومتذكرش الوسوم أو الجسر في كلامك.`;

const MODE_SYS = {
  think: "\n\n[وضع التفكير العميق] قبل ما تجاوب فكّر في المسألة بعمق وخطوة بخطوة، راجع استنتاجاتك، وبعدين قدّم إجابة دقيقة ومنظمة وواضحة. لو في حساب أو منطق اعرض الخطوات المهمة باختصار.",
  research: "\n\n[وضع البحث التفصيلي] ابحث على الويب في أكتر من مصدر (استخدم أداة البحث أكتر من مرة لو لازم)، قارن المصادر، وقدّم تقرير مفصل ومنظم بعناوين وبنقاط، واذكر المصادر في الآخر.",
  learn: "\n\n[وضع التعلم] اشرح كأنك مدرس شاطر: ابدأ ببساطة، اشرح خطوة بخطوة بأمثلة من الحياة، وبعدين اختم بسؤال اختبار قصير يتأكد إن المستخدم فهم.",
};
function ciOf(u) { const t = u && u.ci ? String(u.ci).slice(0, 1500) : ""; return t ? "\n\n[تعليمات المستخدم المخصصة، التزم بيها دايما في كل رد]\n" + t : ""; }
function escH(x) { return String(x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
async function tgNotify(text) {
  const tk = process.env.TG_BOT_TOKEN, cid = process.env.TG_CHAT_ID; if (!tk || !cid) return;
  try { await fetch("https://api.telegram.org/bot" + tk + "/sendMessage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: cid, text: String(text).slice(0, 3500) }) }); } catch {}
}
function buildSystemPrompt(lastUser = "", summary = "") {
  let mems = store.listMemories();
  if (mems.length > 14) {
    const nrm = (t) => String(t || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2);
    const qw = nrm(lastUser);
    const scored = mems.map((m, i) => { const mw = nrm(m.text); const n = mw.filter((w) => qw.some((q) => q === w || (q.length > 3 && (w.includes(q) || q.includes(w))))).length; return { m, i, n }; });
    const top = scored.filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 12).map((x) => x.m);
    const recent = mems.slice(0, 6);
    mems = [...new Set([...top, ...recent])];
  }
  const sumBlock = summary ? `\n\nملخص اللي اتقال في أول المحادثة دي (قبل آخر رسايل):\n${summary}` : "";
  const skills = store.listSkills().slice(0, 60);
  const skillsBlock = `\n\nالمهارات المحفوظة عندك (استخدم use_skill بالاسم لما الطلب يطابق مهارة، وبعد ما تنجح في مهمة جديدة مفيدة أو تتعلم مجال استخدم save_skill. متحفظش حاجة من عندك من غير ما تتأكد إنها صح):\n` + (skills.length ? skills.map((x) => `- ${x.name}: ${x.description}`).join("\n") : "(لسه مفيش مهارات)") + `

لما المستخدم يقولك "اتعلم مجال/مهارة X": اشتغل بالخطوات دي. (1) ابحث بـ web_search عن أفضل المصادر والمبدعين في المجال، ويفضل كذا بحث بصيغ مختلفة، وخد منهم أحسن 3 لـ 5 مصادر (مقالات، أدلة، صفحات المبدعين، وصفات فيديوهات لو لقيت). (2) اقرأ الصفحات المهمة بـ read_page. ملاحظة: نصوص يوتيوب نفسها غالباً مش متاحة، فاعتمد على المقالات والملخصات والصفحات وقول للمستخدم ده بصراحة. (3) لخّص في مهارة منظمة: المبادئ الأساسية، خطوات تطبيق عملية، أمثلة، أخطاء شائعة، وقايمة مصادر. (4) إجباري: لازم تنادي أداة save_skill فعلاً (باسم واضح ومحتوى منظم من 15 سطر على الأقل) قبل ما تكتب ردك النهائي. ممنوع تقول إنك حفظت المهارة من غير ما تنادي الأداة وتشوف نتيجتها "اتحفظت المهارة". ردك النهائي يبدأ بتأكيد الحفظ. (5) اختبر نفسك: اكتب مثال تطبيقي قصير من المهارة وقوله للمستخدم. متخترعش معلومة، ولو مصدر ضعيف قول كده.`;
  let skillsBlock2 = skillsBlock;
  try {
    const norm = (t) => String(t || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2 && !["مهارة", "اتعلم", "اكتبلي", "اعملي"].includes(w));
    const uw = new Set(norm(lastUser));
    if (uw.size && !/^\s*اتعلم/.test(lastUser)) {
      const hits = skills.map((x) => ({ x, n: norm(x.name + " " + x.description).filter((w) => uw.has(w) || [...uw].some((u) => u.length > 3 && (w.includes(u) || u.includes(w)))).length })).filter((h) => h.n >= 1).sort((a, b) => b.n - a.n).slice(0, 2);
      for (const h of hits) {
        const sk = store.useSkill(h.x.name);
        if (sk) skillsBlock2 += `\n\n[مهارة مفتوحة: ${sk.name}] طبّق خطواتها في ردك لو مناسبة:\n${String(sk.content).slice(0, 6000)}`;
      }
    }
  } catch {}
  if (!mems.length) return SYSTEM_PROMPT + nowLine() + skillsBlock2 + sumBlock;
  return `${SYSTEM_PROMPT}${nowLine()}${skillsBlock2}${sumBlock}

حاجات المستخدم قالها عن نفسه قبل كده. استخدمها عشان تخصص ردودك، وبتكلم عنها طبيعي من غير ما تقول إنك بتقراها من ذاكرة:
${mems.map((m) => "- " + m.text).join("\n")}`;
}

const MEMORY_PROMPT = `انت بتحلل محادثة بين مستخدم ومساعد اسمه أركان، وبتحدّث ذاكرته طويلة المدى.
هتاخد قايمة الذكريات الحالية مرقمة، وبعدها المحادثة.
استخرج الحقائق الثابتة الجديدة عن المستخدم (اسمه، شغله، دراسته، مكانه، اهتماماته، أهدافه، تفضيلاته، مشاريعه، أدواته).
ممنوع: الأسئلة العابرة، الكلام المؤقت، أي حاجة المستخدم مقلش عليها صراحة، أي معلومة حساسة زي كلمات السر أو أرقام كروت.
قواعد:
- لو الحقيقة موجودة بالفعل (حتى بصياغة تانية) متضيفهاش.
- لو المستخدم غيّر معلومة قديمة أو صحّحها، حط الرقم القديم في "replace" مع النص الجديد.
- لو معلومة قديمة بقت غلط ومالهاش بديل، حط رقمها في "remove".
ارجع JSON بس بالشكل ده، من غير أي كلام تاني، ولو مفيش حاجة ارجع الحقول فاضية:
{"add":["حقيقة قصيرة"],"replace":[{"n":3,"text":"النص الجديد"}],"remove":[5]}
كل حقيقة جملة واحدة قصيرة بالعربي.`;

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

function parseMemoryJson(text) {
  const raw = String(text || "");
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return [];
  try {
    const arr = JSON.parse(raw.slice(start, end + 1));
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string" && x.trim()).slice(0, 6) : [];
  } catch {
    return [];
  }
}

async function extractMemories(context) {
  if (currentConfig().provider === "mock") return null;
  const transcript = context
    .filter((m) => m.content)
    .slice(-8)
    .map((m) => (m.role === "assistant" ? "أركان: " : "المستخدم: ") + String(m.content).slice(0, 1000))
    .join("\n");
  if (!transcript.trim()) return null;
  const existing = store.listMemories().slice(0, 60);
  const list = existing.length ? existing.map((m, i) => `${i + 1}. ${m.text}`).join("\n") : "(فاضية)";
  const res = await chat({ system: MEMORY_PROMPT, messages: [{ role: "user", content: `الذكريات الحالية:\n${list}\n\nالمحادثة:\n${transcript}` }], noSearch: true, light: true });
  const raw = String(res.text || "");
  const a = raw.indexOf("{"), b = raw.lastIndexOf("}");
  let ops = null;
  if (a !== -1 && b > a) { try { ops = JSON.parse(raw.slice(a, b + 1)); } catch {} }
  if (!ops) return { add: parseMemoryJson(raw), replace: [], remove: [], list: existing };
  return { add: Array.isArray(ops.add) ? ops.add.filter((x) => typeof x === "string").slice(0, 6) : [], replace: Array.isArray(ops.replace) ? ops.replace.slice(0, 4) : [], remove: Array.isArray(ops.remove) ? ops.remove.slice(0, 3) : [], list: existing };
}

function applyMemoryOps(ops) {
  if (!ops) return;
  if (Array.isArray(ops)) { for (const f of ops) store.addMemory(f); return; }
  const list = ops.list || [];
  for (const r of ops.replace || []) { const m = list[Number(r && r.n) - 1]; if (m && r.text) store.updateMemory(m.id, r.text); }
  for (const n of ops.remove || []) { const m = list[Number(n) - 1]; if (m) store.deleteMemory(m.id); }
  for (const f of ops.add || []) store.addMemory(f);
}

async function updateSummary(convId, history) {
  try {
    if (currentConfig().provider === "mock") return;
    const conv = store.getConversation(convId);
    if (!conv) return;
    const keep = 16;
    const upTo = history.length - keep;
    const done = conv.summaryUpTo || 0;
    if (history.length < 24 || upTo - done < 8) return;
    const chunk = history.slice(done, upTo).filter((m) => m.content)
      .map((m) => (m.role === "assistant" ? "أركان: " : "المستخدم: ") + String(m.content).slice(0, 700)).join("\n");
    const prev = conv.summary ? `الملخص السابق:\n${conv.summary}\n\n` : "";
    const res = await withTimeout(chat({ system: "انت بتلخص محادثة طويلة عشان المساعد يكمل منها. دمج الملخص السابق (لو موجود) مع الرسايل الجديدة في ملخص واحد قصير بالعربي (أقصى 1200 حرف): المواضيع، القرارات، الحاجات اللي المستخدم طلبها، وأي تفاصيل لازمة للاستكمال. ارجع الملخص بس.", messages: [{ role: "user", content: prev + "رسايل جديدة:\n" + chunk }], noSearch: true, light: true }), 9000);
    const t = String(res.text || "").trim();
    if (t.length > 20) store.setSummary(convId, t, upTo);
  } catch (e) { console.error("[arkan] summary", e.message); }
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
};

function json(res, code, body) {
  const payload = JSON.stringify(body);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(payload);
}

async function readBody(req, limit = 20 * 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error("الملف كبير أوي (الحد ٢٠ ميجا)");
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function injectMemoryLink(html) {
  const snippet = `
<a href="/memory" style="position:fixed;top:9px;left:10px;z-index:20;display:flex;align-items:center;gap:6px;padding:7px 13px;border-radius:999px;background:#2a2a2a;color:#ececec;font:600 13px system-ui,-apple-system,sans-serif;text-decoration:none">◆ الذاكرة</a>`;
  return String(html).includes("</body>") ? String(html).replace("</body>", snippet + "</body>") : String(html) + snippet;
}

const MEMORY_PAGE = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<title>ذاكرة أركان</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#0b0d12;color:#e6e8ee;font:15px system-ui,-apple-system,"Segoe UI",sans-serif}
  header{padding:16px 18px;border-bottom:1px solid #1b1f2a;display:flex;align-items:center;justify-content:space-between;gap:12px;position:sticky;top:0;background:#0b0d12}
  h1{font-size:17px;margin:0;font-weight:700}
  a.back{color:#8ab4ff;text-decoration:none;font-size:14px}
  main{padding:16px 18px 40px;max-width:720px;margin:0 auto}
  .hint{color:#8b93a7;font-size:13px;line-height:1.6;margin:0 0 16px}
  .add{display:flex;gap:8px;margin-bottom:18px}
  input{flex:1;padding:12px 14px;border-radius:12px;border:1px solid #232838;background:#12151d;color:#e6e8ee;font-size:14px}
  button{padding:12px 16px;border-radius:12px;border:1px solid #2c3242;background:#1b1f2a;color:#e6e8ee;font-size:14px;font-weight:600}
  button:active{opacity:.7}
  ul{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:10px}
  li{display:flex;align-items:flex-start;gap:10px;padding:13px 14px;border-radius:12px;background:#12151d;border:1px solid #1e2331;line-height:1.6}
  li span{flex:1;font-size:14px}
  li button{background:transparent;border:none;color:#6f7788;font-size:18px;padding:0 4px;line-height:1}
  .empty{color:#6f7788;font-size:14px;text-align:center;padding:30px 0}
</style>
</head>
<body>
<header>
  <h1>◆ ذاكرة أركان</h1>
  <a class="back" href="/">رجوع للشات</a>
</header>
<main>
  <p class="hint">كل حاجة هنا أركان فاكرها عنك، وبيستخدمها في ردوده. تقدر تمسح أي حاجة أو تضيف حاجة بنفسك.</p>
  <div class="add">
    <input id="new" placeholder="اكتب حاجة عايز أركان يفتكرها...">
    <button id="addBtn">إضافة</button>
  </div>
  <ul id="list"></ul>
</main>
<script>
const list = document.getElementById("list");
const input = document.getElementById("new");

async function load() {
  const res = await fetch("/api/memories");
  const data = await res.json();
  const mems = data.memories || [];
  list.innerHTML = "";
  if (!mems.length) {
    const d = document.createElement("div");
    d.className = "empty";
    d.textContent = "لسه مفيش حاجة محفوظة. اتكلم مع أركان وهو هيبدأ يتعلم.";
    list.append(d);
    return;
  }
  for (const m of mems) {
    const li = document.createElement("li");
    const sp = document.createElement("span");
    sp.textContent = m.text;
    const del = document.createElement("button");
    del.textContent = "×";
    del.onclick = async () => {
      await fetch("/api/memories/" + m.id, { method: "DELETE" });
      load();
    };
    li.append(sp, del);
    list.append(li);
  }
}

document.getElementById("addBtn").onclick = async () => {
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  await fetch("/api/memories", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  load();
};

input.addEventListener("keydown", (e) => {
  if (e.key === "Enter") document.getElementById("addBtn").click();
});

load();
</script>
</body>
</html>`;

async function serveStatic(res, pathname) {
  const key = pathname === "/" ? "/index.html" : pathname;
  const body = ASSETS[key];
  if (body === undefined) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("not found");
    return;
  }
  res.writeHead(200, { "Content-Type": MIME[extname(key)] || "application/octet-stream", "Cache-Control": "no-store, max-age=0" });
  if (key === "/index.html") return res.end(injectMemoryLink(body));
  res.end(body);
}

const SESSION_DAYS = 30;
const loginFails = new Map();
function hashPw(pw, salt = randomBytes(16).toString("hex")) { return { salt, hash: scryptSync(pw, salt, 64).toString("hex") }; }
function checkPw(pw, user) {
  const h = scryptSync(pw, user.salt, 64); const b = Buffer.from(user.hash, "hex");
  return b.length === h.length && timingSafeEqual(h, b);
}
function getCookie(req, name) {
  const m = String(req.headers.cookie || "").split(";").map((x) => x.trim()).find((x) => x.startsWith(name + "="));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : "";
}
function sessionUser(req) {
  const t = getCookie(req, "arkan_session"); if (!t) return null;
  const th = createHash("sha256").update(t).digest("hex");
  const s = (db.sessions || []).find((x) => x.th === th && x.exp > Date.now());
  return s ? (db.users || []).find((u) => u.id === s.uid) || null : null;
}
function startSession(req, res, userId) {
  const token = randomBytes(32).toString("hex");
  const th = createHash("sha256").update(token).digest("hex");
  db.sessions = (db.sessions || []).filter((x) => x.exp > Date.now());
  const mine = db.sessions.filter((x) => x.uid === userId);
  if (mine.length >= 10) db.sessions = db.sessions.filter((x) => x !== mine[0]);
  db.sessions.push({ th, uid: userId, exp: Date.now() + SESSION_DAYS * 86400000 });
  persist();
  const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `arkan_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86400}${secure}`);
}
function claimLegacy(userId) {
  for (const k of ["conversations", "memories", "skills", "goals"]) for (const r of db[k] || []) if (!r.userId) r.userId = userId;
}

async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = url.pathname;

  try {
    await store.sync();
    db.users ||= []; db.sessions ||= [];
    { const sm = path.match(/^\/s\/([A-Za-z0-9_-]{8,64})$/);
      if (sm && req.method === "GET") {
        const sh = (db.shares || []).find((x) => x.t === sm[1]);
        if (!sh) { res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" }); return res.end("<meta charset=utf-8><body style='background:#0b0b0d;color:#eee;font-family:sans-serif;text-align:center;padding:60px'>الرابط ده مش موجود أو اتحذف</body>"); }
        const rows = sh.msgs.map((m) => '<div class="m ' + m.role + '">' + escH(m.content).replace(/\n/g, "<br>") + "</div>").join("");
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
        return res.end('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>' + escH(sh.title) + '</title><style>body{margin:0;background:#0b0b0d;color:#ececec;font-family:system-ui,"Noto Sans Arabic",sans-serif;line-height:1.8}.w{max-width:720px;margin:0 auto;padding:20px 14px 60px}h1{font-size:18px;color:#9b9ba6;font-weight:600}.m{margin:14px 0;padding:12px 16px;border-radius:18px;word-wrap:break-word}.user{background:#1d1d23;margin-inline-start:20%}.assistant{background:transparent;padding-inline:4px}.f{text-align:center;color:#6b6b76;font-size:12px;margin-top:30px}</style></head><body><div class="w"><h1>' + escH(sh.title) + '</h1>' + rows + '<div class="f">محادثة مشاركة من Arkan AI</div></div></body></html>');
      }
    }
    if (path === "/api/cron/tick") {
      const sec = process.env.CRON_SECRET;
      if (!sec || (url.searchParams.get("key") || req.headers["x-cron-key"]) !== sec) return json(res, 403, { error: "forbidden" });
      return json(res, 200, await bgTick());
    }

    if (path === "/api/auth/me" && req.method === "GET") {
      const u = sessionUser(req);
      return u ? json(res, 200, { user: { email: u.email }, quota: quotaFor(u) }) : json(res, 401, { error: "مش مسجل" });
    }
    if (path === "/api/auth/logout" && req.method === "POST") {
      const t = getCookie(req, "arkan_session");
      if (t) { const th = createHash("sha256").update(t).digest("hex"); db.sessions = db.sessions.filter((x) => x.th !== th); persist(); await store.flush(); }
      res.setHeader("Set-Cookie", "arkan_session=; HttpOnly; Path=/; Max-Age=0");
      return json(res, 200, { ok: true });
    }
    if (path === "/api/auth/providers" && req.method === "GET") {
      return json(res, 200, { google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) });
    }
    if (path === "/api/auth/google" && req.method === "GET") {
      if (!process.env.GOOGLE_CLIENT_ID) return json(res, 400, { error: "Google مش متفعل" });
      const state = randomBytes(16).toString("hex");
      const redirect = `https://${req.headers.host}/api/auth/google/callback`;
      const q = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: redirect, response_type: "code", scope: "openid email", state, prompt: "select_account" });
      res.setHeader("Set-Cookie", `arkan_gstate=${state}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600; Secure`);
      res.writeHead(302, { Location: "https://accounts.google.com/o/oauth2/v2/auth?" + q });
      return res.end();
    }
    if (path === "/api/auth/google/callback" && req.method === "GET") {
      const url = new URL(req.url, "http://x");
      const fail = (m) => { res.writeHead(302, { Location: "/?autherr=" + encodeURIComponent(m) }); res.end(); };
      if (!url.searchParams.get("code") || url.searchParams.get("state") !== getCookie(req, "arkan_gstate")) return fail("فشل الدخول بجوجل، جرب تاني");
      const redirect = `https://${req.headers.host}/api/auth/google/callback`;
      const tr = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code: url.searchParams.get("code"), client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: redirect, grant_type: "authorization_code" }) });
      const tk = await tr.json().catch(() => ({}));
      if (!tk.access_token) return fail("جوجل رفض الدخول");
      const ur = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: "Bearer " + tk.access_token } });
      const info = await ur.json().catch(() => ({}));
      const gemail = String(info.email || "").toLowerCase();
      if (!gemail || info.email_verified === false) return fail("الإيميل مش مؤكد");
      let user = db.users.find((u) => u.email === gemail);
      if (!user) {
        const first = db.users.length === 0;
        if (!first && db.users.length >= MAX_USERS && !isOwnerEmail(gemail)) return fail("التسجيل اتقفل: وصلنا للحد الأقصى من الحسابات");
        user = { id: randomUUID(), email: gemail, salt: "", hash: "", google: true, createdAt: Date.now() };
        db.users.push(user);
        if (first) claimLegacy(user.id);
      }
      startSession(req, res, user.id);
      await store.flush();
      res.writeHead(302, { Location: "/" });
      return res.end();
    }
    if ((path === "/api/auth/register" || path === "/api/auth/login") && req.method === "POST") {
      const body = await readBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const pw = String(body.password || "");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return json(res, 400, { error: "الإيميل مش مظبوط" });
      const f = loginFails.get(email) || { n: 0, t: Date.now() };
      if (Date.now() - f.t > 600000) { f.n = 0; f.t = Date.now(); }
      if (f.n >= 8) return json(res, 429, { error: "محاولات كتير، جرب بعد شوية" });
      if (path === "/api/auth/register") {
        if (pw.length < 8 || pw.length > 200) return json(res, 400, { error: "الباسورد لازم 8 حروف على الأقل" });
        if (db.users.some((u) => u.email === email)) return json(res, 409, { error: "الإيميل ده متسجل قبل كده" });
        const first = db.users.length === 0;
        if (!first && db.users.length >= MAX_USERS && !isOwnerEmail(email)) return json(res, 403, { error: "التسجيل اتقفل: وصلنا للحد الأقصى من الحسابات" });
        const user = { id: randomUUID(), email, ...hashPw(pw), createdAt: Date.now() };
        db.users.push(user);
        if (first) claimLegacy(user.id);
        startSession(req, res, user.id);
        await store.flush();
        return json(res, 200, { user: { email } });
      }
      const user = db.users.find((u) => u.email === email);
      const ok = user && user.hash ? checkPw(pw, user) : (scryptSync(pw, "x", 64), false);
      if (!ok) { f.n++; loginFails.set(email, f); return json(res, 401, { error: "الإيميل أو الباسورد غلط" }); }
      loginFails.delete(email);
      startSession(req, res, user.id);
      await store.flush();
      return json(res, 200, { user: { email } });
    }

    const authUser = sessionUser(req);
    if (path.startsWith("/api/") && path !== "/api/config" && !authUser) return json(res, 401, { error: "لازم تسجل دخول" });
    if (authUser) ALS.enterWith({ uid: authUser.id });
    if (path === "/api/account" && req.method === "GET") {
      return json(res, 200, { email: authUser.email, google: !!authUser.google, hasPassword: !!authUser.hash, createdAt: authUser.createdAt || 0, owner: isOwner(), ci: authUser.ci || "" });
    }
    if (path === "/api/account/password" && req.method === "POST") {
      const b = await readBody(req);
      if (!authUser.hash) return json(res, 400, { error: "حسابك داخل بجوجل، مفيش باسورد تغيره" });
      if (!checkPw(String(b.old || ""), authUser)) return json(res, 403, { error: "الباسورد الحالي غلط" });
      const np = String(b.next || "");
      if (np.length < 8 || np.length > 200) return json(res, 400, { error: "الباسورد الجديد لازم 8 حروف على الأقل" });
      Object.assign(authUser, hashPw(np));
      const tk = getCookie(req, "arkan_session"); const cth = tk ? createHash("sha256").update(tk).digest("hex") : "";
      db.sessions = (db.sessions || []).filter((x) => x.uid !== authUser.id || x.th === cth);
      persist(); await store.flush();
      return json(res, 200, { ok: true });
    }
    if (path === "/api/account/logout-all" && req.method === "POST") {
      const tk = getCookie(req, "arkan_session"); const cth = tk ? createHash("sha256").update(tk).digest("hex") : "";
      const before = (db.sessions || []).length;
      db.sessions = (db.sessions || []).filter((x) => x.uid !== authUser.id || x.th === cth);
      persist(); await store.flush();
      return json(res, 200, { ok: true, removed: before - db.sessions.length });
    }
    if (path === "/api/account/delete" && req.method === "POST") {
      const b = await readBody(req);
      if (isOwner()) return json(res, 403, { error: "حساب المالك مينفعش يتحذف من هنا" });
      if (authUser.hash && !checkPw(String(b.password || ""), authUser)) return json(res, 403, { error: "الباسورد غلط" });
      const uidD = authUser.id;
      const cids = new Set((db.conversations || []).filter((c) => c.userId === uidD).map((c) => c.id));
      db.conversations = (db.conversations || []).filter((c) => c.userId !== uidD);
      db.messages = (db.messages || []).filter((m) => !cids.has(m.conversationId));
      for (const k of ["memories", "skills", "goals"]) if (Array.isArray(db[k])) db[k] = db[k].filter((r) => r.userId !== uidD);
      db.sessions = (db.sessions || []).filter((x) => x.uid !== uidD);
      db.users = (db.users || []).filter((x) => x.id !== uidD);
      persist(); await store.flush();
      res.setHeader("Set-Cookie", "arkan_session=; HttpOnly; Path=/; Max-Age=0");
      return json(res, 200, { ok: true });
    }
    if (path === "/api/account/instructions" && req.method === "POST") {
      const b = await readBody(req);
      authUser.ci = String(b.text || "").slice(0, 1500);
      persist(); await store.flush();
      return json(res, 200, { ok: true });
    }
    { const shm = path.match(/^\/api\/conversations\/([\w-]+)\/share$/);
      if (shm && req.method === "POST") {
        const cv = store.getConversation(shm[1]);
        if (!cv) return json(res, 404, { error: "المحادثة مش موجودة" });
        const msgs = store.listMessages(shm[1]).filter((m) => m.content).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 20000) }));
        if (!msgs.length) return json(res, 400, { error: "المحادثة فاضية" });
        db.shares ||= [];
        const tk = randomBytes(12).toString("base64url");
        db.shares.push({ t: tk, uid: authUser.id, title: String(cv.title || "محادثة").slice(0, 80), msgs, at: Date.now() });
        if (db.shares.length > 300) db.shares = db.shares.slice(-300);
        persist(); await store.flush();
        const host = String(req.headers["x-forwarded-host"] || req.headers.host || "");
        return json(res, 200, { url: "https://" + host + "/s/" + tk });
      }
    }
    if (path === "/api/support" && req.method === "POST") {
      const b = await readBody(req);
      const msg = String(b.message || "").trim().slice(0, 1000);
      if (msg.length < 3) return json(res, 400, { error: "اكتب رسالتك الأول" });
      db.support ||= [];
      const hourAgo = Date.now() - 3600000;
      if (db.support.filter((x) => x.uid === authUser.id && x.t > hourAgo).length >= 5) return json(res, 429, { error: "بعتّ رسايل كتير، جرب بعد شوية" });
      db.support.push({ id: randomUUID(), uid: authUser.id, email: authUser.email, msg, t: Date.now() });
      if (db.support.length > 300) db.support = db.support.slice(-300);
      persist(); await store.flush();
      tgNotify("💬 رسالة دعم جديدة في أركان\n" + authUser.email + ":\n" + msg);
      return json(res, 200, { ok: true });
    }
    if (path === "/api/support" && req.method === "GET") {
      const all = db.support || [];
      const items = isOwner() ? all.slice(-50).reverse() : all.filter((x) => x.uid === authUser.id).slice(-20).reverse();
      return json(res, 200, { items, owner: isOwner() });
    }
    if (path === "/api/support/reply" && req.method === "POST") {
      if (!isOwner()) return json(res, 403, { error: "للمالك بس" });
      const b = await readBody(req);
      const it = (db.support || []).find((x) => x.id === String(b.id || ""));
      const rp = String(b.reply || "").trim().slice(0, 1000);
      if (!it || !rp) return json(res, 400, { error: "الرد فاضي" });
      it.reply = rp; it.rt = Date.now();
      persist(); await store.flush();
      return json(res, 200, { ok: true });
    }
    if (path === "/api/offline" && req.method === "POST") { authUser.seen = 0; return json(res, 200, { ok: true }); }
    if (path === "/api/online" && req.method === "GET") {
      const nowT = Date.now();
      authUser.seen = nowT;
      if (!isOwner()) return json(res, 200, {});
      return json(res, 200, { online: db.users.filter((x) => x.seen && nowT - x.seen < 12000).length });
    }
    if (path === "/api/ghcheck" && req.method === "GET") {
      const has = !!process.env.GITHUB_TOKEN;
      if (!isOwner()) return json(res, 403, { error: "owner only", ownerEmailsSet: !!process.env.OWNER_EMAILS });
      let out = "";
      try { out = has ? String(await githubAction("github_list", {})).slice(0, 600) : ""; } catch (e) { out = "error: " + e.message; }
      return json(res, 200, { hasToken: has, repo: GH_REPO(), result: out });
    }
    if (path === "/api/image" && req.method === "GET") {
      const pr = String(url.searchParams.get("p") || "").slice(0, 600);
      const sd = parseInt(url.searchParams.get("s") || "1", 10) || 1;
      if (!pr) return json(res, 400, { error: "no prompt" });
      const HFR = [
        { n: "fal", u: "https://router.huggingface.co/fal-ai/fal-ai/flux/schnell", b: (q) => ({ prompt: q, image_size: "square_hd", num_inference_steps: 4 }) },
        { n: "together", u: "https://router.huggingface.co/together/v1/images/generations", b: (q) => ({ model: "black-forest-labs/FLUX.1-schnell", prompt: q, response_format: "base64", steps: 4 }) },
        { n: "nebius", u: "https://router.huggingface.co/nebius/v1/images/generations", b: (q) => ({ model: "black-forest-labs/flux-schnell", prompt: q, response_format: "b64_json" }) },
      ];
      const hfCall = async (r, q, tmo) => {
        const hr = await fetch(r.u, { method: "POST", headers: { Authorization: "Bearer " + (process.env.HF_TOKEN || ""), "Content-Type": "application/json", Accept: "application/json, image/*" }, signal: AbortSignal.timeout(tmo), body: JSON.stringify(r.b(q)) });
        const ct = hr.headers.get("content-type") || "";
        if (hr.ok && /image/.test(ct)) return { status: hr.status, buf: Buffer.from(await hr.arrayBuffer()), ct };
        const txt = await hr.text();
        if (!hr.ok) return { status: hr.status, err: txt.slice(0, 200) };
        let j; try { j = JSON.parse(txt); } catch { return { status: hr.status, err: "not json " + txt.slice(0, 100) }; }
        const d0 = (j.data && j.data[0]) || {};
        const b64 = d0.b64_json || d0.base64 || (j.images && j.images[0] && j.images[0].b64_json);
        if (b64) return { status: hr.status, buf: Buffer.from(b64, "base64"), ct: "image/png" };
        const iu = d0.url || (j.images && j.images[0] && j.images[0].url) || (j.image && j.image.url);
        if (iu) { const ir = await fetch(iu, { signal: AbortSignal.timeout(15000) }); if (ir.ok) return { status: 200, buf: Buffer.from(await ir.arrayBuffer()), ct: ir.headers.get("content-type") || "image/jpeg" }; }
        return { status: hr.status, err: "no image in " + txt.slice(0, 150) };
      };
      const cfId = process.env.CF_ACCOUNT_ID || "", cfTok = process.env.CF_API_TOKEN || "";
      const cfCall = async (model, q, tmo) => {
        const cr = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cfId}/ai/run/${model}`, { method: "POST", headers: { Authorization: "Bearer " + cfTok, "Content-Type": "application/json" }, signal: AbortSignal.timeout(tmo), body: JSON.stringify({ prompt: q, steps: 4 }) });
        const ct = cr.headers.get("content-type") || "";
        if (cr.ok && /image/.test(ct)) return { status: cr.status, buf: Buffer.from(await cr.arrayBuffer()), ct };
        const txt = await cr.text();
        if (!cr.ok) return { status: cr.status, err: txt.slice(0, 200) };
        try { const j = JSON.parse(txt); const b = j.result && j.result.image; if (b) return { status: cr.status, buf: Buffer.from(b, "base64"), ct: "image/jpeg" }; } catch {}
        return { status: cr.status, err: "no image " + txt.slice(0, 120) };
      };
      const CFM = ["@cf/black-forest-labs/flux-1-schnell", "@cf/stabilityai/stable-diffusion-xl-base-1.0"];
      if (url.searchParams.get("d")) {
        const out = { hasToken: !!process.env.HF_TOKEN, hf: [], cf: [], hasCf: !!(cfId && cfTok) };
        for (const r of HFR) {
          try { const x = await hfCall(r, pr, 25000); out.hf.push({ p: r.n, status: x.status, ok: !!x.buf, err: x.err }); }
          catch (e) { out.hf.push({ p: r.n, error: String(e && e.message || e).slice(0, 150) }); }
        }
        if (cfId && cfTok) for (const m of CFM) { try { const x = await cfCall(m, pr, 25000); out.cf.push({ m, status: x.status, ok: !!x.buf, err: x.err }); } catch (e) { out.cf.push({ m, error: String(e && e.message || e).slice(0, 150) }); } }
        return json(res, 200, out);
      }
      const t0 = Date.now(); let last = 0;
      const hf = process.env.HF_TOKEN || "";
      const hbad = (globalThis.__hfBad ||= { until: 0 });
      const cbad = (globalThis.__cfBad ||= new Map());
      if (cfId && cfTok) {
        for (const m of CFM) {
          const left = 40000 - (Date.now() - t0); if (left < 8000) break;
          if ((cbad.get(m) || 0) > Date.now()) continue;
          try {
            const x = await cfCall(m, pr, Math.min(left, 25000));
            if (x.buf) { res.writeHead(200, { "Content-Type": x.ct, "Cache-Control": "private, max-age=86400", "X-Image-Model": "cf" }); return res.end(x.buf); }
            if ([400, 401, 403, 404].includes(x.status)) cbad.set(m, Date.now() + 15 * 60000); else if (x.status === 429) cbad.set(m, Date.now() + 90000);
          } catch { cbad.set(m, Date.now() + 3 * 60000); }
        }
      }
      if (hf && process.env.HF_ON && hbad.until < Date.now()) {
        for (const r of HFR) {
          const left = 40000 - (Date.now() - t0); if (left < 8000) break;
          if ((hbad[r.n] || 0) > Date.now()) continue;
          try {
            const x = await hfCall(r, pr, Math.min(left, 25000));
            if (x.buf) { res.writeHead(200, { "Content-Type": x.ct, "Cache-Control": "private, max-age=86400", "X-Image-Model": "hf-" + r.n }); return res.end(x.buf); }
            if ([401, 402, 403, 404, 410, 429].includes(x.status)) hbad[r.n] = Date.now() + 20 * 60000;
          } catch { hbad[r.n] = Date.now() + 5 * 60000; }
        }
      }
      const gk = (() => { try { return key(); } catch { return ""; } })();
      const gbad = (globalThis.__imgBad ||= new Map());
      if (gk) {
        for (const gm of ["gemini-2.5-flash-image"]) {
          if ((gbad.get(gm) || 0) > Date.now()) continue;
          try {
            const gr = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${gm}:generateContent?key=${gk}`, {
              method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(18000),
              body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Generate an image: " + pr }] }], generationConfig: { responseModalities: ["TEXT", "IMAGE"] } }),
            });
            if (!gr.ok) { if ([400, 403, 404, 429].includes(gr.status)) gbad.set(gm, Date.now() + 30 * 60000); continue; }
            const gj = await gr.json();
            const parts = (((gj.candidates || [])[0] || {}).content || {}).parts || [];
            const ip = parts.find((x) => (x.inlineData || x.inline_data));
            const idt = ip && (ip.inlineData || ip.inline_data);
            if (idt && idt.data) {
              res.writeHead(200, { "Content-Type": idt.mimeType || idt.mime_type || "image/png", "Cache-Control": "private, max-age=86400", "X-Image-Model": gm });
              return res.end(Buffer.from(idt.data, "base64"));
            }
            gbad.set(gm, Date.now() + 10 * 60000);
          } catch { gbad.set(gm, Date.now() + 15 * 60000); }
        }
      }
      const tries = [["flux", 512], ["turbo", 512], ["flux", 384]];
      for (const [mdl, sz] of tries) {
        const left = 52000 - (Date.now() - t0); if (left < 6000) break;
        const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), Math.min(left, 20000));
        try {
          const r = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(pr)}?width=${sz}&height=${sz}&nologo=true&model=${mdl}&seed=${sd}&referrer=arkanai.vercel.app`, { signal: ctl.signal, headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36", "Accept": "image/*,*/*" } });
          last = r.status;
          if (r.ok && /image/.test(r.headers.get("content-type") || "")) {
            const buf = Buffer.from(await r.arrayBuffer());
            res.writeHead(200, { "Content-Type": r.headers.get("content-type"), "Cache-Control": "private, max-age=86400" });
            return res.end(buf);
          }
        } catch (e) { last = last || 504; } finally { clearTimeout(tm); }
      }
      return json(res, 502, { error: "image service " + last });
    }

    if (path === "/api/config" && req.method === "GET") {
      return json(res, 200, currentConfig());
    }

    if (path === "/api/conversations" && req.method === "GET") {
      { const nowC = Date.now(); for (const c0 of store.listConversations().filter((x) => x.temp && nowC - (x.createdAt || 0) > 2 * 3600000)) { try { store.deleteConversation(c0.id); } catch {} } }
      return json(res, 200, { conversations: store.listConversations().filter((x) => !x.temp) });
    }

    if (path === "/api/conversations" && req.method === "POST") {
      const body = await readBody(req);
      const created = store.createConversation(body.title);
      if (body.temp) { created.temp = true; persist(); }
      await store.flush();
      return json(res, 200, { conversation: created });
    }

    const convMatch = path.match(/^\/api\/conversations\/([\w-]+)$/);
    if (convMatch && req.method === "DELETE") {
      store.deleteConversation(convMatch[1]);
      return json(res, 200, { ok: true });
    }
    if (convMatch && req.method === "PATCH") {
      const body = await readBody(req);
      const conv = store.renameConversation(convMatch[1], body.title);
      return conv ? json(res, 200, { conversation: conv }) : json(res, 404, { error: "مش موجودة" });
    }

    const msgMatch = path.match(/^\/api\/conversations\/([\w-]+)\/messages$/);
    if (msgMatch && req.method === "GET") {
      return json(res, 200, { messages: store.listMessages(msgMatch[1]) });
    }

    if (msgMatch && req.method === "POST") {
      const convId = msgMatch[1];
      let conv = store.getConversation(convId);
      for (let k = 0; !conv && k < 3; k++) {
        await new Promise((r) => setTimeout(r, 700));
        await store.sync();
        conv = store.getConversation(convId);
      }
      if (!conv) return json(res, 404, { error: "المحادثة مش موجودة" });

      const body = await readBody(req);
      let content = String(body.content || "").trim();
      if (body.mode === "learn" && isOwner() && content && !/^\s*اتعلم/.test(content)) { content = "اتعلم " + content; body.mode = null; }
      const image = body.image && body.image.data ? body.image : null;
      if (!content && !image) return json(res, 400, { error: "ابعت رسالة أو صورة" });

      { const qi = quotaFor(authUser); if (qi && !qi.owner && qi.left <= 0) { const hrs = Math.ceil((qi.resetAt - Date.now()) / 3600000); return json(res, 429, { error: "خلصت التوكن بتاعتك. بتتجدد بعد حوالي " + (hrs >= 24 ? Math.ceil(hrs / 24) + " يوم" : hrs + " ساعة") }); } }
      const userMsg = store.addMessage({ conversationId: convId, role: "user", content, image });

      // auto title from the first user message
      const history = store.listMessages(convId);
      if (history.filter((m) => m.role === "user").length === 1) {
        store.renameConversation(convId, content.slice(0, 40) || "صورة");
      }

      const context = history.slice(-20).map((m) => ({ role: m.role, content: m.content, image: m.image }));
      const memP = conv.temp ? Promise.resolve([]) : withTimeout(extractMemories(context), 9000).catch((err) => { console.error("[arkan] memory", err.message); return []; });
      let reply;
      if (body.stream) {
        res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" });
        try {
          const tr = (await maybeImage(body.mode === "image" ? "ارسم لي صورة: " + content : content).catch(() => null)) || (await maybeGoal(content, (t) => res.write(JSON.stringify({ t }) + "\n")).catch((e) => ({ text: "حصل خطأ في الهدف: " + e.message }))) || (await maybeTrain(content).catch((e) => ({ text: "حصل خطأ في التمرين: " + e.message })));
          if (tr) { res.write(JSON.stringify({ t: tr.text }) + "\n"); reply = { text: tr.text }; }
          else reply = await streamChat({ system: buildSystemPrompt(content, (store.getConversation(convId) || {}).summary || "") + (MODE_SYS[body.mode] || "") + (body.phone ? PHONE_SYS : "") + ciOf(authUser), messages: context, onText: (t) => res.write(JSON.stringify({ t }) + "\n") });
        } catch (err) {
          res.write(JSON.stringify({ error: err.message }) + "\n");
          return res.end();
        }
        try {
          const lastU = String(content || "");
          const t0s = Date.now() - 120000;
          if (isOwner() && /^\s*اتعلم/.test(lastU) && String(reply.text || "").length > 400 && !store.listSkills().some((x) => (x.updatedAt || 0) > t0s)) {
            const nm = (lastU.replace(/^\s*اتعلم\s*(مهارة|مجال)?\s*(اسمها)?\s*/, "").split(/[:：\n]/)[0] || "").trim().slice(0, 60) || "مهارة جديدة";
            const r = store.saveSkill({ name: nm, description: "اتعلمتها من بحث على الويب: " + nm, content: reply.text });
            let m = r.error ? "\n\n(تحذير: فشل الحفظ: " + r.error + ")" : "\n\n(اتحفظت كمهارة: " + nm + ")";
            if (!r.error) { try { await store.flush(); } catch (e) { m = "\n\n(تحذير: الحفظ في القاعدة فشل: " + e.message + ")"; } }
            reply.text += m;
            res.write(JSON.stringify({ t: m }) + "\n");
          }
        } catch (e) { console.error("[arkan] auto skill", e.message); }
        try {
          const facts = await memP;
          applyMemoryOps(facts);
        } catch {}
        try { quotaCharge(bytesToTokens(Buffer.byteLength(content || "") + Buffer.byteLength(reply.text || "") + (image ? Math.round(String(image.data || "").length * 0.75) : 0)) + (/\/api\/image\?p=/.test(reply.text || "") ? 2 : 0)); } catch (e) { console.error("[arkan] quota", e.message); }
        const am = store.addMessage({ conversationId: convId, role: "assistant", content: reply.text });
        if (!conv.temp) await updateSummary(convId, store.listMessages(convId));
        res.write(JSON.stringify({ done: true, assistantMessage: am, quota: quotaFor(authUser) }) + "\n");
        return res.end();
      }
      reply = await chat({ system: buildSystemPrompt(content, (store.getConversation(convId) || {}).summary || "") + ciOf(authUser), messages: context });

      // ذاكرة طويلة المدى: بنستخرج الحقائق الجديدة بعد كل رد، وأي خطأ هنا مش بيوقف المحادثة
      try {
        const facts = await memP;
        applyMemoryOps(facts);
      } catch (err) {
        console.error("[arkan] memory", err.message);
      }
      const assistantMsg = store.addMessage({
        conversationId: convId,
        role: "assistant",
        content: reply.text,
      });
      if (!conv.temp) await updateSummary(convId, store.listMessages(convId));

      return json(res, 200, { userMessage: userMsg, assistantMessage: assistantMsg, provider: reply.provider, model: reply.model });
    }

    const delMsg = path.match(/^\/api\/messages\/([\w-]+)$/);
    if (delMsg && req.method === "DELETE") {
      store.deleteMessage(delMsg[1]);
      return json(res, 200, { ok: true });
    }

    if (path === "/api/skills" && req.method === "GET") {
      const bytes = store.skillsBytes();
      return json(res, 200, { lastFlushError, lastFlushKB, count: store.listSkills().length, usedKB: Math.round(bytes / 1024), skills: store.listSkills().map((x) => ({ id: x.id, name: x.name, description: x.description, version: x.version, uses: x.uses, sizeKB: Math.round(Buffer.byteLength(x.content) / 1024 * 10) / 10 })) });
    }

    const skMatch = path.match(/^\/api\/skills\/([\w-]+)$/);
    if (skMatch && req.method === "DELETE") {
      store.deleteSkill(skMatch[1]);
      return json(res, 200, { ok: true });
    }

    if (path === "/api/memories" && req.method === "GET") {
      return json(res, 200, { memories: store.listMemories() });
    }

    if (path === "/api/memories" && req.method === "POST") {
      const body = await readBody(req);
      const mem = store.addMemory(body.text);
      return json(res, 200, { memory: mem, memories: store.listMemories() });
    }

    const memMatch = path.match(/^\/api\/memories\/([\w-]+)$/);
    if (memMatch && req.method === "DELETE") {
      store.deleteMemory(memMatch[1]);
      return json(res, 200, { ok: true });
    }

    if (path === "/memory") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(MEMORY_PAGE);
    }

    if (path.startsWith("/api/")) return json(res, 404, { error: "مش موجود" });

    return serveStatic(res, path);
  } catch (err) {
    console.error("[arkan]", err);
    return json(res, 500, { error: err.message || "حصل خطأ" });
  } finally {
    try {
      await store.flush();
    } catch (err) {
      console.error("[arkan] flush", err);
    }
  }
}

const server = createServer(handleRequest);

export { handleRequest as handler };

if (!process.env.VERCEL) server.listen(PORT, () => {
  const cfg = currentConfig();
  console.log(`\n  أركان شغال على:  http://localhost:${PORT}`);
  console.log(`  المزود الحالي:   ${cfg.provider}${cfg.provider === "mock" ? " (وضع التجربة - حط مفتاح في .env)" : " / " + cfg.model}\n`);
});
