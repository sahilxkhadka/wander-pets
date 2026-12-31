// lets a test outside run code with the vscode API inside the real extension host, over a local socket
const vscode = require('vscode'), net = require('net'), fs = require('fs');
exports.activate = () => {
  const path = process.env.DRIVER_SOCK; if (!path) return; try { fs.unlinkSync(path); } catch {} const G = { vscode, seen: [] };
  net.createServer(c => { let buf = ''; c.on('data', async d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const { id, code, arg } = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); let out; try { out = { id, ok: await (new Function('G', 'vscode', 'arg', 'require', 'process', `return (async () => { ${code} })()`))(G, vscode, arg, require, process) }; } catch (e) { out = { id, err: String(e && e.stack || e) }; } c.write(JSON.stringify(out) + '\n'); } }); }).listen(path);
};
