# Frontend tests

From `frontend/`:

```sh
npm ci
npm test
```

Vitest covers validation, exact prices and versions, HTTP contracts, pagination, feedback components and pending stock records. HTTP integration tests use MSW fixtures.

## Browser workflows

Playwright runs against the production frontend and real API. Some tests create and change records, so use a separate Compose project and database.

From the repository root, after setting up `backend/.env`:

```sh
API_PORT=5082 DB_PORT=5436 FRONTEND_PORT=5174 docker compose --env-file backend/.env -p jewelry-e2e up -d --build --wait
cd frontend
npx playwright install chromium
npm run test:e2e
```

The default test URL is `http://127.0.0.1:5174`. Set `E2E_BASE_URL` to use another isolated environment. The suite covers catalog filters, product and reference workflows, edit conflicts, draft recovery and idempotent stock retries. A few tests intercept responses to reproduce network failures or malformed data.

The tests leave historical records and collections in this test database. To stop it, run from the repository root:

```sh
API_PORT=5082 DB_PORT=5436 FRONTEND_PORT=5174 docker compose --env-file backend/.env -p jewelry-e2e down
```

Add `--volumes` only when you want to discard that test database.
