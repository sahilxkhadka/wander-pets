// Everything that takes work. Loaded when there is some: a check has run, a command failed, or somebody asks.
import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Run, isCheck } from './ear';
import * as git from './git';
import type { Pal } from './agent';
import { BADGES } from './badges';
import { bookPage } from './book';
import type { Command, Dog } from './main';
import { Find, sniff } from './nose';
import { sees } from './sees';
import { Trail, track } from './track';
import { Kennel } from './kennel';
import { Maker } from './maker';
import { anotherDog, anotherLook, DOGS, type News, View } from './view';

/** A moment when something worked. */
interface Mark {
  command: string;
  root: string;
  tree: string;
  at: number;
}
interface Trouble extends Run {
  finds: Find[];
  at: number;
  next: number;
  repo?: git.Repo;
  good?: Mark;
  tree?: string;
  changes?: git.Change[];
  looked?: Promise<void>;
}

const { window, workspace, commands } = vscode;
/** Stands where the command does in a mark the person made themselves. */
const BY_HAND = 'by hand';
const SCHEME = 'wander-pets';
const name = (f: string) => path.basename(f);
const some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const short = (s: string, n = 40) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const exists = (file: string) =>
  fs.access(file).then(
    () => true,
    () => false,
  );
const when = (t: number) => {
  const d = new Date(t);
  const now = new Date();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return time;
  const days = (now.getTime() - t) / 864e5;
  const day = d.toLocaleDateString(
    [],
    days < 6 ? { weekday: 'long' } : { day: 'numeric', month: 'short' },
  );
  return `${day}, ${time}`;
};
/** "npm test" checks everything that "npm test -- cart" checks. But "make" does not do what "make test" does. */
const covers = (all: string, one: string) => {
  const a = all.replace(/ \.\/\.\.\.$/, '');
  return (
    a === one ||
    (one.startsWith(`${a} `) &&
      !/^(?:\S*[\\/])?(?:g?make|rake|gradlew?|mvnw?|ant|sbt|just|task|bazel|ninja)(?:\.\w+)?$/.test(
        a,
      ))
  );
};
/** Checks that read the code and do not run it. */
const reads = (command: string) =>
  /(?:^|[\s/:-])(?:\w*lint|prettier|biome|ruff|flake8|black|mypy|pyright|(?:vue-)?tsc|type-?check|format|clippy|vet|rubocop|phpstan|psalm)\b/.test(
    command,
  );

export class Work {
  trouble?: Trouble;
  private view?: View;
  private marks: Mark[];
  private spot = window.createTextEditorDecorationType({
    isWholeLine: true,
    backgroundColor: new vscode.ThemeColor('diffEditor.removedLineBackground'),
    overviewRulerColor: new vscode.ThemeColor('editorOverviewRuler.errorForeground'),
    overviewRulerLane: vscode.OverviewRulerLane.Right,
  });
  private pointed?: { file: string; line: number; text: string };
  private tracking = false;
  private undo?: { repo: git.Repo; tree: string; files: git.Change[] };
  private calm?: NodeJS.Timeout;

  private readonly kennel: Kennel;
  private readonly maker: Maker;

  constructor(readonly dog: Dog) {
    this.kennel = new Kennel(dog.ctx);
    this.maker = new Maker(dog.ctx.extensionUri, this.kennel);
    this.marks = dog.ctx.workspaceState.get<Mark[]>('marks', []);
    git.useGit(
      [workspace.getConfiguration('git').get<string | string[]>('path')].flat()[0] || 'git',
    );
    dog.ctx.subscriptions.push(
      this.spot,
      this.kennel,
      workspace.registerTextDocumentContentProvider(SCHEME, {
        provideTextDocumentContent: async (uri) => {
          const q = JSON.parse(uri.query) as { r: string; b: string; p: string };
          const repo = await this.repo(q.r);
          return repo ? (await git.content(repo, q.b, q.p)).toString() : '';
        },
      }),
      window.onDidChangeVisibleTextEditors(() => this.paint()),
    );
  }

  private get storage(): string {
    return (this.dog.ctx.storageUri ?? this.dog.ctx.globalStorageUri).fsPath;
  }
  private async repo(dir: string): Promise<git.Repo | undefined> {
    if (
      !dir ||
      !workspace.isTrusted ||
      !workspace.getConfiguration('wanderPets').get('remember', true)
    ) {
      return undefined;
    }
    const r = await git.repoOf(dir, this.storage);
    if (r && !this.checked.has(r.root)) {
      this.checked.add(r.root);
      if (await git.tidy(r)) this.marks = this.marks.filter((m) => m.root !== r.root);
    }
    return r;
  }
  private checked = new Set<string>();

  // ---- a command has ended
  private checking = false;
  running(command: string): void {
    if (!isCheck(command)) return;
    this.checking = true;
    if (this.calm) {
      // that was the good news before
      this.settle();
      if (!this.trouble && this.dog.bar.command !== 'wanderPets.back') this.dog.quiet();
    }
    this.view?.tell({ is: 'running', title: short(command) });
  }
  stopped(): void {
    this.checking = false;
    this.refresh();
  }
  /** What the agents are doing, and whether the window is in front: only the view wants to know. */
  pack(pals: Pal[]): void {
    this.view?.post({ pack: pals });
  }
  there(on: boolean): void {
    this.view?.post({ there: on });
  }

  // ---- the diary
  /** The numbers of today, for the view and for the page of the diary if it is open. */
  day(): void {
    this.view?.post({ day: this.dog.diary.summary ?? null });
    if (this.book?.visible) this.write();
  }
  private stirred = 0;
  /** Somebody is at work here, so the dog stays awake. Once a minute is often enough. */
  stir(): void {
    if (!this.view || Date.now() - this.stirred < 60_000) return;
    this.stirred = Date.now();
    this.view.post({ stir: true });
  }
  /** New badges. The dog celebrates them when there is nothing more important. */
  won(ids: string[]): void {
    this.prizes.push(...ids);
    this.prize();
  }
  private prizes: string[] = [];
  private prize(): void {
    const { trouble, tracking, calm, checking, prizes } = this;
    if (trouble || tracking || calm || checking || this.dog.sign?.call) return;
    const [first, ...more] = BADGES.filter(({ id }) => prizes.includes(id));
    if (!first) return;
    this.prizes = [];
    const title = more.length
      ? `${more.length + 1} new badges: ${first.name} and ${more.length} more`
      : `New badge: ${first.name}`;
    if (!this.dog.sign && this.dog.bar.command !== 'wanderPets.back') {
      this.dog.bar.text = `$(wander-pets) ${title}`;
    }
    this.cheer({
      is: 'prize',
      title,
      text: `${first.how}. ${more.length ? `${more.length + 1} more bones` : 'One more bone'} in the bowl.`,
    });
  }
  /** Good news stay for a moment. */
  private cheer(news: News): void {
    this.view?.tell(news);
    this.settle();
    this.calm = setTimeout(() => {
      this.calm = undefined;
      if (this.trouble) return;
      if (this.dog.bar.command !== 'wanderPets.back') this.dog.quiet();
      this.view?.tell({ is: 'quiet' });
      this.prize();
    }, 8000);
  }
  private settle(): void {
    clearTimeout(this.calm);
    this.calm = undefined;
  }
  private book?: vscode.WebviewPanel;
  private showBook(): void {
    if (this.book) {
      this.book.reveal();
      return;
    }
    const root = this.dog.ctx.extensionUri;
    const book = window.createWebviewPanel('wanderPets.diary', 'Diary', vscode.ViewColumn.Active, {
      localResourceRoots: ['dist', 'media'].map((f) => vscode.Uri.joinPath(root, f)),
    });
    book.iconPath = vscode.Uri.joinPath(root, 'images', 'icon.png');
    this.book = book;
    book.onDidDispose(() => {
      this.book = undefined;
    });
    book.onDidChangeViewState(() => {
      if (book.visible) this.write();
    });
    this.write();
  }
  private written = '';
  private write(): void {
    const { webview } = this.book!;
    const at = (...f: string[]) =>
      webview.asWebviewUri(vscode.Uri.joinPath(this.dog.ctx.extensionUri, ...f)).toString();
    const c = workspace.getConfiguration('wanderPets');
    const own = this.kennel.resident;
    const id = c.get('dog', 'bodhi') as keyof typeof DOGS;
    const five = id in DOGS ? id : 'bodhi';
    const html = bookPage(this.dog.diary.pages, {
      source: webview.cspSource,
      css: ['diary.css', 'album.css'].map((f) => at('media', f)),
      face: own ? own.face : at('dist', 'assets', 'img', `${five}-face.webp`),
      name: own?.name ?? (c.get<string>('name')?.trim() || DOGS[five]),
    });
    if (html !== this.written || !webview.html) webview.html = this.written = html;
  }
  private treat = false; // a bone waits for the view to open
  private bone(): void {
    const { diary } = this.dog;
    const say = (s: string) => window.setStatusBarMessage(`Wander Pets: ${s}`, 6000);
    if (!diary.summary) {
      say('the bones are in the diary, and that is turned off.');
    } else if (!diary.eat()) {
      say('no bones left. A new day, a badge or something that works again brings one.');
    } else if (this.view?.visible) {
      this.view.post({ bone: true });
    } else {
      this.treat = true;
      void commands.executeCommand('wanderPets.view.focus');
    }
  }

  async worked(run: Run): Promise<void> {
    this.checking = false;
    this.dog.diary.add({ passed: 1 }, run.id);
    const old = this.trouble;
    const fixed = !!old && (covers(run.command, old.command) || this.covered(old, run.command));
    if (fixed) this.fixed(run);
    else this.refresh();
    if (this.dog.saved > run.started) return; // it may have worked with the code from before that
    try {
      const repo = await this.repo((await this.home(run.cwd)) ?? run.cwd);
      if (repo) {
        await this.keep({
          command: run.command,
          root: repo.root,
          tree: await git.remember(repo),
          at: Date.now(),
        });
      }
    } catch (e) {
      this.log(e);
    }
  }

  /** Somebody who works on one broken test runs only that one. When it passes, that is the good news. */
  private covered(t: Trouble, command: string): boolean {
    return (
      reads(t.command) === reads(command) &&
      t.finds.length > 0 &&
      t.finds.every((f) => command.includes(name(f.file).split('.')[0]))
    );
  }

  async failed(run: Run): Promise<void> {
    this.checking = false;
    let finds: Find[] = [];
    try {
      run = { ...run, cwd: (await this.home(run.cwd)) ?? run.cwd };
      const { cwd } = run;
      if (run.output) {
        finds = await sniff(run.output, {
          cwd,
          own: async (f) => (await this.home(f)) ?? this.home(f, cwd),
          search: async (ends) =>
            (
              await workspace.findFiles(
                `**/{${ends.map((e) => e.replace(/[[\]{}*?,]/g, '?')).join(',')},.}`,
                '**/{node_modules,.git,dist,build,target,.venv,venv}/**',
                200,
              )
            ).map((u) => u.fsPath),
        });
      }
      if (run.task && !finds.length) finds = await this.reported();
    } catch (e) {
      this.log(e);
    }
    if (!finds.length && !isCheck(run.command)) {
      this.refresh();
      return;
    }
    if (finds.length && !isCheck(run.command)) this.learn(run.command);
    const t: Trouble = { ...run, output: '', finds, at: Date.now(), next: 0 };
    this.trouble = t;
    clearTimeout(this.calm);
    this.calm = undefined;
    t.looked = this.look(t);
    this.refresh();
    await t.looked;
    if (this.trouble !== t) return;
    this.refresh();
    await this.meet(t);
  }
  /** Said once, the first time something breaks. After that the status bar is enough. */
  private async meet(t: Trouble): Promise<void> {
    const f = t.finds[0];
    const there = 'Take me there';
    const track = 'Track it down';
    if (!f || this.dog.ctx.globalState.get('met')) return;
    await this.dog.ctx.globalState.update('met', true);
    const x = await window.showInformationMessage(
      `${name(f.file)}:${f.line} is where it broke. Ctrl+Alt+J takes you there, from the terminal too (Cmd+Alt+J on a Mac).${t.changes?.length ? ' The dog can also find out which of your changes did it.' : ''}`,
      ...(t.changes?.length ? [there, track] : [there]),
    );
    if (x) await this.act(x === track ? 'track' : 'fetch');
  }
  /** A file or folder in the open folders, by the name it has there: links and capital letters can give it others. */
  private async home(p: string, instead?: string): Promise<string | undefined> {
    const real = await fs.realpath(p).catch(() => '');
    if (real) {
      for (const root of instead
        ? [instead]
        : (workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath)) {
        const rel = path.relative(await fs.realpath(root).catch(() => root), real);
        // where no folder is open the terminal may be in the home folder, with everybody's tools in .folders
        if (
          !/^\.\.(?:[\\/]|$)/.test(rel) &&
          !path.isAbsolute(rel) &&
          !(instead && rel.startsWith('.'))
        ) {
          return path.join(root, rel);
        }
      }
    }
    return undefined;
  }
  /** What has changed since it last worked. */
  private async look(t: Trouble): Promise<void> {
    try {
      const repo = await this.repo(t.cwd);
      if (!repo) return;
      t.repo = repo;
      t.tree = await git.remember(repo);
      await this.compare(t);
    } catch (e) {
      this.log(e);
    }
  }
  private async compare(t: Trouble): Promise<void> {
    const repo = t.repo!;
    const first = new Set(
      t.finds.map((f) => path.relative(repo.root, f.file).split(path.sep).join('/')),
    );
    for (;;) {
      const here = this.marks.filter((m) => m.root === repo.root);
      let mark: Mark | undefined =
        here.find((m) => m.command === t.command) ??
        here.find((m) => covers(m.command, t.command) || covers(t.command, m.command)) ??
        here[0];
      const word = here.find((m) => m.command === BY_HAND);
      if (mark && word && word.at > mark.at) mark = word;
      t.good = mark;
      if (!mark) {
        const c = await git.lastCommit(repo);
        if (c) t.good = { command: '', root: repo.root, tree: c.tree, at: c.at };
      }
      if (!t.good) return;
      try {
        t.changes = (await git.between(repo, t.good.tree, t.tree!)).sort(
          (a, b) => +first.has(b.path) - +first.has(a.path) || a.path.localeCompare(b.path),
        );
        return;
      } catch (e) {
        // git has thrown away what the dog had not kept itself, after a rebase for example
        if (!mark) throw e;
        this.marks = this.marks.filter((m) => m !== mark);
      }
    }
  }

  /** What the Problems list says. Tasks with a problem matcher fill it. */
  private async reported(): Promise<Find[]> {
    await new Promise((ok) => setTimeout(ok, 400)); // the list is filled a moment after the task has ended
    return vscode.languages
      .getDiagnostics()
      .flatMap(([uri, list]) =>
        uri.scheme === 'file'
          ? list
              .filter((d) => d.severity === vscode.DiagnosticSeverity.Error)
              .map((d) => ({
                file: uri.fsPath,
                line: d.range.start.line + 1,
                col: d.range.start.character + 1,
                what: d.message.split('\n')[0],
              }))
          : [],
      )
      .slice(0, 40);
  }

  private async keep(m: Mark): Promise<void> {
    this.marks = [
      m,
      ...this.marks.filter((x) => x.root !== m.root || x.command !== m.command),
    ].slice(0, 40);
    await this.dog.ctx.workspaceState.update('marks', this.marks);
  }
  private learn(command: string): void {
    const known = this.dog.ctx.workspaceState.get<string[]>('learned', []);
    if (!known.includes(command)) {
      void this.dog.ctx.workspaceState.update('learned', [command, ...known].slice(0, 60));
    }
  }

  // ---- what the person sees
  private fixed({ command, id }: Run): void {
    this.trouble = undefined;
    this.point();
    this.dog.quiet();
    this.dog.bar.text = `$(wander-pets) ${short(command, 30)} works again`;
    this.dog.diary.add({ fixed: 1 }, id && `${id} fixed`);
    this.view?.tell({ is: 'fixed', title: `${short(command)} works again` });
    this.settle();
    this.calm = setTimeout(() => {
      this.calm = undefined;
      if (this.trouble) return;
      this.dog.quiet();
      this.prize();
    }, 8000);
  }
  refresh(): void {
    const t = this.trouble;
    const bar = this.dog.bar;
    const call = this.dog.sign?.call;
    if (this.tracking) return;
    if (!t) {
      if (call || (!this.calm && bar.command !== 'wanderPets.back')) this.dog.quiet();
      if (!this.calm && !this.checking) this.view?.tell({ is: 'quiet' });
      this.prize();
      return;
    }
    if (call) {
      this.dog.quiet(); // somebody is needed: that comes first
    } else {
      this.alarm(t);
    }
    const f = t.finds[0];
    const c = t.changes;
    this.view?.tell({
      is: 'broken',
      title: f ? `${name(f.file)}:${f.line}` : `${short(t.command)} failed`,
      text: f?.what || '',
      more: this.since(t),
      fetch: !!f,
      changed: !!c?.length,
      track: !!c?.length,
    });
  }
  private alarm(t: Trouble): void {
    const bar = this.dog.bar;
    const f = t.finds[0];
    const c = t.changes;
    bar.text = f
      ? `$(wander-pets-alert) ${name(f.file)}:${f.line}`
      : `$(wander-pets-alert) ${short(t.command, 30)} failed`;
    bar.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    bar.command = f ? 'wanderPets.fetch' : 'wanderPets.menu';
    bar.accessibilityInformation = {
      label: `Wander Pets: ${t.command} failed${f ? `, ${name(f.file)} line ${f.line}, ${f.what}` : ''}`,
    };
    const tip = new vscode.MarkdownString(undefined, true);
    tip.isTrusted = {
      enabledCommands: [
        'wanderPets.fetch',
        'wanderPets.changed',
        'wanderPets.track',
        'wanderPets.takeBack',
        'wanderPets.neverMind',
      ],
    };
    tip
      .appendMarkdown(`**`)
      .appendText(short(t.command, 60))
      .appendMarkdown(`** failed at ${when(t.at)}\n\n`);
    if (f?.what) tip.appendText(f.what).appendMarkdown('\n\n');
    const since = this.since(t);
    if (since) tip.appendText(since).appendMarkdown('\n\n');
    tip.appendMarkdown(
      [
        f && `[Take me there](command:wanderPets.fetch)`,
        c?.length && `[What changed](command:wanderPets.changed)`,
        c?.length && `[Track it down](command:wanderPets.track)`,
        `[Never mind](command:wanderPets.neverMind)`,
      ]
        .filter(Boolean)
        .join('&nbsp;&nbsp;·&nbsp;&nbsp;'),
    );
    bar.tooltip = tip;
  }
  private since(t: Trouble): string {
    if (!t.good || !t.changes) return '';
    const { command, at } = t.good;
    let from = `${command === t.command ? 'it' : short(command)} worked at ${when(at)}`;
    if (!command) from = `your last commit (${when(at)})`;
    else if (command === BY_HAND) from = `you said that it works (${when(at)})`;
    return t.changes.length
      ? `${some(t.changes.length, 'file')} changed since ${from}.`
      : `Nothing in the code changed since ${from}. Look around it: packages, settings, another service.`;
  }
  private point(f?: { file: string; line: number; text: string }): void {
    this.pointed = f;
    this.paint();
  }
  private paint(): void {
    const f = this.pointed;
    const words = workspace.getConfiguration('wanderPets').get('showMessageInEditor', true);
    for (const e of window.visibleTextEditors) {
      if (!f || e.document.uri.scheme !== 'file' || e.document.uri.fsPath !== f.file) {
        e.setDecorations(this.spot, []);
        continue;
      }
      const line = e.document.lineAt(Math.min(Math.max(f.line - 1, 0), e.document.lineCount - 1));
      e.setDecorations(this.spot, [
        {
          range: line.range,
          renderOptions:
            words && f.text
              ? {
                  after: {
                    contentText: short(f.text, 120),
                    margin: '0 0 0 3em',
                    color: new vscode.ThemeColor('editorError.foreground'),
                    fontStyle: 'italic',
                  },
                }
              : undefined,
        },
      ]);
    }
  }
  stored(doc: vscode.TextDocument): void {
    if (this.pointed?.file === doc.uri.fsPath) this.point();
  }

  // ---- what the person can ask for
  async act(c: Command): Promise<void> {
    try {
      if (c === 'fetch') {
        await this.fetch();
      } else if (c === 'changed') {
        await this.changed();
      } else if (c === 'takeBack') {
        await this.takeBack();
      } else if (c === 'undoTakeBack') {
        await this.undoTakeBack();
      } else if (c === 'track') {
        await this.track();
      } else if (c === 'back') {
        await this.back();
      } else if (c === 'note') {
        await this.writeNote();
      } else if (c === 'remember') {
        await this.rememberNow();
      } else if (c === 'anotherDog') {
        await anotherDog(this.kennel);
      } else if (c === 'anotherLook') {
        await anotherLook();
      } else if (c === 'makeDog') {
        this.maker.show();
      } else if (c === 'diary') {
        this.showBook();
      } else if (c === 'bone') {
        this.bone();
      } else if (c === 'sees') {
        await this.sees();
      } else if (c === 'toAgent') {
        await this.dog.agents.go();
      } else if (c === 'neverMind') {
        this.trouble = undefined;
        this.point();
        this.dog.quiet();
        this.refresh();
      } else {
        await this.menu();
      }
    } catch (e) {
      this.log(e);
      void window.showErrorMessage(`Wander Pets: ${e instanceof Error ? e.message : e}`);
    }
  }

  private async open(file: string, line: number, col = 1): Promise<vscode.TextEditor> {
    const at = new vscode.Position(Math.max(line - 1, 0), Math.max(col - 1, 0));
    const e = await window.showTextDocument(vscode.Uri.file(file), {
      selection: new vscode.Range(at, at),
    });
    e.revealRange(new vscode.Range(at, at), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
    return e;
  }
  async fetch(): Promise<void> {
    const t = this.trouble;
    if (!t?.finds.length) return this.menu();
    const i = t.next % t.finds.length;
    const f = t.finds[i];
    t.next = i + 1;
    this.point({ file: f.file, line: f.line, text: f.what });
    await this.open(f.file, f.line, f.col);
    if (t.finds.length > 1) {
      window.setStatusBarMessage(`Wander Pets: ${i + 1} of ${t.finds.length}`, 4000);
    }
  }

  private async ready(): Promise<
    (Trouble & Required<Pick<Trouble, 'repo' | 'good' | 'tree' | 'changes'>>) | undefined
  > {
    let t = this.trouble;
    if (!t) {
      // nothing is broken: compare with the last time anything worked
      const cwd = workspace.workspaceFolders?.[0]?.uri.fsPath ?? '';
      t = { command: '', cwd, started: 0, code: 0, output: '', finds: [], at: Date.now(), next: 0 };
      await this.look(t);
    } else {
      await t.looked;
      if (t.repo) {
        t.tree = await git.remember(t.repo);
        await this.compare(t);
      }
    }
    if (!t.repo || !t.good || !t.changes) {
      let why = 'Wander Pets has not seen anything work here yet.';
      if (!workspace.isTrusted) why = 'Wander Pets remembers code only in folders you trust.';
      else if (!t.repo) why = 'Wander Pets needs a git repository to remember how your code was.';
      void window.showInformationMessage(why);
      return undefined;
    }
    if (!t.changes.length) {
      void window.showInformationMessage(`Wander Pets: ${this.since(t)}`);
      return undefined;
    }
    return t as Trouble & Required<Pick<Trouble, 'repo' | 'good' | 'tree' | 'changes'>>;
  }
  private then({ command, at }: Mark, lead = ''): string {
    if (!command) return `the last commit, ${when(at)}`;
    const what = command === BY_HAND ? 'you said that it works' : `${short(command, 30)} worked`;
    return `${lead}${what}, ${when(at)}`;
  }
  private was(repo: git.Repo, c: git.Change): vscode.Uri {
    return vscode.Uri.file(path.join(repo.root, c.path)).with({
      scheme: SCHEME,
      query: JSON.stringify({ r: repo.root, b: c.before, p: c.path }),
    });
  }

  async changed(): Promise<void> {
    const t = await this.ready();
    if (!t) return;
    const rows = t.changes
      .filter((c) => c.plus >= 0)
      .slice(0, 300)
      .map((c) => {
        const now = vscode.Uri.file(path.join(t.repo.root, c.path));
        return [
          now,
          c.kind === 'A' ? undefined : this.was(t.repo, c),
          c.kind === 'D' ? undefined : now,
        ];
      });
    await commands.executeCommand('vscode.changes', `Since ${this.then(t.good)}`, rows);
  }

  async takeBack(): Promise<void> {
    const t = await this.ready();
    if (!t) return;
    const word = { A: 'new, will be deleted', M: '', D: 'deleted, will come back' };
    const picked = await window.showQuickPick(
      t.changes.map((c) => ({
        label: name(c.path),
        description: path.dirname(c.path) === '.' ? '' : path.dirname(c.path),
        detail: word[c.kind] || (c.plus < 0 ? 'not a text file' : `+${c.plus} −${c.minus}`),
        c,
      })),
      {
        canPickMany: true,
        matchOnDescription: true,
        title: `Take files back to ${this.then(t.good, 'when ')}`,
        placeHolder: 'Which files should be as they were then?',
      },
    );
    if (!picked?.length) return;
    await this.bring(
      t.repo,
      picked.map((p) => p.c),
    );
  }
  /** Puts files back as they were in `before`. What they hold now is remembered first, so it can be undone. */
  private async bring(repo: git.Repo, files: git.Change[]): Promise<void> {
    const at = (c: git.Change) => path.join(repo.root, c.path);
    const open = files
      .map((c) =>
        workspace.textDocuments.find((d) => d.uri.scheme === 'file' && d.uri.fsPath === at(c)),
      )
      .filter((d) => d?.isDirty) as vscode.TextDocument[];
    if (open.length) {
      const go = 'Save and go on';
      if (
        (await window.showWarningMessage(
          `${open.map((d) => name(d.fileName)).join(', ')} ${open.length === 1 ? 'has' : 'have'} unsaved changes. They are saved first, so that you can undo this.`,
          { modal: true },
          go,
        )) !== go
      ) {
        return;
      }
      for (const d of open) await d.save();
    }
    const tree = await git.remember(repo);
    const back: git.Change[] = [];
    for (const c of files) {
      const now = await fs.lstat(at(c)).catch(() => undefined);
      const old = c.kind === 'A' ? undefined : await git.content(repo, c.before, c.path);
      if (!old) {
        if (now) await workspace.fs.delete(vscode.Uri.file(at(c)), { useTrash: false });
      } else {
        await fs.mkdir(path.dirname(at(c)), { recursive: true });
        if (c.mode === '120000') {
          await fs.rm(at(c), { force: true });
          await fs.symlink(old.toString(), at(c));
        } else {
          await fs.writeFile(at(c), old);
          if (c.kind === 'D' && c.mode === '100755') await fs.chmod(at(c), 0o755);
        }
      }
      back.push(c);
    }
    this.undo = { repo, tree, files: back };
    this.point();
    const undo = 'Undo';
    void window
      .showInformationMessage(
        `Wander Pets took ${back.length === 1 ? name(back[0].path) : some(back.length, 'file')} back.`,
        undo,
      )
      .then((x) => {
        if (x === undo) void this.act('undoTakeBack');
      });
  }
  async undoTakeBack(): Promise<void> {
    const u = this.undo;
    if (!u) {
      void window.showInformationMessage('Wander Pets has taken nothing back.');
      return;
    }
    this.undo = undefined;
    const now = await git.remember(u.repo);
    const names = new Set(u.files.map((f) => f.path));
    const turned = (await git.between(u.repo, u.tree, now)).filter((c) => names.has(c.path));
    await this.bring(u.repo, turned);
  }

  async track(): Promise<void> {
    if (this.tracking) return;
    const t = await this.ready();
    if (!t) return;
    if (!t.command) {
      void window.showInformationMessage(
        'Wander Pets: nothing is broken. Run your test or build in the terminal first.',
      );
      return;
    }
    const allowed = this.dog.ctx.workspaceState.get<string[]>('mayRun', []);
    const about = 3 + Math.ceil(Math.log2(t.changes.length + 1));
    if (!allowed.includes(t.command)) {
      const go = 'Track it down';
      if (
        (await window.showInformationMessage(
          `Run "${short(t.command, 80)}" about ${about} times?`,
          {
            modal: true,
            detail:
              'The dog does this in a copy of your project, with some of your changes each time, until it knows which one breaks it. Your own files stay as they are. If the command does something outside of your project, such as writing to a database, it does that every time.',
          },
          go,
        )) !== go
      ) {
        return;
      }
      await this.dog.ctx.workspaceState.update('mayRun', [t.command, ...allowed].slice(0, 60));
    }
    this.tracking = true;
    const bar = this.dog.bar;
    const before = bar.command;
    let end: Trail | undefined;
    try {
      end = await window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: 'Wander Pets is tracking',
          cancellable: true,
        },
        (progress, token) => {
          let done = 0;
          return track({
            repo: t.repo,
            good: t.good.tree,
            bad: t.tree,
            command: t.command,
            cwd: t.cwd,
            shell: this.shell(),
            finds: t.finds,
            stopped: () => token.isCancellationRequested,
            onStop: (f) => token.onCancellationRequested(f),
            said: (s) => {
              const share = Math.min(s.run / (s.about + 1), 0.95) * 100;
              const text =
                ['with the code from when it worked', 'with all changes'][s.run - 1] ??
                `${some(s.left, 'change')} left`;
              progress.report({
                increment: share - done,
                message: `run ${s.run} of about ${s.about}, ${text}`,
              });
              done = share;
              bar.text = `$(wander-pets-track) ${s.run}/${s.about}`;
              this.view?.tell({ is: 'tracking', title: `Run ${s.run} of about ${s.about}`, text });
            },
          });
        },
      );
    } finally {
      this.tracking = false;
      bar.command = before;
      this.refresh();
    }
    await this.tracked(t, end);
  }
  private async tracked(t: Trouble & { repo: git.Repo; good: Mark }, end: Trail): Promise<void> {
    const command = short(t.command, 50);
    const then = t.good.command ? when(t.good.at) : 'your last commit';
    if (end.end === 'stopped') return;
    if (end.end === 'innocent') {
      this.view?.tell({
        is: 'found',
        title: 'It is not your changes',
        text: `It fails the same way with the code from ${then}.`,
      });
      void window.showInformationMessage(
        `Wander Pets: it is not your changes. "${command}" fails the same way with the code from ${then}. Look around the code: packages, settings, the date, another service.`,
      );
      return;
    }
    if (end.end === 'lost') {
      void window.showInformationMessage(
        `Wander Pets lost the track: in a copy of your project "${command}" does not fail in this way. It may need something that git does not keep.`,
      );
      return;
    }
    const p = end.pieces;
    const first = p[0];
    const file = path.join(t.repo.root, first.change.path);
    const line = first.hunk?.after ?? 1;
    const files = new Set(p.map((x) => x.change.path));
    let where = `Found it: ${name(first.change.path)}`;
    if (files.size > 1) {
      where = `These changes break it together: ${[...files].map(name).join(', ')}`;
    } else if (first.change.kind === 'D') {
      where += ', which was deleted';
    } else if (first.hunk) {
      where += `, line ${line}`;
    }
    this.view?.tell({
      is: 'found',
      title: first.hunk ? `${name(first.change.path)}:${line}` : name(first.change.path),
      text: `This change breaks ${command}.`,
    });
    if (first.change.kind !== 'D' && first.change.plus >= 0) {
      const at = new vscode.Range(
        line - 1,
        0,
        Math.max(line - 2 + (first.hunk?.came ?? 1), line - 1),
        0,
      );
      if (first.change.kind === 'A') {
        await this.open(file, 1);
      } else {
        await commands.executeCommand(
          'vscode.diff',
          this.was(t.repo, first.change),
          vscode.Uri.file(file),
          `${name(file)}: this change breaks ${command}`,
          { selection: at },
        );
      }
    }
    const back = 'Take it back';
    const all = 'Show all changes';
    const sure = end.sure
      ? 'Without it everything else you changed works.'
      : 'It may not be the only one.';
    const x = await window.showInformationMessage(
      `${where}. ${sure} (${some(end.runs, 'run')}, ${Math.max(1, Math.round(end.ms / 1000))} s)`,
      back,
      all,
    );
    if (x === all) await this.changed();
    else if (x === back) await this.unpick(t.repo, p);
  }
  /** Takes back single places. In an open file this is an edit like any other, with its own undo. */
  private async unpick(repo: git.Repo, pieces: Trail['pieces']): Promise<void> {
    const whole = pieces.filter((p) => !p.hunk).map((p) => p.change);
    const edit = new vscode.WorkspaceEdit();
    for (const { change, hunk: h } of [...pieces]
      .filter((p) => p.hunk)
      .sort((a, b) => b.hunk!.after - a.hunk!.after)) {
      const doc = await workspace.openTextDocument(path.join(repo.root, change.path));
      const cut = (b: Buffer) => b.toString().split(/\r?\n/);
      const eol = doc.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
      const old = cut(await git.content(repo, change.before)).slice(
        h!.before - 1,
        h!.before - 1 + h!.gone,
      );
      const now = cut(await git.content(repo, change.after)).slice(
        h!.after - 1,
        h!.after - 1 + h!.came,
      );
      const from = h!.came ? h!.after - 1 : h!.after;
      const there = Array.from({ length: h!.came }, (_, i) =>
        from + i < doc.lineCount ? doc.lineAt(from + i).text : '',
      );
      if (there.join('\n') !== now.join('\n')) {
        void window.showInformationMessage(
          `${name(change.path)} has changed since. Take the place back by hand, in the comparison.`,
        );
        continue;
      }
      edit.replace(
        doc.uri,
        new vscode.Range(from, 0, from + h!.came, 0),
        old.map((l) => l + eol).join(''),
      );
    }
    if (edit.size) await workspace.applyEdit(edit);
    if (whole.length) await this.bring(repo, whole);
  }
  private shell(): string {
    if (process.platform !== 'win32') {
      const s = vscode.env.shell;
      return /sh$/.test(s) ? s : '/bin/sh'; // bash, zsh, fish and the like
    }
    return vscode.env.shell || process.env.ComSpec || 'cmd.exe';
  }

  async rememberNow(): Promise<void> {
    const repo = await this.repo(workspace.workspaceFolders?.[0]?.uri.fsPath ?? '');
    if (!repo) {
      void window.showInformationMessage(
        'Wander Pets needs a git repository in a folder you trust to remember how your code was.',
      );
      return;
    }
    await this.keep({
      command: BY_HAND,
      root: repo.root,
      tree: await git.remember(repo),
      at: Date.now(),
    });
    window.setStatusBarMessage('Wander Pets will remember this.', 4000);
  }

  // ---- after a break
  async back(): Promise<void> {
    type Row = vscode.QuickPickItem & { go(): unknown };
    const rows: Row[] = [];
    const t = this.trouble;
    const note = this.dog.note;
    const root = workspace.workspaceFolders?.[0]?.uri.fsPath ?? '';
    if (!t && this.dog.bar.command === 'wanderPets.back') this.dog.quiet();
    if (note) {
      rows.push({
        label: `$(note) ${note}`,
        description: 'your note',
        detail: 'Choose it to throw it away',
        go: () => {
          this.dog.note = undefined;
          return this.dog.keep();
        },
      });
    }
    if (t) {
      rows.push({
        label: `$(error) ${short(t.command, 50)} failed`,
        description: t.finds[0] ? `${name(t.finds[0].file)}:${t.finds[0].line}` : '',
        detail: t.finds[0]?.what || undefined,
        go: () => this.fetch(),
      });
    }
    const now = window.activeTextEditor?.document.uri.fsPath;
    for (const p of [...this.dog.places].sort((a, b) => b.at - a.at)) {
      if (rows.length > 9) break;
      if (!(await exists(p.file))) continue;
      const folder = path.dirname(path.relative(root, p.file));
      rows.push({
        label: `$(${p.edited ? 'edit' : 'eye'}) ${p.text || name(p.file)}`,
        description: `${name(p.file)}:${p.line + 1}${p.file === now ? ' (open)' : ''}`,
        detail: `${p.edited ? 'changed' : 'read'} ${when(p.at)}${folder === '.' ? '' : `, ${folder}`}`,
        go: () => this.open(p.file, p.line + 1),
      });
    }
    rows.push({ label: '$(note) Leave a note for next time', go: () => this.writeNote() });
    await (
      await window.showQuickPick(rows, {
        title: 'Where was I?',
        placeHolder: 'The places you were at, newest first',
        matchOnDescription: true,
        matchOnDetail: true,
      })
    )?.go();
  }
  async writeNote(): Promise<void> {
    const s = await window.showInputBox({
      title: 'A note for next time',
      value: this.dog.note,
      prompt: 'The dog shows it when you come back. It stays on this computer.',
      placeHolder: 'Next: check the empty cart',
    });
    if (s === undefined) return;
    this.dog.note = s.trim() || undefined;
    await this.dog.keep();
  }

  async menu(): Promise<void> {
    const t = this.trouble;
    const c = t?.changes?.length;
    const rows: (vscode.QuickPickItem & { c?: Command; show?: boolean; go?: string })[] =
      this.dog.pals.map((p) => ({
        label: `$(${p.job === 'ask' ? 'bell' : 'arrow-right'}) Go to ${p.title || p.who}`,
        description: p.job === 'ask' ? `needs you${p.what ? `: ${p.what}` : ''}` : p.what,
        go: p.id,
      }));
    if (rows.length) rows.push({ label: '', kind: vscode.QuickPickItemKind.Separator });
    if (t) {
      rows.push({
        label: `${short(t.command, 60)} failed`,
        kind: vscode.QuickPickItemKind.Separator,
      });
      if (t.finds.length) {
        rows.push({
          label: '$(go-to-file) Take me to what broke',
          description: `${name(t.finds[0].file)}:${t.finds[0].line}`,
          c: 'fetch',
        });
      }
      if (c) {
        rows.push(
          {
            label: '$(diff-multiple) What changed since it last worked',
            description: some(c, 'file'),
            c: 'changed',
          },
          { label: '$(search) Track down the change that broke it', c: 'track' },
          { label: '$(discard) Take files back', c: 'takeBack' },
        );
      }
      rows.push(
        { label: '$(close) Never mind', c: 'neverMind' },
        { label: '', kind: vscode.QuickPickItemKind.Separator },
      );
    } else {
      rows.push(
        { label: '$(diff-multiple) What changed since it last worked', c: 'changed' },
        { label: '$(discard) Take files back', c: 'takeBack' },
      );
    }
    rows.push(
      { label: '$(history) Where was I?', c: 'back' },
      { label: '$(note) Leave a note for next time', c: 'note' },
      {
        label: '$(pass) Remember the code as it is now',
        description: 'when you have seen that it works',
        c: 'remember',
      },
      { label: '$(graph) Show the diary', description: this.dog.today, c: 'diary' },
      { label: '$(wander-pets) Show the dog', show: true },
      { label: '$(paintcan) Make your own dog', c: 'makeDog' },
      { label: '$(eye) What does the dog see?', description: 'if it does nothing', c: 'sees' },
    );
    if (this.undo) rows.push({ label: '$(redo) Undo taking files back', c: 'undoTakeBack' });
    const x = await window.showQuickPick(rows, {
      title: t ? 'Wander Pets' : 'Wander Pets: nothing is broken',
    });
    if (x?.show) await commands.executeCommand('wanderPets.view.focus');
    else if (x?.go) await this.dog.agents.go(x.go);
    else if (x?.c) await this.act(x.c);
  }

  show(v: vscode.WebviewView): void {
    this.view = new View(
      v,
      this.kennel,
      this.dog.ctx.extensionUri,
      (c) => this.act(c),
      (id) => this.dog.agents.go(id),
      (ready) => {
        this.dog.looked(v.visible);
        this.day();
        if (!ready || !this.treat) return;
        this.treat = false;
        this.view?.post({ bone: true });
      },
      () => void this.held(),
      (scene) => this.dog.diary.meet(scene),
      () => {
        this.view = undefined;
        this.dog.looked(false);
      },
    );
    this.kennel.look();
    this.refresh();
  }

  /** The dog holds still because the system asks every program for less motion. Many do not know that it does. */
  private async held(): Promise<void> {
    const { globalState } = this.dog.ctx;
    if (globalState.get('held')) return;
    await globalState.update('held', true);
    const [move, keep] = ['Let It Move', 'Keep It Still'];
    const x = await window.showInformationMessage(
      'Your system asks programs for less motion, so the dog holds still. It can move all the same if you like.',
      move,
      keep,
    );
    if (!x) return;
    await workspace
      .getConfiguration('wanderPets')
      .update('motion', x === move ? 'lively' : 'still', vscode.ConfigurationTarget.Global);
  }
  /** What the dog knows about this computer and the agents on it, for somebody who wonders why it does nothing. */
  private async sees(): Promise<void> {
    const text = await sees(this.dog, this.view);
    await window.showTextDocument(
      await workspace.openTextDocument({ language: 'markdown', content: text }),
    );
  }

  private out?: vscode.LogOutputChannel;
  private log(e: unknown): void {
    (this.out ??= window.createOutputChannel('Wander Pets', { log: true })).error(
      e instanceof Error ? e : String(e),
    );
  }
}
