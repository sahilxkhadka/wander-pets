// What the dog can see and what keeps it still, in words that somebody can copy into a bug report. Folders are named only by
// their last part.
import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { homes, isSession, lately, logOf, sessions, type State, stateOf } from './claude';
import type { Dog } from './main';
import type { View } from './view';

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
};
const ago = (ms: number) => {
  const minutes = Math.round(ms / 60_000);
  return minutes < 1 ? 'just now' : `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
};

async function session(dog: Dog, s: State): Promise<string> {
  const where = dog.ours(s.cwd) ? 'in this project' : 'in another project';
  const log = await logOf(s);
  const last = log && (await fs.stat(log).catch(() => undefined));
  return [
    `- \`${path.basename(s.cwd)}\`, ${where}`,
    `Claude Code ${s.version ?? 'of an unknown version'}${s.entrypoint ? ` (${s.entrypoint})` : ''}`,
    s.status
      ? `says it is ${s.status}`
      : `${s.pid ? 'does not say what it does' : 'has no session file'}, so the dog learns it from the log`,
    last ? `last step ${ago(Date.now() - last.mtimeMs)}` : 'no log yet',
  ].join(', ');
}

export async function sees(dog: Dog, view?: View): Promise<string> {
  const c = vscode.workspace.getConfiguration('wanderPets');
  const { version } = dog.ctx.extension.packageJSON as { version: string };
  const still: string[] = [];
  if (!view?.visible) still.push('The view with the dog is closed.');
  if (view?.held) {
    still.push('Your system asks for less motion. The setting `wanderPets.motion` overrules that.');
  }
  if (c.get('motion') === 'still') still.push('The setting `wanderPets.motion` is `still`.');
  if (c.get('motion') === 'calm') {
    still.push('The setting `wanderPets.motion` is `calm`, so it moves only for a few seconds.');
  }

  const now: State[] = [];
  const looked: string[] = [];
  for (const home of homes(dog.claudeHome)) {
    const dir = sessions(home);
    const names = await fs.readdir(dir).catch(() => undefined);
    const all = (names ?? []).filter(isSession).map((f) => stateOf(path.join(dir, f)));
    const here = (await Promise.all(all)).filter((s): s is State => !!s && alive(s.pid));
    const logs = await lately(home);
    here.push(...logs.filter((l) => !here.some((s) => s.sessionId === l.sessionId)));
    now.push(...here);
    looked.push(
      `\`${home.replace(os.homedir(), '~')}\`${names || logs.length ? '' : ' (no sessions there)'}`,
    );
  }
  const agents: string[] = [];
  if (!c.get('followAgents', true)) {
    agents.push('The setting `wanderPets.followAgents` is off, so the dog looks at no agents.');
  } else if (!now.length) {
    agents.push(
      `No Claude Code was found at work on this computer. What runs in the cloud, in WSL or on another computer can't be seen from here.`,
    );
  } else {
    agents.push(...(await Promise.all(now.map((s) => session(dog, s)))));
  }
  agents.push('', `Looked in ${looked.join(', ')}.`);
  const pals = dog.pals.map(
    (p) => `${p.who}${p.where ? ` in ${p.where}` : ''} (${p.what || p.job})`,
  );
  const { terminals } = vscode.window;
  const heard = terminals.filter((t) => t.shellIntegration).length;
  const claudes = dog.shells().filter((r) => r.who === 'Claude').length;
  const folders = vscode.workspace.workspaceFolders ?? [];
  const old = vscode.extensions.all.filter(
    ({ id }) => /good-dog/i.test(id) && id !== dog.ctx.extension.id,
  );
  return [
    '# What the dog sees',
    '',
    `Wander Pets ${version}, ${vscode.env.appName} ${vscode.version}, ${process.platform} ${process.arch}${vscode.env.remoteName ? `, over ${vscode.env.remoteName}` : ''}`,
    '',
    '## What keeps it still',
    '',
    ...(still.length ? still.map((l) => `- ${l}`) : ['Nothing.']),
    '',
    '## Claude Code on this computer',
    '',
    ...agents,
    '',
    `The dog acts for: ${pals.join('; ') || 'nobody right now'}.`,
    '',
    '## This window',
    '',
    `- Open: ${folders.map((f) => `\`${path.basename(f.uri.fsPath)}\``).join(', ') || 'no folder'}`,
    `- Terminals: ${terminals.length}, of which ${heard} tell what runs in them. Claude Code was seen to start in ${claudes}.`,
    `- ${dog.today || (c.get('diary', true) ? 'Nothing in the diary yet.' : 'The diary is off.')}`,
    ...old.map(
      ({ id }) =>
        `- The older extension \`${id}\` is installed too. It has a dog of its own, and can go.`,
    ),
    '',
  ].join('\n');
}
