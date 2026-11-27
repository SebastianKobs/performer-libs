# The performer libraries

How a musician plays, in TypeScript: a player's effectors, their reach and their speed limits, their loudness capped by their speed; which effector plays which note; timing and dynamics; later, players together. The third layer of three, on the other two: generative-libs (draws, searches, variation; free of any medium) and audio-libs (meter, note maps, MIDI files). Each library is a folder: its entry, `index.ts`, its README, its tests in its `test/` folder. A library imports only those its row in the import test names (`test/module-rules.js`), each through its entry. Each comes when a project first needs it, test first.

- [`performer/`](performer/README.md): a player's body, its effectors' reach, speed and moves, and loudness capped by speed.
- [`assignment/`](assignment/README.md): which effector plays each note, the cheapest the body can play.
- [`feel/`](feel/README.md): timing and dynamics off the grid, a shared drift and each voice's own, a ladder of levels and accents.

Reads: `generative/` and `audio/`, the two lower layers, mounted here as git submodules. A library reaches a mounted one through its entry by a relative path inside this tree, as `test/draws-in-turn.ts` reaches `generative/randomness/index.ts`. They're mounted, not installed: Node strips no types under `node_modules/`, so a library's TypeScript must sit in the tree. Of them, `performer/` reads `audio/base/util`, for a curve read between its points; `assignment/` reads `performer/`, `generative/paths` for its search and `audio/music/meter` for beats in ms; `feel/` reads `performer/`, `generative/randomness` and `generative/noise` for its draws and drift, and `audio/music/meter`.

## The mounts

- **generative-libs at `generative/`, audio-libs at `audio/`** (`.gitmodules`), each pinned to a commit of its own repo.
- **Read-only here.** A change to a mounted library is made, tested and committed in its own repo, then pushed; here its pin moves, `git submodule update --remote generative`, and the new pin is committed with its log entry.
- **Plain TypeScript only.** Every `index.ts` of `audio/` runs as it is; its `content.ts` files hold templates as YAML, which need audio-libs' YAML hooks and the `yaml` package, so the import test offers a mounted library's `index.ts` alone.

## Using them

Mount this repo in a project with its mounts inside it, so each library exists once:

```
git submodule add git@github.com:SebastianKobs/performer-libs.git performer-libs
git submodule update --init --recursive
```

The project imports a library through its entry, and a lower layer's library through this repo's mounts, not a second copy. The TypeScript runs as it is: Node strips the types, and a bundler such as Vite reads it.

- **Draws handed in.** A rule that varies takes a `Randomness` (`generative/randomness/index.ts`), so the same seed plays the same way.
- **Time is the caller's.** A rule that runs in time is advanced by its caller, to a beat or a step, and keeps no past.
- **Mounted in a project.** Changes are made and committed in the mount: once per clone, `git config core.hooksPath .githooks` there, so a labeled commit's hash is filled into `technical-log.md`; no `npm install` there: Node and npx find the tools in the project's `node_modules/`, so the project installs each package `package.json` names, at its version. `make test-unit` runs before each commit. The project then moves its pin to the new commit.

Alone, a clone takes `git submodule update --init --recursive`, `npm install` and `git config core.hooksPath .githooks`.

## How they're tested

`make test-unit` runs the type check, the format check, the linter, Knip, the class members check and the clone finder, then every library's tests (`<library>/test/`) and those across libraries (`test/unit/`) in Node, their memory capped. The checks come from `ts-code-checks`, an optional dependency: without it they're skipped. The docs are held by `test/unit/docs-rules.test.js`: every path exists, each README's face is its library's exports and its `Depends on:` line its row in `test/module-rules.js`, American spelling.

The mounts are checked in their own repos, and here each check leaves them alone:

| Check | The mounts |
|---|---|
| Type check | Reads only the mounted files an import reaches, to know their types; `tsconfig.json` includes this repo's folders alone |
| Prettier | Not read (`.prettierignore`) |
| Oxlint | Not read (`.oxlintrc.json`), their own configs not loaded (`--disable-nested-config`, `Makefile`) |
| Knip | Neither entries nor project files (`knip.json`) |
| Clone finder, module rules | Read only the folders `test/libraries.js` lists; a mounted library's entry stands in, empty, where the layout names it |
| Class members | Checks this repo's libraries alone (`Makefile`); a mounted entry's classes count as a face |
| File names, docs rules | Read what git tracks here, and a mount is one entry to it; a doc may name a mounted file's path |

`test/unit/mounts.test.js` proves the mounts resolve: generative-libs' `Randomness` hands its draws to audio-libs' `pickFrom()`. It fails where the submodules aren't checked out.
