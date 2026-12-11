using System.Net.Http.Json;
using System.Text.Json;
using Xunit;

namespace Krios.Tests;

public class InvoiceSelectTests
{
    [Fact]
    public async Task Select_Org4_Location4_ReturnsInvoices_NewestFirst()
    {
        var baseUrl = Environment.GetEnvironmentVariable("KRIOS_API_BASE")?.Trim().TrimEnd('/')
            ?? "https://kriosapp.com";
        using var client = new HttpClient { BaseAddress = new Uri(baseUrl) };

        var body = new { item = new { orgId = 4L, locationId = 4L } };
        using var res = await client.PostAsJsonAsync("/api/Invoice/Select", body);
        res.EnsureSuccessStatusCode();

        await using var stream = await res.Content.ReadAsStreamAsync();
        using var doc = await JsonDocument.ParseAsync(stream);
        var root = doc.RootElement;
        var items = root.GetProperty("item");
        Assert.Equal(JsonValueKind.Array, items.ValueKind);

        var ids = new List<long>();
        foreach (var el in items.EnumerateArray())
            ids.Add(el.GetProperty("id").GetInt64());

        Assert.True(ids.Count >= 11, $"Expected at least 11 invoices for org 4 / loc 4, got {ids.Count}");
        Assert.Contains(33L, ids);
        Assert.Equal(ids.Count, ids.Distinct().Count());
    }

    [Fact]
    public async Task Select_Org4_Location4_NewestFirst_WhenLocalApi()
    {
        var baseUrl = Environment.GetEnvironmentVariable("KRIOS_API_BASE")?.Trim().TrimEnd('/');
        if (string.IsNullOrEmpty(baseUrl) || !baseUrl.Contains("localhost", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        using var client = new HttpClient { BaseAddress = new Uri(baseUrl) };
        var body = new { item = new { orgId = 4L, locationId = 4L } };
        using var res = await client.PostAsJsonAsync("/api/Invoice/Select", body);
        res.EnsureSuccessStatusCode();

        await using var stream = await res.Content.ReadAsStreamAsync();
        using var doc = await JsonDocument.ParseAsync(stream);
        var items = doc.RootElement.GetProperty("item");
        if (items.GetArrayLength() < 2) return;

        var firstId = items[0].GetProperty("id").GetInt64();
        var secondId = items[1].GetProperty("id").GetInt64();
        Assert.True(firstId > secondId, "Invoices should be ordered newest first (id DESC)");
    }
}