using Microsoft.AspNetCore.Mvc;
using ProductManagement.Api.Common;
using ProductManagement.Api.Contracts.Common.Responses;
using ProductManagement.Api.Contracts.Products.Queries;
using ProductManagement.Api.Contracts.Products.Requests;
using ProductManagement.Api.Contracts.Products.Responses;
using ProductManagement.Api.Services;

namespace ProductManagement.Api.Controllers;

[Route("api/products")]
public sealed class ProductsController(CatalogReader reader, CatalogService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PageResult<ProductSummaryResponse>>>> List([FromQuery] ProductQuery query, CancellationToken cancellationToken) =>
        Success(await reader.ListAsync(query, false, cancellationToken));

    [HttpGet("{productId:guid}")]
    public async Task<ActionResult<ApiResponse<ProductDetailResponse>>> Get(Guid productId, CancellationToken cancellationToken)
    {
        var product = await reader.GetAsync(productId, false, cancellationToken);
        return Success(product, product.Version);
    }

    [HttpPost]
    [ProducesResponseType(typeof(ApiResponse<ProductDetailResponse>), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<ProductDetailResponse>>> Create(ProductRequest request, CancellationToken cancellationToken)
    {
        var product = await service.CreateAsync(request, cancellationToken);
        return CreatedResource($"/api/products/{product.Id}", product, product.Version);
    }

    [HttpPut("{productId:guid}")]
    public async Task<ActionResult<ApiResponse<ProductDetailResponse>>> Update(Guid productId, ProductRequest request, CancellationToken cancellationToken)
    {
        var product = await service.UpdateAsync(productId, ExpectedVersion(), request, cancellationToken);
        return Success(product, product.Version);
    }

    [HttpPatch("{productId:guid}/visibility")]
    public async Task<ActionResult<ApiResponse<ProductDetailResponse>>> Visibility(Guid productId, VisibilityRequest request, CancellationToken cancellationToken)
    {
        var product = await service.VisibilityAsync(productId, ExpectedVersion(), request.IsVisible!.Value, cancellationToken);
        return Success(product, product.Version);
    }

    [HttpDelete("{productId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(Guid productId, CancellationToken cancellationToken)
    {
        await service.DeleteAsync(productId, ExpectedVersion(), cancellationToken);
        return NoContent();
    }
}
