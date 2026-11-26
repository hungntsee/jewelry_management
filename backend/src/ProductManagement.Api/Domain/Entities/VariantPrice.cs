namespace ProductManagement.Api.Domain.Entities;

public sealed class VariantPrice
{
    public Guid VariantId { get; set; }
    public ProductVariant Variant { get; set; } = null!;
    public string CurrencyCode { get; set; } = "";
    public Currency Currency { get; set; } = null!;
    public string PriceTypeCode { get; set; } = "";
    public PriceType PriceType { get; set; } = null!;
    public decimal Amount { get; set; }
}
