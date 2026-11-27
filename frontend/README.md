# Assessment 2 Frontend

React 19, TypeScript, Vite and Tailwind CSS 4. Includes a public catalog and a management workspace for products, stock and reference data.

## Run locally

Use Node.js 24 LTS and start the [backend](../backend/README.md) on port `5080`. From the repository root:

```sh
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Vite proxies API and demo images to the backend. No frontend env file is needed with the defaults. To change the backend address, copy `.env.example` to `.env`, set `API_PROXY_TARGET` and restart Vite.

For the full Docker setup, follow the [root README](../README.md). Run Docker or the Vite development server on port `5173`, one at a time.

## Verify

```sh
npm run check
npm test
npm run build
```

[Browser test setup](tests/README.md)

## Documentation

- [Assessment 2 Report](docs/Assessment2Report.pdf)
- [Editable report](docs/Assessment2Report.docx)
- [Architecture and component hierarchy](docs/diagrams/FrontendArchitecture.drawio)

Image management uses URLs. File uploads, authentication and checkout require additional backend support.
