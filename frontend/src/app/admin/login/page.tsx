import { redirect } from "next/navigation";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const params = new URLSearchParams({ mode: "admin" });
  if (typeof next === "string") params.set("next", next);
  redirect(`/login?${params}`);
}
