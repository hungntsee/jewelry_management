namespace ProductManagement.Api.Domain.Entities;

public sealed class ProductVariant
{
    public Guid Id { get; set; }
    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public string Sku { get; set; } = "";
    public string SizeCode { get; set; } = "";
    public int StockOnHand { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
    public List<VariantPrice> Prices { get; set; } = [];
}
