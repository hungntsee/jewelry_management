using Microsoft.AspNetCore.Mvc;
using ProductManagement.Api.Common;
using ProductManagement.Api.Contracts.Common.Queries;
using ProductManagement.Api.Contracts.Common.Responses;
using ProductManagement.Api.Contracts.Materials.Requests;
using ProductManagement.Api.Contracts.Materials.Responses;
using ProductManagement.Api.Domain.Entities;
using ProductManagement.Api.Services;

namespace ProductManagement.Api.Controllers;

[Route("api/materials")]
public sealed class MaterialsController(ReferenceService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PageResult<MaterialResponse>>>> List(
        [FromQuery] ReferenceQuery query,
        CancellationToken cancellationToken)
    {
        var page = await service.ListAsync<Material>(query, cancellationToken);
        return Success(page.Map(MaterialResponse.From));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<MaterialResponse>>> Get(Guid id, CancellationToken cancellationToken)
    {
        var entity = await service.GetAsync<Material>(id, cancellationToken);
        return Success(MaterialResponse.From(entity), entity.Version);
    }

    [HttpPost]
    [ProducesResponseType(typeof(ApiResponse<MaterialResponse>), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<MaterialResponse>>> Create(MaterialRequest request, CancellationToken cancellationToken)
    {
        var entity = await service.CreateAsync<Material>(request.Name, cancellationToken);
        return CreatedResource($"/api/materials/{entity.Id}", MaterialResponse.From(entity), entity.Version);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ApiResponse<MaterialResponse>>> Update(Guid id, MaterialRequest request, CancellationToken cancellationToken)
    {
        var entity = await service.UpdateAsync<Material>(id, ExpectedVersion(), request.Name, cancellationToken);
        return Success(MaterialResponse.From(entity), entity.Version);
    }

    [HttpPatch("{id:guid}/status")]
    public async Task<ActionResult<ApiResponse<MaterialResponse>>> Status(Guid id, MaterialStatusRequest request, CancellationToken cancellationToken)
    {
        var entity = await service.StatusAsync<Material>(id, ExpectedVersion(), request.IsActive!.Value, cancellationToken);
        return Success(MaterialResponse.From(entity), entity.Version);
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await service.DeleteAsync<Material>(id, ExpectedVersion(), cancellationToken);
        return NoContent();
    }
}
