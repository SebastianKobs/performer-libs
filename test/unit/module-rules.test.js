// The import rules (test/module-rules.js) held over the libraries; the rules' own cases are ts-code-checks' (its
// tools/module-rules.js), and without it these skip.
// The mounts (generative/, audio/) aren't read: only the entries of the mounted libraries the layout names, as modules with
// nothing in them, so an import of one is held to the rules and the mount's code to its own repo's
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  AUDIO_NODES,
  LIBRARY_LAYOUT,
  MODULE_STATE,
  MOUNTS,
  SHORT_NAMES,
  TEST_FACE,
  THREE_JS,
} from '../module-rules.js';
import { NOT_INSTALLED, whenMissing } from '../optional-checks.js';
import { CODE_FOLDERS, inCodeFolders } from '../libraries.js';

const rules = await import('ts-code-checks/tools/module-rules.js').catch(whenMissing);
const check = (name, run) => test(name, { skip: rules === null && NOT_INSTALLED }, run);
const {
  audioNodeProblems,
  importProblems,
  nameProblems,
  orderProblems,
  packageTestProblems,
  sourcesIn,
  stateProblems,
  testFaceProblems,
  testsIn,
  threeProblems,
  unusedDependencyProblems,
} = rules ?? {};

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const LIBRARIES = rules === null ? null : inCodeFolders(sourcesIn, ROOT);
const LIBRARY_TESTS = rules === null ? null : inCodeFolders(testsIn, ROOT);
// the mounted libraries the layout names, and this repo's own
const MOUNTED = LIBRARY_LAYOUT.order.filter(isMounted);
const OWN = LIBRARY_LAYOUT.order.filter((path) => !isMounted(path));
// what an import may reach: this repo's libraries' files, and each mounted library's entry, read as a module with nothing in it
const REACHABLE = rules === null ? null : new Map([...LIBRARIES, ...MOUNTED.map((path) => [`${path}index.ts`, ''])]);

function isMounted(path) {
  return MOUNTS.some((mount) => path.startsWith(mount));
}

// the test files at the root (test/): those across libraries, the scenarios they run, their helpers; not test/tools/, the tools' own
function rootTests() {
  const files = readdirSync(`${ROOT}test`, { recursive: true, encoding: 'utf8' }).filter(
    (path) => /\.(m?js|ts)$/.test(path) && !path.startsWith('tools/'),
  );
  return new Map(files.map((path) => [`test/${path}`, readFileSync(`${ROOT}test/${path}`, 'utf8')]));
}
// every test read as if the repo were a folder, as a project that mounts the libraries has it
function testsInAFolder() {
  const tests = new Map([...LIBRARY_TESTS, ...rootTests()]);
  return new Map([...tests].map(([path, source]) => [`${TEST_FACE.libraries}${path}`, source]));
}

check(
  'the libraries are those in test/libraries.js, and each library the layout names is a folder with its entry',
  () => {
    const named = new Set(OWN.map((path) => path.split('/')[0]));
    assert.deepEqual([...named].sort(), [...CODE_FOLDERS].sort());
    const entries = OWN.filter((path) => path.endsWith('/') && !LIBRARIES.has(`${path}index.ts`));
    assert.deepEqual(entries, [], 'each library has its index.ts');
  },
);

check(
  'each mounted library the layout names has its entry in its mount, comes before this repo’s and has an empty row',
  () => {
    const unmounted = MOUNTED.filter((path) => !existsSync(`${ROOT}${path}index.ts`));
    assert.deepEqual(unmounted, [], 'its index.ts is in the mount: git submodule update --init --recursive');
    const below = MOUNTED.filter((path) => LIBRARY_LAYOUT.order.indexOf(path) >= MOUNTED.length);
    assert.deepEqual(below, [], 'the mounted libraries come first in the order');
    const rowed = MOUNTED.filter((path) => (LIBRARY_LAYOUT.packages[path] ?? []).length > 0);
    assert.deepEqual(rowed, [], 'what a mounted library uses is its own repo’s rule');
  },
);

check('no library imports three.js', () => {
  assert.deepEqual(threeProblems(LIBRARIES, THREE_JS), []);
});

check('the libraries keep the import rules', () => {
  assert.deepEqual(importProblems(REACHABLE, LIBRARY_LAYOUT), []);
});

check('the libraries name what they use, and only that', () => {
  assert.deepEqual(unusedDependencyProblems(REACHABLE, LIBRARY_TESTS, LIBRARY_LAYOUT), []);
});

check("a library's tests reach only their own library and those it uses", () => {
  assert.deepEqual(packageTestProblems(LIBRARY_TESTS, REACHABLE, LIBRARY_LAYOUT), []);
});

check('the tests reach a library through its entries or a test/ helper, or where the list says', () => {
  assert.deepEqual(testFaceProblems(testsInAFolder(), TEST_FACE), []);
});

check('no library has a module-level name under 3 characters', () => {
  assert.deepEqual(nameProblems(LIBRARIES, SHORT_NAMES), []);
});

check('no library keeps state or does anything as it loads, outside a class, but those listed', () => {
  assert.deepEqual(stateProblems(LIBRARIES, MODULE_STATE), []);
});

check('the libraries keep their order, each helper below its first caller, every function a declaration', () => {
  assert.deepEqual(orderProblems(LIBRARIES, { starters: MODULE_STATE.starters }), []);
});

check('no library makes a Web Audio node', () => {
  assert.deepEqual(audioNodeProblems(LIBRARIES, AUDIO_NODES), []);
});
