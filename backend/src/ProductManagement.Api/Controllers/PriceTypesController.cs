using Microsoft.AspNetCore.Mvc;
using ProductManagement.Api.Common;
using ProductManagement.Api.Contracts.Common.Responses;
using ProductManagement.Api.Contracts.PriceTypes.Responses;
using ProductManagement.Api.Services;

namespace ProductManagement.Api.Controllers;

[Route("api/price-types")]
public sealed class PriceTypesController(ReferenceService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<PriceTypeResponse>>>> List(CancellationToken cancellationToken) =>
        Success(await service.PriceTypesAsync(cancellationToken));
}
