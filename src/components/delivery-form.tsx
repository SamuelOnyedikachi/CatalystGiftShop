import { useState, type FormEvent } from "react";
import { MapPin, ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { callingCode, deliveryCountryGroups, deliverySchema, emptyDelivery, getAddressRule, switchPhoneCountry, type DeliveryDetails } from "@/lib/delivery";
import { getCustomsIdRule } from "@/lib/customs-ids";
import { AddressSearch } from "@/components/address-search";

export function DeliveryForm({ initial, onReview }: { initial?: DeliveryDetails; onReview: (details: DeliveryDetails) => void }) {
  const [details, setDetails] = useState<DeliveryDetails>(initial ?? emptyDelivery);
  const [errors, setErrors] = useState<Partial<Record<keyof DeliveryDetails, string>>>({});
  const [search, setSearch] = useState("");
  const rule = getAddressRule(details.country);
  const customs = getCustomsIdRule(details.country);
  const dial = callingCode(details.country);
  const localPhone = dial && details.phone.startsWith(dial) ? details.phone.slice(dial.length).trimStart() : details.phone;
  const query = search.trim().toLowerCase();
  const groups = deliveryCountryGroups.map((group) => ({ ...group, countries: group.countries.filter((c) => group.name.toLowerCase().includes(query) || c.name.toLowerCase().includes(query) || c.code.toLowerCase() === query || c.code === details.country) })).filter((group) => group.countries.length > 0);
  const update = (key: keyof DeliveryDetails, value: string) => {
    if (key === "country") setSearch("");
    setDetails((d) => key === "country" ? { ...d, country: value, phone: switchPhoneCountry(d.phone, d.country, value), region: "", postal: "", city: "", district: "", taxId: "" } : { ...d, [key]: value });
    setErrors({});
  };
  const autofill = (fields: Partial<DeliveryDetails>) => {
    setDetails((d) => ({ ...d, ...fields }));
    setErrors({});
    requestAnimationFrame(() => document.getElementById("delivery-address")?.focus());
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = deliverySchema.safeParse(details);
    if (!result.success) {
      const next: Partial<Record<keyof DeliveryDetails, string>> = {};
      for (const issue of result.error.issues) next[issue.path[0] as keyof DeliveryDetails] = issue.message;
      setErrors(next);
      document.getElementById(`delivery-${result.error.issues[0]?.path[0]}`)?.focus();
      return;
    }
    onReview({ ...result.data, postal: rule?.hasPostal ? result.data.postal : "", region: rule?.hasRegion ? result.data.region : "" });
  };
  const field = (key: keyof DeliveryDetails, label: string, required = false, autoComplete?: string, placeholder?: string, type = "text") => (
    <div className="space-y-1.5">
      <label htmlFor={`delivery-${key}`} className="text-sm font-medium">{label}{!required && <span className="ml-1 text-xs text-muted-foreground">(optional)</span>}</label>
      <Input id={`delivery-${key}`} name={key} value={details[key]} onChange={(e) => update(key, e.target.value)} type={type} autoComplete={autoComplete} placeholder={placeholder} required={required} maxLength={key === "address" || key === "address2" ? 200 : key === "email" ? 254 : key === "phone" ? 30 : 100} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `error-${key}` : undefined} className="h-11 bg-card" />
      {errors[key] && <p id={`error-${key}`} role="alert" className="text-sm text-destructive">{errors[key]}</p>}
    </div>
  );
  return (
    <form onSubmit={submit} noValidate className="space-y-7">
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold">Your details</h2>
        {field("customerName", "Your full name", true, "billing name")}
        {field("email", "Your email", true, "billing email", "", "email")}
      </section>
      <section className="space-y-4 border-t pt-5">
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold"><MapPin className="h-5 w-5 text-gold" /> Recipient & delivery</h2>
        <div className="space-y-2">
          <label htmlFor="country-search" className="block text-sm text-muted-foreground">Find a country / region</label>
          <Input id="country-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search countries…" className="h-11 bg-card" />
          <label htmlFor="delivery-country" className="block text-sm font-medium">Country / Region</label>
          <select id="delivery-country" name="country" autoComplete="shipping country" required value={details.country} onChange={(e) => update("country", e.target.value)} aria-invalid={Boolean(errors.country)} className="h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
            <option value="">Choose a country / region</option>
            {groups.map((group) => <optgroup key={group.name} label={group.name}>{group.countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</optgroup>)}
          </select>
          {groups.length === 0 && <p className="text-sm text-muted-foreground">No matching countries.</p>}
          {errors.country && <p role="alert" className="text-sm text-destructive">{errors.country}</p>}
        </div>
        {field("recipientName", "Recipient’s full name", true, "shipping name")}
        {customs?.nameMustMatch && <p className="-mt-2 text-sm text-muted-foreground">For customs, the name must match the name on the recipient’s tax ID.</p>}
        <div className="space-y-1.5">
          <label htmlFor="delivery-phone" className="text-sm font-medium">Recipient’s phone number</label>
          <div className="flex h-11 min-w-0 items-stretch overflow-hidden rounded-md border border-input bg-card focus-within:ring-1 focus-within:ring-ring">
            {dial && <span data-testid="phone-prefix" className="flex shrink-0 items-center border-r border-input px-3 text-sm font-medium">{details.country} {dial}</span>}
            <input id="delivery-phone" name="phone" type="tel" inputMode="tel" autoComplete="shipping tel-national" value={localPhone} onChange={(e) => update("phone", !dial || e.target.value.startsWith("+") ? e.target.value : `${dial} ${e.target.value}`)} maxLength={30} required placeholder={dial ? "Phone number" : "Choose a country first, or type +code"} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "error-phone" : undefined} className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground" />
          </div>
          {errors.phone && <p id="error-phone" role="alert" className="text-sm text-destructive">{errors.phone}</p>}
        </div>
        <AddressSearch country={details.country} onPick={autofill} onManual={() => document.getElementById("delivery-address")?.focus()} />
        {field("address", rule?.addressLabel ?? "Street address & building number", true, "shipping address-line1")}
        {field("address2", "Apartment, suite, floor or landmark", false, "shipping address-line2")}
        {rule?.hasRegion && (rule.regions.length ? <div className="space-y-1.5">
          <label htmlFor="delivery-region" className="text-sm font-medium">{rule.regionLabel}{!rule.required.includes("S") && <span className="ml-1 text-xs text-muted-foreground">(optional)</span>}</label>
          <select id="delivery-region" name="region" value={details.region} autoComplete="shipping address-level1" required={rule.required.includes("S")} onChange={(e) => update("region", e.target.value)} aria-invalid={Boolean(errors.region)} className="h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
            <option value="">Choose {rule.regionLabel.toLowerCase()}</option>
            {rule.regions.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
          </select>
          {errors.region && <p role="alert" className="text-sm text-destructive">{errors.region}</p>}
        </div> : field("region", rule.regionLabel, rule.required.includes("S"), "shipping address-level1"))}
        {field("city", rule?.cityLabel ?? "City / Town", rule?.required.includes("C") ?? true, "shipping address-level2")}
        {rule?.hasDistrict && field("district", rule.districtLabel, rule.required.includes("D"), "shipping address-level3")}
        {rule?.hasPostal && field("postal", rule.postalLabel, rule.required.includes("Z"), "shipping postal-code", rule.postalExample)}
        {customs && <div className="space-y-2">
          {field("taxId", customs.label, customs.required, "off", customs.placeholder)}
          <p className="flex gap-2 rounded-md bg-secondary p-3 text-sm leading-relaxed text-secondary-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold" />{customs.help} It is only used for customs clearance of this delivery.</p>
        </div>}
      </section>
      <section className="space-y-4 border-t pt-5">
        <h2 className="font-display text-2xl font-semibold">Finishing touches</h2>
        <div className="space-y-1.5"><label htmlFor="delivery-preferences" className="text-sm font-medium">Delivery preferences <span className="text-xs text-muted-foreground">(optional)</span></label><Textarea id="delivery-preferences" value={details.preferences} onChange={(e) => update("preferences", e.target.value)} maxLength={1000} placeholder="Preferred date, access instructions…" className="bg-card" /></div>
        <div className="space-y-1.5"><label htmlFor="delivery-giftMessage" className="text-sm font-medium">Personal gift message <span className="text-xs text-muted-foreground">(optional)</span></label><Textarea id="delivery-giftMessage" value={details.giftMessage} onChange={(e) => update("giftMessage", e.target.value)} maxLength={500} className="bg-card" /></div>
      </section>
      <p className="text-sm leading-relaxed text-muted-foreground">Delivery availability, cost and timing depend on your gifts and destination. We’ll confirm these before payment. Customs information, if needed, will be requested separately.</p>
      <Button type="submit" className="h-12 w-full rounded-full font-semibold">Review delivery details <ArrowRight /></Button>
    </form>
  );
}