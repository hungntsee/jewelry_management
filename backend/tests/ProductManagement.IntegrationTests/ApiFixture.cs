using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using ProductManagement.Api.Data;
using Xunit;

namespace ProductManagement.IntegrationTests;

public sealed class ApiFixture : IAsyncLifetime
{
    public const string CategoryId = "22222222-2222-4222-8222-222222222222";
    public const string MaterialId = "33333333-3333-4333-8333-333333333333";
    private string databaseName = "";
    private string adminConnection = "";
    private WebApplicationFactory<Program> factory = null!;
    private readonly string? originalCatalogConnection = Environment.GetEnvironmentVariable("ConnectionStrings__Catalog");
    private readonly string? originalApplyMigrations = Environment.GetEnvironmentVariable("Database__ApplyMigrations");
    public HttpClient Client { get; private set; } = null!;
    public string ConnectionString { get; private set; } = "";

    public async Task InitializeAsync()
    {
        var supplied = Environment.GetEnvironmentVariable("TEST_DATABASE_CONNECTION")
            ?? throw new InvalidOperationException("TEST_DATABASE_CONNECTION must point to a PostgreSQL server where the test user can create databases.");
        var builder = new NpgsqlConnectionStringBuilder(supplied) { Database = "postgres" };
        adminConnection = builder.ConnectionString;
        databaseName = "jewelry_tests_" + Guid.NewGuid().ToString("N")[..12];
        await using (var connection = new NpgsqlConnection(adminConnection))
        {
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(
                $"CREATE DATABASE {databaseName}",
                connection);
            await command.ExecuteNonQueryAsync();
        }
        builder.Database = databaseName;
        builder.ApplicationName = "JewelryIntegrationTests";
        ConnectionString = builder.ConnectionString;
        Environment.SetEnvironmentVariable("ConnectionStrings__Catalog", ConnectionString);
        Environment.SetEnvironmentVariable("Database__ApplyMigrations", "false");
        factory = new WebApplicationFactory<Program>();
        Client = factory.CreateClient();
        using var scope = factory.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<CatalogDbContext>().Database.MigrateAsync();
    }

    public async Task DisposeAsync()
    {
        try
        {
            Client?.Dispose();
            if (factory is not null) await factory.DisposeAsync();
            NpgsqlConnection.ClearAllPools();
            if (databaseName.Length == 0) return;
            await using var connection = new NpgsqlConnection(adminConnection);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(
                $"DROP DATABASE IF EXISTS {databaseName} WITH (FORCE)",
                connection);
            await command.ExecuteNonQueryAsync();
        }
        finally
        {
            Environment.SetEnvironmentVariable("ConnectionStrings__Catalog", originalCatalogConnection);
            Environment.SetEnvironmentVariable("Database__ApplyMigrations", originalApplyMigrations);
        }
    }

    public static JsonObject Payload(int quantity = 0)
    {
        var code = "R-" + Guid.NewGuid().ToString("N")[..12].ToUpperInvariant();
        return JsonSerializer.SerializeToNode(new
        {
            productCode = code,
            name = "Silver Ring",
            description = "Sterling silver ring",
            information = new { weightGrams = 3.2m },
            categoryId = CategoryId,
            materialIds = new[] { MaterialId },
            collectionIds = Array.Empty<string>(),
            variants = new[]
            {
                new
                {
                    id = (string?)null,
                    sku = code + "-6",
                    sizeCode = "6",
                    initialQuantity = quantity,
                    prices = new[]
                    {
                        new
                        {
                            currencyCode = "VND",
                            priceTypeCode = "selling",
                            amount = 1000000m
                        },
                        new
                        {
                            currencyCode = "USD",
                            priceTypeCode = "selling",
                            amount = 40m
                        }
                    }
                }
            },
            images = Array.Empty<object>()
        })!.AsObject();
    }

    public async Task<HttpResponseMessage> Send(HttpMethod method, string path, JsonNode? body = null, long? version = null, Guid? key = null)
    {
        using var request = new HttpRequestMessage(
            method,
            path);
        if (body is not null) request.Content = JsonContent.Create(body);
        if (version.HasValue) request.Headers.Add("X-Expected-Version", version.Value.ToString(CultureInfo.InvariantCulture));
        if (key.HasValue) request.Headers.Add("Idempotency-Key", key.Value.ToString());
        return await Client.SendAsync(request);
    }

    public async Task<JsonNode> Create(JsonObject? body = null)
    {
        using var response = await Send(HttpMethod.Post, "/api/products", body ?? Payload());
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!["data"]!;
    }

    public async Task<JsonNode> Get(Guid id)
    {
        using var response = await Client.GetAsync($"/api/products/{id}");
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!["data"]!;
    }

    public static JsonObject Edit(JsonNode product)
    {
        var request = Payload();
        request["productCode"] = product["productCode"]!.GetValue<string>();
        request["name"] = product["name"]!.GetValue<string>();
        request["categoryId"] = product["category"]!["id"]!.GetValue<string>();
        request["materialIds"] = new JsonArray(product["materials"]!.AsArray().Select(x => JsonValue.Create(x!["id"]!.GetValue<string>()) as JsonNode).ToArray());
        request["collectionIds"] = new JsonArray(product["collections"]!.AsArray().Select(x => JsonValue.Create(x!["id"]!.GetValue<string>()) as JsonNode).ToArray());
        request["variants"] = new JsonArray(product["variants"]!.AsArray().Select(x => new JsonObject
        {
            ["id"] = x!["id"]!.DeepClone(),
            ["sku"] = x["sku"]!.DeepClone(),
            ["sizeCode"] = x["sizeCode"]!.DeepClone(),
            ["initialQuantity"] = null,
            ["prices"] = x["prices"]!.DeepClone()
        }).Cast<JsonNode>().ToArray());
        request["images"] = new JsonArray(product["images"]!.AsArray().Select(x => new JsonObject
        {
            ["url"] = x!["url"]!.DeepClone(),
            ["altText"] = x["altText"]?.DeepClone(),
            ["sortOrder"] = x["sortOrder"]!.DeepClone()
        }).Cast<JsonNode>().ToArray());
        return request;
    }

    public async Task<NpgsqlConnection> OpenConnection()
    {
        var connection = new NpgsqlConnection(ConnectionString);
        await connection.OpenAsync();
        return connection;
    }

    public async Task WaitForBlockedRequests(int count)
    {
        await using var connection = await OpenConnection();
        for (var attempt = 0; attempt < 100; attempt++)
        {
            await using var command = new NpgsqlCommand(
                "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND application_name = 'JewelryIntegrationTests' AND wait_event_type = 'Lock'",
                connection);
            if ((long)(await command.ExecuteScalarAsync())! >= count) return;
            await Task.Delay(30);
        }
        throw new TimeoutException("Concurrent requests did not reach the database lock barrier.");
    }
}
