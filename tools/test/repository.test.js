// What falls apart in a repository without anybody noticing: versions, links between pages, the list of changes.
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, it } from 'vitest';

const root = join(import.meta.dirname, '../..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const about = (file) => JSON.parse(read(file));

const { version, workspaces } = about('package.json');
const packages = globSync(
  workspaces.map((folder) => `${folder}/package.json`),
  { cwd: root },
).map(about);

it('has one version for everything', () => {
  const names = packages.map(({ name }) => name);
  for (const { name, version: own, dependencies, devDependencies } of packages) {
    expect(own, name).toBe(version);
    for (const [other, wanted] of Object.entries({ ...dependencies, ...devDependencies })) {
      if (names.includes(other)) expect(wanted, `${other} in ${name}`).toBe(version);
    }
  }
});

it('says what is new in this version', () => {
  expect(read('CHANGELOG.md')).toContain(`\n## ${version}\n`);
});

const pages = globSync(
  ['*.md', '{docs,brand,.github}/**/*.md', '{apps,extensions,packages,tools}/*/*.md'],
  {
    cwd: root,
    exclude: ['**/node_modules/**'],
  },
);

/** The anchors of a page, made from its headings the way GitHub does it. */
const anchors = (text) =>
  [...text.matchAll(/^#+ (.+)$/gm)].map(([, title]) =>
    title
      .toLowerCase()
      .replace(/[^\p{L}\p{N} _-]/gu, '')
      .replaceAll(' ', '-'),
  );

it.each(pages)('has no link in %s that leads nowhere', (page) => {
  const text = read(page).replace(/```[\s\S]*?```/g, '');
  const links = [...text.matchAll(/\]\(([^)\s]+)\)/g)]
    .map(([, link]) => link)
    // those to the repository itself lead to its files, too
    .map((link) => link.replace(/^https:\/\/github\.com\/[^/]+\/[^/]+\/(blob|tree)\/main\//, '/'))
    .filter((link) => !/^[a-z]+:/.test(link));
  for (const link of links) {
    const [path, anchor] = link.split('#');
    const file = path.startsWith('/') ? path.slice(1) : path ? join(dirname(page), path) : page;
    expect(existsSync(join(root, file)), link).toBe(true);
    if (!anchor) continue;
    const target = file.endsWith('.md') ? file : join(file, 'README.md');
    expect(['readme', ...anchors(read(target))], link).toContain(anchor);
  }
});
