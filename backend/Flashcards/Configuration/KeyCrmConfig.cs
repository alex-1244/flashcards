namespace Flashcards.Configuration;

public class KeyCrmConfig
{
    public string AnalyticsBaseUrl { get; set; } = "https://analytics.keycrm.app";

    public string BaseUrl { get; set; }
    public string Username { get; set; }
    public string Password { get; set; }
}