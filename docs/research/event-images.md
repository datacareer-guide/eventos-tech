# Research: one published banner or logo per event, verified

Gathered on 2026-12-02 by the research sub-agent. Method: read `shared/event-schema.ts`
(`image.src` accepts an absolute http(s) URL or a `/img/...` asset) and listed all 16
files under `content/events/**/*.md` (4 in 2025, 5 in 2026, 7 in 2027). For each event
the organiser's own page was fetched with `curl -sSL -A "<browser UA>"`, its `og:image`
plus every `<img src>` and CSS `url()` were extracted, and each candidate was then
fetched on its own with `curl -sSL -D -` to record the real HTTP status and
`Content-Type`. Pixel dimensions come from the image header bytes (PNG `IHDR`, JPEG
`SOF*`, WebP `VP8X`/`VP8 `/`VP8L`, SVG `viewBox`), not from the declared markup, so a
1200×630 social card is not mistaken for the 200 px favicon next to it. Accepted images
were also opened and looked at, to reject crowd photos, sponsor logos and platform
branding.

Slug is `slug:` from frontmatter when present, otherwise the file name without `.md`
(`scripts/ingest/normalize.ts:411`), which is why seven slugs carry underscores.

Nothing else in the repo changed: no content edits, no git writes, no deploy.

Rejected-candidate vocabulary used in the tables: **crowd photo** (people, no event
identity), **generic platform logo** (the platform's own mark, identical across
editions), **too small** (< 200 px on the short edge), **sponsor logo**, **dead page**.

## 1. Images

### kcd_rio_de_janeiro — KCD Rio de Janeiro 2025

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `kcd_rio_de_janeiro` | `https://res.cloudinary.com/startup-grind/image/upload/v1/gcs/platform-data-cncf/chapter_banners/kcd-rj-linkedin-using-krol_XyNMnGt.png` | 200 | `image/png` | 1128×191 | no live page — asset is the one already in the event frontmatter; the CNCF page that published it now 404s | LinkedIn-format banner: "KCD Rio de Janeiro 2025" over the Rio skyline with `community.cncf.io/kcd-brasil` and `company/kcdrio`. Cloudinary permanent asset (not a temp upload). The frontmatter's long `image/fetch/c_scale,w_2560/...` variant of the same file still returns 200 `image/jpeg` 2560×433, but it is a re-crop of this asset: prefer this original. |

### python_brasil_2025 — Python Brasil 2025

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `python_brasil_2025` | `https://2025.pythonbrasil.org.br/images/logo-data.svg/@@images/image-1400-a943c3c04e2211c9b21cc98b0be26809.png` | 200 | `image/png` | 1400×351 | <https://2025.pythonbrasil.org.br/> (`<img alt="PythonBrasil 2025">`) | "PYTHON BRASIL 2025 / 21 a 27 de Outubro", white artwork on transparent. The page has no `og:image`. Source SVG `/static/media/logo-data.14dae053.svg` also 200 `image/svg+xml` (1.6 MB, `viewBox="0 0 1440 809.99"`) — use the PNG, the SVG is a 1.6 MB canvas for a wordmark. |

### tdc_florianopolis — TDC Florianópolis 2025

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `tdc_florianopolis` | `https://cdn.thedevconf.com.br/2025/img/banners/Card-TDCFloripa.jpg` | 200 | `image/jpeg` | 800×450 | `og:image` of <https://thedevconf.com/tdc/2025/florianopolis/> | "TDC FLORIPA · 11a13JUN" over the Hercílio Luz bridge — the edition card. Rejected: `banners/florianopolis/banner-topo-tdc-floripa.png` (200, `image/png`, 1170×300) is the page hero but it is a crowd photo with a hexagon overlay and no event name; `/assets/img/summit/floripa2025.png` (200, `image/png`, 84×66) is too small. |

### tdc_summit_sp — TDC Summit SP 2025

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `tdc_summit_sp` | `https://cdn.thedevconf.com.br/2025/img/banners/summit-sao-paulo/save-the-date.png` | 200 | `image/png` | 1200×1200 | `og:image` of <https://thedevconf.com/tdc/2025/summit-sao-paulo/> | "TDC SUMMIT SÃO PAULO · 26 e 27 MARÇO · Centro de Eventos Rebouças · SAVE THE DATE". Square. The frontmatter currently holds `banners/summit-sao-paulo/banner-topo-summit-sao-paulo.png` (200, `image/png`, 1761×721) which still resolves but is **no longer referenced** by the page; it is the better aspect ratio if kept, so flag rather than replace. Rejected: `/assets/img/summit/TopoTDC3.webp` (200, `image/webp`, 1169×299) is a crowd photo. |

### construindo-ia-em-escala-da-engenharia-ao-impacto-no-cliente-2026

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `construindo-ia-em-escala-da-engenharia-ao-impacto-no-cliente-2026` | `https://images.lumacdn.com/uploads/8l/da7a1029-3343-4e35-b598-78f6c79446ff.png` | 200 | `image/png` | 1080×1080 | cover `<img>` on <https://lu.ma/gb0prlff> (redirects to `luma.com/gb0prlff`) | Organiser-uploaded cover: title, "03/12 9h30", Cubo, Womakers Code / IA Delas logos. Contains a stock photo of four people in the upper half; the whole is the event banner. Luma's generated `event-social` card (`format=auto`, 800×420) also returns 200 but is served as `image/jpeg` and carries a "luma+" watermark — second choice. |

### devopsdays-recife-2026 — DevOpsDays Recife 2026

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `devopsdays-recife-2026` | `https://devopsdays.org/events/2026-recife/logo_hu_2156f1783058e197.webp` | 200 | `image/webp` | 600×469 | <https://devopsdays.org/events/2026-recife/welcome/> (`<img alt="devopsdays Recife 2026" class=welcome-page-event-logo>`) | Event logo uploaded by the local organisers. The `_hu_<hash>` suffix is Hugo's content hash: stable while the file is unchanged, but it is regenerated if the organisers re-upload the logo — re-verify against the welcome page, never the URL alone. Rejected: the site-wide `og:image` `/img/sharing.jpg` (200, `image/jpeg`, 1200×630) is the global DevOpsDays card, identical for every city. |

### devopsdays-salvador-2026 — DevOpsDays Salvador 2026

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `devopsdays-salvador-2026` | none | — | — | — | <https://devopsdays.org/events/2026-salvador/welcome/> publishes no logo | The page is a stub: date, venue (Auditório da UCSAL) and sponsor slots, no `welcome-page-event-logo`, and `/events/2026-salvador/logo.png` returns 404. Only candidate is the global `/img/sharing.jpg` (200, `image/jpeg`, 1200×630) — generic platform card, rejected. |

### grok-bot-workshop-sao-paulo-2026

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `grok-bot-workshop-sao-paulo-2026` | `https://images.lumacdn.com/uploads/v8/f7e773cd-c936-436c-a414-5a51795265b4.png` | 200 | `image/png` | 800×800 | cover `<img>` on <https://lu.ma/7a3wkm3q> (redirects to `luma.com/7a3wkm3q`) | Organiser cover: "Grok Bot Workshop, São Paulo — Sexta, 4 de dezembro" on black with geometric marks; no people. Luma's generated `event-social` card (800×420, `image/jpeg`) carries the "luma+" watermark — second choice. |

### tdc-experience-porto-alegre-2026

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `tdc-experience-porto-alegre-2026` | `https://tdcxpoa.com.br/img/thumbSavetheDate.jpg` | 200 | `image/jpeg` | 1920×1080 | `og:image` (`img/thumbSavetheDate.jpg`, relative) of <https://tdcxpoa.com.br/> | "09 e 10 Dezembro · TDCx PORTO ALEGRE 2026 · SAVE THE DATE", 16:9. Includes a cut-out photo of one speaker, but the composition is the event banner. On the event's own domain (more stable than the RD Station uploads used for the sponsor strip, e.g. `d335luupugsy2.cloudfront.net/cms/files/7916/...`, which are temp paths). |

### devopsdays-belo-horizonte-2027

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `devopsdays-belo-horizonte-2027` | `https://devopsdays.org/events/2027-belo-horizonte/logo_hu_f4e1ce72fb673ae2.webp` | 200 | `image/webp` | 600×600 | <https://devopsdays.org/events/2027-belo-horizonte/welcome/> (`alt="devopsdays Belo Horizonte 2027"`) | Event logo. Hugo content-hash path: re-verify on the welcome page. |

### devopsdays-curitiba-2027

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `devopsdays-curitiba-2027` | `https://devopsdays.org/events/2027-curitiba/logo_hu_fa5a7a8452e2fed4.webp` | 200 | `image/webp` | 600×550 | <https://devopsdays.org/events/2027-curitiba/welcome/> (`alt="devopsdays Curitiba 2027"`) | Event logo. Hugo content-hash path: re-verify on the welcome page. |

### devopsdays-florianopolis-2027

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `devopsdays-florianopolis-2027` | `https://devopsdays.org/events/2027-florianopolis/logo_hu_9f6ce6ac6698dcbf.webp` | 200 | `image/webp` | 600×664 | <https://devopsdays.org/events/2027-florianopolis/welcome/> (`alt="devopsdays Florianópolis 2027"`) | Event logo: Hercílio Luz bridge + "DEVOPSDAYS FLORIPA", portrait aspect. Hugo content-hash path: re-verify on the welcome page. Also `/events/2027-florianopolis/background.jpg` (200, `image/jpeg`, 2048×700) exists but is a generic masthead photo, rejected. |

### devopsdays-vitoria-2027

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `devopsdays-vitoria-2027` | `https://devopsdays.org/events/2027-vitoria/logo_hu_5529ba3567ffc44a.webp` | 200 | `image/webp` | 600×751 | <https://devopsdays.org/events/2027-vitoria/welcome/> (`alt="devopsdays Vitoria 2027"`) | Event logo, portrait aspect (tallest of the set). Hugo content-hash path: re-verify on the welcome page. |

### tdc-floripa-2027

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `tdc-floripa-2027` | none | — | — | — | <https://thedevconf.com/tdc/2027/> — the edition is listed in the `EDICOES` array with `url: "#"`, no page of its own | Only published asset is `2027/img/site/logo-floripa-2027.png` (200, `image/png`, 1106×487): confirmed by opening it, it is the bare TDC cube glyph with no text — the city name is CSS text rendered next to it, so the file alone is a generic platform logo. Rejected. |

### tdc-sao-paulo-2027

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `tdc-sao-paulo-2027` | none | — | — | — | <https://thedevconf.com/tdc/2027/> (`EDICOES` entry `sao-paulo`, `url: "#"`) | Same as above: `2027/img/site/logo-sao-paulo-2027.png` (200, `image/png`, 1106×487) is the same untitled TDC cube — generic platform logo, rejected. |

### tdc-summit-ia-2027 — TDC Summit Inteligência Artificial 2027

| slug | image URL | HTTP status | Content-Type | W×H | page where found | note |
|---|---|---|---|---|---|---|
| `tdc-summit-ia-2027` | none | — | — | — | <https://thedevconf.com/tdc/2027/> (`EDICOES` entry `summit-ia`: 8 e 9/abr, São Paulo, `url: "#"`) | Same as above: `2027/img/site/logo-summit-sp-2027.png` (200, `image/png`, 1106×487) is the bare TDC cube, no text — generic platform logo, rejected. The edition exists on the site (name and dates match the frontmatter), it just has no page and no titled artwork yet. |

## 2. Other links the organiser publishes

Event-owned channels only. Personal profiles of individual organisers (the DevOpsDays
contact pages list many `linkedin.com/in/...` and `twitter.com/<person>`) are left out:
they are people, not the event, and they churn. Platform accounts (`luma_hq`, `x.ai`,
`gradium-marketing-support`) are left out too.

### kcd_rio_de_janeiro

| title | url | kind |
|---|---|---|
| LinkedIn | <https://www.linkedin.com/company/kcdrio/> | social |
| Instagram | <https://www.instagram.com/kcdrio/> | social |
| CNCF Community | <https://community.cncf.io/kcd-brasil/> | community page — chapter page, resolves 200 to `community2.cncf.io/kcd-brasil/` |

### python_brasil_2025

| title | url | kind |
|---|---|---|
| Website | <https://2025.pythonbrasil.org.br> | site |
| Mastodon | <https://pynews.com.br/@pythonbrasil> | social |
| X / Twitter | <https://x.com/pythonbrasil/> | social |
| Instagram | <https://instagram.com/pythonbrasil/> | social |
| Bluesky | <https://bsky.app/profile/pythonbrasil.bsky.social> | social |
| YouTube | <https://www.youtube.com/c/pythonbrasiloficial> | social |
| LinkedIn (APyB, the association behind it) | <https://www.linkedin.com/company/apyb/> | social — org account, not an event account |
| Tickets (Eventbrite) | <https://pybr2025.eventbrite.com.br> | tickets |
| Speaker schedule / talks | <https://talks.python.org.br/pythonbrasil-2025/schedule/> | speaker list |
| Canva design (media kit / templates?) | <https://www.canva.com/design/DAGXPOZVdD0/9BKeLRxlSyHevEtM1TXDJQ/view> | unlabelled shared design |
| Canva design (second) | <https://www.canva.com/design/DAGe_yZ0SdI/myPIGUAEQAnrwKhJE_7Bag/view> | unlabelled shared design |

### tdc_florianopolis

| title | url | kind |
|---|---|---|
| Website | <https://thedevconf.com/tdc/2025/florianopolis/> | site |
| Instagram | <https://www.instagram.com/thedevconf/> | social (TDC-wide) |
| X / Twitter | <https://twitter.com/thedevconf> | social (TDC-wide) |
| LinkedIn | <https://www.linkedin.com/company/the-developer's-conference/> | social (TDC-wide) |
| Facebook | <https://web.facebook.com/TheDevelopersConference/> | social (TDC-wide) |
| YouTube | <https://www.youtube.com/TheDevConf> | social (TDC-wide) |
| Call4Papers | <https://thedevconf.com/call4papers> | CFP |
| Call4Coordenação | <https://thedevconf.com/call4coordenacao> | CFP (track coordinators) |
| Inscrições | <https://thedevconf.com/tdc/2025/florianopolis/inscricoes> | tickets |

### tdc_summit_sp

| title | url | kind |
|---|---|---|
| Website | <https://thedevconf.com/tdc/2025/summit-sao-paulo/> | site |
| Programação | <https://thedevconf.com/tdc/2025/summit-sao-paulo/programacao> | speaker list |
| Instagram / X / LinkedIn / Facebook / YouTube | same TDC-wide accounts as above | social |
| Call4Papers | <https://thedevconf.com/call4papers> | CFP |
| Inscrições (new registration flow) | <https://inscricoes.thedevconf.com/novaInscricao/tdc-2025-summit-saopaulo> | tickets |

### construindo-ia-em-escala-da-engenharia-ao-impacto-no-cliente-2026

| title | url | kind |
|---|---|---|
| Página do evento (Luma) | <https://lu.ma/gb0prlff> | site |
| Instagram (Womakers Code) | <https://instagram.com/womakersgram> | social |
| LinkedIn (Womakers Code) | <https://linkedin.com/company/womakerscode> | social |
| YouTube (Womakers Code) | <https://youtube.com/@womakerscode> | social |
| Instagram (speaker, Cynthia Zanoni) | <https://instagram.com/cynthia.zanoni> | person |
| Instagram (speaker, Laura Data Talks) | <https://instagram.com/laura_data_talks> | person |

### devopsdays-recife-2026

| title | url | kind |
|---|---|---|
| Website | <https://devopsdays.org/events/2026-recife/welcome/> | site |
| Linktree | <https://linktr.ee/dodrec> | **linktree** |
| Tickets (Even3) | <https://www.even3.com.br/devopsdays-recife-770771/> | tickets |
| Palestrantes | <https://devopsdays.org/events/2026-recife/speakers/> | speaker list |
| Programação | <https://devopsdays.org/events/2026-recife/program> | program |
| Contato | <https://devopsdays.org/events/2026-recife/contact/> | contact (organiser profiles only) |

### devopsdays-salvador-2026

| title | url | kind |
|---|---|---|
| Website | <https://devopsdays.org/events/2026-salvador/welcome/> | site |
| CFP (talks.devopsdays.org) | <https://talks.devopsdays.org/devopsdays-salvador-2026/> | CFP — the nav's "propose" target |
| Palestrantes | <https://devopsdays.org/events/2026-salvador/speakers> | speaker list |
| Programação | <https://devopsdays.org/events/2026-salvador/program> | program |

No event-owned social account is published on this page.

### grok-bot-workshop-sao-paulo-2026

| title | url | kind |
|---|---|---|
| Página do evento (Luma) | <https://lu.ma/7a3wkm3q> | site |
| Instagram (Fazedor de Código) | <https://instagram.com/fazedordecodigo> | social |
| X (Fazedor de Código) | <https://x.com/fazedordecodigo> | social |
| x.ai | <https://x.ai> | product site of the workshop's subject, not an event channel |

### tdc-experience-porto-alegre-2026

| title | url | kind |
|---|---|---|
| Website | <https://tdcxpoa.com.br/> | site |
| Ingressos (Sympla) | <https://www.sympla.com.br/evento/tdc-experience-porto-alegre-2026/3531744> | tickets |
| CFP | <https://cfp-poa.thedevconf.com.br> | CFP |
| WhatsApp (contact) | <https://wa.me/5551993875700> | **whatsapp** |

The site footer's social icons are `href="#"` placeholders; the only real profile it
links is `gradium-marketing-support` (the agency running the site), so no event channel
is recorded here.

### devopsdays-belo-horizonte-2027

| title | url | kind |
|---|---|---|
| Website | <https://devopsdays.org/events/2027-belo-horizonte/welcome/> | site |
| Organizadores | <https://devopsdays.org/events/2027-belo-horizonte/organizadores> | organisers |
| Local | <https://devopsdays.org/events/2027-belo-horizonte/location/> | venue |
| Contato | <https://devopsdays.org/events/2027-belo-horizonte/contact> | contact |
| Patrocínio | <https://devopsdays.org/events/2027-belo-horizonte/sponsor> | sponsor |

No event-owned social account is published yet.

### devopsdays-curitiba-2027

| title | url | kind |
|---|---|---|
| Website | <https://devopsdays.org/events/2027-curitiba/welcome/> | site |
| Instagram | <https://www.instagram.com/devopsdayscuritiba/> | social |
| Local | <https://devopsdays.org/events/2027-curitiba/location> | venue |
| Contato | <https://devopsdays.org/events/2027-curitiba/contact> | contact |

### devopsdays-florianopolis-2027

| title | url | kind |
|---|---|---|
| Website | <https://devopsdays.org/events/2027-florianopolis/welcome/> | site |
| X / Twitter | <https://twitter.com/DevOpsDaysFLN> | social |
| LinkedIn | <https://www.linkedin.com/company/devopsdaysfln/> | social |
| YouTube | <https://www.youtube.com/@devopsdaysfloripa> | social |
| Instagram | <https://www.instagram.com/devopsdaysfln> | social |
| Contato | <https://devopsdays.org/events/2027-florianopolis/contact> | contact |

### devopsdays-vitoria-2027

| title | url | kind |
|---|---|---|
| Website | <https://devopsdays.org/events/2027-vitoria/welcome/> | site |
| Instagram | <https://www.instagram.com/devopsdaysvix/> | social |
| LinkedIn | <https://www.linkedin.com/company/devopsdays-vitoria> | social |
| X / Twitter | <https://twitter.com/devopsdaysvix> | social |
| Propose a talk | <https://devopsdays.org/events/2027-vitoria/propose> | CFP |
| CFP (talks.devopsdays.org) | <https://talks.devopsdays.org/devopsdays-vitoria-2027/> | CFP backend |
| Tickets | <https://tickets.devopsdays.org/devopsdays-vitoria/vix-2027/> | tickets |

### tdc-floripa-2027 / tdc-sao-paulo-2027 / tdc-summit-ia-2027

All three frontmatter files point at the same shared 2027 home page; the per-edition
links in its menu are `href="#"`, so there is no edition page, speaker list or CFP
scoped to any of them yet.

| title | url | kind |
|---|---|---|
| Website | <https://thedevconf.com/tdc/2027/> | site (shared) |
| Call4Papers | <https://thedevconf.com/call4papers> | CFP (shared) |
| Call4Coordenação | <https://thedevconf.com/call4coordenacao> | CFP (shared) |
| Instagram | <https://www.instagram.com/thedevconf/> | social (TDC-wide) |
| X / Twitter | <https://twitter.com/thedevconf> | social (TDC-wide) |
| LinkedIn | <https://www.linkedin.com/company/the-developer's-conference/> | social (TDC-wide) |
| Facebook | <https://web.facebook.com/TheDevelopersConference/> | social (TDC-wide) |
| YouTube | <https://www.youtube.com/TheDevConf> | social (TDC-wide) |
| Podcast channel | <https://www.youtube.com/@temtempoparapergunta> | media |

## 3. Events with no acceptable image

Three, all for the same reason.

- **`devopsdays-salvador-2026`** — the welcome page is a stub (date, venue, sponsor
  slots). It publishes no `welcome-page-event-logo`, `/events/2026-salvador/logo.png`
  is 404, and the only image on the page is the global `/img/sharing.jpg` (200,
  `image/jpeg`, 1200×630), which is the DevOpsDays platform card shared by every city.
  Nothing titled "Salvador" exists to use.
- **`tdc-floripa-2027`**, **`tdc-sao-paulo-2027`**, **`tdc-summit-ia-2027`** — the 2027
  site lists all three editions and their dates, but each `EDICOES` entry has
  `url: "#"`: no page, no edition banner. The per-edition art that does exist
  (`2027/img/site/logo-{floripa,sao-paulo,summit-sp}-2027.png`) is the bare TDC cube
  glyph in all three cases — the city and edition name are CSS text drawn beside it, so
  the file carries no event identity. The one titled 2027 artwork,
  `2027/img/site/miniatura-2027.jpg` (200, `image/jpeg`, 1200×630), is a crowd photo
  with the "TDC27" wordmark: shared by the whole 2027 season, so wrong for any single
  edition, and rejected by the crowd-photo rule anyway.

## 4. Re-verification notes

Hotlink rot is the real risk here, in this order:

1. **Hugo content hashes** (`devopsdays.org/events/*/logo_hu_<hash>.webp`) are the
   least stable: the hash is derived from the file, so a re-upload by the organisers
   changes the URL while the page keeps working. Re-read the welcome page and take
   whatever `logo_hu_*` it points at; do not store the hash-and-hope.
2. **`kcd_rio_de_janeiro`** is the one accepted image whose publishing page is already
   gone (CNCF's Bevy migration 404s the 2025 event page). The Cloudinary asset answers
   200 today; if it dies there is no page left to re-derive it from, so it will need a
   fresh source (the organiser's Instagram/LinkedIn) or removal.
3. **`tdc_summit_sp`** — the frontmatter's `banner-topo-summit-sao-paulo.png` is already
   orphaned from its page but still 200. Whoever touches that entry should decide
   between the orphaned banner (better 1761×721 aspect) and the live `save-the-date.png`
   (1200×1200, square).
4. Plone's `@@images/image-1400-<hash>.png` for Python Brasil is a generated scale with
   the same re-upload caveat as Hugo; the underlying `/images/logo-data.svg` is the
   stable thing to re-derive from.
5. Stable, self-hosted, edition-specific CDN paths (TDC's `cdn.thedevconf.com.br`,
   `tdcxpoa.com.br/img/`, `images.lumacdn.com/uploads/`) are the safest of the set.
