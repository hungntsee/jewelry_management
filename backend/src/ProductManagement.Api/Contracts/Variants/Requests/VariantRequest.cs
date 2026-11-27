using System.ComponentModel.DataAnnotations;
using ProductManagement.Api.Contracts.Prices.Requests;

namespace ProductManagement.Api.Contracts.Variants.Requests;

public sealed class VariantRequest
{
    public Guid? Id { get; init; }

    [Required]
    [StringLength(64)]
    public string Sku { get; init; } = "";

    [Required]
    [StringLength(32)]
    public string SizeCode { get; init; } = "";

    [Range(0, int.MaxValue)]
    public int? InitialQuantity { get; init; }

    [Required]
    [MinLength(1)]
    [MaxLength(2)]
    public List<PriceRequest> Prices { get; init; } = [];
}
