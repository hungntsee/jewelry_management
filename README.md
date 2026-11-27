# Jewelry Management

Jewelry catalog and management workspace built with React, .NET 8 and PostgreSQL.

- `backend/`: Assessment 1 API, tests, Postman collection and report.
- `frontend/`: Assessment 2 web application, tests and report.

## Quick start

Requires Git and Docker with Compose v2. Docker builds both applications.

```sh
git clone https://github.com/hungntsee/jewelry_management.git JewelryManagement
cd JewelryManagement
cp backend/.env.example backend/.env
docker compose --env-file backend/.env up -d --build --wait
```

- [Catalog](http://localhost:5173/catalog)
- [Management](http://localhost:5173/manage/products)
- [Swagger](http://localhost:5080/swagger)

The example configuration is for local review. Change the password or ports in `backend/.env` if needed; no frontend env file is required for Docker.

Startup creates the database schema and loads 12 sample products. Set `SEED_DEMO_DATA=false` to skip them on a new database.

Stop the application without removing its database:

```sh
docker compose --env-file backend/.env down
```

To run the API independently, use `docker compose up -d --build` from `backend/` after configuring its `.env`.

## Development and tests

- [Frontend setup and tests](frontend/README.md)
- [Backend setup and tests](backend/README.md)
- [Postman collection](backend/postman/ProductManagement.postman_collection.json)

## Reports

- [Assessment 1 Report](backend/docs/TechnicalReport.pdf)
- [Assessment 1 Specification](backend/docs/Assessment1Specification.xlsx)
- [Assessment 2 Report](frontend/docs/Assessment2Report.pdf)

This assessment runs locally without authentication or authorization.
