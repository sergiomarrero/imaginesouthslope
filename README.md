# Imagine South Slope Montessori — website remake

A mobile-first, bilingual website for [Imagine South Slope Montessori](https://southslopemontessori.com),
the Montessori preschool taught entirely in Spanish at Brooklyn Arts Exchange in Park Slope.
One content file drives every page in English and Spanish, and nothing beyond Node is needed to build it.

**Live preview:** https://sergiomarrero.github.io/imaginesouthslope/ (Spanish: `/es/`). It moves to the new address if the repository is transferred or put on its own domain (see Publishing).

The site uses the **Sol** design: sunny and playful, butter-yellow paper, a marigold sun, cobalt buttons.
A second direction, **Bosque** (calm, forest green, grotesk headlines), is kept in `src/designs/bosque`
for reference. `DESIGNS=sol,bosque npm run build` builds both side by side with a chooser page;
`content/site.json` > `design` picks the default.

Who the site speaks to: Park Slope families raising young children with Spanish at home, who want a
small, real Montessori classroom where the whole day happens in Spanish. Families new to Spanish are
welcomed on every page, but the lead is Montessori quality first, then what a full day in Spanish does
for a bilingual child.

## What is in the box

- **Five pages:** Home, About, Our Program, Admissions, Contact. Every page in English and Spanish, with a one-tap language switch.
- **All the original content**, recovered and recorded in `content/ORIGINAL-SITE-CONTENT.md`, plus new sections written to win over young parents: why Spanish immersion at 2–5, how immersion works, a sample day, schedules, tuition guidance, FAQ, parent quotes, directions.
- **Made for phones first:** sticky call and tour buttons, thumb-sized tap targets, a full-screen menu, horizontal swipe cards, an accordion FAQ, a photo lightbox.
- **Built for enrollment:** a tour request form (email fallback, or Formspree when configured), click-to-call and click-to-email everywhere, a map, and `Preschool` structured data so the school shows up well in local search.
- **Easy for the founder:** one JSON file to edit, photos dropped into one folder, a checker that explains mistakes in plain language, and a GitHub Pages workflow that publishes on every push to `main`.

## Quick start

```bash
npm run check      # validates content/site.json and lists items to confirm
npm run build      # writes the site to dist/ (DESIGNS=sol,bosque for both designs)
npm run preview    # serves dist/ at http://localhost:4173
```

There are no dependencies to install. Node 18 or newer is enough.

## Editing content

Open `content/site.json`. Every piece of text has an English and a Spanish
version. `content/README.md` explains the layout and lists the items marked
`_confirm` that the founder should check before launch (schedule options,
tuition wording, lunch and snack details, Edith's bio, and so on).

## Photos

Put photos in `images/` using the file names listed in `images/README.md`.
Missing photos show a designed placeholder, so the site never looks broken.

To reuse the photos from the current site, run this on a normal internet
connection (the build environment used for this remake could not reach the
old site, so the photos have not been copied yet):

```bash
npm run pull-site
```

That downloads each page's text into `content/pulled/` and every image into
`images/site/` with a manifest. Copy the best ones into `images/` under the
slot names, then rebuild.

## Making the form and tour button work

- **Form:** create a free form at [formspree.io](https://formspree.io), copy its endpoint (`https://formspree.io/f/xxxx`) into `school.formAction` in `content/site.json`. Until then, the form opens the parent's email app with everything pre-filled.
- **Tour booking:** paste a Calendly or Google Form link into `school.tourUrl`. Until then, "Book a tour" buttons scroll to the contact form.

## Publishing

The GitHub Actions workflow (`.github/workflows/deploy.yml`) builds the site on
every push to `main` and publishes `dist/` to the `gh-pages` branch, which
GitHub Pages serves at `https://<owner>.github.io/<repo>/`. If the page is not
live, open the repository's Settings, choose Pages, and pick the `gh-pages`
branch (folder `/ (root)`) as the source.

Each build also writes `sitemap.xml` and `robots.txt` (for Google Search Console),
a bilingual `404.html` for missing addresses, and redirects from the old GoDaddy
addresses `/admission` and `/contact-us` to the new pages (see `OLD_ADDRESSES` in
`src/build.mjs`). `images/og-image.jpg` is the picture shown when the site is shared.

### Using the school's own domain

1. At the domain registrar (GoDaddy), point the domain at GitHub Pages. Leave
   the MX and TXT records alone so email keeps working.
   - `A` records for `@`: `185.199.108.153`, `185.199.109.153`,
     `185.199.110.153`, `185.199.111.153` (delete the old `@` A records).
   - `CNAME` for `www`: `<owner>.github.io`
2. In the repository, add the variable `CUSTOM_DOMAIN` (Settings > Secrets and
   variables > Actions > Variables), e.g. `southslopemontessori.com`, then run
   the workflow (Actions > Build and publish > Run workflow). The build writes
   the `CNAME` file and uses the domain for canonical and share links.
3. Settings > Pages: check the custom domain shows, and turn on
   "Enforce HTTPS" once GitHub has issued the certificate.

## Editing from GitHub

Open `content/site.json`, click the pencil icon, change the `"en"` / `"es"`
text, and commit to `main`. The site rebuilds in about a minute. To replace a
photo, upload a file with the same name to `images/`. If a change breaks the
build, the Actions tab shows a red mark and the live site keeps the last good
version.

## Families page (password-protected)

`members.html` is a private page for school families, linked as "Families sign in" in
the footer. Its content lives in `content/members.json` (currently the school calendar).

- The password is `imagine`, set in `.github/workflows/deploy.yml`. To change it
  without showing it in the code, add a `MEMBERS_PASSWORD` repository secret
  (Settings > Secrets and variables > Actions > Secrets), which takes priority, then
  re-run the workflow. Passwords are not case-sensitive.
- The calendar is encrypted with the password before it is published, so the live page
  holds no readable dates until someone enters the password. The repository itself is
  public, though, so `content/members.json` can be read on GitHub. Put nothing in it that
  must stay private, or make the repository private (GitHub Pages on a private repository
  needs a paid GitHub plan).
- Calendar entries take `date` (and optional `end`) written as `2026-09-08`, a `type`
  (`first`, `closed`, `early`, `event` or `last`) and an English/Spanish `title` and
  optional `note`. `npm run check` catches typos in dates and types.
- Previews of the working branch publish to `/preview/`, with the password `imagine` unless the secret is set.

## Project layout

```
content/site.json          all text, EN + ES, plus phone, hours, photo captions
content/ORIGINAL-SITE-CONTENT.md   verbatim text recovered from the old site
images/                    photo slots (see images/README.md)
src/build.mjs              renders designs x pages x languages to dist/
src/check.mjs              content validator with friendly errors
src/serve.mjs              local preview server
src/lib.mjs                shared helpers: localization, links, SEO head, form, FAQ
src/shared/app.js          shared front-end behaviors (menu, reveal, carousel, form, lightbox)
src/shared/icons.mjs       line icon set
src/designs/sol/           the chosen design: templates, styles, extras
src/designs/bosque/        alternative design kept for reference
scripts/pull-site.mjs      downloads the live site's pages and images
```
