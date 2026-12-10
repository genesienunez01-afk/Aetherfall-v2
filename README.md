# Aetherfall — Render-ready deployment

Aetherfall is a Node.js multiplayer browser game using HTTP and WebSockets. The server hosts the game client from `public/` and the authoritative game simulation.

## Run locally

Requirements: Node.js 18 or newer.

```bash
npm ci
npm start
```

Open http://localhost:3000. Health check: `/healthz`. Map population API: `/api/maps`.

## Deploy to Render

1. Push this folder's contents to the root of a GitHub repository.
2. In Render, choose **New + → Blueprint** and connect the repository. Render reads `render.yaml`.
3. Confirm creation of the `aetherfall` Web Service.
4. Open the generated `onrender.com` URL after the first deploy completes.

Alternatively create a **Web Service** manually: Runtime `Node`, Build command `npm ci`, Start command `npm start`, Health check path `/healthz`. Set `NODE_ENV=production`.

The browser client automatically selects `wss://` on HTTPS. Keep the client and WebSocket server on the same Render service. Do not deploy as a Static Site.

## Hosting notes

- Live players, rooms, enemies, and progression are held in server memory. Restarts/redeploys reset active sessions; persistent accounts and saves are not implemented.
- Render free web services can spin down after inactivity. The first request after spin-down may be delayed; players should reconnect after restarts.
- Before a public production launch, consider an always-on instance, persistent storage/accounts, connection rate limits, and stronger input validation.

## Configuration

- `PORT`: supplied automatically by Render; defaults to 3000 locally.
- `MAX_PLAYERS`: maximum concurrent players per region; defaults to 12.
