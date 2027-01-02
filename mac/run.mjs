// The real editor beside the real Claude Code with a pretend model: node run.mjs <vsix> <code|cursor> <case>...
import { spawn, execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs'; import net from 'node:net'; import os from 'node:os'; import path from 'node:path';
import { chromium } from '@playwright/test';
process.on('unhandledRejection', (e) => console.log('>> loose', String(e).slice(0, 200)));
const [, , vsix, which, ...cases] = process.argv; const here = import.meta.dirname; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const win32 = process.platform === 'win32', H = os.homedir(), OUT = path.join(here, 'out'); fs.mkdirSync(OUT, { recursive: true });
const local = process.env.LOCALAPPDATA ?? '';
const first = (l) => l.find((p) => fs.existsSync(p)) ?? (() => { throw Error('none of ' + l); })();
const mac = (n) => `/Applications/${n}.app/Contents`;
const [EXE, CLI] = win32
  ? which === 'code' ? (() => { const d = first(['C:\\Program Files\\Microsoft VS Code', local + '\\Programs\\Microsoft VS Code']); return [d + '\\Code.exe', d + '\\bin\\code.cmd']; })()
    : (() => { const d = first([local + '\\Programs\\cursor', 'C:\\Program Files\\cursor']); return [d + '\\Cursor.exe', d + '\\resources\\app\\bin\\cursor.cmd']; })()
  : which === 'code' ? [mac('Visual Studio Code') + '/MacOS/' + fs.readdirSync(mac('Visual Studio Code') + '/MacOS')[0], mac('Visual Studio Code') + '/Resources/app/bin/code'] : (() => { const c = fs.realpathSync(execSync('which cursor').toString().trim()), d = c.split('/Contents/')[0] + '/Contents'; console.log('>>', c); return [d + '/MacOS/' + fs.readdirSync(d + '/MacOS')[0], c]; })();
const until = async (f, ms, what) => { const t = Date.now(); for (;;) { const v = await Promise.resolve().then(f).catch(() => 0); if (v) return v; if (Date.now() - t > ms) throw Error('waited for ' + what); await wait(100); } };
const cli = (...a) => (win32 ? execSync(`"${CLI}" ${a.map((x) => `"${x}"`).join(' ')}`, { stdio: 'pipe' }) : execFileSync(CLI, a, { stdio: 'pipe' })).toString();
const pic = (name, d) => { for (let i = 0; i < d.length; i += 4000) console.log(`PIC ${name} ${d.slice(i, i + 4000)}`); };
const screen = (name) => { const f = path.join(os.tmpdir(), `s${Date.now()}.jpg`); try {
  if (win32) { fs.writeFileSync(f + '.ps1', `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $p=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($p).CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $p.Save('${f}',[System.Drawing.Imaging.ImageFormat]::Jpeg)`); execSync(`powershell -ExecutionPolicy Bypass -File "${f}.ps1"`, { stdio: 'pipe' }); }
  else { execSync(`screencapture -x -t jpg "${f}" && sips -Z 1300 -s formatOptions 45 "${f}"`, { stdio: 'pipe' }); }
  pic(`${process.platform}-${name}`, fs.readFileSync(f).toString('base64')); } catch (e) { console.log('>> no picture', String(e.message).slice(0, 200)); } };
const front = () => { if (!win32) execSync(`osascript -e 'tell application "Grok Build" to activate'`, { stdio: 'pipe' }); };
const enter = () => { if (win32) { const f = path.join(os.tmpdir(), 'enter.ps1'); fs.writeFileSync(f, "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')"); execSync(`powershell -ExecutionPolicy Bypass -File "${f}"`, { stdio: 'pipe' }); } else execSync(`osascript -e 'tell application "System Events" to key code 36'`, { stdio: 'pipe' }); };
let k = 0;
for (const C of cases) {
  const B = fs.mkdtempSync(path.join(H, 'case-')), D = path.join(B, 'Shop'), S = path.join(os.tmpdir(), 'w' + process.pid + ++k), port = 9500 + k; fs.mkdirSync(S + '/user/User', { recursive: true }); fs.mkdirSync(path.join(B, 'else'));
  fs.cpSync(here + '/shop', D, { recursive: true }); execSync('git init -q && git add -A && git -c user.name=a -c user.email=a@b commit -qm shop', { cwd: D });
  const trust = { hasTrustDialogAccepted: true, allowedTools: [], hasCompletedProjectOnboarding: true, projectOnboardingSeenCount: 5 }; const slash = (p) => p.replaceAll('\\', '/');
  fs.writeFileSync(path.join(H, '.claude.json'), JSON.stringify({ numStartups: 8, theme: 'dark', hasCompletedOnboarding: true, lastOnboardingVersion: '2.1.358', bypassPermissionsModeAccepted: true, customApiKeyResponses: { approved: ['00000000000000000000'], rejected: [] }, projects: Object.fromEntries([D, B, path.join(B, 'else')].flatMap((p) => [p, fs.realpathSync.native(p)]).flatMap((p) => [p, p[0].toLowerCase() + p.slice(1)]).flatMap((p) => [[p, trust], [slash(p), trust]])) }));
  fs.mkdirSync(path.join(H, '.claude'), { recursive: true }); fs.writeFileSync(path.join(H, '.claude', 'settings.json'), JSON.stringify({ skipDangerousModePermissionPrompt: true, permissions: { allow: ['Bash', 'PowerShell', 'Edit', 'Read', 'Write', 'Agent', 'Task'] } }));
  if (C === 'second') { fs.rmSync(path.join(H, '.claude-work'), { recursive: true, force: true }); fs.mkdirSync(path.join(H, '.claude-work', 'projects'), { recursive: true }); for (const f of ['settings.json']) fs.copyFileSync(path.join(H, '.claude', f), path.join(H, '.claude-work', f)); fs.copyFileSync(path.join(H, '.claude.json'), path.join(H, '.claude-work', '.claude.json')); }
  if (C === 'nofile') { fs.rmSync(path.join(H, '.claude', 'sessions'), { recursive: true, force: true }); fs.writeFileSync(path.join(H, '.claude', 'sessions'), ''); }
  const mock = spawn('node', [path.join(here, 'mock.mjs'), port, here.startsWith('/') ? here + '/play.mjs' : 'file:///' + slash(here) + '/play.mjs'], { env: { ...process.env, PLAYDIR: D }, stdio: 'inherit' });
  const vars = { ANTHROPIC_BASE_URL: `http://127.0.0.1:${port}`, ANTHROPIC_API_KEY: 'sk-ant-test-000000000000000000000000', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', DISABLE_AUTOUPDATER: '1' };
  fs.writeFileSync(S + '/user/User/settings.json', JSON.stringify({ 'telemetry.telemetryLevel': 'off', 'update.mode': 'none', 'extensions.autoCheckUpdates': false, 'workbench.startupEditor': 'none', 'security.workspace.trust.enabled': false, 'chat.disableAIFeatures': true, 'workbench.secondarySideBar.defaultVisibility': 'hidden', 'window.titleBarStyle': 'custom', [`terminal.integrated.env.${win32 ? 'windows' : 'osx'}`]: vars, 'claudeCode.environmentVariables': Object.entries(vars).map(([name, value]) => ({ name, value })), 'claudeCode.disableLoginPrompt': true, 'claudeCode.allowDangerouslySkipPermissions': true, 'claudeCode.initialPermissionMode': 'bypassPermissions', 'claudeCode.preferredLocation': 'panel', 'terminal.integrated.shellIntegration.enabled': !['plain', 'second', 'nofile'].includes(C) }));
  const dirs = [`--user-data-dir=${S}/user`, `--extensions-dir=${S}/ext`]; const t0 = Date.now(); const say = (...a) => console.log('>>', which, C.padEnd(6), ((Date.now() - t0) / 1000).toFixed(1).padStart(5), ...a);
  let app;
  try {
    cli(...dirs, '--install-extension', vsix); if (C === 'panel') say(cli(...dirs, '--install-extension', 'anthropic.claude-code').trim().split('\n').at(-1));
    say(cli(...dirs, '--list-extensions', '--show-versions').trim().split(/\r?\n/).join(', '), '|', cli('--version').split(/\r?\n/).slice(0, 1).join());
    const sock = win32 ? `\\\\.\\pipe\\dog${process.pid}${k}` : S + '/d.sock';
    const debug = 9700 + k; const child = spawn(EXE, [...(which === 'code' && !process.env.BARE ? [`--remote-debugging-port=${debug}`] : []), ...['--use-mock-keychain', '--skip-welcome', '--disable-workspace-trust', '--disable-updates', ...dirs, `--extensionDevelopmentPath=${path.join(here, 'driver')}`, ['other', 'plain'].includes(C) ? path.join(B, 'else') : D]], { env: { ...process.env, DRIVER_SOCK: sock, ELECTRON_RUN_AS_NODE: undefined }, stdio: 'ignore' });
    child.on('exit', (code) => say('the editor has ended', code));
    const b = which === 'cursor' || process.env.BARE ? null : await until(() => chromium.connectOverCDP(`http://127.0.0.1:${debug}`), 40000, 'the editor').catch(() => null); const pages = () => (b ? b.contexts().flatMap((x) => x.pages()) : []); const bare = !b; if (bare) say('BARE: no look into it');
    app = { windows: pages, close: async () => { await b?.close(); child.kill(); }, process: () => child };
    const win = bare ? { frames: () => [] } : await until(() => pages().find((p) => /workbench/.test(p.url())), 60000, 'the window'); const shoot = async (n) => { if (bare) return screen(`${which}-${C}-${n}`); try { const j = (await win.screenshot({ type: 'jpeg', quality: 45, scale: 'css', timeout: 10000 })).toString('base64'); pic(`${process.platform}-${which}-${C}-${n}`, j); } catch (e) { say('no picture', e.message.slice(0, 80)); } };
    try {
      const c = await until(() => new Promise((ok, no) => { const s = net.connect(sock, () => ok(s)); s.on('error', no); }), 60000, 'the driver');
      let id = 0, buf = ''; const open = new Map(); c.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); open.get(m.id)(m); } });
      const run = (code, arg) => new Promise((ok, no) => { open.set(++id, (m) => (m.err ? no(Error(m.err)) : ok(m.ok))); c.write(JSON.stringify({ id, code, arg }) + '\n'); });
      const inside = async (f) => { for (const w of app.windows()) for (const fr of w.frames()) { try { if (await fr.evaluate(() => !!document.querySelector('#scene'))) return await fr.evaluate(f); } catch {} } return null; };
      const text = () => inside(() => [document.querySelector('#pack').textContent, document.body.classList.contains('day') ? document.querySelector('#diary').textContent : ''].join(' | '));
      const hash = () => inside(() => { const c = document.querySelector('#dog'); const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); let s = 0; for (const x of d) s = (s * 31 + x) | 0; return s; });
      const info = () => inside(() => ({ less: matchMedia('(prefers-reduced-motion: reduce)').matches, hidden: document.hidden }));
      const diary = () => { const f = path.join(S, 'user/User/globalStorage/wander-pets.wander-pets/diary.json'); return fs.existsSync(f) ? JSON.stringify(JSON.parse(fs.readFileSync(f, 'utf8')).days) : '-'; };
      await run(`await vscode.commands.executeCommand('wanderPets.view.focus')`); if (bare) { try { front(); } catch (e) { say('front:', e.message.slice(0, 100)); } await wait(12000); await shoot('start'); } else await until(hash, 45000, 'the dog'); await wait(1500); say('dog is there', await run('return vscode.window.state.focused'), JSON.stringify(await info()));
      if (C === 'panel') {
        say((await run(`await vscode.extensions.getExtension('anthropic.claude-code').activate(); return (await vscode.commands.getCommands(true)).filter(c => /claude/.test(c) && !/view|walk/i.test(c)).join(' ')`)).slice(0, 700));
        await run(`await vscode.commands.executeCommand('claude-vscode.editor.open', undefined, 'Fix the total')`).catch((e) => say('open:', e.message.slice(0, 200)));
        if (bare) { await wait(9000); await shoot('0'); enter(); say('pressed Enter'); } else {
        const box = await until(async () => { for (const fr of win.frames()) { const l = fr.locator('[contenteditable]:not([contenteditable=false]), textarea').first(); if (/claude/i.test(fr.url() + (await fr.title().catch(() => ''))) || (await fr.evaluate(() => /Claude/.test(document.body.innerText) && !document.querySelector('.monaco-workbench')).catch(() => false))) if (await l.count().catch(() => 0)) return l; } return null; }, 30000, 'the box of the panel');
        await wait(2500); await shoot('0'); if (!/Fix/.test((await box.textContent()) ?? '')) await box.fill('Fix the total'); await box.focus(); await wait(300); await box.press('Enter'); say('sent'); }
      } else {
        await run(`const t = G.t = vscode.window.createTerminal({ name: 'claude' }); t.show(false); await new Promise(ok => { const d = vscode.window.onDidChangeTerminalShellIntegration(() => { d.dispose(); ok(); }); setTimeout(ok, 8000); }); return !!t.shellIntegration`).then((x) => say('shell integration', x));
        if (!['inside', 'second', 'nofile'].includes(C)) { await run(`G.t.sendText(arg)`, `cd "${D}"`); await wait(800); }
        await run(`G.t.sendText(arg)`, (C === 'second' ? (win32 ? `$env:CLAUDE_CONFIG_DIR="${H}\\.claude-work"; ` : 'CLAUDE_CONFIG_DIR=~/.claude-work ') : '') + `claude --dangerously-skip-permissions "Fix the total"`);
      }
      let last, seen, still = 0, n = 0, shot = 0; const t1 = Date.now(); let end = t1 + 45000;
      while (Date.now() < end) { await wait(400); if (C === 'panel' && !bare && !n && Date.now() - t1 < 100000) end = Date.now() + 45000; const t = await text(), h = await hash(); if (/\S/.test((t ?? '').split('|')[0]) && !/is done/.test(t)) { n++; if (h === last) still++; } last = h; if (t !== seen) { say(t); seen = t; } if (shot < (bare ? 3 : 1) && Date.now() - t1 > 12000 + shot * 5000) await shoot(++shot); }
      if (C === 'panel' && !n) { for (const fr of win.frames()) { const x = await fr.evaluate(() => (document.querySelector('.monaco-workbench') ? '' : document.body.innerText)).catch(() => ''); if (x) say('frame', x.replace(/\s+/g, ' ').slice(0, 500)); } await shoot('unseen'); try { say(execSync(win32 ? 'tasklist | findstr /i claude' : 'pgrep -fl claude').toString()); } catch {} const logs = path.join(S, 'user', 'logs'); for (const f of fs.readdirSync(logs, { recursive: true })) if (/laude.*\.log$/.test(f)) say(f, fs.readFileSync(path.join(logs, f), 'utf8').slice(-6000)); }
      say(`RESULT while it works still ${n ? Math.round((still / n) * 100) + '%' : '(never seen)'}`, '| lines, 10 expected:', diary());
      await run(`await vscode.commands.executeCommand('wanderPets.sees')`).then(async () => { await wait(800); console.log(await run('return vscode.window.activeTextEditor.document.getText()')); }, () => say('no command "sees"'));
      c.destroy();
    } catch (e) { say('BAD', e.stack.slice(0, 500)); await shoot('bad'); say(app.windows().length, 'windows', win.frames().map((f) => f.url().slice(0, 90)).join(' | ')); }
  } catch (e) { say('BAD', (e.stderr?.toString() ?? '') + e.stack.slice(0, 700)); }
  mock.kill(); await Promise.race([app?.close().catch(() => {}), wait(8000)]); try { app?.process().kill('SIGKILL'); } catch {}
  await wait(1000);
}
process.exit();
