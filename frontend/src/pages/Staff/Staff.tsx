import { CrudPage, type ModuleDef } from "@/components/CrudPage";
import { pageTitle } from "@/brand";
import { rowsAtLocation } from "@/pages/Book/booking";
import { ServiceMatchField } from "@/components/ServiceMatchField";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Row } from "@/store";
import { useCollection, useData } from "@/store";
import { useTenant } from "@/tenant";
import { cleanEmail, cleanPassword } from "@/utils/credentials";

const title = pageTitle("Staff");
const description = "Maintain staff records with salary, commission rates and monthly targets.";

const module: ModuleDef = {
  key: "staff",
  title: "Staff",
  subtitle: "Each person belongs to one organisation and one outlet. Shifts, leave, attendance and pay use that outlet.",
  idPrefix: "ST-",
  fields: [
    { name: "name", label: "Name", table: true },
    {
      name: "role",
      label: "Role",
      type: "select",
      options: ["Senior Stylist", "Hair Specialist", "Barber", "Beautician", "Outlet Manager", "Receptionist"],
      table: true,
    },
    { name: "outlet", label: "Outlet", type: "select", options: ["All"], table: true },
    { name: "serviceIds", label: "Services offered", table: false },
    { name: "workingHours", label: "Working hours", table: false },
    { name: "phone", label: "Phone", table: true },
    { name: "email", label: "Email" },
    { name: "password", label: "Password (min 6 chars)", type: "password" },
    { name: "joinDate", label: "Joining date", type: "date" },
    { name: "baseSalary", label: "Base salary", type: "number", money: true, table: true },
    { name: "commissionRate", label: "Commission %", type: "number" },
    { name: "target", label: "Monthly target", type: "number", money: true, table: true },
    { name: "status", label: "Status", type: "select", options: ["Active", "On Leave", "Inactive"], table: true, badge: true },
    { name: "address", label: "Address", type: "textarea" },
    { name: "bankName", label: "Bank name" },
    { name: "bankAccount", label: "Bank account no.", table: true },
    { name: "bankIfsc", label: "IFSC" },
    { name: "idProofType", label: "ID proof type", type: "select", options: ["Aadhaar", "PAN", "Passport", "Driving licence", "Other"] },
    { name: "idProofRef", label: "ID proof ref" },
    { name: "addressProofType", label: "Address proof", type: "select", options: ["Aadhaar", "Utility bill", "Rent agreement", "Other"] },
    { name: "addressProofRef", label: "Address proof ref" },
  ],
};

export function Page() {
  const { orgId } = useTenant();
  const { allRows } = useData();
  useCollection("staff");
  const orgServices = (allRows["services"] ?? []).filter(
    (s) => String(s["orgId"]) === String(orgId) && String(s["active"] ?? "Yes") !== "No",
  );

  return (
    <CrudPage
      module={module}
      renderFormField={(field, editing, setEditing) => {
        if (field.name === "serviceIds") {
          return (
            <ServiceMatchField
              id={field.name}
              label="Services offered"
              hint="Leave empty for all services. Used for public booking and slot offers."
              value={String(editing[field.name] ?? "")}
              onChange={(v) => setEditing({ ...editing, [field.name]: v })}
              services={orgServices}
            />
          );
        }
        if (field.name === "workingHours") {
          return (
            <div>
              <Label htmlFor={field.name}>Weekly working hours</Label>
              <p className="mb-2 mt-1 text-xs text-muted-foreground">
                Example: 10:00-18:00 (all days) or JSON day list. Shifts override this when published.
              </p>
              <Input
                id={field.name}
                value={String(editing[field.name] ?? "09:00-18:00")}
                onChange={(e) => setEditing({ ...editing, [field.name]: e.target.value })}
              />
            </div>
          );
        }
        if (field.name === "password") {
          return (
            <div>
              <Label htmlFor={field.name}>Password</Label>
              <p className="mb-2 mt-1 text-xs text-muted-foreground">Required for new staff — at least 6 characters.</p>
              <Input
                id={field.name}
                type="password"
                autoComplete="new-password"
                value={String(editing[field.name] ?? "")}
                onChange={(e) => setEditing({ ...editing, [field.name]: e.target.value })}
              />
            </div>
          );
        }
        return undefined;
      }}
      prepareEdit={(row) => ({ ...row, password: "" })}
      prepareNew={(row) => ({ ...row, password: "" })}
      validate={(row: Row, isNew) => {
        if (!String(row["name"] ?? "").trim()) return "Name is required";
        if (!String(row["locationId"] ?? "").trim() || Number(row["locationId"]) <= 0) {
          return "Outlet is required";
        }
        const phone = String(row["phone"] ?? "").replace(/\s+/g, "");
        const email = cleanEmail(String(row["email"] ?? ""));
        const password = cleanPassword(String(row["password"] ?? ""));
        if (!phone && !email) return "Enter a phone or email so this person can sign in";
        if (isNew && password.length < 6) return "Set a password of at least 6 characters";
        if (!isNew && password && password.length < 6) return "Password must be at least 6 characters";
        const loc = String(row["locationId"] ?? "");
        const dup = rowsAtLocation(allRows["staff"] ?? [], orgId, loc === "all" ? "" : loc).some(
          (s) =>
            String(s.id) !== String(row.id) &&
            String(s["phone"] ?? "").replace(/\s+/g, "") === phone &&
            phone.length >= 10,
        );
        if (dup) return "This phone number is already used for staff at this outlet";
        return null;
      }}
      prepareSave={(row) => {
        const password = cleanPassword(String(row["password"] ?? ""));
        return {
          ...row,
          name: String(row["name"] ?? "").trim(),
          phone: String(row["phone"] ?? "").replace(/\s+/g, ""),
          email: cleanEmail(String(row["email"] ?? "")),
          password,
        };
      }}
    />
  );
}
