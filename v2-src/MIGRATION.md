# Moving everything from the classic app to the new design

Goal: the classic studio app (`/index.html`) can be removed, with nothing lost — no feature and no data.

**Data is never moved or converted.** Both apps read and write the same saved data on the device
(`interior_dezign_studio_os_v5_clean_boq` and the other `interior_dezign_*` keys) and the same Google Drive file.
Removing the classic app removes code only. Each item below is ported with a test that does the same thing in both
apps and compares what is saved, field by field.

**The classic app is removed only when every box below is ticked**, by turning `/index.html` into the new design's
start page (same address, same saved data, same home-screen icon). The old code stays in git history.
Not part of this: `sign/` (the page clients sign the MOU on) and `work/` (the public "Our work" page) — they stay.

Legend: [x] done in the new design · [ ] still in the classic app

## 1. Signing in and security (needed before the classic app can go)
- [x] Sign-in screen (username / email + password, Remember me), first-time admin password, old PINs upgraded
- [x] Switch team member, Lock, Sign out; 5 wrong tries → 30 s wait
- [x] Signed out after idle time / when the app was away, password changed on another device (same rules)
- [x] The app address opens the new design's sign-in directly
- [x] Forgot admin password → verify with Google and set a new one
- [x] Set / change / remove a team member's password (Team & roles); change your own email (asks your password, keeps you signed in)
- [x] First run on a new device: same starter studio as the studio app, load the studio from Google Drive, or create the admin password
- [x] Install-as-app card (iPhone steps, Android install prompt), service worker registration, opens offline

## 2. Leads
- [x] List, filters (incl. source: Meta / Instagram / Facebook / uploaded lists), search, To call / Called
- [x] Call window (all outcomes), book meeting, edit details, new lead
- [x] Reminders, new-lead pop-up, automatic Meta and linked-sheet imports
- [x] Kanban board (List / Board, move stage); select many leads → delete (with Undo, whole uploaded list)
- [x] Import from Excel / CSV / Google Sheet link (column matching, tabs, template, keep sheet linked)
- [x] Call log screen; add a call / discussion with any date (incl. someone outside the team); history entry edit / delete
- [x] WhatsApp saved messages (send window for leads, clients, vendors, payments; edit / add / reorder / restore the list)
- [x] Meeting outcome (done / no-show / rescheduled / cancelled), estimate step; "did the meeting happen?" reminder answers in the new design
- [x] Site requirements (room-by-room) and its PDF / WhatsApp (PDF byte-identical to the studio app’s)
- [x] Files on a lead (photos, PDFs, plans; Drive upload when connected; photo viewer)
- [x] Convert to client (lead window, “Ready to book” call step, Payments “Move to clients”) with its 3-option estimate; onboarding card and window (token → welcome email → WhatsApp welcome, save as standard email)
- [x] Lead alerts settings (pop-up, sound, phone notifications, test alert) — Sync & backup screen; same per-device setting as the studio app
- [x] Meta sheet setup (paste link, tab, match columns, only new / also old, check now, load old leads, change, create a new sheet) and purchased lead sheets (check now, pause, resume, unlink, link a sheet) — Sync & backup screen

## 3. Clients
- [x] List, add client, overview, notes, tasks, payments, site bills, site & timeline, selections, files, estimate links
- [x] MOU: format, preview, PDF, online signing (send link, status check every few minutes, signed PDF) — also the online-signing setup card on Sync & backup; shared document preview + PDF maker (`lib/docspec.ts`) for the other PDFs
- [x] Archived projects: 30-day keep banner ("keep 30 more days / never remove / remove after 30 days"), automatic sweep to Trash, Delete client (with Undo)
- [x] Project archive ZIP (every PDF, Excel workbook, photos, master file) and "Import project" — after the estimate / bill / statement PDFs are moved
- [x] Trash (restore / delete for good / empty) — new "Trash" screen in the menu for everyone (admins see all deletes)
- [x] Selections: PDF, add many with photos, categories, purchase orders (POs), vendors
- [x] Site: timeline PDF (with "Vendor names in PDF"), checklist PDF, site vendors
- [x] Trades list editor ("Edit list" next to Trade) and the site-bill rate list
- [x] Site bills: PDF, WhatsApp, photos
- [x] Client payment statement PDF + the Money in & out filters (in/out, fees, vendor, category/trade, search) on the client Payments tab
- [x] Partner sheet (share figures with a partner in Google Sheets, automatic updates)
- [x] Photo viewer (payment receipts: add, remove, view; PO item photos; lead images)

## 4. Estimates (BOQ builder)
- [x] Rooms, items, quantities, rates, options A/B/C
- [x] Preview and PDF (with brand banner and footer), print — also the "How we work" page, photo links per option and bank details
- [x] 3-option comparison (preview + PDF; also replaces "Compare options side by side")
- [x] Saved versions: save, view, history, compare (option tabs + totals in each saved version), restore, delete
- [x] Specs & terms appendix (per option, studio defaults, reset), "How we work" process steps, signature boxes, discounts, custom items
- [x] Option A/B/C tier settings (from the BOQ builder and from Sync & backup)
- [x] Delete estimate, final estimate, onboard as client from an estimate — the client Estimate tab opens the new BOQ builder

## 5. Money
- [x] Payments list, add payment, CSV; after a new payment: onboarding window for a token, else the thank-you / paid WhatsApp
- [x] Quick pay (also from a home-screen shortcut, `?quick=pay`) — Payments › ⚡ Quick payment
- [x] Payment statement PDF (ledger "Statement PDF" and per-vendor "Statement PDF")
- [x] Salary payments
- [x] GST bills list, new milestone bill
- [x] GST bill preview / PDF, milestone settings (payment schedule editor). The studio app has no WhatsApp button for bills.

## 6. Team, attendance, tasks
- [x] Team & access, attendance, tasks list
- [x] Custom roles editor
- [x] Salary slips (PDF)
- [x] Task reminders on the phone (iPhone Reminders, Google Tasks), Google Calendar events (auto-add / update / remove meetings when Calendar is switched on)
- [x] Morning summary (and its daily notification), `?morning=1`
- [x] Linking staff phones with a code (sync helper) — admin card in Sync & backup, code entry on the sign-in screen

## 7. Other screens
- [x] Look settings from the classic app — "Reduce motion" carries over (Sync & backup → This device); glass, wallpaper and accent belong to the old design (their saved values are left on the device untouched); light / dark is shared
- [x] Home, social calendar, Our work, Quick BOQ, item catalog, material calculator, sync & backup (Drive, full backup)
- [x] Material calculator: from estimate (use / add / replace), PDF
- [x] Restore from a backup file
- [x] Google Client ID setting, Google Calendar setting (Sync & backup)
- [x] Search everything (command palette) — search button in the top bar, Ctrl/⌘ K or /
- [x] Home-screen shortcuts (`?quick=lead`, `?quick=pay`) — handled by the new design; they reach it when `/index.html` switches

## 8. Removing the classic app (last)
- [x] Every box above ticked and its test passing (68 tests)
- [x] `/index.html` becomes the new design (the old app moved to `classic.html`, reached with `?classic=1`); old links (`?est=`, `?bill=`, `?quick=` …) still open the right screen
- [x] Home-screen icon and offline use still work; Drive sync, backups and saved data unchanged
- [ ] One full day of normal use on phone, iPad and computer before deleting the old code
