# Interior Dezign Studio OS — Design system

> The new design at `/v2/` (Pastel Bento Frame) has its own guide: [`v2-src/DESIGN.md`](v2-src/DESIGN.md).

The studio's working app: leads, estimates, bills, site work. Used all day by the
owner and staff on phones, iPads and laptops, sometimes shown to clients.
**Feeling:** warm, calm, premium, like a well-lit finished interior. Speed and
legibility come before decoration.

The app has one look: **Glass** (the IDZ UI look). The Soft/Glass switch was removed from the account menu, and everyone sees Glass. Soft's rules still sit underneath it in the code.


The Glass style follows the IDZ UI kit (`design-kit/IDZ-UI-MASTER.md`, with `idz-ui.css`, `idz-ui.js` and `starter.html`).
Its values are copied into `index.html` as `--idz-*` tokens in the "IDZ UI" block.

Everything below is the **Glass** style unless marked *Soft*. All tokens live as
CSS variables in `index.html`. Pages use the names, never raw values.

## Color

### Roles

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--idz-tm` | `#1D1D1F` | white 92% | Main text |
| `--idz-tmu` | `#6E6E73` | 66% | Secondary text, labels |
| `--idz-tl` | `#76767B` | 60% | Hints and timestamps only |
| `--idz-bs` / `--idz-bst` | black 8% / 14% | white 10% / 18% | Dividers / field outlines |
| `--idz-card` | white 74% | `#2C2C2E` 62% | Every card (no blur, no accent tint) |
| `--idz-chrome` | `#F6F6F8` 80% | `#242426` 78% | Sidebar. **Dark ink** on it |
| `--idz-chrome-solid` | 98% | 97% | Phone dock |
| `--idz-panel` | white 28% | dark 35% | The big page panel |
| `--idz-field` | white 72% | white 8% | Inputs, chips, icon buttons, WhatsApp buttons |
| `--idz-win` / `--idz-menu` | 94% / 95% | 94% / 96% | Windows / menus (these may blur) |
| `--wall-base` | `#E9E7E4` | `#141416` | Behind the wallpaper; browser bar colour |

### Accent: one at a time, chosen by the user

| Accent | `--acc` (buttons, white text) | `--acc-h` (hover) | `--acc-b` (dark-mode text) |
| --- | --- | --- | --- |
| Blue (default) | `#0066CC` | `#0058B0` | `#4DA3FF` |
| Graphite | `#5B5B60` | `#48484C` | `#AEAEB2` |
| Indigo | `#4B49C8` | `#3E3CAB` | `#8E8CFF` |
| Teal | `#00707E` | `#005C68` | `#5AC8D8` |
| Walnut | `#7A5C3E` | `#654B32` | `#C9A27C` |

`--acc` drives primary buttons, the focus ring, links and the open page's icon. It is never used for status.
People who had chosen an older accent move over: coral and ocean become blue, amber becomes walnut, violet becomes indigo.

### Status (fixed, never accent-coloured)

| Color | Text on tint (light / dark) | Role |
| --- | --- | --- |
| Green `#248A3D` | `#1F7A35` / `#4CD964` | Call, paid, done |
| Orange `#B25000` | `#A34A00` / `#FFB340` | Due today, waiting |
| Red `#D70015` | `#C40012` / `#FF6961` | Overdue, late, delete, unread count |

Status shows as a pale tint with coloured text (pills, the Call button), never a solid bright fill.

### Contrast rules

- Body text is at least 4.5:1 on the surface it really sits on, and large text (24px+) at least 3:1.
- Muted text in dark mode is 58%, not 45%, so small labels still pass.

## Typography

| Family | Use |
| --- | --- |
| **System font** (SF on Apple devices), then **Inter** 400/500/600/700 | Everything |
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

- **Card:** `inset 0 1px 0 rgba(255,255,255,.7), 0 1px 2px rgba(0,0,0,.04), 0 14px 34px -20px rgba(0,0,0,.22)`
- **Window and menu:** `0 24px 60px -20px rgba(0,0,0,.28)`

Live blur (`backdrop-filter`) is only on short-lived pop-ups: windows, menus and search.
The wallpaper photo is blurred once, statically (`--wall-blur`, set by the frost slider),
and the sidebar, dock and page panel are see-through tints over it. Live blur behind them
was re-drawn every frame and dropped page changes and scrolling to about 14 fps; now they run
at 56–62. Don't add `backdrop-filter` to anything that stays on screen.

## Components

The screens follow the **IDZ UI artifact** (the "Interior Dezign Studio OS" artifact). Its building blocks, as used in `index.html` (`ax-` classes):

- **Stat cards (Home):** four cards, each with a pale accent icon tile, a ↗ arrow, label (14px muted), figure (40px, 28px on phone), a note (12px) and a 6px split bar.
- **Row lists (Leads, follow-ups):** one card of rows. Each row has grey initials (leads list), name + detail, a stage pill, a due pill (red late, orange today), the amount, and two round 44px buttons: WhatsApp (field) and Call (pale green). Tapping the name opens the full lead.
- **Phone dock:** Home, Leads, a blue **+** in the middle (creates what the page creates), Bills and More. No floating button.
- **Sidebar:** one plain list with no section headings. "Icons only" sits at the bottom.


- **Primary button:** `--acc` fill, white text, pill shape. Pressing springs to 0.95 in 200ms. Hover goes to `--acc-h`. Disabled is grey with no shadow.
- **Secondary button** (`.btn-outline`): `--g-field` fill, 1px `--g-field-border`, text in `--text-main`.
- **Quiet button:** text only, `--text-muted`, field fill on hover.
- **Focus:** a 2px `--acc` outline with 2px offset, on every control. Never removed.
- **Inputs:** `--g-field` fill, 1px border, radius 12, 16px text. Focus changes the border to `--acc`.
- **Cards:** `--idz-card`, `--idz-edge`, radius 30, the card shadow. Status lives in pills inside the card, not in the card colour.
- **Navigation:**
  - The sidebar is light `--idz-chrome` with dark text and grey icons.
  - The open page has a **grey pill** (`--idz-sel`, black 7%), bold text and an accent-coloured icon. It glides between pages.
  - Folded, it is a dock: icons grow near the pointer (1.42× in Calm, 1.5× in Cinematic) and their names show beside them.
- **Phone dock:** a near-solid light pill. The active icon is accent-coloured on a grey circle. Home tiles are pale accent tiles with an accent icon, not bright gradients.
- **Messages (toasts):** a dark pill at the bottom (above the dock on phones), with a blue **Undo**.
- **Windows (modals):** `--idz-win`, radius 24, scale and fade in at 260ms. On phones the title strip is solid.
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
- **Wallpaper:** the painted room by default, drawn in CSS and blurred once (`--wall-blur`, set by the frost slider).
  - Users can set their own photo with **＋**. It's shrunk to 1600px and kept on the device.
  - The room photo (`room.jpg`) is still offered. It came with the purchased template as demo content, so replace it with the studio's own project photo before relying on it publicly.
- **Logo:** the studio mark, unchanged, always on white.

## Don'ts

- Don't use a second accent, or accent colour for status.
- Don't put grey text on the photo without the frosted panel behind it.
- Don't use bright or saturated fills, or gradients on icons.
- Don't add blur to cards, lists or rows.
- Don't use purple-blue gradients, gradient text or emoji icons.

## Behaviour (same as the IDZ UI artifact)

- **Hand cursor** on every button, link and anything the app opens on click; text cursor in fields.
- **Rows light up** under the pointer (accent 10% over the field colour), dividers fade, touch press shrinks to 97%.
- **Page arrival:** cards rise 22px with an 8° tilt, 0.95s, 45ms apart. Greeting words rise 90ms apart, the name at 200ms.
- **Numbers** on Home count up from 0 in 950ms each time Home opens.
- **Stat cards** lean toward the pointer (7°, lifted 3px); the arrow nudges up-right.
- **Menu pill** glides 0.32s; in the icons-only menu, icons grow up to 1.42× near the pointer.
- **Windows** grow from where you clicked (scale .86 → 1, 0.26s); menus pop (.94 → 1); press springs to 95%.
- **Right-click a row** (long-press on touch):
  - Lead: Open, WhatsApp, Call, Make client & estimate, Mark as won, Copy phone, Delete (with Undo).
  - Client: Open, WhatsApp, Call, Open estimate, Record payment, New bill, Active / On hold / Completed, Copy phone, Delete.
  - Bill: View invoice, Open the client’s payments, WhatsApp, Mark sent / paid / not paid, Copy bill number, Delete.
- **Bell** in the top bar: "Needs attention" — late follow-ups, overdue tasks, unpaid bills. Red dot when anything is waiting.
- **Phone dock:** + opens the "Create" tiles, the grid opens "Apps" with every page.
- **Intro** (once per visit): dark screen, IDZ mark pops, "Interior Dezign" rises letter by letter, a circle opens onto the app.
- Removed from the old template: button ripples, magnet buttons, the stretchy pill, blurred words, the page "sink out".
