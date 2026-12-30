/* 學生資料：全部存在這台裝置的 IndexedDB，不會傳到任何伺服器。
   students：每位學生一筆（獨立識別碼）；files：圖片與影片，以 sid 對應學生。 */
const Store = (() => {
  const NAME = 'my-beautiful-life', VER = 1;
  let db = null, mem = null;
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const open = () => new Promise(res => {
    const useMem = () => { mem = { students: new Map(), files: new Map() }; res(false); };
    try {
      const r = indexedDB.open(NAME, VER);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('students', { keyPath: 'id' });
        d.createObjectStore('files', { keyPath: 'id' }).createIndex('sid', 'sid');
      };
      r.onsuccess = () => { db = r.result; db.onversionchange = () => db.close(); res(true); };
      r.onerror = useMem;
    } catch (e) { useMem(); }
  });
  const tx = (stores, mode, fn) => new Promise((res, rej) => {
    const t = db.transaction(stores, mode); let out;
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort'));
    fn(t, v => { out = v; });
  });
  const all = s => mem ? Promise.resolve([...mem[s].values()]) : tx([s], 'readonly', (t, ok) => { const r = t.objectStore(s).getAll(); r.onsuccess = () => ok(r.result); });
  const get = (s, id) => mem ? Promise.resolve(mem[s].get(id)) : tx([s], 'readonly', (t, ok) => { const r = t.objectStore(s).get(id); r.onsuccess = () => ok(r.result); });
  const put = (s, v) => mem ? (mem[s].set(v.id, v), Promise.resolve()) : tx([s], 'readwrite', t => { t.objectStore(s).put(v); });
  const filesOf = async sid => mem ? [...mem.files.values()].filter(f => f.sid === sid)
    : tx(['files'], 'readonly', (t, ok) => { const r = t.objectStore('files').index('sid').getAll(sid); r.onsuccess = () => ok(r.result); });
  /* 只寫入有改變的欄位，兩個分頁同時開著也不會互相蓋掉整份紀錄 */
  const patch = (id, changes, meta) => {
    const apply = s => { Object.assign(s.data, changes); if (meta) Object.assign(s, meta); s.updated = Date.now(); return s; };
    if (mem) { apply(mem.students.get(id)); return Promise.resolve(); }
    return tx(['students'], 'readwrite', t => {
      const o = t.objectStore('students'), r = o.get(id);
      r.onsuccess = () => { if (r.result) o.put(apply(r.result)); else t.abort(); };
    });
  };
  const delFile = id => mem ? (mem.files.delete(id), Promise.resolve()) : tx(['files'], 'readwrite', t => { t.objectStore('files').delete(id); });
  const delStudent = async id => {
    const fs = await filesOf(id);
    if (mem) { fs.forEach(f => mem.files.delete(f.id)); mem.students.delete(id); return; }
    return tx(['students', 'files'], 'readwrite', t => { fs.forEach(f => t.objectStore('files').delete(f.id)); t.objectStore('students').delete(id); });
  };
  /* 還原：學生與所有檔案在同一個交易裡寫入，中途失敗就全部不寫 */
  const restore = async (student, files) => {
    const old = await filesOf(student.id);
    if (mem) { old.forEach(f => mem.files.delete(f.id)); mem.students.set(student.id, student); files.forEach(f => mem.files.set(f.id, f)); return; }
    return tx(['students', 'files'], 'readwrite', t => {
      old.forEach(f => t.objectStore('files').delete(f.id));
      t.objectStore('students').put(student); files.forEach(f => t.objectStore('files').put(f));
    });
  };

  /* ---------- 加密 ---------- */
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const keyFrom = async (pw, salt, use) => {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
    const p = { name: 'PBKDF2', salt, iterations: 210000, hash: 'SHA-256' };
    return use ? crypto.subtle.deriveKey(p, k, { name: 'AES-GCM', length: 256 }, false, use) : new Uint8Array(await crypto.subtle.deriveBits(p, k, 256));
  };
  const pinHash = async (pin, salt) => { const s = salt ? unb64(salt) : crypto.getRandomValues(new Uint8Array(16)); return { salt: b64(s), hash: b64(await keyFrom(pin, s)) }; };
  const pinOk = async (st, pin) => (await pinHash(pin, st.pin.salt)).hash === st.pin.hash;

  /* ---------- 備份 ---------- */
  const exportStudent = async (id, pw) => {
    const st = structuredClone(await get('students', id)); delete st.pin;
    const files = [];
    for (const f of await filesOf(id)) files.push({ id: f.id, slot: f.slot, name: f.name, w: f.w, h: f.h, type: f.blob.type, data: b64(new Uint8Array(await f.blob.arrayBuffer())) });
    let o = { app: NAME, v: 1, exported: new Date().toISOString(), student: st, files };
    if (pw) {
      const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(pw, salt, ['encrypt']), new TextEncoder().encode(JSON.stringify(o)));
      o = { app: NAME, v: 1, encrypted: true, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(c)) };
    }
    return new Blob([JSON.stringify(o)], { type: 'application/json' });
  };
  const parseBackup = async (text, askPw) => {
    let o; try { o = JSON.parse(text); } catch (e) { throw new Error('這不是備份檔，或檔案已經損壞。'); }
    if (!o || o.app !== NAME) throw new Error('這不是「我的美好人生構圖」的備份檔。');
    if (o.encrypted) {
      const pw = await askPw(); if (pw == null) return null;
      try { o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, await keyFrom(pw, unb64(o.salt), ['decrypt']), unb64(o.data)))); }
      catch (e) { throw new Error('密碼不正確，沒有還原任何資料。'); }
    }
    const s = o.student;
    if (!s || typeof s.id !== 'string' || typeof s.data !== 'object' || !s.data || !Array.isArray(o.files)) throw new Error('備份檔內容不完整，沒有還原任何資料。');
    const files = o.files.filter(f => /^(image\/(png|jpe?g|webp|gif)|video\/[\w.-]+)$/.test(f.type)).map(f => ({ id: String(f.id), sid: s.id, slot: String(f.slot), name: String(f.name || ''), w: +f.w || 0, h: +f.h || 0, blob: new Blob([unb64(f.data)], { type: f.type }) }));
    return { student: { id: s.id, name: String(s.name || ''), cls: String(s.cls || ''), seat: String(s.seat || ''), created: +s.created || Date.now(), updated: +s.updated || Date.now(), data: s.data }, files };
  };
  /* 另存成一份新的紀錄：學生與檔案都換新的識別碼 */
  const reId = b => {
    const map = {}, sid = uid();
    const files = b.files.map(f => { map[f.id] = uid(); return { ...f, id: map[f.id], sid }; });
    const data = structuredClone(b.data || b.student.data);
    for (const k in data) if (k.startsWith('img_') && data[k] && map[data[k].id]) data[k].id = map[data[k].id];
    return { student: { ...b.student, id: sid, data }, files };
  };
  return { open, uid, students: () => all('students'), student: id => get('students', id), putStudent: s => put('students', s), patch, file: id => get('files', id), putFile: f => put('files', f), delFile, filesOf, delStudent, restore, exportStudent, parseBackup, reId, pinHash, pinOk, isMemory: () => !!mem };
})();
