using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Flashcards.Configuration;
using Flurl;
using Flurl.Http;
using Flurl.Http.Configuration;
using Microsoft.Extensions.Caching.Memory;

namespace Flashcards.Controllers.KeyCrmReports;

public class KeyCrmConnector
{
    private readonly ILogger<KeyCrmConnector> _logger;
    private readonly KeyCrmConfig _crmConfig;
    private readonly IFlurlClient _flurlClient;
    private readonly IMemoryCache _cache;

    public KeyCrmConnector(
        IFlurlClientFactory flurlClientFactory,
        ILogger<KeyCrmConnector> logger,
        KeyCrmConfig crmConfig,
        IMemoryCache cache)
    {
        _logger = logger;
        _crmConfig = crmConfig;
        _cache = cache;
        _flurlClient = flurlClientFactory.Get(crmConfig.BaseUrl);
    }

    public async Task<string> GetToken(string? username = null, string? password = null)
    {
        if (string.IsNullOrWhiteSpace(username ?? _crmConfig.Username) ||
            string.IsNullOrWhiteSpace(password ?? _crmConfig.Password))
            throw new KeyCrmAuthenticationException();

        try
        {
            var loginEndpoint = "/auth/login";

            var result = await _flurlClient
                .Request(loginEndpoint)
                .PostJsonAsync(new
                {
                    username = username ?? _crmConfig.Username,
                    password = password ?? _crmConfig.Password
                });

            var token = await result.GetJsonAsync<KeyCrmLoginResponse>();

            return token.access_token;
        }
        catch (Exception ex)
        {
            _logger.LogWarning("KeyCRM login failed ({Type}, HTTP {Status}, cause {Cause})",
                ex.GetType().Name, (ex as FlurlHttpException)?.StatusCode,
                ex.InnerException?.GetType().Name ?? "none");
            throw;
        }
    }

    public async Task<List<Partner>> GetPartners(string? token)
    {
        token = string.IsNullOrWhiteSpace(token) ? await GetToken() : token;
        var cacheKey = "keycrm_partners:" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
        if (_cache.TryGetValue(cacheKey, out var partnersCached))
        {
            return (List<Partner>)partnersCached!;
        }


        try
        {
            var loginEndpoint = "/catalog/categories/tree?flat=true";

            var result = await _flurlClient
                .Request(loginEndpoint)
                .WithHeader("Authorization", $"Bearer {token}")
                .GetAsync();

            var partners = await result.GetJsonAsync<List<Partner>>();

            _cache.Set(cacheKey, partners, TimeSpan.FromMinutes(5));

            return partners;
        }
        catch (Exception ex)
        {
            _logger.LogWarning("KeyCRM request failed ({Type})", ex.GetType().Name);
            throw;
        }
    }

    public async Task<List<Product>> GetProducts(ProductsRequest request)
    {
        if (request.CategoryId <= 0 || request.From.Date > request.To.Date)
            throw new ArgumentException("Select a valid category and date range.");

        var crmToken = string.IsNullOrWhiteSpace(request.Token) ? await GetToken() : request.Token;
        // Analytics has its own short-lived credential, minted by the CRM profile API.
        // Never persist it or substitute the main CRM bearer token.
        var profileText = await _flurlClient.Request("/auth/profile")
            .WithOAuthBearerToken(crmToken).GetStringAsync();
        using var profile = JsonDocument.Parse(profileText);
        if (!profile.RootElement.TryGetProperty("analytics_jwt", out var jwt) ||
            string.IsNullOrWhiteSpace(jwt.GetString()))
            throw new KeyCrmUpstreamException("KeyCRM did not provide analytics access.");

        var products = new List<Product>();
        const int pageSize = 100;
        for (var offset = 0; ; offset += pageSize)
        {
            var query = KeyCrmAnalytics.CreateQuery(request, offset, pageSize);
            KeyCrmAnalytics.Page? page = null;
            // Cube-style analytics can ask the client to poll while a query is running.
            for (var attempt = 0; attempt < 8; attempt++)
            {
                var response = await _crmConfig.AnalyticsBaseUrl.AppendPathSegment("v1/load")
                    .SetQueryParam("query", JsonSerializer.Serialize(query))
                    .SetQueryParam("queryType", "multi")
                    .WithOAuthBearerToken(jwt.GetString()).GetStringAsync();
                page = KeyCrmAnalytics.ParsePage(response);
                if (page != null) break;
                await Task.Delay(250);
            }
            if (page == null)
                throw new KeyCrmUpstreamException("KeyCRM analytics is still preparing this report. Try again.");
            products.AddRange(page.Products);
            if (offset + page.Products.Count >= page.Total) break;
            if (page.Products.Count == 0)
                throw new KeyCrmUpstreamException("KeyCRM returned an incomplete report.");
        }
        return products;
    }

}

public class Product
{
    public int Id { get; set; }
    public string Title { get; set; }
    public decimal avg_price { get; set; }
    public decimal total_price { get; set; }
    public decimal total_purchase { get; set; }
    public decimal total_margin_amount { get; set; }
    public string sales_count { get; set; }
    public decimal SalesCount { get; set; }
}

public class ProductsRequest
{
    public DateTime From { get; set; }
    public DateTime To { get; set; }
    public int CategoryId { get; set; }
    public string? Token { get; set; }
}

public class Partner
{
    public int Id { get; set; }
    public string Name { get; set; }
}

public class KeyCrmLoginResponse
{
    public string access_token { get; set; }

    public string refresh_token { get; set; }

    public int expires_in { get; set; }
}