import catalog from "@/lib/vote-image-catalog.json";
import { readVoteImage } from "@/lib/vote-image-upload";

const preparedImages = new Set(catalog.files);

export function getYouTubeId(url: string) {
  return url.match(/(?:embed\/|watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/)?.[1] ?? null;
}

export function getMediaImageSrc(src: string) {
  const videoId = getYouTubeId(src);
  return videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : readVoteImage(src)?.original ?? src;
}

// 투표 카드와 미리 받기가 동일한 너비의 파일을 선택하도록 표시 크기를 공유한다.
// 모바일은 두 장을 나란히 표시하고, 데스크톱은 솔로 화면에서 카드 폭이 가장 크다.
export function getVoteImageOptions(source: string) {
  const uploaded = readVoteImage(source);
  if (uploaded) return { src: uploaded.preview, width: 640, height: 406, unoptimized: true };
  const src = getMediaImageSrc(source);
  const filename = src.startsWith(catalog.sourcePrefix) ? src.slice(catalog.sourcePrefix.length) : "";
  // 배포에 포함된 사진은 첫 투표부터 변환 없이 표시한다. 사진이 교체되면 기존 변환 경로를 쓴다.
  if (preparedImages.has(filename)) {
    return { src: `/vote-images/${filename}.webp`, width: 640, height: 406, unoptimized: true };
  }
  return {
    src,
    width: 820,
    height: 520,
    sizes: "(max-width: 767px) calc(50vw - 12px), (max-width: 1320px) calc(50vw - 24px), 636px",
    unoptimized: !/^https:\/\/(?:[a-z\d-]+\.r2\.dev|images\.unsplash\.com|img\.youtube\.com)\//i.test(src),
  };
}
