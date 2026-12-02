import NotFoundPage from "@/components/seo/NotFoundPage";
import { noindexPageMetadata } from "@/lib/seo/publicMetadata";

export const metadata = noindexPageMetadata({
  title: "Page not found",
  description: "No public Lacuna page is recorded at this address.",
});

export default function NotFound() {
  return <NotFoundPage />;
}
