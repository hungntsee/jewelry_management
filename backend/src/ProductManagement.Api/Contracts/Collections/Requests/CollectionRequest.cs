using System.ComponentModel.DataAnnotations;

namespace ProductManagement.Api.Contracts.Collections.Requests;

public sealed class CollectionRequest
{
    [Required]
    [StringLength(100)]
    public string Name { get; init; } = "";

    [StringLength(2048)]
    public string? ImageUrl { get; init; }
}
