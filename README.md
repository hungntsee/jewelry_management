# Jewelry Management

Jewelry catalog and management workspace built with React, .NET 8 and PostgreSQL.

- `backend/`: Assessment 1 API, tests, Postman collection and report.
- `frontend/`: Assessment 2 web application, tests and report.

## Quick start

Requires Docker with Compose.

```sh
cp backend/.env.example backend/.env
```

Set `POSTGRES_PASSWORD` in `backend/.env`, then run from the repository root:

```sh
docker compose --env-file backend/.env up -d --build --wait
```

- [Catalog](http://localhost:5173/catalog)
- [Management](http://localhost:5173/manage/products)
- [Swagger](http://localhost:5080/swagger)

Startup applies migrations and loads 12 sample products. Set `SEED_DEMO_DATA=false` to skip them. Stop with `docker compose --env-file backend/.env down`.

To run the API independently, use `docker compose up -d --build` from `backend/` after configuring its `.env`.

## Development and tests

- [Frontend setup and tests](frontend/README.md)
- [Backend setup and tests](backend/README.md)
- [Postman collection](backend/postman/ProductManagement.postman_collection.json)

## Reports

- [Assessment 1 Report](backend/docs/TechnicalReport.pdf)
- [Assessment 1 Specification](backend/docs/Assessment1Specification.xlsx)
- [Assessment 2 Report](frontend/docs/Assessment2Report.docx)

This assessment runs locally without authentication or authorization.
