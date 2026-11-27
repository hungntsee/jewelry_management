# Jewelry API

ASP.NET Core (.NET 8), EF Core and PostgreSQL. Products use USD prices and may belong to one collection.

## Run

For the complete application, follow the [root README](../README.md). To run only the API, use Docker with Compose v2 from `backend/`:

```sh
cp .env.example .env
docker compose up -d --build --wait
```

Open [Swagger](http://localhost:5080/swagger). The example env uses local demo values. Startup creates the schema and seeds 12 products; set `SEED_DEMO_DATA=false` for a new empty catalog.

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
