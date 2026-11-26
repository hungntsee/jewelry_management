namespace ProductManagement.Api.Common;

public sealed class ApiErrorMiddleware(RequestDelegate next, ILogger<ApiErrorMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        context.Response.OnStarting(() =>
        {
            context.Response.Headers.CacheControl = "no-store";
            context.Response.Headers["X-Trace-Id"] = context.TraceIdentifier;
            return Task.CompletedTask;
        });
        try
        {
            await next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            context.Abort();
        }
        catch (Exception exception) when (!context.Response.HasStarted)
        {
            var error = ApiErrors.Map(exception);
            if (error.Status >= 500) logger.LogError(exception, "Request {TraceId} failed", context.TraceIdentifier);
            context.Response.StatusCode = error.Status;
            await context.Response.WriteAsJsonAsync(ApiErrors.Create(context, error.Status, error.Code, error.Message, error.Errors),
                options: null, contentType: "application/problem+json", cancellationToken: context.RequestAborted);
        }
    }
}
