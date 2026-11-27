# Technical log

A record of the libraries' changes: a change, its tests, its tooling and setup, the mounts' pins, and fixes to existing behavior. Newest first.

Sources: **Request** = the user asked for it. **Default** = a starting value chosen while building.
Files: by path from the repo root.
Commits: the labels and their logs are in `.githooks/rule-based-commit-logging/labels.yml`, the entry form and the hash rule in `.githooks/rule-based-commit-logging/claude-rule.md`.

---

## 2026-11-27

- `pending` TECHNICAL: **The mounts' pins moved: `generative/` to `a8e8f8a` (seeded randomness export, `noise/`, `paths/`, pattern genes), `audio/` to `8ec2b14` (`music/meter`, `formats/midi-file`, `midi/note-map`);** the libraries this layer builds on next *(Source: Request: plan step 14 of virtual-drummer)* Files: `generative`, `audio`
- `dccc843` TECHNICAL: **performer-libs made with generative-libs' frame: its Makefile targets, devDependencies and `ts-code-checks` pin, its configs, rules, docs tests and commit-logging hook; no library yet;** the third layer, how a musician plays, kept to the same rules as the two below it. *(Source: Request)* Files: `package.json`, `package-lock.json`, `Makefile`, `tsconfig.json`, `knip.json`, `.oxlintrc.json`, `.prettierrc.json`, `.prettierignore`, `.gitignore`, `.claude/settings.json`, `.githooks/`, `CLAUDE.md`, `README.md`, `technical-log.md`, `tools/`, `test/`
- `dccc843` TECHNICAL: **generative-libs mounted as the git submodule `generative/` at `17182e6`, audio-libs as `audio/` at `b193cf8`, their origin/main heads; reached through their entries by relative paths, read-only here;** Node strips no types under `node_modules/`, so not npm packages. *(Source: Request)* Files: `.gitmodules`, `generative`, `audio`
- `dccc843` TECHNICAL: **every check leaves the mounts alone, each told here: Prettier and Oxlint ignore them, Oxlint loads no nested config, Knip takes no entry or project file in them, the class members check and the unit tests take this repo's libraries from `CODE_FOLDERS`;** their own repos check them; no change to `ts-code-checks` needed. The type check still reads the mounted files an import reaches, to know their types. *(Source: Request)* Files: `.prettierignore`, `.oxlintrc.json`, `knip.json`, `Makefile`, `tsconfig.json`
- `dccc843` TECHNICAL: **a mounted library is named in the import rules by its path through its mount, first in the order with an empty row, its entry read as an empty module (`MOUNTS`);** an import of its entry passes, one past it fails; the docs test counts the mounts' files as there for paths. *(Source: Default)* Files: `test/module-rules.js`, `test/unit/module-rules.test.js`, `test/unit/docs-rules.test.js`
- `dccc843` TECHNICAL: **`test/unit/mounts.test.js`: a `Randomness` typed through `generative/randomness/index.ts` hands its draws to `pickFrom()` of `audio/base/util/index.ts`;** proves both mounts resolve, in the type check and in Node. *(Source: Request)* Files: `test/unit/mounts.test.js`, `test/draws-in-turn.ts`
