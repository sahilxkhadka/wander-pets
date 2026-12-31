// The dog itself, in a view of the side bar. It exists only while the view is open.
import * as vscode from 'vscode';
import type { Kennel } from './kennel';
import type { Command } from './main';
import { page } from './page';

const LOOKS = ['pixels', 'large', 'dots', 'code'];
const MOTIONS = ['calm', 'lively', 'still'];
/** Sets the next look, where the person has set the last one. */
export async function anotherLook(): Promise<void> {
  const c = vscode.workspace.getConfiguration('wanderPets');
  const { Global, Workspace } = vscode.ConfigurationTarget;
  await c.update(
    'look',
    LOOKS[(LOOKS.indexOf(c.get('look', LOOKS[0])) + 1) % LOOKS.length],
    c.inspect('look')?.workspaceValue === undefined ? Global : Workspace,
  );
}
/** Lets the next dog live here: first the five, then those that somebody has made. */
export async function anotherDog(kennel: Kennel): Promise<void> {
  const all = [...Object.keys(DOGS), ...kennel.dogs.map(({ id }) => id)];
  const now =
    kennel.resident?.id ?? vscode.workspace.getConfiguration('wanderPets').get<string>('dog', '');
  await kennel.moveIn(all[(all.indexOf(now) + 1) % all.length]);
}

/** Somebody has said how much the dog may move. That counts more than what the system asks of every program. */
export const motionIsSet = () => {
  const c = vscode.workspace.getConfiguration('wanderPets').inspect('motion');
  return [c?.globalValue, c?.workspaceValue, c?.workspaceFolderValue].some((v) => v !== undefined);
};

/** What the page has to say. */
interface Said {
  ready?: boolean;
  less?: boolean;
  do?: Command;
  go?: string;
  met?: string;
}
export interface News {
  is: 'quiet' | 'running' | 'broken' | 'fixed' | 'tracking' | 'found' | 'prize';
  title?: string;
  text?: string;
  more?: string;
  fetch?: boolean;
  changed?: boolean;
  track?: boolean;
}
export const DOGS = {
  bodhi: 'Bodhi',
  shadow: 'Shadow',
  rusty: 'Rusty',
  tiger: 'Tiger',
  toffee: 'Toffee',
} as const;
type Five = keyof typeof DOGS;
const fiveOf = (id?: string): Five => (id && id in DOGS ? (id as Five) : 'bodhi');

export class View {
  private last: News = { is: 'quiet' };
  /** Does the system ask for less motion? */
  less = false;
  private five?: Five; // which of the five was here last
  constructor(
    private readonly v: vscode.WebviewView,
    private readonly kennel: Kennel,
    private readonly root: vscode.Uri,
    act: (c: Command) => void,
    go: (agent: string) => void,
    looked: (ready: boolean) => void,
    held: () => void,
    met: (scene: string) => void,
    closed: () => void,
  ) {
    const w = v.webview;
    w.options = {
      enableScripts: true,
      localResourceRoots: [
        ...['dist', 'media'].map((f) => vscode.Uri.joinPath(root, f)),
        vscode.Uri.file(kennel.folder),
      ],
    };
    w.html = page(w.cspSource, (...f) =>
      w.asWebviewUri(vscode.Uri.joinPath(root, ...f)).toString(),
    );
    const off = [
      w.onDidReceiveMessage((m: Said) => {
        if (m.less !== undefined && m.less !== this.less) {
          this.less = m.less;
          this.who();
          if (this.held) held();
        }
        if (m.ready) {
          this.who();
          this.post({ there: vscode.window.state.focused });
          this.post(this.last);
          looked(true);
        } else if (m.do) {
          act(m.do);
        } else if (m.go) {
          go(m.go);
        } else if (m.met) {
          met(m.met);
        }
      }),
      v.onDidChangeVisibility(() => looked(false)),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('wanderPets.dog')) kennel.look();
        else if (e.affectsConfiguration('wanderPets')) this.who();
      }),
      kennel.onNews(() => this.who()),
    ];
    v.onDidDispose(() => {
      off.forEach((d) => d.dispose());
      closed();
    });
  }
  /** Tells the page who lives here. A home-made dog comes as soon as it is painted; until then the last one stays. */
  private who(): void {
    const { kennel, v, root } = this;
    const c = vscode.workspace.getConfiguration('wanderPets');
    const own = kennel.resident;
    const pictures = own && kennel.pictures(own);
    const { painting } = kennel;
    if (!own) this.five = fiveOf(c.get('dog'));
    else if (pictures || !this.five) this.five = own.base;
    const { five = 'bodhi' } = this;
    const name = pictures ? own.name : c.get<string>('name')?.trim() || DOGS[five];
    v.title = name;
    if (own && painting && !painting.failed) {
      v.description = `${own.name} is on the way: ${Math.floor(painting.share * 100)}%`;
    } else {
      v.description = this.held ? 'system motion is off' : undefined;
    }
    const address = (file: vscode.Uri) => v.webview.asWebviewUri(file).toString();
    const puppies = vscode.Uri.joinPath(root, 'dist', 'dogs', `${five}-pup`);
    this.post({
      dog: pictures?.id ?? five,
      ...(pictures && {
        at: address(vscode.Uri.file(pictures.file)),
        pup: address(pictures.pup ? vscode.Uri.file(pictures.pup) : puppies),
      }),
      name,
      look: LOOKS.find((l) => l === c.get('look')) ?? LOOKS[0],
      motion: MOTIONS.find((m) => m === c.get('motion')) ?? MOTIONS[0],
      moves: motionIsSet(),
    });
  }
  /** Does the dog hold still only because of the system? */
  get held(): boolean {
    return this.less && !motionIsSet();
  }
  tell(n: News): void {
    this.last = n;
    this.post(n);
  }
  get visible(): boolean {
    return this.v.visible;
  }
  /** A closed view has no page, and nobody to tell. */
  post(m: object): void {
    if (this.v.visible) void this.v.webview.postMessage(m);
  }
}
