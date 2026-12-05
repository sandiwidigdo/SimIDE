// SimIDE type-check support (P147 CLEAN-2). Not loaded by the app; only read by `tsc --checkJs` (tools/typecheck.js).
// The src/*.js files are plain browser scripts sharing one global scope; many modules publish functions as
// window.X and other modules call them as bare X. Those names are generated into simide_globals.d.ts.
interface Window { [key: string]: any; }
declare var module: any;
declare var avr8js: any;
declare var Chart: any;
declare var simideAvr8jsFactory: any; // set by assets/vendor/avr8js (also passed into the emulator worker)
