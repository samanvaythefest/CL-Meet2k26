# Google Sheets Integration Guide — Samanvay 2027 CL Meet

This operational manual explains how to connect and deploy the production-ready backend service connecting the **Samanvay 2027 CL Meet** application directly to **Google Sheets** and **Google Drive** using **Google Apps Script**.

---

## Architecture Overview

```
┌─────────────────────────────────┐
│   React / Vite Web Application   │
│   (index.html / script.js)      │
└───────────────┬─────────────────┘
                │
                │ HTTP POST (Single transmission, text/plain JSON payload, idempotency key)
                ▼
┌─────────────────────────────────┐
│   Google Apps Script Web App    │  ◄── `google-apps-script.js`
│   (LockService, Sanitization,   │
│    Idempotency Cache, 199..299) │
└───────────────┬─────────────────┘
                ├──► Appends row to [Google Sheets] (Column 1: METGALA-VIP-CL-199..299)
                └──► Saves verified ID photos to [Google Drive] (Strict 5 MB limit)
```

---

## Key Production Upgrades Implemented

1. **VIP Reference ID Range (199 to 299 Inclusive)**:
   - Exactly 101 possible allocations (`METGALA-VIP-CL-199` to `METGALA-VIP-CL-299`).
   - Atomic server-side allocation inside `ScriptLock` guarantees zero collision or duplicate assignment across concurrent submissions.
   - Clean exhaustion reporting when all 101 spots are allocated.
2. **Strict 5 MB Image Upload Limit**:
   - Frontend and backend synchronized to strict 5 MB decoded limit (`5 * 1024 * 1024` bytes).
   - Magic byte header inspection on server (JPEG, PNG, WebP) prevents disguised file uploads.
   - Automatic cleanup of orphaned Google Drive files if a submission is interrupted or fails.
3. **Single Logical Transmission & Idempotency**:
   - Eliminated the duplicate `no-cors` request anti-pattern. Exactly one request is dispatched with `redirect: 'follow'`.
   - Unique submission idempotency key cached for 6 hours; repeated clicks or retries return the original confirmation without duplicate rows.
4. **Professional Security & Formula Injection Defense**:
   - Neutralizes `=, +, -, @, \t, \r` spreadsheet formula injections.
   - Restricts Google Drive ID card files to authorized organizers.
   - Rate limiting and honeypot protection against automated abuse.

---

## Step-by-Step Deployment Instructions

### 1. Open Your Google Spreadsheet
1. Open your configured Google Sheet:
   👉 **[Samanvay 2027 Registrations Sheet](https://docs.google.com/spreadsheets/d/1xbAatTita0te-q9HGd5upPTqTvVWh9qGc437IvJQ214/edit?usp=sharing)**
   *(Spreadsheet ID: `1xbAatTita0te-q9HGd5upPTqTvVWh9qGc437IvJQ214`)*
2. In the top menu, click on **Extensions** > **Apps Script**.

### 2. Update the Apps Script Code
1. In the Apps Script editor, open `Code.gs`.
2. Replace all existing contents with the updated code from [`google-apps-script.js`](./google-apps-script.js).
3. Click the **Save** icon (💾) or press `Ctrl + S`.

### 3. Deploy as a Web App
1. At the top right of the Apps Script editor, click **Deploy** > **Manage deployments** (or **New deployment**).
2. If updating an existing deployment:
   - Click the **pencil icon (Edit)** next to the active deployment.
   - In the **Version** dropdown, select **New version**.
   - Ensure **Execute as** is set to `Me (your_email@gmail.com)`.
   - Ensure **Who has access** is set to `Anyone`.
   - Click **Deploy**.
3. If creating a new deployment:
   - Click **New deployment** > Click gear icon > Select **Web app**.
   - Description: `Samanvay 2027 CL Meet v2 - Production Ready`
   - Execute as: `Me`
   - Who has access: `Anyone`
   - Click **Deploy**.

### 4. Authorize Permissions
If prompted for authorization:
1. Click **Authorize access** > Select your Google Account.
2. Click **Advanced** > Click **Go to Samanvay 2027 CL Meet Backend (unsafe)**.
3. Review permissions (Google Sheets & Google Drive access) and click **Allow**.

### 5. Update Web App URL in Frontend
1. Copy the deployed Web App URL:
   `https://script.google.com/macros/s/AKfycbXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX/exec`
2. Update `.env.local` in this repository:
   ```ini
   VITE_GOOGLE_SCRIPT_URL=https://script.google.com/macros/s/AKfycbXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX/exec
   ```
3. In GitHub repository settings (for GitHub Pages CI/CD):
   - Go to **Settings** > **Secrets and variables** > **Actions**.
   - Ensure the repository secret or workflow environment variable `VITE_GOOGLE_SCRIPT_URL` matches your deployed URL.

---

## Verification & 1-Click Test

Inside the Google Apps Script editor, you can test the backend directly:
1. Select the function `testAccreditationSubmission` from the dropdown next to "Run".
2. Click **Run**.
3. Check the **Execution log** at the bottom: it should log a successful accreditation with a reference ID in the range `199..299` (e.g. `METGALA-VIP-CL-199`).
4. Check your Google Sheet: a formatted row will appear with emerald-green status text.
