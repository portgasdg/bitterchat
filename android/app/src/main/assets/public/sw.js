/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-2cc9ff7e'], (function (workbox) { 'use strict';

  importScripts("/sw-push-sync.js");
  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "sw-push-sync.js",
    "revision": "1502211261dc54da8dcb5babb6a9baeb"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "cd537222aa73a791eff2f794613bf126"
  }, {
    "url": "pwa-512x512.png",
    "revision": "0f2d929a95d3a850826211866c66db3b"
  }, {
    "url": "pwa-192x192.png",
    "revision": "26f5ceeb2765993dd9a49d3fd1298a8f"
  }, {
    "url": "index.html",
    "revision": "05c114eb5b2784ace23bb4d199c04f06"
  }, {
    "url": "icon.svg",
    "revision": "66e48304229f170b02e8d22c4b63ddf4"
  }, {
    "url": "favicon.ico",
    "revision": "9910b7760576fcd2049c910d5d763871"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "86443500d29cf0eaabf89769b8d51f6a"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/web-BreRYNm0.js",
    "revision": null
  }, {
    "url": "assets/index-IQ1OyxUS.css",
    "revision": null
  }, {
    "url": "assets/index-DK5Vud12.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "86443500d29cf0eaabf89769b8d51f6a"
  }, {
    "url": "favicon.ico",
    "revision": "9910b7760576fcd2049c910d5d763871"
  }, {
    "url": "icon.svg",
    "revision": "66e48304229f170b02e8d22c4b63ddf4"
  }, {
    "url": "manifest.json",
    "revision": "fef3b90588328dd587aa1f63d5e44ae0"
  }, {
    "url": "pwa-192x192.png",
    "revision": "26f5ceeb2765993dd9a49d3fd1298a8f"
  }, {
    "url": "pwa-512x512.png",
    "revision": "0f2d929a95d3a850826211866c66db3b"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "cd537222aa73a791eff2f794613bf126"
  }, {
    "url": "sw-push-sync.js",
    "revision": "1502211261dc54da8dcb5babb6a9baeb"
  }, {
    "url": "manifest.webmanifest",
    "revision": "8c9603913714680b6cbc4706614f1b12"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/\/api\/.*/i, new workbox.NetworkFirst({
    "cacheName": "puzzle-bus-api-post",
    plugins: [new workbox.BackgroundSyncPlugin("puzzle-bus-sync-queue", {
      maxRetentionTime: 1440
    })]
  }), 'POST');
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
