@AGENTS.md

# InterSki project notes

- Ski school scheduling app for Interski Poiana Brașov. Android + iOS + web (GitHub Pages) from one Expo codebase.
- Roles: admin (reception and owner) has full access; `users/{uid}.owner: true` (set only by hand in the console)
  marks the owner, whom other staff can't change, disable or delete; instructors see only their own lessons, can reserve slots
  (status `pending`) that staff must confirm, and get push notifications. Access is enforced in `firestore.rules`;
  any new query an instructor runs must filter `instructorId == uid` or the rules reject it.
- Two themes in `src/theme.tsx`: `indoor` (staff) and `outdoor` (instructor: dark navy, big type, 72 px targets
  for gloves). Brand: navy #05151b, lime #d7ff00, font Archivo (from interski.ro). Keep instructor UI glanceable.
- Firebase JS SDK (works in Expo Go and web). `src/lib/firebase.native.ts` vs `firebase.ts` for auth persistence.
- Push: Cloud Functions in `functions/` send via Expo Push Service (a phone's token is removed on sign-out); needs Blaze plan, EAS projectId, dev build.
  Android phones get a data-only message straight from Firebase (`users/{uid}.fcmPhones`, `functions/src/push.ts`), with
  Expo as the fallback: a push drawn by Android itself has no "Call" button, and its tap is lost if the app was unloaded.
- UI is English + Romanian: strings in `src/i18n/en.ts` / `ro.ts` (ro typed against en keys), `useI18n()` gives
  `t`, `locale`, `setLang`. Language is per user in `users/{uid}.language` (Settings screen); push texts in
  `functions/` follow it. Never inline UI strings. Prices from interski.ro in `src/constants/pricing.ts`.
- Work schedule: an instructor picks their days (or hours) for a month once, without approval
  (`schedules/{YYYY-MM}/instructors/{uid}`, screen `/work-days`); after that only staff writes it, by approving a
  `scheduleRequests/{id}` with a reason (Requests tab) or by editing the days itself
  (`/work-days?instructor=<id>` from the instructor's profile; logged in `scheduleRequests` as `byStaff`). `src/lib/work-schedule.ts` has the logic. Booking hides
  instructors who are off at that time; a month not picked yet counts as available. Staff get a push about each
  request (they register for push in `(staff)/_layout.tsx`), the instructor gets one about the answer.
- Staff pushes: every instructor request (reservation, lesson change or cancel, schedule change) goes to all active
  admins via `pushToStaff` in `functions/src/push.ts`, with a "Call" button (category `call_instructor`, registered
  by the app in `src/lib/notifications.ts`); the phone number is looked up in the app, never put in the push.
- Presence: `src/lib/presence.ts` heartbeat writes `online` + `lastSeenAt` every 2 min while foregrounded;
  admin sees it in the Team tab. Users may only self-update `pushTokens`, `language`, `online`, `lastSeenAt`.
- Firebase project: `interski-995ff` (Firestore europe-west1, Blaze with a $1/month alert budget; Firestore cannot
  be spend-capped). Auth: Email/Password + Google. Google is web-only for now (`src/lib/google-signin.ts`,
  `.native.ts` stub until a dev build with native Google Sign-In); it only signs in to accounts staff created and
  deletes any brand-new Google user, so the email stays free for staff to create. `vasylievyurii.github.io` is an
  authorised auth domain.
- Weather: `src/lib/weather.ts` (Open-Meteo, no key, Poiana Brașov coords, one shared fetch every 30 min);
  header `WeatherButton` → `/weather` (hourly by default, 7 days); instructors get `HourlyStrip` above Next lesson.
- Phones update themselves (EAS Update, `src/lib/ota.native.ts`; runtime version = `version` in `app.json`):
  - only JS, texts or bundled images changed: keep `version`, publish with `npx eas-cli update` to channel `preview` for
    Android (the APK is the `preview` profile) and `production` for iOS (`update:android` / `update:ios` in package.json);
  - anything native changed (a package with native code, `app.json` plugins/icons/permissions, SDK): bump `version` and
    build. Never publish an update with native changes under an old `version`: it would crash installed apps.
- New-version banner (`src/lib/app-update.ts`): web compares the bundled `EXPO_PUBLIC_BUILD_ID` with the deployed
  `version.json`; native compares `app.json` `version` with Firestore `settings/app.version` (set by hand per release).
- Before declaring work done: `npm run typecheck`, `npx expo lint`, `npx expo export -p web`.
