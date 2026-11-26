namespace ProductManagement.Api.Domain.Entities;

public sealed class Product
{
    public Guid Id { get; set; }
    public Guid CategoryId { get; set; }
    public Category Category { get; set; } = null!;
    public string ProductCode { get; set; } = "";
    public string Name { get; set; } = "";
    public string? Description { get; set; }
    public string Information { get; set; } = "{}";
    public bool IsVisible { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
    public long Version { get; set; } = 1;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public List<ProductVariant> Variants { get; set; } = [];
    public List<ProductMaterial> Materials { get; set; } = [];
    public List<ProductCollection> Collections { get; set; } = [];
    public List<ProductImage> Images { get; set; } = [];
}
