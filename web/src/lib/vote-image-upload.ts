const previewName = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:webp|png|jpg)$/i;
const extensions: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };
const marker = "#pickon-vote=";

// 후보의 기존 URL 한 칸에 같은 폴더의 투표용 파일 이름만 덧붙인다.
// URL 조각은 HTTP 요청에 포함되지 않아 기존 화면도 그대로 원본을 열 수 있다.
export function linkVoteImage(original: string, preview: string) {
  if (original === preview) return original + marker + "original";
  const filename = preview.slice(preview.lastIndexOf("/") + 1);
  if (!previewName.test(filename) || new URL(filename, original).href !== preview) return original;
  return original + marker + filename;
}

export function readVoteImage(source: string) {
  const index = source.indexOf(marker);
  if (index < 0 || !source.startsWith("https://")) return null;
  const original = source.slice(0, index);
  const filename = source.slice(index + marker.length);
  if (filename === "original") return { original, preview: original };
  if (!previewName.test(filename)) return null;
  return { original, preview: original.slice(0, original.lastIndexOf("/") + 1) + filename };
}

// PNG의 애니메이션 청크는 첫 이미지 데이터 앞에 있고 WebP는 확장 헤더에 애니메이션 비트가 있다.
async function isAnimated(file: File) {
  if (file.type === "image/webp") {
    const header = new DataView(await file.slice(0, 21).arrayBuffer());
    return header.byteLength >= 21 && header.getUint32(12) === 0x56503858 && (header.getUint8(20) & 2) !== 0;
  }
  if (file.type !== "image/png") return false;
  const chunks = new DataView(await file.arrayBuffer());
  for (let pos = 8; pos + 12 <= chunks.byteLength; pos += chunks.getUint32(pos) + 12) {
    const type = chunks.getUint32(pos + 4);
    if (type === 0x6163544c) return true; // acTL
    if (type === 0x49444154) break; // IDAT
  }
  return false;
}

// 정지 사진은 작성자의 브라우저에서 한 번만 축소하고, 애니메이션은 원본 프레임을 유지한다.
export async function makeVoteImage(file: File): Promise<File | null> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || await isAnimated(file)) return null;
  const url = URL.createObjectURL(file);
  const canvas = document.createElement("canvas");
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 640 / image.naturalWidth, 1280 / image.naturalHeight);
    if (scale === 1 && file.size <= 64_000) return file;
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.75));
    let blob = await encode("image/webp");
    // WebP 인코딩을 지원하지 않는 브라우저에서도 JPEG 또는 투명 PNG로 저장한다.
    if (blob?.type !== "image/webp" && file.type === "image/jpeg") blob = await encode("image/jpeg");
    if (!blob) return null;
    if (scale === 1 && blob.size >= file.size) return file;
    const extension = extensions[blob.type];
    return extension ? new File([blob], `vote.${extension}`, { type: blob.type }) : null;
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = canvas.height = 0;
  }
}
