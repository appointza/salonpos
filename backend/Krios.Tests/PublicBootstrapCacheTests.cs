using Krios.Services.Krios;
using Microsoft.Extensions.Caching.Memory;
using Xunit;

namespace Krios.Tests;

public class PublicBootstrapCacheTests
{
    [Fact]
    public void EvictForSlug_RemovesLocationAndDefaultKeys()
    {
        var cache = new MemoryCache(new MemoryCacheOptions());
        cache.Set("public-bootstrap:dazzler-unisex-beauty-salon:0", "all");
        cache.Set("public-bootstrap:dazzler-unisex-beauty-salon:4", "loc");

        PublicBootstrapCache.EvictForSlug(cache, "dazzler-unisex-beauty-salon", new[] { 4L });

        Assert.False(cache.TryGetValue("public-bootstrap:dazzler-unisex-beauty-salon:0", out _));
        Assert.False(cache.TryGetValue("public-bootstrap:dazzler-unisex-beauty-salon:4", out _));
    }
}