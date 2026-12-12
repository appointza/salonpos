import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Search, UserCheck, Plus, Minus, Trash2, Receipt, Send, X, CalendarCheck, CreditCard, Printer } from "lucide-react";
import { toast } from "sonner";
import { ServiceThumb } from "@/components/ServiceThumb";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCollection, useData, type Row } from "@/store";
import { useTenant } from "@/tenant";
import { findCustomerByPhoneInOrg, normalizePhone } from "@/pages/Customers/customer-lookup";
import { isValidPhone } from "@/pages/Customers/customer-store";
import { rowToEntity, toRow } from "@/entity-row";
import type { CustomerPosLookupRes, CustomerRes } from "@/model/customers";
import { customerService, mergePosLookup } from "@/services/customer.service";
import { getOrgLoyaltyBalance } from "@/pages/Loyalty/loyalty-service";
import { useWhatsAppSender } from "@/pages/Campaigns/whatsapp";
import { usePostSale, useSaleQuote, type BillLine } from "@/pages/Pos/sale";
import type { RewardRefs } from "@/pages/Loyalty/rewards/reward-quote";
import { describePendingReward } from "@/pages/Loyalty/rewards/pending-reward-label";
import { getCustomerRewardOptions, rewardCustomerIds } from "@/pages/Loyalty/rewards/reward-quote";
import { resolveCustomerRow, resolveAppointmentServiceRows } from "@/pages/Appointments/appointment-resolve";
import { includedVisitProgress } from "@/pages/Memberships/membership";
import { useStockService } from "@/pages/Inventory/stock";
import { recipesForService } from "@/pages/Services/service-recipe";
import { staffIdFromName } from "@/pages/Attendance/hr";
import { PosCouponInput } from "@/components/PosCouponInput";
import { hydrateScratchPrize, hydrateWheelPrize, resolvePrizeService, type PrizeClaim } from "@/pages/PrizeWheel/prize-discount";
import { formatPrizeValue, prizeTypeLabel } from "@/pages/PrizeWheel/prize-help";
import { useT } from "@/i18n/LanguageContext";
import { invoiceDisplayId, itemGstRate, useBillSettings } from "@/pages/Settings/bill-settings";
import { formatBillDate, printSalonBill, type PrintBillInput } from "@/pages/Bill/print-bill";
import { rowsAtLocation } from "@/pages/Book/booking";

const money = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function billLinesFromAppointment(prefill: Row, catalog: Row[], staffRows: Row[], defaultGst = 18): BillLine[] {
  const lines = resolveAppointmentServiceRows(prefill, catalog);
  const staffName = String(prefill["staff"] ?? "");
  const staffId = String(prefill["staffId"] || staffIdFromName(staffRows, staffName) || "");
  return lines.map((s) => ({
    id: String(s.id),
    kind: "service" as const,
    name: String(s["name"]),
    price: Number(s["price"] ?? 0),
    gstRate: itemGstRate(s, defaultGst),
    qty: 1,
    commission: Number(s["commission"] ?? 10),
    staff: staffName,
    staffId,
  }));
}

function phoneFromAppointment(prefill: Row | null, customers: Row[]) {
  if (!prefill) return "";
  const fromCustomer = resolveCustomerRow(prefill, customers);
  const fromRow = normalizePhone(String(fromCustomer?.["phone"] ?? ""));
  if (fromRow.length >= 10) return fromRow;
  const notes = `${prefill["notes"] ?? ""} ${prefill["customer"] ?? ""}`;
  const digits = notes.replace(/\D/g, "");
  const last10 = digits.slice(-10);
  return last10.length === 10 ? last10 : "";
}

export function PosTerminal({ prefill, onBilled }: { prefill?: Row | null; onBilled?: () => void }) {
  const { org, location, locationId, scopeLabel } = useTenant();
  const { allRows, applyCache } = useData();
  const { rows: customers } = useCollection("customers", { autoload: false });
  const { rows: services } = useCollection("services");
  const { rows: products } = useCollection("inventory");
  const { rows: staff } = useCollection("staff", { autoload: false });
  useCollection("wheelSegments");
  useCollection("scratchPrizes");
  useCollection("vouchers");
  useCollection("coupons");
  useCollection("wheelSpins");
  useCollection("scratchPlays");
  const postSale = usePostSale();
  const stock = useStockService();
  const { send, isConfigured } = useWhatsAppSender();
  const t = useT();
  const { settings: billSettings } = useBillSettings();

  const [phone, setPhone] = useState("");
  const [lookupStatus, setLookupStatus] = useState<"idle" | "loading" | "found" | "missing">("idle");
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerWhatsapp, setNewCustomerWhatsapp] = useState(false);
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [pointsSummary, setPointsSummary] = useState<{
    before: number;
    earned: number;
    redeemed: number;
    after: number;
  } | null>(null);
  const orgCustomers = (allRows["customers"] ?? []).filter((c) => String(c["orgId"]) === String(org.orgId));
  const orgServices = (allRows["services"] ?? []).filter((s) => String(s["orgId"]) === String(org.orgId));
  const catalog = orgServices.length ? orgServices : services;
  const prefillCustomer = prefill ? resolveCustomerRow(prefill, orgCustomers.length ? orgCustomers : customers) : null;
  const prefillStaffId = prefill
    ? String(prefill["staffId"] || staffIdFromName(staff, String(prefill["staff"] ?? "")) || "")
    : "";
  const [customer, setCustomer] = useState<Row | null>(prefillCustomer ?? null);
  const [stylist, setStylist] = useState(prefillStaffId);
  const [serviceQuery, setServiceQuery] = useState("");
  const [tab, setTab] = useState<"services" | "products">("services");
  const [cart, setCart] = useState<BillLine[]>(() =>
    prefill ? billLinesFromAppointment(prefill, catalog, staff, billSettings.defaultGstRate) : [],
  );
  const [discount, setDiscount] = useState(0);
  const [redeem, setRedeem] = useState(0);
  const [rewards, setRewards] = useState<RewardRefs>({});
  const [couponCodes, setCouponCodes] = useState<string[]>([]);
  const [payment, setPayment] = useState("UPI");
  const [splitCash, setSplitCash] = useState(0);
  const [splitUpi, setSplitUpi] = useState(0);
  const [bill, setBill] = useState<Row | null>(null);
  const [posting, setPosting] = useState(false);
  const postingRef = useRef(false);
  const saleRequestIdRef = useRef("");
  const lastPrintRef = useRef<PrintBillInput | null>(null);
  const [waOpen, setWaOpen] = useState(false);
  const [waNumber, setWaNumber] = useState("");

  function applyLookup(res: CustomerPosLookupRes) {
    if (res.errorMessage || !res.customer) return false;
    applyCache((prev) => mergePosLookup(prev, res));
    setCustomer(toRow(res.customer as unknown as Record<string, unknown>));
    setPhone(String(res.customer.phone ?? ""));
    setLookupStatus("found");
    return true;
  }

  useEffect(() => {
    if (!prefill) return;
    const oid = Number(org.orgId);
    if (!oid) return;
    const customerId = Number(prefill["customerId"] ?? 0);
    const cached = resolveCustomerRow(prefill, orgCustomers.length ? orgCustomers : customers);
    const phoneHint = phoneFromAppointment(prefill, orgCustomers.length ? orgCustomers : customers);
    if (cached && !customerId && phoneHint.length < 10) {
      setCustomer(cached);
      setPhone(String(cached["phone"] ?? ""));
    }
    if (customerId <= 0 && phoneHint.length < 10) return;
    let cancelled = false;
    setLookupStatus("loading");
    void customerService
      .lookupAtPos({
        orgId: oid,
        locationId: locationId === "all" ? Number(prefill["locationId"] ?? 0) || 0 : Number(locationId) || 0,
        customerId: customerId > 0 ? customerId : 0,
        phone: phoneHint,
      })
      .then((res) => {
        if (cancelled) return;
        if (!applyLookup(res)) {
          if (cached) {
            setCustomer(cached);
            setPhone(String(cached["phone"] ?? phoneHint));
            setLookupStatus("found");
            return;
          }
          setLookupStatus("missing");
        }
      })
      .catch(() => {
        if (cancelled) return;
        if (cached) {
          setCustomer(cached);
          setPhone(String(cached["phone"] ?? phoneHint));
          setLookupStatus("found");
        } else setLookupStatus("missing");
      });
    return () => {
      cancelled = true;
    };
  }, [prefill, org.orgId, locationId]);

  useEffect(() => {
    if (!prefill || cart.length > 0) return;
    const next = billLinesFromAppointment(prefill, catalog, staff, billSettings.defaultGstRate);
    if (!next.length) return;
    setCart(next);
  }, [prefill, catalog, staff, cart.length]);

  useEffect(() => {
    if (prefill) return;
    if (customer) return;
    const digits = normalizePhone(phone);
    if (!isValidPhone(phone)) {
      setLookupStatus("idle");
      return;
    }
    const oid = Number(org.orgId);
    if (!oid) return;
    let cancelled = false;
    setLookupStatus("loading");
    void customerService
      .lookupAtPos({
        orgId: oid,
        locationId: locationId === "all" ? 0 : Number(locationId) || 0,
        phone: digits,
      })
      .then(async (res) => {
        if (cancelled) return;
        let hit = res;
        if (hit.errorMessage || !hit.customer) {
          hit = await customerService.lookupAtPos({
            orgId: oid,
            locationId: 0,
            phone: digits,
          });
        }
        if (cancelled) return;
        if (hit.errorMessage || !hit.customer) {
          setLookupStatus("missing");
          return;
        }
        applyCache((prev) => mergePosLookup(prev, hit));
        setCustomer(toRow(hit.customer as unknown as Record<string, unknown>));
        setPhone(String(hit.customer.phone ?? digits));
        setLookupStatus("found");
      })
      .catch(() => {
        if (!cancelled) setLookupStatus("missing");
      });
    return () => {
      cancelled = true;
    };
  }, [phone, customer, org.orgId, locationId, applyCache]);

  const catalogue = useMemo(() => {
    const q = serviceQuery.trim().toLowerCase();
    const servicePool =
      locationId === "all"
        ? orgServices.length
          ? orgServices
          : services
        : rowsAtLocation(orgServices.length ? orgServices : services, org.orgId, locationId);
  const productPool =
      locationId === "all" ? products : rowsAtLocation(products, org.orgId, locationId);
    if (tab === "services") {
      return servicePool
        .filter((s) => String(s["active"] ?? "Yes") !== "No")
        .filter((s) => !q || `${s["name"]} ${s["category"]}`.toLowerCase().includes(q));
    }
    return productPool.filter((p) => !q || `${p["name"]} ${p["brand"]}`.toLowerCase().includes(q));
  }, [services, products, serviceQuery, tab, locationId, org.orgId, orgServices]);

  const { quote, loading: quoteLoading } = useSaleQuote(
    {
      customer,
      lines: cart,
      discount,
      pointsRedeemed: redeem,
      rewards,
      couponCodes,
      paymentMethod: payment,
      staffId: stylist,
    },
    allRows,
    { orgId: org.orgId, locationId },
  );

  useEffect(() => {
    if (!customer || couponCodes.length === 0) return;
    const effLoc = locationId === "all" ? (customer["locationId"] ?? "") : locationId;
    const stillValid = couponCodes.filter((code) => {
      try {
        const status = validateCouponCodeAtPos({
          db: allRows,
          customer,
          lines: cart,
          orgId: org.orgId,
          locationId: effLoc,
          paymentMethod: payment,
          otherDiscount: discount,
          membershipDiscount: quote.membershipDiscount,
          staffId: stylist,
          code,
          alreadyAppliedCodes: couponCodes.filter((c) => c !== code),
          at: new Date(),
        });
        return status.ok;
      } catch {
        return true;
      }
    });
    if (stillValid.length !== couponCodes.length) {
      setCouponCodes(stillValid);
      toast.message("Coupon removed — cart or payment no longer qualifies");
    }
  }, [cart, discount, payment, stylist, customer, allRows, org.orgId, locationId, quote.membershipDiscount, couponCodes.join("|")]);
  const rewardOptions = useMemo(
    () =>
      customer
        ? getCustomerRewardOptions(allRows, String(customer.id), rewardCustomerIds(allRows, customer))
        : { wheelSpins: [], scratchPlays: [], offers: [], partners: [] },
    [customer, allRows],
  );
  const selectedPrize =
    (rewards.wheelSpinId
      ? rewardOptions.wheelSpins.find((s) => String(s.id) === rewards.wheelSpinId)
      : undefined) ??
    (rewards.scratchPlayId
      ? rewardOptions.scratchPlays.find((s) => String(s.id) === rewards.scratchPlayId)
      : undefined);
  const selectedClaim: PrizeClaim | null = selectedPrize
    ? rewards.wheelSpinId
      ? hydrateWheelPrize(allRows, selectedPrize)
      : hydrateScratchPrize(allRows, selectedPrize)
    : null;
  const selectedFreeService =
    selectedClaim?.prizeType === "Free service" || selectedClaim?.prizeType === "Free item";
  const membership = quote.membership;
  const membershipPlan = quote.plan;
  const membershipBenefit = quote.benefit;
  const membershipDiscount = quote.membershipDiscount;
  const loyalty = quote.rule;
  const visitProgress = membership
    ? includedVisitProgress(membership, allRows["membershipPlans"] ?? [], allRows["membershipUsage"] ?? [])
    : null;

  function addLine(item: Row, kind: "service" | "product") {
    const id = String(item.id);
    if (kind === "product" && stock.remaining(id) <= 0) return void toast.error("Out of stock");
    const inCart = cart.find((l) => l.id === id)?.qty ?? 0;
    if (kind === "product" && inCart + 1 > stock.remaining(id)) {
      const have = stock.remaining(id);
      return void toast.error(`Only ${have} units available. You cannot sell ${inCart + 1} units.`);
    }
    const person = staff.find((s) => String(s.id) === stylist);
    const rate = Number(person?.["commissionRate"] ?? item["commission"] ?? (kind === "product" ? 5 : 10));
    setCart((prev) => {
      const found = prev.find((l) => l.id === id);
      if (found) return prev.map((l) => (l.id === id ? { ...l, qty: l.qty + 1 } : l));
      return [
        ...prev,
        {
          id,
          kind,
          name: String(item["name"] ?? "Item"),
          price: Number(kind === "service" ? (item["price"] ?? 0) : (item["sellPrice"] ?? 0)),
          gstRate: itemGstRate(item, billSettings.defaultGstRate),
          qty: 1,
          commission: rate,
          staff: String(person?.["name"] ?? ""),
          staffId: stylist,
        },
      ];
    });
  }

  function claimPrizeOnBill(prize: PrizeClaim) {
    if (prize.prizeType === "No prize") {
      toast.message("This slice is not a gift");
      return;
    }
    if (prize.prizeType === "Bonus points") {
      toast.message("Bonus points were already added when they spun. Nothing to take off this bill.");
      return;
    }
    if (prize.prizeType === "Partner offer") {
      toast.message(`Partner gift: ${prize.label}. This does not change the salon bill.`);
      return;
    }
    const service = resolvePrizeService(prize, services);
    if (prize.prizeType === "Free service" || prize.prizeType === "Free item") {
      if (!service) {
        toast.message("This prize has no service id. Open Prize wheel, pick the service, and save again.");
        return;
      }
      if (cart.some((l) => l.id === String(service.id))) return;
      addLine(service, "service");
      return;
    }
    if ((prize.prizeType === "Percentage discount" || prize.prizeType === "Flat discount") && service) {
      if (!cart.some((l) => l.id === String(service.id))) addLine(service, "service");
    }
  }

  const effLocationId = locationId === "all" ? "" : String(locationId);
  const availablePts = customer
    ? getOrgLoyaltyBalance(allRows, org.orgId, String(customer["phone"] ?? phone))
    : 0;
  const pointsRedeemed = Math.max(
    0,
    Math.min(
      redeem,
      availablePts,
      loyalty.rupeesPerPoint > 0
        ? Math.floor(
            Math.max(
              quote.subtotal - discount - membershipDiscount - quote.rewardDiscount - quote.couponDiscount,
              0,
            ) / loyalty.rupeesPerPoint,
          )
        : 0,
    ),
  );
  const projectedPts = Math.max(0, availablePts - pointsRedeemed + quote.pointsToEarn);
  const pointsValue = quote.loyaltyValue;
  const maxRedeem =
    loyalty.rupeesPerPoint > 0
      ? Math.min(
          availablePts,
          Math.floor(
            Math.max(
              quote.subtotal - discount - membershipDiscount - quote.rewardDiscount - quote.couponDiscount,
              0,
            ) / loyalty.rupeesPerPoint,
          ),
        )
      : 0;
  const totals = {
    subtotal: quote.subtotal,
    tax: quote.tax,
    total: quote.total,
  };

  function partnerGiftReceiptLine() {
    if (!rewards.partnerCouponId) return "";
    const pc = (allRows["partnerCoupons"] ?? []).find((c) => String(c.id) === rewards.partnerCouponId);
    if (!pc) return "";
    return `Partner gift to hand over: ${String(pc["offer"] ?? "Gift")} · Code ${String(pc["couponCode"] ?? pc.id)}`;
  }

  function receiptText(inv: Row) {
    const lines = cart.map((l) => `• ${l.name} x${l.qty} — ${money(l.price * l.qty)}`).join("\n");
  const partnerLine = partnerGiftReceiptLine();
    return [
      billSettings.legalName ? `*${billSettings.legalName}* — ${location?.name ?? scopeLabel}` : location?.name ?? scopeLabel,
      billSettings.tagline || "",
      billSettings.gstin ? `GSTIN ${billSettings.gstin}` : "",
      billSettings.address || "",
      billSettings.landmark || "",
      [billSettings.city, billSettings.pincode].filter(Boolean).join("-"),
      `Receipt ${invoiceDisplayId(inv.id, billSettings.invoicePrefix)}`,
      "",
      lines,
      "",
      `Subtotal: ${money(totals.subtotal)}`,
      discount ? `Discount: -${money(discount)}` : "",
      membershipDiscount ? `Membership benefit: -${money(membershipDiscount)}` : "",
      ...(quote.couponLines ?? []).map((l) => `Coupon ${l.code}: -${money(l.amount)}`),
      ...quote.rewardLines.map((l) => `${l.label}: -${money(l.amount)}`),
      pointsRedeemed ? `Points redeemed: ${pointsRedeemed} pts (−${money(pointsValue)})` : "",
      partnerLine,
      `GST: ${money(totals.tax)}`,
      `*Total: ${money(totals.total)}*`,
      `Paid via ${payment}`,
      "",
      billSettings.footer || "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  async function createCustomer() {
    if (locationId === "all") return void toast.error("Select an outlet in the header before creating a customer");
    if (!isValidPhone(phone)) return void toast.error("Enter a valid 10-digit mobile number");
    const name = newCustomerName.trim();
    if (!name) return void toast.error("Enter customer name");

    const existing = findCustomerByPhoneInOrg(allRows["customers"] ?? [], phone, org.orgId, effLocationId, location?.name);
    if (existing) {
      setCustomer(existing);
      setPhone(String(existing["phone"] ?? phone));
      toast.info("Customer already exists — selected. Add the service they took.");
      return;
    }

    setCreatingCustomer(true);
    try {
      const payload = rowToEntity({
        id: "0",
        orgId: org.orgId,
        locationId: effLocationId,
        name,
        phone: normalizePhone(phone),
        isWhatsapp: newCustomerWhatsapp ? "Yes" : "No",
        tier: "Bronze",
        points: 0,
        walletBalance: 0,
        membershipId: "",
        outlet: location?.name ?? scopeLabel,
        lastVisit: "",
        totalVisits: 0,
        stampsCurrent: 0,
      });
      const saved = await customerService.save(payload as CustomerRes);
      const row = toRow(saved as unknown as Record<string, unknown>);
      applyCache((prev) => ({ ...prev, customers: [row, ...(prev["customers"] ?? [])] }));
      setCustomer(row);
      setPhone(String(row["phone"] ?? phone));
      setNewCustomerName("");
      setNewCustomerWhatsapp(false);
      toast.success("Customer created", { description: `${name} · ${row.id}` });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create customer");
    } finally {
      setCreatingCustomer(false);
    }
  }

  async function generateBill() {
    if (postingRef.current) return;
    if (!customer) return void toast.error("Select a customer first");
    if (cart.length === 0) return void toast.error("Add at least one service or product");
    let paymentLabel = payment;
    if (payment === "Split") {
      const sum = splitCash + splitUpi;
      if (Math.abs(sum - totals.total) > 1) {
        return void toast.error(`Split amounts must equal ${money(totals.total)} (currently ${money(sum)})`);
      }
      paymentLabel = `Split|Cash:${splitCash}|UPI:${splitUpi}`;
    }
    postingRef.current = true;
    setPosting(true);
    if (!saleRequestIdRef.current) {
      saleRequestIdRef.current =
        typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `sale-${Date.now()}`;
    }
    const person = staff.find((s) => String(s.id) === stylist);
    try {
      const result = await postSale({
        customer,
        clientRequestId: saleRequestIdRef.current,
        lines: cart.map((l) => ({
          ...l,
          staffId: l.staffId || stylist,
          staff: String(person?.["name"] ?? l.staff),
        })),
        discount,
        pointsRedeemed,
        payment: paymentLabel,
        rewards,
        couponCodes,
        ...(prefill ? { appointmentId: String(prefill.id) } : {}),
      });
      if (result.error || !result.invoice) return void toast.error(result.error ?? "Checkout blocked");
      const { invoice, earned, pointsAfter } = result;
      const partnerLine = partnerGiftReceiptLine();
      const payload: PrintBillInput = {
        settings: billSettings,
        salonName: org.name,
        logo: org.logo,
        billNo: invoiceDisplayId(invoice.id, billSettings.invoicePrefix),
        date: formatBillDate(String(invoice["date"] ?? "")),
        lines: cart.map((l) => {
          const exclusive = l.price * l.qty;
          const share = exclusive / Math.max(1, quote.subtotal);
          return { name: l.name, qty: l.qty, gstRate: l.gstRate, amount: share * quote.total };
        }),
        payment,
        cashReceived: quote.total,
        footerNotes: partnerLine ? [partnerLine] : undefined,
      };
      lastPrintRef.current = payload;
      onBilled?.();
      setBill(invoice);
      setWaNumber(normalizePhone(String(customer["phone"] ?? phone)));
      setPointsSummary({
        before: Math.max(0, pointsAfter - earned + pointsRedeemed),
        earned,
        redeemed: pointsRedeemed,
        after: pointsAfter,
      });
      saleRequestIdRef.current = "";
      toast.success("Bill generated", {
        description: `${payload.billNo} · ${money(totals.total)} · +${earned} pts. Use Print when ready.`,
      });
    } finally {
      postingRef.current = false;
      setPosting(false);
    }
  }

  function sendWhatsApp() {
    if (!bill) return;
    send({
      to: waNumber,
      recipient: String(customer?.["name"] ?? ""),
      body: receiptText(bill),
      kind: "Receipt",
      reference: String(bill.id),
    });
    setWaOpen(false);
    toast.success(isConfigured ? "Receipt sent on WhatsApp" : "Receipt queued — configure Meta API in Settings", {
      description: waNumber,
    });
  }

  function newSale() {
    lastPrintRef.current = null;
    setBill(null);
    setCart([]);
    setCustomer(null);
    setLookupStatus("idle");
    setPhone("");
    setNewCustomerName("");
    setPointsSummary(null);
    setDiscount(0);
    setRedeem(0);
    setRewards({});
    setCouponCodes([]);
  }

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-6">
        <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <Label className="mb-2 block text-xs tracking-wide uppercase">{t("1 · Find customer by phone")}</Label>
          {prefill && lookupStatus === "loading" && !customer ? (
            <p className="rounded-lg border border-border p-3 text-sm text-muted-foreground">
              Loading customer, membership and offers for this appointment…
            </p>
          ) : customer ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3">
              <div className="flex items-center gap-3">
                <UserCheck className="size-5 text-primary" />
                <div>
                  <p className="font-medium">
                    {String(customer["name"])}{" "}
                    <span className="font-mono text-xs font-normal text-muted-foreground">{String(customer.id)}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {String(customer["phone"])} · {String(customer["tier"] ?? "—")}
                    {membership ? ` · ${String(membershipPlan?.["name"] ?? membership["plan"])} member` : ""}
                  </p>
                  <div className="mt-2 grid gap-1 rounded-md border border-border/60 bg-background/80 p-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Points</span>
                      <span className="font-medium tabular-nums">{availablePts.toLocaleString("en-IN")} pts</span>
                    </div>
                    {availablePts > 0 ? (
                      <p className="text-[11px] text-muted-foreground">
                        Worth {money(availablePts * (loyalty.rupeesPerPoint || 0))} at 1 pt = ₹{loyalty.rupeesPerPoint || 0}.
                        Same organisation wallet as Claim points.
                      </p>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">No points to claim for this guest.</p>
                    )}
                    {availablePts > 0 ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          type="button"
                          size="sm"
                          disabled={maxRedeem <= 0}
                          onClick={() => {
                            if (cart.length === 0) {
                              toast.error("Add a service or product first, then claim previous points");
                              return;
                            }
                            if (maxRedeem <= 0) {
                              toast.error(
                                loyalty.rupeesPerPoint <= 0
                                  ? "Set ₹ value of 1 point in Settings → Loyalty points"
                                  : "This bill total is already covered — nothing left for points",
                              );
                              return;
                            }
                            setRedeem(maxRedeem);
                            toast.success(`Claiming ${maxRedeem.toLocaleString("en-IN")} points`, {
                              description: `−${money(maxRedeem * loyalty.rupeesPerPoint)} off this bill`,
                            });
                          }}
                        >
                          Claim previous points
                        </Button>
                        {redeem > 0 ? (
                          <Button type="button" size="sm" variant="ghost" onClick={() => setRedeem(0)}>
                            Don&apos;t use points
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                    {pointsRedeemed > 0 ? (
                      <div className="flex justify-between gap-2 text-amber-700 dark:text-amber-400">
                        <span>Redeeming this bill</span>
                        <span className="font-medium tabular-nums">−{pointsRedeemed.toLocaleString("en-IN")} pts</span>
                      </div>
                    ) : null}
                    <div className="flex justify-between gap-2 text-primary">
                      <span>Points added this bill</span>
                      <span className="font-medium tabular-nums">+{quote.pointsToEarn.toLocaleString("en-IN")} pts</span>
                    </div>
                    <div className="flex justify-between gap-2 border-t border-border/60 pt-1 font-medium">
                      <span>Balance after bill</span>
                      <span className="tabular-nums">{projectedPts.toLocaleString("en-IN")} pts</span>
                    </div>
                    <p className="pt-1 text-[11px] text-muted-foreground" data-testid="pos-points-rule">
                      Settings: {loyalty.pointsPerUnit} pt per ₹{loyalty.earnUnitRupees}
                      {loyalty.minSpend ? ` after ₹${loyalty.minSpend}` : ""}.
                      {cart.length === 0
                        ? " Add a service or product to calculate this bill."
                        : quote.pointsToEarn === 0
                          ? ` Eligible spend ${money(quote.taxable)} — below the earn rule, so this bill adds 0.`
                          : ` Eligible spend ${money(quote.taxable)}.`}
                    </p>
                  </div>
                  {membership && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {String(membershipPlan?.["benefits"] ?? membership["benefits"] ?? "")}
                      {visitProgress && visitProgress.limit > 0
                        ? ` · ${visitProgress.used}/${visitProgress.limit} included visits used (${visitProgress.remaining} left)`
                        : visitProgress &&
                            visitProgress.limit === 0 &&
                            (membershipPlan?.["includedMatch"] || membership["includedMatch"])
                          ? " · unlimited included visits"
                          : ""}
                    </p>
                  )}
                  {membershipBenefit.notes.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-[11px] text-primary">
                      {membershipBenefit.notes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setLookupStatus("idle");
                  setCustomer(null);
                }}
              >
                <X /> Change
              </Button>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  data-testid="pos-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="pl-9"
                  inputMode="tel"
                  aria-label="Find customer by phone"
                />
              </div>
              {phone && (
                <div className="mt-2 rounded-lg border border-border p-3 text-sm text-muted-foreground">
                  {lookupStatus === "loading"
                    ? "Looking up customer, coupons, membership and rewards…"
                    : lookupStatus === "idle"
                      ? "Enter the full 10-digit mobile number to load this customer."
                      : "No customer with this number yet."}
                </div>
              )}
              {lookupStatus === "missing" ? (
              <div className="mt-3 space-y-3 rounded-lg border border-dashed border-border bg-muted/20 p-3">
                <p className="text-xs font-medium tracking-wide uppercase text-muted-foreground">Create customer</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label className="mb-1.5 text-xs">{t("Mobile")}</Label>
                    <Input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="10-digit mobile"
                      inputMode="tel"
                    />
                  </div>
                  <div>
                    <Label className="mb-1.5 text-xs">{t("Name")}</Label>
                    <Input
                      value={newCustomerName}
                      onChange={(e) => setNewCustomerName(e.target.value)}
                      placeholder="Customer name"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={newCustomerWhatsapp}
                    onCheckedChange={(checked) => setNewCustomerWhatsapp(checked === true)}
                  />
                  This is a WhatsApp number
                </label>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={creatingCustomer || locationId === "all"}
                  onClick={() => void createCustomer()}
                >
                  <Plus className="size-4" />
                  {creatingCustomer ? "Creating…" : "Create & select customer"}
                </Button>
                {locationId === "all" ? (
                  <p className="text-[11px] text-muted-foreground">Pick a specific outlet in the header to create a customer.</p>
                ) : null}
              </div>
              ) : null}
            </>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <Label className="mb-2 block text-xs tracking-wide uppercase">{t("2 · Stylist")}</Label>
          <Select value={stylist} onValueChange={setStylist}>
            <SelectTrigger id="pos-stylist" data-testid="pos-stylist" className="w-full sm:max-w-xs" aria-label="Stylist">
              <SelectValue placeholder="Select stylist for commission" />
            </SelectTrigger>
            <SelectContent>
              {staff.map((s) => (
                <SelectItem key={String(s.id)} value={String(s.id)}>
                  {String(s["name"])} · {String(s["role"])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </section>

        <section className="rounded-xl border border-border bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
            <div className="flex gap-1 rounded-lg bg-muted p-1">
              {(["services", "products"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  data-testid={`pos-tab-${k}`}
                  onClick={() => setTab(k)}
                  className={`rounded-md px-3 py-1.5 text-sm capitalize ${tab === k ? "bg-card shadow-sm" : "text-muted-foreground"}`}
                >
                  {k}
                </button>
              ))}
            </div>
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={serviceQuery}
                onChange={(e) => setServiceQuery(e.target.value)}
                placeholder={`Search ${tab}…`}
                className="pl-9"
              />
            </div>
          </div>
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {catalogue.length === 0 ? (
              <div className="sm:col-span-2 xl:col-span-3 py-10 text-center">
                {serviceQuery.trim() ? (
                  <p className="text-sm text-muted-foreground">No matches — try a different search.</p>
                ) : locationId === "all" ? (
                  <>
                    <p className="text-sm font-medium text-foreground">Catalogue is empty</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Add services and inventory under Settings modules, or pick a single outlet in the top bar to focus the
                      list on one location.
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Nothing published for this outlet yet. Add items under Services or Inventory.
                  </p>
                )}
              </div>
            ) : (
              catalogue.map((s) => (
                <button
                  key={String(s.id)}
                  type="button"
                  data-testid="pos-catalogue-item"
                  data-item-name={String(s["name"] ?? "")}
                  onClick={() => addLine(s, tab === "services" ? "service" : "product")}
                  className="rounded-lg border border-border p-3 text-left transition-colors hover:border-primary hover:bg-accent"
                >
                  <p className="flex items-center gap-2 text-sm font-medium">
                    {tab === "services" ? <ServiceThumb imageId={s["imageId"]} name={String(s["name"])} size={36} /> : null}
                    {String(s["name"])}
                    {tab === "services" && String(s["type"]) === "Combo" ? (
                      <span className="ml-2 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                        Combo
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {tab === "services"
                      ? `${String(s["category"])} · ${Number(s["duration"] ?? 0)} min`
                      : `${String(s["brand"] ?? "")} · ${stock.remaining(String(s.id))} remaining`}
                  </p>
                  {tab === "services" &&
                    recipesForService(String(s.id), stock.services, stock.recipes).map((n) => {
                      const have = stock.remaining(n.skuId);
                      const name = String(stock.skus.find((x) => String(x.id) === n.skuId)?.["name"] ?? n.skuId);
                      const short = have < n.quantity;
                      return (
                        <p key={n.skuId} className={`mt-1 text-[11px] ${short ? "text-destructive" : "text-muted-foreground"}`}>
                          {short ? "Missing: " : "Needs: "}
                          {name} ×{n.quantity}
                          {short ? ` (have ${have})` : ""}
                        </p>
                      );
                    })}
                  <p className="mt-2 text-sm font-semibold text-primary">
                    {tab === "products" && Number(s["sellPrice"] ?? 0) === 0
                      ? "Use on customer"
                      : money(Number(tab === "services" ? (s["price"] ?? 0) : (s["sellPrice"] ?? 0)))}
                  </p>
                </button>
              ))
            )}
          </div>
        </section>
      </div>

      <aside className="min-w-0 space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm lg:sticky lg:top-4 lg:self-start">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg">Current bill</h2>
          <Badge variant="secondary" className="font-normal">
            {location?.name ?? scopeLabel}
          </Badge>
        </div>
        {prefill && (
          <p className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 p-2 text-xs">
            <CalendarCheck className="size-4 text-primary" /> Billing appointment {String(prefill.id)}
          </p>
        )}

        {cart.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No items added yet.</p>
        ) : (
          <ul className="space-y-2">
            {cart.map((l) => (
              <li key={l.id} data-testid="pos-line" data-line-name={l.name} data-gst-rate={String(l.gstRate)} className="flex items-center justify-between gap-2 rounded-lg border border-border p-2">
                {l.kind === "service" ? (
                  <ServiceThumb
                    imageId={services.find((s) => String(s.id) === l.id)?.["imageId"]}
                    name={l.name}
                    size={32}
                  />
                ) : null}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{l.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {money(l.price)} · GST {l.gstRate}% · {l.kind}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Decrease ${l.name}`}
                    onClick={() =>
                      setCart((p) =>
                        p.flatMap((x) => (x.id === l.id ? (x.qty > 1 ? [{ ...x, qty: x.qty - 1 }] : []) : [x])),
                      )
                    }
                  >
                    <Minus className="size-4" />
                  </Button>
                  <span className="w-5 text-center text-sm">{l.qty}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Increase ${l.name}`}
                    onClick={() =>
                      setCart((p) =>
                        p.map((x) => {
                          if (x.id !== l.id) return x;
                          if (x.kind === "product") {
                            const have = stock.remaining(x.id);
                            if (x.qty + 1 > have) {
                              toast.error(`Only ${have} units available. You cannot sell ${x.qty + 1} units.`);
                              return x;
                            }
                          }
                          return { ...x, qty: x.qty + 1 };
                        }),
                      )
                    }
                  >
                    <Plus className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${l.name}`}
                    onClick={() => setCart((p) => p.filter((x) => x.id !== l.id))}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {customer ? (
          <div className="space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-3">
            <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              <CreditCard className="size-3.5" />
              Membership — how to claim
            </p>
            {membership ? (
              <>
                <p className="text-sm font-medium">
                  {String(membershipPlan?.["name"] ?? membership["plan"] ?? "Active plan")}
                  {visitProgress && visitProgress.limit > 0
                    ? ` · ${visitProgress.remaining} of ${visitProgress.limit} included visits left`
                    : visitProgress && visitProgress.limit === 0
                      ? " · unlimited included visits"
                      : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  Membership applies automatically — add matching services or products, then complete the sale. No
                  separate claim button.
                </p>
                {membershipPlan?.["includedMatch"] ? (
                  <p className="text-xs text-muted-foreground">
                    Included services match: <span className="font-medium">{String(membershipPlan["includedMatch"])}</span>
                  </p>
                ) : null}
                {membershipBenefit.notes.length > 0 ? (
                  <ul className="space-y-0.5 text-sm text-primary">
                    {membershipBenefit.notes.map((n, i) => (
                      <li key={i}>Claiming now: {n}</li>
                    ))}
                  </ul>
                ) : cart.length > 0 ? (
                  <p className="text-sm text-amber-700 dark:text-amber-400">
                    Nothing on this bill matches the plan yet. Check service names against the plan keywords on
                    Memberships.
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">Add bill items — the member discount shows under Membership benefit.</p>
                )}
                {membershipDiscount > 0 ? (
                  <p className="text-sm font-semibold text-primary">This bill: −{money(membershipDiscount)} membership discount</p>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                This customer has no active membership. Enroll them on{" "}
                <Link to="/memberships" className="text-primary underline-offset-4 hover:underline">
                  Memberships
                </Link>
                , then select them here again.
              </p>
            )}
          </div>
        ) : null}

        <PosCouponInput
          customer={customer}
          cart={cart}
          orgId={org.orgId}
          locationId={locationId}
          payment={payment}
          staffId={stylist}
          discount={discount}
          membershipDiscount={membershipDiscount}
          allRows={allRows}
          appliedCodes={couponCodes}
          appliedLines={quote.couponLines}
          onChange={setCouponCodes}
        />

        {customer && (
          <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Claim reward on this bill</p>
            <p className="text-xs text-muted-foreground">
              Same gifts as Prize wheel. Select one to claim it on this bill — percent off, rupees off, or the free
              treatment added and taken off the total.
            </p>
            {rewardOptions.wheelSpins.length === 0 && rewardOptions.scratchPlays.length === 0 ? (
              <p className="text-sm text-muted-foreground">No unused scratch-card or wheel offers for this customer.</p>
            ) : null}
            {rewardOptions.wheelSpins.map((spin) => {
              const prize = hydrateWheelPrize(allRows, spin);
              const meta = describePendingReward(allRows, spin, "wheel");
              return (
              <label key={String(spin.id)} className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="pos-reward"
                  className="mt-1"
                  checked={rewards.wheelSpinId === String(spin.id)}
                  onChange={() => {
                    setRewards({ wheelSpinId: String(spin.id) });
                    claimPrizeOnBill(prize);
                  }}
                />
                <span className="min-w-0">
                  <span className="block">
                    {meta.title}
                    {prize.prizeType ? ` · ${prizeTypeLabel(prize.prizeType)}` : ""}
                    {prize.prizeType ? ` · ${formatPrizeValue(prize.prizeType, prize.prizeValue)}` : ""}
                  </span>
                  <span className="block text-xs text-muted-foreground">{meta.detail}</span>
                </span>
              </label>
              );
            })}
            {rewardOptions.scratchPlays.map((play) => {
              const prize = hydrateScratchPrize(allRows, play);
              const meta = describePendingReward(allRows, play, "scratch");
              return (
              <label key={String(play.id)} className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="pos-reward"
                  className="mt-1"
                  checked={rewards.scratchPlayId === String(play.id)}
                  onChange={() => {
                    setRewards({ scratchPlayId: String(play.id) });
                    claimPrizeOnBill(prize);
                  }}
                />
                <span className="min-w-0">
                  <span className="block">
                    {meta.title}
                    {prize.prizeType ? ` · ${prizeTypeLabel(prize.prizeType)}` : ""}
                    {prize.prizeType ? ` · ${formatPrizeValue(prize.prizeType, prize.prizeValue)}` : ""}
                  </span>
                  <span className="block text-xs text-muted-foreground">{meta.detail}</span>
                </span>
              </label>
              );
            })}
            {rewardOptions.offers.map((offer) => {
              const meta = describePendingReward(allRows, offer, "offer");
              return (
              <label key={String(offer.id)} className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="pos-reward"
                  className="mt-1"
                  checked={rewards.offerRedemptionId === String(offer.id)}
                  onChange={() => setRewards({ offerRedemptionId: String(offer.id) })}
                />
                <span className="min-w-0">
                  <span className="block">{meta.title}</span>
                  <span className="block text-xs text-muted-foreground">{meta.detail}</span>
                </span>
              </label>
              );
            })}
            {rewardOptions.partners.map((coupon) => {
              const meta = describePendingReward(allRows, coupon, "partner");
              return (
              <label key={String(coupon.id)} className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="pos-reward"
                  className="mt-1"
                  checked={rewards.partnerCouponId === String(coupon.id)}
                  onChange={() => setRewards({ partnerCouponId: String(coupon.id) })}
                />
                <span className="min-w-0">
                  <span className="block">{meta.title}</span>
                  <span className="block text-xs text-muted-foreground">{meta.detail}</span>
                </span>
              </label>
              );
            })}
            {selectedFreeService && quote.rewardDiscount <= 0 ? (
              <p className="text-sm text-amber-700 dark:text-amber-400">
                This prize is claimed by service id. Add that same service to the bill, or re-save the Prize wheel slice
                with a service picked.
              </p>
            ) : null}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="pos-discount" className="mb-1.5">
              Discount
            </Label>
            <Input
              id="pos-discount"
              type="number"
              value={discount}
              onChange={(e) => setDiscount(Number(e.target.value))}
            />
          </div>
          <div>
            <Label htmlFor="pos-redeem" className="mb-1.5">
              Claim previous points (max {maxRedeem}
              {loyalty.rupeesPerPoint ? ` · 1 pt = ₹${loyalty.rupeesPerPoint}` : ""})
            </Label>
            <Input
              id="pos-redeem"
              type="number"
              min={0}
              max={maxRedeem}
              value={redeem}
              disabled={!customer || availablePts <= 0}
              onChange={(e) => setRedeem(Number(e.target.value))}
            />
          </div>
          <div className="sm:col-span-2">
            <Label className="mb-1.5" htmlFor="pos-payment">{t("Payment")}</Label>
            <Select value={payment} onValueChange={setPayment}>
              <SelectTrigger id="pos-payment" data-testid="pos-payment" className="w-full" aria-label="Payment">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["Cash", "Card", "UPI", "Wallet + Card", "Split"].map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {payment === "Split" ? (
            <div className="sm:col-span-2 grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="split-cash" className="mb-1.5">
                  Cash amount
                </Label>
                <Input
                  id="split-cash"
                  type="number"
                  min={0}
                  value={splitCash}
                  onChange={(e) => setSplitCash(Number(e.target.value))}
                />
              </div>
              <div>
                <Label htmlFor="split-upi" className="mb-1.5">
                  UPI amount
                </Label>
                <Input
                  id="split-upi"
                  type="number"
                  min={0}
                  value={splitUpi}
                  onChange={(e) => setSplitUpi(Number(e.target.value))}
                />
              </div>
              <p className="sm:col-span-2 text-xs text-muted-foreground">
                Total due {money(totals.total)} · entered {money(splitCash + splitUpi)}
              </p>
            </div>
          ) : null}
        </div>

        <Separator />
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd>{money(totals.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Manual discount</dt>
            <dd>-{money(discount)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Membership benefit</dt>
            <dd>-{money(membershipDiscount)}</dd>
          </div>
          {(quote.couponLines.length > 0
            ? quote.couponLines
            : quote.couponDiscount > 0
              ? (couponCodes.length
                  ? couponCodes.map((code, i, arr) => ({
                      code,
                      amount: Math.round(quote.couponDiscount / arr.length),
                    }))
                  : [{ code: "Applied", amount: quote.couponDiscount }])
              : []
          ).map((line) => (
            <div key={line.code} className="flex justify-between gap-2">
              <dt className="text-muted-foreground truncate">Coupon ({line.code})</dt>
              <dd className="shrink-0">−{money(line.amount)}</dd>
            </div>
          ))}
          {quote.rewardLines.map((line) => (
            <div key={line.label} className="flex justify-between">
              <dt className="text-muted-foreground">{line.label}</dt>
              <dd>-{money(line.amount)}</dd>
            </div>
          ))}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Points redeemed</dt>
            <dd>−{money(pointsValue)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">GST</dt>
            <dd data-testid="pos-gst">{money(totals.tax)}</dd>
          </div>
          <div className="flex justify-between pt-1 text-base font-semibold">
            <dt>Total</dt>
            <dd data-testid="pos-total">{money(totals.total)}</dd>
          </div>
          <p className="pt-1 text-[11px] text-muted-foreground" data-testid="pos-earn-note">
            {loyalty.name}: 1 pt / ₹{loyalty.earnUnitRupees}
            {loyalty.minSpend ? ` after ₹${loyalty.minSpend}` : ""} · this bill earns {quote.pointsToEarn} pts
          </p>
        </dl>

        {bill ? (
          <div className="sticky bottom-0 z-10 -mx-4 mt-2 space-y-2 border-t border-border bg-card px-4 py-3 lg:static lg:mx-0 lg:mt-0 lg:border-0 lg:p-0">
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
              Bill <span className="font-mono">{invoiceDisplayId(bill.id, billSettings.invoicePrefix)}</span> generated.
            </div>
            {pointsSummary ? (
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
                <p className="mb-2 font-medium">Loyalty points</p>
                <dl className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Previous balance</dt>
                    <dd className="tabular-nums">{pointsSummary.before.toLocaleString("en-IN")} pts</dd>
                  </div>
                  {pointsSummary.redeemed > 0 ? (
                    <div className="flex justify-between text-amber-700 dark:text-amber-400">
                      <dt>Redeemed</dt>
                      <dd className="tabular-nums">−{pointsSummary.redeemed.toLocaleString("en-IN")} pts</dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between text-primary">
                    <dt>Added this bill</dt>
                    <dd className="tabular-nums">+{pointsSummary.earned.toLocaleString("en-IN")} pts</dd>
                  </div>
                  <div className="flex justify-between border-t border-border/60 pt-1 font-semibold">
                    <dt>New balance</dt>
                    <dd className="tabular-nums">{pointsSummary.after.toLocaleString("en-IN")} pts</dd>
                  </div>
                </dl>
              </div>
            ) : null}
            <Button
              className="w-full"
              variant="outline"
              onClick={() => {
                const payload = lastPrintRef.current;
                const ok = payload ? printSalonBill(payload) : false;
                if (!ok) toast.error("Could not open the print dialog");
              }}
            >
              <Printer /> Print bill
            </Button>
            <Button className="w-full" onClick={() => setWaOpen(true)}>
              <Send /> Send on WhatsApp
            </Button>
            <Button variant="outline" className="w-full" onClick={newSale}>
              New sale
            </Button>
          </div>
        ) : (
          <div className="sticky bottom-0 z-10 -mx-4 mt-2 border-t border-border bg-card px-4 py-3 lg:static lg:mx-0 lg:mt-0 lg:border-0 lg:p-0">
          <Button
            className="w-full"
            type="button"
            data-testid="pos-generate-bill"
            disabled={posting || quoteLoading}
            onClick={() => void generateBill()}
          >
            <Receipt /> {posting ? "Saving bill…" : quoteLoading ? "Recalculating…" : "Generate bill"}
          </Button>
          </div>
        )}
      </aside>

      <Dialog open={waOpen} onOpenChange={setWaOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Send receipt on WhatsApp</DialogTitle>
            <DialogDescription>
              {isConfigured
                ? "Sent through your connected Meta WhatsApp account."
                : "Meta WhatsApp API is not configured yet — the message will be queued."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="wa-number" className="mb-1.5">
                WhatsApp number
              </Label>
              <Input id="wa-number" value={waNumber} onChange={(e) => setWaNumber(e.target.value)} />
            </div>
            <pre className="max-h-60 overflow-y-auto rounded-lg border border-border bg-muted/40 p-3 text-xs whitespace-pre-wrap">
              {bill ? receiptText(bill) : ""}
            </pre>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWaOpen(false)}>
              Cancel
            </Button>
            <Button onClick={sendWhatsApp}>
              <Send /> Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
