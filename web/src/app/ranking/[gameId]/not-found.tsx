import Link from "next/link";

export default function RankingNotFound() {
  return (
    <main className="mx-auto max-w-lg px-5 py-12">
      <h1 className="text-xl font-semibold">월드컵을 찾을 수 없습니다.</h1>
      <Link className="mt-4 inline-block underline" href="/">월드컵 목록으로</Link>
    </main>
  );
}
