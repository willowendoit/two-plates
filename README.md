# Tom

A protein-first recipe app for Will, Ella and friends. 836 Mob recipes plus anything people add themselves, with ratings, reviews and comments everyone can see, a weekly plan and a shopping list shared within each household. It installs on your phone and works offline once opened.

## How getting in works

1. Everyone uses the same password (`KITCHEN_PASSCODE`).
2. Then they tap their name on the "Who's cooking?" screen, like a streaming service.
3. Only admin profiles (Will) can add, change or delete profiles: open your profile, then Manage profiles.

Profiles belong to a household. People in the same household share a shopping list, a plan and their private notes. Ratings, reviews, comments and added recipes are visible to everyone.

## How it's built

- `public/index.html` loads `public/app.css` and `public/js/app.js` (the app) and `public/js/lib.js` (helpers). No build step.
- `public/art/` holds the illustrations, cut out from the originals in `scripts/art-src/` by `scripts/cut_art.py`, which also makes the icons in `public/icons/`.
- `netlify/functions/api.mts` is the API at `/api/*`. Data lives in Netlify Blobs (store `two-plates`):
  - `profiles`: the list of profiles (name, colour, picture, household, admin).
  - `person/<id>`: each person's ratings, reviews, favourites, notes and cooking history. People only ever write their own.
  - `home/<household>/shop` and `home/<household>/plan`: the household's shopping list and schedule.
  - `myrecipes/<slug>`: recipes people have added. `img/<key>`: uploaded photos.
  - `comments/<slug>` and `activity`: comments, and the "What's cooking" feed.
- Nutrition estimates and recipe imports (`POST /api/estimate`, `POST /api/import`) use Claude through Netlify AI Gateway, so there's no API key to manage. Usage comes out of the team's Netlify credits.
- `data/recipes.json` holds the Mob recipes: nutrition per serving, ingredients, photo paths and a method for each (`k`). Mob's data has no methods, so `scripts/write_methods.py` writes them from each recipe's ingredients and dish type.
- Recipe photos load from Mob's image host through Netlify Image CDN (`[images]` in `netlify.toml`).

## Installing it on your phone

- iPhone: open the site in Safari, tap Share, then Add to Home Screen.
- Android: open it in Chrome and tap Install.

When you change anything in `public/`, bump `VERSION` in `public/sw.js` so installed copies pick up the new version.

## Settings on Netlify

Two environment variables, scoped to Functions:

- `KITCHEN_PASSCODE`: the shared password. Change it in Netlify and redeploy to apply.
- `SESSION_SECRET`: a long random string used to sign the sign-in cookie. Changing it signs everyone out.

## Making changes

Push to `main` and Netlify deploys automatically.
