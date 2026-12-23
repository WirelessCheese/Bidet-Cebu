// Where pins and ratings are kept: this browser (no config) or Supabase (config filled in).
// Both have the same functions, so app.js doesn't care which is used.
function localStore() {
  const KEY = 'bidet-cebu';
  const read = () => JSON.parse(localStorage.getItem(KEY) || '{"spots":[],"reviews":[]}');
  const write = d => localStorage.setItem(KEY, JSON.stringify(d));
  return {
    mode: 'this device only',
    uid: async () => 'me',
    signIn: async () => 'me',
    load: async () => read(),
    saveSpot: async s => { const d = read(); d.spots = d.spots.filter(x => x.id !== s.id).concat({ ...s, at: Date.now() }); write(d); },
    saveReview: async r => { const d = read(); d.reviews = d.reviews.filter(x => !(x.spot === r.spot && x.by === r.by)).concat({ ...r, at: Date.now() }); write(d); },
    deleteSpot: async id => { const d = read(); write({ spots: d.spots.filter(s => s.id !== id), reviews: d.reviews.filter(r => r.spot !== id) }); },
  };
}

function cloudStore(url, key) {
  const sb = supabase.createClient(url, key);
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  // Supabase returns at most 1,000 rows at a time, so read page by page.
  const all = async (table, ...order) => {
    const out = [];
    for (let from = 0; ; from += 1000) {
      let q = sb.from(table).select('*');
      for (const c of order) q = q.order(c);
      const rows = ok(await q.range(from, from + 999));
      out.push(...rows.map(r => ({ ...r, at: Date.parse(r.at) })));
      if (rows.length < 1000) return out;
    }
  };
  const uid = async () => (await sb.auth.getSession()).data.session?.user.id ?? null;
  return {
    mode: 'shared database',
    uid,
    // An account without a name is made the first time someone saves, not when they just look.
    signIn: async () => (await uid()) ?? ok(await sb.auth.signInAnonymously()).user.id,
    load: async () => { const [spots, reviews] = await Promise.all([all('spots', 'id'), all('reviews', 'spot', 'by')]); return { spots, reviews }; },
    saveSpot: async s => { ok(await sb.from('spots').upsert(s)); },
    saveReview: async r => { ok(await sb.from('reviews').upsert(r)); },
    deleteSpot: async id => { if (!ok(await sb.from('spots').delete().eq('id', id).select('id')).length) throw new Error('Not allowed to delete this place'); },
  };
}

const store = CONFIG.supabaseUrl && CONFIG.supabaseKey ? cloudStore(CONFIG.supabaseUrl, CONFIG.supabaseKey) : localStore();
