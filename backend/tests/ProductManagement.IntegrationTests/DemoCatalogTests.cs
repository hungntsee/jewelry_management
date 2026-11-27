using Microsoft.EntityFrameworkCore;
using Npgsql;
using ProductManagement.Api.Data;
using ProductManagement.Api.Data.Seeding;
using ProductManagement.Api.Domain.Entities;
using Xunit;

namespace ProductManagement.IntegrationTests;

public sealed class DemoCatalogTests : IAsyncLifetime
{
    private string databaseName = "";
    private string adminConnection = "";
    private string connectionString = "";

    public async Task InitializeAsync()
    {
        var supplied = Environment.GetEnvironmentVariable("TEST_DATABASE_CONNECTION")
            ?? throw new InvalidOperationException("TEST_DATABASE_CONNECTION is required.");
        var builder = new NpgsqlConnectionStringBuilder(supplied) { Database = "postgres" };
        adminConnection = builder.ConnectionString;
        databaseName = "jewelry_demo_tests_" + Guid.NewGuid().ToString("N")[..12];
        await using var connection = new NpgsqlConnection(adminConnection);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand($"CREATE DATABASE {databaseName}", connection);
        await command.ExecuteNonQueryAsync();
        builder.Database = databaseName;
        connectionString = builder.ConnectionString;
        await using var db = CreateContext();
        await db.Database.MigrateAsync();
    }

    public async Task DisposeAsync()
    {
        if (databaseName.Length == 0) return;
        using var pooled = new NpgsqlConnection(connectionString);
        NpgsqlConnection.ClearPool(pooled);
        await using var connection = new NpgsqlConnection(adminConnection);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand($"DROP DATABASE IF EXISTS {databaseName} WITH (FORCE)", connection);
        await command.ExecuteNonQueryAsync();
    }

    [Fact]
    public async Task Demo_catalog_contains_complete_products_and_opening_stock_history()
    {
        await using var db = CreateContext();
        await new DemoCatalogSeeder(db).SeedAsync("http://localhost:5080");
        await AssertCounts(db);
        Assert.All(await db.Collections.ToListAsync(), item => Assert.StartsWith("http://localhost:5080/demo/images/", item.ImageUrl));
        var products = await db.Products.Include(x => x.Variants).ThenInclude(x => x.Prices)
            .Include(x => x.Images).Include(x => x.Materials).Include(x => x.Collections).AsSplitQuery().ToListAsync();
        Assert.Equal(11, products.Count(x => x.IsVisible));
        Assert.Single(products, x => x.IsVisible && x.Variants.All(v => v.StockOnHand == 0));
        foreach (var product in products)
        {
            Assert.NotEmpty(product.Materials);
            Assert.Single(product.Collections);
            Assert.StartsWith("http://localhost:5080/demo/images/", Assert.Single(product.Images).Url);
            Assert.Equal(1, product.Version);
            Assert.True(product.CreatedAt > DateTimeOffset.MinValue);
            foreach (var variant in product.Variants)
            {
                Assert.Equal(new[] { "USD" }, variant.Prices.Where(x => x.PriceTypeCode == "selling").Select(x => x.CurrencyCode).Order().ToArray());
                foreach (var price in variant.Prices)
                {
                    Assert.True(price.Amount > 0);
                    Assert.Equal(price.Amount, decimal.Round(price.Amount, 2));
                }
                var receipt = await db.StockAdjustments.SingleOrDefaultAsync(x => x.VariantId == variant.Id);
                if (variant.StockOnHand == 0) Assert.Null(receipt);
                else
                {
                    Assert.NotNull(receipt);
                    Assert.Equal(variant.StockOnHand, receipt.Delta);
                    Assert.Equal(variant.StockOnHand, receipt.ResultingQuantity);
                }
            }
        }
    }

    [Fact]
    public async Task Concurrent_demo_seed_runs_do_not_duplicate_data()
    {
        await using var first = CreateContext();
        await using var second = CreateContext();
        await Task.WhenAll(
            new DemoCatalogSeeder(first).SeedAsync("http://localhost:5080"),
            new DemoCatalogSeeder(second).SeedAsync("http://localhost:5080"));
        await using var verify = CreateContext();
        await AssertCounts(verify);
    }

    [Fact]
    public async Task Reseeding_preserves_edits_and_does_not_restore_deleted_products()
    {
        await using (var db = CreateContext())
        {
            await new DemoCatalogSeeder(db).SeedAsync("http://localhost:5080");
            var product = await db.Products.SingleAsync(x => x.ProductCode == "JWL-RNG-001");
            product.ProductCode = "CUSTOM-RING";
            product.Name = "My Silver Ring";
            product.IsVisible = false;
            product.Version = 2;
            var deleted = await db.Products.SingleAsync(x => x.ProductCode == "JWL-EAR-001");
            deleted.IsVisible = false;
            deleted.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync();
        }
        await using var verify = CreateContext();
        await new DemoCatalogSeeder(verify).SeedAsync("http://localhost:5080");
        await AssertCounts(verify);
        var edited = await verify.Products.SingleAsync(x => x.ProductCode == "CUSTOM-RING");
        Assert.Equal("My Silver Ring", edited.Name);
        Assert.False(edited.IsVisible);
        Assert.Equal(2, edited.Version);
        Assert.NotNull((await verify.Products.SingleAsync(x => x.ProductCode == "JWL-EAR-001")).DeletedAt);
    }

    [Fact]
    public async Task Demo_seed_reuses_existing_reference_names()
    {
        var categoryId = Guid.NewGuid();
        await using (var db = CreateContext())
        {
            db.Categories.Add(new Category
            {
                Id = categoryId,
                Name = "necklaces"
            });
            await db.SaveChangesAsync();
        }
        await using var verify = CreateContext();
        await new DemoCatalogSeeder(verify).SeedAsync("http://localhost:5080");
        await AssertCounts(verify);
        Assert.Equal(2, await verify.Products.CountAsync(x => x.CategoryId == categoryId));
        Assert.Equal("necklaces", (await verify.Categories.FindAsync(categoryId))!.Name);
    }

    [Fact]
    public async Task Demo_seed_rolls_back_if_an_existing_sku_conflicts()
    {
        await using (var db = CreateContext())
        {
            db.Products.Add(new Product
            {
                Id = Guid.NewGuid(),
                ProductCode = "CUSTOM-001",
                Name = "Existing Ring",
                CategoryId = Guid.Parse(ApiFixture.CategoryId),
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow,
                Variants =
                [
                    new ProductVariant
                    {
                        Id = Guid.NewGuid(),
                        Sku = "JWL-RNG-001-5",
                        SizeCode = "5"
                    }
                ]
            });
            await db.SaveChangesAsync();
        }
        await using (var db = CreateContext())
            await Assert.ThrowsAsync<DbUpdateException>(() => new DemoCatalogSeeder(db).SeedAsync("http://localhost:5080"));
        await using var verify = CreateContext();
        Assert.Equal("CUSTOM-001", (await verify.Products.SingleAsync()).ProductCode);
        Assert.Equal(1, await verify.Categories.CountAsync());
        Assert.Equal(1, await verify.Materials.CountAsync());
        Assert.Empty(await verify.Collections.ToListAsync());
        Assert.Empty(await verify.StockAdjustments.ToListAsync());
    }

    private CatalogDbContext CreateContext() => new(
        new DbContextOptionsBuilder<CatalogDbContext>().UseNpgsql(connectionString).Options);

    private static async Task AssertCounts(CatalogDbContext db)
    {
        Assert.Equal(5, await db.Categories.CountAsync());
        Assert.Equal(6, await db.Materials.CountAsync());
        Assert.Equal(4, await db.Collections.CountAsync());
        Assert.Equal(12, await db.Products.CountAsync());
        Assert.Equal(24, await db.Variants.CountAsync());
        Assert.Equal(23, await db.StockAdjustments.CountAsync());
    }
}
