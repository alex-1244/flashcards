using System.Globalization;
using System.Text.Json;
using Flashcards.Configuration;
using Flashcards.Controllers.KeyCrmReports;
using Flurl.Http.Configuration;
using Flurl.Http.Testing;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;

namespace Flashcards.Tests;

public class AnalyticsTests
{
    private static Dictionary<string, object> Row(int id) => new()
    {
        ["orders.products_product_id"] = id.ToString(),
        ["orders.products_product_name"] = "Test product",
        ["orders.products_quantity"] = "1.5",
        ["orders.products_price_sold_avg"] = 100.25m,
        ["orders.products_purchase"] = "90.10",
        ["orders.products_price_sold"] = "150.375",
        ["orders.products_margin_sold"] = "60.275"
    };

    private static object Envelope(IEnumerable<Dictionary<string, object>> rows, int total) =>
        new { results = new[] { new { data = rows, total } } };

    private static KeyCrmConnector Connector(IMemoryCache cache) => new(
        new PerBaseUrlFlurlClientFactory(), NullLogger<KeyCrmConnector>.Instance,
        new KeyCrmConfig { BaseUrl = "https://crm.example.test", AnalyticsBaseUrl = "https://analytics.example.test" }, cache);

    [Fact]
    public async Task UsesProfileCredentialAndReadsEveryPageWithCorrectFilters()
    {
        using var http = new HttpTest();
        using var cache = new MemoryCache(new MemoryCacheOptions());
        http.RespondWithJson(new { analytics_jwt = "analytics-test-token" });
        http.RespondWithJson(Envelope(Enumerable.Range(1, 100).Select(Row), 101));
        http.RespondWithJson(Envelope(new[] { Row(101) }, 101));
        var products = await Connector(cache).GetProducts(new ProductsRequest
        {
            Token = "crm-test-token", CategoryId = 342,
            From = new DateTime(2026, 11, 1), To = new DateTime(2026, 11, 30)
        });
        Assert.Equal(101, products.Count);
        Assert.Equal(151.5m, products.Sum(p => p.SalesCount));
        http.ShouldHaveCalled("https://crm.example.test/auth/profile")
            .WithHeader("Authorization", "Bearer crm-test-token").Times(1);
        http.ShouldHaveCalled("https://analytics.example.test/v1/load*")
            .WithHeader("Authorization", "Bearer analytics-test-token").Times(2);
        var queryStrings = http.CallLog.Skip(1).Select(call =>
            call.Request.Url.QueryParams.First(p => p.Name == "query").Value.ToString()).ToArray();
        using var query = JsonDocument.Parse(queryStrings[1]!);
        var q = query.RootElement;
        Assert.Equal(100, q.GetProperty("offset").GetInt32());
        Assert.Equal("Europe/Kiev", q.GetProperty("timezone").GetString());
        Assert.Equal("342", q.GetProperty("filters")[2].GetProperty("values")[0].GetString());
        Assert.Equal("orders.ordered_at", q.GetProperty("timeDimensions")[0].GetProperty("dimension").GetString());
        Assert.Equal("2026-11-30", q.GetProperty("timeDimensions")[0].GetProperty("dateRange")[1].GetString());
    }

    [Fact]
    public void ParsesNumericStringsInvariantlyWithoutTruncatingQuantities()
    {
        var previous = CultureInfo.CurrentCulture;
        try
        {
            CultureInfo.CurrentCulture = new CultureInfo("uk-UA");
            var page = KeyCrmAnalytics.ParsePage(JsonSerializer.Serialize(Envelope(new[] { Row(1) }, 1)))!;
            var product = Assert.Single(page.Products);
            Assert.Equal(150.375m, product.total_price);
            Assert.Equal(1.5m, product.SalesCount);
            Assert.Equal(100.25m, product.avg_price);
        }
        finally { CultureInfo.CurrentCulture = previous; }
    }

    [Fact]
    public void EmptyReportDiffersFromMalformedAndPendingResponses()
    {
        Assert.Empty(KeyCrmAnalytics.ParsePage(JsonSerializer.Serialize(Envelope(Array.Empty<Dictionary<string, object>>(), 0)))!.Products);
        Assert.Null(KeyCrmAnalytics.ParsePage("{\"error\":\"Continue wait\"}"));
        Assert.Throws<KeyCrmUpstreamException>(() => KeyCrmAnalytics.ParsePage("{\"results\":[{\"data\":[]}]}"));
        Assert.Throws<KeyCrmUpstreamException>(() => KeyCrmAnalytics.ParsePage("{\"error\":\"upstream failure\"}"));
    }

    [Fact]
    public async Task PartnerCacheIsIsolatedByCrmToken()
    {
        using var http = new HttpTest();
        using var cache = new MemoryCache(new MemoryCacheOptions());
        http.RespondWithJson(new[] { new { Id = 1, Name = "First user's category" } });
        http.RespondWithJson(new[] { new { Id = 2, Name = "Second user's category" } });
        var connector = Connector(cache);
        Assert.Equal(1, (await connector.GetPartners("first-test-token"))[0].Id);
        Assert.Equal(2, (await connector.GetPartners("second-test-token"))[0].Id);
        Assert.Equal(1, (await connector.GetPartners("first-test-token"))[0].Id);
        Assert.Equal(2, http.CallLog.Count);
    }
}
