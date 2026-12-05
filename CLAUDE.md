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
- UI strings are Ukrainian, inline. Prices from interski.ro in `src/constants/pricing.ts`.
- Before declaring work done: `npm run typecheck`, `npx expo lint`, `npx expo export -p web`.
