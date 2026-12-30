// The pages of the extension, as VS Code gets them.
// source: the only place a page may load anything from. address: turns the path of a file of the extension into an address
// for the page.

/** The page in the side bar. What happens on it is in the folder page/. */
export const page = (source: string, address: (...file: string[]) => string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; img-src ${source}; style-src ${source}; script-src ${source}; connect-src ${source}"
    />
    <link rel="stylesheet" href="${address('media', 'dog.css')}" />
    <title>Wander Pets</title>
  </head>
  <body data-dogs="${address('dist', 'dogs')}">
    <div id="scene" role="button" tabindex="0"><canvas id="dog"></canvas></div>
    <div id="pack"></div>
    <div id="aloud" aria-live="assertive"></div>
    <div id="news" aria-live="polite">
      <b></b>
      <p id="text"></p>
      <p id="more"></p>
      <div id="acts">
        <button data-c="fetch">Take me there</button>
        <button data-c="track" class="quiet">Track it down</button>
        <button data-c="changed" class="quiet">What changed</button>
      </div>
    </div>
    <div id="day">
      <button id="diary" data-c="diary" title="Show the diary"></button>
      <button id="bone" data-c="bone" title="One comes with each new day, with each badge and with everything that works again" hidden>
        <span>Give a bone</span><span>Bone</span> <i></i>
      </button>
    </div>
    <script type="module" src="${address('dist', 'page.js')}"></script>
  </body>
</html>`;

/** The page where somebody makes a dog. What happens on it is in the folder maker/. The painter behind it is WebAssembly in
 * a worker, and VS Code only lets a page start workers that it brings itself. */
export const makerPage = (
  source: string,
  address: (...file: string[]) => string,
) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; img-src ${source} data:; style-src ${source}; script-src ${source} 'wasm-unsafe-eval'; worker-src blob:; connect-src ${source}"
    />
    <link rel="stylesheet" href="${address('dist', 'maker.css')}" />
    <title>Make Your Own Dog</title>
  </head>
  <body
    data-assets="${address('dist', 'assets')}"
    data-worker="${address('dist', 'worker.js')}"
    data-fur="${address('dist', 'painter', 'fur.wasm')}"
    data-model="${address('dist', 'painter', 'dog.skn')}"
  >
    <main id="maker"></main>
    <script type="module" src="${address('dist', 'maker.js')}"></script>
  </body>
</html>`;
