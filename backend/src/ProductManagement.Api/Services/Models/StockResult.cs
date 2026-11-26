using ProductManagement.Api.Contracts.Inventory.Responses;

namespace ProductManagement.Api.Services.Models;

public sealed record StockResult(
    StockAdjustmentResponse Receipt,
    bool Replayed);
