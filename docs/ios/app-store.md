# InterSki on the App Store: texts to paste

Ready-to-paste texts for App Store Connect. **Never write passwords in this file** (the repo is public):
type them straight into App Store Connect → App Review Information.

## App information

| Field | Value |
|---|---|
| Name (30 chars max, unique in the store) | `InterSki` (fallback if taken: `InterSki Poiana Brașov`) |
| Subtitle (30) | `Ski school lesson schedule` |
| Bundle ID | `ro.interski.app` |
| SKU | `interski-ios` |
| Primary language | English (U.S.); add Romanian as a localization |
| Category | Business (secondary: Sports) |
| Price | Free |
| Privacy Policy URL | https://vasylievyurii.github.io/InterSki/privacy.html |
| Support URL | https://vasylievyurii.github.io/InterSki/privacy.html (or interski.ro) |
| Copyright | `2026 Yurii Vasyliev` |
| Age rating | answer "None / No" to every question → 4+ |
| Encryption | handled by `usesNonExemptEncryption: false` in app.json (no question per build) |

### Description (EN)

```
InterSki is the internal scheduling app of the Interski ski and snowboard school in Poiana Brașov, Romania.

For reception and the owner:
• Book private and group lessons, with several instructors per lesson
• See every instructor's day at a glance and who is online
• Confirm or decline lesson requests from instructors
• Keep the client list, skiing levels and notes in one place
• See instructor earnings for the day, month and season

For instructors:
• Your next lesson, client details and notes on one big, glove-friendly screen
• Reserve free slots and ask for changes or cancellations
• Push notifications when a lesson is booked, moved or cancelled
• Hourly mountain weather for Poiana Brașov

Accounts are created by the school's staff; there is no public sign-up.
Available in English and Romanian.
```

### Description (RO)

```
InterSki este aplicația internă de programare a școlii de schi și snowboard Interski din Poiana Brașov.

Pentru recepție și proprietar:
• Rezervă lecții private și de grup, cu mai mulți instructori pe lecție
• Vezi dintr-o privire ziua fiecărui instructor și cine este online
• Confirmă sau refuză cererile de lecții ale instructorilor
• Lista clienților, nivelurile de schi și notele într-un singur loc
• Câștigurile instructorilor pe zi, lună și sezon

Pentru instructori:
• Următoarea lecție, datele clientului și notele pe un ecran mare, ușor de folosit cu mănuși
• Rezervă intervale libere și cere modificări sau anulări
• Notificări push când o lecție este rezervată, mutată sau anulată
• Prognoza meteo pe ore pentru Poiana Brașov

Conturile sunt create de personalul școlii; nu există înregistrare publică.
Disponibilă în engleză și română.
```

Keywords (100 chars, EN): `ski,snowboard,school,instructor,lesson,schedule,booking,Poiana Brasov,Romania`
Keywords (RO): `schi,snowboard,scoala,instructor,lectie,program,rezervare,Poiana Brasov`

## App Privacy (nutrition label)

Tracking: **No**. Data is **linked to the user**, purpose **App Functionality** only, for every type below:

- Contact Info: Name, Email Address, Phone Number
- User Content: Other User Content (lesson notes)
- Identifiers: User ID (Firebase account id)
- Other Data: online status and last-active time (shown to staff)

Not collected: location, contacts, photos, health, financial info, browsing history, diagnostics,
advertising data. (Clients' data is entered by staff; declare it under the same types.)

## App Review Information

Sign-in required: yes. Two demo accounts (test data only):

- Instructor: `test.instructor@interski.ro` (password: in App Store Connect only)
- Admin: TO DO (see the open question in the release plan)

### Review Notes

```
InterSki is the internal scheduling tool of the Interski ski school (Poiana Brașov, Romania), used by about 50 staff members and instructors. It is intended for unlisted distribution: we will file the Unlisted App Distribution request after approval.

DEMO ACCOUNTS
• Instructor: test.instructor@interski.ro – shows the instructor experience: the next lesson, "My schedule", reserving a free slot (it stays "pending" until staff confirm), asking to change or cancel a lesson, weather and today's earnings.
• Admin: [admin email] – shows the reception/owner experience: day timeline of all instructors, booking a lesson, confirming requests, clients, team, and the earnings report.
Please book test lessons only for the instructor "Test Instructor"; the other instructors are real people and receive push notifications.

SIGN-IN AND ACCOUNTS (Guidelines 4.8 and 5.1.1(v))
There is no self sign-up: every account is created by the school's staff in the Team screen. "Sign in with Google" only signs in to an account staff already created for that email; if a Google account has no InterSki account, the app deletes the new login at once and shows "no access". Because sign-in is limited to accounts the organization provides, Sign in with Apple is not required (4.8 exception for an organization's own account system). Staff delete accounts when a person leaves.

PUSH NOTIFICATIONS
Instructors get notifications when a lesson is booked, moved, confirmed or cancelled. They are optional and requested only after sign-in.

MONTH AND SEASON TOTALS (Guideline 2.3.1)
In the admin account, the Statistics tab and the Earnings tab of an instructor's profile show one day by default. The Month and Season totals are kept out of sight on purpose. To see them, tap "Day" 9 times in a row (pauses under 2 seconds): "Month" and "Season" appear next to it. Leaving the screen hides them again.

The app does not use tracking, ads or in-app purchases. Privacy policy: https://vasylievyurii.github.io/InterSki/privacy.html
```

## Unlisted App Distribution request

File at https://developer.apple.com/support/unlisted-app-distribution/ **after** the app is approved
(requests for beta or prerelease apps are declined).

```
App name: InterSki
Apple ID of the app: [from App Store Connect]
Bundle ID: ro.interski.app

Description of the audience: InterSki is the internal scheduling app of the Interski ski and snowboard school in Poiana Brașov, Romania. Its only users are the school's reception, owner and ski instructors (about 50 people). Accounts are created by the school's staff; nobody outside the school can sign in, so a public App Store listing would only confuse other users.

How users get it: the school sends the direct App Store link to each staff member and instructor together with their login.

Why not Apple Business Manager / Custom Apps: many instructors are seasonal freelancers using their own personal iPhones that the school does not manage, so the app must be installable from a plain link with a personal Apple Account.
```

## Before pressing Submit

- [ ] Fresh demo lessons for "Test Instructor" in the coming days (lessons dated in the past look empty)
- [ ] Admin demo account decided and created
- [ ] Screenshots: 6.9" iPhone (1320×2868 or 1290×2796), 3–10 per language; the user takes them on an iPhone
- [ ] `settings/app` in Firestore: add the iOS App Store link once known (new-version banner)
