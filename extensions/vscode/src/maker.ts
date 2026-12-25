// The page where somebody makes a dog. It exists only while it is open; what happens on it is in the folder maker/.
import * as vscode from 'vscode';
import { type Kennel, MOST } from './kennel';
import { makerPage } from './page';

interface Message {
  ready?: boolean;
  save?: unknown;
  remove?: string;
  copy?: string;
  face?: string;
  of?: string;
}

export class Maker {
  private panel?: vscode.WebviewPanel;
  constructor(
    private readonly root: vscode.Uri,
    private readonly kennel: Kennel,
  ) {}

  show(): void {
    if (this.panel) return this.panel.reveal();
    const dist = vscode.Uri.joinPath(this.root, 'dist');
    const panel = vscode.window.createWebviewPanel(
      'wanderPets.maker',
      'Make Your Own Dog',
      vscode.ViewColumn.Active,
      { enableScripts: true, localResourceRoots: [dist] },
    );
    this.panel = panel;
    panel.iconPath = vscode.Uri.joinPath(this.root, 'images', 'icon.png');
    const w = panel.webview;
    const off = [
      w.onDidReceiveMessage((m: Message) => this.hear(m)),
      this.kennel.onNews(() => this.tell()),
    ];
    panel.onDidDispose(() => {
      off.forEach((d) => d.dispose());
      this.panel = undefined;
    });
    w.html = makerPage(w.cspSource, (...file) =>
      w.asWebviewUri(vscode.Uri.joinPath(this.root, ...file)).toString(),
    );
  }

  private tell(): void {
    const { dogs, resident, painting } = this.kennel;
    const lives = resident?.id ?? null;
    void this.panel?.webview.postMessage({ dogs, lives, painting: painting ?? null, most: MOST });
  }

  private async hear({ ready, save, remove, copy, face, of }: Message): Promise<void> {
    if (ready) {
      this.tell();
    } else if (face && of) {
      await this.kennel.keepFace(of, face);
    } else if (save) {
      if (await this.kennel.save(save)) {
        await vscode.commands.executeCommand('wanderPets.view.focus', { preserveFocus: true });
      } else {
        void vscode.window.showWarningMessage(
          `Wander Pets: there is only room for ${MOST} dogs. Remove one first.`,
        );
      }
    } else if (copy) {
      await vscode.env.clipboard.writeText(copy);
      vscode.window.setStatusBarMessage('Wander Pets: the share code is copied', 4000);
    } else if (remove) {
      const dog = this.kennel.dogs.find(({ id }) => id === remove);
      const yes = 'Remove';
      const answer =
        dog &&
        (await vscode.window.showWarningMessage(
          `Remove ${dog.name}?`,
          { modal: true, detail: 'The dog is gone for good, unless you keep its share code.' },
          yes,
        ));
      if (answer === yes) await this.kennel.remove(remove);
    }
  }
}
