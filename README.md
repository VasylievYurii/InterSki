# InterSki

Розклад занять лижної школи [Interski Poiana Brașov](https://interski.ro): Android, iOS і вебверсія на GitHub Pages з одного коду (Expo SDK 58 + Expo Router + Firebase).

## Ролі

| Роль | Де працює | Що може |
|---|---|---|
| **Адміністратор** (ресепшн) | у приміщенні, телефон/планшет/сайт | усе: розклад, клієнти, команда, статистика, підтвердження резервів |
| **Шеф** | у приміщенні | те саме, що адміністратор |
| **Інструктор** | на вулиці, телефон | бачить **тільки свій** розклад, резервує вільний час для себе (стає «Очікує підтвердження»), отримує push-сповіщення |

Обмеження доступу забезпечують правила Firestore (`firestore.rules`), а не лише інтерфейс.

## Дизайн

Палітра й шрифт взяті з interski.ro: темно-синій `#05151b`, лаймовий `#d7ff00`, шрифт Archivo (`src/theme.tsx`).

- **Indoor** (адмін, шеф): світлий фон, щільна інформація, кнопки 48 px.
- **Outdoor** (інструктор): темний фон без відблисків, текст на 25% більший, кнопки 72 px (зручно в рукавицях), наступне заняття великим лаймовим блоком угорі, телефон клієнта однією кнопкою.

## Дані (Firestore)

| Колекція | Поля |
|---|---|
| `users/{authUid}` | role (`admin`/`instructor`), firstName, lastName, phone, email, payPercent (частка інструктора, % від ціни уроку), active, deleted (видалений інструктор або адміністратор, власника видалити не можна: контактів і входу немає, ім'я та payPercent лишаються для статистики), pushTokens, language (`en`/`ro`), online, lastSeenAt |
| `clients/{id}` | firstName, lastName, phone, email (необов'язково), notes |
| `lessons/{id}` | date `YYYY-MM-DD`, startMin, durationMin, instructorId/Name, clientId/Name/Phone, guest (хто прийде, якщо клієнт бронював для друга: name, level, ageGroup, lang), discipline (`ski`/`snowboard`), participants, price (lei), status (`pending`/`confirmed`/`cancelled`), source (`admin`/`instructor`) |
| `settings/schedule` | dayStartMin (540 = 09:00), dayEndMin (1020 = 17:00), slotMin (60) |
| `settings/app` | version (остання випущена версія, напр. `"1.1.0"`), androidUrl, iosUrl (звідки її встановити) |

Статистика (вкладка «Статистика») має два режими. **День**: скільки видати кожному інструктору за цей день (кожен урок × його payPercent %) і загальна сума. **Місяць**: підтверджені заняття до сьогодні — години, виручка, скільки заробив кожен інструктор, суми витрат клієнтів. Ціни за замовчуванням — з прайсу interski.ro, у `src/constants/pricing.ts`.

## Перший запуск

1. **Firebase**: створіть проєкт у [console.firebase.google.com](https://console.firebase.google.com) → увімкніть *Authentication → Email/Password* і *Firestore* (регіон `europe-west1` або інший у Європі) → додайте **Web app** → скопіюйте конфіг у `.env` (шаблон `.env.example`).
2. **Правила й індекси**: `npm i -g firebase-tools`, `firebase login`, `firebase use --add`, потім `firebase deploy --only firestore`.
3. **Перший акаунт (адміністратор)**: у *Authentication* створіть користувача, скопіюйте його UID → у Firestore створіть документ `users/<UID>`:
   `role: "admin"`, `firstName`, `lastName`, `phone`, `email`, `active: true`, `pushTokens: []`.
   Далі всі акаунти створюються в додатку, вкладка «Команда».
4. **Запуск**: `npx @expo/agent-cli start`, відскануйте QR в Expo Go, або натисніть `w` для вебверсії.

## Push-сповіщення інструкторам

- Сервер: Cloud Function `functions/src/index.ts` (тригер на `lessons`): «Новий учень», «Резерв підтверджено/відхилено», «Заняття перенесено/скасовано». Потрібен тариф **Blaze**. Розгортання: `cd functions && npm install && cd .. && firebase deploy --only functions`.
- Додаток: потрібен EAS projectId (`npx eas-cli@latest init`) і **development build** (`npx eas-cli@latest build --profile development`); в Expo Go на Android push не працює. Для iOS потрібен акаунт Apple Developer.

## Вебсайт на GitHub Pages

`.github/workflows/deploy-web.yml` збирає й публікує сайт при кожному push у `main`. Один раз: репозиторій назвати `InterSki` (або змінити `experiments.baseUrl` в `app.json`), *Settings → Pages → Source: GitHub Actions*, додати шість змінних `EXPO_PUBLIC_FIREBASE_*` у *Settings → Secrets and variables → Actions → Variables*, і домен `<user>.github.io` в *Firebase → Authentication → Authorized domains*.

## Погода

Прогноз для Пояни-Брашов з Open-Meteo (безкоштовно, без ключа), оновлюється кожні 30 хв. Іконка з температурою біля налаштувань відкриває екран погоди: за замовчуванням погодинно на 48 год, або на 7 днів. Інструктори бачать погодинну смужку над «Next lesson».

## Повідомлення про нову версію

- **Сайт**: кожен деплой пише `version.json` з комітом збірки. Відкрита сторінка перевіряє його (при відкритті, повернувшись на вкладку і кожні 10 хв) і, якщо сайт оновився, показує банер «Reload».
- **Android / iOS**: після випуску нової збірки (`version` в `app.json` підвищено) впишіть у Firestore `settings/app` → `version` і посилання `androidUrl` / `iosUrl` (APK, Google Play або App Store). Застосунки зі старішою версією показують банер «Update». Банер ховається кнопкою «Later» до наступного запуску.

## Команди

```bash
npx @expo/agent-cli start        # dev-сервер
npm run typecheck                # TypeScript
npx expo lint                    # лінтер
npm run export:web               # збірка сайту в dist/
```

## Структура

```
src/app/            маршрути (Expo Router)
  sign-in.tsx, no-access.tsx
  (staff)/          вкладки адміна/шефа: розклад, запити, клієнти, команда, статистика
  book.tsx          запис клієнта (модальне вікно)
  (instructor)/     my-schedule.tsx — екран інструктора
src/components/     UI-компоненти
src/lib/            firebase, auth, hooks, api, availability, notifications
src/theme.tsx       палітра й теми indoor/outdoor
functions/          Cloud Functions (push)
firestore.rules     доступ за ролями
```
