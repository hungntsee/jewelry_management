namespace ProductManagement.Api.Domain.Entities;

public sealed class StockAdjustment
{
    public Guid Id { get; set; }
    public Guid VariantId { get; set; }
    public ProductVariant Variant { get; set; } = null!;
    public int Delta { get; set; }
    public int ResultingQuantity { get; set; }
    public string Reason { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; }
}
