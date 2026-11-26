using ProductManagement.Api.Domain.Entities;

namespace ProductManagement.Api.Data.Seeding.Models;

internal sealed record DemoVariantData(
    Guid Id,
    Guid OpeningStockId,
    string Sku,
    string SizeCode,
    int StockOnHand,
    List<VariantPrice> Prices);
