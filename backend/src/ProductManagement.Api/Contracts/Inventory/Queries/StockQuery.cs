using ProductManagement.Api.Contracts.Common.Queries;

namespace ProductManagement.Api.Contracts.Inventory.Queries;

public sealed class StockQuery : PageQuery
{
    public Guid? VariantId { get; init; }
}
