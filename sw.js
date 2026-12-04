// Only handle navigation to the planner. API calls retain their normal behavior.
const home = new URL('./', self.registration.scope);
const index = new URL('index.html', home);
const offlinePage = `<!doctype html>
<html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>HUB · Sem conexão</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #fcf8f3; color: #252231; font: 1rem/1.5 system-ui; }
  main { max-width: 26rem; padding: 2rem; }
  h1 { font: 2.25rem Georgia, serif; } a { color: #633765; }
</style>
<main><h1>HUB sem conexão</h1><p>Conecte-se à internet para abrir seu planejador.</p>
<a href="./">Tentar novamente</a></main></html>`;

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (url.origin !== home.origin || ![home.pathname, index.pathname].includes(url.pathname)) return;
  event.respondWith(fetch(request).catch(() => new Response(offlinePage, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
  })));
});

const reminderPages = {meeting:'#/plan',task:'#/plan',flash:'#/learn?tab=cards'};
self.addEventListener('push', event => {
  const reminder = event.data?.json() || {};
  event.waitUntil(self.registration.showNotification('HUB', {
    body: reminder.body || 'Você tem um lembrete.', tag: reminder.tag,
    data: reminder.category, icon: new URL('icon-192.png', home).href
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(reminderPages[event.notification.data] || '#/home',home);
  event.waitUntil(self.clients.openWindow(target.href));
});
