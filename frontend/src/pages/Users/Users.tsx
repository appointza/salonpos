import { useMemo } from "react";
import { CrudPage, type ModuleDef } from "@/components/CrudPage";
import { UsersRolesSubnav } from "@/components/UsersRolesSubnav";
import { roleByStoredValue, roleLabel } from "@/pages/Roles/default-roles";
import { permissionSummary } from "@/pages/Roles/permissions";
import { useCollection, type Row } from "@/store";
import { cleanEmail, cleanPassword } from "@/utils/credentials";

const DUMMY_PASSWORD = "Welcome1";

const title = "Users & Roles";
const description = "Assign workspace users to roles defined under Roles & permissions.";

const usersModule: ModuleDef = {
  key: "users",
  title: "Users & Roles",
  subtitle: "Access control across HQ and outlets.",
  idPrefix: "U-",
  fields: [
    { name: "name", label: "Name", table: true },
    { name: "email", label: "Email", table: true },
    { name: "phone", label: "Phone", table: true },
    { name: "password", label: "Password", type: "password" },
    { name: "role", label: "Role", type: "select", options: ["Owner", "Outlet Manager", "Stylist", "Receptionist", "Admin"], table: true, badge: true },
    { name: "outlet", label: "Outlet", type: "select", options: ["All"], table: true },
    { name: "permissions", label: "Permissions", table: true, form: false },
    { name: "lastLogin", label: "Last login", table: true },
    { name: "status", label: "Status", type: "select", options: ["Active", "Suspended"], table: true, badge: true },
  ],
};

export function Page() {
  const { rows: roles } = useCollection("roles", { refetchOnMount: true });
  const { rows: outlets } = useCollection("franchises", { refetchOnMount: true });
  const roleOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: { value: string; label: string }[] = [];
    for (const role of roles) {
      const name = String(role["name"] ?? "").trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      options.push({ value: name, label: `${name} · ${String(role["code"] ?? "")}` });
    }
    return options;
  }, [roles]);
  const outletOptions = outlets.map((o) => ({
    value: String(o["name"]),
    label: String(o["name"]),
  }));

  return (
    <div className="space-y-6">
      <UsersRolesSubnav />
      <CrudPage
        module={{
          ...usersModule,
          subtitle: "People who can sign in. Assign each user to an outlet and role.",
        }}
        selectOptions={(field) => {
          if (field.name === "role") return roleOptions;
          if (field.name === "outlet") return outletOptions.length ? outletOptions : undefined;
          return undefined;
        }}
        displayValue={(field, row) => {
          if (field.name === "role") return roleLabel(roles, row["role"]);
          if (field.name !== "permissions") return undefined;
          const role = roleByStoredValue(roles, row["role"]);
          return role ? permissionSummary(role) : String(row["permissions"] ?? "—");
        }}
        prepareNew={(row) => ({ ...row, password: DUMMY_PASSWORD })}
        prepareEdit={(row) => ({ ...row, password: "" })}
        validate={(row: Row, isNew) => {
          const phone = String(row["phone"] ?? "").replace(/\s+/g, "");
          const email = cleanEmail(String(row["email"] ?? ""));
          const password = cleanPassword(String(row["password"] ?? ""));
          if (!email && !phone) return "Enter an email or phone so this person can sign in";
          if (isNew && password.length < 6) return "Set a password of at least 6 characters";
          if (!isNew && password && password.length < 6) return "Password must be at least 6 characters";
          return null;
        }}
        prepareSave={(row) => {
          const role = roleByStoredValue(roles, row["role"]);
          return {
            ...row,
            name: String(row["name"] ?? "").trim(),
            phone: String(row["phone"] ?? "").replace(/\s+/g, ""),
            email: cleanEmail(String(row["email"] ?? "")),
            password: cleanPassword(String(row["password"] ?? "")),
            role: role ? String(role["name"] ?? row["role"] ?? "") : String(row["role"] ?? ""),
            permissions: role ? permissionSummary(role) : String(row["permissions"] ?? ""),
          };
        }}
      />
    </div>
  );
}
