# bigbrucestudios.com

A plain static site (no build step) for the studio's three store-required pages:

| Address | File | Used for |
|---|---|---|
| https://www.bigbrucestudios.com/ | `index.html` | Marketing URL on both stores |
| https://www.bigbrucestudios.com/privacy/ | `privacy/index.html` | Privacy policy URL (all three games, both stores) |
| https://www.bigbrucestudios.com/support/ | `support/index.html` | Support URL (App Store), website (Google Play), data deletion |
| https://www.bigbrucestudios.com/press/ | `press/index.html` | Press kit: facts, trailers, screenshots, logos, ZIP per game |

The games already link to `/privacy/` (Buildaroo and Skyrise Settings, PR #30) and Lumen Rush has
its own copy in `lumen-rush-privacy.html` (PR #28); this page includes the same Lumen Rush text.

## Press kit downloads

The press page links a ZIP per game (logo, icon, store banner, full-size screenshots) and a
full-size trailer. They're too big for git, so they're built from `store/` with
`bash store/site/press/make-downloads.sh` (needs `zip` and `ffmpeg`). A ready-to-upload copy
of the whole site, downloads included, is in the project's shared folder (`site-upload/`):
upload that folder's contents in step 2 below. Each file stays under Cloudflare Pages' 25 MB
limit.

## Putting it online (Cloudflare Pages, free, about 10 minutes)

1. dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages** → **Upload assets**.
2. Name the project `bigbrucestudios`, drag in **the contents of this folder** (not the folder itself), **Deploy**.
3. In the project → **Custom domains** → add `www.bigbrucestudios.com`, then `bigbrucestudios.com`.
   Porkbun: point the domain's nameservers to Cloudflare, or add the CNAME record Cloudflare shows.
4. Open https://www.bigbrucestudios.com/privacy/ on your phone to check.

Apple and Google both open the privacy URL during review, so it must be live before the first
submission.

When the privacy text changes, change `privacy/index.html` here, `launch/privacy.md` and
`lumen-rush-privacy.html` together, and update the date.
