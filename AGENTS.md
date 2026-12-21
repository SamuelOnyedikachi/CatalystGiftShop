<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep hosted payment destinations in a shared browser-safe module; external payment navigation must not create orders, clear the cart, or mark payment as verified because a redirect is not payment proof.
- Retry module-import failures with a full document reload, not router invalidation, because browsers can cache failed imports; ordinary page failures should retain in-place retry.
- Keep delivery validation in the browser-safe delivery module and gate hosted payment links behind validated recipient review for the current cart; checkout collects a WhatsApp delivery request, not a persisted order or verified payment.
- Derive country selector groups from the complete delivery address directory in the browser-safe delivery module; grouping and searching must never remove a destination from the underlying directory.
- Store product gallery paths on products, resolve private storage paths to signed URLs for public catalog reads, and use a shared gallery component for customer browsing.
- Website photo management uses Cloud sign-in and an explicitly assigned user_roles admin row; every management server function must recheck this role, with no automatic privilege assignment from emails or signup metadata.
- Keep manual tracking messages browser-safe and unpersisted; sharing a link does not establish delivery status or create an order.
- Use country metadata formats for delivery summaries and normalise postal codes before validation; preserve locality/district inputs even when the destination format omits their token.
- Address autocomplete lives in browser-safe src/lib/address-search.ts (Photon/OpenStreetMap, keyless, filtered to the selected country); suggestions only fill fields when picked and never bypass deliverySchema validation, so manual entry always works.
