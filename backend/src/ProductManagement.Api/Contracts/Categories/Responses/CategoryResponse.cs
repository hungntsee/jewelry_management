using ProductManagement.Api.Domain.Entities;

namespace ProductManagement.Api.Contracts.Categories.Responses;

public sealed record CategoryResponse(
    Guid Id,
    string Name,
    bool IsActive,
    long Version)
{
    public static CategoryResponse From(Category entity) => new(
        entity.Id,
        entity.Name,
        entity.IsActive,
        entity.Version);
}
