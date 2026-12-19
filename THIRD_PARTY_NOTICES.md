# Third-Party Notices

FinishOps is licensed under the MIT License (see [LICENSE](LICENSE) and [NOTICE](NOTICE)).
It depends on third-party open-source packages whose licenses and copyrights remain with
their respective authors. This file records the production dependency inventory and the
attribution required for the non-permissive / attribution-required components at the
v1.1.0 release candidate.

Inventory basis: installed production dependency tree (`npm ls --omit=dev --all --parseable`),
49 packages on the Windows x64 release environment. Optional packages for other platforms
may be installed by `npm ci` on other operating systems; their own package `LICENSE` files
apply.

## Attribution-required components

### sharp / libvips — Apache-2.0 and LGPL-3.0-or-later

- `sharp@0.35.6` — Apache-2.0 — <https://github.com/lovell/sharp>
- `@img/sharp-win32-x64@0.35.6` — `Apache-2.0 AND LGPL-3.0-or-later` — prebuilt native
  libvips/sharp binary for Windows x64
- `@img/sharp-wasm32@0.35.6` — `Apache-2.0 AND LGPL-3.0-or-later AND MIT` — WebAssembly
  variant

The `@img/sharp-*` packages are optional, dynamically loaded binaries used by `sharp` for
image processing. FinishOps does not modify libvips or the sharp packages. When
redistributing binary artifacts, keep these notices and the license texts:

- [docs/licenses/sharp-LICENSE.txt](docs/licenses/sharp-LICENSE.txt) (Apache-2.0 / LGPL-3.0-or-later text shipped with `@img/sharp-win32-x64`)
- [docs/licenses/sharp-wasm-LICENSE.txt](docs/licenses/sharp-wasm-LICENSE.txt)
- The corresponding `LICENSE` files inside the installed `@img/sharp-*` package directories
  in `node_modules`, and the libvips source/notice availability terms of LGPL-3.0-or-later.

### caniuse-lite — CC-BY-4.0

- `caniuse-lite@1.0.30001806` — CC-BY-4.0 — <https://github.com/browserslist/caniuse-lite>
  (browser compatibility data consumed by browserslist through the build toolchain).

Attribution: © caniuse.com contributors / browserslist contributors. License text:
[docs/licenses/caniuse-lite-LICENSE.txt](docs/licenses/caniuse-lite-LICENSE.txt).

## Production dependency licenses (49 packages)

| License | Packages |
| --- | --- |
| MIT (34) | `@emnapi/core@1.10.0`, `@emnapi/runtime@1.11.3`, `@emnapi/wasi-threads@1.2.1`, `@img/colour@1.1.0`, `@napi-rs/wasm-runtime@1.2.2`, `@next/env@16.5.1`, `@next/safe-image-optimization@0.0.5`, `@next/safe-image-optimization-win32-x64-msvc@0.0.5`, `@next/swc-win32-x64-msvc@16.5.1`, `@tybys/wasm-util@0.10.3`, `@types/node@22.19.15`, `@types/pg@8.18.0`, `client-only@0.0.1`, `nanoid@3.3.20`, `next@16.5.1`, `pg@8.20.0`, `pg-cloudflare@1.4.0`, `pg-connection-string@2.14.0`, `pg-pool@3.14.0`, `pg-protocol@1.15.0`, `pg-types@2.2.0`, `pgpass@1.0.5`, `postcss@8.5.23`, `postgres-array@2.0.0`, `postgres-bytea@1.0.1`, `postgres-date@1.0.7`, `postgres-interval@1.2.0`, `react@19.2.6`, `react-dom@19.2.6`, `scheduler@0.27.0`, `stripe@23.3.0`, `styled-jsx@5.1.6`, `undici-types@6.21.0`, `xtend@4.0.2` |
| Apache-2.0 (5) | `@swc/helpers@0.5.24`, `baseline-browser-mapping@2.11.10`, `detect-libc@2.1.2`, `drizzle-orm@0.45.2`, `sharp@0.35.6` |
| ISC (4) | `pg-int8@1.0.1`, `picocolors@1.1.1`, `semver@7.8.6`, `split2@4.2.0` |
| Apache-2.0 AND LGPL-3.0-or-later (1) | `@img/sharp-win32-x64@0.35.6` |
| Apache-2.0 AND LGPL-3.0-or-later AND MIT (1) | `@img/sharp-wasm32@0.35.6` |
| CC-BY-4.0 (1) | `caniuse-lite@1.0.30001806` |
| BSD-2-Clause (1) | `dotenv@17.3.1` |
| BSD-3-Clause (1) | `source-map-js@1.3.0` |
| 0BSD (1) | `tslib@2.8.1` |

All other packages above are permissively licensed (MIT / Apache-2.0 / ISC / BSD / 0BSD);
their full license texts are shipped in their respective package directories under
`node_modules` and should be preserved in redistributed images/archives. This notice is
engineering documentation, not legal advice; re-check the installed tree after dependency
updates.
