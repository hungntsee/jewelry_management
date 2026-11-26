using ProductManagement.Api.Contracts.Prices.Responses;

namespace ProductManagement.Api.Contracts.Products.Responses;

public sealed record ProductSummaryResponse(
    Guid Id,
    string ProductCode,
    string Name,
    Guid CategoryId,
    string? CoverImageUrl,
    Guid? VariantId,
    string? Sku,
    IReadOnlyList<PriceResponse> Prices,
    bool IsVisible,
    bool IsAvailable,
    long Version);
