# SHOOT'N'CATS — бесплатный push-отправитель (Firebase Cloud Messaging)

Сам FCM бесплатен (сообщения не тарифицируются). Чтобы отправлять push, когда игра
закрыта, нужен маленький сервер. Здесь это **Cloudflare Worker** — бесплатный тариф
(100 000 запросов/сутки, без банковской карты). Секретный ключ сервисного аккаунта
хранится только в секретах воркера и никогда не попадает в клиент.

## Что нужно сделать один раз

1. **VAPID-ключ (публичный).**
   Firebase Console → ⚙ Project settings → **Cloud Messaging** → блок
   **Web Push certificates** → **Generate key pair**. Скопируйте публичный ключ (начинается с `B…`).
   Вставьте его в игре: **Настройки → УВЕДОМЛЕНИЯ НА ТЕЛЕФОН (FCM) → VAPID-КЛЮЧ** (или в
   `js/push-config.js`). Настройки сохраняются в `market/social/config/push` и подхватываются
   на всех устройствах.

2. **Сервисный аккаунт Firebase (секрет — только для воркера!).**
   Firebase Console → ⚙ Project settings → **Service accounts** → **Generate new private key** —
   скачается JSON-файл. Никому его не пересылайте и не кладите в репозиторий.

3. **Развернуть воркер** (нужен бесплатный аккаунт Cloudflare; Node.js уже есть):
   ```powershell
   cd push-worker
   npx wrangler login
   npx wrangler deploy
   npx wrangler secret put FIREBASE_SERVICE_ACCOUNT
   ```
   При запросе секрета вставьте **всё содержимое JSON-файла** сервисного аккаунта одной строкой
   (в PowerShell: `Get-Content путь\к\файлу.json -Raw | npx wrangler secret put FIREBASE_SERVICE_ACCOUNT`).
   `wrangler deploy` выведет адрес вида `https://shootncats-push.<аккаунт>.workers.dev`.

4. В игре: **Настройки → УВЕДОМЛЕНИЯ НА ТЕЛЕФОН (FCM)** → вставьте **URL PUSH-WORKER**
   (например `https://shootncats-push.ваш-аккаунт.workers.dev`) и нажмите
   **СОХРАНИТЬ НАСТРОЙКИ PUSH**. Затем откройте **Друзья** → **🔔 ВКЛЮЧИТЬ УВЕДОМЛЕНИЯ**.

## Как это работает

- Клиент (`js/push.js`) получает FCM-токен через `firebase-messaging-compat`, используя
  наш существующий `sw.js` (он одновременно офлайн-кэш и обработчик push).
- Токен устройства хранится в RTDB: `market/social/push/<uid>/<ключ> = { token, ts, ua }`.
- Когда друг нажимает «ПОЗВАТЬ» (или пишет сообщение), клиент отправляет
  `POST <workerUrl>/push { to, kind, from, name, room|text }`.
- Воркер берёт токены получателя из RTDB, получает OAuth-токен по сервисному аккаунту
  (JWT RS256 → `oauth2.googleapis.com/token`) и шлёт data-only сообщение через
  **FCM HTTP v1** (`https://fcm.googleapis.com/v1/projects/<project>/messages:send`).
- `sw.js` в `onBackgroundMessage` показывает уведомление с вибрацией и кнопками
  «ПРИНЯТЬ» / «ОТКЛОНИТЬ»; клик обрабатывается в `notificationclick`.
- Недействительные/протухшие токены воркер удаляет из базы.

## Проверка

```powershell
curl.exe https://shootncats-push.ваш-аккаунт.workers.dev/health
# {"ok":true,"service":"shootncats-push"}
```

Если `FIREBASE_SERVICE_ACCOUNT` не задан, воркер ответит ошибкой `не настроен`
(клиент при этом просто не получит push, локальные уведомления при открытой вкладке работают).
