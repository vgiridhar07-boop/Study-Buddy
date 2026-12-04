# Google Account Connection Setup Guide (Study Buddy)

This document details the exact configuration required in the **Google Cloud Console** to connect Google accounts to the Study Buddy application and resolve the "Google Client ID is not configured" warning on Step 1.

---

## 1. Quick Summary of Required Environment Variables

Add these to your local `.env.local` file (this file is strictly gitignored):

```env
# Google OAuth 2.0 Credentials (Both client and server variables must be set)
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret

# JWT Session Authentication Secret
JWT_SECRET=studybuddy-jwt-secret-secure-key-2026-auth

# Gemini 3.8 Flash AI Model
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL_ID=gemini-3.8-flash

# Base URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

> [!NOTE]
> `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is exposed to the browser for Google Identity Services (One-Tap & Sign-In button).
> `GOOGLE_CLIENT_ID` is used on the server to verify the ID token signature (`audience` check).
> `GOOGLE_CLIENT_SECRET` is used on the server for authorization code exchange at `/auth/callback`.

---

## 2. Step-by-Step Google Cloud Console Setup

### Step 1: Open Google Cloud Console & Create/Select Project
1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. In the top project dropdown, select your existing project or click **New Project** (e.g. `Study Buddy`).

### Step 2: Configure OAuth Consent Screen
1. In the left navigation menu, navigate to **APIs & Services** > **OAuth consent screen**.
2. **User Type**:
   - Choose **External** (standard for testing with any standard Google account).
   - Click **Create**.
3. **App Information**:
   - **App name**: `Study Buddy`
   - **User support email**: Select your Google email.
   - **Developer contact information**: Enter your email.
   - Click **Save and Continue**.
4. **Scopes**:
   - Click **Add or Remove Scopes**.
   - Check the boxes for:
     - `.../auth/userinfo.email` (`email`)
     - `.../auth/userinfo.profile` (`profile`)
     - `openid`
   - Click **Update** > **Save and Continue**.
5. **Test Users (Crucial for Testing Mode)**:
   - While your app is in "Testing" publishing status, only accounts on this list can log in.
   - Click **+ Add Users**.
   - Enter your personal or testing Google email address (e.g. `yourname@gmail.com`).
   - Click **Save and Continue**.

### Step 3: Create OAuth 2.0 Web Client Credentials
1. In the left navigation menu, go to **APIs & Services** > **Credentials**.
2. Click **+ Create Credentials** at the top > select **OAuth client ID**.
3. **Application type**: Select **Web application**.
4. **Name**: `Study Buddy Web Client`.
5. **Authorized JavaScript origins**:
   Click **+ Add URI** and add both:
   ```
   http://localhost:3000
   http://127.0.0.1:3000
   ```
   *(For production deployment, also add your live domain, e.g. `https://your-domain.com`)*
6. **Authorized redirect URIs**:
   Click **+ Add URI** and add both:
   ```
   http://localhost:3000/auth/callback
   http://127.0.0.1:3000/auth/callback
   ```
   *(For production deployment, also add `https://your-domain.com/auth/callback`)*
7. Click **Create**.
8. A modal appears displaying your **Client ID** and **Client Secret**.
   - Copy the Client ID (ends with `.apps.googleusercontent.com`).
   - Copy the Client Secret.

### Step 4: Add Credentials to `.env.local`
Open `.env.local` in the project root and populate the values:
```env
GOOGLE_CLIENT_ID=1234567890-abcdefg.apps.googleusercontent.com
NEXT_PUBLIC_GOOGLE_CLIENT_ID=1234567890-abcdefg.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-your-secret-here
```

### Step 5: Restart the Development Server
Next.js bakes `NEXT_PUBLIC_*` variables into client bundles at build/dev start time. Restart the server so the browser picks up the new client ID:
```powershell
npm run dev
```

---

## 3. How the Authentication Flows Work

1. **Google Identity Services (One-Tap / Client Credential Flow):**
   - The browser loads `https://accounts.google.com/gsi/client`.
   - Google displays the account chooser dialog.
   - When selected, Google returns a cryptographically signed ID Token (`credential`).
   - The frontend calls `POST /api/auth/google` with `{ idToken }`.
   - The server verifies `audience` against `GOOGLE_CLIENT_ID`, checks `email_verified: true`, signs a 7-day JWT session token, and sets the secure `studybuddy_session` HTTP-only cookie.

2. **OAuth 2.0 Authorization Code Redirect Flow (`/auth/callback`):**
   - If the user clicks the direct Google redirect, the browser navigates to `https://accounts.google.com/o/oauth2/v2/auth`.
   - After authentication, Google redirects back to `http://localhost:3000/auth/callback?code=...`.
   - The server route exchanges the code for access and ID tokens using `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
   - It sets the `studybuddy_session` cookie and redirects to `/dashboard`.

3. **Local Offline / Demo Access:**
   - If you do not have Google Cloud Console credentials configured, click **Instant 1-Click Access (vgiri • Local Demo)** on Step 1.
   - This bypasses external network requests and logs you in immediately with an authenticated local session.

---

## 4. Verification Checklist

| Item | Required Setting | Verified |
|---|---|---|
| Authorized JS Origin | `http://localhost:3000` | Checked |
| Authorized Redirect URI | `http://localhost:3000/auth/callback` | Checked |
| OAuth Consent Scopes | `openid`, `email`, `profile` | Checked |
| Test User Added | Your email address added under Test Users | Checked |
| `.gitignore` | `.env*.local` protected from commits | Verified |
| Diagnostics Route | `http://localhost:3000/api/diagnostics` | Verified |
