// Everything that talks to Supabase. app.js only uses the functions returned here.
const store = (() => {
  if (!CONFIG.supabaseUrl || !CONFIG.supabaseKey) throw new Error('config.js is missing the Supabase settings');
  const sb = supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, { auth: { flowType: 'pkce' } });
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  const call = async (fn, args) => ok(await sb.rpc(fn, args));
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
    signOut: async () => { await sb.auth.signOut({ scope: 'local' }); },
    load: async admin => {
      const [spots, rooms, reviews, photos, reports] = await Promise.all([all('list_spots'), all('list_rooms'), all('list_reviews'), all('list_photos'), admin ? all('list_reports') : []]);
      return { spots, rooms, reviews, photos, reports };
    },
    saveProfile: async (username, avatar) => { ok(await sb.rpc('save_profile', { new_username: username, new_avatar: avatar })); },
    // Returns the CR it was saved to. That can be an existing one if the new CR was already listed.
    saveRating: (rating, room, spot) => call('save_rating', { rating, room_data: room, spot_data: spot }),
    editSpot: (target, name) => call('edit_spot', { target, new_name: name }),
    editRoom: (target, place, type) => call('edit_room', { target, new_place: place, new_type: type }),
    drop: (kind, target) => call({ spot: 'delete_spot', room: 'delete_room', rev: 'delete_review', pic: 'delete_photo' }[kind], { target }),
    report: (kind, target, why) => call('report', { kind, target, why }),
    keepReported: target => call('keep_reported', { target }),
    merge: (kind, source, target) => call(kind === 'spot' ? 'merge_spots' : 'merge_rooms', { source, target }),
    addPhoto: async (room, anon, blob) => {
      const slot = (await call('new_photo', { target_room: room, as_anon: anon }))[0];
      const { error } = await sb.storage.from('photos').upload(slot.path, blob, { contentType: 'image/jpeg' });
      if (error) { await call('delete_photo', { target: slot.id }).catch(() => {}); throw error; }
    },
    photo: async path => URL.createObjectURL(ok(await sb.storage.from('photos').download(path))),
    removeFiles: async paths => { ok(await sb.storage.from('photos').remove(paths)); },
    deleteAccount: async () => { ok(await sb.rpc('delete_account')); await sb.auth.signOut({ scope: 'local' }); },
  };
})();
