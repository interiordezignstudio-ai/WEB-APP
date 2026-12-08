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
- [ ] MOU: format, preview, PDF, online signing (send link, status check every few minutes, signed PDF)
- [ ] Archive / un-archive projects, automatic archive sweep, "keep 30 more days / never delete"
- [ ] Trash (restore / delete for good)
- [ ] Selections: PDF, add many with photos, categories, purchase orders (POs), vendors
- [ ] Site: timeline PDF, trades, site rates, site vendors
- [ ] Site bills: PDF, WhatsApp, photos
- [ ] Client payment statement PDF
- [ ] Partner sheet (share figures with a partner in Google Sheets, automatic updates)
- [ ] Photo viewer

## 4. Estimates (BOQ builder)
- [x] Rooms, items, quantities, rates, options A/B/C
- [ ] Preview and PDF (with brand banner and footer), print
- [ ] 3-option comparison
- [ ] Saved versions: save, view, history, compare
- [ ] Specs & terms appendix, discounts, custom items
- [ ] Option A/B/C tier settings
- [ ] Delete estimate, final estimate, onboard as client from an estimate

## 5. Money
- [x] Payments list, add payment, CSV; after a new payment: onboarding window for a token, else the thank-you / paid WhatsApp
- [ ] Quick pay (also from a home-screen shortcut, `?quick=pay`)
- [ ] Payment statement PDF
- [ ] Salary payments
- [x] GST bills list, new milestone bill
- [ ] GST bill preview / PDF / WhatsApp, milestone settings

## 6. Team, attendance, tasks
- [x] Team & access, attendance, tasks list
- [ ] Custom roles editor
- [ ] Salary slips (PDF)
- [ ] Task reminders on the phone (iPhone Reminders, Google Tasks), Google Calendar events (auto-add / update / remove meetings when Calendar is switched on)
- [ ] Morning summary (and its daily notification)
- [ ] Linking staff phones with a code (sync helper)

## 7. Other screens
- [ ] Look settings from the classic app (glass home, wallpaper, accent colour, motion) — replaced by the new design's light / dark; confirm nothing else depends on them
- [x] Home, social calendar, Our work, Quick BOQ, item catalog, material calculator, sync & backup (Drive, full backup)
- [ ] Material calculator: from estimate, PDF
- [ ] Restore from a backup file
- [ ] Google Client ID setting, Google Calendar setting
- [ ] Search everything (command palette)
- [ ] Home-screen shortcuts (`?quick=lead`, `?quick=pay`)

## 8. Removing the classic app (last)
- [ ] Every box above ticked and its test passing
- [ ] `/index.html` becomes the new design; old links (`?est=`, `?bill=`, `?quick=` …) still open the right screen
- [ ] Home-screen icon and offline use still work; Drive sync, backups and saved data unchanged
- [ ] One full day of normal use on phone, iPad and computer before deleting the old code
