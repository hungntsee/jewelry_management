using System.ComponentModel.DataAnnotations;

namespace ProductManagement.Api.Contracts.Materials.Requests;

public sealed class MaterialRequest
{
    [Required]
    [StringLength(100)]
    public string Name { get; init; } = "";
}
