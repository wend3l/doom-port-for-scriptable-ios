#!/usr/bin/env node
// Runs the launcher from a built .scriptable under a minimal mock of the
// Scriptable API, so its file handling can be tested off-device.
//   node tools/launcher_harness.js <file.scriptable> <workdir> [app|widget] [alertChoice] [pickedFile]
// In app mode the HTML the launcher hands to WebView.loadFile is copied to <workdir>/loaded.html.
const fs = require('fs'), path = require('path');
const [, , scriptable, work, mode = 'app', choice = '0', picked = ''] = process.argv;
const docs = path.join(work, 'docs'), tmp = path.join(work, 'tmp');
fs.mkdirSync(docs, {recursive: true}); fs.mkdirSync(tmp, {recursive: true});
const doc = JSON.parse(fs.readFileSync(scriptable, 'utf8'));
const selfPath = path.join(work, doc.name + '.js');
fs.writeFileSync(selfPath, doc.script);
const log = (...a) => console.log('[harness]', ...a);

class Data {
  constructor(buf) { this.buf = buf; }
  static fromFile(p) { return new Data(fs.readFileSync(p)); }
  toBase64String() { return this.buf.toString('base64'); }
}
const FM = {
  documentsDirectory: () => docs, temporaryDirectory: () => tmp,
  joinPath: (a, b) => path.join(a, b), fileExists: p => fs.existsSync(p),
  createDirectory: p => fs.mkdirSync(p, {recursive: true}),
  readString: p => fs.readFileSync(p, 'utf8'), writeString: (p, s) => fs.writeFileSync(p, s),
  read: p => new Data(fs.readFileSync(p)), write: (p, d) => fs.writeFileSync(p, d.buf),
  remove: p => fs.rmSync(p, {force: true}), isFileStoredIniCloud: () => false, isFileDownloaded: () => true,
  modificationDate: p => fs.statSync(p).mtime,
};
const g = {
  FileManager: {local: () => FM, iCloud: () => { throw new Error('no iCloud in harness'); }},
  Data,
  module: {filename: selfPath, exports: {}},
  config: {runsInWidget: mode === 'widget', runsInApp: mode === 'app'},
  args: {queryParameters: {}, shortcutParameter: null},
  Script: {complete: () => log('Script.complete()'), setWidget: w => log('Script.setWidget', JSON.stringify(w.items)), name: () => doc.name},
  Timer: {schedule: (ms, rep, cb) => { const t = rep ? setInterval(cb, ms) : setTimeout(cb, ms); return {invalidate: () => clearInterval(t)}; }},
  Alert: class { constructor() { this.actions = []; } addAction(a) { this.actions.push(a); } addDestructiveAction(a) { this.actions.push(a); }
    addCancelAction(a) { this.cancel = a; } async presentAlert() { log('Alert:', this.title, '|', this.actions.join(' / '), '| cancel:', this.cancel); return Number(choice); } },
  DocumentPicker: {open: async () => { log('DocumentPicker.open ->', picked); return picked ? [picked] : []; }},
  WebView: class { async loadFile(p) { fs.copyFileSync(p, path.join(work, 'loaded.html')); log('WebView.loadFile', p, fs.statSync(p).size, 'bytes'); }
    async loadHTML(h) { fs.writeFileSync(path.join(work, 'loaded.html'), h); log('WebView.loadHTML', h.length); }
    async present() { log('WebView.present'); await new Promise(r => setTimeout(r, 900)); }
    async evaluateJavaScript(js) { return null; } },
  ListWidget: class { constructor() { this.items = []; } addText(t) { this.items.push(t); return {}; } addSpacer() {} },
  Color: class { constructor(c) { this.c = c; } },
  Font: {boldMonospacedSystemFont: () => ({}), mediumMonospacedSystemFont: () => ({}), systemFont: () => ({})},
  URLScheme: {forRunningScript: () => 'scriptable:///run/' + encodeURIComponent(doc.name)},
  RelativeDateTimeFormatter: class { string() { return 'just now'; } },
};
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const fn = new AsyncFunction(...Object.keys(g), doc.script);
fn(...Object.values(g)).then(() => {
  const set = path.join(docs, 'DoomPocket', 'settings.json');
  log('settings.json =', fs.existsSync(set) ? fs.readFileSync(set, 'utf8') : '(none)');
  log('user.wad =', fs.existsSync(path.join(docs, 'DoomPocket', 'user.wad')) ? 'present' : '(none)');
  log('temp files left:', fs.readdirSync(tmp).length);
}).catch(e => { console.error('launcher threw:', e); process.exit(1); });
