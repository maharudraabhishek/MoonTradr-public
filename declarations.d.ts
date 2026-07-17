/**
 * declarations.d.ts — Global TypeScript type declarations for MoonTradr.
 *
 * WHY this file exists:
 * TypeScript only understands .ts and .tsx files natively. When we write
 * `import "./global.css"`, TypeScript panics — it has no idea what a
 * .css file is or what it exports.
 *
 * This declaration tells TypeScript: "any *.css import is valid — treat
 * it as a module that exports nothing". The actual CSS processing is
 * handled by NativeWind's Metro plugin at build time, not TypeScript.
 */
declare module "*.css";