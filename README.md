# Interior Dezign Studio

The studio's web app: leads, clients, Quick BOQ, item catalog, BOQ estimates, GST bills, payments and team access.

The app is in `v2/` (built from the source in `v2-src/`); the web address opens it through `index.html`. It is hosted free on GitHub Pages, and all studio data is saved in **your own Google Drive**. Nothing is stored on GitHub.

The old version of the app (`classic.html`) is retired. Each device now keeps the studio data in the browser's IndexedDB storage (`v2-src/src/lib/store.ts`), which the old version can't read, so `?classic=1` and `classic.html` open the app in `v2/` instead.

## 1. Turn on the website (one time)

1. In this repository, open **Settings → General**. At the bottom, under **Danger Zone**, choose **Change visibility → Public**.
2. Open **Settings → Pages**.
   - **Source:** Deploy from a branch
   - **Branch:** `main`, folder `/ (root)`, then press **Save**.
3. After about a minute, the page shows your web address:
   `https://interiordezignstudio-ai.github.io/web-app/`

## 2. Connect Google Drive (one time)

The app needs a free Google "Client ID" so it can save to your Drive.

1. Go to <https://console.cloud.google.com/> and sign in with the studio Google account.
2. Create a project, e.g. "Interior Dezign Studio OS".
3. **APIs & Services → Library:** enable **Google Drive API**.
   - Optional: also enable **Google Sheets API** (for importing leads from a sheet) and **Google Calendar API** (for adding site visits to your calendar).
4. **APIs & Services → OAuth consent screen** (also called **Google Auth Platform**):
   - **User type:** External
   - **App name:** Interior Dezign Studio
   - **Support email:** your email
   - **Test users:** add the studio Google account (the one that will hold the data).
5. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - **Application type:** Web application
   - **Authorised JavaScript origins:** `https://interiordezignstudio-ai.github.io`
   - Press **Create** and copy the **Client ID** (it ends in `.apps.googleusercontent.com`).
6. The studio's Client ID is already built into the app. On each phone or computer, open the app at your web address, go to **Sync & Backup → Google Drive** and press **Connect Google Drive**. (If you ever make a new Client ID, paste it in **Sync & Backup → Google Client ID**, or put it in `DEFAULT_GOOGLE_CLIENT_ID` in `v2-src/src/lib/cloud.ts`.)

The app creates a folder **"Interior Dezign Studio OS"** in that Drive, with one data file.

**Important:** on every phone and computer, sign in to Google Drive with the **same studio Google account**. If someone signs in with a different Google account, they get a separate, empty copy of the data. Inside the app, each staff member picks their own name (Team & Roles), and a PIN keeps others out of their account.

## Updating the app

Change the source in `v2-src/`, run `npx vite build` there (it writes `v2/`), and commit both. GitHub Pages updates the website within a minute or two. Your data in Google Drive is not affected.

## Our work (public portfolio)

`work/` is the public page leads see: `https://interiordezignstudio-ai.github.io/WEB-APP/work/`.
Photos and videos are added from the app (**Our Work** in the menu). The app publishes them to this
repository with a GitHub fine-grained access key (Contents: Read and write on this repository only),
which is kept on the admin's device and never synced. `work/data.json` lists what is shown.
