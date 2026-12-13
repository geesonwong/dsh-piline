/* Minimal ambient environment for typechecking the host half without pulling
   full @types/node into the build. The runtime contract (DatabaseSync, etc.)
   stays untyped-any for now; tightening is incremental. */
declare const process: any;
declare const Buffer: any;
/** Injected at build time from package.json (scripts/build.mjs `define`). */
declare const __PLUGIN_VERSION__: string;
declare module 'node:fs';
declare module 'node:path';
declare module 'node:os';
declare module 'node:sqlite';
declare module 'node:crypto';
declare module 'node:url';
declare module 'node:child_process';
