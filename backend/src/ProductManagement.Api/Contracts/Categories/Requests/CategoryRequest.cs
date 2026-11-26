using System.ComponentModel.DataAnnotations;

namespace ProductManagement.Api.Contracts.Categories.Requests;

public sealed class CategoryRequest
{
    [Required]
    [StringLength(100)]
    public string Name { get; init; } = "";
}
