using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Npgsql;
using Xunit;

namespace ProductManagement.IntegrationTests;

[Collection(nameof(CatalogApiCollection))]
public sealed class CollectionTests(ApiFixture api)
{
    [Fact]
    public async Task Cover_image_is_returned_by_create_detail_and_list()
    {
        var body = new JsonObject
        {
            ["name"] = "Cover " + Guid.NewGuid().ToString("N"),
            ["imageUrl"] = " https://images.example.com/bridal.jpg "
        };
        using var created = await api.Send(HttpMethod.Post, "/api/collections", body);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var collection = (await created.Content.ReadFromJsonAsync<JsonNode>())!["data"]!;
        var id = collection["id"]!.GetValue<string>();
        Assert.Equal("https://images.example.com/bridal.jpg", collection["imageUrl"]!.GetValue<string>());
        using var detail = await api.Client.GetAsync($"/api/collections/{id}");
        Assert.Equal(collection.ToJsonString(), (await detail.Content.ReadFromJsonAsync<JsonNode>())!["data"]!.ToJsonString());
        using var list = await api.Client.GetAsync("/api/collections?limit=100");
        var rows = (await list.Content.ReadFromJsonAsync<JsonNode>())!["data"]!["items"]!.AsArray();
        Assert.Contains(rows, row => row!["id"]!.GetValue<string>() == id && row["imageUrl"]!.GetValue<string>() == "https://images.example.com/bridal.jpg");
    }

    [Fact]
    public async Task Name_only_requests_remain_supported()
    {
        using var response = await api.Send(HttpMethod.Post, "/api/collections", new JsonObject { ["name"] = "Legacy " + Guid.NewGuid().ToString("N") });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var collection = (await response.Content.ReadFromJsonAsync<JsonNode>())!["data"]!;
        Assert.Null(collection["imageUrl"]);
    }

    [Theory]
    [InlineData("ftp://images.example.com/cover.jpg")]
    [InlineData("javascript:alert(1)")]
    [InlineData("/relative/cover.jpg")]
    public async Task Non_http_cover_urls_are_rejected(string imageUrl)
    {
        using var response = await api.Send(HttpMethod.Post, "/api/collections", new JsonObject { ["name"] = "Invalid " + Guid.NewGuid().ToString("N"), ["imageUrl"] = imageUrl });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Oversized_cover_url_is_rejected()
    {
        using var response = await api.Send(HttpMethod.Post, "/api/collections", new JsonObject { ["name"] = "Long " + Guid.NewGuid().ToString("N"), ["imageUrl"] = "https://example.com/" + new string('a', 2048) });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task A_product_cannot_belong_to_two_collections()
    {
        async Task<Guid> CreateCollection()
        {
            using var response = await api.Send(HttpMethod.Post, "/api/collections", new JsonObject
            {
                ["name"] = "Collection " + Guid.NewGuid().ToString("N")
            });
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            var body = (await response.Content.ReadFromJsonAsync<JsonNode>())!;
            return body["data"]!["id"]!.GetValue<Guid>();
        }

        var first = await CreateCollection();
        var second = await CreateCollection();
        var payload = ApiFixture.Payload();
        payload["collectionIds"] = new JsonArray(JsonValue.Create(first), JsonValue.Create(second));
        using var invalid = await api.Send(HttpMethod.Post, "/api/products", payload);
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);

        payload["collectionIds"] = new JsonArray(JsonValue.Create(first));
        var product = await api.Create(payload);
        await using var connection = await api.OpenConnection();
        await using var command = new NpgsqlCommand(
            "INSERT INTO product_collections (product_id, collection_id) VALUES (@product, @collection)", connection);
        command.Parameters.AddWithValue("product", product["id"]!.GetValue<Guid>());
        command.Parameters.AddWithValue("collection", second);
        var error = await Assert.ThrowsAsync<PostgresException>(() => command.ExecuteNonQueryAsync());
        Assert.Equal(PostgresErrorCodes.UniqueViolation, error.SqlState);
    }
}
