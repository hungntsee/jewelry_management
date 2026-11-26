using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using ProductManagement.Api.Contracts.ProductImages.Requests;
using ProductManagement.Api.Contracts.Variants.Requests;

namespace ProductManagement.Api.Contracts.Products.Requests;

public sealed class ProductRequest
{
    [Required]
    [StringLength(64)]
    public string ProductCode { get; init; } = "";

    [Required]
    [StringLength(200)]
    public string Name { get; init; } = "";

    [StringLength(4000)]
    public string? Description { get; init; }

    public JsonElement? Information { get; init; }

    public Guid CategoryId { get; init; }

    [Required]
    [MinLength(1)]
    [MaxLength(10)]
    public List<Guid> MaterialIds { get; init; } = [];

    [Required]
    [MaxLength(10)]
    public List<Guid> CollectionIds { get; init; } = [];

    [Required]
    [MinLength(1)]
    [MaxLength(50)]
    public List<VariantRequest> Variants { get; init; } = [];

    [Required]
    [MaxLength(10)]
    public List<ImageRequest> Images { get; init; } = [];
}
