import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { productImages } from "@/lib/product-images";

export function ProductGallery({ product }: { product: { name: string; image: string; images?: string[] } }) {
  const images = productImages(product);
  const [selected, setSelected] = useState(0);
  const index = Math.min(selected, Math.max(0, images.length - 1));
  const move = (delta: number) => setSelected((index + delta + images.length) % images.length);
  return <div className="relative">
    <div className="relative" onTouchStart={(event) => { event.currentTarget.dataset['startX'] = String(event.touches[0]?.clientX ?? 0); }} onTouchEnd={(event) => {
      const delta = (event.changedTouches[0]?.clientX ?? 0) - Number(event.currentTarget.dataset['startX'] ?? 0);
      if (images.length > 1 && Math.abs(delta) > 50) move(delta < 0 ? 1 : -1);
    }}>
      <img src={images[index] ?? ""} alt={`${product.name}${images.length > 1 ? ` — photo ${index + 1}` : ""}`} width={816} height={816} className="aspect-square w-full bg-muted object-cover" />
      {images.length > 1 && <>
        <Button variant="secondary" size="icon" aria-label="Previous product photo" onClick={() => move(-1)} className="absolute left-3 top-1/2 rounded-full"><ChevronLeft /></Button>
        <Button variant="secondary" size="icon" aria-label="Next product photo" onClick={() => move(1)} className="absolute right-3 top-1/2 rounded-full"><ChevronRight /></Button>
        <span aria-live="polite" className="absolute bottom-3 right-3 rounded-full bg-background/90 px-3 py-1 text-xs">{index + 1} / {images.length}</span>
      </>}
    </div>
    {images.length > 1 && <div className="flex gap-2 overflow-x-auto px-5 py-3 pb-8">
      {images.map((url, i) => <Button key={url} variant="ghost" aria-label={`View product photo ${i + 1}`} aria-pressed={index === i} onClick={() => setSelected(i)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-md p-0 ${index === i ? "ring-2 ring-ring" : "opacity-60"}`}><img src={url} alt="" className="h-full w-full object-cover" /></Button>)}
    </div>}
  </div>;
}