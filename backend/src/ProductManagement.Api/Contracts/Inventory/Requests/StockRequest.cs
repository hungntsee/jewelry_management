using System.ComponentModel.DataAnnotations;

namespace ProductManagement.Api.Contracts.Inventory.Requests;

public sealed class StockRequest
{
    public Guid VariantId { get; init; }

    public int Delta { get; init; }

    [Required]
    [StringLength(250)]
    public string Reason { get; init; } = "";
}
