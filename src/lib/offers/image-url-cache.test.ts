import { installPasswordRecoveryHandler } from "../auth/recovery-bootstrap";
import { resolveOfferImageUrls } from "./sign-image-urls";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import type { AuthChangeEvent, Session, SupabaseClient } from "@supabase/supabase-js";
import {
  clearOfferImageUrlCache,
  removeOfferImageUrl,
  imageUrlsFreshUntil,
} from "./image-url-cache";
import { removeQueriesOnSessionChange } from "../auth/session-cache";
import { OfferRepositoryError } from "./offer-repository-error";

const sign = vi.hoisted(() => vi.fn());
vi.mock("../supabase", () => ({
  supabase: { storage: { from: () => ({ createSignedUrls: sign }) } },
}));

const response = (paths: string[], token: string) => ({
  data: paths.map((path) => ({
    path,
    signedUrl: `https://storage.example/${path}?token=${token}`,
  })),
  error: null,
});
const minute = 60_000;

afterEach(() => {
  clearOfferImageUrlCache();
  sign.mockReset();
  vi.useRealTimers();
});

describe("offer image signatures", () => {
  it("shares only overlapping paths across concurrent batches and isolates admin signatures", async () => {
    sign.mockImplementation((paths: string[]) => response(paths, String(sign.mock.calls.length)));
    const [first, second, admin] = await Promise.all([
      resolveOfferImageUrls("public", ["a", "a", "b"]),
      resolveOfferImageUrls("public", ["b", "c"]),
      resolveOfferImageUrls("admin", ["b"]),
    ]);
    expect(sign.mock.calls).toEqual([
      [["a", "b"], 3600],
      [["c"], 3600],
      [["b"], 3600],
    ]);
    expect(first.get("b")).toBe(second.get("b"));
    expect(first.get("b")).not.toBe(admin.get("b"));
    expect(await resolveOfferImageUrls("public", ["b", "c"])).toEqual(second);
    expect(sign).toHaveBeenCalledTimes(3);
  });

  it("refreshes at 45 minutes and limits metadata freshness to the original signature lifetime", async () => {
    vi.useFakeTimers();
    sign.mockImplementation((paths: string[]) => response(paths, String(sign.mock.calls.length)));
    const started = Date.now();
    const urls = await resolveOfferImageUrls("public", ["a"]);
    expect(imageUrlsFreshUntil(urls)! - started).toBe(45 * minute);
    vi.setSystemTime(started + 44 * minute);
    expect(await resolveOfferImageUrls("public", ["a"])).toEqual(urls);
    expect(imageUrlsFreshUntil(urls)! - Date.now()).toBe(minute);
    vi.setSystemTime(started + 45 * minute);
    expect(await resolveOfferImageUrls("public", ["a"])).not.toEqual(urls);
    expect(sign).toHaveBeenCalledTimes(2);
  });

  it("retries missing, malformed and failed paths, ignoring unrequested rows", async () => {
    sign
      .mockResolvedValueOnce({
        data: [
          ...response(["ok", "extra"], "one").data,
          { path: "bad", signedUrl: "http://insecure.example" },
        ],
        error: null,
      })
      .mockRejectedValueOnce(new Error("network"))
      .mockImplementation((paths: string[]) => response(paths, "two"));
    const paths = ["ok", "bad", "missing"];
    expect([...(await resolveOfferImageUrls("public", paths)).keys()]).toEqual(["ok"]);
    await expect(resolveOfferImageUrls("public", paths)).rejects.toBeInstanceOf(
      OfferRepositoryError,
    );
    expect((await resolveOfferImageUrls("public", [...paths, "extra"])).size).toBe(4);
    expect(sign.mock.calls.map(([batch]) => batch)).toEqual([
      paths,
      ["bad", "missing"],
      ["bad", "missing", "extra"],
    ]);
  });

  it("discards invalidated in-flight results and preserves a newer signature for the same path", async () => {
    let finish!: (value: ReturnType<typeof response>) => void;
    const pending = new Promise<ReturnType<typeof response>>((resolve) => {
      finish = resolve;
    });
    sign
      .mockReturnValueOnce(pending)
      .mockImplementation((paths: string[]) => response(paths, "new"));
    const old = resolveOfferImageUrls("admin", ["a", "b"]);
    removeOfferImageUrl("a");
    const fresh = await resolveOfferImageUrls("admin", ["a"]);
    finish(response(["a", "b"], "old"));
    expect([...(await old).keys()]).toEqual(["b"]);
    expect(await resolveOfferImageUrls("admin", ["a"])).toEqual(fresh);
    expect(sign).toHaveBeenCalledTimes(2);
  });

  it("clears signatures and admin queries on logout, including a sign-out from another tab", async () => {
    let emit!: (event: AuthChangeEvent, session: Session | null) => void;
    installPasswordRecoveryHandler({
      auth: {
        onAuthStateChange: (listener: typeof emit) => {
          emit = listener;
          return { data: { subscription: { unsubscribe: vi.fn() } } };
        },
      },
    } as unknown as SupabaseClient);
    const client = new QueryClient();
    const unsubscribe = removeQueriesOnSessionChange(client);
    try {
      client.setQueryData(["admin-offer-gallery", "id"], ["private-image"]);
      client.setQueryData(["published-offers", "trip"], []);
      sign.mockImplementation((paths: string[]) => response(paths, String(sign.mock.calls.length)));
      const original = await resolveOfferImageUrls("admin", ["a"]);
      emit("SIGNED_OUT", null);
      expect(client.getQueryData(["admin-offer-gallery", "id"])).toBeUndefined();
      expect(client.getQueryData(["published-offers", "trip"])).toEqual([]);
      expect(await resolveOfferImageUrls("admin", ["a"])).not.toEqual(original);
    } finally {
      unsubscribe();
    }
  });
});
