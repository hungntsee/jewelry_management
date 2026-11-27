namespace ProductManagement.Api.Domain.Entities;

public sealed class Collection
{
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    public string? ImageUrl { get; set; }
}
