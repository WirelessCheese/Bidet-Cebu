# Libang setup

Do part 1, then part 2.
A computer is easier than a phone for this. Menu names on these sites may shift a little over time.

## Part 1: put the site online (GitHub Pages)

1. Make a free account at https://github.com and sign in.
2. Press **+ > New repository**. Name it `libang`, choose **Public**, then **Create repository**.
3. On the new page, choose **uploading an existing file**.
4. Unzip the download, open the folder, and drag in all the files inside it (the files, not the folder). Press **Commit changes**.
5. Go to **Settings > Pages**. Under "Deploy from a branch", pick **main** and **/ (root)**, then **Save**.
6. Wait a minute or two and refresh. The address looks like `https://YOURNAME.github.io/libang/`.
7. Open it on your phone, tap **Find me** and allow location.

The list stays empty until part 2 is done.

**Updating:** open a file on GitHub, press the pencil, paste the new version and commit. Or use **Add file > Upload files** with the same file names. The site updates in a minute or two.

## Part 2: share ratings between everyone (Supabase)

1. Make a free account at https://supabase.com and create a new project. Pick a region near the Philippines, such as Singapore. Keep the database password private; this site doesn't need it.
2. Open **SQL Editor** and run every file in the `database` folder, one at a time: `setup.sql` first, then each `upgrade` file in number order (0.5, 0.6, 0.7, 0.7.2, 0.8.5, 0.9, 0.11, 0.14, 0.15, 0.16, 0.18, 0.19). Check that each one says success before the next.
3. Under **Authentication > URL Configuration**, put your site's address in **Site URL** and add it under **Redirect URLs**. If you use the preview, add its address there too.
4. Turn on sign-in, below.
5. Find your **Project URL** and **publishable key** (**Connect**, or **Settings > API Keys**).
6. On GitHub, edit `config.js`, put both between the quotes, and commit.
7. Reload the site, sign in and pick a username.
8. To make yourself admin, run this in the SQL Editor with your username, then reload the site:

```sql
insert into public.admins (id) select id from public.profiles where lower(username) = lower('YOUR_USERNAME') returning id;
```

### Sign-in with GitHub and Google

Both need this callback address: `https://YOURPROJECT.supabase.co/auth/v1/callback`

- **GitHub:** at **Settings > Developer settings > OAuth apps**, make a new app. Use your site's address as the homepage and the callback address above. Leave Device Flow off, then generate a client secret.
- **Google:** in the Google Auth Platform, make a project with an **External** audience and a **Web application** client. Under JavaScript origins put `https://YOURNAME.github.io`, and under redirect URIs put the callback address. Then press **Publish app** under Audience, or only test users can sign in.
- In Supabase, under **Authentication > Sign In / Providers**, turn on both and paste in each client ID and secret. Keep **Allow anonymous sign-ins** off.

**The client secrets go only into Supabase.** Never put them on GitHub or in a chat.

The publishable key is meant to be public, because the rules in the database protect the data.
**Never put the secret key in these files or in a chat.**

## Good to know

- A free Supabase project pauses after about a week without activity. Restore it from the Supabase dashboard.
- To remove spam, sign in as admin and delete it from its page, or delete the row in Supabase's **Table Editor**.
- Barangay names can be wrong close to a border, because the outlines are simplified.

## Reporting a bug

As an admin, tap **Copy debug info** at the bottom of the list. Paste it to Claude with what you did, what you expected and what happened.

## The files

| File | What it is |
| --- | --- |
| `index.html` | The page |
| `style.css` | Colors and layout |
| `app.js` | The map, GPS, list and forms |
| `store.js` | Saving and loading |
| `config.js` | Your Supabase settings |
| `barangays.json` | Barangay outlines (PSA, via faeldon/philippines-json-maps) |
| `database` | The scripts that create the database |
| `check` | The nudity and face checkers, downloaded only when someone adds a photo |
| `privacy.html`, `credits.html` | Those two pages |
| `preview` | A copy of the site for trying changes first |
| `webp.js`, `webp.wasm` | Makes smaller photos on iPhones (see `webp-license.txt`) |
