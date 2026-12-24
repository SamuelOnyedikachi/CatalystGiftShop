import { Link, useLocation } from "@tanstack/react-router";
import logo from "@/assets/catalyst-logo.png";
import { Home, Search, ShoppingBag, LifeBuoy, ChevronLeft, MessageCircle, Truck, Gift, Sparkles, ShieldCheck, Globe2, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { useCart } from "@/lib/cart";
import { SUPPORT, type Product } from "@/lib/catalog";
import { countryCurrencyLabel, useMarket } from "@/lib/market";
import { useAuth } from "@/lib/use-auth";

export function Logo() {
  return (
    <Link to="/" className="flex min-w-0 items-center gap-2 max-[360px]:gap-1 sm:gap-3 group">
      <img
        src={logo}
        alt="Catalyst Gift Shop logo"
        width={42}
        height={42}
        className="h-10 w-10 max-[360px]:h-8 max-[360px]:w-8 sm:h-11 sm:w-11 rounded-full object-contain ring-1 ring-border group-hover:ring-gold/60 transition-all duration-300"
      />
      <div className="leading-none">
        <span className="block font-display text-base sm:text-2xl font-bold tracking-normal sm:tracking-[0.1em] text-foreground group-hover:text-gold transition-colors">
          CATALYST
        </span>
        <span className="hidden sm:block text-[9px] uppercase tracking-[0.16em] text-muted-foreground font-semibold mt-0.5">
          Luxury Gifting
        </span>
      </div>
    </Link>
  );
}

export function PageHeader({ title, back = true }: { title: string; back?: boolean }) {
  return (
    <header className="relative z-10 flex min-w-0 items-center gap-3 bg-white/95 px-4 py-3 border-b border-slate-100 sm:px-6 md:border-b-0 md:bg-transparent md:py-6">
      {back && (
        <button
          onClick={() => history.back()}
          aria-label="Back"
          className="grid h-9 w-9 place-items-center rounded-full bg-secondary hover:bg-slate-200 text-foreground transition-colors"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      <h1 className="min-w-0 break-words font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-4xl">{title}</h1>
    </header>
  );
}

export function ProductCard({ p }: { p: Product }) {
  const { formatPrice } = useMarket();
  return (
    <Link
      to="/product/$id"
      params={{ id: p.id }}
      className="group flex flex-col overflow-hidden rounded-2xl bg-white border border-slate-150 shadow-soft transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-gold/40"
    >
      <div className="relative aspect-square overflow-hidden bg-slate-50">
        <img
          src={p.image}
          alt={p.name}
          loading="lazy"
          width={816}
          height={816}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
        {!p.inStock ? (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-slate-900/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur">
            Sold out
          </span>
        ) : p.featured ? (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-gold/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur">
            Curated
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4.5 bg-white">
        <div>
          <span className="text-[11px] uppercase font-semibold tracking-[0.1em] text-muted-foreground block mb-1">
            {p.category.replace("-", " ")}
          </span>
          <p className="line-clamp-2 text-sm sm:text-base font-medium text-foreground transition-colors group-hover:text-gold leading-snug">
            {p.name}
          </p>
        </div>
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
          <p className="font-semibold text-gold text-sm sm:text-lg">{formatPrice(p.price)}</p>
          <span className="hidden sm:inline text-[11px] font-medium text-muted-foreground group-hover:text-foreground transition-colors">
            View gift →
          </span>
        </div>
      </div>
    </Link>
  );
}

const mobileNav = [
  { to: "/", label: "Home", icon: Home },
  { to: "/search", label: "Search", icon: Search },
  { to: "/cart", label: "Cart", icon: ShoppingBag },
  { to: "/support", label: "Support", icon: LifeBuoy },
  { to: "/sign-in", label: "Account", icon: UserRound },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { count } = useCart();
  const { session } = useAuth();
  const { pathname } = useLocation();
  const market = useMarket();
  const marketCountry = market.countries.find((country) => country.code === market.country)?.name ?? market.country;

  const whatsappConcierge = `https://wa.me/${SUPPORT.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent("Hello Catalyst Gift Shop, I would like assistance choosing a luxury gift.")}`;
  const countrySelector = <label className="relative flex h-9 min-w-0 max-w-[min(11rem,calc(100vw-230px))] shrink items-center gap-1 rounded-full border border-slate-200 bg-white px-2 text-[11px] sm:text-xs text-slate-700 max-[360px]:h-9 max-[360px]:w-9 max-[360px]:justify-center max-[360px]:px-0" title="Shopping country and currency. Prices use estimated reference exchange rates; checkout is charged in NGN.">
    <Globe2 className="h-3.5 w-3.5 shrink-0 text-gold" />
    <span className="sm:hidden truncate max-[360px]:hidden">{market.country} · {market.currency}</span>
    <span className="hidden sm:inline truncate">{marketCountry} · {market.currency}</span>
    <select aria-label="Shopping country and currency" value={market.country} onChange={(event) => market.setCountry(event.target.value)} className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0 focus-visible:ring-2 focus-visible:ring-gold">
      {market.countries.map((country) => <option key={country.code} value={country.code}>{country.name} · {countryCurrencyLabel(country.code)}</option>)}
    </select>
  </label>;

  return (
    <div className="flex min-h-dvh flex-col bg-white text-foreground">
      {/* Top Luxury Announcement Bar */}
      <div className="bg-slate-900 text-white text-[11px] sm:text-xs py-2 px-4 text-center font-medium tracking-[0.1em] uppercase">
        <span className="inline-flex items-center gap-2">
          <Sparkles className="h-3 w-3 text-gold" />
          <span>Worldwide Express Delivery · Hand-Tied Luxury Gift Wrapping Included</span>
          <Sparkles className="h-3 w-3 text-gold hidden sm:inline" />
        </span>
      </div>

      {/* Desktop Navigation Header */}
      <header className="sticky top-0 z-40 hidden xl:block border-b border-slate-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-20 max-w-7xl flex-wrap items-center justify-between gap-x-6 px-4 py-3 2xl:max-w-screen-2xl 2xl:flex-nowrap 2xl:gap-3 2xl:px-8 2xl:py-0">
          <Logo />

          <nav className="order-3 flex basis-full items-center justify-center gap-8 border-t border-slate-100 pt-3 2xl:order-none 2xl:basis-auto 2xl:flex-1 2xl:gap-6 2xl:border-0 2xl:pt-0">
            <Link
              to="/"
              className={`whitespace-nowrap text-sm tracking-normal font-medium transition-colors hover:text-gold ${
                pathname === "/" ? "text-gold font-semibold" : "text-slate-700"
              }`}
            >
              Home
            </Link>
            <Link
              to="/search"
              className={`whitespace-nowrap text-sm tracking-normal font-medium transition-colors hover:text-gold ${
                pathname === "/search" ? "text-gold font-semibold" : "text-slate-700"
              }`}
            >
              All Gifts
            </Link>
            <Link
              to="/category/$slug"
              params={{ slug: "flowers" }}
              className="whitespace-nowrap text-sm tracking-normal font-medium text-slate-700 transition-colors hover:text-gold"
            >
              Flowers
            </Link>
            <Link
              to="/category/$slug"
              params={{ slug: "gift-boxes" }}
              className="whitespace-nowrap text-sm tracking-normal font-medium text-slate-700 transition-colors hover:text-gold"
            >
              Gift Boxes
            </Link>
            <Link
              to="/category/$slug"
              params={{ slug: "jewelry" }}
              className="whitespace-nowrap text-sm tracking-normal font-medium text-slate-700 transition-colors hover:text-gold"
            >
              Jewelry
            </Link>
            <Link
              to="/support"
              className={`whitespace-nowrap text-sm tracking-normal font-medium transition-colors hover:text-gold ${
                pathname === "/support" ? "text-gold font-semibold" : "text-slate-700"
              }`}
            >
              Concierge
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-2 2xl:gap-2.5">
            {countrySelector}
            <Link
              to="/search"
              aria-label="Search catalog"
              className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 2xl:px-3.5 py-2 text-xs text-muted-foreground transition-colors"
            >
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <span>Search gifts…</span>
            </Link>

            <a
              href={whatsappConcierge}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-3.5 py-2 text-xs font-semibold hover:bg-emerald-100 transition-colors"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </a>

            <Link
              to="/sign-in"
              aria-label={session ? "Your account" : "Sign in to your account"}
              className="flex items-center gap-1.5 rounded-full border border-slate-200 px-2.5 2xl:px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-gold/50 hover:text-gold"
            >
              <UserRound className="h-4 w-4" />
              <span>{session ? "Account" : "Sign in"}</span>
            </Link>

            <Link
              to="/cart"
              className="relative flex items-center gap-2 rounded-full bg-slate-900 px-2.5 2xl:px-4 py-2 text-xs font-semibold text-white shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Cart</span>
              {count > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1.5 text-[10px] font-bold text-white">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-40 xl:hidden flex items-center justify-between gap-2 border-b border-slate-100 bg-white/95 px-3 sm:px-4 py-3 backdrop-blur">
        <Logo />
        <div className="flex min-w-0 shrink items-center gap-1 sm:gap-2">
          {countrySelector}
          <Link
            to="/search"
            aria-label="Search"
            className="grid h-9 w-9 place-items-center rounded-full bg-secondary text-foreground"
          >
            <Search className="h-4 w-4" />
          </Link>
          <Link
            to="/cart"
            aria-label="Cart"
            className="relative grid h-9 w-9 place-items-center rounded-full bg-slate-900 text-white"
          >
            <ShoppingBag className="h-4 w-4" />
            {count > 0 && (
              <span className="absolute -right-1 -top-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-white">
                {count}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 mx-auto w-full max-w-7xl min-w-0 pb-[calc(6rem+env(safe-area-inset-bottom))] xl:pb-16 bg-white">
        {children}
      </main>

      {/* Luxury Footer */}
      <footer className="border-t border-slate-150 bg-slate-50/70 text-slate-600 pt-12 pb-24 xl:pb-12 mt-12">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-8 pb-10 border-b border-slate-200">
            <div className="space-y-3">
              <Logo />
              <p className="text-xs text-muted-foreground leading-relaxed pt-2">
                Delivering elegance across borders. Exquisite floral arrangements, gourmet celebration cakes, luxury gift hampers, and bespoke keepsakes.
              </p>
            </div>

            <div>
              <h4 className="font-display text-base font-semibold text-slate-900 mb-3 tracking-wide">Collections</h4>
              <ul className="space-y-2 text-xs">
                <li><Link to="/category/$slug" params={{ slug: "flowers" }} className="hover:text-gold transition-colors">Flowers & Roses</Link></li>
                <li><Link to="/category/$slug" params={{ slug: "gift-boxes" }} className="hover:text-gold transition-colors">Curated Gift Boxes</Link></li>
                <li><Link to="/category/$slug" params={{ slug: "cakes" }} className="hover:text-gold transition-colors">Celebration Cakes</Link></li>
                <li><Link to="/category/$slug" params={{ slug: "jewelry" }} className="hover:text-gold transition-colors">Fine Jewelry</Link></li>
                <li><Link to="/category/$slug" params={{ slug: "personalized" }} className="hover:text-gold transition-colors">Custom Keepsakes</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-display text-base font-semibold text-slate-900 mb-3 tracking-wide">Customer Care</h4>
              <ul className="space-y-2 text-xs">
                <li><Link to="/support" className="hover:text-gold transition-colors">Help & FAQ</Link></li>
                <li><a href={whatsappConcierge} target="_blank" rel="noopener noreferrer" className="hover:text-gold transition-colors">WhatsApp Concierge</a></li>
                <li><Link to="/cart" className="hover:text-gold transition-colors">Review Cart</Link></li>
                <li><Link to="/sign-in" className="hover:text-gold transition-colors">Customer sign in</Link></li>
                <li><Link to="/sign-up" search={{ adminInvite: false }} className="hover:text-gold transition-colors">Create a customer account</Link></li>
                <li><Link to="/manage" className="hover:text-gold transition-colors">Shop Owner Access</Link></li>
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="font-display text-base font-semibold text-slate-900 tracking-wide">Worldwide Delivery</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                We coordinate with premium couriers and artisan partners worldwide to ensure flawless hand-delivery.
              </p>
              <div className="pt-1 flex items-center gap-3 text-xs text-slate-700 font-medium">
                <Truck className="h-4 w-4 text-gold" />
                <span>Tracked dispatch with delivery confirmation</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center justify-between gap-3 pt-6 text-center text-xs text-muted-foreground sm:flex-row sm:text-left">
            <p>© {new Date().getFullYear()} Catalyst Gift Shop. All rights reserved.</p>
            <div className="flex flex-col items-center gap-1 sm:items-end">
              <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 sm:justify-end"><span>Secure Payments with Paystack</span><span aria-hidden="true">·</span><span>WhatsApp Delivery Concierge</span></p>
              <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Reference exchange rates by ExchangeRate-API</a>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 xl:hidden border-t border-slate-200 bg-white/98 backdrop-blur"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="grid grid-cols-5">
          {mobileNav.map(({ to, label, icon: Icon }) => {
            const active = to === "/" ? pathname === "/" : to === "/sign-in" ? pathname === "/sign-in" || pathname === "/sign-up" : pathname.startsWith(to);
            return (
              <li key={to}>
                <Link
                  to={to}
                  className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] transition-colors ${
                    active ? "text-slate-900 font-semibold" : "text-slate-400"
                  }`}
                >
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.6} />
                  {label}
                  {to === "/cart" && count > 0 && (
                    <span className="absolute right-1/4 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-white">
                      {count}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
