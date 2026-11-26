using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Npgsql;
using Xunit;

namespace ProductManagement.IntegrationTests;

public sealed class CatalogTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private static Guid Id(JsonNode node) => node["id"]!.GetValue<Guid>();
    private static long Version(JsonNode node) => node["version"]!.GetValue<long>();

    [Fact]
    public async Task Configuration_and_swagger_expose_the_contract()
    {
        using var currencies = await api.Client.GetAsync("/api/currencies");
        var body = (await currencies.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal(2, body["data"]!.AsArray().Count);
        Assert.Contains("no-store", currencies.Headers.CacheControl!.ToString());
        Assert.True(currencies.Headers.Contains("X-Trace-Id"));
        var swagger = await api.Client.GetFromJsonAsync<JsonNode>("/swagger/v1/swagger.json");
        Assert.NotNull(swagger!["paths"]!["/api/products/{productId}"]!["put"]);
        Assert.Contains("X-Expected-Version", swagger.ToJsonString());
        Assert.Contains("Idempotency-Key", swagger.ToJsonString());
        Assert.NotNull(swagger["paths"]!["/api/products/{productId}"]!["get"]!["responses"]!["200"]!["headers"]!["X-Resource-Version"]);
        var types = await api.Client.GetFromJsonAsync<JsonNode>("/api/price-types");
        Assert.Equal(2, types!["data"]!.AsArray().Count);
    }

    [Fact]
    public async Task Create_read_show_hide_update_and_delete_round_trip()
    {
        var product = await api.Create();
        var id = Id(product);
        Assert.False(product["isVisible"]!.GetValue<bool>());
        Assert.False(product["isAvailable"]!.GetValue<bool>());
        Assert.Equal(HttpStatusCode.NotFound, (await api.Client.GetAsync($"/api/catalog/products/{id}")).StatusCode);
        using var show = await api.Send(HttpMethod.Patch, $"/api/products/{id}/visibility", new JsonObject { ["isVisible"] = true }, Version(product));
        Assert.Equal(HttpStatusCode.OK, show.StatusCode);
        Assert.Equal("2", show.Headers.GetValues("X-Resource-Version").Single());
        var visible = await api.Client.GetFromJsonAsync<JsonNode>($"/api/catalog/products/{id}");
        Assert.True(visible!["data"]!["isVisible"]!.GetValue<bool>());
        var edit = ApiFixture.Edit(await api.Get(id));
        edit["description"] = "Updated description";
        using var update = await api.Send(HttpMethod.Put, $"/api/products/{id}", edit, 2);
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        Assert.Equal("Updated description", (await api.Get(id))["description"]!.GetValue<string>());
        Assert.Equal(HttpStatusCode.OK, (await api.Send(HttpMethod.Patch, $"/api/products/{id}/visibility", new JsonObject { ["isVisible"] = false }, 3)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await api.Send(HttpMethod.Delete, $"/api/products/{id}", version: 4)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await api.Send(HttpMethod.Delete, $"/api/products/{id}", version: 4)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await api.Client.GetAsync($"/api/products/{id}")).StatusCode);
        var duplicate = ApiFixture.Payload();
        duplicate["productCode"] = product["productCode"]!.DeepClone();
        Assert.Equal(HttpStatusCode.Conflict, (await api.Send(HttpMethod.Post, "/api/products", duplicate)).StatusCode);
    }

    [Theory]
    [InlineData("missingName")]
    [InlineData("negativeStock")]
    [InlineData("missingCurrency")]
    [InlineData("vndPrecision")]
    [InlineData("usdPrecision")]
    [InlineData("duplicatePrice")]
    [InlineData("invalidReference")]
    [InlineData("invalidImage")]
    [InlineData("duplicateSize")]
    [InlineData("nullVariant")]
    [InlineData("readonlyQuantity")]
    [InlineData("partialListPrice")]
    [InlineData("mixedOneSize")]
    public async Task Invalid_creation_preserves_database_integrity(string scenario)
    {
        var body = ApiFixture.Payload();
        var variants = body["variants"]!.AsArray();
        var prices = variants[0]!["prices"]!.AsArray();
        switch (scenario)
        {
            case "partialListPrice":
                prices.Add(new JsonObject
                {
                    ["currencyCode"] = "USD",
                    ["priceTypeCode"] = "list",
                    ["amount"] = 50
                });
                break;
            case "mixedOneSize":
                var unsized = variants[0]!.DeepClone();
                unsized["sku"] = "UNSIZED-" + Guid.NewGuid().ToString("N");
                unsized["sizeCode"] = "ONE_SIZE";
                variants.Add(unsized);
                break;
            case "missingName":
                body.Remove("name");
                break;
            case "negativeStock":
                variants[0]!["initialQuantity"] = -1;
                break;
            case "missingCurrency":
                prices.RemoveAt(1);
                break;
            case "vndPrecision":
                prices[0]!["amount"] = 1.5m;
                break;
            case "usdPrecision":
                prices[1]!["amount"] = 1.001m;
                break;
            case "duplicatePrice":
                prices.Add(prices[0]!.DeepClone());
                break;
            case "invalidReference":
                body["categoryId"] = Guid.NewGuid();
                break;
            case "invalidImage":
                body["images"] = new JsonArray(new JsonObject
                {
                    ["url"] = "ftp://example.com/a.jpg",
                    ["sortOrder"] = 0
                });
                break;
            case "duplicateSize":
                var second = variants[0]!.DeepClone();
                second["sku"] = "OTHER-" + Guid.NewGuid().ToString("N");
                variants.Add(second);
                break;
            case "nullVariant":
                variants[0] = null;
                break;
            case "readonlyQuantity":
                variants[0]!["stockOnHand"] = 10;
                break;
        }
        using var response = await api.Send(HttpMethod.Post, "/api/products", body);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType!.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonNode>();
        Assert.Equal(400, problem!["status"]!.GetValue<int>());
        Assert.NotNull(problem["traceId"]);
        Assert.NotNull(problem["code"]);
        await using var connection = await api.OpenConnection();
        await using var command = new NpgsqlCommand(
            "SELECT count(*) FROM products WHERE product_code = @code",
            connection);
        command.Parameters.AddWithValue("code", body["productCode"]!.GetValue<string>());
        Assert.Equal(0L, await command.ExecuteScalarAsync());
    }

    [Fact]
    public async Task Concurrent_code_creation_has_one_winner()
    {
        var first = ApiFixture.Payload();
        var second = first.DeepClone();
        second["productCode"] = " " + first["productCode"]!.GetValue<string>().ToLowerInvariant() + " ";
        second["variants"]![0]!["sku"] = "SECOND-" + Guid.NewGuid().ToString("N");
        await using var connection = await api.OpenConnection();
        await using var transaction = await connection.BeginTransactionAsync();
        await using var command = new NpgsqlCommand(
            "SELECT id FROM categories WHERE id = @id FOR UPDATE",
            connection,
            transaction);
        command.Parameters.AddWithValue("id", Guid.Parse(ApiFixture.CategoryId));
        await command.ExecuteScalarAsync();
        var a = api.Send(HttpMethod.Post, "/api/products", first);
        var b = api.Send(HttpMethod.Post, "/api/products", second);
        await api.WaitForBlockedRequests(2);
        await transaction.CommitAsync();
        var results = await Task.WhenAll(a, b);
        Assert.Equal(1, results.Count(x => x.StatusCode == HttpStatusCode.Created));
        Assert.Equal(1, results.Count(x => x.StatusCode == HttpStatusCode.Conflict));
    }

    [Fact]
    public async Task Concurrent_edits_cannot_lose_an_update()
    {
        var product = await api.Create();
        var id = Id(product);
        var first = ApiFixture.Edit(product);
        var second = first.DeepClone();
        first["name"] = "First edit";
        second["name"] = "Second edit";
        await using var connection = await api.OpenConnection();
        await using var transaction = await connection.BeginTransactionAsync();
        await LockProduct(connection, transaction, id);
        var a = api.Send(HttpMethod.Put, $"/api/products/{id}", first, 1);
        var b = api.Send(HttpMethod.Put, $"/api/products/{id}", second, 1);
        await api.WaitForBlockedRequests(2);
        await transaction.CommitAsync();
        var results = await Task.WhenAll(a, b);
        Assert.Equal(1, results.Count(x => x.StatusCode == HttpStatusCode.OK));
        Assert.Equal(1, results.Count(x => x.StatusCode == HttpStatusCode.Conflict));
        var current = await api.Get(id);
        Assert.Equal(2, Version(current));
        Assert.Contains(current["name"]!.GetValue<string>(), new[] { "First edit", "Second edit" });
        Assert.Equal(2, current["variants"]![0]!["prices"]!.AsArray().Count);
    }

    [Fact]
    public async Task Last_unit_can_be_decreased_only_once()
    {
        var product = await api.Create(ApiFixture.Payload(1));
        var id = Id(product);
        var variant = product["variants"]![0]!["id"]!.GetValue<Guid>();
        var body = new JsonObject
        {
            ["variantId"] = variant,
            ["delta"] = -1,
            ["reason"] = "Stock count"
        };
        await using var connection = await api.OpenConnection();
        await using var transaction = await connection.BeginTransactionAsync();
        await LockProduct(connection, transaction, id);
        var a = api.Send(HttpMethod.Post, $"/api/products/{id}/stock-adjustments", body, 1, Guid.NewGuid());
        var b = api.Send(HttpMethod.Post, $"/api/products/{id}/stock-adjustments", body.DeepClone(), 1, Guid.NewGuid());
        await api.WaitForBlockedRequests(2);
        await transaction.CommitAsync();
        var results = await Task.WhenAll(a, b);
        Assert.Equal(1, results.Count(x => x.StatusCode == HttpStatusCode.Created));
        Assert.Equal(1, results.Count(x => x.StatusCode == HttpStatusCode.Conflict));
        var current = await api.Get(id);
        Assert.Equal(0, current["variants"]![0]!["stockOnHand"]!.GetValue<int>());
        Assert.False(current["isAvailable"]!.GetValue<bool>());
        await using var sum = new NpgsqlCommand(
            "SELECT sum(delta) FROM stock_adjustments WHERE variant_id = @id",
            connection);
        sum.Parameters.AddWithValue("id", variant);
        Assert.Equal(0L, await sum.ExecuteScalarAsync());
    }

    [Fact]
    public async Task Concurrent_retry_returns_the_original_receipt()
    {
        var product = await api.Create(ApiFixture.Payload(3));
        var id = Id(product);
        var key = Guid.NewGuid();
        var body = new JsonObject
        {
            ["variantId"] = product["variants"]![0]!["id"]!.DeepClone(),
            ["delta"] = -1,
            ["reason"] = "Correction"
        };
        await using var connection = await api.OpenConnection();
        await using var transaction = await connection.BeginTransactionAsync();
        await LockProduct(connection, transaction, id);
        var a = api.Send(HttpMethod.Post, $"/api/products/{id}/stock-adjustments", body, 1, key);
        var b = api.Send(HttpMethod.Post, $"/api/products/{id}/stock-adjustments", body.DeepClone(), 1, key);
        await api.WaitForBlockedRequests(2);
        await transaction.CommitAsync();
        var results = await Task.WhenAll(a, b);
        Assert.Equal(1, results.Count(x => x.StatusCode == HttpStatusCode.Created));
        Assert.Equal(1, results.Count(x => x.StatusCode == HttpStatusCode.OK));
        var current = await api.Get(id);
        Assert.Equal(2, current["variants"]![0]!["stockOnHand"]!.GetValue<int>());
        Assert.Equal(2, Version(current));
        body["reason"] = "Different payload";
        Assert.Equal(HttpStatusCode.Conflict, (await api.Send(HttpMethod.Post, $"/api/products/{id}/stock-adjustments", body, 1, key)).StatusCode);
    }

    [Fact]
    public async Task Headers_and_query_validation_are_consistent()
    {
        var product = await api.Create();
        var id = Id(product);
        Assert.Equal((HttpStatusCode)428, (await api.Send(HttpMethod.Put, $"/api/products/{id}", ApiFixture.Edit(product))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await api.Send(HttpMethod.Put, $"/api/products/{id}", ApiFixture.Edit(product), 0)).StatusCode);
        foreach (var query in new[] { "limit=101", "limit=0", "cursor=bad", "minPrice=1", "currency=GBP", "currency=USD&minPrice=10&maxPrice=1" })
            Assert.Equal(HttpStatusCode.BadRequest, (await api.Client.GetAsync("/api/products?" + query)).StatusCode);
        var missing = await api.Client.GetAsync("/api/products/not-a-guid");
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Equal("application/problem+json", missing.Content.Headers.ContentType!.MediaType);
    }

    [Fact]
    public async Task Category_material_and_collection_management_preserve_references()
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];
        using var categoryResponse = await api.Send(HttpMethod.Post, "/api/categories", new JsonObject { ["name"] = "Category " + suffix });
        Assert.Equal(HttpStatusCode.Created, categoryResponse.StatusCode);
        var category = (await categoryResponse.Content.ReadFromJsonAsync<JsonNode>())!["data"]!;
        Assert.Equal(HttpStatusCode.OK, (await api.Client.GetAsync(categoryResponse.Headers.Location)).StatusCode);
        using var materialResponse = await api.Send(HttpMethod.Post, "/api/materials", new JsonObject { ["name"] = "Material " + suffix });
        var material = (await materialResponse.Content.ReadFromJsonAsync<JsonNode>())!["data"]!;
        Assert.Equal(HttpStatusCode.OK, (await api.Client.GetAsync(materialResponse.Headers.Location)).StatusCode);
        var collectionResponse = await api.Send(HttpMethod.Post, "/api/collections", new JsonObject { ["name"] = "Collection " + suffix });
        var collection = (await collectionResponse.Content.ReadFromJsonAsync<JsonNode>())!["data"]!;
        Assert.Equal(HttpStatusCode.OK, (await api.Client.GetAsync(collectionResponse.Headers.Location)).StatusCode);
        var payload = ApiFixture.Payload();
        payload["categoryId"] = category["id"]!.DeepClone();
        payload["materialIds"] = new JsonArray(material["id"]!.DeepClone());
        payload["collectionIds"] = new JsonArray(collection["id"]!.DeepClone());
        var product = await api.Create(payload);
        var blockedDelete = await api.Send(HttpMethod.Delete, "/api/categories/" + Id(category), version: 1);
        Assert.True(blockedDelete.StatusCode == HttpStatusCode.Conflict, await blockedDelete.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.OK, (await api.Send(HttpMethod.Patch, "/api/materials/" + Id(material) + "/status", new JsonObject { ["isActive"] = false }, 1)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await api.Send(HttpMethod.Put, "/api/products/" + Id(product), ApiFixture.Edit(product), 1)).StatusCode);
        var another = ApiFixture.Payload();
        another["materialIds"] = new JsonArray(material["id"]!.DeepClone());
        Assert.Equal(HttpStatusCode.BadRequest, (await api.Send(HttpMethod.Post, "/api/products", another)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await api.Send(HttpMethod.Put, "/api/categories/" + Id(category), new JsonObject { ["name"] = "Renamed " + suffix }, 1)).StatusCode);
        Assert.Equal("Renamed " + suffix, (await api.Get(Id(product)))["category"]!["name"]!.GetValue<string>());
        Assert.Equal(HttpStatusCode.Conflict, (await api.Send(HttpMethod.Post, "/api/collections", new JsonObject { ["name"] = " collection " + suffix.ToUpperInvariant() + " " })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await api.Client.GetAsync("/api/materials?activeOnly=false")).StatusCode);
    }

    [Fact]
    public async Task Combined_filters_use_one_currency_and_return_unique_products()
    {
        var collectionResponse = await api.Send(HttpMethod.Post, "/api/collections", new JsonObject { ["name"] = "Filter " + Guid.NewGuid() });
        var collection = (await collectionResponse.Content.ReadFromJsonAsync<JsonNode>())!["data"]!;
        var payload = ApiFixture.Payload(0);
        payload["collectionIds"] = new JsonArray(collection["id"]!.DeepClone());
        var product = await api.Create(payload);
        await api.Send(HttpMethod.Patch, "/api/products/" + Id(product) + "/visibility", new JsonObject { ["isVisible"] = true }, 1);
        var query = $"/api/catalog/products?categoryId={ApiFixture.CategoryId}&materialId={ApiFixture.MaterialId}&collectionId={Id(collection)}&currency=USD&minPrice=40&maxPrice=40";
        var result = (await api.Client.GetFromJsonAsync<JsonNode>(query))!["data"]!["items"]!.AsArray();
        Assert.Single(result);
        Assert.Equal(Id(product), Id(result[0]!));
        var empty = await api.Client.GetFromJsonAsync<JsonNode>(query.Replace("minPrice=40&maxPrice=40", "minPrice=41&maxPrice=42"));
        Assert.Empty(empty!["data"]!["items"]!.AsArray());
        var vnd = await api.Client.GetFromJsonAsync<JsonNode>(query.Replace("currency=USD&minPrice=40&maxPrice=40", "currency=VND&minPrice=1000000&maxPrice=1000000"));
        Assert.Single(vnd!["data"]!["items"]!.AsArray());
    }

    [Fact]
    public async Task Paging_has_no_duplicate_or_missing_items_over_unchanged_data()
    {
        await api.Create();
        await api.Create();
        var all = new HashSet<Guid>();
        string? cursor = null;
        do
        {
            var page = (await api.Client.GetFromJsonAsync<JsonNode>("/api/products?limit=1" + (cursor is null ? "" : "&cursor=" + cursor)))!["data"]!;
            foreach (var item in page["items"]!.AsArray()) Assert.True(all.Add(Id(item!)));
            cursor = page["nextCursor"]?.GetValue<string>();
            Assert.Equal(cursor is not null, page["hasMore"]!.GetValue<bool>());
        } while (cursor is not null);
        await using var connection = await api.OpenConnection();
        await using var command = new NpgsqlCommand(
            "SELECT count(*) FROM products WHERE deleted_at IS NULL",
            connection);
        Assert.Equal((long)all.Count, await command.ExecuteScalarAsync());
    }

    [Fact]
    public async Task Image_reordering_is_atomic_and_invalid_images_preserve_data()
    {
        var payload = ApiFixture.Payload();
        payload["images"] = new JsonArray(
            new JsonObject
            {
                ["url"] = "https://example.com/one.jpg",
                ["sortOrder"] = 0
            },
            new JsonObject
            {
                ["url"] = "https://example.com/two.jpg",
                ["sortOrder"] = 1
            });
        var product = await api.Create(payload);
        var edit = ApiFixture.Edit(product);
        edit["images"]![0]!["sortOrder"] = 1;
        edit["images"]![1]!["sortOrder"] = 0;
        using var response = await api.Send(HttpMethod.Put, "/api/products/" + Id(product), edit, 1);
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        var current = await api.Get(Id(product));
        Assert.Equal("https://example.com/two.jpg", current["images"]![0]!["url"]!.GetValue<string>());
        edit = ApiFixture.Edit(current);
        edit["name"] = "Should roll back";
        edit["images"]![0]!["url"] = "invalid";
        Assert.Equal(HttpStatusCode.BadRequest, (await api.Send(HttpMethod.Put, "/api/products/" + Id(product), edit, 2)).StatusCode);
        Assert.Equal("Silver Ring", (await api.Get(Id(product)))["name"]!.GetValue<string>());
    }

    [Fact]
    public async Task Stock_blocks_deletion_and_retirement_until_resolved()
    {
        var product = await api.Create(ApiFixture.Payload(1));
        var id = Id(product);
        Assert.Equal(HttpStatusCode.Conflict, (await api.Send(HttpMethod.Delete, $"/api/products/{id}", version: 1)).StatusCode);
        var edit = ApiFixture.Edit(product);
        edit["variants"]![0]!["id"] = null;
        edit["variants"]![0]!["sku"] = "NEW-" + Guid.NewGuid().ToString("N");
        edit["variants"]![0]!["sizeCode"] = "7";
        Assert.Equal(HttpStatusCode.Conflict, (await api.Send(HttpMethod.Put, $"/api/products/{id}", edit, 1)).StatusCode);
        var adjustment = new JsonObject
        {
            ["variantId"] = product["variants"]![0]!["id"]!.DeepClone(),
            ["delta"] = -1,
            ["reason"] = "Removed"
        };
        Assert.Equal(HttpStatusCode.Created, (await api.Send(HttpMethod.Post, $"/api/products/{id}/stock-adjustments", adjustment, 1, Guid.NewGuid())).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await api.Send(HttpMethod.Put, $"/api/products/{id}", edit, 2)).StatusCode);
        var current = await api.Get(id);
        Assert.Single(current["variants"]!.AsArray());
        Assert.StartsWith("NEW-", current["variants"]![0]!["sku"]!.GetValue<string>());
        var history = await api.Client.GetFromJsonAsync<JsonNode>($"/api/products/{id}/stock-adjustments");
        Assert.Equal(2, history!["data"]!["items"]!.AsArray().Count);
        Assert.Equal(HttpStatusCode.NoContent, (await api.Send(HttpMethod.Delete, $"/api/products/{id}", version: 3)).StatusCode);
    }

    [Fact]
    public async Task Database_rejects_negative_stock_even_outside_the_api()
    {
        var product = await api.Create();
        await using var connection = await api.OpenConnection();
        await using var command = new NpgsqlCommand(
            "UPDATE product_variants SET stock_on_hand = -1 WHERE id = @id",
            connection);
        command.Parameters.AddWithValue("id", product["variants"]![0]!["id"]!.GetValue<Guid>());
        var error = await Assert.ThrowsAsync<PostgresException>(() => command.ExecuteNonQueryAsync());
        Assert.Equal(PostgresErrorCodes.CheckViolation, error.SqlState);
        Assert.Equal(0, (await api.Get(Id(product)))["variants"]![0]!["stockOnHand"]!.GetValue<int>());
    }

    [Fact]
    public async Task Optional_list_prices_and_global_sku_uniqueness_are_enforced()
    {
        var payload = ApiFixture.Payload();
        payload["variants"]![0]!["prices"]!.AsArray().Add(new JsonObject
        {
            ["currencyCode"] = "USD",
            ["priceTypeCode"] = "list",
            ["amount"] = 50
        });
        payload["variants"]![0]!["prices"]!.AsArray().Add(new JsonObject
        {
            ["currencyCode"] = "VND",
            ["priceTypeCode"] = "list",
            ["amount"] = 1200000
        });
        var product = await api.Create(payload);
        Assert.Equal(4, product["variants"]![0]!["prices"]!.AsArray().Count);
        var duplicate = ApiFixture.Payload();
        duplicate["variants"]![0]!["sku"] = " " + product["variants"]![0]!["sku"]!.GetValue<string>().ToLowerInvariant() + " ";
        Assert.Equal(HttpStatusCode.Conflict, (await api.Send(HttpMethod.Post, "/api/products", duplicate)).StatusCode);
        Assert.Equal(4, (await api.Get(Id(product)))["variants"]![0]!["prices"]!.AsArray().Count);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Deletion_serializes_with_other_product_mutations(bool changeStock)
    {
        var product = await api.Create();
        var id = Id(product);
        await using var connection = await api.OpenConnection();
        await using var transaction = await connection.BeginTransactionAsync();
        await LockProduct(connection, transaction, id);
        var mutation = changeStock
            ? api.Send(HttpMethod.Post, $"/api/products/{id}/stock-adjustments", new JsonObject
            {
                ["variantId"] = product["variants"]![0]!["id"]!.DeepClone(),
                ["delta"] = 1,
                ["reason"] = "Received"
            }, 1, Guid.NewGuid())
            : api.Send(HttpMethod.Put, $"/api/products/{id}", ApiFixture.Edit(product), 1);
        var deletion = api.Send(HttpMethod.Delete, $"/api/products/{id}", version: 1);
        await api.WaitForBlockedRequests(2);
        await transaction.CommitAsync();
        var results = await Task.WhenAll(mutation, deletion);
        var mutationSucceeded = results[0].IsSuccessStatusCode;
        Assert.NotEqual(mutationSucceeded, results[1].IsSuccessStatusCode);
        if (mutationSucceeded)
        {
            Assert.Equal(HttpStatusCode.Conflict, results[1].StatusCode);
            Assert.Equal(2, Version(await api.Get(id)));
        }
        else
        {
            Assert.Equal(HttpStatusCode.NotFound, results[0].StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await api.Client.GetAsync($"/api/products/{id}")).StatusCode);
        }
    }

    [Fact]
    public async Task A_request_key_cannot_change_two_different_products()
    {
        var first = await api.Create();
        var second = await api.Create();
        var key = Guid.NewGuid();
        await using var connection = await api.OpenConnection();
        await using var transaction = await connection.BeginTransactionAsync();
        await LockProduct(connection, transaction, Id(first));
        await LockProduct(connection, transaction, Id(second));
        Task<HttpResponseMessage> Adjust(JsonNode product) => api.Send(HttpMethod.Post, $"/api/products/{Id(product)}/stock-adjustments",
            new JsonObject
            {
                ["variantId"] = product["variants"]![0]!["id"]!.DeepClone(),
                ["delta"] = 1,
                ["reason"] = "Shared key"
            }, 1, key);
        var a = Adjust(first);
        var b = Adjust(second);
        await api.WaitForBlockedRequests(2);
        await transaction.CommitAsync();
        var results = await Task.WhenAll(a, b);
        Assert.Equal(1, results.Count(x => x.StatusCode == HttpStatusCode.Created));
        Assert.Equal(1, results.Count(x => x.StatusCode == HttpStatusCode.Conflict));
        var currentA = await api.Get(Id(first));
        var currentB = await api.Get(Id(second));
        Assert.Equal(1, currentA["variants"]![0]!["stockOnHand"]!.GetValue<int>() + currentB["variants"]![0]!["stockOnHand"]!.GetValue<int>());
        Assert.Equal(3, Version(currentA) + Version(currentB));
        var receipt = results.Single(x => x.StatusCode == HttpStatusCode.Created);
        Assert.Equal(HttpStatusCode.OK, (await api.Client.GetAsync(receipt.Headers.Location)).StatusCode);
    }

    [Fact]
    public async Task Stock_limits_variant_ownership_and_replays_preserve_the_ledger()
    {
        var product = await api.Create();
        var other = await api.Create();
        var id = Id(product);
        var key = Guid.NewGuid();
        var body = new JsonObject
        {
            ["variantId"] = product["variants"]![0]!["id"]!.DeepClone(),
            ["delta"] = -1,
            ["reason"] = "Count"
        };
        Assert.Equal(HttpStatusCode.Conflict, (await api.Send(HttpMethod.Post, $"/api/products/{id}/stock-adjustments", body, 1, key)).StatusCode);
        body["variantId"] = other["variants"]![0]!["id"]!.DeepClone();
        body["delta"] = 1;
        Assert.Equal(HttpStatusCode.NotFound, (await api.Send(HttpMethod.Post, $"/api/products/{id}/stock-adjustments", body, 1, key)).StatusCode);
        body["variantId"] = product["variants"]![0]!["id"]!.DeepClone();
        body["delta"] = int.MaxValue;
        var created = await api.Send(HttpMethod.Post, $"/api/products/{id}/stock-adjustments", body, 1, key);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var overflow = body.DeepClone(); overflow["delta"] = 1;
        Assert.Equal(HttpStatusCode.Conflict, (await api.Send(HttpMethod.Post, $"/api/products/{id}/stock-adjustments", overflow, 2, Guid.NewGuid())).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await api.Send(HttpMethod.Post, $"/api/products/{id}/stock-adjustments", body, 1, key)).StatusCode);
        Assert.Equal(int.MaxValue, (await api.Get(id))["variants"]![0]!["stockOnHand"]!.GetValue<int>());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task New_assignment_serializes_with_reference_removal_or_deactivation(bool remove)
    {
        var response = await api.Send(HttpMethod.Post, "/api/categories", new JsonObject { ["name"] = "Race " + Guid.NewGuid() });
        var category = (await response.Content.ReadFromJsonAsync<JsonNode>())!["data"]!;
        var id = Id(category);
        var payload = ApiFixture.Payload();
        payload["categoryId"] = id;
        await using var connection = await api.OpenConnection();
        await using var transaction = await connection.BeginTransactionAsync();
        await using var command = new NpgsqlCommand(
            "SELECT id FROM categories WHERE id = @id FOR UPDATE",
            connection,
            transaction);
        command.Parameters.AddWithValue("id", id);
        await command.ExecuteScalarAsync();
        var creation = api.Send(HttpMethod.Post, "/api/products", payload);
        var configuration = remove
            ? api.Send(HttpMethod.Delete, $"/api/categories/{id}", version: 1)
            : api.Send(HttpMethod.Patch, $"/api/categories/{id}/status", new JsonObject { ["isActive"] = false }, 1);
        await api.WaitForBlockedRequests(2);
        await transaction.CommitAsync();
        var results = await Task.WhenAll(creation, configuration);
        Assert.Contains(results[0].StatusCode, new[] { HttpStatusCode.Created, HttpStatusCode.BadRequest });
        if (remove)
        {
            Assert.Equal(results[0].IsSuccessStatusCode ? HttpStatusCode.Conflict : HttpStatusCode.NoContent, results[1].StatusCode);
        }
        else
        {
            Assert.Equal(HttpStatusCode.OK, results[1].StatusCode);
            var next = ApiFixture.Payload();
            next["categoryId"] = id;
            Assert.Equal(HttpStatusCode.BadRequest, (await api.Send(HttpMethod.Post, "/api/products", next)).StatusCode);
        }
    }

    [Fact]
    public async Task Duplicate_code_edits_roll_back_and_unused_codes_can_be_selected()
    {
        var first = await api.Create();
        var second = await api.Create();
        var edit = ApiFixture.Edit(first);
        edit["productCode"] = second["productCode"]!.DeepClone();
        edit["name"] = "Must not be saved";
        Assert.Equal(HttpStatusCode.Conflict, (await api.Send(HttpMethod.Put, $"/api/products/{Id(first)}", edit, 1)).StatusCode);
        Assert.Equal(first["productCode"]!.GetValue<string>(), (await api.Get(Id(first)))["productCode"]!.GetValue<string>());
        Assert.Equal("Silver Ring", (await api.Get(Id(first)))["name"]!.GetValue<string>());
        edit["productCode"] = "RENAMED-" + Guid.NewGuid().ToString("N");
        Assert.Equal(HttpStatusCode.OK, (await api.Send(HttpMethod.Put, $"/api/products/{Id(first)}", edit, 1)).StatusCode);
        Assert.Equal(second["productCode"]!.GetValue<string>(), (await api.Get(Id(second)))["productCode"]!.GetValue<string>());
    }

    [Fact]
    public async Task Visibility_preserves_positive_stock_and_prices()
    {
        var product = await api.Create(ApiFixture.Payload(2));
        var id = Id(product);
        foreach (var visible in new[] { true, false, true })
        {
            var response = await api.Send(HttpMethod.Patch, $"/api/products/{id}/visibility", new JsonObject { ["isVisible"] = visible }, Version(product));
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            product = await api.Get(id);
            Assert.Equal(2, product["variants"]![0]!["stockOnHand"]!.GetValue<int>());
            Assert.Equal(2, product["variants"]![0]!["prices"]!.AsArray().Count);
            Assert.Equal(visible ? HttpStatusCode.OK : HttpStatusCode.NotFound, (await api.Client.GetAsync($"/api/catalog/products/{id}")).StatusCode);
        }
    }

    [Fact]
    public async Task Invalid_information_and_price_edits_leave_the_previous_values()
    {
        var product = await api.Create();
        var id = Id(product);
        Assert.Equal(3.2m, product["information"]!["weightGrams"]!.GetValue<decimal>());
        foreach (var invalid in new[] { "array", "oversized", "negativePrice" })
        {
            var edit = ApiFixture.Edit(product);
            if (invalid == "array") edit["information"] = new JsonArray(
                1,
                2);
            if (invalid == "oversized") edit["information"] = new JsonObject
            {
                ["note"] = new string(
                    'x',
                    8192)
            };
            if (invalid == "negativePrice") edit["variants"]![0]!["prices"]![0]!["amount"] = -1;
            Assert.Equal(HttpStatusCode.BadRequest, (await api.Send(HttpMethod.Put, $"/api/products/{id}", edit, 1)).StatusCode);
            var current = await api.Get(id);
            Assert.Equal(1, Version(current));
            Assert.Equal(3.2m, current["information"]!["weightGrams"]!.GetValue<decimal>());
            Assert.Equal(1000000m, current["variants"]![0]!["prices"]!.AsArray().Single(x => x!["currencyCode"]!.GetValue<string>() == "VND")!["amount"]!.GetValue<decimal>());
        }
    }

    [Fact]
    public async Task Availability_follows_stock_and_invalid_decreases_are_atomic()
    {
        var product = await api.Create(ApiFixture.Payload(1));
        var id = Id(product);
        foreach (var (delta, expected, status) in new[] { (-1, 0, HttpStatusCode.Created), (2, 2, HttpStatusCode.Created), (-3, 2, HttpStatusCode.Conflict) })
        {
            var body = new JsonObject
            {
                ["variantId"] = product["variants"]![0]!["id"]!.DeepClone(),
                ["delta"] = delta,
                ["reason"] = "Stock count"
            };
            Assert.Equal(status, (await api.Send(HttpMethod.Post, $"/api/products/{id}/stock-adjustments", body, Version(product), Guid.NewGuid())).StatusCode);
            product = await api.Get(id);
            Assert.Equal(expected, product["variants"]![0]!["stockOnHand"]!.GetValue<int>());
            Assert.Equal(expected > 0, product["isAvailable"]!.GetValue<bool>());
        }
    }

    [Theory]
    [InlineData("unsupported", 415)]
    [InlineData("method", 405)]
    [InlineData("malformed", 400)]
    public async Task Protocol_errors_use_the_common_problem_model(string scenario, int expected)
    {
        using var request = new HttpRequestMessage(
            scenario == "method" ? HttpMethod.Patch : HttpMethod.Post,
            "/api/products");
        request.Content = new StringContent(
            scenario == "malformed" ? "{" : "{}",
            System.Text.Encoding.UTF8,
            scenario == "unsupported" ? "text/plain" : "application/json");
        using var response = await api.Client.SendAsync(request);
        Assert.Equal(expected, (int)response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType!.MediaType);
        var problem = (await response.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal(expected, problem["status"]!.GetValue<int>());
        Assert.NotNull(problem["code"]);
        Assert.Equal(response.Headers.GetValues("X-Trace-Id").Single(), problem["traceId"]!.GetValue<string>());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Write_responses_use_reference_values_read_after_the_reference_lock(bool visibility)
    {
        var created = await api.Send(HttpMethod.Post, "/api/categories", new JsonObject { ["name"] = "Before " + Guid.NewGuid() });
        var category = (await created.Content.ReadFromJsonAsync<JsonNode>())!["data"]!;
        var payload = ApiFixture.Payload();
        payload["categoryId"] = Id(category);
        var product = await api.Create(payload);
        await using var connection = await api.OpenConnection();
        await using var transaction = await connection.BeginTransactionAsync();
        await using var hold = new NpgsqlCommand(
            "SELECT id FROM categories WHERE id = @id FOR UPDATE",
            connection,
            transaction);
        hold.Parameters.AddWithValue("id", Id(category));
        await hold.ExecuteScalarAsync();
        var write = visibility
            ? api.Send(HttpMethod.Patch, $"/api/products/{Id(product)}/visibility", new JsonObject { ["isVisible"] = true }, 1)
            : api.Send(HttpMethod.Put, $"/api/products/{Id(product)}", ApiFixture.Edit(product), 1);
        await api.WaitForBlockedRequests(1);
        var name = "After " + Guid.NewGuid();
        await using var rename = new NpgsqlCommand(
            "UPDATE categories SET name = @name, version = version + 1 WHERE id = @id",
            connection,
            transaction);
        rename.Parameters.AddWithValue("name", name);
        rename.Parameters.AddWithValue("id", Id(category));
        await rename.ExecuteNonQueryAsync();
        await transaction.CommitAsync();
        using var result = await write;
        Assert.True(result.IsSuccessStatusCode, await result.Content.ReadAsStringAsync());
        var body = (await result.Content.ReadFromJsonAsync<JsonNode>())!["data"]!;
        Assert.Equal(2, Version(body));
        Assert.Equal(name, body["category"]!["name"]!.GetValue<string>());
        Assert.Equal(name, (await api.Get(Id(product)))["category"]!["name"]!.GetValue<string>());
    }

    private static async Task LockProduct(NpgsqlConnection connection, NpgsqlTransaction transaction, Guid id)
    {
        await using var command = new NpgsqlCommand(
            "SELECT id FROM products WHERE id = @id FOR UPDATE",
            connection,
            transaction);
        command.Parameters.AddWithValue("id", id);
        await command.ExecuteScalarAsync();
    }
}
