# Jewelry Management

Assessment 1 is a jewelry catalog API built with .NET 8, EF Core and PostgreSQL. Products use USD prices and may belong to one collection. Assessment 2 is reserved under `frontend/`.

## Quick start

Requires Docker with Compose. From the repository root:

```sh
cd backend
cp .env.example .env
```

Set `POSTGRES_PASSWORD` in `.env`, then run:

```sh
docker compose up -d --build
```

Open [Swagger](http://localhost:5080/swagger). Startup creates the schema and loads 12 demo products. Set `SEED_DEMO_DATA=false` to skip demo data.

## Documentation

- [Backend setup and tests](backend/README.md)
- [Technical Report](backend/docs/TechnicalReport.pdf)
- [Specification and API examples](backend/docs/Assessment1Specification.xlsx)
- [Postman collection](backend/postman/ProductManagement.postman_collection.json)

This assessment runs locally without authentication or authorization.
