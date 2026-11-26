using System.ComponentModel.DataAnnotations;

namespace ProductManagement.Api.Contracts.ProductImages.Requests;

public sealed class ImageRequest
{
    [Required]
    [StringLength(2048)]
    public string Url { get; init; } = "";

    [StringLength(200)]
    public string? AltText { get; init; }

    [Range(0, int.MaxValue)]
    public int SortOrder { get; init; }
}
