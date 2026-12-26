// The dogs that somebody has made: which there are, which one lives in the side bar, and their pictures. These are painted
// once for each dog, in the background, by a process that gives way to everything else, see paint/paint.js.
import * as vscode from 'vscode';
import type { HomeMadeDog } from '@wander-pets/engine/own';
import { clean, lookKey } from '@wander-pets/engine/own';
import { type ChildProcess, fork } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

/** face: a small picture of it, as an address with the data in it. */
export type OwnDog = HomeMadeDog & { id: string; name: string; face?: string };
/** Where the pictures of a dog are, without the ending, and those of its puppies if they are painted already. */
interface Pictures {
  id: string;
  file: string;
  pup?: string;
}

export const MOST = 12;
const PAINTER = 2; // raise it when the pictures have to be painted again, because the painter or the page has changed
const PUPS = '-pup';
const DAY = 86_400_000;

const { workspace, window } = vscode;
const settings = () => workspace.getConfiguration('wanderPets');

/** Dogs that look the same share their pictures. */
const nameOf = (dog: OwnDog) =>
  `own-${createHash('sha256')
    .update(`${PAINTER} ${lookKey(dog)}`)
    .digest('hex')
    .slice(0, 12)}`;

/** Sets the dog that lives here, where the person has set the last one. */
const setDog = async (id: string) => {
  const { Global, Workspace } = vscode.ConfigurationTarget;
  const here = settings().inspect('dog')?.workspaceValue !== undefined;
  await settings().update('dog', id, here ? Workspace : Global);
};

export class Kennel implements vscode.Disposable {
  private readonly news = new vscode.EventEmitter<void>();
  /** There is another dog, another one lives here, or the painter is a little further. */
  readonly onNews = this.news.event;
  readonly folder: string;
  private work?: { name: string; dog: OwnDog; pups: boolean; share: number; process: ChildProcess };
  private failed?: string;

  constructor(private readonly ctx: vscode.ExtensionContext) {
    this.folder = path.join(ctx.globalStorageUri.fsPath, 'dogs');
    ctx.globalState.setKeysForSync(['dogs', 'lives']);
  }

  // ---- who there is
  get dogs(): OwnDog[] {
    const kept = this.ctx.globalState.get<Partial<OwnDog>[]>('dogs', []);
    return kept.flatMap((dog) => {
      const { id, name, ...look } = clean(dog) ?? {};
      return id && name ? [{ ...(look as OwnDog), id, name, face: dog.face }] : [];
    });
  }
  /** The home-made dog that lives here, or nothing when it is one of the five. */
  get resident(): OwnDog | undefined {
    if (settings().get('dog') !== 'own') return undefined;
    const { dogs } = this;
    return dogs.find(({ id }) => id === this.ctx.globalState.get('lives')) ?? dogs.at(-1);
  }

  /** Keeps a dog, new or changed, and lets it live here. False if there is no room for one more. */
  async save(made: unknown): Promise<boolean> {
    const dog = clean(made);
    if (!dog) return false;
    const id = dog.id ?? `own-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const { dogs } = this;
    const at = dogs.findIndex((d) => d.id === id);
    if (at < 0 && dogs.length >= MOST) return false;
    const old = dogs[at];
    const face = old && lookKey(old) === lookKey(dog) ? old.face : undefined;
    dogs[at < 0 ? dogs.length : at] = { ...dog, id, name: dog.name!, face };
    await this.ctx.globalState.update('dogs', dogs);
    await this.moveIn(id);
    return true;
  }
  /** The page that makes the dogs also paints their faces, for the list. */
  async keepFace(id: string, face: string): Promise<void> {
    if (!/^data:image\/(webp|png);base64,[\w+/=]+$/.test(face) || face.length > 20_000) return;
    const dogs = this.dogs.map((dog) => (dog.id === id ? { ...dog, face } : dog));
    await this.ctx.globalState.update('dogs', dogs);
    this.news.fire();
  }
  /** Lets one of the five live here, or a home-made dog. */
  async moveIn(id: string): Promise<void> {
    const isOwn = this.dogs.some((dog) => dog.id === id);
    if (isOwn) await this.ctx.globalState.update('lives', id);
    await setDog(isOwn ? 'own' : id);
    this.failed = undefined;
    this.look();
  }
  async remove(id: string): Promise<void> {
    const { resident, dogs } = this;
    const gone = dogs.find((dog) => dog.id === id);
    await this.ctx.globalState.update(
      'dogs',
      dogs.filter((dog) => dog !== gone),
    );
    if (gone && resident?.id === id) await setDog(gone.base);
    this.look();
  }

  // ---- their pictures
  private isPainted(name: string): boolean {
    return existsSync(path.join(this.folder, `${name}.json`));
  }
  /** The pictures of a home-made dog, or nothing while they are not painted. */
  pictures(dog: OwnDog): Pictures | undefined {
    const id = nameOf(dog);
    if (!this.isPainted(id)) return undefined;
    const file = path.join(this.folder, id);
    return { id, file, pup: this.isPainted(id + PUPS) ? file + PUPS : undefined };
  }
  /** How far the painter is with the dog that lives here, from 0 to 1. */
  get painting(): { id: string; share: number; failed?: boolean } | undefined {
    const { work, failed, resident } = this;
    if (!resident || this.pictures(resident)) return undefined;
    if (failed === nameOf(resident)) return { id: resident.id, share: 0, failed: true };
    return { id: resident.id, share: work && !work.pups ? work.share : 0 };
  }

  /** Something may have changed: whatever is missing now for the dog that lives here is painted, first the dog itself, then
   * its puppies. */
  look(): void {
    const dog = this.resident;
    const name = dog && nameOf(dog);
    const pups = !!name && this.isPainted(name);
    const wanted = pups ? name + PUPS : name;
    if (this.work && this.work.name !== wanted) {
      this.work.process.kill();
      this.work = undefined;
    }
    if (!dog || !wanted || this.isPainted(wanted)) void this.tidy().catch(() => {});
    else if (!this.work && this.failed !== wanted) this.paint(wanted, dog, pups);
    this.news.fire();
  }

  private paint(name: string, dog: OwnDog, pups: boolean): void {
    const program = path.join(this.ctx.extensionPath, 'dist', 'paint.js');
    const child = fork(program, [this.folder, name, JSON.stringify(pups ? { puppy: dog } : dog)], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      execArgv: [],
      stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
    });
    const work = (this.work = { name, dog, pups, share: 0, process: child });
    let said = '';
    child.stderr?.on('data', (text: Buffer) => {
      said = (said + text.toString()).slice(-4000);
    });
    child.on('message', ({ done, of }: { done: number; of: number }) => {
      work.share = done / of;
      if (this.work === work) this.news.fire();
    });
    const over = (error?: Error) => {
      if (this.work !== work) return; // it was stopped, because another dog is wanted now
      this.work = undefined;
      if (!this.isPainted(name)) this.fail(name, dog, pups, error?.message ?? said);
      this.look();
    };
    child.on('error', over);
    child.on('exit', () => over());
  }
  private fail(name: string, dog: OwnDog, pups: boolean, why: string): void {
    this.failed = name;
    console.error(`Wander Pets: ${name} could not be painted.`, why);
    if (pups) return; // the puppies of one of the five come instead
    void window
      .showWarningMessage(`Wander Pets: ${dog.name} could not be painted.`, 'Try Again')
      .then((again) => {
        if (!again) return;
        this.failed = undefined;
        this.look();
      });
  }

  /** The pictures of dogs that are gone or look different now are thrown away. Not at once: another window may know more, and
   * somebody who takes a change back finds the dog as it was. */
  private async tidy(): Promise<void> {
    const wanted = new Set(this.dogs.map(nameOf));
    const files = await fs.readdir(this.folder).catch(() => []);
    for (const file of files) {
      const name = /^own-[0-9a-f]+/.exec(file)?.[0];
      if (!name || wanted.has(name)) continue;
      const at = path.join(this.folder, file);
      const { mtimeMs } = await fs.stat(at);
      if (Date.now() - mtimeMs > DAY) await fs.rm(at, { recursive: true, force: true });
    }
  }

  dispose(): void {
    this.work?.process.kill();
    this.work = undefined;
    this.news.dispose();
  }
}
