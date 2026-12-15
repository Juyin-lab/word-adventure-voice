// Word Adventure V2.9.4 | 2026-12-15
// SP-13C Offline navigation and cache repair
'use strict';

const CACHE = 'wa-voice-v2.9.4-sp13c';
const VERSION = 'V2.9.4';
const ROOT = new URL(self.registration.scope);

const urls = [
    'index.html',
    'vosk.js',
    'model.tar.gz'
].map(x => new URL(x, ROOT).href);

let preparing = null;

async function valid(response, index) {
    if (!response || !response.ok ||
        response.status !== 200) return false;

    if (index === 0) {
        const html = await response.clone().text();
        return html.includes(
            'Voice Engine V2.9.4'
        );
    }

    const blob = await response.clone().blob();

    return blob.size === (
        index === 1 ? 5804767 : 41183547
    );
}

async function status() {
    const cache = await caches.open(CACHE);
    const files = await Promise.all(
        urls.map(async (url, index) => {
            return valid(
                await cache.match(url),
                index
            );
        })
    );

    return {
        version: VERSION,
        cache: CACHE,
        files: files,
        complete: files.every(Boolean)
    };
}

async function prepare() {
    if (!preparing) {
        preparing = (async () => {
            const cache = await caches.open(CACHE);

            for (let i = 0; i < urls.length; i++) {
                const url = urls[i];
                let response = await cache.match(url);

                if (await valid(response, i)) continue;

                if (i > 0) {
                    const previous = await caches.keys();

                    for (const name of previous) {
                        if (!name.startsWith('wa-voice-')) {
                            continue;
                        }

                        const old = await caches.open(name);
                        const item = await old.match(url);

                        if (await valid(item, i)) {
                            response = item;
                            break;
                        }
                    }
                }

                if (!(await valid(response, i))) {
                    response = await fetch(
                        new Request(url, {
                            cache: 'reload'
                        })
                    );
                }

                if (!(await valid(response, i))) {
                    throw Error('Invalid offline file: ' + url);
                }

                await cache.put(url, response);
            }

            return status();

        })().finally(() => {
            preparing = null;
        });
    }

    return preparing;
}

self.addEventListener('install', event => {
    event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener('message', event => {
    const port = event.ports[0];
    if (!port) return;

    const type = event.data && event.data.type;

    if (type !== 'prepare' && type !== 'status') {
        return;
    }

    event.waitUntil((async () => {
        try {
            const result = await (
                type === 'prepare' ?
                prepare() : status()
            );

            port.postMessage(
                Object.assign({ok: true}, result)
            );
        } catch (error) {
            port.postMessage({
                ok: false,
                error: String(error)
            });
        }
    })());
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);

    if (url.origin !== ROOT.origin) return;
    if (!url.pathname.startsWith(ROOT.pathname)) return;
    if (request.headers.has('range')) return;

    url.search = '';
    url.hash = '';

    const page = url.pathname === ROOT.pathname ||
        url.href === urls[0];

    const key = page ? urls[0] : url.href;

    if (!urls.includes(key)) return;

    event.respondWith((async () => {
        const cache = await caches.open(CACHE);

        if (page) {
            try {
                const response = await fetch(
                    new Request(request, {
                        cache: 'no-cache'
                    })
                );

                if (!response.ok) {
                    throw Error('Navigation failed');
                }

                if (await valid(response, 0)) {
                    await cache.put(key, response.clone());
                }

                return response;

            } catch (error) {
                const saved = await cache.match(key);
                if (saved) return saved;
                throw error;
            }
        }

        const saved = await cache.match(key);
        if (saved) return saved;

        return fetch(request);
    })());
});
