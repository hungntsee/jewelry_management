# Jewelry Management

Assessment 1 is a jewelry catalog API built with .NET 8, EF Core and PostgreSQL. Assessment 2 is reserved under `frontend/` and has no implementation yet.

```text
backend/
  src/                 API, business services, domain entities and persistence
  tests/               PostgreSQL integration tests
  docs/                Technical Report, specification and editable diagrams
  postman/             Business APIs, environments and separate test collections
  docker-compose.yml   API, database and optional test runner
frontend/
  README.md            Assessment 2 placeholder
```

## Run Assessment 1

Requires Docker with Compose v2. A local .NET installation is optional.

```sh
git clone https://github.com/hungntsee/jewelry_management.git JewelryManagement
cd JewelryManagement/backend
cp .env.example .env
```

Set `POSTGRES_PASSWORD` in `.env` to a local password, then start the backend:

```sh
docker compose up -d --build
```

- Swagger UI: [http://localhost:5080/swagger](http://localhost:5080/swagger)
- OpenAPI: [http://localhost:5080/swagger/v1/swagger.json](http://localhost:5080/swagger/v1/swagger.json)
- PostgreSQL: `localhost:5434`

Compose creates the database, applies migrations and loads the demo catalog. Ports bind to localhost. If a port is occupied, change `API_PORT` or `DB_PORT` in `.env` and update the Postman `baseUrl` accordingly.

Stop with `docker compose down`. Database data remains in the named volume. Changing the PostgreSQL password in `.env` does not change credentials in an existing volume; choose it before the first start.

## Demo catalog

The sample catalog contains 12 products, 24 size variants, 5 categories, 6 materials and 4 collections. Products have VND/USD selling prices, optional list prices, descriptions, specifications and bundled SVG illustrations. Eleven products are visible; Celeste Pearl Stud Earrings is out of stock, and Aurora Rose Gold Ring is hidden. These states are available for frontend previews.

Start with [the public catalog](http://localhost:5080/api/catalog/products?limit=5). Use `/api/categories`, `/api/materials` and `/api/collections` to retrieve filter IDs, then pass `categoryId`, `materialId` or `collectionId` to the catalog endpoint. For price filtering, add `currency=VND&minPrice=1000000&maxPrice=3000000`.

Demo seeding runs once per missing product in a database transaction. Repeated or concurrent seed runs do not duplicate data, reset stock, overwrite edits or restore soft-deleted products. Opening quantities have stock-adjustment receipts. Images are served from `/demo/images/`; their absolute URLs use the API port configured at first seeding.

Set `SEED_DEMO_DATA=false` before starting to skip the sample catalog. This does not remove existing data. Migration seeds remain limited to VND/USD, the two price types, Rings and Sterling Silver. Outside Compose, enable `Database__SeedDemoData` and set `DemoData__PublicBaseUrl` to the API's public address after applying migrations. Sample names, specifications and prices are fictional preview data.

## Run tests

From `backend/`, using the same `.env`:

```sh
docker compose --profile test run --build --rm tests
```

The test runner uses .NET 8 and the Compose database server. Each run creates and drops its own randomly named test database. It does not reset the application database. This local PostgreSQL role must have permission to create databases. Results are printed to the console.

With a local .NET 8 SDK, set `TEST_DATABASE_CONNECTION` to the PostgreSQL server connection string, then run `dotnet test --configuration Release` from `backend/`.

## Verify with Postman

Import the [business API collection](backend/postman/ProductManagement.postman_collection.json) and [Jewelry Environment](backend/postman/Jewelry.postman_environment.json). Select Jewelry Environment, then send `GetCatalogProducts` or `GetProducts`. The 28 endpoints are grouped by business area and use prefilled demo IDs. Optional filters are disabled in Params; enable only the filters you need. Price bounds also require `currency`.

Sample IDs, versions and new-product codes are stored in Collection Variables. Jewelry Environment contains only baseUrl. Requests such as `GetProduct` refresh the collection version for later edits. Create requests save newly created IDs separately. The 14 GET endpoints include saved successful response examples. Read each request's description before changing or deleting sample data.

Automated scenarios are in the separate [Workflow Tests collection](backend/postman/tests/CatalogWorkflow.postman_collection.json). Run that entire collection in order. It creates its own data and verifies validation, stale versions, stock retries, deletion and reference integrity.

The [Read-only Tests collection](backend/postman/tests/CatalogReadOnly.postman_collection.json) checks all 14 GET examples against the demo catalog without changing it.

Use the [Jewelry Test Environment](backend/postman/tests/JewelryTest.postman_environment.json) for both test collections. From `backend/`, start an isolated Compose project on different ports so generated test records stay outside the preview database:

```sh
API_PORT=5081 DB_PORT=5435 docker compose -p jewelry-verification up -d --build
```

With Node.js installed:

```sh
npx newman@6.2.1 run postman/tests/CatalogReadOnly.postman_collection.json -e postman/tests/JewelryTest.postman_environment.json
npx newman@6.2.1 run postman/tests/CatalogWorkflow.postman_collection.json -e postman/tests/JewelryTest.postman_environment.json
```

Stop and remove only the verification database with `API_PORT=5081 DB_PORT=5435 docker compose -p jewelry-verification down --volumes`.

## Configuration

| Variable | Purpose |
| --- | --- |
| `POSTGRES_PASSWORD` | Required local database password; keep it in the untracked `.env`. |
| `POSTGRES_DB`, `POSTGRES_USER` | Default to `jewelry`. |
| `API_PORT`, `DB_PORT` | Default to `5080` and `5434`. |
| `ConnectionStrings__Catalog` | Required when running the API outside Compose. |
| `Database__ApplyMigrations` | Defaults to false; Compose enables it for local setup. |
| `SEED_DEMO_DATA` | Compose only: defaults to true; set false to skip the demo catalog. |
| `Database__SeedDemoData`, `DemoData__PublicBaseUrl` | Outside Compose: opt-in demo seeding and the public API address for image URLs. |
| `TEST_DATABASE_CONNECTION` | Required when running tests outside Compose. |

For local SDK development, set `ConnectionStrings__Catalog`, run `dotnet tool restore`, apply `dotnet ef database update --project src/ProductManagement.Api`, then run `dotnet run --project src/ProductManagement.Api --urls http://localhost:5080` from `backend/`. Apply migrations once as a deployment step when running multiple API instances.

## Technical report

The [Assessment 1 Technical Report](backend/docs/TechnicalReport.pdf) explains the five evaluation criteria, architecture, database design and concurrency decisions. The [Assessment 1 Specification](backend/docs/Assessment1Specification.xlsx) contains the overview, features, use cases, development tasks, test cases, API contracts and response models. The report references the relevant workbook sheets. Editable diagrams are in [backend/docs/diagrams](backend/docs/diagrams/).

The API is a local assessment implementation without authentication or authorization. Orders, checkout, reservations, automatic currency conversion and multiple warehouses are outside scope. Production deployment requires access control, operational hardening and load/failover verification.
