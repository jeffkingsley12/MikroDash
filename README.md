# MikroDash

React and Vite management dashboard for MikroTik RouterOS hotspots and network administration.

## Views & Features

- **Dashboard** — router overview and live status.
- **Interfaces** — network interface inspection and state.
- **IP Management** — IP addresses, pools, and bindings.
- **Firewall** — firewall rules and traffic overview.
- **Hotspot** — active sessions, vouchers, user profiles, hosts, cookies, and walled garden controls.
- **System** — router health, logs, and console output.

## Prerequisites

- Node.js 18+
- A MikroTik RouterOS device with the REST API enabled

## Setup

```bash
cp .env.example .env.local
# Edit VITE_ROUTER_URL in .env.local to match your router address (e.g. https://192.168.88.1)

npm ci
npm run dev
```

Vite proxies `/router-api` requests to `VITE_ROUTER_URL/rest` with `secure: false` so self-signed RouterOS certificates work cleanly during local development.

## Scripts

- `npm run dev` — start the Vite dev server.
- `npm run build` — build the production bundle.
- `npm run preview` — preview the production build locally.

## Stack

- React 18, Vite 6, React Router 6, Zustand 5, Lucide React

## License

MIT License — see [LICENSE](LICENSE) for details.
