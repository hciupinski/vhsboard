import type { QueryClient } from "@tanstack/react-query";
import { sessionChangeEvent } from "./recovery-bootstrap";
import { clearOfferImageUrlCache } from "../offers/image-url-cache";

export function removeQueriesOnSessionChange(client: QueryClient) {
  const removeAdminQueries = () => {
    clearOfferImageUrlCache();
    client.removeQueries({
      predicate: ({ queryKey: [key] }) =>
        typeof key === "string" && (key === "admin" || key.startsWith("admin-")),
    });
  };
  window.addEventListener(sessionChangeEvent, removeAdminQueries);
  return () => window.removeEventListener(sessionChangeEvent, removeAdminQueries);
}
