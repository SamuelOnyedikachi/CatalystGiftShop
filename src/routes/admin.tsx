import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/use-auth";
import { formatPrice } from "@/lib/catalog";
import { PageHeader } from "@/components/shop";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@tanstack/react-router";

type ProductRow = Tables<"products">;
type MessageRow = Tables<"support_messages">;
type PaymentRow = Tables<"sales_payments">;
type CategoryRow = Tables<"categories">;
type AdminTab = "overview" | "products" | "inbox" | "team";
type ProductDraft = {
  slug: string;
  name: string;
  category: string;
  price: string;
  quantity: string;
  description: string;
  images: string[];
  files: File[];
  featured: boolean;
  promotionEnabled: boolean;
};

const emptyDraft: ProductDraft = {
  slug: "",
  name: "",
  category: "",
  price: "",
  quantity: "0",
  description: "",
  images: [],
  files: [],
  featured: false,
  promotionEnabled: false,
};

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin dashboard — Catalyst Gift Shop" }] }),
  component: AdminPage,
});

function AdminPage() {
  const { session, isAdmin, loading: authLoading, error: authError } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [signedImages, setSignedImages] = useState<Record<string, string[]>>({});
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);
  const [editingSlug, setEditingSlug] = useState<string>();
  const [manualReference, setManualReference] = useState("");
  const [manualAmount, setManualAmount] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [manualDate, setManualDate] = useState(new Date().toISOString().slice(0, 10));
  const [adminEmail, setAdminEmail] = useState("");
  const [invitingAdmin, setInvitingAdmin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError("");
    const [productResult, messageResult, paymentResult, categoryResult] = await Promise.all([
      supabase.from("products").select("*").order("created_at", { ascending: false }),
      supabase.from("support_messages").select("*").order("created_at", { ascending: false }),
      supabase.from("sales_payments").select("*").order("paid_at", { ascending: false }),
      supabase.from("categories").select("*").order("sort_order"),
    ]);
    const readError =
      productResult.error ?? messageResult.error ?? paymentResult.error ?? categoryResult.error;
    if (readError) {
      setError(`Could not load dashboard data: ${readError.message}`);
      setLoading(false);
      return;
    }

    const nextProducts = productResult.data ?? [];
    setProducts(nextProducts);
    setMessages(messageResult.data ?? []);
    setPayments(paymentResult.data ?? []);
    setCategories(categoryResult.data ?? []);
    const imagePaths = Array.from(
      new Set(
        nextProducts.flatMap((product) =>
          product.image_urls.length
            ? product.image_urls
            : product.image_url
              ? [product.image_url]
              : [],
        ),
      ),
    ).filter((path) => !/^https?:\/\//.test(path));
    if (imagePaths.length) {
      const { data, error: imageError } = await supabase.storage
        .from("product-images")
        .createSignedUrls(imagePaths, 60 * 60);
      if (imageError) {
        setError(`Products loaded, but image previews failed: ${imageError.message}`);
      } else {
        const urlByPath = new Map(
          data?.flatMap((item) =>
            item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [],
          ) ?? [],
        );
        setSignedImages(
          Object.fromEntries(
            nextProducts.map((product) => [
              product.slug,
              (product.image_urls.length
                ? product.image_urls
                : product.image_url
                  ? [product.image_url]
                  : []
              )
                .map((path) => (/^https?:\/\//.test(path) ? path : (urlByPath.get(path) ?? "")))
                .filter(Boolean),
            ]),
          ),
        );
      }
    } else {
      setSignedImages({});
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void refreshData();
  }, [isAdmin, refreshData]);

  const signOut = async () => {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(`Could not sign out: ${signOutError.message}`);
  };

  const editProduct = (product: ProductRow) => {
    setEditingSlug(product.slug);
    setDraft({
      slug: product.slug,
      name: product.name,
      category: product.category_slug,
      price: String(product.price_cents / 100),
      quantity: String(product.quantity),
      description: product.description,
      images: product.image_urls.length
        ? product.image_urls
        : product.image_url
          ? [product.image_url]
          : [],
      files: [],
      featured: product.featured,
      promotionEnabled: product.promotion_enabled,
    });
    setNotice("");
    setError("");
  };

  const saveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const price = Number(draft.price);
    const quantity = Number(draft.quantity);
    const slug = editingSlug ? draft.slug : slugify(draft.name);
    if (
      !slug ||
      !draft.name.trim() ||
      !draft.category ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isInteger(quantity) ||
      quantity < 0
    ) {
      setError("Enter a product name, category, valid price and whole-number quantity.");
      setSaving(false);
      return;
    }
    if (draft.images.length + draft.files.length > 10) {
      setError("A product can have at most 10 photos.");
      setSaving(false);
      return;
    }
    const imagePaths = [...draft.images];
    const extensionByType: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };
    if (draft.files.some((file) => !extensionByType[file.type] || file.size > 5 * 1024 * 1024)) {
      setError("Photos must be JPG, PNG or WEBP and no larger than 5MB each.");
      setSaving(false);
      return;
    }
    for (const file of draft.files) {
      const extension = extensionByType[file.type];
      if (!extension) continue;
      const path = `products/${slug}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) {
        setError(`Could not upload ${file.name}: ${uploadError.message}`);
        setSaving(false);
        return;
      }
      imagePaths.push(path);
    }
    if (!imagePaths.length) {
      setError("Add at least one product photo.");
      setSaving(false);
      return;
    }
    const primaryImage = imagePaths[0];
    if (!primaryImage) {
      setError("Select a primary product photo.");
      setSaving(false);
      return;
    }

    const payload = {
      slug,
      name: draft.name.trim(),
      category_slug: draft.category,
      price_cents: Math.round(price * 100),
      currency: "NGN",
      quantity,
      in_stock: quantity > 0,
      description: draft.description.trim(),
      image_url: primaryImage,
      image_urls: imagePaths,
      featured: draft.featured,
      promotion_enabled: draft.promotionEnabled,
      promotion_published_at: draft.promotionEnabled
        ? (products.find((product) => product.slug === editingSlug)?.promotion_published_at ??
          new Date().toISOString())
        : null,
      updated_at: new Date().toISOString(),
    };
    const result = editingSlug
      ? await supabase.from("products").update(payload).eq("slug", editingSlug)
      : await supabase.from("products").insert(payload);
    if (result.error) {
      setError(`Could not save product: ${result.error.message}`);
      setSaving(false);
      return;
    }
    setNotice(editingSlug ? "Product updated." : "Product added.");
    setDraft(emptyDraft);
    setEditingSlug(undefined);
    await refreshData();
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
    setSaving(false);
  };

  const updateMessageStatus = async (message: MessageRow, status: MessageRow["status"]) => {
    const { error: updateError } = await supabase
      .from("support_messages")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", message.id);
    if (updateError) {
      setError(`Could not update message status: ${updateError.message}`);
      return;
    }
    setMessages((current) =>
      current.map((item) => (item.id === message.id ? { ...item, status } : item)),
    );
  };

  const recordManualPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!session) return;
    setError("");
    const amount = Number(manualAmount);
    if (!manualReference.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError("Enter a unique payment reference and a valid confirmed amount.");
      return;
    }
    const { error: insertError } = await supabase.from("sales_payments").insert({
      reference: manualReference.trim(),
      amount_cents: Math.round(amount * 100),
      currency: "NGN",
      source: "manual",
      customer_email: manualEmail.trim() || null,
      paid_at: new Date(`${manualDate}T12:00:00`).toISOString(),
      reconciled_by: session.user.id,
    });
    if (insertError) {
      setError(`Could not record payment: ${insertError.message}`);
      return;
    }
    setManualReference("");
    setManualAmount("");
    setManualEmail("");
    setNotice("Confirmed payment recorded.");
    await refreshData();
  };

  const inviteAdmin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setInvitingAdmin(true);
    const { data, error: inviteError } = await supabase.functions.invoke("admin-invite", {
      body: { email: adminEmail.trim() },
    });
    if (inviteError) {
      setError(`Could not invite admin: ${inviteError.message}`);
    } else if (!data?.invited) {
      setError("The invitation was not confirmed. Please try again.");
    } else {
      setNotice(`An admin setup invitation was sent to ${adminEmail.trim()}.`);
      setAdminEmail("");
    }
    setInvitingAdmin(false);
  };

  if (authLoading)
    return <p className="px-5 py-12 text-center text-muted-foreground">Checking admin access…</p>;
  if (!session)
    return (
      <section className="mx-auto max-w-lg px-5 py-16 text-center">
        <PageHeader title="Admin dashboard" back={false} />
        <p className="text-muted-foreground">Sign in with an invited admin account to continue.</p>
        <Button asChild className="mt-5 rounded-full">
          <Link to="/sign-in">Sign in</Link>
        </Button>
      </section>
    );
  if (!isAdmin)
    return (
      <section className="mx-auto max-w-lg px-5 py-16 text-center">
        <PageHeader title="Admin access required" back={false} />
        <p className="text-muted-foreground">This account has not been granted admin access.</p>
        {authError && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {authError}
          </p>
        )}
        <Button variant="outline" className="mt-5 rounded-full" onClick={signOut}>
          Sign out
        </Button>
      </section>
    );

  const totalSales = payments.reduce((sum, payment) => sum + payment.amount_cents, 0) / 100;
  const newMessages = messages.filter((message) => message.status === "new").length;
  const monthlySales = Array.from({ length: 6 }, (_, index) => {
    const month = new Date();
    month.setDate(1);
    month.setHours(0, 0, 0, 0);
    month.setMonth(month.getMonth() - (5 - index));
    const nextMonth = new Date(month);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    const amount =
      payments
        .filter((payment) => {
          const paidAt = new Date(payment.paid_at);
          return paidAt >= month && paidAt < nextMonth;
        })
        .reduce((sum, payment) => sum + payment.amount_cents, 0) / 100;
    return { label: new Intl.DateTimeFormat("en", { month: "short" }).format(month), amount };
  });
  const highestMonth = Math.max(...monthlySales.map((month) => month.amount), 1);

  return (
    <div className="px-5 pb-8 md:px-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Admin dashboard" back={false} />
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-muted-foreground sm:block">
            {session.user.email}
          </span>
          <Button variant="outline" size="sm" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </div>
      <nav aria-label="Admin sections" className="mt-2 flex flex-wrap gap-2 border-b pb-4">
        {(
          [
            ["overview", "Overview"],
            ["products", "Products"],
            ["inbox", `Support inbox${newMessages ? ` (${newMessages})` : ""}`],
            ["team", "Team access"],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            variant={tab === key ? "default" : "outline"}
            onClick={() => setTab(key)}
          >
            {label}
          </Button>
        ))}
      </nav>

      {(error || notice) && (
        <p
          role={error ? "alert" : "status"}
          className={`mt-4 rounded-xl px-4 py-3 text-sm ${error ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}
        >
          {error || notice}
        </p>
      )}
      {loading && <p className="py-6 text-sm text-muted-foreground">Refreshing dashboard…</p>}

      {tab === "overview" && (
        <section className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Confirmed sales", formatPrice(totalSales)],
              ["Payments", String(payments.length)],
              ["Products", String(products.length)],
              ["New messages", String(newMessages)],
            ].map(([label, value]) => (
              <article
                key={label}
                className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft"
              >
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-2 font-display text-3xl font-semibold">{value}</p>
              </article>
            ))}
          </div>
          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
            <h2 className="font-display text-2xl font-semibold">Confirmed sales · last 6 months</h2>
            <div
              role="img"
              aria-label="Monthly confirmed sales for the last six months"
              className="mt-5 grid h-48 grid-cols-6 items-end gap-3"
            >
              {monthlySales.map((month) => (
                <div
                  key={month.label}
                  className="flex h-full min-w-0 flex-col items-center justify-end gap-2"
                >
                  <span className="truncate text-center text-[10px] text-muted-foreground sm:text-xs">
                    {formatPrice(month.amount)}
                  </span>
                  <div className="flex h-28 w-full items-end rounded-t-lg bg-secondary">
                    <div
                      className="w-full rounded-t-lg bg-gold transition-[height]"
                      style={{
                        height: `${month.amount ? Math.max(8, (month.amount / highestMonth) * 100) : 0}%`,
                      }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground">{month.label}</span>
                </div>
              ))}
            </div>
          </section>
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,0.8fr)]">
            <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-semibold">Recent confirmed payments</h2>
                <Button variant="ghost" onClick={() => setTab("overview")}>
                  Refresh
                </Button>
              </div>
              {payments.length ? (
                <ul className="mt-4 divide-y">
                  {payments.slice(0, 8).map((payment) => (
                    <li
                      key={payment.reference}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                    >
                      <span className="min-w-0">
                        <span className="block break-all font-medium">{payment.reference}</span>
                        <span className="text-xs text-muted-foreground">
                          {formatDate(payment.paid_at)} ·{" "}
                          {payment.source === "paystack" ? "Verified Paystack" : "Admin reconciled"}
                        </span>
                      </span>
                      <span className="font-semibold">
                        {formatPrice(payment.amount_cents / 100)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">
                  No confirmed payments have been recorded yet.
                </p>
              )}
            </section>
            <form
              onSubmit={recordManualPayment}
              className="space-y-4 rounded-2xl border border-border/70 bg-card p-5 shadow-soft"
            >
              <div>
                <h2 className="font-display text-2xl font-semibold">Reconcile a payment</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Record only payments you have independently confirmed.
                </p>
              </div>
              <label className="block space-y-1.5 text-sm font-medium">
                Payment reference
                <Input
                  required
                  maxLength={160}
                  value={manualReference}
                  onChange={(event) => setManualReference(event.target.value)}
                  className="bg-background"
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Confirmed amount (NGN)
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={manualAmount}
                  onChange={(event) => setManualAmount(event.target.value)}
                  className="bg-background"
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Customer email (optional)
                <Input
                  type="email"
                  maxLength={254}
                  value={manualEmail}
                  onChange={(event) => setManualEmail(event.target.value)}
                  className="bg-background"
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Payment date
                <Input
                  type="date"
                  required
                  value={manualDate}
                  onChange={(event) => setManualDate(event.target.value)}
                  className="bg-background"
                />
              </label>
              <Button type="submit" className="w-full rounded-full">
                Record confirmed payment
              </Button>
            </form>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Sales totals include only verified Paystack webhook events and payments manually
            confirmed by an admin. Hosted payment redirects are not treated as proof of payment.
          </p>
        </section>
      )}

      {tab === "products" && (
        <section className="mt-6 space-y-5">
          <form
            onSubmit={saveProduct}
            className="space-y-4 rounded-2xl border border-border/70 bg-card p-5 shadow-soft sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold">
                  {editingSlug ? "Edit product" : "Add a product"}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Manage price, stock, category and up to 10 product photos.
                </p>
              </div>
              {editingSlug && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingSlug(undefined);
                    setDraft(emptyDraft);
                  }}
                >
                  Cancel edit
                </Button>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1.5 text-sm font-medium">
                Product name
                <Input
                  required
                  maxLength={160}
                  value={draft.name}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      name: event.target.value,
                      slug: editingSlug ? current.slug : slugify(event.target.value),
                    }))
                  }
                  className="bg-background"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Category
                <select
                  required
                  value={draft.category}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, category: event.target.value }))
                  }
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">Choose category</option>
                  {categories.map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Price (NGN)
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={draft.price}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, price: event.target.value }))
                  }
                  className="bg-background"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Available quantity
                <Input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={draft.quantity}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, quantity: event.target.value }))
                  }
                  className="bg-background"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
                Description
                <Textarea
                  maxLength={5000}
                  rows={3}
                  value={draft.description}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, description: event.target.value }))
                  }
                  className="bg-background"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium sm:col-span-2 lg:col-span-3">
                Product photos (JPG, PNG or WEBP; up to 10, 5MB each)
                <Input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      files: [...current.files, ...Array.from(event.target.files ?? [])],
                    }))
                  }
                  className="h-auto min-h-11 bg-background py-2"
                />
              </label>
            </div>
            {(draft.images.length > 0 || draft.files.length > 0) && (
              <div className="flex flex-wrap gap-2">
                {draft.images.map((path) => (
                  <button
                    key={path}
                    type="button"
                    onClick={() =>
                      setDraft((current) => ({
                        ...current,
                        images: current.images.filter((image) => image !== path),
                      }))
                    }
                    className="rounded-full bg-secondary px-3 py-1.5 text-xs"
                  >
                    Remove {path.split("/").at(-1)}
                  </button>
                ))}
                {draft.files.map((file, index) => (
                  <button
                    key={`${file.name}-${index}`}
                    type="button"
                    onClick={() =>
                      setDraft((current) => ({
                        ...current,
                        files: current.files.filter((_, itemIndex) => itemIndex !== index),
                      }))
                    }
                    className="rounded-full bg-accent px-3 py-1.5 text-xs"
                  >
                    New: {file.name} · remove
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.featured}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, featured: event.target.checked }))
                  }
                />{" "}
                Feature on home page
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.promotionEnabled}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, promotionEnabled: event.target.checked }))
                  }
                />{" "}
                Publish a storefront promotion popup
              </label>
            </div>
            {!editingSlug && draft.name && (
              <p className="text-xs text-muted-foreground">
                Product URL: /product/{slugify(draft.name)}
              </p>
            )}
            <Button type="submit" disabled={saving} className="rounded-full">
              {saving ? "Saving product…" : editingSlug ? "Save changes" : "Add product"}
            </Button>
          </form>
          <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
            <div className="flex items-center justify-between p-5">
              <h2 className="font-display text-2xl font-semibold">Products ({products.length})</h2>
              <Button variant="outline" size="sm" onClick={() => void refreshData()}>
                Refresh
              </Button>
            </div>
            <ul className="divide-y">
              {products.map((product) => {
                const preview = signedImages[product.slug]?.[0];
                return (
                  <li key={product.id} className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
                    {preview ? (
                      <img src={preview} alt="" className="h-16 w-16 rounded-xl object-cover" />
                    ) : (
                      <span className="grid h-16 w-16 place-items-center rounded-xl bg-secondary text-xs text-muted-foreground">
                        No photo
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold">{product.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatPrice(product.price_cents / 100)} · {product.quantity} available ·{" "}
                        {product.image_urls.length || (product.image_url ? 1 : 0)} photos
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {product.promotion_enabled ? "Promotion published" : "No promotion"}
                      </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => editProduct(product)}>
                      Edit
                    </Button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {tab === "inbox" && (
        <section className="mt-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold">
            Customer messages ({messages.length})
          </h2>
          {messages.length ? (
            messages.map((message) => (
              <article
                key={message.id}
                className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{message.subject}</p>
                    <p className="mt-1 break-all text-sm">
                      {message.sender_name} ·{" "}
                      <a
                        className="underline underline-offset-2"
                        href={`mailto:${message.sender_email}`}
                      >
                        {message.sender_email}
                      </a>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDate(message.created_at)}
                    </p>
                  </div>
                  <select
                    aria-label={`Status for ${message.subject}`}
                    value={message.status}
                    onChange={(event) =>
                      void updateMessageStatus(message, event.target.value as MessageRow["status"])
                    }
                    className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                  >
                    <option value="new">New</option>
                    <option value="in_progress">In progress</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
                <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed">
                  {message.message}
                </p>
              </article>
            ))
          ) : (
            <p className="rounded-2xl bg-card p-6 text-sm text-muted-foreground">
              No customer messages yet.
            </p>
          )}
        </section>
      )}

      {tab === "team" && (
        <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
          <form
            onSubmit={inviteAdmin}
            className="space-y-4 rounded-2xl border border-border/70 bg-card p-5 shadow-soft sm:p-6"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">
                Team access
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold">Invite an admin</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Send a private setup link to a new admin. They’ll confirm their name, phone and
                password through the invitation.
              </p>
            </div>
            <label className="block space-y-1.5 text-sm font-medium">
              Admin email
              <Input
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                value={adminEmail}
                onChange={(event) => setAdminEmail(event.target.value)}
                className="h-11 bg-background"
              />
            </label>
            <Button type="submit" disabled={invitingAdmin} className="rounded-full">
              {invitingAdmin ? "Sending invitation…" : "Send admin invitation"}
            </Button>
          </form>
          <aside className="rounded-2xl bg-accent/60 p-5 sm:p-6">
            <h3 className="font-display text-xl font-semibold">Private by design</h3>
            <ul className="mt-3 list-inside list-disc space-y-2 text-sm leading-relaxed text-muted-foreground">
              <li>Customer sign-up never grants admin access.</li>
              <li>Only a signed-in admin can send invitations.</li>
              <li>New admins must use their emailed, one-time setup link.</li>
            </ul>
          </aside>
        </section>
      )}
    </div>
  );
}
