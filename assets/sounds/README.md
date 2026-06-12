# Notification sounds (domain-based)

Each sound covers **all events in its domain**. Events in domains without a
dedicated sound use the system default tone.

| File           | Domain    | Channel id | Backend category |
|----------------|-----------|------------|------------------|
| `tasks.wav`    | Tasks     | `tasks`    | `tasks`          |
| `plans.wav`    | Planning  | `planning` | `planning`       |
| `forecast.wav` | Forecast  | `forecast` | `forecast`       |
| `orders.wav`   | Orders    | `orders`   | `orders`         |
| `sales.wav`    | Sales     | `sales`    | `sales`          |
| `stocks.wav`   | Stocks    | `stocks`   | `stocks`         |
| (system default) | Anything else | `general` | `general`   |

These three places must stay in sync if you rename a file or add a domain:
- `app.json` → `expo-notifications` plugin `sounds` array
- `store/notifications/notificationActions.js` → `NOTIFICATION_CHANNELS`
- backend `helpers/notify.js` → `CATEGORIES`

Notes:
- Keep clips short (≈1–3s), PCM `.wav`.
- Custom sounds + push require a native dev/standalone build (not Expo Go), and
  rebuilding after changing `app.json`. On Android a changed channel sound may need
  app data cleared / reinstall to take effect.
