namespace ProductManagement.Api.Contracts.Inventory.Responses;

public sealed record StockAdjustmentResponse(
    Guid Id,
    Guid VariantId,
    int Delta,
    int ResultingQuantity,
    string Reason,
    DateTimeOffset CreatedAt);
