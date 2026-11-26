using System.ComponentModel.DataAnnotations;

namespace ProductManagement.Api.Contracts.Categories.Requests;

public sealed class CategoryStatusRequest
{
    [Required]
    public bool? IsActive { get; init; }
}
