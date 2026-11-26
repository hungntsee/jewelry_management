using System.ComponentModel.DataAnnotations;

namespace ProductManagement.Api.Contracts.Products.Requests;

public sealed class VisibilityRequest
{
    [Required]
    public bool? IsVisible { get; init; }
}
