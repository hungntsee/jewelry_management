using System.ComponentModel.DataAnnotations;
using ProductManagement.Api.Contracts.Common.Queries;

namespace ProductManagement.Api.Contracts.Products.Queries;

public sealed class ProductQuery : PageQuery
{
    public Guid? CategoryId { get; init; }

    public Guid? MaterialId { get; init; }

    public Guid? CollectionId { get; init; }

    public decimal? MinPrice { get; init; }

    public decimal? MaxPrice { get; init; }

    [StringLength(3)]
    public string? Currency { get; init; }

    public bool? IsVisible { get; init; }
}
