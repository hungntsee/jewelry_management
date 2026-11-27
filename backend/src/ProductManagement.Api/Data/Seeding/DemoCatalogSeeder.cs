using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using ProductManagement.Api.Data.Seeding.Models;
using ProductManagement.Api.Domain.Entities;

namespace ProductManagement.Api.Data.Seeding;

public sealed class DemoCatalogSeeder(CatalogDbContext db)
{
    public async Task SeedAsync(string publicBaseUrl, CancellationToken cancellationToken = default)
    {
        if (!Uri.TryCreate(publicBaseUrl, UriKind.Absolute, out var baseUri) || baseUri.Scheme is not ("http" or "https"))
            throw new InvalidOperationException("DemoData:PublicBaseUrl must be an absolute HTTP or HTTPS URL.");

        await using var stream = typeof(DemoCatalogSeeder).Assembly.GetManifestResourceStream(
            "ProductManagement.Api.Data.Seeding.demo-catalog.json")
            ?? throw new InvalidOperationException("The demo catalog resource is missing.");
        var data = await JsonSerializer.DeserializeAsync<DemoCatalogData>(stream, new JsonSerializerOptions(JsonSerializerDefaults.Web), cancellationToken)
            ?? throw new InvalidOperationException("The demo catalog resource is empty.");

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        // Serialize seed runs and protect reference mappings from configuration changes.
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(74639528140702)", cancellationToken);
        await db.Database.ExecuteSqlRawAsync("LOCK TABLE categories, materials, collections IN SHARE ROW EXCLUSIVE MODE", cancellationToken);

        var categories = await AddReferencesAsync(db.Categories, data.Categories, seed => new Category
        {
            Id = seed.Id,
            Name = seed.Name
        }, cancellationToken);
        var materials = await AddReferencesAsync(db.Materials, data.Materials, seed => new Material
        {
            Id = seed.Id,
            Name = seed.Name
        }, cancellationToken);
        var collections = await AddReferencesAsync(db.Collections, data.Collections, seed => new Collection
        {
            Id = seed.Id,
            Name = seed.Name
        }, cancellationToken);

        foreach (var seed in data.Collections.Where(x => x.Image is not null))
        {
            var collection = collections[seed.Id];
            if (collection.Id == seed.Id && collection.ImageUrl is null)
                collection.ImageUrl = publicBaseUrl.TrimEnd('/') + "/demo/images/" + seed.Image;
        }

        var now = DateTimeOffset.UtcNow;
        foreach (var seed in data.Products)
        {
            if (await db.Products.AnyAsync(x => x.Id == seed.Id || x.ProductCode == seed.ProductCode, cancellationToken))
                continue;
            if (!categories[seed.CategoryId].IsActive || seed.MaterialIds.Any(id => !materials[id].IsActive))
                throw new InvalidOperationException($"Cannot seed {seed.ProductCode}: its category or material is inactive.");

            var product = new Product
            {
                Id = seed.Id,
                ProductCode = seed.ProductCode,
                Name = seed.Name,
                Description = seed.Description,
                Information = seed.Information.GetRawText(),
                Category = categories[seed.CategoryId],
                CategoryId = categories[seed.CategoryId].Id,
                IsVisible = seed.IsVisible,
                CreatedAt = now,
                UpdatedAt = now,
                Variants = seed.Variants.Select(variant => new ProductVariant
                {
                    Id = variant.Id,
                    Sku = variant.Sku,
                    SizeCode = variant.SizeCode,
                    StockOnHand = variant.StockOnHand,
                    Prices = variant.Prices
                }).ToList(),
                Materials = seed.MaterialIds.Select(id => new ProductMaterial
                {
                    Material = materials[id],
                    MaterialId = materials[id].Id
                }).ToList(),
                Collections = seed.CollectionIds.Select(id => new ProductCollection
                {
                    Collection = collections[id],
                    CollectionId = collections[id].Id
                }).ToList(),
                Images =
                [
                    new ProductImage
                    {
                        Id = Guid.NewGuid(),
                        Url = publicBaseUrl.TrimEnd('/') + "/demo/images/" + seed.Image,
                        AltText = seed.Name,
                        SortOrder = 0
                    }
                ]
            };
            db.Products.Add(product);
            foreach (var variant in seed.Variants.Where(x => x.StockOnHand > 0))
            {
                db.StockAdjustments.Add(new StockAdjustment
                {
                    Id = variant.OpeningStockId,
                    VariantId = variant.Id,
                    Delta = variant.StockOnHand,
                    ResultingQuantity = variant.StockOnHand,
                    Reason = "Opening stock",
                    CreatedAt = now
                });
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    private async Task<Dictionary<Guid, T>> AddReferencesAsync<T>(
        DbSet<T> table,
        List<DemoReferenceData> seeds,
        Func<DemoReferenceData, T> create,
        CancellationToken cancellationToken) where T : class
    {
        var ids = seeds.Select(x => x.Id).ToArray();
        var names = seeds.Select(x => x.Name.ToUpperInvariant()).ToArray();
        var existing = await table.Where(x => ids.Contains(EF.Property<Guid>(x, "Id")) ||
            names.Contains(EF.Property<string>(x, "Name").Trim().ToUpper())).ToListAsync(cancellationToken);
        var result = new Dictionary<Guid, T>();
        foreach (var seed in seeds)
        {
            var entity = existing.FirstOrDefault(x => db.Entry(x).Property<Guid>("Id").CurrentValue == seed.Id)
                ?? existing.FirstOrDefault(x => string.Equals(db.Entry(x).Property<string>("Name").CurrentValue.Trim(), seed.Name, StringComparison.OrdinalIgnoreCase));
            if (entity is null)
            {
                entity = create(seed);
                table.Add(entity);
            }
            result.Add(seed.Id, entity);
        }
        return result;
    }
}
