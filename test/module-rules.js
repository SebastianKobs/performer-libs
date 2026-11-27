// ---------- the import rules' data for the libraries: their layout and lists, read by the import test (test/unit/module-rules.test.js) ----------
// The engine that applies them is ts-code-checks' tools/module-rules.js; only the data is the libraries'.
// Paths are from this repo's root: a project that mounts the libraries in a folder prefixes them.

// The mounts, git submodules: generative-libs at generative/, audio-libs at audio/. Read-only here: their code is checked, and
// changed, in their own repos. A mounted library this repo's libraries use is named by its path through its mount
// ('generative/randomness/', 'audio/base/util/'): first in the order, above this repo's libraries, and in packages with an empty
// row, what it uses being its own repo's rule. The import test reads only its entry, its index.ts, as a module with nothing in it:
// an import of it passes as any library's entry does, an import past it finds nothing there and fails.
export const MOUNTS = Object.freeze(['generative/', 'audio/']);

// The libraries in their import order, the one place it's kept.
// A folder is a library, its entry its index.ts; another library is reached only through its entry, and inside one there are no
// faces. A crossing the order or the table doesn't allow fails at once.
// Each library's row is what it uses: the mounted libraries first, each with an empty row, then this repo's.
export const LIBRARY_LAYOUT = Object.freeze({
  order: [
    'generative/randomness/',
    'generative/noise/',
    'generative/paths/',
    'audio/base/util/',
    'audio/music/meter/',
    'performer/',
    'assignment/',
    'feel/',
  ],
  libraries: [],
  packages: {
    'generative/randomness/': [],
    'generative/noise/': [],
    'generative/paths/': [],
    'audio/base/util/': [],
    'audio/music/meter/': [],
    'performer/': ['audio/base/util/'],
    // generative/randomness/ for its tests' seeded draws alone: a mounted test helper can't be reached from here
    'assignment/': ['performer/', 'generative/paths/', 'audio/music/meter/', 'generative/randomness/'],
    'feel/': ['performer/', 'generative/randomness/', 'generative/noise/', 'audio/music/meter/'],
  },
});
// the short names a module may have: none, the libraries' domain has no short words of its own yet
export const SHORT_NAMES = Object.freeze({ allowed: [] });
// module state: no module keeps state or acts as it loads outside a class, so every library can be made more than once.
// A list that only shrinks: none today
export const MODULE_STATE = Object.freeze({ starters: [], exceptions: {} });
// Web Audio's nodes: no library makes one; how a player plays is data, a sound is audio-libs' builder's
export const AUDIO_NODES = Object.freeze({ makers: [] });
// A test reaches a library through its entry or a helper in a test/ folder, its own library included, a mounted one too.
// Listed by test, each with the files it still reaches past the face: a list that only shrinks.
// The tests are read as if the repo's root were a folder, performer-libs/, as a project that mounts the libraries has them.
export const TEST_FACE = Object.freeze({
  libraries: 'performer-libs/',
  exceptions: {},
});
// three.js: no library imports it
export const THREE_JS = Object.freeze({ allowed: [] });
