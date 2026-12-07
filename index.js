/** Package-root entry shim: some loader paths resolve a package root to
    `index.js` instead of `exports['.']`. The real Host entry is the build
    output in `lib/`. */
export { inject, apply } from './lib/index.js';
