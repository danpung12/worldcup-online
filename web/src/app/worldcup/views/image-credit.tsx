import credits from "@/lib/image-credits.json";

export function ImageCredit({ src, compact = false }: { src: string; compact?: boolean }) {
  const credit = credits.images.find((item) => item.image_url === src);
  if (!credit || credit.author === "PIKU 제공") return null;
  const label = credit.author.includes("AniList 제공")
    ? credit.author
    : `${credit.author} · ${credit.license}`;

  return (
    <span
      className={`pointer-events-none absolute z-20 bg-black/70 px-2 py-1 text-[10px] leading-tight text-white ${
        compact
          ? "bottom-2 left-2 max-w-[calc(100%-1rem)] rounded-md wrap-anywhere"
          : "inset-x-0 bottom-0 truncate"
      }`}
      title={`${credit.title} · ${label}`}
    >
      {label}
    </span>
  );
}
