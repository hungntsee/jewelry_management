using Microsoft.EntityFrameworkCore;
using ProductManagement.Api.Common;
using ProductManagement.Api.Contracts.Products.Requests;
using ProductManagement.Api.Contracts.Products.Responses;
using ProductManagement.Api.Data;
using ProductManagement.Api.Domain.Entities;

namespace ProductManagement.Api.Services;

public sealed class CatalogService(CatalogDbContext db)
{
    public async Task<ProductDetailResponse> CreateAsync(ProductRequest request, CancellationToken cancellationToken)
    {
        CatalogRules.Validate(request, creating: true);
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var category = await LockReferencesAsync(request, null, cancellationToken);
        var now = DateTimeOffset.UtcNow;
        var product = new Product
        {
            Id = Guid.NewGuid(),
            Category = category,
            CreatedAt = now,
            UpdatedAt = now
        };
        Apply(product, request, now);
        db.Products.Add(product);
        await db.SaveChangesAsync(cancellationToken);
        var result = CatalogReader.Detail(product);
        await transaction.CommitAsync(cancellationToken);
        return result;
    }

    public async Task<ProductDetailResponse> UpdateAsync(Guid id, long version, ProductRequest request, CancellationToken cancellationToken)
    {
        CatalogRules.Validate(request, creating: false);
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var product = await LockAsync(id, version, cancellationToken);
        await db.Entry(product).Collection(x => x.Materials).LoadAsync(cancellationToken);
        var category = await LockReferencesAsync(request, product, cancellationToken);
        product = await db.Products.WithDetails().SingleAsync(x => x.Id == id, cancellationToken);
        product.Category = category;
        Apply(product, request, DateTimeOffset.UtcNow);
        product.Version++;
        await db.SaveChangesAsync(cancellationToken);
        var result = CatalogReader.Detail(product);
        await transaction.CommitAsync(cancellationToken);
        return result;
    }

    public async Task<ProductDetailResponse> VisibilityAsync(Guid id, long version, bool visible, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var product = await LockAsync(id, version, cancellationToken);
        await LockCurrentReferencesAsync(product, cancellationToken);
        product = await db.Products.WithDetails().SingleAsync(x => x.Id == id, cancellationToken);
        if (visible && (!product.Variants.Any(x => x.DeletedAt == null) || product.Materials.Count == 0))
            throw ApiException.Conflict("A visible product requires at least one variant and material.", "incomplete_product");
        if (visible && product.Variants.Where(x => x.DeletedAt == null).Any(x => !x.Prices.Any(p => p.PriceTypeCode == "selling" && p.CurrencyCode == "USD")))
            throw ApiException.Conflict("Every visible variant requires a USD selling price.", "incomplete_prices");
        product.IsVisible = visible;
        product.Version++;
        product.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        var result = CatalogReader.Detail(product);
        await transaction.CommitAsync(cancellationToken);
        return result;
    }

    public async Task DeleteAsync(Guid id, long version, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var product = await db.Products.FromSqlInterpolated($"SELECT * FROM products WHERE id = {id} FOR UPDATE").SingleOrDefaultAsync(cancellationToken)
            ?? throw ApiException.Missing("Product");
        if (product.DeletedAt is not null) return;
        CatalogRules.CheckVersion(product.Version, version);
        if (await db.Variants.AnyAsync(x => x.ProductId == id && x.StockOnHand > 0, cancellationToken))
            throw ApiException.Conflict("Resolve all product stock before deletion.", "stock_remaining");
        product.IsVisible = false;
        product.DeletedAt = DateTimeOffset.UtcNow;
        product.UpdatedAt = product.DeletedAt.Value;
        product.Version++;
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    private async Task<Product> LockAsync(Guid id, long expectedVersion, CancellationToken cancellationToken)
    {
        // Lock the existing product before changing its child records.
        var product = await db.Products.FromSqlInterpolated($"SELECT * FROM products WHERE id = {id} FOR UPDATE").SingleOrDefaultAsync(cancellationToken)
            ?? throw ApiException.Missing("Product");
        if (product.DeletedAt is not null) throw ApiException.Missing("Product");
        CatalogRules.CheckVersion(product.Version, expectedVersion);
        return product;
    }

    private async Task<Category> LockReferencesAsync(ProductRequest request, Product? existing, CancellationToken cancellationToken)
    {
        var category = await db.Categories.FromSqlInterpolated($"SELECT * FROM categories WHERE id = {request.CategoryId} FOR SHARE").SingleOrDefaultAsync(cancellationToken)
            ?? throw ApiException.Invalid("categoryId", "The selected category does not exist.");
        if (!category.IsActive && existing?.CategoryId != category.Id)
            throw ApiException.Invalid("categoryId", "New assignments require an active category.");
        var materials = await db.Materials.FromSqlInterpolated($"SELECT * FROM materials WHERE id = ANY({request.MaterialIds.ToArray()}) ORDER BY id FOR SHARE").ToListAsync(cancellationToken);
        if (materials.Count != request.MaterialIds.Count || materials.Any(x => !x.IsActive && (existing is null || existing.Materials.All(m => m.MaterialId != x.Id))))
            throw ApiException.Invalid("materialIds", "Select existing active materials for new assignments.");
        var collections = await db.Collections.FromSqlInterpolated($"SELECT * FROM collections WHERE id = ANY({request.CollectionIds.ToArray()}) ORDER BY id FOR SHARE").ToListAsync(cancellationToken);
        if (collections.Count != request.CollectionIds.Count)
            throw ApiException.Invalid("collectionIds", "A selected collection does not exist.");
        return category;
    }

    private async Task LockCurrentReferencesAsync(Product product, CancellationToken cancellationToken)
    {
        // Lock reference values before loading names into the write response.
        await db.Categories.FromSqlInterpolated($"SELECT * FROM categories WHERE id = {product.CategoryId} FOR SHARE").SingleAsync(cancellationToken);
        await db.Materials.FromSqlInterpolated($"SELECT m.* FROM materials m JOIN product_materials pm ON pm.material_id = m.id WHERE pm.product_id = {product.Id} ORDER BY m.id FOR SHARE OF m").ToListAsync(cancellationToken);
        await db.Collections.FromSqlInterpolated($"SELECT c.* FROM collections c JOIN product_collections pc ON pc.collection_id = c.id WHERE pc.product_id = {product.Id} ORDER BY c.id FOR SHARE OF c").ToListAsync(cancellationToken);
    }

    private void Apply(Product product, ProductRequest request, DateTimeOffset now)
    {
        product.ProductCode = CatalogRules.Code(request.ProductCode);
        product.Name = request.Name.Trim();
        product.Description = request.Description?.Trim();
        product.Information = request.Information?.GetRawText() ?? "{}";
        product.CategoryId = request.CategoryId;
        product.UpdatedAt = now;
        var requestedIds = request.Variants.Where(x => x.Id.HasValue).Select(x => x.Id!.Value).ToHashSet();
        if (requestedIds.Any(id => product.Variants.All(x => x.Id != id || x.DeletedAt is not null)))
            throw ApiException.Invalid("variants", "An existing variant must belong to this product and be live.");
        foreach (var removed in product.Variants.Where(x => x.DeletedAt == null && !requestedIds.Contains(x.Id)))
        {
            if (removed.StockOnHand != 0) throw ApiException.Conflict("Resolve a variant's stock before removing it.", "stock_remaining");
            removed.DeletedAt = now;
        }
        foreach (var input in request.Variants)
        {
            ProductVariant variant;
            if (input.Id.HasValue) variant = product.Variants.Single(x => x.Id == input.Id.Value);
            else
            {
                variant = new ProductVariant
                {
                    Id = Guid.NewGuid(),
                    ProductId = product.Id,
                    StockOnHand = input.InitialQuantity ?? 0
                };
                product.Variants.Add(variant);
                db.Variants.Add(variant);
                if (variant.StockOnHand > 0) db.StockAdjustments.Add(new StockAdjustment
                {
                    Id = Guid.NewGuid(),
                    VariantId = variant.Id,
                    Delta = variant.StockOnHand,
                    ResultingQuantity = variant.StockOnHand,
                    Reason = "Opening stock",
                    CreatedAt = now
                });
            }
            variant.Sku = CatalogRules.Code(input.Sku);
            variant.SizeCode = CatalogRules.Code(input.SizeCode);
            var incoming = input.Prices.ToDictionary(x => (CatalogRules.Code(x.CurrencyCode), x.PriceTypeCode.Trim().ToLowerInvariant()));
            foreach (var price in variant.Prices.Where(x => !incoming.ContainsKey((x.CurrencyCode, x.PriceTypeCode))).ToList())
            {
                db.Prices.Remove(price);
                variant.Prices.Remove(price);
            }
            foreach (var (key, value) in incoming)
            {
                var price = variant.Prices.SingleOrDefault(x => x.CurrencyCode == key.Item1 && x.PriceTypeCode == key.Item2);
                if (price is null) variant.Prices.Add(new VariantPrice
                {
                    VariantId = variant.Id,
                    CurrencyCode = key.Item1,
                    PriceTypeCode = key.Item2,
                    Amount = value.Amount
                });
                else price.Amount = value.Amount;
            }
        }
        foreach (var link in product.Materials.Where(x => !request.MaterialIds.Contains(x.MaterialId)).ToList())
        {
            db.Remove(link);
            product.Materials.Remove(link);
        }
        foreach (var id in request.MaterialIds.Where(id => product.Materials.All(x => x.MaterialId != id)))
            product.Materials.Add(new ProductMaterial
            {
                ProductId = product.Id,
                MaterialId = id,
                Material = db.Materials.Local.Single(x => x.Id == id)
            });
        foreach (var link in product.Collections.Where(x => !request.CollectionIds.Contains(x.CollectionId)).ToList())
        {
            db.Remove(link);
            product.Collections.Remove(link);
        }
        foreach (var id in request.CollectionIds.Where(id => product.Collections.All(x => x.CollectionId != id)))
            product.Collections.Add(new ProductCollection
            {
                ProductId = product.Id,
                CollectionId = id,
                Collection = db.Collections.Local.Single(x => x.Id == id)
            });
        db.RemoveRange(product.Images);
        product.Images.Clear();
        foreach (var image in request.Images)
        {
            var entity = new ProductImage
            {
                Id = Guid.NewGuid(),
                ProductId = product.Id,
                Url = image.Url,
                AltText = image.AltText,
                SortOrder = image.SortOrder
            };
            product.Images.Add(entity);
            db.Add(entity);
        }
    }
}
