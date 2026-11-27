using Microsoft.AspNetCore.Mvc;
using ProductManagement.Api.Common;
using ProductManagement.Api.Contracts.Collections.Requests;
using ProductManagement.Api.Contracts.Collections.Responses;
using ProductManagement.Api.Contracts.Common.Queries;
using ProductManagement.Api.Contracts.Common.Responses;
using ProductManagement.Api.Services;

namespace ProductManagement.Api.Controllers;

[Route("api/collections")]
public sealed class CollectionsController(ReferenceService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PageResult<CollectionResponse>>>> List([FromQuery] PageQuery query, CancellationToken cancellationToken) =>
        Success(await service.CollectionsAsync(query, cancellationToken));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<CollectionResponse>>> Get(Guid id, CancellationToken cancellationToken) =>
        Success(await service.CollectionAsync(id, cancellationToken));

    [HttpPost]
    [ProducesResponseType(typeof(ApiResponse<CollectionResponse>), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<CollectionResponse>>> Create(CollectionRequest request, CancellationToken cancellationToken)
    {
        var result = await service.CreateCollectionAsync(request.Name, request.ImageUrl, cancellationToken);
        return CreatedResource($"/api/collections/{result.Id}", result);
    }
}
