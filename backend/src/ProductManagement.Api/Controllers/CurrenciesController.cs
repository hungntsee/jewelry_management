using Microsoft.AspNetCore.Mvc;
using ProductManagement.Api.Common;
using ProductManagement.Api.Contracts.Common.Responses;
using ProductManagement.Api.Contracts.Currencies.Responses;
using ProductManagement.Api.Services;

namespace ProductManagement.Api.Controllers;

[Route("api/currencies")]
public sealed class CurrenciesController(ReferenceService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<CurrencyResponse>>>> List(CancellationToken cancellationToken) =>
        Success(await service.CurrenciesAsync(cancellationToken));
}
