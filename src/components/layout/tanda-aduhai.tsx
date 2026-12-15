import { cn } from "@/lib/cn";

/**
 * Tanda huruf "A" berjalan raya milik ADUHAI. Digambar lewat CSS mask dari `/logo/aduhai-a.png`
 * sehingga warnanya mengikuti `currentColor` (putih di kotak navy, navy di latar terang).
 */
export function TandaAduhai({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block shrink-0 bg-current", className)}
      style={{
        WebkitMaskImage: "url(/logo/aduhai-a.png)",
        maskImage: "url(/logo/aduhai-a.png)",
        WebkitMaskSize: "contain",
        maskSize: "contain",
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        maskPosition: "center",
      }}
    />
  );
}
