// 공개 페이지의 서버 조회와 브라우저 API 프록시가 동일한 백엔드를 사용한다.
const legacyUrl = process.env.NEXT_PUBLIC_API_URL;
export const backendOrigin = (
  process.env.BACKEND_API_URL ??
  (legacyUrl && /^https?:\/\//.test(legacyUrl) ? legacyUrl : undefined) ??
  (process.env.NODE_ENV === "production" ? "https://worldcupapi.duckdns.org" : "http://localhost:4000")
).replace(/\/+$/, "");
