@AGENTS.md

# InterSki project notes

- Ski school scheduling app for Interski Poiana Brașov. Android + iOS + web (GitHub Pages) from one Expo codebase.
- Roles: admin (reception) and boss have full access; instructors see only their own lessons, can reserve slots
  (status `pending`) that staff must confirm, and get push notifications. Access is enforced in `firestore.rules`;
  any new query an instructor runs must filter `instructorId == uid` or the rules reject it.
- Two themes in `src/theme.tsx`: `indoor` (staff) and `outdoor` (instructor: dark navy, big type, 72 px targets
  for gloves). Brand: navy #05151b, lime #d7ff00, font Archivo (from interski.ro). Keep instructor UI glanceable.
- Firebase JS SDK (works in Expo Go and web). `src/lib/firebase.native.ts` vs `firebase.ts` for auth persistence.
- Push: Cloud Function in `functions/` sends via Expo Push Service; needs Blaze plan, EAS projectId, dev build.
- UI is English + Romanian: strings in `src/i18n/en.ts` / `ro.ts` (ro typed against en keys), `useI18n()` gives
  `t`, `locale`, `setLang`. Language is per user in `users/{uid}.language` (Settings screen); push texts in
  `functions/` follow it. Never inline UI strings. Prices from interski.ro in `src/constants/pricing.ts`.
- Presence: `src/lib/presence.ts` heartbeat writes `online` + `lastSeenAt` every 2 min while foregrounded;
  admin sees it in the Team tab. Users may only self-update `pushTokens`, `language`, `online`, `lastSeenAt`.
- Firebase project: `interski-995ff` (Firestore europe-west1, Email/Password auth). Spark plan until Blaze is linked.
- Before declaring work done: `npm run typecheck`, `npx expo lint`, `npx expo export -p web`.
