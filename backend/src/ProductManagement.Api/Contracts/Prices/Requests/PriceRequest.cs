using System.ComponentModel.DataAnnotations;

namespace ProductManagement.Api.Contracts.Prices.Requests;

public sealed class PriceRequest
{
    [Required]
    [StringLength(3)]
    public string CurrencyCode { get; init; } = "";

    [Required]
    [StringLength(20)]
    public string PriceTypeCode { get; init; } = "";

    public decimal Amount { get; init; }
}
