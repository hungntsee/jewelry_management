using Microsoft.AspNetCore.Mvc;
using ProductManagement.Api.Common;
using ProductManagement.Api.Contracts.Common.Responses;
using ProductManagement.Api.Contracts.Products.Queries;
using ProductManagement.Api.Contracts.Products.Responses;
using ProductManagement.Api.Services;

namespace ProductManagement.Api.Controllers;

[Route("api/catalog/products")]
public sealed class CatalogController(CatalogReader reader) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PageResult<ProductSummaryResponse>>>> List([FromQuery] ProductQuery query, CancellationToken cancellationToken) =>
        Success(await reader.ListAsync(query, true, cancellationToken));

    [HttpGet("{productId:guid}")]
    public async Task<ActionResult<ApiResponse<ProductDetailResponse>>> Get(Guid productId, CancellationToken cancellationToken)
    {
        var product = await reader.GetAsync(productId, true, cancellationToken);
        return Success(product, product.Version);
    }
}
