# Jewelry API

ASP.NET Core (.NET 8), EF Core and PostgreSQL. Products use USD prices and may belong to one collection.

## Run

Requires Docker with Compose. From `backend/`:

```sh
cp .env.example .env
```

Set `POSTGRES_PASSWORD` in `.env`, then:

```sh
docker compose up -d --build
```

Open [Swagger](http://localhost:5080/swagger). Startup creates the final schema and seeds 12 demo products. Set `SEED_DEMO_DATA=false` for an empty catalog.

## Tests

```sh
docker compose --profile test run --build --rm tests
```

The integration suite uses disposable databases. [Postman instructions](postman/tests/README.md) cover the separate API workflow checks.

## Documentation

- [Technical report](docs/TechnicalReport.pdf)
- [Specification and API examples](docs/Assessment1Specification.xlsx)
- [Postman collection](postman/ProductManagement.postman_collection.json)

The initial migration targets a new database. This local assessment has no authentication or authorization.
