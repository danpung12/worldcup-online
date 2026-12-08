"use client";

export default function PageError() {
  return (
    <main className="mx-auto max-w-lg px-5 py-12">
      <h1 role="alert" className="text-xl font-semibold">페이지를 불러오지 못했습니다.</h1>
      <button className="btn-primary mt-4" type="button" onClick={() => window.location.reload()}>
        다시 불러오기
      </button>
    </main>
  );
}
