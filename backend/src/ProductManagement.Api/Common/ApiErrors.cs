using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace ProductManagement.Api.Common;

public static class ApiErrors
{
    public static ProblemDetails Create(HttpContext context, int status, string code, string detail, Dictionary<string, string[]>? errors = null)
    {
        var problem = new ProblemDetails
        {
            Type = "about:blank",
            Title = status == 400 ? "Validation failed" : ReasonPhrases.GetReasonPhrase(status),
            Status = status,
            Detail = detail,
            Instance = context.Request.Path
        };
        problem.Extensions["traceId"] = context.TraceIdentifier;
        problem.Extensions["code"] = code;
        if (errors is not null) problem.Extensions["errors"] = errors;
        return problem;
    }

    public static ApiException Map(Exception exception) => exception switch
    {
        ApiException api => api,
        DbUpdateConcurrencyException => ApiException.Conflict("The resource has changed. Reload it before retrying.", "version_conflict"),
        DbUpdateException { InnerException: PostgresException postgres } => FromPostgres(postgres),
        PostgresException postgres => FromPostgres(postgres),
        NpgsqlException => new(
            503,
            "database_unavailable",
            "The database is temporarily unavailable."),
        BadHttpRequestException bad => new(
            bad.StatusCode,
            "invalid_request",
            "The HTTP request could not be processed."),
        _ => new(
            500,
            "unexpected_error",
            "An unexpected error occurred.")
    };

    private static ApiException FromPostgres(PostgresException postgres) => postgres.SqlState switch
    {
        PostgresErrorCodes.UniqueViolation => ApiException.Conflict("A unique value is already in use.", "duplicate_value"),
        PostgresErrorCodes.ForeignKeyViolation or PostgresErrorCodes.RestrictViolation => ApiException.Conflict("The resource has related records or a referenced value no longer exists.", "reference_conflict"),
        PostgresErrorCodes.CheckViolation => ApiException.Invalid("request", "A database integrity rule was violated."),
        PostgresErrorCodes.NumericValueOutOfRange => ApiException.Invalid("request", "A numeric value is outside the supported range."),
        PostgresErrorCodes.DeadlockDetected or PostgresErrorCodes.SerializationFailure => ApiException.Conflict("A concurrent operation prevented this change. Reload and retry.", "concurrent_operation"),
        _ => new(
            500,
            "database_error",
            "The database could not complete the operation.")
    };
}
