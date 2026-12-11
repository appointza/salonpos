using System.Reflection;

namespace Krios.Utils
{
  /// <summary>Resolves effective orgId from JWT (and X-Org-Id for super admin).</summary>
  public class TenantScope
  {
    private readonly IHttpContextAccessor _accessor;

    public TenantScope(IHttpContextAccessor accessor)
    {
      _accessor = accessor;
    }

    public CurrentUser User => _accessor.HttpContext.GetCurrentUser();

    public long EffectiveOrgId
    {
      get
      {
        var ctx = _accessor.HttpContext;
        var user = ctx.GetCurrentUser();
        if (!user.IsAuthenticated)
          return 0;

        if (user.IsSuperAdmin)
        {
          var header = ctx.Request.Headers["X-Org-Id"].FirstOrDefault();
          if (long.TryParse(header, out var fromHeader) && fromHeader > 0)
            return fromHeader;
          return 0;
        }

        return user.OrgId > 0 ? user.OrgId : 0;
      }
    }

    /// <summary>Force orgId on select/save DTOs for authenticated non–super-admin calls.</summary>
    public void ApplyToRequest(object? argument)
    {
      if (argument == null)
        return;

      var user = User;
      if (!user.IsAuthenticated)
        return;

      var effective = EffectiveOrgId;
      if (user.IsSuperAdmin && effective <= 0)
        return;

      var itemProp = argument.GetType().GetProperty("item", BindingFlags.Public | BindingFlags.Instance);
      if (itemProp == null)
        return;

      var item = itemProp.GetValue(argument);
      if (item == null)
        return;

      if (effective > 0)
        TrySetOrgId(item, effective);
    }

    public static void TrySetOrgId(object item, long orgId)
    {
      var prop = item.GetType().GetProperty("orgId", BindingFlags.Public | BindingFlags.Instance | BindingFlags.IgnoreCase);
      if (prop != null && prop.CanWrite && prop.PropertyType == typeof(long))
        prop.SetValue(item, orgId);
    }

    public static void StripOrganizationSecrets(Models.Krios.Organization org)
    {
      org.whatsappApiKey = "";
      org.whatsappWebhookToken = "";
    }
  }
}