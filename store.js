// Everything that talks to Supabase. app.js only uses the functions returned here.
const store = (() => {
  if (!CONFIG.supabaseUrl || !CONFIG.supabaseKey) throw new Error('config.js is missing the Supabase settings');
  const sb = supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, { auth: { flowType: 'pkce' } });
  const ok = ({ data, error }) => { if (error) throw error; return data; };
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
    load: async () => { const [spots, reviews] = await Promise.all([all('list_spots'), all('list_reviews')]); return { spots, reviews }; },
    saveProfile: async (username, avatar) => { ok(await sb.rpc('save_profile', { new_username: username, new_avatar: avatar })); },
    saveRating: async (rating, spot) => { ok(await sb.rpc('save_rating', { rating, spot_data: spot })); },
    deleteSpot: async id => { ok(await sb.rpc('delete_spot', { target: id })); },
    deleteReview: async id => { ok(await sb.rpc('delete_review', { target: id })); },
    deleteAccount: async () => { ok(await sb.rpc('delete_account')); await sb.auth.signOut({ scope: 'local' }); },
  };
})();
