using ProductManagement.Api.Contracts.Prices.Responses;

namespace ProductManagement.Api.Contracts.Variants.Responses;

public sealed record VariantResponse(
    Guid Id,
    string Sku,
    string SizeCode,
    int StockOnHand,
    IReadOnlyList<PriceResponse> Prices);
