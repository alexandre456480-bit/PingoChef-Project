// External requests must follow the page's CSP. The Angular worker has a
// narrower connect-src, which would block valid cross-origin <img> requests.
self.addEventListener('fetch', event => {
  if (new URL(event.request.url).origin !== self.location.origin) {
    event.stopImmediatePropagation();
  }
});

importScripts('/ngsw-worker.js');
