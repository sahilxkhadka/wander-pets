// What the dog can see and what keeps it still, in words that somebody can copy into a bug report. Folders are named only by
// their last part.
import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { homeIs, isSession, logOf, sessions, type State, stateOf } from './claude';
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
      : 'does not say what it does, so the dog learns it from the log',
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

  homeIs(dog.claudeHome);
  const names = await fs.readdir(sessions()).catch(() => undefined);
  const all = await Promise.all((names ?? []).filter(isSession).map(stateOf));
  const now = all.filter((s): s is State => !!s && alive(s.pid));
  const folder = sessions().replace(os.homedir(), '~');
  const agents: string[] = [];
  if (!c.get('followAgents', true)) {
    agents.push('The setting `wanderPets.followAgents` is off, so the dog looks at no agents.');
  } else if (!names) {
    agents.push(
      `There is no folder \`${folder}\`. Claude Code has not run on this computer, or it keeps its files elsewhere.`,
    );
  } else if (!now.length) {
    agents.push(
      `No Claude Code runs on this computer: \`${folder}\` names none. What runs in the cloud, in WSL or on another computer can't be seen from here.`,
    );
  } else {
    agents.push(...(await Promise.all(now.map((s) => session(dog, s)))));
  }
  const pals = dog.pals.map(
    (p) => `${p.who}${p.where ? ` in ${p.where}` : ''} (${p.what || p.job})`,
  );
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
    `- ${dog.today || (c.get('diary', true) ? 'Nothing in the diary yet.' : 'The diary is off.')}`,
    ...old.map(
      ({ id }) =>
        `- The older extension \`${id}\` is installed too. It has a dog of its own, and can go.`,
    ),
    '',
  ].join('\n');
}
