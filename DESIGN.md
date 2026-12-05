# Interior Dezign Studio OS — Design system

The studio's working app: leads, estimates, bills, site work. Used all day by the
owner and staff on phones, iPads and laptops, sometimes shown to clients.
**Feeling:** warm, calm, premium, like a well-lit finished interior. Speed and
legibility come before decoration.

Two styles share one set of screens. They are chosen in the account menu:

| Style | When | Character |
| --- | --- | --- |
| **Soft** (default) | Everyday, low-power phones, printing | Opaque warm cards, teal actions |
| **Glass** | Opt-in | A room photo behind smoked-glass chrome and frosted cards, tinted by one accent |

Everything below is the **Glass** style unless marked *Soft*. All tokens live as
CSS variables in `index.html`. Pages use the names, never raw values.

## Color

### Roles

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--text-main` | `#161412` | `rgba(255,255,255,.92)` | Body text, headings |
| `--text-muted` | `#554F48` | `rgba(255,255,255,.72)` | Secondary text, labels |
| `--text-light` | `#6B645B` | `rgba(255,255,255,.58)` | Hints and timestamps only; never the sole carrier of meaning |
| `--border-subtle` | `rgba(40,24,20,.09)` | `rgba(255,255,255,.12)` | Dividers, table rules |
| `--border-strong` | `rgba(40,24,20,.16)` | `rgba(255,255,255,.20)` | Field outlines |
| `--g-card-bg` | accent 7–10% over white .74 → .40 | accent 4–9% over white .13 → dark .35 | Every card (no blur on cards) |
| `--g-edge-card` | accent 22% over white .70 | accent 18% over white .14 | Card edge |
| `--g-chrome` | accent-deep 58% + `#1E1614`, at 72% | same | Sidebar and phone dock. **White text only** |
| `--wall-base` | `#CFC4B6` | `#17120E` | Behind the photo; browser bar colour |

### Accent: one at a time, chosen by the user

| Accent | `--acc` (buttons, white text, ≥4.5:1) | `--acc-b` (tints, dark-mode text) | `--acc-d` (chrome tint) |
| --- | --- | --- | --- |
| Coral (default) | `#C2452D` | `#FF9B82` | `#CF4B35` |
| Teal | `#0B7A65` | `#46D6B4` | `#0B7A65` |
| Ocean | `#1D58CC` | `#74A9FF` | `#1D58CC` |
| Amber | `#A35A08` | `#F8BD62` | `#B86A0C` |
| Violet | `#5B3BD1` | `#AB95FF` | `#5B3BD1` |

`--acc` drives primary buttons, the focus ring and links. `--acc-b` drives the glass
tint and accent text in dark mode. The accent is never used for status.

### Status (fixed, never accent-coloured)

| Color | Role |
| --- | --- |
| Green `#15803D` | Call, WhatsApp, paid, done |
| Red `#B91C1C` / badge `#EF4444` | Overdue, late, delete, unread count |
| Amber `#B45309` | Due soon, waiting |

### Contrast rules

- Body text is at least 4.5:1 on the surface it really sits on, and large text (24px+) at least 3:1.
- White on `--g-chrome` measures 5.0–6.1:1 over the room photo. Don't lower its opacity.
- Muted text in dark mode is 58%, not 45%, so small labels still pass.

## Typography

| Family | Use |
| --- | --- |
| **Inter** 400/500/600/700 | Everything |
| **Instrument Serif** *italic* 400 | Only the person's name in the home greeting, plus the intro |

Size scale, with line height in brackets:

| Token | Size | Line height | Use |
| --- | --- | --- | --- |
| `--fs-xs` | 12 | 16 | Badges, timestamps |
| `--fs-sm` | 14 | 20 | Labels, table cells, buttons |
| `--fs-md` | 16 | 24 | Body, inputs (16 stops iOS zoom) |
| `--fs-lg` | 20 | 28 | Card titles |
| `--fs-xl` | 28 | 32 | Section heads, stat values on phone |
| `--fs-2xl` | 40 | 44 | Page titles, home numbers, clock |

Page titles are 600 weight with −0.04em tracking. Numbers use `tabular-nums`.

## Spacing and layout

- Scale (`--sp-1…6`): 4, 8, 12, 16, 24, 32. Nothing in between.
- Card padding is 22 on computer and 16 on phone. The gap between cards is 18.
- Content width is at most 1440px. Text blocks are at most about 70 characters.
- Computer: a rail of 76px (icons) or 240px (names), plus one large frosted panel (radius 40).
- Phone: a full-width panel, a floating dock above the home indicator, and safe-area insets everywhere.
- Touch targets are at least 44×44.

## Shape and depth

| Token | Value | Use |
| --- | --- | --- |
| `--g-radius-card` | 30 (Soft: 22) | Cards, widgets |
| Panel / rail | 40 / 34 | The page panel, the sidebar |
| `--g-radius-btn` | 999 (pill) | Buttons, chips, search |
| Fields | 12 | Inputs, selects |

Shadows:

- **Card:** `inset 0 1px 0 rgba(255,255,255,.55), 0 22px 44px -32px rgba(50,36,22,.55)`
- **Window and menu:** `0 24px 60px -20px rgba(40,44,90,.35)`

Live blur (`backdrop-filter`) is only on short-lived pop-ups: windows, menus and search.
The wallpaper photo is blurred once, statically (`--wall-blur`, set by the frost slider),
and the sidebar, dock and page panel are see-through tints over it. Live blur behind them
was re-drawn every frame and dropped page changes and scrolling to about 14 fps; now they run
at 56–62. Don't add `backdrop-filter` to anything that stays on screen.

## Components

- **Primary button:** `--acc` fill, white text, pill shape. Pressing springs to 0.95. Hover goes to `--acc-h`. Disabled is grey with no shadow.
- **Secondary button** (`.btn-outline`): `--g-field` fill, 1px `--g-field-border`, text in `--text-main`.
- **Quiet button:** text only, `--text-muted`, field fill on hover.
- **Focus:** a 2px `--acc` outline with 2px offset, on every control. Never removed.
- **Inputs:** `--g-field` fill, 1px border, radius 12, 16px text. Focus changes the border to `--acc`.
- **Cards:** `--g-card-bg`, `--g-edge-card`, radius 30, the card shadow. Status lives in pills inside the card, not in the card colour.
- **Navigation:**
  - The sidebar is `--g-chrome` with white icons and text.
  - The open page has a **white pill** with dark text (`#141414`). It slides between pages.
  - Folded, it is a dock: icons grow near the pointer (1.42× in Calm, 1.5× in Cinematic) and their names show beside them.
- **Phone dock:** the same chrome. The active icon sits on a white circle.
- **Windows (modals):** strong glass (`--g-panel-strong`), radius 24, scale and fade in at 260ms. On phones the title strip is solid.
- **Menus and search:** about 94% opaque so their text reads over busy screens.

## Motion

**Motion has three settings** (account menu → Motion):

- **Cinematic** (default) reproduces the Glassy Dashboard v24 template's motion value for value:
  - Opening: the panel lifts 26px over 1.1s, the menu rises from the left and its buttons slide in 50ms apart, then the white marker pops in with a spring.
  - Changing page: the old cards sink 12px in 0.22s, then the new cards rise 48px with a 14° tilt over 0.95s, 70ms apart. Cards further down rise when you scroll to them.
  - Titles rise word by word, 90ms apart.
  - The white marker stretches like a drop for 680ms.
  - Numbers roll for 2s, 70ms apart.
  - The dock grows up to 1.5× within 150px of the pointer.
  - Buttons spring-press to 0.95, drift toward the mouse and ripple (620ms).
  - Tiles tilt up to 6° toward the mouse.
  - Menus, search and messages spring in.
- **Calm** follows the rules below: quick and quiet.
- **Reduced** removes movement and keeps short fades.

Rules follow Emil Kowalski's animation skills, which are installed in `.claude/skills`.

**Easing tokens.** Use these only; never hand-type a curve.

| Token | Curve | Use |
| --- | --- | --- |
| `--ease-out` (also `--ease`) | `cubic-bezier(0.23, 1, 0.32, 1)` | Anything entering or leaving |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | Things moving on screen (the page marker) |
| `--ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | Phone sheets |

**Calm mode**, element by element:

| Element | Motion |
| --- | --- |
| Search (Ctrl K) | **None.** It's opened many times a day |
| Keyboard page jumps (1–9) | **None** |
| Changing page | Opacity fade, 180ms. Opacity only, so pinned bars never jump |
| Arriving after sign-in | Home cards rise 20px with a 6° tilt, 600ms, staggered 40–200ms. Once |
| Menus | Scale 0.97 → 1 plus fade, 150ms, growing from the top-right corner they belong to |
| Windows | Open in 240ms (pop on computer, sheet up on phone). Close faster: 150ms fade and shrink, or a 220ms sheet down |
| Button press | Scale 0.97, 160ms. No bounce, no ripple |
| Page marker | `transform` only, 280ms `--ease-in-out`. Follows the dock at 120ms |
| Dock | Icons scale up to 1.42× and neighbours slide apart with `transform` only (no layout). Hover only |
| Numbers | Roll in 500ms, staggered 30ms |
| Intro | Rare, so it may be showy: logo, name letter by letter, then a circle opens onto the room. Once per visit, tap to skip |

Only `transform` and `opacity` are animated. **Reduce motion**, set either in the menu or on the
device, removes all movement but keeps 150ms fades on windows, menus, messages and page changes.
In Calm, hover tilt and tap ripples are off, because they decorate things people touch constantly. Cinematic turns them on to match the template.

## Imagery and icons

- **Icons:** one set of 24px line icons, 1.8–2px stroke, round caps, drawn inline as SVG. No emoji as interface icons.
- **Home-screen tiles:** a white icon on a gradient tile.
- **Wallpaper:** the room photo by default.
  - Users can set their own photo with **＋**. It's shrunk to 1600px and kept on the device.
  - The default `room.jpg` came with the purchased template as demo content. Replace it with the studio's own project photo before relying on it publicly.
- **Logo:** the studio mark, unchanged, always on white.

## Don'ts

- Don't use a second accent, or accent colour for status.
- Don't put grey text on the photo without the frosted panel behind it.
- Don't add blur to cards, lists or rows.
- Don't use purple-blue gradients, gradient text or emoji icons.
