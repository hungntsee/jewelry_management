using System.ComponentModel.DataAnnotations;

namespace ProductManagement.Api.Contracts.Materials.Requests;

public sealed class MaterialStatusRequest
{
    [Required]
    public bool? IsActive { get; init; }
}
