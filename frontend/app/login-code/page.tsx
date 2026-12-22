import { redirect } from "next/navigation";
import { destination } from "../routes";
import type { PageProps } from "../account-page";

// Preserve old bookmarks without accepting login codes.
export default async function Page({ searchParams }: PageProps) {
  redirect("/login?next=" + encodeURIComponent(destination((await searchParams).next)));
}
