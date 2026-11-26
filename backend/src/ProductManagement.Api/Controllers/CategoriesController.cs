using Microsoft.AspNetCore.Mvc;
using ProductManagement.Api.Common;
using ProductManagement.Api.Contracts.Categories.Requests;
using ProductManagement.Api.Contracts.Categories.Responses;
using ProductManagement.Api.Contracts.Common.Queries;
using ProductManagement.Api.Contracts.Common.Responses;
using ProductManagement.Api.Domain.Entities;
using ProductManagement.Api.Services;

namespace ProductManagement.Api.Controllers;

[Route("api/categories")]
public sealed class CategoriesController(ReferenceService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PageResult<CategoryResponse>>>> List(
        [FromQuery] ReferenceQuery query,
        CancellationToken cancellationToken)
    {
        var page = await service.ListAsync<Category>(query, cancellationToken);
        return Success(page.Map(CategoryResponse.From));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<CategoryResponse>>> Get(Guid id, CancellationToken cancellationToken)
    {
        var entity = await service.GetAsync<Category>(id, cancellationToken);
        return Success(CategoryResponse.From(entity), entity.Version);
    }

    [HttpPost]
    [ProducesResponseType(typeof(ApiResponse<CategoryResponse>), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<CategoryResponse>>> Create(CategoryRequest request, CancellationToken cancellationToken)
    {
        var entity = await service.CreateAsync<Category>(request.Name, cancellationToken);
        return CreatedResource($"/api/categories/{entity.Id}", CategoryResponse.From(entity), entity.Version);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ApiResponse<CategoryResponse>>> Update(Guid id, CategoryRequest request, CancellationToken cancellationToken)
    {
        var entity = await service.UpdateAsync<Category>(id, ExpectedVersion(), request.Name, cancellationToken);
        return Success(CategoryResponse.From(entity), entity.Version);
    }

    [HttpPatch("{id:guid}/status")]
    public async Task<ActionResult<ApiResponse<CategoryResponse>>> Status(Guid id, CategoryStatusRequest request, CancellationToken cancellationToken)
    {
        var entity = await service.StatusAsync<Category>(id, ExpectedVersion(), request.IsActive!.Value, cancellationToken);
        return Success(CategoryResponse.From(entity), entity.Version);
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await service.DeleteAsync<Category>(id, ExpectedVersion(), cancellationToken);
        return NoContent();
    }
}
