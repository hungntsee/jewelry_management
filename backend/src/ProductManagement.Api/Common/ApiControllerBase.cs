using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using ProductManagement.Api.Contracts.Common.Responses;

namespace ProductManagement.Api.Common;

[ApiController]
public abstract class ApiControllerBase : ControllerBase
{
    protected long ExpectedVersion()
    {
        var values = Request.Headers["X-Expected-Version"];
        if (values.Count == 0) throw new ApiException(
            428,
            "version_required",
            "X-Expected-Version is required.");
        if (values.Count != 1 || !long.TryParse(values[0], NumberStyles.None, CultureInfo.InvariantCulture, out var version) || version < 1)
            throw ApiException.Invalid("X-Expected-Version", "A single positive Int64 version is required.");
        return version;
    }

    protected Guid RequestKey()
    {
        var values = Request.Headers["Idempotency-Key"];
        if (values.Count != 1 || !Guid.TryParse(values[0], out var key) || key == Guid.Empty)
            throw ApiException.Invalid("Idempotency-Key", "A single nonempty UUID is required.");
        return key;
    }

    protected ActionResult<ApiResponse<T>> Success<T>(T data, long? version = null)
    {
        SetVersion(version);
        return Ok(new ApiResponse<T>(data));
    }

    protected ActionResult<ApiResponse<T>> CreatedResource<T>(string location, T data, long? version = null)
    {
        SetVersion(version);
        return Created(location, new ApiResponse<T>(data));
    }

    private void SetVersion(long? version)
    {
        if (version.HasValue) Response.Headers["X-Resource-Version"] = version.Value.ToString(CultureInfo.InvariantCulture);
    }
}
