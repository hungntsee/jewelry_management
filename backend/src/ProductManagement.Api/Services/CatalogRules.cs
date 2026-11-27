using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using ProductManagement.Api.Common;
using ProductManagement.Api.Contracts.Products.Requests;
using ProductManagement.Api.Domain.Entities;

namespace ProductManagement.Api.Services;

public static partial class CatalogRules
{
    public static string Code(string value) => value.Trim().ToUpperInvariant();

    public static void Validate(ProductRequest request, bool creating)
    {
        if (request.Variants.Any(x => x is null || x.Prices.Any(price => price is null)) || request.Images.Any(x => x is null))
            throw ApiException.Invalid("request", "Variant, price and image entries cannot be null.");
        if (!CodePattern().IsMatch(Code(request.ProductCode)))
            throw ApiException.Invalid("productCode", "Use 1..64 ASCII letters, digits, dots, underscores or hyphens, starting with a letter or digit.");
        if (request.CategoryId == Guid.Empty) throw ApiException.Invalid("categoryId", "A nonempty category ID is required.");
        if (request.MaterialIds.Contains(Guid.Empty) || request.MaterialIds.Distinct().Count() != request.MaterialIds.Count)
            throw ApiException.Invalid("materialIds", "Material IDs must be nonempty and distinct.");
        if (request.CollectionIds.Count > 1)
            throw ApiException.Invalid("collectionIds", "A product can belong to at most one collection.");
        if (request.CollectionIds.Contains(Guid.Empty) || request.CollectionIds.Distinct().Count() != request.CollectionIds.Count)
            throw ApiException.Invalid("collectionIds", "Collection IDs must be nonempty and distinct.");
        if (request.Information is { } info && (info.ValueKind != JsonValueKind.Object || Encoding.UTF8.GetByteCount(info.GetRawText()) > 8192))
            throw ApiException.Invalid("information", "Information must be a JSON object of at most 8192 UTF-8 bytes.");
        if (request.Variants.Select(x => Code(x.Sku)).Distinct().Count() != request.Variants.Count)
            throw ApiException.Invalid("variants", "SKUs must be distinct.");
        if (request.Variants.Select(x => Code(x.SizeCode)).Distinct().Count() != request.Variants.Count)
            throw ApiException.Invalid("variants", "Size codes must be distinct.");
        if (request.Variants.Count > 1 && request.Variants.Any(x => Code(x.SizeCode) == "ONE_SIZE"))
            throw ApiException.Invalid("variants", "ONE_SIZE must be the only variant of an unsized product.");
        var ids = request.Variants.Where(x => x.Id.HasValue).Select(x => x.Id!.Value).ToList();
        if (ids.Distinct().Count() != ids.Count || ids.Contains(Guid.Empty) || (creating && ids.Count != 0))
            throw ApiException.Invalid("variants", "Existing variant IDs must be distinct. New variants must omit their ID.");
        foreach (var variant in request.Variants)
        {
            if (!CodePattern().IsMatch(Code(variant.Sku)) || string.IsNullOrWhiteSpace(variant.SizeCode))
                throw ApiException.Invalid("variants", "Each variant requires a valid SKU and a nonblank size code.");
            if (variant.Id.HasValue && variant.InitialQuantity.HasValue)
                throw ApiException.Invalid("variants", "Use stock adjustments to change an existing variant quantity.");
            var keys = variant.Prices.Select(x => (Code(x.CurrencyCode), x.PriceTypeCode.Trim().ToLowerInvariant())).ToList();
            if (keys.Distinct().Count() != keys.Count)
                throw ApiException.Invalid("variants.prices", "A currency and price type can occur only once per variant.");
            foreach (var price in variant.Prices)
            {
                var currency = Code(price.CurrencyCode);
                if (currency != "USD" || price.PriceTypeCode.Trim().ToLowerInvariant() is not ("selling" or "list"))
                    throw ApiException.Invalid("variants.prices", "Only USD is supported. Supported price types are selling and list.");
                const int scale = 2;
                if (price.Amount <= 0 || price.Amount >= 100000000000000m || decimal.Round(price.Amount, scale) != price.Amount)
                    throw ApiException.Invalid("variants.prices", "Amounts must be positive, below 100000000000000 and use at most two decimal places.");
            }
            if (keys.Count(x => x.Item2 == "selling") != 1)
                throw ApiException.Invalid("variants.prices", "Each variant requires one USD selling price. A USD list price is optional.");
        }
        if (request.Images.Select(x => x.SortOrder).Distinct().Count() != request.Images.Count)
            throw ApiException.Invalid("images", "Image display positions must be distinct.");
        foreach (var image in request.Images)
        {
            if (!Uri.TryCreate(image.Url, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https"))
                throw ApiException.Invalid("images", "Each image must have an absolute HTTP or HTTPS URL.");
        }
    }

    public static void CheckVersion(long actual, long expected)
    {
        if (actual != expected) throw ApiException.Conflict("The resource has changed. Reload it before retrying.", "version_conflict");
        if (actual == long.MaxValue) throw ApiException.Conflict("The resource version limit has been reached.", "version_limit");
    }

    [GeneratedRegex("^[A-Z0-9][A-Z0-9._-]{0,63}$", RegexOptions.CultureInvariant)]
    private static partial Regex CodePattern();
}
