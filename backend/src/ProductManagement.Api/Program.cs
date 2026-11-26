using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ProductManagement.Api.Common;
using ProductManagement.Api.Data;
using ProductManagement.Api.Data.Seeding;
using ProductManagement.Api.Services;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 131072);
var connectionString = builder.Configuration.GetConnectionString("Catalog")
    ?? throw new InvalidOperationException("ConnectionStrings:Catalog is required.");
builder.Services.AddDbContext<CatalogDbContext>(options => options.UseNpgsql(connectionString));
builder.Services.AddScoped<CatalogReader>();
builder.Services.AddScoped<CatalogService>();
builder.Services.AddScoped<ReferenceService>();
builder.Services.AddScoped<InventoryService>();
builder.Services.AddScoped<DemoCatalogSeeder>();
builder.Services.AddControllers().AddJsonOptions(options =>
{
    options.JsonSerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
    options.JsonSerializerOptions.MaxDepth = 16;
}).ConfigureApiBehaviorOptions(options =>
{
    options.SuppressMapClientErrors = true;
    options.InvalidModelStateResponseFactory = context =>
    {
        var errors = context.ModelState.Where(x => x.Value!.Errors.Count > 0).ToDictionary(
            x => x.Key, x => x.Value!.Errors.Select(error => string.IsNullOrEmpty(error.ErrorMessage) ? "Invalid value." : error.ErrorMessage).ToArray());
        var result = new BadRequestObjectResult(ApiErrors.Create(context.HttpContext, 400, "validation_failed", "One or more inputs are invalid.", errors));
        result.ContentTypes.Add("application/problem+json");
        return result;
    };
});
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options => options.OperationFilter<ApiOperationFilter>());

var app = builder.Build();
app.UseMiddleware<ApiErrorMiddleware>();
app.UseStatusCodePages(async context =>
{
    var response = context.HttpContext.Response;
    await response.WriteAsJsonAsync(ApiErrors.Create(context.HttpContext, response.StatusCode, "http_error", "The HTTP request could not be processed."),
        options: null, contentType: "application/problem+json", cancellationToken: context.HttpContext.RequestAborted);
});
app.UseSwagger();
app.UseSwaggerUI();
app.UseStaticFiles();
app.MapControllers();
if (builder.Configuration.GetValue<bool>("Database:ApplyMigrations") || builder.Configuration.GetValue<bool>("Database:SeedDemoData"))
{
    await using var scope = app.Services.CreateAsyncScope();
    if (builder.Configuration.GetValue<bool>("Database:ApplyMigrations"))
        await scope.ServiceProvider.GetRequiredService<CatalogDbContext>().Database.MigrateAsync();
    if (builder.Configuration.GetValue<bool>("Database:SeedDemoData"))
    {
        var publicBaseUrl = builder.Configuration["DemoData:PublicBaseUrl"]
            ?? throw new InvalidOperationException("DemoData:PublicBaseUrl is required when demo data is enabled.");
        await scope.ServiceProvider.GetRequiredService<DemoCatalogSeeder>().SeedAsync(publicBaseUrl);
    }
}
app.Run();

public partial class Program;
