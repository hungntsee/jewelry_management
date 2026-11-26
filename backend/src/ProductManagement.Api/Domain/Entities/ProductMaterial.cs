namespace ProductManagement.Api.Domain.Entities;

public sealed class ProductMaterial
{
    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public Guid MaterialId { get; set; }
    public Material Material { get; set; } = null!;
}
