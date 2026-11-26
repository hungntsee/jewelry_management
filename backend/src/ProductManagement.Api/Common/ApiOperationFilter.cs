using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.OpenApi.Models;
using ProductManagement.Api.Contracts.Categories.Responses;
using ProductManagement.Api.Contracts.Common.Responses;
using ProductManagement.Api.Contracts.Materials.Responses;
using ProductManagement.Api.Contracts.Products.Responses;
using Swashbuckle.AspNetCore.SwaggerGen;

namespace ProductManagement.Api.Common;

public sealed class ApiOperationFilter : IOperationFilter
{
    public void Apply(OpenApiOperation operation, OperationFilterContext context)
    {
        var method = context.ApiDescription.HttpMethod;
        var path = context.ApiDescription.RelativePath!;
        var stockWrite = method == "POST" && path.EndsWith("stock-adjustments");
        var versionRequired = method is "PUT" or "PATCH" or "DELETE" || stockWrite;
        operation.Parameters ??= [];
        if (versionRequired)
            operation.Parameters.Add(new OpenApiParameter
            {
                Name = "X-Expected-Version",
                In = ParameterLocation.Header,
                Required = true,
                Schema = new OpenApiSchema
                {
                    Type = "integer",
                    Format = "int64",
                    Minimum = 1
                },
                Description = "Current resource version from X-Resource-Version or the response model."
            });
        if (stockWrite)
            operation.Parameters.Add(new OpenApiParameter
            {
                Name = "Idempotency-Key",
                In = ParameterLocation.Header,
                Required = true,
                Schema = new OpenApiSchema
                {
                    Type = "string",
                    Format = "uuid"
                },
                Description = "Reuse this key only for an identical stock adjustment."
            });
        var statuses = new HashSet<int> { 500, 503 };
        if (method != "GET" || context.ApiDescription.ParameterDescriptions.Any(parameter => parameter.Source == BindingSource.Query)) statuses.Add(400);
        if (path.Contains('{')) statuses.Add(404);
        if (method != "GET") statuses.Add(409);
        if (versionRequired) statuses.Add(428);
        if (context.ApiDescription.ParameterDescriptions.Any(parameter => parameter.Source == BindingSource.Body)) statuses.UnionWith([413, 415]);
        var problemSchema = context.SchemaGenerator.GenerateSchema(typeof(ProblemDetails), context.SchemaRepository);
        if (problemSchema.Reference is { } reference && context.SchemaRepository.Schemas.TryGetValue(reference.Id, out var definition))
        {
            definition.Properties["code"] = new OpenApiSchema { Type = "string" };
            definition.Properties["traceId"] = new OpenApiSchema { Type = "string" };
            definition.Properties["errors"] = new OpenApiSchema
            {
                Type = "object",
                AdditionalProperties = new OpenApiSchema
                {
                    Type = "array",
                    Items = new OpenApiSchema { Type = "string" }
                }
            };
            definition.Required.UnionWith(["status", "code", "traceId"]);
        }
        foreach (var status in statuses)
        {
            operation.Responses[status.ToString()] = new OpenApiResponse
            {
                Description = "Problem Details with code, traceId and optional field errors.",
                Content = new Dictionary<string, OpenApiMediaType>
                {
                    ["application/problem+json"] = new() { Schema = problemSchema }
                }
            };
        }
        var hasVersion = context.ApiDescription.SupportedResponseTypes.Any(response =>
            response.Type == typeof(ApiResponse<ProductDetailResponse>) || response.Type == typeof(ApiResponse<CategoryResponse>) || response.Type == typeof(ApiResponse<MaterialResponse>));
        foreach (var (status, response) in operation.Responses)
        {
            response.Headers["X-Trace-Id"] = new OpenApiHeader
            {
                Schema = new OpenApiSchema { Type = "string" },
                Description = "Request trace identifier."
            };
            response.Headers["Cache-Control"] = new OpenApiHeader
            {
                Schema = new OpenApiSchema { Type = "string" },
                Description = "no-store"
            };
            if (status == "201")
                response.Headers["Location"] = new OpenApiHeader
                {
                    Schema = new OpenApiSchema { Type = "string" },
                    Description = "Relative URL of the created resource."
                };
            if (hasVersion && status is "200" or "201")
                response.Headers["X-Resource-Version"] = new OpenApiHeader
                {
                    Schema = new OpenApiSchema
                    {
                        Type = "integer",
                        Format = "int64"
                    },
                    Description = "Use as X-Expected-Version for a new change."
                };
        }
    }
}
