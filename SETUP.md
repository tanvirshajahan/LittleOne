# Setting up Little One

Without setup, the app runs in **demo mode**: everything works, but data stays in one browser and no notifications are sent.
These steps connect it to Firebase so you and your wife share the same data and get reminders on your phones.
Plan on about 30 minutes. You don't need to write any code.

## 1. Create the Firebase project

1. Go to <https://console.firebase.google.com> and click **Create a project**. Name it something like `little-one`. Google Analytics isn't needed.
2. **Upgrade to the Blaze plan:** click the plan name at the bottom left and choose **Blaze**. The reminder sender is a scheduled function, and Firebase only runs those on Blaze. For two people it stays inside the free usage, so you won't be charged.
   - To be safe, open **Google Cloud console → Billing → Budgets & alerts** and add a budget of $1 with email alerts.

## 2. Turn on the parts the app uses

In the Firebase console's left menu:

| Menu item | What to do |
| --- | --- |
| **Build → Authentication** | Click *Get started* → *Sign-in method* → **Google** → turn it on, pick your email as the support email, and save. |
| **Build → Firestore Database** | Click *Create database*. Pick a location near you (for Malaysia, `asia-southeast1` Singapore) and start in **production mode**. The rules come from this project in step 5. |

Cloud Messaging (for push) is already on by default.

## 3. Get the keys for `.env`

1. **Project settings** (gear icon) → **General** → *Your apps* → click the **Web** icon `</>`. Name it `Little One` and skip Firebase Hosting for now.
2. Firebase shows a `firebaseConfig` block. Copy `.env.example` to `.env` in this folder and fill it in:

   ```
   VITE_FIREBASE_API_KEY=        ← apiKey
   VITE_FIREBASE_AUTH_DOMAIN=    ← authDomain
   VITE_FIREBASE_PROJECT_ID=     ← projectId
   VITE_FIREBASE_STORAGE_BUCKET= ← storageBucket
   VITE_FIREBASE_MESSAGING_SENDER_ID= ← messagingSenderId
   VITE_FIREBASE_APP_ID=         ← appId
   ```

3. **Project settings → Cloud Messaging → Web Push certificates → Generate key pair.** Copy the key into `VITE_FIREBASE_VAPID_KEY=`.

These web keys aren't secret, because the Firestore rules protect the data. `.env` is still kept out of git.

## 4. Try it locally

```bash
npm install
npm run dev
```

The yellow "Demo mode" banner should be gone. Tap **Continue with Google**, then **Start new** to make your family space.
Push notifications need the real https site from step 6, so test them there.

## 5. Install the Firebase tool and connect this folder

```bash
npm install -g firebase-tools
firebase login
firebase use --add
```

For `firebase use --add`, pick your project and type `default` as the alias.

## 6. Deploy

```bash
npm run build
cd functions && npm install && cd ..
firebase deploy
```

This uploads three things:
- **Firestore rules:** only members of a family can read its data.
- **The `sendReminders` function:** runs every 5 minutes and sends the pushes.
- **The website:** you'll get an address like `https://little-one-xxxx.web.app`.

The first deploy can ask you to enable a few Google Cloud APIs (Cloud Functions, Cloud Build, Cloud Scheduler). Answer **yes**.

### Make Google sign-in work in the iPhone Home Screen app

Safari blocks the sign-in handoff when the sign-in page sits on a different domain from the app. Point sign-in at the app's own address:

1. In `.env`, change `VITE_FIREBASE_AUTH_DOMAIN` from `little-one-xxxx.firebaseapp.com` to your site address **without** `https://`, for example `little-one-xxxx.web.app`.
2. Open <https://console.cloud.google.com/apis/credentials> (same Google account, same project). Under *OAuth 2.0 Client IDs*, open **Web client (auto created by Google Service)**. Under *Authorized redirect URIs*, add `https://little-one-xxxx.web.app/__/auth/handler` and save.
3. Deploy again: `npm run build && firebase deploy --only hosting`.

On a computer or in Android Chrome, sign-in works without this, but doing it once covers every device.

## 7. Put it on both phones

1. Open the `https://…web.app` address on the phone.
2. **iPhone:** iOS 16.4 or newer is required. In Safari tap **Share → Add to Home Screen**, then open Little One **from the Home Screen icon**. Push never works in a normal Safari tab.
   **Android:** open in Chrome and tap **Install app** (or ⋮ → *Add to Home screen*).
3. Sign in, go to **Settings → Enable reminders**, and allow notifications.
4. Your wife signs in with her own Google account, picks **Join partner**, and types the 6-letter code shown in your Settings.

Each phone has to tap **Enable reminders** once.

## When something doesn't work

- **"This web address is not allowed to sign in"**: add the address under **Authentication → Settings → Authorized domains**. `localhost` and your `web.app` / `firebaseapp.com` addresses are there by default.
- **Google sign-in fails when the link is opened from WhatsApp or Instagram**: Google blocks sign-in inside those apps' built-in browsers. Open the link in Safari or Chrome.
- **Sign-in loops back to the login page on iPhone**: the Home Screen fix in step 6 hasn't been done yet.

- **No notifications:** open the Firebase console → **Functions → sendReminders → Logs**. Each send writes a line like `sent "Protein ball" to 2/2 devices`. `0/0` means no phone has enabled reminders yet.
- **Reminders at the wrong time:** the family's time zone is saved when the space is created, from the phone that created it.
- **Notification arrives late:** the function runs every 5 minutes, so a reminder can be up to 5 minutes after its time. If a send was missed, it still goes out within an hour.
- **Updating the app later:** run `npm run build && firebase deploy --only hosting`. Phones pick up the new version the next time the app is opened.
