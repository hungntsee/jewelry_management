using Microsoft.EntityFrameworkCore;
using Npgsql;
using ProductManagement.Api.Common;
using ProductManagement.Api.Contracts.Common.Responses;
using ProductManagement.Api.Contracts.Inventory.Queries;
using ProductManagement.Api.Contracts.Inventory.Requests;
using ProductManagement.Api.Contracts.Inventory.Responses;
using ProductManagement.Api.Data;
using ProductManagement.Api.Domain.Entities;
using ProductManagement.Api.Services.Models;

namespace ProductManagement.Api.Services;

public sealed class InventoryService(CatalogDbContext db)
{
    public async Task<StockResult> AdjustAsync(Guid productId, long version, Guid key, StockRequest request, CancellationToken cancellationToken)
    {
        if (request.VariantId == Guid.Empty || request.Delta == 0)
            throw ApiException.Invalid("stock", "A variant ID and a nonzero quantity change are required.");
        var existing = await FindAsync(key, cancellationToken);
        if (existing is not null) return await ReplayAsync(existing, productId, request, cancellationToken);
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            // Check the request key again after waiting for the aggregate lock.
            var product = await db.Products.FromSqlInterpolated($"SELECT * FROM products WHERE id = {productId} FOR UPDATE").SingleOrDefaultAsync(cancellationToken)
                ?? throw ApiException.Missing("Product");
            existing = await FindAsync(key, cancellationToken);
            if (existing is not null) return await ReplayAsync(existing, productId, request, cancellationToken);
            if (product.DeletedAt is not null) throw ApiException.Missing("Product");
            CatalogRules.CheckVersion(product.Version, version);
            var variant = await db.Variants.SingleOrDefaultAsync(x => x.Id == request.VariantId && x.ProductId == productId && x.DeletedAt == null, cancellationToken)
                ?? throw ApiException.Missing("Variant");
            var quantity = (long)variant.StockOnHand + request.Delta;
            if (quantity < 0 || quantity > int.MaxValue)
                throw ApiException.Conflict("The adjustment would put stock outside its supported range.", "invalid_stock_change");
            variant.StockOnHand = (int)quantity;
            product.Version++;
            product.UpdatedAt = DateTimeOffset.UtcNow;
            var adjustment = new StockAdjustment
            {
                Id = key,
                VariantId = variant.Id,
                Delta = request.Delta,
                ResultingQuantity = variant.StockOnHand,
                Reason = request.Reason.Trim(),
                CreatedAt = DateTimeOffset.UtcNow
            };
            db.StockAdjustments.Add(adjustment);
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return new(
                Receipt(adjustment),
                false);
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            await transaction.RollbackAsync(cancellationToken);
            db.ChangeTracker.Clear();
            existing = await FindAsync(key, cancellationToken);
            if (existing is null) throw;
            return await ReplayAsync(existing, productId, request, cancellationToken);
        }
    }

    public async Task<PageResult<StockAdjustmentResponse>> ListAsync(Guid productId, StockQuery query, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, cancellationToken);
        if (!await db.Products.AnyAsync(x => x.Id == productId && x.DeletedAt == null, cancellationToken))
            throw ApiException.Missing("Product");
        var source = db.StockAdjustments.AsNoTracking().Where(x => x.Variant.ProductId == productId);
        if (query.VariantId.HasValue) source = source.Where(x => x.VariantId == query.VariantId.Value);
        if (query.Cursor.HasValue) source = source.Where(x => x.Id.CompareTo(query.Cursor.Value) > 0);
        var found = await source.OrderBy(x => x.Id).Take(query.Limit + 1)
            .Select(x => new StockAdjustmentResponse(
                x.Id,
                x.VariantId,
                x.Delta,
                x.ResultingQuantity,
                x.Reason,
                x.CreatedAt)).ToListAsync(cancellationToken);
        var hasMore = found.Count > query.Limit;
        var items = found.Take(query.Limit).ToList();
        await transaction.CommitAsync(cancellationToken);
        return new(
            items,
            query.Limit,
            hasMore ? items[^1].Id : null,
            hasMore);
    }

    public async Task<StockAdjustmentResponse> GetAsync(Guid productId, Guid adjustmentId, CancellationToken cancellationToken) =>
        await db.StockAdjustments.AsNoTracking()
            .Where(x => x.Id == adjustmentId && x.Variant.ProductId == productId && x.Variant.Product.DeletedAt == null)
            .Select(x => new StockAdjustmentResponse(
                x.Id,
                x.VariantId,
                x.Delta,
                x.ResultingQuantity,
                x.Reason,
                x.CreatedAt))
            .SingleOrDefaultAsync(cancellationToken) ?? throw ApiException.Missing("Stock adjustment");

    private Task<StockAdjustment?> FindAsync(Guid key, CancellationToken cancellationToken) => db.StockAdjustments.AsNoTracking().SingleOrDefaultAsync(x => x.Id == key, cancellationToken);

    private async Task<StockResult> ReplayAsync(StockAdjustment existing, Guid productId, StockRequest request, CancellationToken cancellationToken)
    {
        var belongs = await db.Variants.AnyAsync(x => x.Id == existing.VariantId && x.ProductId == productId, cancellationToken);
        if (!belongs || existing.VariantId != request.VariantId || existing.Delta != request.Delta || existing.Reason != request.Reason.Trim())
            throw ApiException.Conflict("This request key was used for a different stock adjustment.", "request_key_conflict");
        return new(
            Receipt(existing),
            true);
    }

    private static StockAdjustmentResponse Receipt(StockAdjustment adjustment) => new(
        adjustment.Id,
        adjustment.VariantId,
        adjustment.Delta,
        adjustment.ResultingQuantity,
        adjustment.Reason,
        adjustment.CreatedAt);
}
