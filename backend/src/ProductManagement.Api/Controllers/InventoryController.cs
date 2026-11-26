using Microsoft.AspNetCore.Mvc;
using ProductManagement.Api.Common;
using ProductManagement.Api.Contracts.Common.Responses;
using ProductManagement.Api.Contracts.Inventory.Queries;
using ProductManagement.Api.Contracts.Inventory.Requests;
using ProductManagement.Api.Contracts.Inventory.Responses;
using ProductManagement.Api.Services;

namespace ProductManagement.Api.Controllers;

[Route("api/products/{productId:guid}/stock-adjustments")]
public sealed class InventoryController(InventoryService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PageResult<StockAdjustmentResponse>>>> List(Guid productId, [FromQuery] StockQuery query, CancellationToken cancellationToken) =>
        Success(await service.ListAsync(productId, query, cancellationToken));

    [HttpGet("{adjustmentId:guid}")]
    public async Task<ActionResult<ApiResponse<StockAdjustmentResponse>>> Get(Guid productId, Guid adjustmentId, CancellationToken cancellationToken) =>
        Success(await service.GetAsync(productId, adjustmentId, cancellationToken));

    [HttpPost]
    [ProducesResponseType(typeof(ApiResponse<StockAdjustmentResponse>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<StockAdjustmentResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<StockAdjustmentResponse>>> Adjust(Guid productId, StockRequest request, CancellationToken cancellationToken)
    {
        var result = await service.AdjustAsync(productId, ExpectedVersion(), RequestKey(), request, cancellationToken);
        return result.Replayed ? Success(result.Receipt) : CreatedResource($"/api/products/{productId}/stock-adjustments/{result.Receipt.Id}", result.Receipt);
    }
}
