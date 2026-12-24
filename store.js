// Everything that talks to Supabase. app.js only uses the functions returned here.
const store = (() => {
  if (!CONFIG.supabaseUrl || !CONFIG.supabaseKey) throw new Error('config.js is missing the Supabase settings');
  const sb = supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, {
    auth: { flowType: 'pkce' },
    // Give up after a while, so a dead connection shows a message and doesn't hang forever.
    global: { fetch: (url, o = {}) => fetch(url, { ...o, signal: o.signal ?? AbortSignal.timeout?.(60000) }) },
  });
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  const call = async (fn, args) => ok(await sb.rpc(fn, args));
  let loaded = null;
  // Supabase returns at most 1,000 rows at a time, so read page by page.
  const all = async fn => {
    const out = [];
    for (let from = 0; ; from += 1000) {
      const rows = ok(await sb.rpc(fn).range(from, from + 999));
      out.push(...rows.map(r => ({ ...r, at: Date.parse(r.at) })));
      if (rows.length < 1000) return out;
    }
  };
  return {
    // null = signed out, {} = signed in without a username yet, otherwise { username, avatar, admin }
    me: async () => {
      const user = (await sb.auth.getSession()).data.session?.user;
      // Version 0.4 made nameless accounts. Those count as signed out now.
      if (!user || user.is_anonymous) return null;
      return ok(await sb.rpc('my_profile'))[0] ?? {};
    },
    signIn: async provider => ok(await sb.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } })),
    signOut: async () => { try { localStorage.removeItem('bidet-data'); localStorage.removeItem('bidet-me'); } catch {} await sb.auth.signOut({ scope: 'local' }); },
    // Asks for a small version number first, and downloads everything only if something changed. Returns null if nothing did.
    load: async user => {
      const id = (await sb.auth.getSession()).data.session?.user.id ?? 'guest', key = 'bidet-data';
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
      if (saved?.who !== id || saved.app !== 11) saved = null;
      let version;
      try { version = await call('data_version'); } catch (e) { if (loaded === null && saved) return { ...saved.data, offline: true }; throw e; }
      if (loaded === id + version) return null;
      // An admin's data includes who wrote anonymous ratings, so it's never kept on the device.
      if (saved?.version === version && !user?.admin && Date.now() - saved.at < 864e5) { loaded = id + version; return saved.data; }
      const [spots, rooms, reviews, photos, reports] = await Promise.all([all('list_spots'), all('list_rooms'), all('list_reviews'), all('list_photos'), user?.admin ? all('list_reports') : []]);
      // Until upgrade-0.11.sql has been run, only the four old ticks exist.
      for (const x of reviews) if (x.has === undefined) x.has = x.soap || x.tissue || x.lock || x.pwd ? { soap: x.soap, tissue: x.tissue, lock: x.lock, pwd: x.pwd } : null;
      const data = { spots, rooms, reviews, photos, reports };
      loaded = id + version;
      try { user?.admin ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify({ app: 11, who: id, version, at: Date.now(), data })); } catch {}
      return data;
    },
    vouch: (target, on) => call('vouch', { target, is_on: on }),
    profile: async name => (await call('get_profile', { name }))[0],
    block: name => call('block_user', { name }),
    unblock: name => call('unblock_user', { name }),
    bans: () => call('list_bans'),
    moveSpot: (target, lat, lng, area) => call('move_spot', { target, new_lat: lat, new_lng: lng, new_area: area }),
    setTrust: (name, choice) => call('set_trust', { name, choice }),
    backup: () => call('export_data'),
    backupStatus: async () => (await call('backup_status'))[0] ?? null,
    backupDone: () => call('backup_done'),
    photoFile: async path => ok(await sb.storage.from('photos').download(path)),
    putPhoto: async (path, blob) => ok(await sb.storage.from('photos').upload(path, blob, { contentType: blob.type })),
    photoReady: () => call('photo_ready'),
    saveProfile: async (username, avatar) => { ok(await sb.rpc('save_profile', { new_username: username, new_avatar: avatar })); },
    // Returns the CR it was saved to. That can be an existing one if the new CR was already listed.
    saveRating: (rating, room, spot) => call('save_rating', { rating, room_data: room, spot_data: spot }),
    editSpot: (target, name) => call('edit_spot', { target, new_name: name }),
    editRoom: (target, place, type, layout, urinals) => call('edit_room', { target, new_place: place, new_type: type, new_layout: layout, new_urinals: urinals }),
    drop: (kind, target) => call({ spot: 'delete_spot', room: 'delete_room', rev: 'delete_review', pic: 'delete_photo' }[kind], { target }),
    report: (kind, target, why) => call('report', { kind, target, why }),
    keepReported: target => call('keep_reported', { target }),
    checkRoom: (target, good) => call('check_room', { target, is_good: good }),
    setHours: (target, opens, closes, near) => call('set_hours', { target, new_opens: opens, new_closes: closes, is_near: !!near }),
    markNear: room => call('mark_near', { target_room: room }),
    showRank: choice => call('show_rank', { choice }),
    merge: (kind, source, target) => call(kind === 'spot' ? 'merge_spots' : 'merge_rooms', { source, target }),
    addPhoto: async (room, anon, blob, print, near) => {
      const slot = (await call('new_photo', { target_room: room, as_anon: anon, look: print, was_near: near }))[0];
      const { error } = await sb.storage.from('photos').upload(slot.path, blob, { contentType: blob.type });
      if (error) { await call('delete_photo', { target: slot.id }).catch(() => {}); throw error; }
      await call('photo_ready');
    },
    photo: async path => URL.createObjectURL(ok(await sb.storage.from('photos').download(path))),
    removeFiles: async paths => { ok(await sb.storage.from('photos').remove(paths)); },
    deleteAccount: async () => { ok(await sb.rpc('delete_account')); try { localStorage.removeItem('bidet-me'); } catch {} await sb.auth.signOut({ scope: 'local' }); },
  };
})();
