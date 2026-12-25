# Metro Station: MERN, AI, 3D, real-time monitoring

**Unofficial student project** about Bengaluru Namma Metro (Purple, Green, Yellow lines, 83 stations); not connected with BMRCL.
- Real: station names and order (Wikipedia, checked Dec 2026), fare slabs effective 9 Feb 2026 (as reported by India TV News).
- Estimated: distance, fare and travel time (from average station spacing).
- Simulated: crowd, trains, lifts and escalators. The 3D station is illustrative, not an as-built model.

## Quick start
Install Node 22+, then double-click `start.bat` (Windows) or run `sh start.sh`. See `HOW-TO-RUN.txt`.

## Manual run (Node 22.9+, MongoDB 7+)
```bash
cp .env.example .env      # fill in JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run setup
npm run build
npm start                 # http://localhost:5000
```
Or with Docker: `docker compose up --build` (after filling in `.env`).

Development with hot reload: `npm run dev --prefix server` (set the variables in your shell) and `npm run dev --prefix client`.

## Test
```bash
npm test                                   # needs MongoDB on localhost (uses database metro_test and DROPS it)
pip install playwright && playwright install chromium
ADMIN_EMAIL=... ADMIN_PASSWORD=... python e2e/e2e.py   # with the app running
```

## Deploy (free tier example)
1. Create a free MongoDB Atlas cluster, add a database user, allow your host's IP range, copy the connection string.
2. Push this folder to a GitHub repository (`.env` is ignored).
3. In Render: New > Blueprint > pick the repo. `render.yaml` is read automatically.
4. Enter `MONGO_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, then deploy.
5. Check `https://<your-app>/api/health` returns `{"ok":true,"db":true}`.

To update: push to GitHub; Render redeploys.

## Demonstration script (5 minutes)
1. Live station: choose Indiranagar (elevated) then Cubbon Park (underground); watch trains, doors, crowd and the line map.
2. Chatbot (press `/`): "fare from Majestic to Indiranagar", "is it crowded now?".
3. Account: register with bad values to show regex errors, then register properly.
4. Tickets: book, note the code.
5. In a second window sign in as admin > Support: broadcast a message (it pops up on the first window), validate the code, try it again to show reuse is refused.

## API
| Method and path | Who | Purpose |
|---|---|---|
| GET /api/health, /stations, /live, /fare, /forecast, /history/:code | anyone | read data |
| POST /api/auth/register, /auth/login | anyone | account (rate limited) |
| POST /api/chat | anyone | chatbot |
| GET/POST /api/tickets, PATCH /api/tickets/:id/cancel | signed in | own tickets |
| GET/POST /api/complaints | signed in | problem reports |
| PATCH /api/admin/complaints/:id, POST /api/admin/announce, /admin/gate | admin | operations |

Socket.IO events from the server: `live` (every 2 s), `alert`.

## How the AI works
- **Chatbot:** Naive Bayes intent classifier plus station-name extraction (`shared/chatbot.js`), answering from live app data. Optional LLM fallback.
- **Crowd forecast:** ridge regression on daily harmonics (`shared/forecast.js`), trained on 3 weeks of **synthetic** data and scored on the 4th. The error figure says nothing about a real metro until you train on real ridership.
