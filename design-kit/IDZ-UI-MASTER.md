# IDZ UI — master file

The look and behaviour of **Interior Dezign Studio OS**, packaged so any other web OS or app can look and work exactly the same.

This one file is enough on its own: the complete CSS and JavaScript are at the end (Appendix A and B). The same code also comes as separate files: `idz-ui.css`, `idz-ui.js`, and `starter.html`, a working example.

---

## 1. What you get

| Part | What it does |
|---|---|
| **Look** | Calm, Apple-like glass: neutral grey and white, one quiet accent (blue by default), fixed red/orange/green only for status, Inter / SF font, soft shadows, big rounded corners. |
| **Shell** | Laptop: 240px sidebar + one large frosted panel. iPad: 76px icon rail. Phone: full-screen pages + a floating dock with **+** in the middle. Switches automatically by screen width. |
| **Sidebar highlight** | A grey pill that glides from the old item to the new one — it never jumps or flickers. |
| **Fold sidebar** | On laptops it folds to icons; icons grow (up to 1.42×) near the mouse and show their name beside them. |
| **Windows** | Centred and zoom out from where you clicked (laptop); slide up as bottom sheets with a grab handle (phone). Esc closes, Tab stays inside. |
| **Menus** | Right-click (laptop) or press-and-hold (phone) any row for quick actions. Phone shows them as an action sheet. |
| **Search** | ⌘K / Ctrl+K or `/` opens a command palette; arrow keys + Enter. |
| **Toast** | Short message at the bottom, with optional **Undo**. |
| **Settings** | Soft / Glass style, Auto / Light / Dark, 5 accents, Full / Reduced motion, own wallpaper photo, frost amount, folded sidebar. Saved on the device. |
| **Motion** | Cards rise in, numbers roll up, cards tilt toward the mouse, a one-time intro (logo → name → circle opens onto the room). All off with Reduced motion. |

---

## 2. Quick start (new OS)

1. Put `idz-ui.css` and `idz-ui.js` next to your page.
2. Copy this skeleton (or open `starter.html`, which has everything wired up):

```html
<!DOCTYPE html>
<html lang="en" class="glass">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#E9E7E4">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Instrument+Serif:ital@1&display=swap">
<link rel="stylesheet" href="idz-ui.css">
</head>
<body>
<div class="app">
  <aside class="side">
    <div class="logo"><div class="mark">IDZ</div><div><b>Interior Dezign</b><small>Studio OS</small></div></div>
    <nav class="navs">
      <a class="nav" href="#home"><svg class="i"><use href="#i-home"/></svg><span>Home</span></a>
      <a class="nav" href="#clients"><svg class="i"><use href="#i-users"/></svg><span>Clients</span><em class="cnt">2</em></a>
    </nav>
    <div class="grow"></div>
    <button class="nav foldbtn" data-ui-fold><svg class="i"><use href="#i-side"/></svg><span>Fold sidebar</span></button>
    <div class="me"><div class="av">MS</div><div><b>Meera Shah</b><small>Owner</small></div></div>
  </aside>
  <main class="panel"><div class="inner"> …your page… </div></main>
</div>
<nav class="dock">
  <a href="#home"><svg class="i"><use href="#i-home"/></svg></a>
  <a href="#clients"><svg class="i"><use href="#i-users"/></svg></a>
  <button class="add"><svg class="i"><use href="#i-plus"/></svg></button>
</nav>
<script src="idz-ui.js"></script>
<script>UI.init({ name:'Interior Dezign', mark:'IDZ' });</script>
</body>
</html>
```

That alone gives you the shell, gliding highlight, settings, icons, search shortcut and intro.

---

## 3. Apply it to an OS you already have

Work in this order. Check each step on a phone and a laptop before moving on.

1. **Link the files.** Add `idz-ui.css` **after** your own CSS, and `idz-ui.js` at the end of `<body>`, then call `UI.init()`.
2. **Remove fights.** Delete or comment out your old global rules for `body` background and font, `button` and `a` colours, and any old sidebar/dock positioning. If something looks off, it is usually an old rule winning: search your CSS for that selector.
3. **Wrap your layout** in the shell: `.app` › `.side` + `.panel` › `.inner`. Move your menu links into `.navs` as `.nav` items (icon + `<span>` name). Add `.dock` for phones.
4. **Swap components class by class** (section 5): buttons → `.btn`, cards → `.card`, inputs → `.in`, lists → `.list` › `.row`, status labels → `.pill.p-bad / p-wait / p-ok`.
5. **Replace colours with tokens.** Anywhere your CSS has a hex colour, use a token instead (`var(--acc)`, `var(--tm)`, `var(--card)` …). Never type a raw colour in a page.
6. **Hook up behaviour:** your modals → `UI.openWindow()`, your menus → `UI.contextMenu()`, your notifications → `UI.toast()`, your search → `UI.setPalette()`.
7. **If your OS routes without `#hash` links** (React Router, Vue Router, etc.), call `UI.init({routeByHash:false})` and call `UI.nav.set('/path')` after each route change. Each `.nav` `href` must match what you pass.
8. **Check the rules** in section 7.

### Prompt to give an AI (Claude, etc.)

Attach this master file and your OS's code, then paste:

```text
Apply the attached "IDZ UI" design system to my web OS so it looks and behaves exactly like Interior Dezign Studio OS.
Rules:
- Use idz-ui.css and idz-ui.js exactly as given in the master file (Appendix A and B). Do not restyle them; adapt my markup to their class names.
- Keep every feature, page and piece of logic in my OS. Change only markup, classes and styling, and wire my existing actions to UI.openWindow, UI.menu/UI.contextMenu, UI.toast and UI.setPalette.
- Follow section 3 (steps) and section 7 (rules) of the master file. Use tokens, never raw colours. One accent only; status colours only for status.
- No backdrop-filter on anything that stays on screen; only windows, menus and search may blur.
- Shell: .app > .side + .panel > .inner on laptop, icon rail on iPad, .dock on phone (≤640px).
- Work in steps and stop after each for my OK: 1) audit what breaks the rules, 2) shell + navigation, 3) components, 4) pages one by one, 5) final check at 390×844, 820×1180, 1440×900 in light and dark.
My OS is built with: [HTML/JS | React | Vue | …]
```

---

## 4. Tokens (CSS variables)

Change a token once and every screen follows. Light values first, then dark.

### Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--acc` | `#0066CC` | same | Primary buttons, focus ring, selected things. White text on it passes 4.5:1. |
| `--acc-h` | `#0058B0` | same | Button hover (always darker). |
| `--link` | `var(--acc)` | `var(--acc-b)` `#4DA3FF` | Links and accent text. |
| `--tm` | `#1D1D1F` | white 92% | Main text. |
| `--tmu` | `#6E6E73` | 66% | Secondary text, labels. |
| `--tl` | `#76767B` | 60% | Hints and timestamps only. |
| `--bs` / `--bst` | black 8% / 14% | white 10% / 18% | Dividers / field outlines. |
| `--card` | white 74% | `#2C2C2E` 62% | Every card (no blur). |
| `--chrome` | `#F6F6F8` 80% | `#242426` 78% | Sidebar. |
| `--panel` | white 28% | dark 35% | The big page panel. |
| `--field` | white 72% | white 8% | Inputs, chips, icon buttons. |
| `--win` / `--menu` | 94% / 95% | 94% / 96% | Windows / menus (these may blur). |
| `--ok` `--wait` `--bad` | `#248A3D` `#B25000` `#D70015` | text: `#4CD964` `#FFB340` `#FF6961` | Paid/done · due soon · overdue/delete. Never the accent. |
| `--wall-base` | `#E9E7E4` | `#141416` | Behind the wallpaper; browser bar colour. |

**Accents** (pick one in settings; add more with `UI.init({accents:{name:[button,hover,darkText,tint]}})`):
Blue `#0066CC` · Graphite `#5B5B60` · Indigo `#4B49C8` · Teal `#00707E` · Walnut `#7A5C3E`.

### Type

| Token | Size | Use |
|---|---|---|
| `--fs-xs` | 12 | Badges, timestamps |
| `--fs-sm` | 14 | Labels, table cells, buttons |
| `--fs-md` | 16 | Body and **all inputs** (16 stops iPhone zoom) |
| `--fs-lg` | 20 | Card titles (`h2`) |
| `--fs-xl` | 28 | Page title on phone, numbers on phone |
| `--fs-2xl` | 40 | Page title (`h1`), big numbers (`.val`) |

Font: system (SF on Apple devices) → Inter. Titles 600 weight, −0.04em. Numbers use `.num` (tabular). `h1 em` = Instrument Serif italic, only for the person's name in a greeting.

### Space, shape, motion

- Spacing: 4 · 8 · 12 · 16 · 24 · 32 (`--sp1…6`). Card padding 22 (phone 16). Gap between cards 18 (phone 12).
- Radius: card 30 (Soft 22) · panel 40 · sidebar 34 · window 24 · field 12 · buttons/chips/search pill.
- Touch targets ≥ 44×44.
- Motion: press 200ms spring to 0.95 · windows 260ms · highlight 320ms · cards rise 950ms. Easing `--out` and `--spring`. Only `transform` and `opacity` animate.

---

## 5. Components (class reference)

| You want | Markup |
|---|---|
| Primary button | `<button class="btn"><svg class="i"><use href="#i-plus"/></svg>New</button>` |
| Secondary / quiet / delete | `.btn.o` · `.btn.q` · `.btn.del` |
| Round icon button | `<button class="ib" aria-label="Alerts"><svg class="i"><use href="#i-bell"/></svg><i></i></button>` (`<i>` = red dot) |
| Search bar that opens ⌘K | `<button class="search" data-ui-palette><svg class="i"><use href="#i-search"/></svg><span>Search…</span><kbd>⌘K</kbd></button>` |
| Card | `<div class="card">…</div>` |
| Card title with link | `<h2>Bills <a class="lk" href="#bills">See all</a></h2>` |
| Number tile | `<button class="card stat" data-tilt><div class="tile"><svg class="i"><use href="#i-bill"/></svg></div><div><div class="lbl">To collect</div><div class="val" data-roll="490000" data-format="lakh"></div><div class="sub">2 overdue</div></div></button>` |
| Grids | `.grid4` (4→2→2 columns) · `.grid3` · `.cols` (wide + narrow, stacks on iPad) · `.stack` |
| List of rows | `<div class="list"><div class="row" role="button" tabindex="0"><div class="ini">AK</div><div class="who"><b>Name</b><span>Detail</span></div><span class="pill p-bad">Late</span></div></div>` |
| Status label | `.pill` (neutral) · `.pill.p-bad` · `.pill.p-wait` · `.pill.p-ok` |
| Money / amount | `<div class="amt">₹1,20,000</div>` |
| Call / WhatsApp | `<a class="rd" href="tel:…">` · `<a class="rd wa" href="https://wa.me/…">` |
| Progress | `<div class="bar"><i style="width:72%"></i></div>` · split bar `.mini` |
| Filter chips | `<div class="chips"><button class="chip on">All <small>8</small></button>…</div>` |
| Segmented switch | `<div class="seg"><button class="on">Light</button><button>Dark</button></div>` |
| Stage stepper | `<div class="steps"><button class="done">New</button><button class="on">Site visit</button><button>Won</button></div>` |
| Form | `<div class="fg"><div class="f"><label for="n">Name</label><input class="in" id="n"></div><div class="f full">…</div></div>` |
| Settings row | `<div class="setrow"><div><b>Style</b><small>Hint</small></div> …control… </div>` |
| Empty state | `<div class="empty"><b>No leads</b>Add one to get started.</div>` |
| Page heading | `<div class="phead"><div><h1>Leads</h1><p>5 active</p></div></div>` |
| Phone top bar | `<div class="ph"><div class="mark">IDZ</div><div class="t">Leads</div><button class="ib" data-ui-palette>…</button></div>` (first thing in `.inner`; title appears when scrolled) |
| Laptop top bar | `<div class="top">search … <div class="grow"></div> buttons</div>` |
| Animate in | add `.rise` and `style="--i:2"` (stagger) |
| Hide on phone | `.hide-s` |
| App tiles grid | `<div class="tiles"><button><span class="tile">…icon…</span>Leads</button></div>` |

**Icons:** use `<svg class="i"><use href="#i-NAME"/></svg>`. Built in: home, users, doc, bill, site, cal, set, search, bell, plus, x, check, phone, chat, grid, copy, img, side, arrow, folder, trash. Add your own as `<symbol id="i-yourname" viewBox="0 0 24 24">…</symbol>` anywhere in the page: 24px, 1.8–2px stroke, round caps. Never emoji as icons.

---

## 6. JavaScript API

```js
UI.init({
  name: 'Interior Dezign', mark: 'IDZ',  // intro text; intro:false to skip it
  storageKey: 'my-os-prefs',             // where settings are saved
  defaults: { accent:'graphite' },       // first-visit settings
  routeByHash: true,                     // false if your router doesn't use #links
  palette: () => [ {label:'Go to Bills', icon:'bill', run(){…}} ]
});

UI.prefs.set({ theme:'dark' })          // style: soft|glass · theme: auto|light|dark · accent · motion: full|reduced · fold · frost (0–30)
UI.prefs.wallpaperFromFile(file)        // from <input type=file>; shrinks to 1600px
UI.prefs.set({ wallpaper:'' })          // back to the painted room
UI.prefs.get()

UI.nav.set('#bills')                    // move the sidebar/dock highlight

const w = UI.openWindow({ title:'Lead', body:'<…html or a Node…>', footer:'<button class="btn" data-ui-close>Done</button>', wide:false });
UI.closeWindow()                        // also: any element with data-ui-close
UI.windowOpen                           // true while a window is open

UI.contextMenu('.row[data-id]', el => [
  { label:'Open', icon:'users', run(){…} },
  null,                                 // divider
  { label:'Delete', icon:'trash', danger:true, run(){…} }
]);
UI.menu(items)                          // open an action sheet now (e.g. from the dock +)

UI.toast('Saved')
UI.toast('Lead deleted', () => undoIt())   // shows Undo for 5 s

UI.setPalette(() => items)              // ⌘K, Ctrl+K, "/" and [data-ui-palette] open it
UI.roll(container)                      // animate [data-roll] numbers after you redraw
UI.icon('bell', 20)                     // icon markup string
UI.esc(text)                            // escape text before putting it in HTML
```

`data-ui-fold` toggles the folded sidebar. `data-tilt` makes a card lean toward the mouse.

---

## 7. Rules (keep these and every OS stays consistent)

**Do**
- Use tokens for every colour, size and radius. No raw hex in pages.
- One accent at a time. Status uses only red/orange/green pills, never the accent.
- Text contrast ≥ 4.5:1 on the surface it actually sits on (24px+ text ≥ 3:1).
- Inputs at 16px, touch targets ≥ 44×44, safe-area padding on phones (already in the kit).
- Visible focus ring on every control (2px accent, 2px gap). Never remove it.
- Escape anything a user typed before putting it in HTML (`UI.esc`).
- Give every list an empty state, and every delete an Undo.

**Don't**
- Don't add `backdrop-filter` (live blur) to anything that stays on screen: sidebar, dock, panel, cards, rows. Only windows, menus and search may blur. (Live blur on permanent chrome dropped scrolling to ~14 fps; without it, 56–62.)
- Don't use bright or saturated fills, gradients on icons, gradient text, purple-blue gradients or emoji icons.
- Don't use a second accent, or the accent for status.
- Don't put grey text straight on the photo without a card or panel behind it.
- Don't animate anything except `transform` and `opacity`, and always respect Reduced motion.

**Check before you ship:** 390×844 phone, 820×1180 iPad, 1440×900 laptop · light and dark · Soft and Glass · Reduced motion on · nothing scrolls sideways · no console errors.

---

## 8. Notes

- Settings and wallpaper are saved in the browser of each device (localStorage). They don't sync between devices.
- The default wallpaper is a painted room drawn in CSS. Use your studio's own project photo for anything client-facing.
- The kit needs a modern browser (Safari 16.4+, Chrome/Edge 111+, Firefox 113+) for `color-mix()` and `100dvh`.


---

## Appendix A — idz-ui.css (complete)

Save as `idz-ui.css`.

```css
/* =====================================================================
   IDZ UI — the look of Interior Dezign Studio OS, as one reusable stylesheet
   Calm, Apple-like: neutral glass, one quiet accent, fixed status colours.
   Pair with idz-ui.js. Works with any HTML; no framework needed.
   Root classes (set by idz-ui.js from saved settings):
     html.glass | html.soft    style        html.dark          dark mode
     html.fold                 folded sidebar (laptop)  html.rm   reduced motion
   ===================================================================== */

/* ---------- 1. Tokens ---------- */
html{
 /* accent: one at a time, set by UI.prefs.accent (idz-ui.js writes these 4) */
 --acc:#0066CC;--acc-h:#0058B0;--acc-b:#4DA3FF;--acc-d:#0066CC;--link:var(--acc);
 /* text */
 --tm:#1D1D1F;--tmu:#6E6E73;--tl:#76767B;
 /* lines */
 --bs:rgba(0,0,0,.08);--bst:rgba(0,0,0,.14);
 /* status: fixed, never the accent */
 --ok:#248A3D;--bad:#D70015;--wait:#B25000;--badge:#D70015;
 --okt:#1F7A35;--badt:#C40012;--waitt:#A34A00;
 /* surfaces */
 --wall-base:#E9E7E4;--wall-blur:14px;
 --field:rgba(255,255,255,.72);--fieldb:rgba(0,0,0,.09);
 --card:rgba(255,255,255,.74);--edge:rgba(255,255,255,.85);
 --chrome:rgba(246,246,248,.80);--chrome-solid:rgba(250,250,252,.98);--side-ink:#1D1D1F;--side-sel:rgba(0,0,0,.07);
 --panel:rgba(255,255,255,.28);--panelb:rgba(255,255,255,.6);
 --win:rgba(251,251,253,.94);--menu:rgba(251,251,253,.95);--scrim:rgba(0,0,0,.28);
 --tilebg:color-mix(in srgb,var(--acc) 11%,#fff);--tileink:var(--acc);
 /* shape + depth */
 --r-card:30px;--r-panel:40px;--r-side:34px;--r-win:24px;--r-field:12px;--r-pill:999px;
 --sh:inset 0 1px 0 rgba(255,255,255,.7),0 1px 2px rgba(0,0,0,.04),0 14px 34px -20px rgba(0,0,0,.22);
 --shw:0 24px 60px -20px rgba(0,0,0,.28);
 /* spacing + type */
 --sp1:4px;--sp2:8px;--sp3:12px;--sp4:16px;--sp5:24px;--sp6:32px;--pc:22px;--gap:18px;
 --fs-xs:12px;--fs-sm:14px;--fs-md:16px;--fs-lg:20px;--fs-xl:28px;--fs-2xl:40px;
 --font:-apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,system-ui,sans-serif;
 --serif:"Instrument Serif",Georgia,serif;
 /* motion */
 --out:cubic-bezier(.16,1,.3,1);--spring:cubic-bezier(.34,1.56,.64,1);
 --t-press:.2s;--t-win:.26s;--t-pill:.32s;--t-rise:.95s;
 color-scheme:light}
html.dark{
 --tm:rgba(255,255,255,.92);--tmu:rgba(235,235,245,.66);--tl:rgba(235,235,245,.6);--link:var(--acc-b);
 --bs:rgba(255,255,255,.1);--bst:rgba(255,255,255,.18);--okt:#4CD964;--badt:#FF6961;--waitt:#FFB340;
 --wall-base:#141416;--field:rgba(255,255,255,.08);--fieldb:rgba(255,255,255,.12);
 --card:rgba(44,44,46,.62);--edge:rgba(255,255,255,.08);
 --chrome:rgba(36,36,38,.78);--chrome-solid:rgba(34,34,36,.97);--side-ink:rgba(255,255,255,.9);--side-sel:rgba(255,255,255,.12);
 --panel:rgba(20,20,22,.35);--panelb:rgba(255,255,255,.08);--win:rgba(38,38,40,.94);--menu:rgba(38,38,40,.96);--scrim:rgba(0,0,0,.45);
 --tilebg:color-mix(in srgb,var(--acc-b) 18%,#2C2C2E);--tileink:var(--acc-b);
 --sh:inset 0 1px 0 rgba(255,255,255,.06),0 14px 34px -20px rgba(0,0,0,.7);color-scheme:dark}
html.soft{--card:#fff;--edge:rgba(0,0,0,.06);--chrome:#F2F2F7;--panel:transparent;--panelb:transparent;--field:#fff;--wall-base:#F5F5F7;--r-card:22px;
 --sh:0 1px 2px rgba(0,0,0,.05),0 10px 28px -18px rgba(0,0,0,.2)}
html.soft.dark{--card:#1C1C1E;--chrome:#1C1C1E;--field:#2C2C2E;--wall-base:#000;--edge:rgba(255,255,255,.06)}

/* ---------- 2. Base ---------- */
*{box-sizing:border-box;margin:0;min-width:0}
html,body{height:100%}
body{font:400 var(--fs-md)/24px var(--font);color:var(--tm);background:var(--wall-base);overflow:hidden;-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent}
button,input,select,textarea{font:inherit;color:inherit}
button{cursor:pointer;border:0;background:none}
a{color:var(--link);text-decoration:none}
:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
svg.i,.ui svg,.side svg,.dock svg,.btn svg,.ib svg,.tile svg,.rd svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
.num{font-variant-numeric:tabular-nums}
.grow{flex:1}

/* ---------- 3. Wallpaper (blurred once, never live) ---------- */
.ui-wall{position:fixed;inset:-40px;z-index:-2;filter:blur(var(--wall-blur)) saturate(.7);background-repeat:no-repeat;
 /* default: a painted, sunlit room. Replace with a photo: UI.prefs.set({wallpaper:'data:…'}) or background-image in your own CSS */
 background-image:radial-gradient(60% 50% at 30% 30%,rgba(255,236,205,.95),transparent 70%),linear-gradient(90deg,transparent 18%,rgba(255,250,240,.9) 19%,rgba(255,250,240,.9) 37%,transparent 38%),radial-gradient(30% 18% at 72% 64%,#8A5A3C,transparent 70%),radial-gradient(26% 12% at 70% 70%,#B9805A,transparent 72%),radial-gradient(14% 30% at 90% 45%,#6F7F5A,transparent 70%),linear-gradient(180deg,#E7DACB 0%,#D9C8B4 58%,#A27C5C 60%,#8B6648 100%);
 background-size:100% 100%,100% 52%,100% 100%,100% 100%,100% 100%,100% 100%;background-position:0 0,0 8%,0 0,0 0,0 0,0 0}
.ui-wall.photo{background-size:cover;background-position:center}
.ui-wall::after{content:"";position:absolute;inset:0;background:radial-gradient(80% 60% at 50% 40%,transparent,rgba(0,0,0,.12))}
html.dark .ui-wall::after{background:rgba(0,0,0,.6)}
html.soft .ui-wall{display:none}

/* ---------- 4. Shell: sidebar + panel (laptop), rail (iPad), dock (phone) ---------- */
.app{display:flex;gap:18px;height:100dvh;padding:18px;max-width:1700px;margin:0 auto}
.side{position:relative;z-index:3;width:240px;flex:none;background:var(--chrome);color:var(--side-ink);border:1px solid var(--panelb);border-radius:var(--r-side);padding:16px;display:flex;flex-direction:column;gap:4px}
.logo{display:flex;align-items:center;gap:12px;padding:8px 8px 24px}
.mark{width:44px;height:44px;border-radius:14px;background:#fff;color:#1D1D1F;display:grid;place-items:center;font:700 15px/1 var(--font);letter-spacing:-.04em;flex:none;box-shadow:0 0 0 1px rgba(0,0,0,.08),0 2px 6px -2px rgba(0,0,0,.15)}
.logo b{display:block;font-size:14px;line-height:18px;font-weight:600}.logo small{font-size:12px;opacity:.72}
.navs{position:relative;display:flex;flex-direction:column;gap:4px}
.npill{position:absolute;left:0;top:0;height:46px;border-radius:var(--r-pill);background:var(--side-sel);opacity:0;transition:transform var(--t-pill) var(--out),height var(--t-pill) var(--out)}
.nav{position:relative;display:flex;align-items:center;gap:12px;height:46px;padding:0 12px;border-radius:var(--r-pill);font-size:14px;font-weight:500;color:var(--side-ink)}
.nav svg{color:var(--tmu);transition:transform .16s var(--out)}
.nav:hover{background:color-mix(in srgb,var(--side-sel) 60%,transparent)}
.nav.on{font-weight:600}.nav.on svg{color:var(--link)}
.cnt{margin-left:auto;background:var(--badge);color:#fff;font:600 12px/1 var(--font);font-style:normal;min-width:22px;height:22px;border-radius:11px;display:grid;place-items:center;padding:0 6px}
.foldbtn{margin-top:4px;color:var(--tmu)}
.me{display:flex;align-items:center;gap:12px;padding:16px 8px 4px;border-top:1px solid var(--bs);text-align:left;color:var(--side-ink)}
.me b{display:block;font-size:14px;line-height:18px}.me small{font-size:12px;opacity:.72}
.av{width:36px;height:36px;border-radius:50%;background:linear-gradient(180deg,#A6ACB9,#858A96);color:#fff;display:grid;place-items:center;font-weight:600;font-size:14px;flex:none}
.panel{flex:1;position:relative;background:var(--panel);border:1px solid var(--panelb);border-radius:var(--r-panel);overflow:auto;scrollbar-width:none}
.panel::-webkit-scrollbar{display:none}
.inner{padding:32px;display:flex;flex-direction:column;gap:var(--gap);max-width:1440px;margin:0 auto}
.top{display:flex;align-items:center;gap:12px}
.ph{display:none}
.dock,.ui-fade{display:none}

/* ---------- 5. Type ---------- */
h1{font-size:var(--fs-2xl);line-height:44px;font-weight:600;letter-spacing:-.04em}
h1 em{font-family:var(--serif);font-weight:400;letter-spacing:-.01em;font-size:1.15em}
h2{font-size:var(--fs-lg);line-height:28px;font-weight:600;letter-spacing:-.02em;display:flex;align-items:center;gap:8px;margin-bottom:8px}
h2 .lk{margin:-8px 0 -8px auto;padding:0 0 0 12px;min-height:44px;display:inline-flex;align-items:center;font-size:14px;font-weight:600;color:var(--link)}
.lbl{font-size:14px;color:var(--tmu);font-weight:500}
.sub{font-size:12px;line-height:16px;color:var(--tl)}
.val{font-size:var(--fs-2xl);line-height:44px;font-weight:600;letter-spacing:-.04em;font-variant-numeric:tabular-nums;white-space:nowrap}
.phead{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap}.phead p{color:var(--tmu);font-size:14px}

/* ---------- 6. Controls ---------- */
.btn{height:44px;border-radius:var(--r-pill);background:var(--acc);color:#fff;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:0 22px;font-weight:600;font-size:14px;white-space:nowrap;flex:none;box-shadow:0 1px 2px rgba(0,0,0,.12);transition:transform var(--t-press) var(--spring),background .2s}
.btn:hover{background:var(--acc-h)}
.btn:active,.ib:active,.chip:active{transform:scale(.95)}
.btn svg{width:20px;height:20px}
.btn.o{background:var(--field);border:1px solid var(--fieldb);color:var(--tm);box-shadow:none}
.btn.q{background:none;color:var(--tmu);padding:0 14px;box-shadow:none}.btn.q:hover{background:var(--field)}
.btn.del{background:none;color:var(--badt);padding:0 14px;box-shadow:none}
.btn[disabled]{background:#9A9A9F;box-shadow:none;cursor:default}
.ib{width:44px;height:44px;border-radius:50%;background:var(--field);border:1px solid var(--fieldb);display:grid;place-items:center;position:relative;flex:none;transition:transform var(--t-press) var(--spring)}
.ib i{position:absolute;top:8px;right:9px;width:9px;height:9px;border-radius:50%;background:var(--badge);border:2px solid #fff}
.search{flex:1;max-width:420px;height:44px;border-radius:var(--r-pill);background:var(--field);border:1px solid var(--fieldb);display:flex;align-items:center;gap:8px;padding:0 16px;color:var(--tmu);font-size:14px;white-space:nowrap;overflow:hidden}
.search span{overflow:hidden;text-overflow:ellipsis}
kbd{margin-left:auto;font:500 12px var(--font);border:1px solid var(--bst);border-radius:6px;padding:1px 6px}
.chips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px}
.chip{flex:none;height:40px;border-radius:var(--r-pill);padding:0 16px;background:var(--field);border:1px solid var(--fieldb);font-size:14px;font-weight:500;white-space:nowrap;display:inline-flex;align-items:center;gap:6px;transition:transform var(--t-press) var(--spring)}
.chip.on{background:#1D1D1F;color:#fff;border-color:transparent}html.dark .chip.on{background:#F5F5F7;color:#1D1D1F}
.chip small{opacity:.7;font-size:12px}
.seg{display:inline-flex;background:var(--field);border:1px solid var(--fieldb);border-radius:var(--r-pill);padding:3px;gap:2px}
.seg button{height:38px;padding:0 16px;border-radius:var(--r-pill);font-size:14px;font-weight:500;color:var(--tmu)}
.seg button.on{background:var(--acc);color:#fff}
.sw{width:44px;height:44px;border-radius:50%;border:3px solid transparent;display:grid;place-items:center}.sw.on{border-color:var(--tm)}
.sw i{width:30px;height:30px;border-radius:50%;display:block}
.f{display:grid;gap:6px}.f label,.flab{font-size:14px;font-weight:500;color:var(--tmu)}
.in{height:44px;border-radius:var(--r-field);background:var(--field);border:1px solid var(--fieldb);padding:0 12px;font-size:16px;width:100%}
textarea.in{height:88px;padding:10px 12px;resize:vertical}
.in:focus{border-color:var(--acc);outline:none;box-shadow:0 0 0 3px color-mix(in srgb,var(--acc) 22%,transparent)}
.fg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.fg .full{grid-column:1/-1}
input[type=range],input[type=checkbox]{accent-color:var(--acc)}
.steps{display:flex;gap:6px;flex-wrap:wrap}
.steps button{height:36px;padding:0 14px;border-radius:var(--r-pill);font-size:13px;font-weight:500;background:var(--field);border:1px solid var(--fieldb);color:var(--tmu)}
.steps .done{background:color-mix(in srgb,var(--acc) 13%,transparent);color:var(--link);border-color:transparent}
.steps .on{background:var(--acc);color:#fff;border-color:transparent}.steps .lost.on{background:var(--bad)}

/* ---------- 7. Content ---------- */
.card{background:var(--card);border:1px solid var(--edge);border-radius:var(--r-card);box-shadow:var(--sh);padding:var(--pc)}
.grid4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--gap)}
.grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--gap)}
.cols{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:var(--gap);align-items:start}
.stack{display:flex;flex-direction:column;gap:var(--gap)}
.stat{display:flex;flex-direction:column;gap:12px;text-align:left;transition:transform .3s var(--out)}
.tile{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:var(--tilebg);color:var(--tileink);flex:none}
.mini{display:flex;gap:3px;height:6px;margin-top:14px}.mini i{display:block;height:100%;border-radius:3px;min-width:6px}
.list .row{display:flex;align-items:center;gap:12px;margin:0 -12px;padding:12px;border-radius:18px;position:relative;cursor:pointer;text-align:left;transition:background .15s,transform .2s var(--out)}
.list .row+.row::before{content:"";position:absolute;left:12px;right:12px;top:0;border-top:1px solid var(--bs);transition:opacity .15s}
@media (hover:hover){.list .row:hover{background:color-mix(in srgb,var(--acc-b) 10%,var(--field))}.list .row:hover::before,.list .row:hover+.row::before{opacity:0}}
.row.pressing{transform:scale(.97)}
.who{flex:1;min-width:0}
.who b{display:block;font-weight:600;line-height:22px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.who span{display:block;font-size:14px;color:var(--tmu);line-height:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ini{width:44px;height:44px;border-radius:14px;background:linear-gradient(180deg,#A6ACB9,#858A96);color:#fff;display:grid;place-items:center;font-weight:600;font-size:14px;flex:none}
.rd{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--ok) 13%,transparent);color:var(--okt);flex:none}
.rd.wa{background:var(--field);color:var(--tmu);border:1px solid var(--fieldb)}.rd svg{width:20px;height:20px}
.pill{font-size:12px;font-weight:600;line-height:16px;padding:4px 10px;border-radius:var(--r-pill);white-space:nowrap;flex:none;background:var(--field);color:var(--tmu);border:1px solid var(--bs)}
.p-bad,.p-wait,.p-ok{border-color:transparent}
.p-bad{background:color-mix(in srgb,var(--bad) 11%,transparent);color:var(--badt)}
.p-wait{background:color-mix(in srgb,var(--wait) 12%,transparent);color:var(--waitt)}
.p-ok{background:color-mix(in srgb,var(--ok) 11%,transparent);color:var(--okt)}
.p-bad::before,.p-wait::before,.p-ok::before{content:"";display:inline-block;width:5px;height:5px;border-radius:50%;background:currentColor;margin-right:6px;vertical-align:1px}
.amt{font-weight:600;font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
.bar{height:8px;border-radius:4px;background:var(--bs);overflow:hidden;margin-top:8px}.bar i{display:block;height:100%;border-radius:4px;background:var(--acc)}
.empty{text-align:center;padding:32px 16px;color:var(--tmu)}.empty b{display:block;color:var(--tm);font-size:16px;margin-bottom:4px}
.setrow{display:flex;align-items:center;gap:16px;padding:14px 0;border-top:1px solid var(--bs);flex-wrap:wrap}
.setrow:first-of-type{border-top:0}.setrow>div:first-child{flex:1;min-width:180px}.setrow small{display:block;color:var(--tl);font-size:12px;line-height:16px}
.tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px 8px}
.tiles button{display:flex;flex-direction:column;align-items:center;gap:8px;font-size:13px;font-weight:500}
.tiles .tile{width:60px;height:60px;border-radius:18px;box-shadow:inset 0 0 0 1px var(--bs)}

/* ---------- 8. Windows, sheets, menus, search, toast ---------- */
.scrim{position:fixed;inset:0;background:var(--scrim);z-index:50;opacity:0;transition:opacity var(--t-win)}
@media (hover:hover){.scrim{-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}}
.scrim.show{opacity:1}
.win{position:fixed;left:50%;top:50%;z-index:51;width:min(560px,calc(100vw - 32px));max-height:calc(100dvh - 48px);display:flex;flex-direction:column;
 background:var(--win);-webkit-backdrop-filter:blur(24px) saturate(160%);backdrop-filter:blur(24px) saturate(160%);border:1px solid var(--panelb);border-radius:var(--r-win);box-shadow:var(--shw);
 transform:translate(-50%,-50%) scale(.86);opacity:0;transition:transform var(--t-win) var(--out),opacity var(--t-win)}
.win.wide{width:min(820px,calc(100vw - 32px))}
.win.show{transform:translate(-50%,-50%) scale(1);opacity:1}
.win.pal{top:12vh;transform:translate(-50%,0) scale(.96)}.win.pal.show{transform:translate(-50%,0) scale(1)}
.wh{display:flex;align-items:center;gap:12px;padding:16px 16px 12px 24px}
.wh h3{font-size:20px;line-height:28px;font-weight:600;letter-spacing:-.02em;flex:1}
.wb{padding:4px 24px 16px;overflow:auto;display:flex;flex-direction:column;gap:16px}
.wf{display:flex;gap:8px;padding:12px 16px 16px;border-top:1px solid var(--bs);flex-wrap:wrap;align-items:center}
.grab{display:none}
.palin{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--bs)}
.palin input{flex:1;height:44px;border:0;background:none;font-size:18px;outline:none}
.res{max-height:min(420px,60dvh);overflow:auto;padding:8px}
.res button{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border-radius:14px;text-align:left}
.res button.on{background:var(--acc);color:#fff}.res button.on span{color:rgba(255,255,255,.85)}
.res span{font-size:14px;color:var(--tmu)}.res small{margin-left:auto;font-size:12px;opacity:.7}.res svg{width:20px;height:20px}
.cmenu{position:fixed;z-index:70;min-width:230px;padding:6px;border-radius:16px;background:var(--menu);-webkit-backdrop-filter:blur(24px) saturate(160%);backdrop-filter:blur(24px) saturate(160%);border:1px solid var(--panelb);box-shadow:var(--shw);opacity:0;transform:scale(.94);transform-origin:top left;transition:opacity .14s,transform .22s var(--out)}
.cmenu.show{opacity:1;transform:none}
.cmenu button,.sheetmenu button{display:flex;align-items:center;gap:12px;width:100%;height:42px;padding:0 12px;border-radius:10px;font-size:14px;font-weight:500;text-align:left}
.cmenu button:hover,.cmenu button:focus-visible{background:var(--acc);color:#fff;outline:none}
.cmenu svg,.sheetmenu svg{width:18px;height:18px}
.cmenu hr{border:0;border-top:1px solid var(--bs);margin:4px 6px}
.cmenu .danger,.sheetmenu .danger{color:var(--badt)}.cmenu .danger:hover,.cmenu .danger:focus-visible{background:var(--bad);color:#fff}
.sheetmenu{display:flex;flex-direction:column}.sheetmenu button{height:54px;font-size:16px;border-radius:0;border-bottom:1px solid var(--bs)}.sheetmenu button:last-child{border:0}
.toast{position:fixed;left:50%;bottom:28px;z-index:60;white-space:nowrap;transform:translate(-50%,20px);opacity:0;pointer-events:none;background:rgba(29,29,31,.94);color:#fff;border-radius:var(--r-pill);padding:6px 20px;display:flex;align-items:center;gap:12px;font-size:14px;box-shadow:var(--shw);transition:.26s var(--out)}
.toast.show{opacity:1;transform:translate(-50%,0);pointer-events:auto}
.toast button{display:none;height:36px;padding:0 14px;border-radius:var(--r-pill);color:#4DA3FF;font-weight:600}
.toast.undo{padding-right:6px}.toast.undo button{display:block}

/* ---------- 9. Motion ---------- */
.rise{animation:ui-rise var(--t-rise) var(--out) both;animation-delay:calc(var(--i,0)*45ms)}
@keyframes ui-rise{from{opacity:0;transform:translateY(22px) perspective(900px) rotateX(8deg)}}
@property --r{syntax:'<length>';inherits:false;initial-value:0px}
.ui-intro{position:fixed;inset:0;z-index:100;display:grid;place-content:center;justify-items:center;gap:18px;background:#0B0B0C;color:#fff;cursor:pointer;
 -webkit-mask:radial-gradient(circle at 50% 46%,transparent var(--r),#000 calc(var(--r) + 1px));mask:radial-gradient(circle at 50% 46%,transparent var(--r),#000 calc(var(--r) + 1px));
 transition:--r 1.05s cubic-bezier(.7,0,.2,1),opacity .35s 1s}
.ui-intro.open{--r:160vmax;opacity:0;pointer-events:none}
.ui-intro .mark{width:76px;height:76px;border-radius:24px;font-size:24px;animation:ui-pop .8s var(--spring) both}
@keyframes ui-pop{from{opacity:0;transform:scale(.5)}}
.ui-intro .iname{font:italic 400 40px/1.1 var(--serif);text-align:center}
.ui-intro .iname span{display:inline-block;animation:ui-rise .7s var(--out) both}
.ui-intro small{font-size:12px;opacity:.55;animation:ui-rise .6s 1s var(--out) both}
html.rm *,html.rm *::before{animation:none!important;transition:none!important}
html.rm .ui-intro{display:none}

/* ---------- 10. iPad: icon rail ---------- */
/* the same folded rules repeat below for html.fold on laptops */
@media (max-width:1180px){
 .side{width:76px;padding:12px 10px;align-items:center}
 .logo{padding:4px 0 16px}.logo>div:not(.mark),.nav span,.me div{display:none}
 .nav{width:52px;height:52px;padding:0;justify-content:center}.npill{height:52px}
 .nav .cnt{position:absolute;top:6px;right:6px;min-width:0;width:11px;height:11px;padding:0;font-size:0;border:2px solid var(--chrome)}
 .navs{align-items:center}.me{padding:12px 0 0;border:0}.foldbtn{display:none!important}
 .inner{padding:24px}.grid4{grid-template-columns:repeat(2,minmax(0,1fr))}.cols{grid-template-columns:minmax(0,1fr)}kbd{display:none}
}
@media (min-width:1181px){
 html.fold .side{width:76px;padding:12px 10px;align-items:center}
 html.fold .logo{padding:4px 0 16px}html.fold .logo>div:not(.mark),html.fold .nav span,html.fold .me div{display:none}
 html.fold .nav{width:52px;height:52px;padding:0;justify-content:center}html.fold .npill{height:52px}
 html.fold .nav .cnt{position:absolute;top:6px;right:6px;min-width:0;width:11px;height:11px;padding:0;font-size:0;border:2px solid var(--chrome)}
 html.fold .navs{align-items:center}html.fold .me{padding:12px 0 0;border:0}html.fold .foldbtn svg{transform:scaleX(-1)}
}
/* name bubble beside a folded icon */
@media (hover:hover) and (min-width:641px){
 html.fold .nav:hover span,.ui-railtips .nav:hover span{display:block!important;position:absolute;left:calc(100% + 20px);top:50%;transform:translateY(-50%);background:var(--menu);color:var(--tm);padding:6px 12px;border-radius:var(--r-pill);font-size:13px;font-weight:600;white-space:nowrap;box-shadow:var(--shw);pointer-events:none;z-index:5}
}

/* ---------- 11. Phone: full-screen app + floating dock ---------- */
@media (max-width:640px){
 html{--pc:16px;--gap:12px}
 .app{padding:0;display:block}.side,.top{display:none}
 .panel{border-radius:0;border:0;height:100dvh;background:linear-gradient(180deg,rgba(255,255,255,.4),rgba(255,255,255,.22))}
 html.dark .panel{background:rgba(20,20,22,.3)}html.soft .panel{background:none}
 .inner{padding:0 16px calc(120px + env(safe-area-inset-bottom))}
 .ph{display:flex;align-items:center;gap:10px;position:sticky;top:0;z-index:5;margin:0 -16px;padding:calc(10px + env(safe-area-inset-top)) 16px 10px;transition:background .2s}
 .ph.stuck{background:color-mix(in srgb,var(--wall-base) 94%,transparent);box-shadow:0 1px 0 var(--bs)}
 .ph .mark{width:40px;height:40px;border-radius:12px;font-size:14px}
 .ph .t{flex:1;font-weight:600;font-size:17px;opacity:0;transition:opacity .2s;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ph.stuck .t{opacity:1}
 h1{font-size:var(--fs-xl);line-height:34px}
 .val{font-size:var(--fs-xl);line-height:32px}.tile{width:36px;height:36px;border-radius:12px}.stat .tile svg{width:20px;height:20px}.stat{gap:8px}
 .grid3 .val{font-size:20px;line-height:28px}
 .fg{grid-template-columns:minmax(0,1fr)}.hide-s{display:none!important}
 .list .row{margin:0 -8px;padding:12px 8px}.list .row+.row::before{left:8px;right:8px}
 .dock{display:flex;position:fixed;left:16px;right:16px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:20;height:72px;border-radius:36px;background:var(--chrome-solid);border:1px solid var(--bs);box-shadow:0 10px 30px -12px rgba(0,0,0,.3);justify-content:space-around;align-items:center}
 .dock a,.dock button{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;color:var(--tmu);position:relative;transition:transform var(--t-press) var(--spring)}
 .dock a:active,.dock button:active{transform:scale(.92)}
 .dock .on{background:var(--side-sel);color:var(--link)}
 .dock .add{width:58px;height:58px;background:var(--acc);color:#fff}.dock .add svg{width:28px;height:28px;stroke-width:2.4}
 .dock .cnt{position:absolute;top:4px;right:4px;min-width:18px;height:18px;border-radius:9px;font-size:11px;padding:0 4px;border:2px solid var(--chrome-solid)}
 .ui-fade{display:block;position:fixed;left:0;right:0;bottom:0;height:120px;pointer-events:none;z-index:19;background:linear-gradient(180deg,transparent,color-mix(in srgb,var(--wall-base) 92%,transparent) 55%)}
 /* windows become bottom sheets; search drops from the top */
 .win,.win.wide{left:0;right:0;top:auto;bottom:0;width:100%;max-height:92dvh;border-radius:var(--r-win) var(--r-win) 0 0;transform:translateY(100%);opacity:1;padding-bottom:env(safe-area-inset-bottom)}
 .win.show{transform:translateY(0)}
 .win.pal{top:0;bottom:auto;border-radius:0 0 var(--r-win) var(--r-win);transform:translateY(-100%);padding-top:env(safe-area-inset-top)}.win.pal.show{transform:translateY(0)}
 .grab{display:block;width:40px;height:5px;border-radius:3px;background:var(--bst);margin:8px auto 0}
 .wh{background:var(--win);border-radius:var(--r-win) var(--r-win) 0 0}
 .wb{padding:4px 16px 16px}.wf .grow{display:none}.wf .btn{flex:1 1 auto;padding:0 12px}.wf .btn:last-child{flex-basis:100%;order:-1}
 .toast{bottom:calc(104px + env(safe-area-inset-bottom))}
}
@media print{.side,.top,.dock,.ui-fade,.ph,.ui-wall{display:none}body{overflow:visible;background:#fff}.panel{overflow:visible;border:0;background:none}}
```

## Appendix B — idz-ui.js (complete)

Save as `idz-ui.js`.

```js
/* =====================================================================
   IDZ UI — behaviour for idz-ui.css. Plain JavaScript, no dependencies.
   Load after your HTML:  <script src="idz-ui.js"></script>  then  UI.init({...})
   Everything is optional; call only what your OS needs.
   ===================================================================== */
(function(){
'use strict';
const R=document.documentElement,$=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}};
const icon=(n,size)=>`<svg class="i"${size?` style="width:${size}px;height:${size}px"`:''} aria-hidden="true"><use href="#i-${n}"/></svg>`;

/* ---------- accents: [button, hover, light/dark-mode text, chrome tint] ---------- */
const ACCENTS={blue:['#0066CC','#0058B0','#4DA3FF','#0066CC'],graphite:['#5B5B60','#48484C','#AEAEB2','#5B5B60'],indigo:['#4B49C8','#3E3CAB','#8E8CFF','#4B49C8'],teal:['#00707E','#005C68','#5AC8D8','#00707E'],walnut:['#7A5C3E','#654B32','#C9A27C','#7A5C3E']};

/* ---------- settings: style, theme, accent, motion, fold, frost, wallpaper ---------- */
let KEY='idz-ui-prefs',P={style:'glass',theme:'auto',accent:'blue',motion:'full',fold:false,frost:14},WALL='';
const mq=matchMedia('(prefers-color-scheme: dark)'),rmq=matchMedia('(prefers-reduced-motion: reduce)');
function apply(){
 const dark=P.theme==='dark'||(P.theme==='auto'&&(R.dataset.theme?R.dataset.theme==='dark':mq.matches));
 R.classList.toggle('dark',dark);R.classList.toggle('soft',P.style==='soft');R.classList.toggle('glass',P.style!=='soft');
 R.classList.toggle('rm',P.motion==='reduced'||rmq.matches);R.classList.toggle('fold',!!P.fold);
 if(!ACCENTS[P.accent])P.accent='blue';const a=ACCENTS[P.accent];
 ['--acc','--acc-h','--acc-b','--acc-d'].forEach((k,i)=>R.style.setProperty(k,a[i]));
 R.style.setProperty('--wall-blur',P.frost+'px');
 const w=$('.ui-wall');if(w){w.classList.toggle('photo',!!WALL);w.style.backgroundImage=WALL?`url("${WALL}")`:''}
 const m=$('meta[name=theme-color]');if(m)m.content=getComputedStyle(R).getPropertyValue('--wall-base').trim();
 nav.move(false);
}
const prefs={
 get:()=>({...P,wallpaper:WALL}),
 set(o){if('wallpaper' in o){WALL=o.wallpaper||'';try{WALL?localStorage.setItem(KEY+'-wall',WALL):localStorage.removeItem(KEY+'-wall')}catch(e){toast('Photo too large to keep after closing')}}
  Object.keys(P).forEach(k=>{if(k in o)P[k]=o[k]});store.set(KEY,P);apply()},
 /* shrink a chosen image file to 1600px and use it as wallpaper */
 wallpaperFromFile(file){return new Promise(res=>{if(!file)return res(false);const img=new Image();img.onload=()=>{const k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(img.src);prefs.set({wallpaper:c.toDataURL('image/jpeg',.82)});res(true)};img.onerror=()=>res(false);img.src=URL.createObjectURL(file)})},
 accents:ACCENTS
};

/* ---------- sidebar highlight that glides, never jumps ---------- */
const nav={ready:false,
 move(anim){const navs=$('.navs'),p=navs&&$('.npill',navs),a=navs&&$('.nav.on',navs);if(!p)return;
  if(!a||!a.offsetParent){p.style.opacity=0;return}
  const y=a.offsetTop,h=a.offsetHeight,w=a.offsetWidth,l=a.offsetLeft,d=p.dataset;
  if(d.y==y&&d.h==h&&d.w==w&&d.l==l&&p.style.opacity==='1')return;
  const glide=nav.ready&&anim!==false&&!R.classList.contains('rm');
  if(!glide)p.style.transition='none';
  p.style.opacity=1;p.style.transform=`translateY(${y}px)`;p.style.height=h+'px';p.style.width=w+'px';p.style.left=l+'px';Object.assign(d,{y,h,w,l});
  if(!glide){p.offsetHeight;p.style.transition=''}nav.ready=true},
 /* mark the link whose href matches (e.g. '#bills'); also updates the phone dock */
 set(href){$$('.navs .nav[href],.dock a[href]').forEach(a=>{const on=a.getAttribute('href')===href;a.classList.toggle('on',on);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});nav.move()}
};

/* ---------- windows (centred on laptop, bottom sheets on phone) ---------- */
let W=null,lastFocus=null,PT=null,suppress=false;
document.addEventListener('pointerdown',e=>{PT={x:e.clientX,y:e.clientY}},true);
function openWindow({title='',body='',footer='',wide=false,cls='',onClose}={}){
 closeWindow(true);lastFocus=document.activeElement;
 const sc=document.createElement('div');sc.className='scrim';sc.onclick=()=>{if(!suppress)closeWindow()};
 const w=document.createElement('div');w.className='win'+(wide?' wide':'')+(cls?' '+cls:'');w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.setAttribute('aria-label',title||'Window');
 w.innerHTML=`<div class="grab"></div>${title?`<div class="wh"><h3>${esc(title)}</h3><button class="ib" data-ui-close aria-label="Close">${icon('x')}</button></div>`:''}<div class="wb"></div>${footer?'<div class="wf"></div>':''}`;
 const put=(el,c)=>{if(c instanceof Node)el.append(c);else el.innerHTML=c};
 put($('.wb',w),body);if(footer)put($('.wf',w),footer);
 document.body.append(sc,w);W={w,sc,onClose};
 if(PT&&!cls.includes('pal')&&innerWidth>640){const r=w.getBoundingClientRect();w.style.transformOrigin=`${Math.max(0,Math.min(100,(PT.x-r.left)/r.width*100))}% ${Math.max(0,Math.min(100,(PT.y-r.top)/r.height*100))}%`}
 requestAnimationFrame(()=>{sc.classList.add('show');w.classList.add('show');const f=$('input:not([type=checkbox]):not([type=range]):not([type=hidden]),select,textarea',w);(f&&matchMedia('(hover:hover)').matches?f:$('[data-ui-close]',w)||w)?.focus?.()});
 return w;
}
function closeWindow(now){if(!W)return;const{w,sc,onClose}=W;W=null;if(now||R.classList.contains('rm')){w.remove();sc.remove()}else{w.classList.remove('show');sc.classList.remove('show');setTimeout(()=>{w.remove();sc.remove()},280)}onClose?.();lastFocus?.focus?.()}

/* ---------- context menu (right-click) / action sheet (press and hold) ---------- */
let CM=null,lpT=null;
const isTouchUI=()=>innerWidth<=640||matchMedia('(pointer:coarse)').matches;
/* items: [{label, icon, run, danger}] or null for a divider */
function menu(items,x,y){
 if(W||!items||!items.length)return;closeMenu();
 const btn=(it,i)=>it?`<button role="menuitem" data-mi="${i}" class="${it.danger?'danger':''}">${it.icon?icon(it.icon):''}${esc(it.label)}</button>`:'<hr>';
 if(x==null||isTouchUI()){const w=openWindow({body:`<div class="sheetmenu" role="menu">${items.map((it,i)=>it?btn(it,i):'').join('')}</div>`});
  $('.wb',w).onclick=e=>{const b=e.target.closest('[data-mi]');if(b){closeWindow(true);items[+b.dataset.mi].run?.()}};return}
 const m=document.createElement('div');m.className='cmenu';m.setAttribute('role','menu');m.innerHTML=items.map(btn).join('');document.body.append(m);
 const r=m.getBoundingClientRect();m.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+'px';m.style.top=Math.max(8,Math.min(y,innerHeight-r.height-8))+'px';
 requestAnimationFrame(()=>m.classList.add('show'));CM=m;$('button',m)?.focus();
 m.onclick=e=>{const b=e.target.closest('[data-mi]');if(b){closeMenu();items[+b.dataset.mi].run?.()}};
}
function closeMenu(){if(CM){CM.remove();CM=null}}
const menuRules=[];
/* UI.contextMenu('.row[data-id]', el => [ {label:'Open',icon:'x',run(){...}}, null, {label:'Delete',danger:true,run(){...}} ]) */
function contextMenu(selector,getItems){menuRules.push([selector,getItems])}
const ruleFor=t=>{for(const [s,g] of menuRules){const el=t.closest(s);if(el&&!el.closest('.win'))return[el,g]}return null};
document.addEventListener('contextmenu',e=>{const m=ruleFor(e.target);if(!m)return;e.preventDefault();if(W)return;menu(m[1](m[0]),e.clientX,e.clientY)});
document.addEventListener('pointerdown',e=>{
 if(CM&&!e.target.closest('.cmenu'))closeMenu();
 const m=ruleFor(e.target);if(!m||e.pointerType==='mouse'||e.target.closest('a,button:not(.row):not(.site),input'))return;const el=m[0];
 el.classList.add('pressing');clearTimeout(lpT);
 lpT=setTimeout(()=>{el.classList.remove('pressing');if(W)return;suppress=true;setTimeout(()=>suppress=false,700);navigator.vibrate?.(8);menu(m[1](el))},480);
 const end=()=>{clearTimeout(lpT);el.classList.remove('pressing');['pointerup','pointerleave','pointercancel'].forEach(t=>el.removeEventListener(t,end))};
 ['pointerup','pointerleave','pointercancel'].forEach(t=>el.addEventListener(t,end));
});
document.addEventListener('click',e=>{if(suppress){suppress=false;e.preventDefault();e.stopPropagation()}},true);
addEventListener('scroll',closeMenu,true);addEventListener('resize',()=>{closeMenu();nav.move(false)});

/* ---------- toast with optional Undo ---------- */
let tEl,tT,undoFn=null;
function toast(msg,undo){
 if(!tEl){tEl=document.createElement('div');tEl.className='toast';tEl.setAttribute('role','status');tEl.innerHTML='<span></span><button type="button">Undo</button>';document.body.append(tEl);
  $('button',tEl).onclick=()=>{const f=undoFn;undoFn=null;tEl.classList.remove('show');f?.()}}
 $('span',tEl).textContent=msg;undoFn=undo||null;tEl.classList.toggle('undo',!!undo);tEl.classList.add('show');clearTimeout(tT);tT=setTimeout(()=>{tEl.classList.remove('show');undoFn=null},undo?5000:2400);
}

/* ---------- command palette (⌘K / Ctrl+K and /) ---------- */
let paletteSource=()=>[];
/* UI.setPalette(() => [{label, sub, kind, icon, run}]) */
function palette(){
 const w=openWindow({cls:'pal',body:`<div class="palin">${icon('search')}<input placeholder="Search or type a command" autocomplete="off" aria-label="Search"><kbd>Esc</kbd></div><div class="res" role="listbox"></div>`});
 $('.wb',w).style.padding='0';const q=$('input',w),res=$('.res',w);let sel=0,items=[];
 const draw=()=>{const t=q.value.toLowerCase().trim();items=paletteSource().filter(x=>!t||(x.label+' '+(x.sub||'')).toLowerCase().includes(t)).slice(0,30);sel=Math.min(sel,Math.max(0,items.length-1));
  res.innerHTML=items.map((x,i)=>`<button role="option" class="${i===sel?'on':''}" data-pi="${i}">${x.icon?icon(x.icon,20):''}<div class="who"><b style="font-weight:500">${esc(x.label)}</b>${x.sub?`<span>${esc(x.sub)}</span>`:''}</div>${x.kind?`<small>${esc(x.kind)}</small>`:''}</button>`).join('')||'<div class="empty">No matches</div>';
  $('.on',res)?.scrollIntoView({block:'nearest'})};
 const go=i=>{const r=items[i]?.run;closeWindow(true);r?.()};
 q.oninput=()=>{sel=0;draw()};
 q.onkeydown=e=>{if(e.key==='ArrowDown'){sel=Math.min(sel+1,items.length-1);draw();e.preventDefault()}else if(e.key==='ArrowUp'){sel=Math.max(sel-1,0);draw();e.preventDefault()}else if(e.key==='Enter')go(sel)};
 res.onclick=e=>{const b=e.target.closest('[data-pi]');if(b)go(+b.dataset.pi)};
 draw();setTimeout(()=>q.focus(),30);
}

/* ---------- keyboard: ⌘K, /, Esc, Tab stays in windows, arrows in menus ---------- */
document.addEventListener('keydown',e=>{
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();palette();return}
 if(CM){if(e.key==='Escape'){closeMenu();return}if(/Arrow(Down|Up)/.test(e.key)){e.preventDefault();const b=$$('button',CM),i=b.indexOf(document.activeElement);b[(i+(e.key==='ArrowDown'?1:-1)+b.length)%b.length].focus();return}}
 if(e.key==='Escape'&&W){closeWindow();return}
 if(e.key==='Tab'&&W){const f=$$('a[href],button:not([disabled]),input:not([type=hidden]),select,textarea,[tabindex="0"]',W.w).filter(x=>x.offsetParent!==null);if(f.length){const i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f.at(-1).focus()}else if(!e.shiftKey&&(i===f.length-1||i<0)){e.preventDefault();f[0].focus()}}return}
 const r=e.target.closest?.('[role=button]');if(r&&(e.key==='Enter'||e.key===' ')&&!/INPUT|TEXTAREA|SELECT|BUTTON|A/.test(e.target.tagName)){e.preventDefault();r.click();return}
 if(W||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable)return;
 if(e.key==='/'){e.preventDefault();palette()}
});
document.addEventListener('click',e=>{if(e.target.closest('[data-ui-close]'))closeWindow();if(e.target.closest('[data-ui-palette]'))palette();if(e.target.closest('[data-ui-fold]'))prefs.set({fold:!P.fold})});

/* ---------- motion helpers ---------- */
/* count a number up like a reel: <div data-roll="490000" data-format="lakh">…</div> */
const FORMATS={int:v=>String(Math.round(v)),lakh:n=>n>=1e7?'₹'+(+(n/1e7).toFixed(1))+'Cr':n>=1e5?'₹'+(+(n/1e5).toFixed(1))+'L':n>=1e3?'₹'+Math.round(n/1e3)+'K':'₹'+Math.round(n).toLocaleString('en-IN'),inr:n=>'₹'+Math.round(n).toLocaleString('en-IN')};
function roll(root=document){if(R.classList.contains('rm'))return;$$('[data-roll]',root).forEach(el=>{const v=+el.dataset.roll,f=FORMATS[el.dataset.format]||FORMATS.int,t0=performance.now();const step=t=>{const k=Math.min(1,(t-t0)/950);el.textContent=f(v*(1-Math.pow(1-k,4)));if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)})}
document.addEventListener('animationend',e=>{if(e.target.classList?.contains('rise'))e.target.classList.remove('rise')});
function enhance(){
 /* folded-dock magnify: icons grow up to 1.42× near the pointer */
 const navs=$('.navs');
 if(navs&&!navs.dataset.ui){navs.dataset.ui=1;
  navs.addEventListener('pointermove',e=>{if(R.classList.contains('rm')||e.pointerType!=='mouse'||!(R.classList.contains('fold')||innerWidth<=1180))return;
   $$('.nav svg',navs).forEach(sv=>{const r=sv.getBoundingClientRect(),d=Math.abs(r.top+r.height/2-e.clientY);sv.style.transform=`scale(${1+.42*Math.max(0,1-d/110)})`})});
  navs.addEventListener('pointerleave',()=>$$('.nav svg',navs).forEach(sv=>sv.style.transform=''));
  navs.addEventListener('click',e=>{const a=e.target.closest('.nav[href]');if(a)nav.set(a.getAttribute('href'))})}
 /* tilt: cards with data-tilt lean toward the mouse */
 const pn=$('.panel');
 if(pn&&!pn.dataset.ui){pn.dataset.ui=1;
  pn.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||R.classList.contains('rm'))return;const c=e.target.closest('[data-tilt]');
   $$('[data-tilt][style*=rotate]',pn).forEach(x=>{if(x!==c)x.style.transform=''});if(!c||c.classList.contains('rise'))return;
   const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;c.style.transform=`perspective(800px) rotateX(${(-y*7).toFixed(2)}deg) rotateY(${(x*7).toFixed(2)}deg) translateY(-3px)`});
  pn.addEventListener('pointerleave',()=>$$('[data-tilt]',pn).forEach(x=>x.style.transform=''));
  /* phone: big title collapses into the top bar */
  pn.addEventListener('scroll',()=>{const ph=$('.ph',pn);if(ph)ph.classList.toggle('stuck',pn.scrollTop>40)},{passive:true})}
}
/* opening animation: logo, name letter by letter, then a circle opens onto the room. Once per visit. */
function intro(name='Interior Dezign',mark='IDZ'){
 let seen=false;try{seen=sessionStorage.getItem(KEY+'-intro')}catch(e){}if(seen||R.classList.contains('rm'))return;
 const el=document.createElement('div');el.className='ui-intro';el.setAttribute('role','presentation');
 el.innerHTML=`<div class="mark">${esc(mark)}</div><div class="iname">${[...name].map((c,i)=>`<span style="animation-delay:${250+i*38}ms">${c===' '?'&nbsp;':esc(c)}</span>`).join('')}</div><small>Tap to skip</small>`;
 document.body.prepend(el);
 const done=()=>{if(el.classList.contains('open'))return;el.classList.add('open');try{sessionStorage.setItem(KEY+'-intro','1')}catch(e){}setTimeout(()=>el.remove(),1500)};
 el.onclick=done;setTimeout(done,1900);
}

/* ---------- icons (24px line icons, round caps); add your own <symbol id="i-…"> the same way ---------- */
const ICONS={home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
 users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.7.7 2.8 2.4 3 5.2"/>',
 doc:'<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
 bill:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
 site:'<path d="M3 21h18M5 21V10l7-5 7 5v11"/><path d="M9 21v-6h6v6"/>',
 cal:'<rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
 set:'<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',bell:'<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="M6 6l12 12M18 6 6 18"/>',check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
 phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
 chat:'<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z"/>',
 grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
 copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
 img:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
 side:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9.5 4v16M15 10l-2 2 2 2"/>',arrow:'<path d="M7 17 17 7M9 7h8v8"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'};
function addIcons(){if($('#ui-icons'))return;const d=document.createElement('div');d.id='ui-icons';d.style.display='none';
 d.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg">${Object.entries(ICONS).map(([k,v])=>$('#i-'+k)?'':`<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('')}</svg>`;document.body.prepend(d)}

/* ---------- init ---------- */
function init(o={}){
 if(o.storageKey)KEY=o.storageKey;
 const saved=store.get(KEY);if(saved)Object.assign(P,saved);if(o.defaults)P=Object.assign({},P,o.defaults,saved||{});
 try{WALL=localStorage.getItem(KEY+'-wall')||''}catch(e){}
 if(o.accents)Object.assign(ACCENTS,o.accents);
 addIcons();
 if(!$('.ui-wall'))document.body.prepend(Object.assign(document.createElement('div'),{className:'ui-wall'}));
 if(!$('.ui-fade')&&$('.dock'))document.body.append(Object.assign(document.createElement('div'),{className:'ui-fade'}));
 const navs=$('.navs');if(navs&&!$('.npill',navs))navs.prepend(Object.assign(document.createElement('div'),{className:'npill'}));
 new MutationObserver(apply).observe(R,{attributes:true,attributeFilter:['data-theme']});
 mq.addEventListener?.('change',apply);rmq.addEventListener?.('change',apply);
 apply();enhance();
 if(o.palette)paletteSource=o.palette;
 if(o.intro!==false)intro(o.name,o.mark);
 if(o.routeByHash!==false){const sync=()=>{const h=location.hash||($('.navs .nav[href]')?.getAttribute('href'))||'';if(h)nav.set(h)};addEventListener('hashchange',sync);sync()}
 requestAnimationFrame(()=>{nav.move(false);roll()});
 return UI;
}
const UI={init,prefs,nav,openWindow,closeWindow,menu,closeMenu,contextMenu,toast,palette,setPalette:f=>{paletteSource=f},roll,intro,icon,esc,ACCENTS,get windowOpen(){return !!W}};
window.UI=UI;
})();
```
