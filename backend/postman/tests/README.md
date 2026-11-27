# Postman tests

From `backend/`, after creating `.env`, start a separate test instance:

```sh
API_PORT=5081 DB_PORT=5435 docker compose -p jewelry-verification up -d --build
```

Import both test collections and `JewelryTest.postman_environment.json`. Select **Jewelry Test Environment** and run Read-only Tests, then Workflow Tests. Test records stay in the separate verification database.

To run with Newman, install Node.js and use:

```sh
npx newman@6.2.1 run postman/tests/CatalogReadOnly.postman_collection.json \
  -e postman/tests/JewelryTest.postman_environment.json

npx newman@6.2.1 run postman/tests/CatalogWorkflow.postman_collection.json \
  -e postman/tests/JewelryTest.postman_environment.json
```

Stop the test instance:

```sh
API_PORT=5081 DB_PORT=5435 docker compose -p jewelry-verification down --volumes
```
