using System.Data;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using ProductManagement.Api.Common;
using ProductManagement.Api.Contracts.Common.Responses;
using ProductManagement.Api.Contracts.Prices.Responses;
using ProductManagement.Api.Contracts.ProductImages.Responses;
using ProductManagement.Api.Contracts.Products.Queries;
using ProductManagement.Api.Contracts.Products.Responses;
using ProductManagement.Api.Contracts.Variants.Responses;
using ProductManagement.Api.Data;
using ProductManagement.Api.Domain.Entities;

namespace ProductManagement.Api.Services;

public sealed class CatalogReader(CatalogDbContext db)
{
    public async Task<ProductDetailResponse> GetAsync(Guid id, bool catalog, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, cancellationToken);
        var product = await db.Products.AsNoTracking().WithDetails()
            .SingleOrDefaultAsync(x => x.Id == id && x.DeletedAt == null && (!catalog || x.IsVisible), cancellationToken)
            ?? throw ApiException.Missing("Product");
        var result = Detail(product);
        await transaction.CommitAsync(cancellationToken);
        return result;
    }

    public async Task<PageResult<ProductSummaryResponse>> ListAsync(ProductQuery query, bool catalog, CancellationToken cancellationToken)
    {
        var currency = query.Currency?.Trim().ToUpperInvariant();
        if (currency is not null && currency is not ("VND" or "USD"))
            throw ApiException.Invalid("currency", "Use VND or USD.");
        if ((query.MinPrice.HasValue || query.MaxPrice.HasValue) && currency is null)
            throw ApiException.Invalid("currency", "Currency is required when using price bounds.");
        if (query.MinPrice < 0 || query.MaxPrice < 0 || query.MinPrice > query.MaxPrice)
            throw ApiException.Invalid("price", "Price bounds must be nonnegative and minimum cannot exceed maximum.");
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, cancellationToken);
        var products = db.Products.AsNoTracking().Where(x => x.DeletedAt == null);
        if (catalog) products = products.Where(x => x.IsVisible);
        else if (query.IsVisible.HasValue) products = products.Where(x => x.IsVisible == query.IsVisible.Value);
        if (query.Cursor.HasValue) products = products.Where(x => x.Id.CompareTo(query.Cursor.Value) > 0);
        if (query.CategoryId.HasValue) products = products.Where(x => x.CategoryId == query.CategoryId.Value);
        if (query.MaterialId.HasValue) products = products.Where(x => x.Materials.Any(m => m.MaterialId == query.MaterialId.Value));
        if (query.CollectionId.HasValue) products = products.Where(x => x.Collections.Any(c => c.CollectionId == query.CollectionId.Value));
        if (currency is not null)
            products = products.Where(x => x.Variants.Any(v => v.DeletedAt == null && v.Prices.Any(p =>
                p.CurrencyCode == currency && p.PriceTypeCode == "selling" &&
                (!query.MinPrice.HasValue || p.Amount >= query.MinPrice.Value) &&
                (!query.MaxPrice.HasValue || p.Amount <= query.MaxPrice.Value))));
        var found = await products.OrderBy(x => x.Id).Take(query.Limit + 1)
            .Include(x => x.Variants.Where(variant => variant.DeletedAt == null)).ThenInclude(x => x.Prices)
            .Include(x => x.Images).AsSplitQuery().ToListAsync(cancellationToken);
        var hasMore = found.Count > query.Limit;
        var items = found.Take(query.Limit).Select(product => Summary(product, currency, query.MinPrice, query.MaxPrice)).ToList();
        await transaction.CommitAsync(cancellationToken);
        return new(
            items,
            query.Limit,
            hasMore ? items[^1].Id : null,
            hasMore);
    }

    public static ProductDetailResponse Detail(Product product) => new(
        product.Id,
        product.ProductCode,
        product.Name,
        product.Description,
        JsonSerializer.Deserialize<JsonElement>(product.Information),
        new(
            product.CategoryId,
            product.Category.Name),
        product.Materials.OrderBy(x => x.MaterialId).Select(x => new LookupResponse(
            x.MaterialId,
            x.Material.Name)).ToList(),
        product.Collections.OrderBy(x => x.CollectionId).Select(x => new LookupResponse(
            x.CollectionId,
            x.Collection.Name)).ToList(),
        product.Variants.Where(x => x.DeletedAt == null).OrderBy(x => x.Sku, StringComparer.Ordinal).Select(x =>
            new VariantResponse(
                x.Id,
                x.Sku,
                x.SizeCode,
                x.StockOnHand,
                Prices(x.Prices))).ToList(),
        product.Images.OrderBy(x => x.SortOrder).Select(x => new ImageResponse(
            x.Id,
            x.Url,
            x.AltText,
            x.SortOrder)).ToList(),
        product.IsVisible,
        product.Variants.Any(x => x.DeletedAt == null && x.StockOnHand > 0),
        product.Version,
        product.CreatedAt,
        product.UpdatedAt);

    private static ProductSummaryResponse Summary(Product product, string? currency, decimal? minPrice, decimal? maxPrice)
    {
        var variants = product.Variants.Where(x => x.DeletedAt == null);
        if (currency is not null) variants = variants.Where(x => x.Prices.Any(p => p.CurrencyCode == currency && p.PriceTypeCode == "selling" && (!minPrice.HasValue || p.Amount >= minPrice) && (!maxPrice.HasValue || p.Amount <= maxPrice)));
        var selected = variants.OrderBy(x => x.Sku, StringComparer.Ordinal).FirstOrDefault();
        return new(
            product.Id,
            product.ProductCode,
            product.Name,
            product.CategoryId,
            product.Images.OrderBy(x => x.SortOrder).FirstOrDefault()?.Url,
            selected?.Id,
            selected?.Sku,
            selected is null ? [] : Prices(selected.Prices),
            product.IsVisible,
            product.Variants.Any(x => x.DeletedAt == null && x.StockOnHand > 0),
            product.Version);
    }

    private static List<PriceResponse> Prices(IEnumerable<VariantPrice> prices) => prices.OrderBy(x => x.PriceTypeCode, StringComparer.Ordinal)
        .ThenBy(x => x.CurrencyCode, StringComparer.Ordinal).Select(x => new PriceResponse(
            x.CurrencyCode,
            x.PriceTypeCode,
            x.Amount)).ToList();
}
