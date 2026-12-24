// Tauri doesn't have a Node.js server to do proper SSR
// so we use adapter-static with a fallback to index.html to put the site in SPA mode
// See: https://svelte.dev/docs/kit/single-page-apps
// See: https://v2.tauri.app/start/frontend/sveltekit/ for more info
import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import process from "node:process";

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({
      fallback: "index.html",
    }),
    // The web version may live in a folder of a site, such as /dante (DANTE_BASE=/dante).
    paths: { base: process.env.DANTE_BASE ?? "" },
    // The version names the cache of the web version and SvelteKit's global in index.html.
    // Builds without one get the time, kept in the environment: the page is rendered in a
    // child process that reads this file again, and a second Date.now() would name another
    // global than the one the scripts look for, leaving Dante blank (0.1.43).
    version: { name: (process.env.DANTE_VERSION ||= `0.0.${Date.now()}`) },
    // What the page may load and run, in the app and in the web version: its own scripts and
    // nothing written into the page, so that a note, a web page shown inside Dante or an
    // image's address cannot run code. Styles may be inline (the editor and the settings set
    // them), images and downloads may come from the web, as notes can point to them. Google's
    // sign-in for the sync with Drive (web version) loads its script, styles and frame.
    csp: {
      mode: "hash",
      directives: {
        "default-src": ["self"],
        "script-src": ["self", "https://accounts.google.com/gsi/client"],
        "style-src": ["self", "unsafe-inline", "https://accounts.google.com/gsi/style"],
        "img-src": ["self", "blob:", "data:", "https:", "http:"],
        "font-src": ["self", "data:"],
        "media-src": ["self", "blob:", "data:"],
        "connect-src": ["self", "https:", "ipc:", "http://ipc.localhost"],
        "frame-src": ["self", "blob:", "data:", "https://accounts.google.com/gsi/"],
        "worker-src": ["self", "blob:"],
        "object-src": ["none"],
        "base-uri": ["self"],
        "form-action": ["self"],
      },
    },
    // Only the web version registers its service worker (src/lib/web.ts); the app has none.
    serviceWorker: { register: false },
  },
};

export default config;
