namespace Krios.Models.Krios
{
    public class UserLoginReq
    {
        public string email { get; set; } = "";
        public string phone { get; set; } = "";
        public string password { get; set; } = "";
    }

    public class UserLoginRes
    {
        public long userId { get; set; }
        public string email { get; set; } = "";
        public string name { get; set; } = "";
        public string role { get; set; } = "";
        /** Named workspace role (Owner, Receptionist). Login `role` stays the code. */
        public string roleName { get; set; } = "";
        /** Comma-separated screen paths, or "all". */
        public string viewPaths { get; set; } = "";
        public string editPaths { get; set; } = "";
        public long organizationId { get; set; }
        public long orgId { get; set; }
        public long locationId { get; set; }
        public string organizationName { get; set; } = "";
        public string organizationSlug { get; set; } = "";
        public bool mustChangePassword { get; set; }
        public string language { get; set; } = "en";
        public string access_token { get; set; } = "";
        public string refresh_token { get; set; } = "";
    }

    public class UserChangePasswordReq
    {
        public string email { get; set; } = "";
        public string currentPassword { get; set; } = "";
        public string newPassword { get; set; } = "";
    }

    public class UserProfileUpdateReq
    {
        public long userId { get; set; }
        public string currentPassword { get; set; } = "";
        public string newEmail { get; set; } = "";
        public string newPassword { get; set; } = "";
        public string newName { get; set; } = "";
    }
}
