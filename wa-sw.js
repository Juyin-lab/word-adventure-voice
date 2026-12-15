// Word Adventure V2.9.2 SP-12J2 | 2026-12-15 | private offline assets only
'use strict';
const CACHE='wa-voice-v2.9.2-sp12j2';
const urls=['index.html','vosk.js','model.tar.gz'].map(x=>new URL(x,self.registration.scope).href);
let preparing=null;
async function status(){const c=await caches.open(CACHE);const entries=await Promise.all(urls.map(u=>c.match(u)));return entries.every(r=>r&&r.ok);}
async function prepare(){if(!preparing){preparing=(async()=>{const c=await caches.open(CACHE);await c.addAll(urls.map(u=>new Request(u,{cache:'reload'})));return status();})().finally(()=>{preparing=null;});}return preparing;}
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{const port=e.ports[0];if(!port)return;const type=e.data&&e.data.type;if(type!=='prepare'&&type!=='status')return;e.waitUntil((async()=>{try{port.postMessage({ok:true,complete:await(type==='prepare'?prepare():status())});}catch(err){port.postMessage({ok:false,error:String(err)});}})());});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin!==self.location.origin||e.request.headers.has('range'))return;const root=new URL(self.registration.scope);const key=u.href===root.href?urls[0]:u.href;if(!urls.includes(key))return;e.respondWith((async()=>{try{const c=await caches.open(CACHE);const r=await c.match(key);if(r)return r;}catch(err){}return fetch(e.request);})());});
