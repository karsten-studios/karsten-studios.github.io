const AUTH = (() => {
  const enc = new TextEncoder(), un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), PRE = 'karsten-studio:';
  const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(PRE + s)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
  const derive = async (pw, salt, n) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: un(salt), iterations: n }, await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const dec = (key, iv, data, aad) => crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(PRE + aad) }, key, data);
  const open = async (kek, id, e) => { const o = JSON.parse(new TextDecoder().decode(await dec(kek, un(e.iv), un(e.box), 'user:' + id))); return { name: o.name, user: o.user, key: await crypto.subtle.importKey('raw', un(o.key), 'AES-GCM', false, ['decrypt']) }; };
  const db = () => new Promise((ok, no) => { const r = indexedDB.open('karsten-login', 1); r.onupgradeneeded = () => r.result.createObjectStore('me'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const run = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('me', mode), q = fn(t.objectStore('me')); t.oncomplete = () => { d.close(); ok(q.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }); };
  const accounts = async () => (await fetch('accounts.json', { cache: 'no-store' })).json();
  const session = async () => { const me = await get(); if (!me) return null; const e = (await accounts()).users[me.id]; if (!e) return null; try { return await open(me.kek, me.id, e); } catch (x) { return null; } };
  const show = async page => { let s = await session(), t; if (!s) return false; const file = async () => { const b = new Uint8Array(await (await fetch('data/' + page + '.bin', { cache: 'no-cache' })).arrayBuffer()); return JSON.parse(new TextDecoder().decode(await dec(s.key, b.slice(0, 12), b.slice(12), 'file:' + page))); };
    try { t = await file(); } catch (e) { s = await session(); if (!s) return false; t = await file(); }
    window.KNAME = s.name; window.KUSER = s.user; window.KINV = t.inv; window.KSHOW = t.show; window.KSEED = t.seed; window.KFEAT = t.feat; window.KIMG = t.img; document.open(); document.write(t.html); document.close(); return true; };
  const get = () => run('readonly', s => s.get('me'));
  return { accounts, session, show, hash, derive, dec, open, get, set: v => run('readwrite', s => s.put(v, 'me')), del: () => run('readwrite', s => s.delete('me')) };
})();
