# Interior Dezign Studio OS — Design guide (new design, `/v2/`)

This is the design system for the new app at `/v2/` (**Pastel Bento Frame**, with a dark mode).
The source is in `v2-src/` (React 18 + Vite + TypeScript). `npm run build` in `v2-src` writes the site to `/v2/`.
The classic studio app (`index.html`) shares the same data and has its own guide in the repository root (`DESIGN.md`); this guide covers the new design only.

---

## 1. Rules that come before looks — your data

These rules matter more than anything visual. Every screen follows them.

1. **Same data, same keys.** The new design reads and writes the studio app's own storage
   (`interior_dezign_studio_os_v5_clean_boq`, the catalog key, the banner key, the Drive sync keys).
   It never adds a separate copy and never renames or removes a field.
2. **Opening a screen writes nothing.** Defaults (for example an empty bank-details block) are filled in only
   inside a save, never just because a screen was viewed.
3. **Every save goes through `saveStudio()`** (`src/lib/save.ts`). It re-reads the latest saved copy, applies the change,
   stamps changed records with `_mt` exactly like the studio app, then writes. A change made in another tab is never overwritten.
4. **Deleting is undoable.** Deletes show a toast with **Undo**, and records the studio app sends to Trash go to the same
   Trash with the same entry format.
5. **Saved shapes match the studio app.** Each ported screen has a test that does the same thing in both apps and compares the
   saved data field by field.
6. **Anything that signs in or replaces data links to the studio app** (restore, Meta leads, Calendar, staff-phone linking…).
   Links use query parameters the studio app understands: `?est=`, `?bill=`, `?mc=`, `?backup=sync|tiers`.
7. **Google Drive sync** (`src/lib/cloud.ts`) uses the same Drive file, settings, sync base and three-way merge as the studio app
   (the merge lives in `engine/ids-engine.js`). If anything is saved on the device while a sync is talking to Drive, that
   sync's result is thrown away and it starts again, so a save is never lost.

---

## 2. Colours

All colours are CSS variables on `:root`. Dark mode redefines them under `:root[data-theme="dark"]`
(the theme is stored in `ids_theme`, shared with the studio app).

| Token | Light | Dark | Use |
|---|---|---|---|
| `--frame` | `#1f1f22` | `#0d0d0f` | Dark outer frame and side menu |
| `--work` | `#ffffff` | `#161619` | Main working area |
| `--surf` | `#ffffff` | `#1d1d21` | Cards, inputs, dialogs |
| `--line` | `#ececf0` | `#2b2b31` | Borders and dividers |
| `--ink` | `#151517` | `#f1f1f4` | Main text |
| `--mut` | `#6b6a73` | `#a09fa9` | Secondary text, labels |
| `--acc` | `#7c5cd6` | `#a993f5` | Accent: links, focus ring, active marks |
| `--soft` | `#efeafc` | violet 15% | Accent background (today, selected) |
| `--chip` | `#f4f4f6` | `#222227` | Quiet fills: icon buttons, tags, wells |
| `--pri-bg` / `--pri-fg` | `#1f1f22` / white | `#f4ecd6` / `#1f1f22` | Primary buttons, active chips, toasts |
| `--p1` `--p2` `--p3` `--p4` | lilac, mint, sand, sky | deep versions | Pastel bento tiles (KPIs, highlights) |
| `--late` / `--late-bg` | `#b91c1c` / red 10% | `#fca5a5` / red 14% | Overdue, errors, destructive |
| `--ok` | `#15803d` | `#86efac` | Done, paid, saved |

Rules:
- Pastels are for **tiles and highlights**, never for body text backgrounds behind long reading.
- Red is only for "late", "problem" and delete actions. Green is only for "done / paid / saved".
- Don't hard-code a colour in a component. Add a token, or reuse one, and define it for both themes.

---

## 3. Type

- **Font:** Poppins 400 / 500 / 600 / 700 (Google Fonts), falling back to the system UI font.
- **Base:** 14px / 1.5.
- **Page title** (`.ttl`): 28px, 700, letter-spacing −0.02em, `text-wrap: balance`.
- **Page subtitle** (`.pmut`): 14px, `--mut`.
- **Card heading** (`h3` in cards): 16px, 600–700.
- **Labels** (`.fl > small`): 12px, 500, `--mut`.
- **Numbers** (money, counts): `font-variant-numeric: tabular-nums` so columns line up; KPI numbers 28px / 700.
- Money is shown Indian-style (`₹ 12,34,567`, `₹ 4.2 L`), using the helpers in `src/lib/home.ts`.

---

## 4. Shape, spacing, motion

- **Radius:** cards `--r` = 20px; inputs 14px; buttons, chips and tags fully rounded (99px).
- **Card padding:** 18px. Gaps between cards: 16px. Page padding: 28px (16px on phones).
- **Touch targets:** buttons and inputs are at least 44px tall (`.btn.sm` 36px only inside dense rows).
- **Easing:** `--ease` = `cubic-bezier(.23, 1, .32, 1)`. Presses scale to 0.97. The side-menu marker slides.
- **Reduced motion:** every animation is switched off under `prefers-reduced-motion: reduce`.

---

## 5. Layout

- **Frame:** dark side menu on the left, a rounded white work area on the right (`.os` grid).
  The menu is 84px (icons) and opens to 248px with labels on wide screens (≥ 1200px); the choice is saved in `ids_navlabels`.
- **Top bar:** page name · Google Drive status chip · light/dark switch · your initials.
- **Phones (≤ 767px):** the side menu becomes a bottom tab bar (Home, Leads, Clients, Tasks, More), dialogs open as bottom sheets,
  two-column forms become one column at ≤ 640px. No page may scroll sideways at 390px wide — every screen test checks this.
- **Tablets (768–1199px, iPad):** the menu shows icons only and opens as a drawer over the page; it starts closed and
  closes after you pick a screen. This does not change the saved `ids_navlabels` choice for laptops.
- **Big screens:** page content is centred with a maximum width (`--wrap-max`: 1400px, 1560px from 1800px wide,
  1720px and slightly larger text from 2300px wide). The top bar lines up with the same width.
- **Touch (`pointer: coarse`):** everything you tap is at least 44px tall, including small buttons, chips, segment buttons,
  table inputs and checkbox rows. Nothing may appear only on hover. Drag actions (such as rescheduling a social post) also have a
  form field that does the same thing.
- **Pop-ups (new leads, reminders):** cards in the bottom-right corner (above the tab bar on phones), at most three at a time,
  with “Clear all” when there is more than one. They use the studio app's own “already shown” lists, so the two apps never show the same one twice.
- **Breakpoints in use:** 2300 · 1800 · 1200 · 1100 · 960/900 · 767 · 640 · 380 px.

---

## 6. Components

| Component | Class / file | Notes |
|---|---|---|
| Card | `.card` | White surface, 1px `--line` border, 20px radius |
| Bento KPI tile | `.kpi.k1…k4` | Pastel fill, small label, big number, tap to open the list |
| Button | `.btn`, `.btn.pri`, `.btn.sm`, `.btn.icon` | Pill. One `.pri` per area at most |
| Chip filter | `.chips > .chip(.on)` | Active chip uses `--pri-bg` |
| Tag | `.tag`, `.tag.ok`, `.tag.late`, `.tag.warn`, `.tag.info` | Small status label |
| Field | `.fl > small + .inp` in a `.fgrid` | Two columns; `.fl.wide` spans both |
| Typing field | `Field` (from `QuickBoq.tsx`) | Keeps what you typed while the box has focus, even if the data refreshes |
| Checkbox row | `.chk`, `.chk-row` | 18px box with accent colour |
| Dialog | `ui/Dialog.tsx` | Centred on laptops, bottom sheet on phones; Esc and the backdrop close it; focus returns |
| Toast | `toast(text, {label, run})` | Bottom centre, dark; optional action such as **Undo** |
| Drive chip | `.drive-chip[data-state]` | Grey off · amber saving · green saved · red needs sign-in/problem |

---

## 7. Writing

- Plain words a busy studio owner understands: "Saved to Drive", "Tap to reconnect Drive", "Removed — Undo".
- Say what happened and what to do next; no error codes.
- Sentence case for buttons and titles ("Add client", not "Add Client").

---

## 8. Accessibility

- Visible focus ring (`--acc`, 2px) on everything you can tab to; a "Skip to content" link.
- Every icon-only button has an `aria-label`.
- Text contrast meets WCAG AA in both themes; status is never shown by colour alone (there is always a word).
- Dialogs are `role="dialog"` + `aria-modal`, and move focus in and back out.

---

## 9. Adding or changing a screen — checklist

1. Put the rules in `src/lib/<screen>.ts` (copy the studio app's logic exactly; note where it came from).
2. Put the screen in `src/<Screen>.tsx` and add its route in `App.tsx`.
3. Use only the tokens and components above; check light, dark and a 390px phone.
4. Write a test that does the same thing in both apps and compares the saved data; check that opening the screen writes nothing.
5. `npm run build` in `v2-src`, run all the tests, commit, push, and check the live `/v2/`.
