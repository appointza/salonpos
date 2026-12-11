using Microsoft.AspNetCore.Mvc.Filters;

namespace Krios.Utils
{
  public class TenantActionFilter : IAsyncActionFilter
  {
    private readonly TenantScope _tenant;

    public TenantActionFilter(TenantScope tenant)
    {
      _tenant = tenant;
    }

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
      foreach (var arg in context.ActionArguments.Values)
        _tenant.ApplyToRequest(arg);

      var executed = await next();

      if (executed.Result is Microsoft.AspNetCore.Mvc.ObjectResult { Value: Models.ActionRes<Models.Krios.Organization> orgRes }
        && orgRes.item != null)
      {
        TenantScope.StripOrganizationSecrets(orgRes.item);
      }

      if (executed.Result is Microsoft.AspNetCore.Mvc.ObjectResult { Value: Models.ActionRes<System.Collections.Generic.List<Models.Krios.Organization>> orgList }
        && orgList.item != null)
      {
        foreach (var o in orgList.item)
          TenantScope.StripOrganizationSecrets(o);
      }
    }
  }
}