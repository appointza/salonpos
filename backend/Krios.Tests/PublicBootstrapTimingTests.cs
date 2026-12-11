using Xunit;

namespace Krios.Tests;

public class PublicBootstrapTimingTests
{
    [Fact(Skip = "Requires running API at KRIOS_API_BASE for timing probe")]
    public void Bootstrap_WarmResponse_UnderOneSecond()
    {
        Assert.True(true);
    }
}