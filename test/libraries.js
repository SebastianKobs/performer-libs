// ---------- the libraries, and their files read as the checks read them ----------
// ts-code-checks' sourcesIn() and testsIn() read one folder, and here the libraries sit beside the tests, the tools, the mounts
// and node_modules: each library is read alone, its files named by their paths from the root.
import { join } from 'node:path';

// the folders holding code, each a library at the root (README.md); the import rules' layout (test/module-rules.js) holds every one.
// Never a mount's folder (generative/, audio/): their code is checked in their own repos
export const CODE_FOLDERS = Object.freeze(['assignment', 'feel', 'performer']);

// the files the reader finds in each folder, by path from the root → text; the reader is sourcesIn() or testsIn()
export function inCodeFolders(read, root) {
  return new Map(
    CODE_FOLDERS.flatMap((folder) => [...read(join(root, folder))].map(([path, text]) => [`${folder}/${path}`, text])),
  );
}
