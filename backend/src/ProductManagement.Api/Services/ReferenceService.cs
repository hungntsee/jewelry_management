using Microsoft.EntityFrameworkCore;
using Npgsql;
using ProductManagement.Api.Common;
using ProductManagement.Api.Contracts.Collections.Responses;
using ProductManagement.Api.Contracts.Common.Queries;
using ProductManagement.Api.Contracts.Common.Responses;
using ProductManagement.Api.Contracts.Currencies.Responses;
using ProductManagement.Api.Contracts.PriceTypes.Responses;
using ProductManagement.Api.Data;
using ProductManagement.Api.Domain.Abstractions;
using ProductManagement.Api.Domain.Entities;

namespace ProductManagement.Api.Services;

public sealed class ReferenceService(CatalogDbContext db)
{
    public async Task<PageResult<T>> ListAsync<T>(ReferenceQuery query, CancellationToken cancellationToken) where T : class, IReferenceEntity
    {
        var source = db.Set<T>().AsNoTracking();
        if (query.ActiveOnly) source = source.Where(x => x.IsActive);
        if (query.Cursor.HasValue) source = source.Where(x => x.Id.CompareTo(query.Cursor.Value) > 0);
        var found = await source.OrderBy(x => x.Id).Take(query.Limit + 1)
            .ToListAsync(cancellationToken);
        var hasMore = found.Count > query.Limit;
        var items = found.Take(query.Limit).ToList();
        return new(
            items,
            query.Limit,
            hasMore ? items[^1].Id : null,
            hasMore);
    }

    public async Task<T> GetAsync<T>(Guid id, CancellationToken cancellationToken) where T : class, IReferenceEntity
    {
        var entity = await db.Set<T>().AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw ApiException.Missing("Reference value");
        return entity;
    }

    public async Task<T> CreateAsync<T>(string name, CancellationToken cancellationToken) where T : class, IReferenceEntity, new()
    {
        var entity = new T
        {
            Id = Guid.NewGuid(),
            Name = name.Trim(),
            IsActive = true,
            Version = 1
        };
        db.Add(entity);
        await db.SaveChangesAsync(cancellationToken);
        return entity;
    }

    public async Task<T> UpdateAsync<T>(Guid id, long version, string name, CancellationToken cancellationToken) where T : class, IReferenceEntity
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var entity = await LockAsync<T>(id, version, cancellationToken);
        entity.Name = name.Trim();
        entity.Version++;
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return entity;
    }

    public async Task<T> StatusAsync<T>(Guid id, long version, bool active, CancellationToken cancellationToken) where T : class, IReferenceEntity
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var entity = await LockAsync<T>(id, version, cancellationToken);
        entity.IsActive = active;
        entity.Version++;
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return entity;
    }

    public async Task DeleteAsync<T>(Guid id, long version, CancellationToken cancellationToken) where T : class, IReferenceEntity
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var entity = await LockAsync<T>(id, version, cancellationToken);
        db.Remove(entity);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    private async Task<T> LockAsync<T>(Guid id, long version, CancellationToken cancellationToken) where T : class, IReferenceEntity
    {
        var sql = typeof(T) == typeof(Category)
            ? "SELECT * FROM categories WHERE id = @id FOR UPDATE"
            : "SELECT * FROM materials WHERE id = @id FOR UPDATE";
        var entity = await db.Set<T>().FromSqlRaw(sql, new NpgsqlParameter(
            "id",
            id))
            .SingleOrDefaultAsync(cancellationToken) ?? throw ApiException.Missing("Reference value");
        CatalogRules.CheckVersion(entity.Version, version);
        return entity;
    }

    public async Task<PageResult<CollectionResponse>> CollectionsAsync(PageQuery query, CancellationToken cancellationToken)
    {
        var source = db.Collections.AsNoTracking();
        if (query.Cursor.HasValue) source = source.Where(x => x.Id.CompareTo(query.Cursor.Value) > 0);
        var found = await source.OrderBy(x => x.Id).Take(query.Limit + 1).Select(x => new CollectionResponse(
            x.Id,
            x.Name,
            x.ImageUrl)).ToListAsync(cancellationToken);
        var hasMore = found.Count > query.Limit;
        var items = found.Take(query.Limit).ToList();
        return new(
            items,
            query.Limit,
            hasMore ? items[^1].Id : null,
            hasMore);
    }

    public async Task<CollectionResponse> CollectionAsync(Guid id, CancellationToken cancellationToken) => await db.Collections.AsNoTracking()
        .Where(x => x.Id == id).Select(x => new CollectionResponse(
            x.Id,
            x.Name,
            x.ImageUrl)).SingleOrDefaultAsync(cancellationToken)
        ?? throw ApiException.Missing("Collection");

    public async Task<CollectionResponse> CreateCollectionAsync(string name, string? imageUrl, CancellationToken cancellationToken)
    {
        imageUrl = string.IsNullOrWhiteSpace(imageUrl) ? null : imageUrl.Trim();
        if (imageUrl is not null && (!Uri.TryCreate(imageUrl, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https")))
            throw ApiException.Invalid("imageUrl", "Use an absolute HTTP or HTTPS image URL.");

        var entity = new Collection
        {
            Id = Guid.NewGuid(),
            Name = name.Trim(),
            ImageUrl = imageUrl
        };
        db.Collections.Add(entity);
        await db.SaveChangesAsync(cancellationToken);
        return new(
            entity.Id,
            entity.Name,
            entity.ImageUrl);
    }

    public async Task<List<CurrencyResponse>> CurrenciesAsync(CancellationToken cancellationToken) => await db.Currencies.AsNoTracking()
        .OrderBy(x => x.Slot).Select(x => new CurrencyResponse(
            x.Code,
            x.DecimalPlaces)).ToListAsync(cancellationToken);

    public async Task<List<PriceTypeResponse>> PriceTypesAsync(CancellationToken cancellationToken) => await db.PriceTypes.AsNoTracking()
        .OrderBy(x => x.Code).Select(x => new PriceTypeResponse(
            x.Code,
            x.Name)).ToListAsync(cancellationToken);
}
