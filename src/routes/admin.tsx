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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Link } from "@tanstack/react-router";
import {
  Boxes,
  CreditCard,
  Film,
  ImagePlus,
  KeyRound,
  LayoutDashboard,
  LineChart,
  Mail,
  Package,
  RefreshCw,
  Search,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  X,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";

type ProductRow = Tables<"products">;
type MessageRow = Tables<"support_messages">;
type PaymentRow = Tables<"sales_payments">;
type CategoryRow = Tables<"categories">;
type PublicUserRow = Tables<"users">;
type EmailCampaignRow = Tables<"email_campaigns">;
type AdminTab =
  | "overview"
  | "sales"
  | "products"
  | "inventory"
  | "payments"
  | "inbox"
  | "mailing"
  | "users"
  | "roles"
  | "team";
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
  head: () => ({ meta: [{ title: "Admin dashboard — Catalyst Gift Shop" }, { name: "robots", content: "noindex,nofollow" }] }),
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
  const [users, setUsers] = useState<PublicUserRow[]>([]);
  const [campaigns, setCampaigns] = useState<EmailCampaignRow[]>([]);
  const [campaignSubject, setCampaignSubject] = useState("");
  const [campaignBody, setCampaignBody] = useState("");
  const [campaignImageUrl, setCampaignImageUrl] = useState("");
  const [campaignVideoUrl, setCampaignVideoUrl] = useState("");
  const [campaignUploading, setCampaignUploading] = useState(false);
  const [campaignsLoading, setCampaignsLoading] = useState(false);
  const [campaignSending, setCampaignSending] = useState(false);
  const [campaignConfirmOpen, setCampaignConfirmOpen] = useState(false);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [savingRoleFor, setSavingRoleFor] = useState<string>();
  const [signedImages, setSignedImages] = useState<Record<string, string[]>>({});
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);
  const [productToDelete, setProductToDelete] = useState<ProductRow | null>(null);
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
  const [inventorySearch, setInventorySearch] = useState("");
  const [inventoryFilter, setInventoryFilter] = useState<"all" | "low" | "out">("all");
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [deletingSlug, setDeletingSlug] = useState<string>();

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
    let urlByPath = new Map<string, string>();
    if (imagePaths.length) {
      const { data, error: imageError } = await supabase.storage
        .from("product-images")
        .createSignedUrls(imagePaths, 60 * 60);
      if (imageError) {
        setError(`Products loaded, but some stored image previews failed: ${imageError.message}`);
      } else {
        urlByPath = new Map(
          data?.flatMap((item) =>
            item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [],
          ) ?? [],
        );
      }
    }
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
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void refreshData();
  }, [isAdmin, refreshData]);

  const refreshUsers = useCallback(async () => {
    setUsersLoading(true);
    setError("");
    const { data, error: usersError } = await supabase
      .from("users")
      .select("id,email,full_name,avatar_url,role,created_at,updated_at,marketing_email_opt_in,email_unsubscribe_token,email_unsubscribed_at")
      .order("created_at", { ascending: false });
    if (usersError) {
      setError(`Could not load users: ${usersError.message}`);
    } else {
      setUsers(data ?? []);
    }
    setUsersLoading(false);
  }, []);

  const refreshCampaigns = useCallback(async () => {
    setCampaignsLoading(true);
    const { data, error: campaignError } = await supabase
      .from("email_campaigns")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(10);
    if (campaignError) {
      setError(`Could not load campaign history: ${campaignError.message}`);
    } else {
      setCampaigns(data ?? []);
    }
    setCampaignsLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin && (tab === "users" || tab === "mailing")) void refreshUsers();
    if (isAdmin && tab === "mailing") void refreshCampaigns();
  }, [isAdmin, refreshCampaigns, refreshUsers, tab]);

  const updateUserRole = async (user: PublicUserRow, role: PublicUserRow["role"]) => {
    if (role === user.role || !session) return;
    if (user.id === session.user.id && role !== "admin") {
      setError("You cannot remove your own admin access from this screen.");
      return;
    }
    const action = role === "admin" ? "grant admin access to" : "remove admin access from";
    if (!window.confirm(`Are you sure you want to ${action} ${user.email ?? "this user"}?`)) return;

    setSavingRoleFor(user.id);
    setError("");
    setNotice("");
    const { data, error: roleError } = await supabase.functions.invoke("admin-set-role", {
      body: { userId: user.id, role },
    });
    if (roleError || data?.role !== role) {
      setError(
        `Could not update the user's role: ${roleError?.message ?? "The change was not confirmed."}`,
      );
    } else {
      setUsers((current) =>
        current.map((item) => (item.id === user.id ? { ...item, role } : item)),
      );
      setNotice(`${user.email ?? "User"} now has the ${role} role.`);
    }
    setSavingRoleFor(undefined);
  };

  const signOut = async () => {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(`Could not sign out: ${signOutError.message}`);
  };

  const deleteProduct = async (product: ProductRow) => {
    setDeletingSlug(product.slug);
    setError("");
    const { data: deleted, error: deleteError } = await supabase
      .from("products")
      .delete()
      .eq("slug", product.slug)
      .select("id")
      .maybeSingle();
    if (deleteError) {
      setError(`Could not delete product: ${deleteError.message}`);
      setDeletingSlug(undefined);
      setProductToDelete(null);
      return;
    }
    if (!deleted) {
      setError("No product was deleted. Confirm your admin access and apply the latest Supabase product permissions migration.");
      setDeletingSlug(undefined);
      setProductToDelete(null);
      return;
    }
    const imagePaths = product.image_urls.length
      ? product.image_urls
      : product.image_url
        ? [product.image_url]
        : [];
    const storagePaths = imagePaths.filter((path) => !/^https?:\/\//.test(path));
    if (storagePaths.length) {
      const { error: storageError } = await supabase.storage
        .from("product-images")
        .remove(storagePaths);
      if (storageError)
        setNotice(
          `Product deleted. Some image files could not be removed: ${storageError.message}`,
        );
      else setNotice("Product deleted.");
    } else {
      setNotice("Product deleted.");
    }
    setDeletingSlug(undefined);
    setProductToDelete(null);
    await refreshData();
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
  };

  const saveStock = async (product: ProductRow) => {
    const rawQuantity = stockDrafts[product.slug] ?? String(product.quantity);
    const quantity = Number(rawQuantity);
    if (!Number.isInteger(quantity) || quantity < 0) {
      setError("Stock quantity must be a whole number of zero or more.");
      return;
    }
    const { error: updateError } = await supabase
      .from("products")
      .update({ quantity, in_stock: quantity > 0, updated_at: new Date().toISOString() })
      .eq("slug", product.slug);
    if (updateError) {
      setError(`Could not update stock: ${updateError.message}`);
      return;
    }
    setProducts((current) =>
      current.map((item) =>
        item.slug === product.slug ? { ...item, quantity, in_stock: quantity > 0 } : item,
      ),
    );
    setStockDrafts((current) => ({ ...current, [product.slug]: String(quantity) }));
    setNotice(`Stock updated for ${product.name}.`);
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
  };

  const saveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const price = Number(draft.price);
    const quantity = Number(draft.quantity);
    const slug = slugify(draft.name);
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
    const newlyUploadedPaths: string[] = [];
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
      newlyUploadedPaths.push(path);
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
      promotion_published_at: draft.promotionEnabled ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };
    const result = await supabase.from("products").insert(payload).select("id").maybeSingle();
    if (result.error) {
      if (newlyUploadedPaths.length) {
        await supabase.storage.from("product-images").remove(newlyUploadedPaths);
      }
      setError(`Could not save product: ${result.error.message}`);
      setSaving(false);
      return;
    }
    if (!result.data) {
      if (newlyUploadedPaths.length) {
        await supabase.storage.from("product-images").remove(newlyUploadedPaths);
      }
      setError("No product changes were saved. Confirm your admin access and apply the latest Supabase product permissions migration.");
      setSaving(false);
      return;
    }
    setNotice("Product added.");
    setDraft(emptyDraft);
    await refreshData();
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
    const { data: announcement, error: announcementError } = await supabase.functions.invoke("admin-mailing", {
      body: { action: "product_announcement", productSlug: slug },
    });
    if (announcementError || announcement?.error) {
      setNotice("Product added. Its announcement could not be sent; check campaign history before retrying.");
    } else if (announcement?.recipientCount === 0) {
      setNotice("Product added. No announcement was sent because there are no opted-in customers yet.");
    } else {
      setNotice(`Product added. Its announcement was sent to ${announcement?.sentCount ?? 0} opted-in customers.`);
    }
    setSaving(false);
  };

  const uploadCampaignAsset = async (file: File | undefined, kind: "image" | "video") => {
    if (!file) return;
    const acceptedTypes = kind === "image"
      ? ["image/jpeg", "image/png", "image/webp", "image/gif"]
      : ["video/mp4", "video/webm"];
    const sizeLimit = kind === "image" ? 5 * 1024 * 1024 : 25 * 1024 * 1024;
    if (!acceptedTypes.includes(file.type) || file.size > sizeLimit) {
      setError(kind === "image"
        ? "Choose a JPG, PNG, WEBP or GIF image under 5 MB."
        : "Choose an MP4 or WEBM video under 25 MB.");
      return;
    }
    setCampaignUploading(true);
    setError("");
    setNotice("");
    const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || (kind === "image" ? "jpg" : "mp4");
    const path = `campaigns/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("campaign-assets")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) {
      setError(`Could not upload campaign ${kind}: ${uploadError.message}`);
    } else {
      const { data } = supabase.storage.from("campaign-assets").getPublicUrl(path);
      if (kind === "image") setCampaignImageUrl(data.publicUrl);
      else setCampaignVideoUrl(data.publicUrl);
      setNotice(`${kind === "image" ? "Image" : "Video"} ad uploaded.`);
    }
    setCampaignUploading(false);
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

  const sendCampaign = async () => {
    setCampaignSending(true);
    setError("");
    setNotice("");
    const { data, error: functionError } = await supabase.functions.invoke("admin-mailing", {
      body: {
        action: "send",
        subject: campaignSubject.trim(),
        body: campaignBody.trim(),
        imageUrl: campaignImageUrl,
        videoUrl: campaignVideoUrl,
      },
    });
    if (functionError || data?.error) {
      const message = data?.error ?? functionError?.message ?? "The campaign could not be sent.";
      if (Number(data?.sentCount) > 0) {
        setNotice(`${message} ${data.sentCount} of ${data.recipientCount} emails were sent. Check campaign history before retrying.`);
      } else {
        setError(message);
      }
    } else {
      setNotice(`Campaign sent to ${data?.sentCount ?? 0} opted-in customers.`);
      setCampaignSubject("");
      setCampaignBody("");
      setCampaignImageUrl("");
      setCampaignVideoUrl("");
    }
    setCampaignConfirmOpen(false);
    setCampaignSending(false);
    await refreshCampaigns();
  };

  const sendTestCampaign = async () => {
    setCampaignSending(true);
    setError("");
    setNotice("");
    const { data, error: functionError } = await supabase.functions.invoke("admin-mailing", {
      body: {
        action: "test",
        subject: campaignSubject.trim(),
        body: campaignBody.trim(),
        imageUrl: campaignImageUrl,
        videoUrl: campaignVideoUrl,
      },
    });
    if (functionError || data?.error) {
      setError(data?.error ?? functionError?.message ?? "The campaign test could not be sent.");
    } else {
      setNotice(`Private test sent to ${data.testEmail}. Only your admin inbox received it.`);
    }
    setCampaignSending(false);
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
  const subscribedCustomers = users.filter(
    (user) => user.marketing_email_opt_in && !user.email_unsubscribed_at && Boolean(user.email),
  ).length;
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

  const navigation: { key: AdminTab; label: string; icon: LucideIcon; count?: number }[] = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "sales", label: "Sales analytics", icon: LineChart },
    { key: "products", label: "Products", icon: Package, count: products.length },
    {
      key: "inventory",
      label: "Stock inventory",
      icon: Boxes,
      count: products.filter((product) => product.quantity <= 5).length,
    },
    { key: "payments", label: "Payments", icon: CreditCard, count: payments.length },
    { key: "inbox", label: "Support inbox", icon: Mail, count: newMessages },
    { key: "mailing", label: "Bulk mailing", icon: Send },
    { key: "users", label: "Users", icon: UserCog, count: users.length },
    { key: "roles", label: "Roles & permissions", icon: KeyRound },
    { key: "team", label: "Team access", icon: Users },
  ];
  const currentLabel = navigation.find((item) => item.key === tab)?.label ?? "Overview";

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-muted/20 px-3 pb-10 pt-4 sm:px-5 sm:pt-6 lg:px-8">
      <div className="mx-auto max-w-[1600px]">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card px-4 py-4 shadow-soft sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
              Catalyst · Administration
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              {currentLabel}
            </h1>
          </div>
          <div className="flex max-w-full items-center gap-3">
            <span className="hidden max-w-52 truncate text-sm text-muted-foreground md:block">
              {session.user.email}
            </span>
            <Button variant="outline" size="sm" className="shrink-0" onClick={signOut}>
              Sign out
            </Button>
          </div>
        </header>
        <div className="grid min-w-0 gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] xl:gap-7">
          <aside className="min-w-0 lg:sticky lg:top-5 lg:h-fit">
            <nav
              aria-label="Admin sections"
              className="flex gap-2 overflow-x-auto rounded-2xl border border-border/70 bg-card p-2 shadow-soft lg:block lg:space-y-1 lg:overflow-visible lg:p-3"
            >
              <p className="hidden px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground lg:block">
                Workspace
              </p>
              {navigation.map(({ key, label, icon: Icon, count }) => (
                <button
                  key={key}
                  type="button"
                  aria-current={tab === key ? "page" : undefined}
                  onClick={() => setTab(key)}
                  className={`flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-colors lg:w-full ${tab === key ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                >
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap lg:flex-1">{label}</span>
                  {count ? (
                    <span
                      className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-[11px] ${tab === key ? "bg-primary-foreground/15 text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              ))}
              <div className="hidden border-t px-3 pb-1 pt-4 lg:block">
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-gold" /> Admin access enabled
                </p>
              </div>
            </nav>
          </aside>
          <main className="min-w-0">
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
                <div className="grid gap-3 min-[380px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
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
                  <h2 className="font-display text-2xl font-semibold">
                    Confirmed sales · last 6 months
                  </h2>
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
              </section>
            )}

            {tab === "sales" && (
              <section className="mt-6 space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-semibold">Sales analytics</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Confirmed payments recorded by Paystack webhooks or reconciled by an admin.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    ["Confirmed revenue", formatPrice(totalSales), "Verified and reconciled"],
                    ["Transactions", String(payments.length), "All confirmed payments"],
                    [
                      "Average payment",
                      payments.length ? formatPrice(totalSales / payments.length) : formatPrice(0),
                      "Per confirmed payment",
                    ],
                    [
                      "Paystack verified",
                      String(payments.filter((payment) => payment.source === "paystack").length),
                      "Webhook-confirmed",
                    ],
                  ].map(([label, value, detail]) => (
                    <article
                      key={label}
                      className="min-w-0 rounded-2xl border border-border/70 bg-card p-4 shadow-soft sm:p-5"
                    >
                      <p className="text-sm text-muted-foreground">{label}</p>
                      <p className="mt-2 break-words font-display text-2xl font-semibold sm:text-3xl">
                        {value}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
                    </article>
                  ))}
                </div>
                <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft sm:p-6">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h3 className="font-display text-xl font-semibold">Revenue by month</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Last six months · NGN collected
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {payments.length} transactions
                    </span>
                  </div>
                  <div
                    role="img"
                    aria-label="Confirmed monthly revenue for the last six months"
                    className="mt-6 grid h-56 grid-cols-3 items-end gap-x-3 gap-y-5 sm:grid-cols-6 sm:gap-4"
                  >
                    {monthlySales.map((month) => (
                      <div
                        key={month.label}
                        className="flex h-24 min-w-0 flex-col items-center justify-end gap-2 sm:h-44"
                      >
                        <span className="max-w-full truncate text-center text-[10px] text-muted-foreground sm:text-xs">
                          {formatPrice(month.amount)}
                        </span>
                        <div className="flex h-16 w-full max-w-14 items-end rounded-t-lg bg-secondary sm:h-32">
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
                <div className="grid gap-4 sm:grid-cols-2">
                  {(["paystack", "manual"] as const).map((source) => {
                    const sourcePayments = payments.filter((payment) => payment.source === source);
                    const sourceTotal =
                      sourcePayments.reduce((sum, payment) => sum + payment.amount_cents, 0) / 100;
                    return (
                      <article
                        key={source}
                        className="rounded-2xl border border-border/70 bg-card p-5"
                      >
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          {source === "paystack" ? "Verified Paystack" : "Admin reconciled"}
                        </p>
                        <p className="mt-2 font-display text-2xl font-semibold">
                          {formatPrice(sourceTotal)}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {sourcePayments.length} confirmed{" "}
                          {sourcePayments.length === 1 ? "payment" : "payments"}
                        </p>
                      </article>
                    );
                  })}
                </div>
                <p className="rounded-xl bg-accent/50 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                  Amounts are confirmed in NGN. Storefront currency display is an estimate and does
                  not change the Paystack charge currency.
                </p>
              </section>
            )}

            {tab === "payments" && (
              <section className="mt-6 space-y-5">
                <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,0.8fr)]">
                  <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-display text-2xl font-semibold">
                        Recent confirmed payments
                      </h2>
                      <Button variant="ghost" onClick={() => void refreshData()} className="gap-2">
                        <RefreshCw className="h-4 w-4" />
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
                              <span className="block break-all font-medium">
                                {payment.reference}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {formatDate(payment.paid_at)} ·{" "}
                                {payment.source === "paystack"
                                  ? "Verified Paystack"
                                  : "Admin reconciled"}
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
                  confirmed by an admin. Hosted payment redirects are not treated as proof of
                  payment.
                </p>
              </section>
            )}

            {tab === "products" && (
              <section className="mt-6 space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-semibold">Product catalogue</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Create, update, and remove products shown in your storefront.
                    </p>
                  </div>
                  <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-medium">
                    {products.length} total products
                  </span>
                </div>
                <form
                  onSubmit={saveProduct}
                  className="space-y-5 rounded-2xl border border-border/70 bg-card p-4 shadow-soft sm:p-6 lg:p-7"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                    <h2 className="font-display text-2xl font-semibold">Add a product</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Manage price, stock, category and up to 10 product photos.
                      </p>
                    </div>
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
                            slug: slugify(event.target.value),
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
                          setDraft((current) => ({
                            ...current,
                            promotionEnabled: event.target.checked,
                          }))
                        }
                      />{" "}
                      Publish a storefront promotion popup
                    </label>
                  </div>
                  {draft.name && (
                    <p className="text-xs text-muted-foreground">
                      Product URL: /product/{slugify(draft.name)}
                    </p>
                  )}
                  <Button type="submit" disabled={saving} className="w-full rounded-full sm:w-auto">
                    {saving ? "Adding product…" : "Add product"}
                  </Button>
                </form>
                <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/20 p-4 sm:p-5">
                    <h2 className="font-display text-2xl font-semibold">
                      Products ({products.length})
                    </h2>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void refreshData()}
                      className="gap-2"
                    >
                      <RefreshCw className="h-4 w-4" />
                      Refresh
                    </Button>
                  </div>
                  <ul className="divide-y">
                    {products.map((product) => {
                      const preview = signedImages[product.slug]?.[0];
                      return (
                        <li
                          key={product.id}
                          className="flex min-w-0 flex-wrap items-center gap-3 p-4 sm:gap-4 sm:p-5"
                        >
                          {preview ? (
                            <img
                              src={preview}
                              alt=""
                              className="h-16 w-16 rounded-xl object-cover"
                            />
                          ) : (
                            <span className="grid h-16 w-16 place-items-center rounded-xl bg-secondary text-xs text-muted-foreground">
                              No photo
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="break-words font-semibold">{product.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {formatPrice(product.price_cents / 100)} · {product.quantity}{" "}
                              available · {product.image_urls.length || (product.image_url ? 1 : 0)}{" "}
                              photos
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {product.promotion_enabled ? "Promotion published" : "No promotion"}
                            </p>
                          </div>
                          <div className="ml-auto flex w-full gap-2 sm:w-auto">
                            <Button variant="outline" size="sm" className="flex-1 sm:flex-none" asChild>
                              <Link to="/admin/product/$slug" params={{ slug: product.slug }}>
                                Edit
                              </Link>
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="gap-1.5 text-destructive hover:text-destructive"
                              disabled={deletingSlug === product.slug}
                              onClick={() => setProductToDelete(product)}
                            >
                              <Trash2 className="h-4 w-4" />
                              <span>{deletingSlug === product.slug ? "Deleting…" : "Delete"}</span>
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </section>
            )}

            {tab === "inventory" &&
              (() => {
                const filteredProducts = products.filter((product) => {
                  const matchesSearch = `${product.name} ${product.slug}`
                    .toLowerCase()
                    .includes(inventorySearch.toLowerCase());
                  const matchesFilter =
                    inventoryFilter === "all" ||
                    (inventoryFilter === "out"
                      ? product.quantity === 0
                      : product.quantity > 0 && product.quantity <= 5);
                  return matchesSearch && matchesFilter;
                });
                const lowStockCount = products.filter(
                  (product) => product.quantity > 0 && product.quantity <= 5,
                ).length;
                const outOfStockCount = products.filter((product) => product.quantity === 0).length;
                return (
                  <section className="mt-6 space-y-5">
                    <div className="grid gap-3 sm:grid-cols-3">
                      {[
                        ["Tracked products", products.length, Package],
                        ["Low stock", lowStockCount, Boxes],
                        ["Out of stock", outOfStockCount, CreditCard],
                      ].map(([label, value, Icon]) => {
                        const MetricIcon = Icon as typeof Package;
                        return (
                          <article
                            key={String(label)}
                            className="flex items-center gap-4 rounded-2xl border border-border/70 bg-card p-4 shadow-soft sm:p-5"
                          >
                            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-gold">
                              <MetricIcon className="h-5 w-5" />
                            </span>
                            <div>
                              <p className="text-sm text-muted-foreground">{label as string}</p>
                              <p className="mt-0.5 font-display text-2xl font-semibold">
                                {value as number}
                              </p>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                    <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
                      <div className="space-y-4 border-b bg-muted/20 p-4 sm:p-5">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                          <div>
                            <h2 className="font-display text-2xl font-semibold">Stock control</h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                              Update available quantities and spot products that need restocking.
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-2"
                            onClick={() => void refreshData()}
                          >
                            <RefreshCw className="h-4 w-4" />
                            Refresh
                          </Button>
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <label className="relative min-w-0 flex-1">
                            <Search
                              aria-hidden="true"
                              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                            />
                            <Input
                              value={inventorySearch}
                              onChange={(event) => setInventorySearch(event.target.value)}
                              placeholder="Search products"
                              aria-label="Search inventory"
                              className="bg-background pl-9"
                            />
                          </label>
                          <div
                            className="flex gap-2 overflow-x-auto"
                            aria-label="Inventory filters"
                          >
                            {(
                              [
                                ["all", "All stock"],
                                ["low", "Low stock"],
                                ["out", "Out of stock"],
                              ] as const
                            ).map(([value, label]) => (
                              <button
                                type="button"
                                key={value}
                                onClick={() => setInventoryFilter(value)}
                                aria-pressed={inventoryFilter === value}
                                className={`shrink-0 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${inventoryFilter === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:text-foreground"}`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      {filteredProducts.length ? (
                        <ul className="divide-y">
                          {filteredProducts.map((product) => {
                            const quantity = stockDrafts[product.slug] ?? String(product.quantity);
                            const status =
                              product.quantity === 0
                                ? "Out of stock"
                                : product.quantity <= 5
                                  ? "Low stock"
                                  : "In stock";
                            const statusTone =
                              product.quantity === 0
                                ? "bg-destructive/10 text-destructive"
                                : product.quantity <= 5
                                  ? "bg-gold/15 text-gold"
                                  : "bg-success/10 text-success";
                            return (
                              <li
                                key={product.id}
                                className="flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5"
                              >
                                <div className="flex min-w-0 flex-1 items-center gap-3">
                                  {signedImages[product.slug]?.[0] ? (
                                    <img
                                      src={signedImages[product.slug][0]}
                                      alt=""
                                      className="h-12 w-12 shrink-0 rounded-xl object-cover"
                                    />
                                  ) : (
                                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-secondary">
                                      <Package className="h-5 w-5 text-muted-foreground" />
                                    </span>
                                  )}
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold">{product.name}</p>
                                    <p className="truncate text-xs text-muted-foreground">
                                      {product.category_slug} ·{" "}
                                      {formatPrice(product.price_cents / 100)}
                                    </p>
                                  </div>
                                </div>
                                <span
                                  className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${statusTone}`}
                                >
                                  {status}
                                </span>
                                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                                  Available
                                  <Input
                                    aria-label={`Available quantity for ${product.name}`}
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={quantity}
                                    onChange={(event) =>
                                      setStockDrafts((current) => ({
                                        ...current,
                                        [product.slug]: event.target.value,
                                      }))
                                    }
                                    className="h-10 w-24 bg-background text-foreground"
                                  />
                                </label>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="gap-2 sm:min-w-24"
                                  onClick={() => void saveStock(product)}
                                >
                                  <Save className="h-4 w-4" />
                                  <span>Save stock</span>
                                </Button>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <div className="px-5 py-12 text-center">
                          <Boxes className="mx-auto h-8 w-8 text-muted-foreground" />
                          <p className="mt-3 font-medium">No products match this view</p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            Try another search or stock filter.
                          </p>
                        </div>
                      )}
                    </section>
                  </section>
                );
              })()}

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
                            void updateMessageStatus(
                              message,
                              event.target.value as MessageRow["status"],
                            )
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

            {tab === "mailing" && (
              <section className="mt-6 space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-semibold">Bulk mailing</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Prepare store updates and seasonal offers for customers who chose to receive marketing emails.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    ["Subscribed customers", usersLoading ? "…" : String(subscribedCustomers)],
                    ["All accounts", usersLoading ? "…" : String(users.length)],
                    ["Campaigns sent", String(campaigns.filter((campaign) => campaign.status === "sent").length)],
                  ].map(([label, value]) => (
                    <article key={label} className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
                      <p className="text-sm text-muted-foreground">{label}</p>
                      <p className="mt-1 font-display text-2xl font-semibold">{value}</p>
                    </article>
                  ))}
                </div>

                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    setError("");
                    if (usersLoading) {
                      setError("Wait for the mailing audience to finish loading.");
                    } else if (subscribedCustomers === 0) {
                      setError("There are no subscribed customers yet. Customers can opt in when creating an account.");
                    } else {
                      setCampaignConfirmOpen(true);
                    }
                  }}
                  className="grid gap-5 rounded-2xl border border-border/70 bg-card p-4 shadow-soft sm:p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)]"
                >
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-display text-xl font-semibold">Compose campaign</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Sending is limited to customers with an active email opt-in. Every message includes an unsubscribe link.
                      </p>
                    </div>
                    <label className="block space-y-1.5 text-sm font-medium">
                      Subject
                      <Input required minLength={3} maxLength={160} value={campaignSubject} onChange={(event) => setCampaignSubject(event.target.value)} placeholder="A thoughtful gift for the season" className="bg-background" />
                    </label>
                    <label className="block space-y-1.5 text-sm font-medium">
                      Message
                      <Textarea required minLength={10} maxLength={8000} rows={11} value={campaignBody} onChange={(event) => setCampaignBody(event.target.value)} placeholder="Write your store update or seasonal offer…" className="bg-background" />
                      <span className="block text-xs font-normal text-muted-foreground">Plain text; line breaks are kept in the email.</span>
                    </label>
                    <div className="space-y-2">
                      <p className="text-sm font-medium">Image and video ads <span className="font-normal text-muted-foreground">(optional)</span></p>
                      <p className="text-xs leading-relaxed text-muted-foreground">Images appear in the email. Videos use a clear watch link because most email apps block embedded video playback.</p>
                      <div className="flex flex-wrap gap-2">
                        <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted ${campaignUploading ? "pointer-events-none opacity-60" : ""}`}>
                          <ImagePlus className="h-4 w-4" /> {campaignUploading ? "Uploading…" : campaignImageUrl ? "Replace image" : "Upload image"}
                          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" disabled={campaignUploading} onChange={(event) => { void uploadCampaignAsset(event.target.files?.[0], "image"); event.currentTarget.value = ""; }} />
                        </label>
                        <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted ${campaignUploading ? "pointer-events-none opacity-60" : ""}`}>
                          <Film className="h-4 w-4" /> {campaignUploading ? "Uploading…" : campaignVideoUrl ? "Replace video" : "Upload video"}
                          <input type="file" accept="video/mp4,video/webm" className="sr-only" disabled={campaignUploading} onChange={(event) => { void uploadCampaignAsset(event.target.files?.[0], "video"); event.currentTarget.value = ""; }} />
                        </label>
                      </div>
                      {(campaignImageUrl || campaignVideoUrl) && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          {campaignImageUrl && <div className="relative overflow-hidden rounded-xl border bg-background"><img src={campaignImageUrl} alt="Campaign image preview" className="max-h-56 w-full object-contain" /><Button type="button" size="icon" variant="destructive" aria-label="Remove campaign image" className="absolute right-2 top-2 h-8 w-8 rounded-full" onClick={() => setCampaignImageUrl("")}><X className="h-4 w-4" /></Button></div>}
                          {campaignVideoUrl && <div className="relative overflow-hidden rounded-xl border bg-background"><video src={campaignVideoUrl} controls playsInline preload="metadata" className="max-h-56 w-full bg-black" /><Button type="button" size="icon" variant="destructive" aria-label="Remove campaign video" className="absolute right-2 top-2 h-8 w-8 rounded-full" onClick={() => setCampaignVideoUrl("")}><X className="h-4 w-4" /></Button></div>}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Button type="submit" disabled={campaignUploading || usersLoading || !campaignSubject.trim() || campaignBody.trim().length < 10 || subscribedCustomers === 0} className="gap-2 rounded-full">
                        <Send className="h-4 w-4" /> Review campaign · {subscribedCustomers} recipients
                      </Button>
                      <Button type="button" variant="outline" disabled={campaignUploading || campaignSending || !campaignSubject.trim() || campaignBody.trim().length < 10} onClick={() => void sendTestCampaign()} className="gap-2 rounded-full">
                        <Send className="h-4 w-4" /> {campaignSending ? "Sending…" : "Send test to me"}
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => { setCampaignSubject(""); setCampaignBody(""); setCampaignImageUrl(""); setCampaignVideoUrl(""); }} disabled={!campaignSubject && !campaignBody && !campaignImageUrl && !campaignVideoUrl}>
                        Clear draft
                      </Button>
                    </div>
                  </div>
                  <aside className="min-w-0 rounded-2xl border bg-muted/25 p-4 sm:p-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">Email preview</p>
                    <article className="mt-3 rounded-xl border bg-card p-4 shadow-sm">
                      <p className="text-[11px] text-muted-foreground">Catalyst Gift Shop · To opted-in customers</p>
                      <h4 className="mt-3 break-words font-semibold">{campaignSubject || "Your campaign subject"}</h4>
                      <div className="mt-3 min-h-36 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
                        {campaignBody || "Your campaign message preview will appear here."}
                      </div>
                      {campaignImageUrl && <img src={campaignImageUrl} alt="Campaign image preview" className="mt-4 max-h-48 w-full rounded-lg object-cover" />}
                      {campaignVideoUrl && <a href={campaignVideoUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white"><Film className="h-3.5 w-3.5" /> Preview video link</a>}
                      <p className="mt-5 border-t pt-3 text-xs text-muted-foreground">You received this because you opted in. Unsubscribe link included.</p>
                    </article>
                    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                      A test goes only to the signed-in admin. A campaign goes only to opted-in accounts. No email is sent from this preview.
                    </p>
                  </aside>
                </form>

                <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:p-5">
                    <div>
                      <h3 className="font-display text-xl font-semibold">Campaign history</h3>
                      <p className="mt-1 text-sm text-muted-foreground">The latest 10 send attempts.</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => void refreshCampaigns()} disabled={campaignsLoading} className="gap-2">
                      <RefreshCw className="h-4 w-4" /> Refresh
                    </Button>
                  </div>
                  {campaignsLoading ? (
                    <p className="p-7 text-center text-sm text-muted-foreground">Loading campaigns…</p>
                  ) : campaigns.length ? (
                    <ul className="divide-y">
                      {campaigns.map((campaign) => (
                        <li key={campaign.id} className="flex min-w-0 flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                          <div className="min-w-0">
                            <p className="break-words font-medium">{campaign.subject}</p>
                            <p className="mt-1 text-xs text-muted-foreground">{formatDate(campaign.created_at)}</p>
                            {(campaign.image_url || campaign.video_url) && (
                              <div className="mt-2 flex flex-wrap gap-2">
                                {campaign.image_url && <a href={campaign.image_url} target="_blank" rel="noreferrer" className="text-xs font-medium text-gold underline underline-offset-2">View image ad</a>}
                                {campaign.video_url && <a href={campaign.video_url} target="_blank" rel="noreferrer" className="text-xs font-medium text-gold underline underline-offset-2">View video ad</a>}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-sm">
                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${campaign.status === "sent" ? "bg-success/10 text-success" : campaign.status === "failed" ? "bg-destructive/10 text-destructive" : "bg-gold/10 text-gold"}`}>{campaign.status}</span>
                            <span className="text-muted-foreground">{campaign.sent_count} / {campaign.recipient_count} sent</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="p-7 text-center text-sm text-muted-foreground">No campaigns have been sent yet.</p>
                  )}
                </section>
              </section>
            )}

            {tab === "users" && (
              <section className="mt-6 space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-semibold">Users</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Review customer accounts and assign the built-in user or admin role.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    onClick={() => void refreshUsers()}
                    disabled={usersLoading}
                  >
                    <RefreshCw className="h-4 w-4" />
                    Refresh
                  </Button>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    ["Accounts", users.length],
                    ["Admins", users.filter((user) => user.role === "admin").length],
                    ["Customers", users.filter((user) => user.role === "user").length],
                  ].map(([label, count]) => (
                    <article
                      key={String(label)}
                      className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft"
                    >
                      <p className="text-sm text-muted-foreground">{label}</p>
                      <p className="mt-1 font-display text-2xl font-semibold">{count}</p>
                    </article>
                  ))}
                </div>
                <label className="relative block">
                  <Search
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    value={userSearch}
                    onChange={(event) => setUserSearch(event.target.value)}
                    placeholder="Search name or email"
                    aria-label="Search users"
                    className="bg-card pl-9"
                  />
                </label>
                <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
                  {usersLoading ? (
                    <p className="p-8 text-center text-sm text-muted-foreground">Loading users…</p>
                  ) : users.filter((user) =>
                      `${user.full_name ?? ""} ${user.email ?? ""}`
                        .toLowerCase()
                        .includes(userSearch.toLowerCase()),
                    ).length ? (
                    <ul className="divide-y">
                      {users
                        .filter((user) =>
                          `${user.full_name ?? ""} ${user.email ?? ""}`
                            .toLowerCase()
                            .includes(userSearch.toLowerCase()),
                        )
                        .map((user) => {
                          const isSaving = savingRoleFor === user.id;
                          const label = user.full_name?.trim() || user.email || "Customer account";
                          return (
                            <li
                              key={user.id}
                              className="flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5"
                            >
                              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-gold">
                                {label.slice(0, 1).toUpperCase()}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-semibold">
                                  {user.full_name || "Customer"}
                                </p>
                                <p className="truncate text-sm text-muted-foreground">
                                  {user.email || "Email unavailable"}
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  Joined{" "}
                                  {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(
                                    new Date(user.created_at),
                                  )}
                                </p>
                              </div>
                              <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                                Role
                                <select
                                  aria-label={`Role for ${user.email ?? label}`}
                                  value={user.role}
                                  disabled={isSaving || user.id === session.user.id}
                                  onChange={(event) =>
                                    void updateUserRole(
                                      user,
                                      event.target.value as PublicUserRow["role"],
                                    )
                                  }
                                  className="h-10 min-w-28 rounded-lg border border-input bg-background px-3 text-sm font-semibold text-foreground"
                                >
                                  <option value="user">Customer</option>
                                  <option value="admin">Admin</option>
                                </select>
                              </label>
                              {isSaving && (
                                <span role="status" className="text-xs text-muted-foreground">
                                  Saving…
                                </span>
                              )}
                            </li>
                          );
                        })}
                    </ul>
                  ) : (
                    <div className="px-5 py-12 text-center">
                      <Users className="mx-auto h-8 w-8 text-muted-foreground" />
                      <p className="mt-3 font-medium">No users found</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        New customer accounts appear here after sign-up.
                      </p>
                    </div>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Role changes require an admin confirmation and are enforced on the server. You
                  cannot remove your own admin access here.
                </p>
              </section>
            )}

            {tab === "roles" && (
              <section className="mt-6 space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-semibold">Roles & permissions</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    The shop currently uses two explicit account roles. New sign-ups always start as
                    customers.
                  </p>
                </div>
                <div className="grid gap-4 xl:grid-cols-2">
                  <article className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
                    <div className="flex items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-secondary">
                        <Users className="h-5 w-5 text-muted-foreground" />
                      </span>
                      <div>
                        <h3 className="font-display text-xl font-semibold">Customer</h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Default role for every new account
                        </p>
                      </div>
                    </div>
                    <ul className="mt-5 space-y-3 text-sm">
                      {[
                        "Browse products and use the storefront",
                        "Manage their own sign-in and profile",
                        "Send a support request and prepare a delivery request",
                        "Cannot access admin tools or change roles",
                      ].map((right) => (
                        <li key={right} className="flex gap-2.5">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" />
                          <span>{right}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                  <article className="rounded-2xl border border-gold/30 bg-card p-5 shadow-soft sm:p-6">
                    <div className="flex items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold/10">
                        <ShieldCheck className="h-5 w-5 text-gold" />
                      </span>
                      <div>
                        <h3 className="font-display text-xl font-semibold">Admin</h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Explicitly assigned by an existing admin
                        </p>
                      </div>
                    </div>
                    <ul className="mt-5 space-y-3 text-sm">
                      {[
                        "Use dashboard sales and payment reports",
                        "Create, update and delete products; change inventory",
                        "Review and update support message status",
                        "Manage user roles and invite another admin",
                      ].map((right) => (
                        <li key={right} className="flex gap-2.5">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                          <span>{right}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                </div>
                <aside className="rounded-2xl border border-border/70 bg-accent/40 p-4 sm:p-5">
                  <h3 className="font-semibold">Role assignment safeguards</h3>
                  <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-muted-foreground">
                    <li>Customer sign-up never grants admin rights.</li>
                    <li>Role updates are performed by an admin-only server function.</li>
                    <li>Admins cannot demote themselves, and the last admin cannot be removed.</li>
                  </ul>
                  <Button variant="outline" className="mt-4 gap-2" onClick={() => setTab("users")}>
                    <UserCog className="h-4 w-4" />
                    Manage users
                  </Button>
                </aside>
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
                      Send a private setup link to a new admin. They’ll confirm their name, phone
                      and password through the invitation.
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
          </main>
        </div>
      </div>
      <AlertDialog
        open={Boolean(productToDelete)}
        onOpenChange={(open) => {
          if (!open && !deletingSlug) setProductToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this product?</AlertDialogTitle>
            <AlertDialogDescription>
              {productToDelete
                ? `“${productToDelete.name}” will be removed from the store. This action cannot be undone.`
                : "This action cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(deletingSlug)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!productToDelete || Boolean(deletingSlug)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                if (productToDelete) void deleteProduct(productToDelete);
              }}
            >
              {deletingSlug ? "Deleting…" : "Confirm delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={campaignConfirmOpen} onOpenChange={(open) => !campaignSending && setCampaignConfirmOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send this campaign?</AlertDialogTitle>
            <AlertDialogDescription>
              This will email “{campaignSubject.trim()}” to {subscribedCustomers} customers who opted in. The send cannot be recalled.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="max-h-48 overflow-y-auto rounded-xl border bg-muted/30 p-3 text-sm leading-relaxed text-muted-foreground">
            {campaignBody}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={campaignSending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={campaignSending}
              onClick={(event) => {
                event.preventDefault();
                void sendCampaign();
              }}
            >
              {campaignSending ? "Sending…" : "Confirm and send"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
