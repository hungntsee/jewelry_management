using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace ProductManagement.Api.Migrations
{
    /// <inheritdoc />
    public partial class InitialCatalog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "categories",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_categories", x => x.id);
                    table.CheckConstraint("ck_categories_name", "btrim(name) <> ''");
                    table.CheckConstraint("ck_categories_version", "version > 0");
                });

            migrationBuilder.CreateTable(
                name: "collections",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    image_url = table.Column<string>(type: "character varying(2048)", maxLength: 2048, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_collections", x => x.id);
                    table.CheckConstraint("ck_collections_name", "btrim(name) <> ''");
                });

            migrationBuilder.CreateTable(
                name: "currencies",
                columns: table => new
                {
                    code = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    slot = table.Column<short>(type: "smallint", nullable: false),
                    decimal_places = table.Column<short>(type: "smallint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_currencies", x => x.code);
                    table.CheckConstraint("ck_currencies_code", "code = 'USD'");
                    table.CheckConstraint("ck_currencies_precision", "decimal_places BETWEEN 0 AND 4");
                    table.CheckConstraint("ck_currencies_slot", "slot = 2");
                });

            migrationBuilder.CreateTable(
                name: "materials",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_materials", x => x.id);
                    table.CheckConstraint("ck_materials_name", "btrim(name) <> ''");
                    table.CheckConstraint("ck_materials_version", "version > 0");
                });

            migrationBuilder.CreateTable(
                name: "price_types",
                columns: table => new
                {
                    code = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_price_types", x => x.code);
                });

            migrationBuilder.CreateTable(
                name: "products",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    category_id = table.Column<Guid>(type: "uuid", nullable: false),
                    product_code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    description = table.Column<string>(type: "text", nullable: true),
                    information = table.Column<string>(type: "jsonb", nullable: false),
                    is_visible = table.Column<bool>(type: "boolean", nullable: false),
                    deleted_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    version = table.Column<long>(type: "bigint", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_products", x => x.id);
                    table.CheckConstraint("ck_products_code", "product_code ~ '^[A-Z0-9][A-Z0-9._-]{0,63}$'");
                    table.CheckConstraint("ck_products_deleted_hidden", "deleted_at IS NULL OR NOT is_visible");
                    table.CheckConstraint("ck_products_information", "jsonb_typeof(information) = 'object'");
                    table.CheckConstraint("ck_products_name", "btrim(name) <> ''");
                    table.CheckConstraint("ck_products_version", "version > 0");
                    table.ForeignKey(
                        name: "FK_products_categories_category_id",
                        column: x => x.category_id,
                        principalTable: "categories",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "product_collections",
                columns: table => new
                {
                    product_id = table.Column<Guid>(type: "uuid", nullable: false),
                    collection_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_product_collections", x => new { x.product_id, x.collection_id });
                    table.ForeignKey(
                        name: "FK_product_collections_collections_collection_id",
                        column: x => x.collection_id,
                        principalTable: "collections",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_product_collections_products_product_id",
                        column: x => x.product_id,
                        principalTable: "products",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "product_images",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    product_id = table.Column<Guid>(type: "uuid", nullable: false),
                    url = table.Column<string>(type: "text", nullable: false),
                    alt_text = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    sort_order = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_product_images", x => x.id);
                    table.CheckConstraint("ck_images_order", "sort_order >= 0");
                    table.ForeignKey(
                        name: "FK_product_images_products_product_id",
                        column: x => x.product_id,
                        principalTable: "products",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "product_materials",
                columns: table => new
                {
                    product_id = table.Column<Guid>(type: "uuid", nullable: false),
                    material_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_product_materials", x => new { x.product_id, x.material_id });
                    table.ForeignKey(
                        name: "FK_product_materials_materials_material_id",
                        column: x => x.material_id,
                        principalTable: "materials",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_product_materials_products_product_id",
                        column: x => x.product_id,
                        principalTable: "products",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "product_variants",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    product_id = table.Column<Guid>(type: "uuid", nullable: false),
                    sku = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    size_code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    stock_on_hand = table.Column<int>(type: "integer", nullable: false),
                    deleted_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_product_variants", x => x.id);
                    table.CheckConstraint("ck_variants_retired_stock", "deleted_at IS NULL OR stock_on_hand = 0");
                    table.CheckConstraint("ck_variants_size", "btrim(size_code) <> ''");
                    table.CheckConstraint("ck_variants_sku", "sku ~ '^[A-Z0-9][A-Z0-9._-]{0,63}$'");
                    table.CheckConstraint("ck_variants_stock", "stock_on_hand >= 0");
                    table.ForeignKey(
                        name: "FK_product_variants_products_product_id",
                        column: x => x.product_id,
                        principalTable: "products",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "stock_adjustments",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    variant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    delta = table.Column<int>(type: "integer", nullable: false),
                    resulting_quantity = table.Column<int>(type: "integer", nullable: false),
                    reason = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_stock_adjustments", x => x.id);
                    table.CheckConstraint("ck_adjustments_delta", "delta <> 0");
                    table.CheckConstraint("ck_adjustments_quantity", "resulting_quantity >= 0");
                    table.CheckConstraint("ck_adjustments_reason", "btrim(reason) <> ''");
                    table.ForeignKey(
                        name: "FK_stock_adjustments_product_variants_variant_id",
                        column: x => x.variant_id,
                        principalTable: "product_variants",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "variant_prices",
                columns: table => new
                {
                    variant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    currency_code = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    price_type_code = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_variant_prices", x => new { x.variant_id, x.currency_code, x.price_type_code });
                    table.CheckConstraint("ck_prices_amount", "amount > 0 AND amount < 100000000000000");
                    table.ForeignKey(
                        name: "FK_variant_prices_currencies_currency_code",
                        column: x => x.currency_code,
                        principalTable: "currencies",
                        principalColumn: "code",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_variant_prices_price_types_price_type_code",
                        column: x => x.price_type_code,
                        principalTable: "price_types",
                        principalColumn: "code",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_variant_prices_product_variants_variant_id",
                        column: x => x.variant_id,
                        principalTable: "product_variants",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.InsertData(
                table: "categories",
                columns: new[] { "id", "is_active", "name", "version" },
                values: new object[] { new Guid("22222222-2222-4222-8222-222222222222"), true, "Rings", 1L });

            migrationBuilder.InsertData(
                table: "currencies",
                columns: new[] { "code", "decimal_places", "slot" },
                values: new object[] { "USD", (short)2, (short)2 });

            migrationBuilder.InsertData(
                table: "materials",
                columns: new[] { "id", "is_active", "name", "version" },
                values: new object[] { new Guid("33333333-3333-4333-8333-333333333333"), true, "Sterling Silver", 1L });

            migrationBuilder.InsertData(
                table: "price_types",
                columns: new[] { "code", "name" },
                values: new object[,]
                {
                    { "list", "List price" },
                    { "selling", "Selling price" }
                });

            migrationBuilder.CreateIndex(
                name: "IX_currencies_slot",
                table: "currencies",
                column: "slot",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_product_collections_collection_id_product_id",
                table: "product_collections",
                columns: new[] { "collection_id", "product_id" });

            migrationBuilder.CreateIndex(
                name: "IX_product_collections_product_id",
                table: "product_collections",
                column: "product_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "uq_product_images_order",
                table: "product_images",
                columns: new[] { "product_id", "sort_order" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_product_materials_material_id_product_id",
                table: "product_materials",
                columns: new[] { "material_id", "product_id" });

            migrationBuilder.CreateIndex(
                name: "IX_product_variants_product_id_size_code",
                table: "product_variants",
                columns: new[] { "product_id", "size_code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_product_variants_sku",
                table: "product_variants",
                column: "sku",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_products_category_id_id",
                table: "products",
                columns: new[] { "category_id", "id" },
                filter: "is_visible AND deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_products_product_code",
                table: "products",
                column: "product_code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_products_visible_id",
                table: "products",
                column: "id",
                filter: "is_visible AND deleted_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_stock_adjustments_variant_id_id",
                table: "stock_adjustments",
                columns: new[] { "variant_id", "id" });

            migrationBuilder.CreateIndex(
                name: "IX_variant_prices_currency_code_price_type_code_amount_variant~",
                table: "variant_prices",
                columns: new[] { "currency_code", "price_type_code", "amount", "variant_id" });

            migrationBuilder.CreateIndex(
                name: "IX_variant_prices_price_type_code",
                table: "variant_prices",
                column: "price_type_code");

            migrationBuilder.Sql("CREATE UNIQUE INDEX uq_categories_name ON categories (lower(btrim(name)))");
            migrationBuilder.Sql("CREATE UNIQUE INDEX uq_materials_name ON materials (lower(btrim(name)))");
            migrationBuilder.Sql("CREATE UNIQUE INDEX uq_collections_name ON collections (lower(btrim(name)))");
            migrationBuilder.Sql("DROP INDEX uq_product_images_order");
            migrationBuilder.Sql("ALTER TABLE product_images ADD CONSTRAINT uq_product_images_order UNIQUE (product_id, sort_order) DEFERRABLE INITIALLY DEFERRED");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "product_collections");

            migrationBuilder.DropTable(
                name: "product_images");

            migrationBuilder.DropTable(
                name: "product_materials");

            migrationBuilder.DropTable(
                name: "stock_adjustments");

            migrationBuilder.DropTable(
                name: "variant_prices");

            migrationBuilder.DropTable(
                name: "collections");

            migrationBuilder.DropTable(
                name: "materials");

            migrationBuilder.DropTable(
                name: "currencies");

            migrationBuilder.DropTable(
                name: "price_types");

            migrationBuilder.DropTable(
                name: "product_variants");

            migrationBuilder.DropTable(
                name: "products");

            migrationBuilder.DropTable(
                name: "categories");
        }
    }
}
