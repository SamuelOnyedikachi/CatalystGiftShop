import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ImagePlus, Loader2, LogOut, Star, Trash2, Send, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import "@lovable.dev/cloud-auth-js/styles.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shop";
import { managerAccess, managerProducts, uploadProductPhotos, editProductPhotos } from "@/lib/manage.functions";
import { MAX_PRODUCT_IMAGES, trackingSchema, trackingWhatsapp } from "@/lib/product-images";

export const Route = createFileRoute("/manage")({
  head: () => ({ meta: [
    { title: "Shop owner — Catalyst Gift Shop" },
    { name: "description", content: "Private product photography and customer tracking links for Catalyst Gift Shop." },
    { property: "og:title", content: "Shop owner — Catalyst Gift Shop" },
    { property: "og:description", content: "Manage gift photographs and share package tracking links." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex,nofollow" },
  ] }),
  component: ManagePage,
});

function ManagePage() {
  const [session, setSession] = useState<{ id: string; email: string | undefined } | null>();
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"photos" | "tracking">("photos");
  const [tracking, setTracking] = useState({ phone: "", reference: "", url: "" });
  const [share, setShare] = useState("");
  const client = useQueryClient();
  const accessFn = useServerFn(managerAccess);
  const productsFn = useServerFn(managerProducts);
  const uploadFn = useServerFn(uploadProductPhotos);
  const editFn = useServerFn(editProductPhotos);
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => { if (active) setSession(data.session ? { id: data.session.user.id, email: data.session.user.email } : null); });
    const { data } = supabase.auth.onAuthStateChange((event, current) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setSession(current ? { id: current.user.id, email: current.user.email } : null);
        if (!current) client.removeQueries({ queryKey: ["manager"] });
      }
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [client]);
  const access = useQuery({ queryKey: ["manager", "access", session?.id], queryFn: () => accessFn(), enabled: Boolean(session), retry: false });
  const products = useQuery({ queryKey: ["manager", "products", session?.id], queryFn: () => productsFn(), enabled: access.data === true, retry: false });
  const product = products.data?.find((p) => p.slug === selected);
  const signIn = async (provider: "google" | "lovable") => {
    setBusy(true);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/manage` });
      if (result.error) toast.error(result.error.message);
    } catch { toast.error("Sign-in failed. Please try again."); } finally { setBusy(false); }
  };
  const mutate = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try { await task(); await Promise.all([client.invalidateQueries({ queryKey: ["manager", "products"] }), client.invalidateQueries({ queryKey: ["catalog"] })]); toast.success("Product photos saved"); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not save photos"); }
    finally { setBusy(false); }
  };
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-2 md:py-6">
      <PageHeader title="Shop owner" />
      <div className="space-y-6 pt-2">
        {session === undefined ? <Loader2 aria-label="Checking sign-in" className="animate-spin" /> : !session ? <div className="max-w-md mx-auto space-y-3 py-12 rounded-3xl bg-card border p-6 sm:p-8 shadow-soft">
          <h2 className="font-display text-2xl font-semibold">Owner sign-in</h2>
          <Button disabled={busy} onClick={() => signIn("google")} className="w-full">Continue with Google</Button>
          <Button disabled={busy} onClick={() => signIn("lovable")} className="lovable-auth-button w-full">Continue with Lovable</Button>
        </div> : <>
          <div className="flex items-center justify-between gap-2 border-b pb-4"><p className="min-w-0 break-words text-sm text-muted-foreground">{session.email}</p><Button variant="ghost" size="icon" title="Sign out" aria-label="Sign out" onClick={() => supabase.auth.signOut()}><LogOut /></Button></div>
          {access.isPending ? <Loader2 aria-label="Checking owner access" className="animate-spin" /> : access.error ? <div><p>Owner access could not be checked.</p><Button variant="outline" onClick={() => access.refetch()}><RefreshCw /> Retry</Button></div> : !access.data ? <p role="status">This account has not been authorised as a shop owner yet.</p> : <>
            <div role="tablist" aria-label="Owner tools" className="flex border-b"><Button role="tab" aria-selected={tab === "photos"} variant={tab === "photos" ? "secondary" : "ghost"} onClick={() => setTab("photos")}><ImagePlus /> Product photos</Button><Button role="tab" aria-selected={tab === "tracking"} variant={tab === "tracking" ? "secondary" : "ghost"} onClick={() => setTab("tracking")}><Send /> Tracking</Button></div>
            {tab === "photos" ? <section className="space-y-4">
              <h2 className="font-display text-2xl font-semibold">Product photos</h2>
              <Input aria-label="Search products" placeholder="Search products…" value={search} onChange={(e) => setSearch(e.target.value)} />
              {products.isPending ? <Loader2 aria-label="Loading products" className="animate-spin" /> : products.error ? <><p>Products could not be loaded.</p><Button onClick={() => products.refetch()} variant="outline"><RefreshCw /> Retry</Button></> : <>
                <label htmlFor="manage-product" className="block text-sm font-medium">Product</label>
                <select id="manage-product" value={selected} onChange={(e) => setSelected(e.target.value)} className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="">Choose a product</option>{products.data?.filter((p) => p.slug === selected || p.name.toLowerCase().includes(search.toLowerCase())).map((p) => <option key={p.slug} value={p.slug}>{p.name}{p.hidden ? " (hidden)" : ""}</option>)}</select>
                {product && <>
                  <p className="text-sm text-muted-foreground">{product.photos.length} / {MAX_PRODUCT_IMAGES} photos · JPG, PNG, WEBP · 5MB each</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">{product.photos.map((photo, index) => <div key={photo.path} className="space-y-2">
                    <img src={photo.url} alt={`${product.name} — photo ${index + 1}`} className="aspect-square w-full rounded-md bg-muted object-cover" />
                    <div className="flex justify-between"><Button disabled={busy || index === 0} variant="outline" size="sm" title="Set as cover photo" onClick={() => mutate(() => editFn({ data: { slug: product.slug, path: photo.path, action: "cover" } }))}><Star />{index === 0 ? "Cover" : "Set cover"}</Button><Button disabled={busy || product.photos.length <= 1} variant="ghost" size="icon" aria-label={`Remove product photo ${index + 1}`} title="Remove photo" onClick={() => { if (window.confirm("Remove this product photo?")) mutate(() => editFn({ data: { slug: product.slug, path: photo.path, action: "remove" } })); }}><Trash2 /></Button></div>
                  </div>)}</div>
                  <Button disabled={busy || product.photos.length >= MAX_PRODUCT_IMAGES} variant="outline" className="w-full" onClick={() => document.getElementById("owner-photos")?.click()}>{busy ? <Loader2 className="animate-spin" /> : <ImagePlus />} Upload photos</Button>
                  <input id="owner-photos" aria-label="Upload product photos" type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(event) => {
                    const files = Array.from(event.target.files ?? []); event.target.value = "";
                    if (!files.length) return;
                    const form = new FormData(); form.append("slug", product.slug); files.forEach((file) => form.append("files", file));
                    mutate(() => uploadFn({ data: form }));
                  }} />
                </>}
              </>}
            </section> : <form className="space-y-4 max-w-xl" onSubmit={(event) => {
              event.preventDefault(); const result = trackingSchema.safeParse(tracking);
              if (!result.success) { toast.error(result.error.issues[0]?.message ?? "Check tracking details"); return; }
              setShare(trackingWhatsapp(result.data));
            }}>
              <h2 className="font-display text-2xl font-semibold">Send package tracking</h2>
              {([ ["phone", "Customer’s WhatsApp number", "+1…"], ["reference", "Customer / package reference", ""], ["url", "Tracking link", "https://…"] ] as const).map(([key, label, placeholder]) => <div key={key} className="space-y-1.5"><label htmlFor={`tracking-${key}`} className="text-sm font-medium">{label}</label><Input id={`tracking-${key}`} type={key === "phone" ? "tel" : key === "url" ? "url" : "text"} required value={tracking[key]} placeholder={placeholder} onChange={(e) => { setTracking((current) => ({ ...current, [key]: e.target.value })); setShare(""); }} /></div>)}
              <Button type="submit" className="w-full"><Send /> Prepare tracking message</Button>
              {share && <Button asChild variant="outline" className="w-full"><a href={share} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a></Button>}
            </form>}
          </>}
        </>}
      </div>
    </div>
  );
}