import { createFileRoute } from "@tanstack/react-router";
import { MessageCircle, Mail, Clock, Phone } from "lucide-react";
import { SUPPORT } from "@/lib/catalog";
import { PageHeader } from "@/components/shop";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "Support — Catalyst Gift Shop" },
      { name: "description", content: "Get help with gift orders, delivery and custom requests. Contact Catalyst Gift Shop for friendly customer support." },
      { property: "og:url", content: "https://catalystgiftshop.online/support" },
      { property: "og:title", content: "Support — Catalyst Gift Shop" },
      { property: "og:description", content: "Get help with gift orders, delivery and custom requests from Catalyst Gift Shop." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://catalystgiftshop.online/support" }],
  }),
  component: SupportPage,
});

function SupportPage() {
  const rows = [
    { icon: MessageCircle, label: "Telegram", value: SUPPORT.telegram, href: `https://t.me/${SUPPORT.telegram.slice(1)}` },
    { icon: Phone, label: "WhatsApp", value: SUPPORT.whatsapp, href: `https://wa.me/${SUPPORT.whatsapp.replace(/\D/g, "")}` },
    { icon: Mail, label: "Email", value: SUPPORT.email, href: `mailto:${SUPPORT.email}` },
    { icon: Clock, label: "Operating Hours", value: SUPPORT.hours },
  ];
  return (
    <div className="px-4 sm:px-6 py-2 md:py-6 max-w-4xl mx-auto space-y-6">
      <PageHeader title="Customer Support" back={false} />

      <div className="rounded-3xl bg-card border p-6 sm:p-8 shadow-soft space-y-3">
        <h2 className="font-display text-2xl font-semibold">We're here to help</h2>
        <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
          Questions about an order, customisation, or international delivery? Reach out to us through any of our direct customer service channels.
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Your package tracking link will be sent to you after dispatch. Contact us if you have any questions or haven’t received your tracking updates.
        </p>
      </div>

      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {rows.map(({ icon: Icon, label, value, href }) => {
          const inner = (
            <div className="flex items-center gap-4 rounded-2xl bg-card border p-5 shadow-soft transition-all duration-300 hover:shadow-md hover:-translate-y-0.5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent/60">
                <Icon className="h-6 w-6 text-gold" />
              </span>
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">{label}</p>
                <p className="font-semibold text-foreground text-sm sm:text-base truncate mt-0.5">{value}</p>
              </div>
            </div>
          );
          return <li key={label}>{href ? <a href={href} target="_blank" rel="noreferrer" className="block">{inner}</a> : inner}</li>;
        })}
      </ul>
    </div>
  );
}
