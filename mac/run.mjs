// A real VS Code on a Mac beside the real Claude Code CLI with a pretend model: node run.mjs <vsix> <case>...
import { spawn, execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs'; import net from 'node:net'; import os from 'node:os'; import path from 'node:path';
import { _electron } from '@playwright/test';
const [, , vsix, ...cases] = process.argv; const here = import.meta.dirname; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const APP = '/Applications/Visual Studio Code.app/Contents'; const bin = fs.readdirSync(APP + '/MacOS')[0]; const claude = execSync('which claude').toString().trim();
const until = async (f, ms, what) => { const t = Date.now(); for (;;) { const v = await f().catch(() => 0); if (v) return v; if (Date.now() - t > ms) throw Error('waited for ' + what); await wait(100); } };
fs.mkdirSync('/tmp/out', { recursive: true }); let k = 0;
for (const C of cases) {
  const B = fs.mkdtempSync(path.join(os.homedir(), 'case-')), D = B + '/Shop', S = '/tmp/w' + process.pid + ++k, port = 9500 + k; fs.mkdirSync(S + '/user/User', { recursive: true }); fs.mkdirSync(B + '/else');
  fs.cpSync(here + '/shop', D, { recursive: true }); execSync('git init -q && git add -A && git -c user.name=a -c user.email=a@b commit -qm shop', { cwd: D });
  if (C !== 'first') fs.mkdirSync(os.homedir() + '/.claude/sessions', { recursive: true });
  const trust = { hasTrustDialogAccepted: true, allowedTools: [], hasCompletedProjectOnboarding: true, projectOnboardingSeenCount: 5 };
  fs.writeFileSync(os.homedir() + '/.claude.json', JSON.stringify({ numStartups: 8, theme: 'dark', hasCompletedOnboarding: true, lastOnboardingVersion: '2.1.358', customApiKeyResponses: { approved: ['00000000000000000000'], rejected: [] }, projects: { [D]: trust, [B]: trust } }));
  const mock = spawn('node', [here + '/mock.mjs', port, here + '/play.mjs'], { env: { ...process.env, PLAYDIR: D }, stdio: 'ignore' });
  const vars = { ANTHROPIC_BASE_URL: `http://127.0.0.1:${port}`, ANTHROPIC_API_KEY: 'sk-ant-test-000000000000000000000000', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', DISABLE_AUTOUPDATER: '1' };
  fs.writeFileSync(S + '/user/User/settings.json', JSON.stringify({ 'telemetry.telemetryLevel': 'off', 'update.mode': 'none', 'extensions.autoCheckUpdates': false, 'workbench.startupEditor': 'none', 'security.workspace.trust.enabled': false, 'chat.disableAIFeatures': true, 'workbench.secondarySideBar.defaultVisibility': 'hidden', 'window.titleBarStyle': 'custom', 'terminal.integrated.env.osx': vars }));
  execFileSync(APP + '/Resources/app/bin/code', [`--user-data-dir=${S}/user`, `--extensions-dir=${S}/ext`, '--install-extension', vsix], { stdio: 'pipe' });
  const sock = S + '/d.sock'; const folder = C === 'other' ? B + '/else' : D;
  const app = await _electron.launch({ executablePath: `${APP}/MacOS/${bin}`, args: ['--use-mock-keychain', '--skip-welcome', '--disable-workspace-trust', '--disable-updates', `--user-data-dir=${S}/user`, `--extensions-dir=${S}/ext`, `--extensionDevelopmentPath=${here}/driver`, folder], env: { ...process.env, DRIVER_SOCK: sock }, timeout: 90000 });
  const win = await app.firstWindow(); const t0 = Date.now(); const say = (...a) => console.log(C.padEnd(7), ((Date.now() - t0) / 1000).toFixed(1).padStart(5), ...a);
  let command;
  try {
    const c = await until(() => new Promise((ok, no) => { const s = net.connect(sock, () => ok(s)); s.on('error', no); }), 60000, 'the driver');
    let id = 0, buf = ''; const open = new Map(); c.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); open.get(m.id)(m); } });
    const run = (code, arg) => new Promise((ok, no) => { open.set(++id, (m) => (m.err ? no(Error(m.err)) : ok(m.ok))); c.write(JSON.stringify({ id, code, arg }) + '\n'); });
    const inside = async (f) => { for (const fr of win.frames()) { try { if (await fr.evaluate(() => !!document.querySelector('#scene'))) return await fr.evaluate(f); } catch {} } return null; };
    const text = () => inside(() => [document.querySelector('#pack').textContent, document.body.classList.contains('day') ? document.querySelector('#diary').textContent : ''].join(' | '));
    const hash = () => inside(() => { const c = document.querySelector('#dog'); const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); let s = 0; for (const x of d) s = (s * 31 + x) | 0; return s; });
    const info = () => inside(() => ({ less: matchMedia('(prefers-reduced-motion: reduce)').matches, hidden: document.hidden }));
    const diary = () => { const f = execSync(`find ${S}/user -name diary.json`).toString().trim(); return f ? JSON.stringify(JSON.parse(fs.readFileSync(f, 'utf8')).days) : '-'; };
    await run(`await vscode.commands.executeCommand('wanderPets.view.focus')`); await until(hash, 30000, 'the dog'); await wait(1500);
    if (C === 'inside') {
      await run(`const t = G.t = vscode.window.createTerminal({ name: 'claude' }); t.show(false); await new Promise(ok => { const d = vscode.window.onDidChangeTerminalShellIntegration(() => { d.dispose(); ok(); }); setTimeout(ok, 10000); })`);
      await run(`G.t.sendText(arg)`, `claude --allowedTools Bash,Edit,Read,Write,Agent -- "Fix the total"`);
    } else {
      command = S + '/claude.command'; fs.writeFileSync(command, `#!/bin/zsh\ncd "${D}"\n${Object.entries(vars).map(([a, b]) => `export ${a}='${b}'`).join('\n')}\n"${claude}" --allowedTools Bash,Edit,Read,Write,Agent -- "Fix the total"\n`, { mode: 0o755 });
      execSync(`open -a Terminal "${command}"`);
    }
    let last, seen, still = 0, n = 0, shot = 0; const end = Date.now() + 38000;
    while (Date.now() < end) { await wait(400); const t = await text(), h = await hash(); if (/\S/.test((t ?? '').split('|')[0]) && !/is done/.test(t)) { n++; if (h === last) still++; } last = h; if (t !== seen) { say(t); seen = t; }
      if (shot < 2 && Date.now() - end > -38000 + 9000 * (shot + 1)) { shot++; try { execSync(`screencapture -x /tmp/out/${path.basename(vsix, '.vsix')}-${C}-${shot}.png`); } catch (e) { say('no picture'); } say('in front', await run('return vscode.window.state.focused'), JSON.stringify(await info())); } }
    say(`WHILE IT WORKS still ${n ? Math.round((still / n) * 100) + '%' : '(never seen)'}`, 'LINES (10 expected)', diary());
    say('sessions', execSync(`cat ~/.claude/sessions/*.json 2>/dev/null | head -c 700 || true`).toString().replace(/"messagingSocketPath":"[^"]*"/, ''));
    await run(`await vscode.commands.executeCommand('wanderPets.sees')`).then(async () => { await wait(800); console.log(await run('return vscode.window.activeTextEditor.document.getText()')); }, () => say('no command "sees"'));
    c.destroy();
  } catch (e) { say('BAD', e.stack.slice(0, 600)); try { execSync(`screencapture -x /tmp/out/bad-${C}.png`); } catch {} }
  mock.kill(); try { execSync(`pkill -f "allowedTools Bash,Edit"`); } catch {} await app.close().catch(() => {}); try { execSync('killall Terminal'); } catch {} await wait(1000);
}
process.exit();
