"use client";

import Image from "next/image";
import { useState } from "react";
import { ImageOff, Loader2, Play } from "lucide-react";
import { ImageCredit } from "./image-credit";
import { getMediaImageSrc, getVoteImageOptions, getYouTubeId } from "./media-source";

export function MediaPreview({
  alt,
  className,
  fit = "cover",
  isPlaying = false,
  eager = false,
  voteImage = false,
  loadOriginal = false,
  onPlay,
  playControl = "overlay",
  src,
}: {
  alt: string;
  className: string;
  fit?: "cover" | "contain";
  isPlaying?: boolean;
  eager?: boolean;
  voteImage?: boolean;
  loadOriginal?: boolean;
  onPlay?: () => void;
  playControl?: "overlay" | "corner";
  src: string;
}) {
  const videoId = getYouTubeId(src);
  const imageSrc = getMediaImageSrc(src);
  const thumbnail = videoId ? imageSrc : null;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [retryOriginalSrc, setRetryOriginalSrc] = useState<string | null>(null);
  const [loadedOriginal, setLoadedOriginal] = useState<string | null>(null);
  const imageOptions = voteImage ? getVoteImageOptions(src) : {
    src: imageSrc, width: 820, height: 520, unoptimized: !videoId,
  };
  const retryOriginal = retryOriginalSrc === imageSrc;
  const hasOriginalFallback = imageOptions.src !== imageSrc || !imageOptions.unoptimized;

  if (videoId && isPlaying) {
    return (
      <div className={`relative overflow-hidden bg-black ${className}`}>
        <iframe
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="absolute inset-0 size-full"
          src={`https://www.youtube.com/embed/${videoId}?autoplay=1`}
          title={alt}
        />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#edf3f6] ${className}`}>
      {!imageSrc || failedSrc === imageSrc ? (
        <div
          className="grid size-full place-content-center justify-items-center gap-2 text-[#63727c]"
          role="img"
          aria-label={`${alt} 없음`}
        >
          <ImageOff size={24} strokeWidth={1.5} aria-hidden="true" />
        </div>
      ) : (
        <Image
          key={imageSrc}
          alt={alt}
          className={`size-full ${fit === "contain" ? "object-contain" : "object-cover"}`}
          {...imageOptions}
          loading={eager ? "eager" : "lazy"}
          src={retryOriginal ? imageSrc : imageOptions.src}
          unoptimized={retryOriginal || imageOptions.unoptimized}
          onError={() => {
            // 투표용 파일이나 실시간 변환이 실패하면 원본으로 한 번 더 표시한다.
            if (voteImage && !retryOriginal && hasOriginalFallback) {
              setRetryOriginalSrc(imageSrc);
            } else {
              setFailedSrc(imageSrc);
            }
          }}
        />
      )}
      {/* 결승에서 이미 표시한 투표 사진을 유지하고 원본 로딩이 끝나면 교체한다. */}
      {loadOriginal && imageSrc && hasOriginalFallback && !retryOriginal && (
        <Image
          key={`original-${imageSrc}`}
          alt=""
          aria-hidden="true"
          src={imageSrc}
          fill
          unoptimized
          loading="eager"
          className={fit === "contain" ? "object-contain" : "object-cover"}
          style={{ opacity: loadedOriginal === imageSrc ? 1 : 0 }}
          onLoad={() => setLoadedOriginal(imageSrc)}
        />
      )}
      {thumbnail && onPlay && (
        <button
          aria-label={`${alt} 재생`}
          className={
            playControl === "corner"
              ? "absolute left-3 top-3 z-20 inline-flex min-h-10 items-center gap-2 rounded-full border border-white/20 bg-[#18212a]/90 px-3 text-[13px] font-semibold text-white"
              : "absolute inset-0 z-20 grid place-items-center bg-black/10"
          }
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onPlay?.();
          }}
        >
          {playControl === "corner" ? (
            <>
              <Play size={14} aria-hidden="true" /> 영상 재생
            </>
          ) : (
            <span className="grid size-11 place-items-center rounded-full bg-white/95 text-[#27729b] shadow-sm">
              <Play className="ml-0.5 size-5 fill-current" />
            </span>
          )}
        </button>
      )}
      {thumbnail && !onPlay && (
        <span
          className="pointer-events-none absolute inset-0 grid place-items-center bg-black/10"
          aria-hidden="true"
        >
          <Play className="size-5 fill-white text-white" />
        </span>
      )}
      {failedSrc !== imageSrc && <ImageCredit src={imageSrc} />}
    </div>
  );
}

export type LoadedThumbnail = { src: string; width: number; height: number };

export function ExpandedMedia({ alt, src, thumbnail }: { alt: string; src: string; thumbnail: LoadedThumbnail | null }) {
  const videoId = getYouTubeId(src);
  const original = getMediaImageSrc(src);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  if (videoId) {
    return (
      <iframe
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        className="block aspect-video w-full bg-black"
        src={`https://www.youtube.com/embed/${videoId}`}
        title={alt}
      />
    );
  }

  return (
    <div
      className="relative grid max-h-[72dvh] w-full place-items-center overflow-hidden bg-[#edf3f6]"
      style={{ aspectRatio: thumbnail ? `${thumbnail.width} / ${thumbnail.height}` : "4 / 3" }}
    >
      {/* 원본이 준비될 때까지 썸네일을 유지한다. 두 이미지가 같은 영역을 써서 창 크기가 바뀌지 않는다. */}
      {thumbnail && status !== "ready" && (
        <Image
          alt={status === "error" ? alt : ""}
          className="object-contain"
          fill
          loading="eager"
          src={thumbnail.src}
          unoptimized
        />
      )}
      {!thumbnail && (status === "error" || !original ? (
        <ImageOff aria-label="이미지를 불러오지 못했어요" role="img" />
      ) : status === "loading" && (
        <Loader2 className="animate-spin text-[#63727c]" aria-label="이미지 불러오는 중" role="status" />
      ))}
      {original && status !== "error" && (
        <Image
          alt={alt}
          className="object-contain"
          fill
          loading="eager"
          src={original}
          unoptimized
          style={{ opacity: status === "ready" ? 1 : 0 }}
          onLoad={() => setStatus("ready")}
          onError={() => setStatus("error")}
        />
      )}
      <ImageCredit src={original} />
    </div>
  );
}
