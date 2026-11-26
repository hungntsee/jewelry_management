using ProductManagement.Api.Domain.Abstractions;

namespace ProductManagement.Api.Domain.Entities;

public sealed class Category : IReferenceEntity
{
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    public bool IsActive { get; set; } = true;
    public long Version { get; set; } = 1;
}
