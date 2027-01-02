/* sw.js – aplikasi tetap terbuka tanpa internet. Hanya kerangka aplikasi yang disimpan di sini;
   isi silsilah ada di IndexedDB setelah masuk, dan panggilan ke server tidak pernah disimpan. */
const C = 'silsilah-5.2-e68a47e0', A = ['./', 'index.html', 'tambahan.js', 'config.js', 'font.woff2', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'lencana.png'];
self.addEventListener('install', e => e.waitUntil(Promise.all([caches.open(C), caches.match('inggris.js', { ignoreSearch: true })]).then(([c, en]) => Promise.all(A.concat(en ? ['inggris.js'] : []).map(u => fetch(u, { cache: 'reload' }).then(r => { if (!r.ok) throw new Error(u); return c.put(u, r); })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('silsilah-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
/* Foto dari menu Bagikan Android: disimpan dulu di perangkat (kv 'bagi'), lalu aplikasi dibuka dan mengambilnya. Tidak ada yang dikirim ke luar di sini. */
const titip = isi => new Promise((ok, no) => {
  const r = indexedDB.open('silsilah', 1); r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('foto'); }; r.onerror = () => no(r.error);
  r.onsuccess = () => { const d = r.result, t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(isi, 'bagi'); t.oncomplete = () => { d.close(); ok(); }; t.onabort = t.onerror = () => { d.close(); no(t.error); }; };
});
const terima = async q => { try { const f = (await q.formData()).getAll('foto').filter(x => x && x.size); if (!f.length) throw new Error('tidak ada foto'); await titip({ w: Date.now(), n: f.length, f: f.slice(0, 10) }); return Response.redirect('./#bagikan', 303); } catch (x) { console.warn('Silsilah:', x && x.message || x); return Response.redirect('./#bagikan-gagal', 303); } };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (/\/(ucapan|data|privasi|syarat|hapus-akun)(-en)?(\.\w+|-ikon\.png)?$/.test(u.pathname)) return;   // halaman ucapan dan tautan nama selalu dari internet
  if (e.request.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/bagikan')) return e.respondWith(terima(e.request)); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(C).then(c => c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(x => { if (x.ok && u.pathname.endsWith('/inggris.js')) c.put('inggris.js', x.clone()).catch(y => console.warn('Silsilah:', y && y.message)); return x; }))));   // inggris.js hanya disimpan bila pernah dipakai
});
/* ---------- notifikasi ----------
   Pesan pushnya kosong. Isinya ditanyakan ke server memakai tanda masuk di perangkat ini; bila tidak ada internet, ulang tahun dibaca dari data di perangkat.
   kv 'notif' = { api, zona (hanya versi umum), saya, sapa: { id: 'Paklik Joko' } }, ditulis aplikasi.
   Versi umum: simpanan bersama 'silsilah' memuat kv 'akun' = { api, sesi, pohon: [{no, judul}] }, dan setiap pohon punya simpanan sendiri; kabarnya ditanyakan per pohon. */
const kvDi = (nama, cara, f) => new Promise((ok, no) => { const r = indexedDB.open(nama, 1); r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('foto'); }; r.onerror = () => no(r.error); r.onsuccess = () => { const d = r.result, t = d.transaction('kv', cara), q = f(t.objectStore('kv')); t.oncomplete = () => { d.close(); ok(q && q.result); }; t.onabort = t.onerror = () => { d.close(); no(t.error); }; }; });
const kv = (cara, f) => kvDi('silsilah', cara, f);
const hariUltah = (S, zona) => { const j = { WIB: 7, WITA: 8, WIT: 9 }[zona], k = j ? new Date(Date.now() + (j * 60 + new Date().getTimezoneOffset()) * 6e4) : new Date(), th = k.getFullYear(), kabisat = new Date(th, 2, 0).getDate() === 29, r = []; for (const id in S && S.orang || {}) { const o = S.orang[id], m = /^(?:\d{4}|-)-(\d\d)-(\d\d)$/.exec(o.lahir && o.lahir.t || ''); if (m && !o.wafat && !['kira', 'sebelum', 'sesudah', 'antara'].includes(o.lahir.k) && +m[1] === k.getMonth() + 1 && (+m[1] === 2 && +m[2] === 29 && !kabisat ? 28 : +m[2]) === k.getDate()) r.push({ id, nama: o.nama || 'Tanpa nama' }); } return r; };
/** bahasa perangkat ini (v5.2): kv 'bahasa' di simpanan bersama, ditulis aplikasi. Kosong = Indonesia. */
let EN = false; const aturBahasa = async () => { EN = await kv('readonly', s => s.get('bahasa')).catch(() => null) === 'en'; }, B = (id, en) => EN ? en : id;
const acara = x => { if (!EN) return x; const m = /^(Haul|Peringatan wafat)(?: ke-(\d+))?/.exec(x), h = /\(hari ke-(\d+)\)$/.exec(x); return m ? (m[1] === 'Haul' ? 'Haul (death anniversary)' : 'Death anniversary') + (m[2] ? ', year ' + m[2] : '') : h ? x.slice(0, h.index) + 'memorial prayer (day ' + h[1] + ')' : x; };
async function datang() {
  await aturBahasa();
  const A = await kv('readonly', s => s.get('akun')).catch(() => null); if (!A) return datangPohon('silsilah', null, null, true);
  if (!A.sesi || !(A.pohon || []).length) return masukLagi(); let n = 0; for (const p of A.pohon) n += await datangPohon('silsilah-' + p.no, p, A, false, A.pohon.length > 1);
  if (!n) await self.registration.showNotification(B('Silsilah Keluarga', 'Family Tree'), { body: B('Ada kabar baru. Ketuk untuk membukanya.', 'There is news. Tap to open it.'), tag: 'kabar', icon: 'icon-192.png', badge: 'lencana.png', lang: B('id', 'en'), data: { buka: '#pengingat' } });
}
/** perangkat ini sudah keluar: tidak ada nama keluarga yang boleh muncul lagi */
const masukLagi = () => self.registration.showNotification(B('Silsilah Keluarga', 'Family Tree'), { body: B('Anda sudah keluar di perangkat ini. Ketuk untuk masuk lagi.', 'You are signed out on this device. Tap to sign in again.'), tag: 'kabar', icon: 'icon-192.png', badge: 'lencana.png', lang: B('id', 'en'), data: { buka: '#pohon' } });
/** satu pohon. P = {no, judul} di versi umum. wajib = tampilkan sesuatu walau tidak ada kabar. Mengembalikan jumlah notifikasinya. */
async function datangPohon(simpanan, P, A, wajib, sebutPohon) {
  const kv = (cara, f) => kvDi(simpanan, cara, f), baca = k => kv('readonly', s => s.get(k)).catch(() => null), n = await baca('notif') || {}, isi = await baca('isi') || {}; let h = null; if (P && !isi.tanda) return 0; let banyak = 0;
  try { const l = await self.registration.pushManager.getSubscription(), c = new AbortController(), t = setTimeout(() => c.abort(), 12000); const api = A ? A.api : n.api; if (api && isi.tanda && l) { const r = await fetch(api, { method: 'POST', body: JSON.stringify({ ...(P ? { pohon: P.no, sesi: A.sesi } : { tanda: isi.tanda }), a: 'kabar', alamat: l.endpoint }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: c.signal }).then(x => x.json()); if (r.ok) h = r; else if (P && (r.kode === 'sesi' || r.kode === 'masuk')) { clearTimeout(t); return 0; } } clearTimeout(t); } catch (x) { console.warn('Silsilah:', x && x.message || x); }
  const hari = new Date().toDateString(), J = h ? h.jenis : [], tampil = (judul, teks, tag, buka, tombol) => (banyak++, self.registration.showNotification(judul, { body: teks + (sebutPohon ? ' (' + P.judul + ')' : ''), tag: P ? P.no + tag : tag, renotify: true, icon: 'icon-192.png', badge: 'lencana.png', lang: B('id', 'en'), data: { buka: P ? '#' + P.no + '/' + buka.slice(1) : buka }, ...(tombol ? { actions: [{ action: 'ucapan', title: tombol }] } : {}) })); let ada = false;
  const U = h && J.includes('ultah') ? h.ultah : !J.length && await baca('ultahTampil') !== hari ? hariUltah(isi.S, n.zona) : [];
  const W = h && J.includes('ultah') && h.haul || [];
  if (W.length) { ada = true; const nm = x => (n.sapa || {})[x.id] || x.nama; if (W.length === 1) await tampil(nm(W[0]) + ': ' + acara(W[0].acara), B('Hari ini. Ketuk untuk melihat pengingat.', 'Today. Tap to see reminders.'), 'haul', '#pengingat'); else await tampil(W.length + B(' peringatan wafat hari ini', ' memorial days today'), W.map(nm).join(', '), 'haul', '#pengingat'); }
  if (U.length) {
    ada = true; await kv('readwrite', s => s.put(hari, 'ultahTampil')).catch(() => null); const nm = x => (n.sapa || {})[x.id] || x.nama, L = U.filter(x => x.id !== n.saya);
    if (L.length < U.length) await tampil(B('Selamat ulang tahun!', 'Happy birthday!'), B('Hari ini hari Anda. Keluarga besar ikut senang.', 'Today is your day. Your whole family is happy for you.'), 'saya', '#pengingat');
    if (L.length === 1) await tampil(B(nm(L[0]) + ' ulang tahun hari ini', 'It’s ' + nm(L[0]) + '’s birthday today'), B('Ketuk untuk mengirim ucapan.', 'Tap to send a greeting.'), 'ultah', '#ucapan=' + L[0].id, B('Kirim ucapan', 'Send greeting')); else if (L.length) await tampil(L.length + B(' orang ulang tahun hari ini', ' people have birthdays today'), L.map(nm).join(', '), 'ultah', '#pengingat', B('Kirim ucapan', 'Send greeting'));
  }
  if (J.includes('usul') && h.usul) { ada = true; await tampil(h.usul + B(' usulan menunggu persetujuan', h.usul === 1 ? ' suggestion waiting for approval' : ' suggestions waiting for approval'), B('Ketuk untuk memeriksanya.', 'Tap to review.'), 'usul', '#usulan'); }
  if (J.includes('minta') && h.minta) { ada = true; await tampil(h.minta + B(' permintaan akses', h.minta === 1 ? ' access request' : ' access requests'), B('Ketuk untuk melihat siapa yang meminta.', 'Tap to see who is asking.'), 'minta', '#akses'); }
  if (J.includes('buka')) { ada = true; await tampil(B('Nama terbuka lewat tebakan', 'A name was opened by guessing'), B('Penerima tautan menebak satu nama dengan benar. Ketuk untuk melihatnya.', 'A link recipient guessed a name correctly. Tap to see it.'), 'buka', '#akses'); }
  if (J.includes('admin')) { ada = true; await tampil(B('Anda sekarang admin cabang', 'You are now a branch admin'), B('Usulan di wilayah Anda bisa Anda putuskan. Ketuk untuk melihatnya.', 'You can decide on suggestions in your area. Tap to see them.'), 'admin', '#usulan'); }
  if (J.includes('putus')) { ada = true; await tampil(B('Isian Anda sudah diperiksa', 'Your entry has been reviewed'), B('Ketuk untuk melihat hasilnya.', 'Tap to see the result.'), 'putus', '#usulan'); }
  if (J.includes('cabang')) { ada = true; await tampil(B('Cabang keluarga terbuka untuk Anda', 'A family branch is open to you'), B('Ketuk untuk melihatnya di pohon.', 'Tap to see it in the tree.'), 'cabang', '#pohon'); }
  if (J.includes('jawab')) { ada = true; await tampil(B('Permintaan Anda sudah dijawab', 'Your request has been answered'), B('Ketuk untuk membuka silsilah.', 'Tap to open the family tree.'), 'jawab', '#pohon'); }
  if (J.includes('cari')) { ada = true; await tampil(B('Kabar dari Cari keluarga', 'News from Find family'), B('Ada permintaan atau jawaban baru. Ketuk untuk membukanya.', 'There is a new request or answer. Tap to open it.'), 'cari', '#setelan'); }
  if (J.includes('contoh')) { ada = true; await tampil(B('Notifikasi sudah menyala', 'Notifications are on'), B('Nanti di sini muncul nama yang berulang tahun.', 'Names of people with birthdays will appear here.'), 'contoh', '#pengingat'); }
  if (!ada && wajib) await tampil(B('Silsilah Keluarga', 'Family Tree'), B('Ada kabar baru. Ketuk untuk membukanya.', 'There is news. Tap to open it.'), 'kabar', '#pengingat'); return banyak;
}
self.addEventListener('push', e => e.waitUntil(datang()));
self.addEventListener('notificationclick', e => { e.notification.close(); const b = (e.notification.data || {}).buka || '#pengingat'; e.waitUntil(self.clients.matchAll({ type: 'window' }).then(L => { const c = L.find(x => !/\/(ucapan|data)(\.html)?(#|$)/.test(x.url)); if (!c) return self.clients.openWindow('./' + b); c.postMessage({ buka: b }); return c.focus(); })); });
