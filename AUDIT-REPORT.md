# Interior Dezign Studio OS: full audit, branch `fix/all-bugs`

**Status:** fixed and tested on branch `fix/all-bugs` only. The live app (`main` / `v2/`) has not been touched.
Nothing is published until you type **APPROVED TO PUBLISH**.

---

## 1. Bug & fix log (by severity)

### Critical: data loss or the app stops

| # | Screen / module | What went wrong | Root cause | Fix | File |
|---|---|---|---|---|---|
| C1 | **BOQ builder** (whole app) | Opening an estimate whose Option B or C is missing, or saved without a rooms or items list, stopped the app: *"Cannot read properties of undefined (reading 'rooms')"*. Every screen stayed broken until reload. | `ensureBoq` upgraded only estimates with **no** options at all. A partly-missing estimate went straight to the screen. | A fill-in step adds **only what is missing**. A missing option starts as a copy of Option A's rooms, the same way the existing old-record upgrade works. Nothing that exists is changed or removed. When you only view an estimate, it works on a copy and writes nothing. | `v2-src/src/lib/boq.ts` |
| C2 | **Clients → client details** | Text being typed (name, phone, address…) was **wiped** whenever anything else saved: a background Drive sync, another device, another screen. | The field reloaded its value on *every* save anywhere, not only when its own value changed. | Reloads only when this field's saved value changes. | `v2-src/src/Clients.tsx` |
| C3 | **All fields that save when you leave them** (client details, attendance numbers, client Drive link) | On a phone, typing and then switching to WhatsApp or the dialer, or closing the tab, **lost the edit**. Phones don't count switching apps as leaving the field. | No save happened on app-switch or close. | When the app goes to the background or closes, it finishes the edit in progress first, so it saves. | `v2-src/src/main.tsx` |
| C4 | **Google Drive sync** | If this device's data ever shrank badly (a bug, a bad import, a partial wipe), the next sync would **copy the loss to Google Drive** with no warning. | No size check before uploading. | **Upload guard:** an upload that would remove 10 or more records **and** a quarter or more of Drive's records, or would empty Drive, is never done in the background. Tapping "Sync problem" / **Sync now** shows the exact numbers and asks *OK / Cancel*. Normal deletes (1–9 records) sync as before. | `v2-src/src/lib/cloud.ts` |

### Functional

| # | Screen / module | What went wrong | Root cause | Fix | File |
|---|---|---|---|---|---|
| F1 | **App start** | If the saved data on a device was damaged (cut off), the app said *"No studio data on this device yet"*, which suggests it's gone. | A read failure was treated the same as "no data". | New recovery screen: *"Your saved studio data could not be read. Nothing has been deleted…"* with a **Download a copy** button (exact bytes). The data is never touched, and sync stays off on that device. | `v2-src/src/App.tsx` |
| F2 | **Estimate PDF / 3-option comparison** | Every PDF was **about 16 MB**, even 1 page. Slow to send on WhatsApp. | The "How we work" diagram was stored as raw pixels (12 MB + 4 MB transparency). | Stored with lossless compression: a 15-page estimate is now **0.5 MB**. All 15 pages are **pixel-identical** to before. | `v2-src/src/lib/docspec.ts` |

### Already fixed and live earlier today (listed for completeness)

| Bug | Fix (live) |
|---|---|
| Payments: **Save** sometimes opened **Calendar** instead of saving | Page animation no longer runs behind an open window |
| BOQ: **+ Add item** / **+ Add** needed 2–3 taps on phones | Taps pass through the "Added…" message on touch screens |
| Phone: Option B/C turned into A in the PDF for view-only logins | Option bar unlocked for everyone |
| Toast covered the WhatsApp sheet buttons; notifications tray auto-opened over buttons | Message moves to the top; tray opens only on tap |

---

## 2. Needs your decision (not changed, by the rules: these affect money or remove/add features)

| # | Finding | Why I didn't change it | Options |
|---|---|---|---|
| D1 | **₹1–₹2 rounding gaps on PDFs.** In about half of realistic estimates, the printed lines don't add up exactly to the printed total. Example: Sub-total + CGST + SGST = ₹1,183 but Grand Total says ₹1,184. Same for room totals against their lines. | The fix moves totals by ₹1–2 on **existing** estimates. Milestones already marked "fully paid" would then show "₹1 due", and a re-downloaded PDF wouldn't match one already sent. | **(a)** Round every line to whole rupees and build all totals from those (clean PDFs; old totals move ≤ ₹2). **(b)** Change only the PDF so it adds up; the app's totals stay as now. **(c)** Leave as is. |
| D2 | **Deal-closer commission tracker** doesn't exist, neither in this app nor the old one. | It would be a new feature. | Tell me what to track (who earns, % or fixed, on which payments) and I'll build it separately. |
| D3 | **First Drive connection on a device with over 2.5 MB of data:** that device takes Drive's copy, and its own old data gets no automatic backup copy (the limit avoids filling phone storage). | Changing it means a new automatic download or storage location. | Option: auto-download a full backup file before the first connection. |
| D4 | **Staff phone "unlink"** removes the studio data from **that staff phone** (Drive keeps everything). It only triggers when the admin explicitly unlinks the phone; a network error can't trigger it. | It's an existing security feature. | Keep (recommended), or ask me to change it. |

---

## 3. Checked and found working (no change needed)

- **Type check / build:** zero errors.
- **Screen sweep:** 17 screens × phone / tablet / desktop × 3 data sets (starter data, data written by the old app, and worst-case data: blank/text rates, missing stages, empty estimates, payments with no amount, bills with no items, tasks with bad dates). No errors, no missing files, no sideways scrolling, and no "NaN", "undefined" or "[object Object]" anywhere.
- **Every button pressed** (crawler: 764 presses, desktop + phone). No errors. Every window closes with **Esc** and **✕**. Page scrolling is never left locked.
- **Double-tap on Save** (leads, clients, payments in/out, vendors, social posts, catalog items, bills): saved exactly **once** on phone and desktop. Missing fields show a message.
- **Leads/CRM:** create, search, convert to client (client and estimate made, lead marked Closed Won, linked both ways).
- **Catalog → BOQ:** edited rate used for new lines. Options B and C get their automatic +20% and +45%. Lines already in estimates are unchanged.
- **PDF (100-line estimate):** all 100 lines and 10 rooms present, table header repeated on each page, totals, GST, discount, fees and signature page all there. The comparison PDF has all 10 rooms and A/B/C.
- **Client proposal portal (sample):** option prices update when an item is dropped. No errors or sideways scroll on phone and desktop.
- **Code hygiene:** no `console.log`, no lorem/placeholder text. The "sample workspace" wording only shows when the app is opened as a local file.
- **Existing app test suite:** all passed.

## 4. Data-safety verification

- **Storage keys, Drive file names, JSON structure:** unchanged. The branch's diff against live `main` touches **6 source files, +47 lines / 3 changed**, with **no change** to the storage engine (`engine/ids-engine.js`), saving (`save.ts`), backup (`backup.ts`) or first-run code, no renamed or removed key, and **no new** `setItem` / `removeItem` / `clear`.
- **Old records:** data written by the **old app (classic.html)**, plus deliberately broken records, opened in the fixed app with **0 records lost** (leads, clients, payments, bills, tasks, catalog, vendors, estimates all counted before and after).
- **Backups:** a full backup made in the app and restored into the test copy came back **byte-for-byte identical**.
- New fallbacks only **add** missing values (C1). They never overwrite or delete.

---

## 5. Staging test checklist (before "APPROVED TO PUBLISH")

**Setup (2 minutes, your live data stays untouched):**
1. In the **live app** → **Sync & backup** → **Download full backup**. This gives you a `.json` file with your real data.
2. Unzip **IDS-fix-all-bugs-TEST.zip**, open the folder → `v2` → double-click **index.html** (use Chrome or Edge).
   It's a separate copy with its own storage; Google Drive is off in this mode, so **nothing you do can reach your live data or Drive**.
3. Create any password → **Sync & backup** → **Restore from backup…** → pick the file from step 1 → OK. The app reloads with your data; sign in with your usual username and password.

**Then check:**

| # | Do this | Expect |
|---|---|---|
| 1 | Open **every menu item** once | Every screen opens, nothing blank, no red errors |
| 2 | **BOQ builder:** open your biggest estimates; switch A / B / C; **PDF & preview** → **Download PDF** | Opens; PDF is now well under 1 MB and looks the same as before |
| 3 | BOQ: **+ Add item** → **+ Add** three times quickly (on phone too) | 3 items added, first tap each time |
| 4 | **Clients** → open a client → start typing in **Phone/Address**, wait 10 s, keep typing | Text is never wiped |
| 5 | (Phone) type in a client field, **switch to WhatsApp**, come back, reload | Edit is saved |
| 6 | **Payments** → **+ Received** → type amount → **Save** (double-tap) | Saved once, message at the top |
| 7 | **Leads** → **+ New lead** → save → search its name → open → **Convert to client** | Client + estimate created |
| 8 | **Item catalog** → edit a rate → BOQ → add that item | New rate used; existing lines unchanged |
| 9 | Check totals on 2–3 known estimates and the **Payments** balances | Same amounts as live (nothing in money maths changed) |

When happy, type **APPROVED TO PUBLISH**. I'll then merge into `main`, push, and check it's live. The live data stays exactly as it is.
