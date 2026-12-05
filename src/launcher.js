// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: gamepad;
//
// Doom Port for Scriptable {{VERSION}} ({{EDITION}})
// Unofficial fan port. Not affiliated with or endorsed by id Software,
// ZeniMax Media or Bethesda. DOOM is a trademark of its owner.
// Engine: Chocolate Doom via cloudflare/doom-wasm and Saketh-Chandra/doom-wasm-pwa (GPL-2.0).
// Bundled game data: {{WAD_LABEL}}.
// Source code, licenses and build tools: {{REPO_URL}}
// This program is free software under the GNU GPL v2 (see LICENSE in the repository).
//
// How this file is laid out: the game page (HTML + engine + game data) is stored
// in one comment at the very end of the file, so widgets and the editor never
// build it as a JavaScript string. In the app, the launcher reads its own file,
// takes the page out of that comment and shows it in a WebView.
{{PERSONAL_WARNING}}
const BUILD = {{BUILD_JSON}};
const APP_TITLE = "Doom Port for Scriptable";

const fm = FileManager.local();
const dir = fm.joinPath(fm.documentsDirectory(), "DoomPocket");
const savePaths = ["save-a.json", "save-b.json"].map(file => fm.joinPath(dir, file));
const settingsPath = fm.joinPath(dir, "settings.json");
const userWadPath = fm.joinPath(dir, "user.wad");
const MAX_SAVE = 7500000;
const MAX_WAD = 48000000;

function ensureDir() {
  try { if (!fm.fileExists(dir)) fm.createDirectory(dir, true); } catch (_) {}
}
function readJSON(path) {
  try { if (fm.fileExists(path)) return JSON.parse(fm.readString(path)); } catch (_) {}
  return null;
}
function writeJSON(path, value) {
  try { ensureDir(); fm.writeString(path, JSON.stringify(value)); return true; } catch (_) { return false; }
}
function sleepResolve(ms, value) {
  return new Promise(resolve => {
    try { Timer.schedule(ms, false, () => resolve(value)); } catch (_) { resolve(value); }
  });
}
// evaluateJavaScript can hang once the WebView is gone; never wait forever.
function withTimeout(promise, ms) {
  return Promise.race([promise, sleepResolve(ms, "__timeout__")]);
}
async function say(title, message) {
  const a = new Alert();
  a.title = title;
  a.message = message;
  a.addAction("OK");
  await a.presentAlert();
}

async function runWidget() {
  const w = new ListWidget();
  w.backgroundColor = new Color("#1d2026");
  w.url = URLScheme.forRunningScript();
  const t = w.addText(APP_TITLE.toUpperCase());
  t.textColor = new Color("#ff7a1a");
  t.font = Font.boldMonospacedSystemFont(14);
  w.addSpacer(4);
  const s = w.addText("Tap to play");
  s.textColor = new Color("#e6e8ec");
  s.font = Font.mediumMonospacedSystemFont(11);
  try {
    let latest = null;
    for (const p of savePaths) if (fm.fileExists(p)) {
      const d = fm.modificationDate(p);
      if (!latest || d > latest) latest = d;
    }
    if (latest) {
      w.addSpacer(2);
      const df = new RelativeDateTimeFormatter();
      const l = w.addText("Saved " + df.string(latest, new Date()));
      l.textColor = new Color("#8a919c");
      l.font = Font.systemFont(10);
    }
  } catch (_) {}
  Script.setWidget(w);
}

// ---- game data choice ---------------------------------------------------------
// Freedoom is bundled. Players who own DOOM / DOOM II can pick their own IWAD
// (for example DOOM.WAD or DOOM2.WAD from a Steam, GOG or Bethesda.net purchase).
// The file is copied to Files > On My iPhone > Scriptable > DoomPocket and never
// leaves the device.
async function pickUserWad() {
  let picked;
  try { picked = await DocumentPicker.open(["public.data"]); } catch (_) { return false; }
  const path = picked && picked[0];
  if (!path) return false;
  try {
    const data = fm.read(path);
    const b64 = data.toBase64String();
    if (!b64.startsWith("SVdBR")) { // base64 of "IWAD..."
      await say("Not an IWAD", "That file is not a DOOM IWAD. PWAD mods are not supported. Pick DOOM.WAD, DOOM2.WAD or another IWAD you own.");
      return false;
    }
    if (b64.length > MAX_WAD * 4 / 3) {
      await say("File too large", "IWADs larger than 48 MB are not supported.");
      return false;
    }
    ensureDir();
    fm.write(userWadPath, data);
    return true;
  } catch (err) {
    await say("Could not copy the file", String(err));
    return false;
  }
}
async function chooseData(settings) {
  const hasUser = fm.fileExists(userWadPath);
  const a = new Alert();
  a.title = "Choose game data";
  a.message = BUILD.personal
    ? "This personal build already contains your game data."
    : "Freedoom, a free game made for this engine, is bundled and ready.\n\n" +
      "Own DOOM or DOOM II? Pick its IWAD file (for example DOOM.WAD or DOOM2.WAD from " +
      "your Steam, GOG or Bethesda.net purchase). It is copied to Files > Scriptable > " +
      "DoomPocket and stays on this device.";
  const actions = [];
  a.addAction("Play " + BUILD.wadName); actions.push("bundled");
  a.addAction("Pick my own WAD file..."); actions.push("pick");
  if (hasUser) { a.addAction("Use my installed WAD"); actions.push("custom"); }
  if (hasUser) { a.addDestructiveAction("Remove my installed WAD"); actions.push("remove"); }
  a.addCancelAction("Cancel");
  const i = await a.presentAlert();
  if (i < 0 || i >= actions.length) return false;
  const choice = actions[i];
  settings.askNext = false;
  if (choice === "bundled") settings.data = "bundled";
  if (choice === "custom") settings.data = "custom";
  if (choice === "remove") {
    try { fm.remove(userWadPath); } catch (_) {}
    settings.data = "bundled";
  }
  if (choice === "pick") settings.data = (await pickUserWad()) ? "custom" : (settings.data || "bundled");
  writeJSON(settingsPath, settings);
  return true;
}

// ---- the page stored in this file's trailing comment ----------------------------
async function readPayload() {
  const BEGIN = "/*DOOMPORT" + "-PAYLOAD-BEGIN\n", END = "\nDOOMPORT" + "-PAYLOAD-END*/";
  const self = module.filename;
  let src = null, lastErr = null;
  const managers = [fm];
  try { managers.push(FileManager.iCloud()); } catch (_) {}
  for (const m of managers) {
    try {
      if (m.isFileStoredIniCloud(self) && !m.isFileDownloaded(self)) await m.downloadFileFromiCloud(self);
      src = m.readString(self);
      if (src) break;
    } catch (err) { lastErr = err; }
  }
  if (!src) throw new Error("could not read this script's own file (" + String(lastErr) + ")");
  const a = src.indexOf(BEGIN), b = src.lastIndexOf(END);
  if (a < 0 || b <= a) throw new Error("the game page is missing from this script. Re-import the .scriptable file.");
  let body = src.slice(a + BEGIN.length, b);
  src = null;
  // Reversible ASCII escaping: "~0" = "~", "~1" = "*" + "/", "~uXXXX" = UTF-16 unit.
  body = body.replace(/~(0|1|u[0-9a-f]{4})/g, (m, c) =>
    c === "0" ? "~" : c === "1" ? "*/" : String.fromCharCode(parseInt(c.slice(1), 16)));
  if (body.length !== BUILD.pageLength) throw new Error("the game page is damaged (length " + body.length + ", expected " + BUILD.pageLength + "). Re-import the .scriptable file.");
  return body;
}

async function runApp() {
  ensureDir();
  let slot = 1, rev = 0, raw = null, writing = null, saveError = null;
  try {
    for (let i = 0; i < 2; i++) {
      if (!fm.fileExists(savePaths[i])) continue;
      try {
        const str = fm.readString(savePaths[i]);
        if (!str || str.length > MAX_SAVE) continue;
        const rec = JSON.parse(str);
        if (typeof rec.data === "string" && Number.isSafeInteger(rec.rev) && rec.rev > rev) {
          slot = i; rev = rec.rev; raw = rec.data;
        }
      } catch (_) {}
    }
  } catch (_) {}

  const settings = readJSON(settingsPath) || {};
  const qp = (args && args.queryParameters) || {};
  const wantChoice = !BUILD.personal && (settings.data === undefined || settings.askNext === true ||
    qp.data === "choose" || args.shortcutParameter === "choose");
  if (wantChoice && !(await chooseData(settings))) { Script.complete(); return; }

  const page = new WebView();
  let tempFile = null, ticker = null, stage = "reading the game page";

  async function writeSave(final) {
    let reply = await withTimeout(page.evaluateJavaScript(
      "window.DoomPocket ? JSON.stringify({s: window.DoomPocket.takeWrite(), c: window.DoomPocket.takeControl ? window.DoomPocket.takeControl() : null}) : null"),
      final ? 2000 : 4000);
    if (typeof reply !== "string" || reply === "__timeout__") return;
    let msg;
    try { msg = JSON.parse(reply); } catch (_) { return; }
    if (msg.c === "choose-data") { settings.askNext = true; writeJSON(settingsPath, settings); }
    const rec = msg.s;
    if (typeof rec !== "string") return;
    if (rec.length > MAX_SAVE - 100) { saveError = "save data is larger than " + MAX_SAVE + " bytes"; return; }
    try {
      const next = 1 - slot;
      fm.writeString(savePaths[next], JSON.stringify({rev: rev + 1, data: rec}));
      slot = next; rev++; saveError = null;
    } catch (err) {
      saveError = String(err);
      if (!final) await withTimeout(page.evaluateJavaScript("window.DoomPocket ? window.DoomPocket.retryWrite(" + JSON.stringify(rec) + ") : null"), 2000);
    }
  }

  try {
    let html = await readPayload();
    const snapshot = JSON.stringify({native: true, raw}).replace(/</g, "\\u003c");
    const sentinel = '<script id="pocket-native-state" type="application/json">';
    html = html.replace(sentinel + "null", () => sentinel + snapshot);
    if (!BUILD.personal && settings.data === "custom" && fm.fileExists(userWadPath)) {
      stage = "loading your WAD file";
      const marker = '<script id="pocket-wad"';
      const at = html.indexOf(marker);
      if (at > 0) {
        const b64 = Data.fromFile(userWadPath).toBase64String();
        html = html.slice(0, at) + '<script id="pocket-user-wad" type="text/plain" data-label="YOUR WAD">' + b64 + "</script>\n" + html.slice(at);
      }
    }
    stage = "loading the WebView";
    tempFile = fm.joinPath(fm.temporaryDirectory(), "doom-port-" + BUILD.version + ".html");
    try {
      fm.writeString(tempFile, html);
      html = null;
      await page.loadFile(tempFile);
    } catch (_) {
      if (html === null) html = fm.readString(tempFile);
      await page.loadHTML(html);
    }
    html = null;
    stage = "opening the game window";
    try {
      ticker = Timer.schedule(700, true, () => {
        if (!writing) writing = writeSave(false).catch(() => {}).finally(() => { writing = null; });
      });
    } catch (_) {}
    await page.present(true);
  } catch (err) {
    await say(APP_TITLE + " could not open", "Stopped while " + stage + ".\n\n" + String(err && err.message || err));
  } finally {
    if (ticker) {
      ticker.invalidate();
      if (writing) await withTimeout(writing, 3000);
      await writeSave(true).catch(err => { saveError = String(err); });
      if (saveError) await say("Progress may not be saved", "The last save could not be written to Files > Scriptable > DoomPocket: " + saveError);
    }
    try { if (tempFile && fm.fileExists(tempFile)) fm.remove(tempFile); } catch (_) {}
  }
}

if (config.runsInWidget) {
  await runWidget();
} else if (!config.runsInApp) {
  // Siri, Shortcuts (without "Run in App") or the share sheet cannot show the game.
  await say(APP_TITLE, "Open Scriptable and run this script there to play.");
} else {
  await runApp();
}
Script.complete();
