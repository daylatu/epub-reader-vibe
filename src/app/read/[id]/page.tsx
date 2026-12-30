import { Suspense } from "react";
import { ReaderShell } from "@/components/reader/ReaderShell";

export default async function ReadBookPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const bookId = decodeURIComponent(id);

  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-[#F6EFE0] text-sm text-[#3B2F23]">
          Đang chuẩn bị trình đọc...
        </div>
      }
    >
      <ReaderShell bookId={bookId} />
    </Suspense>
  );
}
