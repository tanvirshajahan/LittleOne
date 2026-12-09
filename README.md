# Little One

A phone-installable app (PWA) for pregnancy: daily reminders with push notifications, questions to ask at checkups, a kick counter, and a blood pressure log with a 140/90 warning. Both partners share one space.

Built with React, Vite and Firebase (Auth, Firestore, Cloud Messaging and one scheduled function in `functions/`).

## Run it

```bash
npm install
npm run dev
```

Without a `.env` file it runs in demo mode, and data stays in the browser. To connect Firebase, turn on notifications and put it on your phones, follow [SETUP.md](SETUP.md).
