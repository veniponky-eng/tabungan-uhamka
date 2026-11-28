// Jembatan Supabase: menyediakan window.claude.use("db" | "user" | "assets" | "downloads")
// dengan bentuk yang sama seperti versi claude.ai, sehingga kode halaman tetap dipakai.
(() => {
  "use strict";
  const cfg = window.APP_CONFIG || {};
  const ready = cfg.SUPABASE_URL && !/ISI-/.test(cfg.SUPABASE_URL + cfg.SUPABASE_ANON_KEY) && window.supabase;
  if (!ready) { window.SB = null; window.claude = { use: async () => null }; return; }

  const SB = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, storage: window.sessionStorage }
  });
  window.SB = SB;
  const err = (e) => ({ code: /row-level security|permission|violates|42501/i.test(String(e && (e.message || e.code))) ? "invalid_argument" : "unavailable", message: String(e && e.message || e) });

  /* ---------- db ---------- */
  const listeners = new Set();           // { koleksi, id|null, next, error }
  const cache = new Map();               // koleksi -> rows
  async function fetchKoleksi(k){
    const { data, error } = await SB.from("dokumen").select("id,data").eq("koleksi", k);
    if (error) throw err(error);
    cache.set(k, data || []); return data || [];
  }
  const docSnap = (row) => ({ id: row ? row.id : "", exists: !!row, data: () => row ? row.data : undefined, metadata: { fromCache: false, hasPendingWrites: false } });
  const qSnap = (rows) => ({ docs: rows.map(docSnap), size: rows.length, empty: !rows.length, metadata: { fromCache: false, hasPendingWrites: false }, docChanges: () => [] });
  async function notify(k){
    let rows; try { rows = await fetchKoleksi(k); } catch(e){ listeners.forEach(l => l.koleksi === k && l.error && l.error(e)); return; }
    listeners.forEach(l => { if (l.koleksi !== k) return; l.id ? l.next(docSnap(rows.find(r => r.id === l.id))) : l.next(qSnap(l.filter ? rows.filter(l.filter) : rows)); });
  }
  const refreshAll = () => [...new Set([...listeners].map(l => l.koleksi))].forEach(notify);
  window.__muatUlangData = refreshAll;
  SB.channel("dokumen-live").on("postgres_changes", { event: "*", schema: "public", table: "dokumen" }, (p) => {
    const k = (p.new && p.new.koleksi) || (p.old && p.old.koleksi); k ? notify(k) : refreshAll();
  }).subscribe();
  SB.auth.onAuthStateChange(() => setTimeout(refreshAll, 0));
  const parse = (path) => { const [k, id] = String(path).split("/"); return { k, id }; };
  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/-/g, "");

  function docRef(k, id){
    return {
      id, path: k + "/" + id,
      async get(){ const { data, error } = await SB.from("dokumen").select("id,data").eq("koleksi", k).eq("id", id).maybeSingle(); if (error) throw err(error); return docSnap(data); },
      async set(data){ const { error } = await SB.from("dokumen").upsert({ koleksi: k, id, data, updated_at: new Date().toISOString() }); if (error) throw err(error); notify(k); },
      async update(patch){
        const { data: cur, error: e1 } = await SB.from("dokumen").select("data").eq("koleksi", k).eq("id", id).maybeSingle();
        if (e1) throw err(e1); if (!cur) throw { code: "invalid_argument", message: "Dokumen tidak ditemukan" };
        const { data: upd, error } = await SB.from("dokumen").update({ data: { ...cur.data, ...patch }, updated_at: new Date().toISOString() }).eq("koleksi", k).eq("id", id).select("id");
        if (error) throw err(error); if (!upd || !upd.length) throw { code: "invalid_argument", message: "Tidak diizinkan" }; notify(k);
      },
      async delete(){ const { data: del, error } = await SB.from("dokumen").delete().eq("koleksi", k).eq("id", id).select("id"); if (error) throw err(error); if (!del || !del.length) throw { code: "invalid_argument", message: "Tidak diizinkan" }; notify(k); },
      onSnapshot(next, error){ const l = { koleksi: k, id, next, error }; listeners.add(l); notify(k); return () => listeners.delete(l); }
    };
  }
  function query(k, filter){
    return {
      where(f, op, v){ const fn = (r) => op === "==" ? r.data && r.data[f] === v : true; return query(k, filter ? (r) => filter(r) && fn(r) : fn); },
      orderBy(){ return query(k, filter) }, limit(){ return query(k, filter) },
      async get(){ const rows = await fetchKoleksi(k); return qSnap(filter ? rows.filter(filter) : rows); },
      onSnapshot(next, error){ const l = { koleksi: k, id: null, next, error, filter }; listeners.add(l); notify(k); return () => listeners.delete(l); }
    };
  }
  const db = {
    doc(path){ const { k, id } = parse(path); return docRef(k, id); },
    collection(path){ const k = parse(path).k; return Object.assign(query(k), { path: k, doc: (id) => docRef(k, id || newId()), async add(data){
      const id = newId(); const { error } = await SB.from("dokumen").insert({ koleksi: k, id, data });
      if (error) throw err(error); notify(k); return docRef(k, id); } }); }
  };

  /* ---------- user ---------- */
  async function myProfil(){ const { data: s } = await SB.auth.getSession(); const u = s && s.session && s.session.user; if (!u) return null; const { data } = await SB.from("profil").select("*").eq("id", u.id).maybeSingle(); return data; }
  const user = {
    async id(){ const { data } = await SB.auth.getSession(); return data && data.session ? data.session.user.id : null; },
    async isOwner(){ const p = await myProfil(); return !!p && p.aktif && p.peran === "superadmin"; },
    async canEdit(){ return this.isOwner(); },
    async can(name){ if (name !== "data.write") return null; const p = await myProfil(); return !!p && p.aktif && p.peran !== "viewer"; },
    async email(){ return null; },
    async me(){ const p = await myProfil(); return { id: p ? p.id : null, name: p ? p.nama : "", email: null, avatarUrl: "", color: "#17734f", isOwner: !!p && p.peran === "superadmin", canEdit: !!p && p.peran === "superadmin" }; },
    async profiles(ids){ return Object.fromEntries([].concat(ids).map(i => [i, { id: i, name: "", avatarUrl: "", color: "#17734f", email: null, isMe: false, guest: false, roles: null }])); }
  };

  /* ---------- assets (Supabase Storage, bucket "bukti") ---------- */
  const assets = {
    async upload(file, opts = {}){
      if (file.size > 10 * 1024 * 1024) throw { code: "too_large" };
      const { data: s } = await SB.auth.getSession(); const uid = s && s.session ? s.session.user.id : "anon";
      const ext = (String(file.name || "").split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${uid}/${newId()}.${ext}`;
      const { error } = await SB.storage.from("bukti").upload(path, file, { contentType: opts.type || file.type, upsert: false });
      if (error) throw { code: /mime|type/i.test(error.message) ? "unsupported_type" : /size|large/i.test(error.message) ? "too_large" : "invalid_argument", message: error.message };
      return { id: path, url: await window.buktiUrl(path), sizeBytes: file.size, contentType: opts.type || file.type };
    },
    async delete(path){ await SB.storage.from("bukti").remove([path]); return { deleted: true }; },
    async list(){ return { assets: [], usage: {} }; }
  };
  window.buktiUrl = async (path) => { const { data } = await SB.storage.from("bukti").createSignedUrl(path, 3600); return data ? data.signedUrl : ""; };

  /* ---------- downloads ---------- */
  const downloads = {
    async save({ filename, data }){
      const blob = data instanceof Blob ? data : new Blob([data]);
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return { status: "saved" };
    }
  };

  const caps = { db, user, assets, downloads };
  window.claude = { use: async (name) => caps[name] || null };
})();
