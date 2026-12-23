# Bidet Cebu setup

Do part 1 first and test for a while. Part 2 can wait until you want other people's ratings.
A computer is easier than a phone for this. Menu names on these sites may shift a little over time.

## Part 1: put the site online (GitHub Pages)

1. Make a free account at https://github.com and sign in.
2. Press **+ > New repository**. Name it `bidet-cebu`, choose **Public**, then **Create repository**.
3. On the new page, choose **uploading an existing file**.
4. Unzip the download, open the folder, and drag in all the files inside it (the files, not the folder). Press **Commit changes**.
5. Go to **Settings > Pages**. Under "Deploy from a branch", pick **main** and **/ (root)**, then **Save**.
6. Wait a minute or two and refresh. The address looks like `https://YOURNAME.github.io/bidet-cebu/`.
7. Open it on your phone, tap **Find me** and allow location.

Pins are saved only in that phone's browser for now. They don't carry over to part 2.

**Updating:** open a file on GitHub, press the pencil, paste the new version and commit. Or use **Add file > Upload files** with the same file names. The site updates in a minute or two.

## Part 2: share ratings between everyone (Supabase)

1. Make a free account at https://supabase.com and create a new project. Pick a region near the Philippines, such as Singapore. Keep the database password private; this site doesn't need it.
2. Open **SQL Editor**, paste in everything from `setup.sql`, and press **Run** once.
3. Under **Authentication**, open the sign-in providers page and turn on **Anonymous sign-ins**. This lets people rate without making an account.
4. Find your **Project URL** and **publishable key** (**Connect**, or **Settings > API Keys**).
5. On GitHub, edit `config.js`, put both between the quotes, and commit.
6. Reload the site. The bottom of the list should say "saved on: shared database".

The publishable key is meant to be public, because the rules in `setup.sql` protect the data.
**Never put the secret key in these files or in a chat.**

## Good to know

- A free Supabase project pauses after about a week without activity. Restore it from the Supabase dashboard.
- Anonymous sign-ups are limited to 30 an hour per internet connection, so a big group on one Wi-Fi could hit it.
- Someone who clears their browser or changes phones counts as a new person and can't edit their old ratings.
- To remove spam, open **Table Editor** in Supabase and delete the row.
- Barangay names can be wrong close to a border, because the outlines are simplified.

## Reporting a bug

Tap **Copy debug info** at the bottom of the list. Paste it to Claude with what you did, what you expected and what happened.

## The files

| File | What it is |
| --- | --- |
| `index.html` | The page |
| `style.css` | Colors and layout |
| `app.js` | The map, GPS, list and forms |
| `store.js` | Saving and loading |
| `config.js` | Your Supabase settings |
| `barangays.json` | Barangay outlines (PSA, via faeldon/philippines-json-maps) |
| `setup.sql` | Creates the database; the site itself doesn't use it |
