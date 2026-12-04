using System.Globalization;
using System.Text.Json;

namespace Flashcards.Controllers.KeyCrmReports;

public static class KeyCrmAnalytics
{
    public static object CreateQuery(ProductsRequest request, int offset, int limit) => new
    {
        dimensions = new[] { "orders.products_product_id", "orders.products_product_name", "orders.products_product_image" },
        measures = new[] { "orders.products_quantity", "orders.products_price_sold_avg", "orders.products_purchase", "orders.products_price_sold", "orders.products_margin_sold" },
        filters = new[]
        {
            new { member = "orders.products_product_id", @operator = "gt", values = new[] { "0" } },
            new { member = "orders.products_quantity", @operator = "gt", values = new[] { "0" } },
            new { member = "orders.products_category_id", @operator = "equals", values = new[] { request.CategoryId.ToString(CultureInfo.InvariantCulture) } }
        },
        order = new Dictionary<string, string> { ["orders.products_quantity"] = "desc", ["orders.products_product_id"] = "asc" },
        timezone = "Europe/Kiev",
        timeDimensions = new[] { new { dimension = "orders.ordered_at", dateRange = new[]
        {
            request.From.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            request.To.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
        } } },
        limit,
        offset,
        total = true
    };

    public sealed record Page(List<Product> Products, int Total);

    public static Page? ParsePage(string json)
    {
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;
        if (root.TryGetProperty("error", out var error))
        {
            if (error.ValueKind == JsonValueKind.String && error.GetString() == "Continue wait") return null;
            throw new KeyCrmUpstreamException("KeyCRM could not prepare this report.");
        }
        if (!root.TryGetProperty("results", out var results) || results.ValueKind != JsonValueKind.Array || results.GetArrayLength() != 1)
            throw new KeyCrmUpstreamException("KeyCRM returned an unexpected report format.");
        var result = results[0];
        if (!result.TryGetProperty("data", out var rows) || rows.ValueKind != JsonValueKind.Array ||
            !result.TryGetProperty("total", out var total))
            throw new KeyCrmUpstreamException("KeyCRM returned an incomplete report.");
        var products = rows.EnumerateArray().Select(row => new Product
        {
            Id = checked((int)Number(row.GetProperty("orders.products_product_id"))),
            Title = row.GetProperty("orders.products_product_name").GetString() ?? "",
            avg_price = Number(row.GetProperty("orders.products_price_sold_avg")),
            total_purchase = Number(row.GetProperty("orders.products_purchase")),
            total_price = Number(row.GetProperty("orders.products_price_sold")),
            total_margin_amount = Number(row.GetProperty("orders.products_margin_sold")),
            SalesCount = Number(row.GetProperty("orders.products_quantity")),
            sales_count = Number(row.GetProperty("orders.products_quantity")).ToString(CultureInfo.InvariantCulture)
        }).ToList();
        return new Page(products, checked((int)Number(total)));
    }

    private static decimal Number(JsonElement value) => value.ValueKind switch
    {
        JsonValueKind.Number => value.GetDecimal(),
        JsonValueKind.String => decimal.Parse(value.GetString()!, NumberStyles.Float, CultureInfo.InvariantCulture),
        _ => throw new KeyCrmUpstreamException("KeyCRM returned an invalid numeric value.")
    };
}

public sealed class KeyCrmAuthenticationException : Exception { }
public sealed class KeyCrmUpstreamException(string message) : Exception(message);
