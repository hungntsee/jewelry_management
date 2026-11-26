using ProductManagement.Api.Domain.Entities;

namespace ProductManagement.Api.Contracts.Materials.Responses;

public sealed record MaterialResponse(
    Guid Id,
    string Name,
    bool IsActive,
    long Version)
{
    public static MaterialResponse From(Material entity) => new(
        entity.Id,
        entity.Name,
        entity.IsActive,
        entity.Version);
}
