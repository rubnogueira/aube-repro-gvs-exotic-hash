# aube global-virtual-store + git dependency repro

Minimal reproduction of a bug where, with `enableGlobalVirtualStore: true`, a
**registry package that depends on a git (or remote-tarball) dependency** ends up
with a **dangling sibling symlink** to that dependency. At runtime the git
dependency resolves to `undefined`, so any code reaching into it throws.

Observed with `aube 1.17.1`. `pnpm` installs the same workspace correctly.

## Symptom

```
TypeError: Cannot read properties of undefined (reading 'prototype')
    at .../request-promise-core@1.1.4_request@git+<hash>_.../node_modules/request-promise-core/configure/request2.js:34:48
    at Object.<anonymous> (.../request-promise@4.2.6_request@git+<hash>_.../node_modules/request-promise/lib/rp.js:28:1)
```

`request-promise-core/configure/request2.js` does `require('request').Request.prototype`.
The `request` here is the git fork. Its sibling symlink
(`request-promise-core/node_modules/request`) points at a virtual-store entry
that was never created, so `require('request')` returns `{}` and `.Request` is
`undefined`.

## Ingredients (see `pnpm-workspace.yaml`)

1. `enableGlobalVirtualStore: true` — packages are symlinked out of the shared
   `~/.cache/aube/virtual-store`.
2. `request` resolved from a **git** source (`github:PruvoNet/request#<sha>`),
   which aube treats as a `LocalSource` rather than a registry package.
3. `request-promise` forced (via `packageExtensions`) to depend on that git
   `request` — mirroring how `request-promise-core` consumes `request`.

## Reproduce

```bash
cd repro
aube install
node index.js
```

- **Buggy aube:** `aube install` succeeds but `node index.js` throws the
  `TypeError` above.
- **Fixed aube / pnpm:** `node index.js` prints:
  `OK: request-promise loaded and the git \`request\` dependency resolved correctly`

> Tip: to reproduce against a throwaway store without touching your real cache:
>
> ```bash
> XDG_CACHE_HOME="$(mktemp -d)" XDG_DATA_HOME="$(mktemp -d)" aube install
> ```

## Root cause

Under `enableGlobalVirtualStore`, git / remote-tarball dependencies are pinned to
immutable content and are shared across projects just like registry packages, so
they must live in the shared virtual store. Stock aube:

1. **Skips** git / remote-tarball `LocalSource` packages when populating the
   global virtual store (they were only ever materialized into per-project
   `.aube/`), and
2. Keys a registry dependent's sibling symlink to the git dependency using the
   raw **URL form** (`request@https://.../tar.gz/<sha>`), while the package, when
   it *is* materialized, is keyed under the canonical **git-short form**
   (`request@git+<hash>`).

The two identities never line up, so the dependent's sibling symlink dangles.

The fix (in this fork) materializes globally-shareable `LocalSource` packages
into the shared store and canonicalizes the dependent's sibling `dep_path` to the
same git-short / url form, so the symlink resolves.
