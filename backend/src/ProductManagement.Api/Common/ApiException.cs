namespace ProductManagement.Api.Common;

public sealed class ApiException(int status, string code, string message, Dictionary<string, string[]>? errors = null) : Exception(message)
{
    public int Status { get; } = status;
    public string Code { get; } = code;
    public Dictionary<string, string[]>? Errors { get; } = errors;

    public static ApiException Invalid(string field, string message) =>
        new(
            400,
            "validation_failed",
            "One or more inputs are invalid.",
            new() { [field] = [message] });
    public static ApiException Missing(string resource) => new(
        404,
        "not_found",
        $"{resource} was not found.");
    public static ApiException Conflict(string message, string code = "conflict") => new(
        409,
        code,
        message);
}
