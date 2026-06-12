# Forecast Module — Backend Notes (updated after reviewing aeroplan_db)

The mobile app is now fully aligned with the actual backend contract in `aeroplan_db`:

- Payloads send `forecastQuantity` / `forecastValue` (not quantity/value), plus `accountId`, `inputType`, `notes`.
- Manager Accept → `PATCH /forecasts/:id/status { "status": "reviewed" }`; Reject → `{ "status": "draft" }` (sends it back to the rep for rework).
- App reads `summaryCards`, `totalItem*` / `itemDeficit*` / `itemCoveragePercentage`, `forecastStatus`, and the team payload (`forecasts[]` with `forecastId`, `userName`, `itemsSummary`, root totals).
- `/forecasts/team` is called without `userId` (optional filter only) — matches the service.

## Remaining items to check on the backend side

1. **Rep "Something went wrong" error.** The error handler always returns a JSON `message`, so a generic error on mobile means the response was NOT JSON — i.e. the deployed Heroku app crashed or timed out (HTML error page), or the deployed build is different from this local code. Check `heroku logs --tail` while a rep opens the Forecast screen, and confirm the deployed dyno is running this version (`/api/forecasts` mounted in server.js ✓ locally).
2. **Performance risk:** `getMyForecast` and especially `summarizeTeamForecasts` run many sequential awaits (per rep × per assignment × up to 5 phasing scope queries) and save on every GET. With a real team this can exceed Heroku's 30s limit (H12) → exactly the generic error above. Consider batching queries or caching default phasing per line/year.
3. **Account dropdown:** `validateAccountForForecast` rejects accounts not assigned to the rep. The app currently lists all accounts from `GET /accounts`; a `?assignedTo=me` filter (or reusing `/accounts/my-visits`) would prevent reps picking accounts that will be rejected.
4. **Status semantics:** the model enum is `draft / submitted / reviewed / closed`. Mobile maps Accept→`reviewed`, Reject→`draft`. If you prefer `closed` for accepted/locked forecasts, say so — it's a one-line change in `ForecastTeamScreen.js`.
