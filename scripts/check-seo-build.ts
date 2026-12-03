import { canonicalStaticPath, staticPaths } from "../src/lib/static-paths";
import { access, readdir, readFile, stat } from "node:fs/promises";
import { join, relative } from "node:path";

import sharp from "sharp";
import { SOCIAL_IMAGES, type SocialImage } from "../src/lib/social-images";
import { getSeoConfigFrom } from "../src/lib/env";

const signedUrlPattern = /(?:[?&]token=|x-amz-|\/object\/sign\/)/i;
const offerDetailOutputPattern = /^(?:wyjazdy|obozy)\/[^/]+\/index\.html$/;

type CheckSeoBuildInput = {
  outputDirectory: string;
  siteUrl: string;
  indexing: boolean;
};

const outputFileForPath = (outputDirectory: string, path: string): string =>
  path === "/" ? join(outputDirectory, "index.html") : join(outputDirectory, path, "index.html");

const ensureFile = async (filename: string, description: string): Promise<void> => {
  try {
    await access(filename);
  } catch {
    throw new Error(`Brakuje ${description}: ${filename}`);
  }
};

const extractSingle = (html: string, pattern: RegExp, label: string, path: string): string => {
  const matches = [...html.matchAll(pattern)];
  if (matches.length !== 1 || !matches[0]?.[1]?.trim()) {
    throw new Error(`${path}: oczekiwano dokładnie jednego ${label}.`);
  }

  return matches[0][1].trim();
};

const extractCanonical = (html: string, path: string): string => {
  const tags = html.match(/<link\b[^>]*>/gi) ?? [];
  const canonicals = tags
    .filter((tag) => /\brel=["']canonical["']/i.test(tag))
    .map((tag) => tag.match(/\bhref=["']([^"']+)["']/i)?.[1])
    .filter((value): value is string => Boolean(value));

  if (canonicals.length !== 1) {
    throw new Error(`${path}: oczekiwano dokładnie jednego canonical.`);
  }

  return canonicals[0]!;
};

const listOutputFiles = async (directory: string): Promise<string[]> => {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const filename = join(directory, entry.name);
      return entry.isDirectory() ? listOutputFiles(filename) : [filename];
    }),
  );
  return nested.flat();
};

const socialByPath: Record<string, SocialImage> = {
  "/": SOCIAL_IMAGES.home,
  "/o-nas": SOCIAL_IMAGES.about,
  "/wyjazdy": SOCIAL_IMAGES.trips,
  "/eventy": SOCIAL_IMAGES.events,
  "/obozy": SOCIAL_IMAGES.camps,
  "/kontakt": SOCIAL_IMAGES.contact,
  "/wypozyczalnia": SOCIAL_IMAGES.trips,
};
async function checkSocialImage(
  html: string,
  path: string,
  origin: string,
  outputDirectory: string,
): Promise<void> {
  const image = socialByPath[path] ?? SOCIAL_IMAGES.offers;
  const meta = (attribute: "property" | "name", key: string) =>
    extractSingle(
      html,
      new RegExp(
        `<meta\\b[^>]*\\b${attribute}=["']${key}["'][^>]*\\bcontent=["']([^"']+)["'][^>]*>`,
        "gi",
      ),
      key,
      path,
    );
  if (
    meta("property", "og:image") !== `${origin}${image.path}` ||
    meta("name", "twitter:image") !== `${origin}${image.path}` ||
    meta("property", "og:image:width") !== "1200" ||
    meta("property", "og:image:height") !== "630" ||
    meta("property", "og:image:type") !== "image/jpeg" ||
    meta("name", "twitter:card") !== "summary_large_image"
  )
    throw new Error(`${path}: nieprawidłowy obraz udostępniania.`);
  meta("property", "og:image:alt");
  const filename = join(outputDirectory, image.path);
  await ensureFile(filename, "obrazu OG");
  const metadata = await sharp(filename).metadata();
  if (
    metadata.width !== 1200 ||
    metadata.height !== 630 ||
    metadata.format !== "jpeg" ||
    (await stat(filename)).size > 300 * 1024
  )
    throw new Error(`${path}: nieprawidłowy plik OG.`);
}

const expectedCanonical = (siteUrl: string, path: string): string =>
  `${siteUrl}${canonicalStaticPath(path)}`;

export const checkSeoBuild = async ({
  outputDirectory,
  siteUrl,
  indexing,
}: CheckSeoBuildInput): Promise<void> => {
  const { siteUrl: origin } = getSeoConfigFrom({
    VITE_SITE_URL: siteUrl,
    VITE_SEO_INDEXING: indexing ? "true" : "false",
  });
  const expectedRobots = indexing ? "index, follow" : "noindex, nofollow";
  const paths = staticPaths;
  const outputFiles = await listOutputFiles(outputDirectory);

  if (
    outputFiles.some((filename) => relative(outputDirectory, filename).split("/").includes("admin"))
  ) {
    throw new Error("Artefakt builda nie może zawierać strony /admin.");
  }
  if (
    outputFiles.some((filename) =>
      offerDetailOutputPattern.test(relative(outputDirectory, filename)),
    )
  ) {
    throw new Error("Artefakt builda nie może zawierać statycznych szczegółów ofert.");
  }

  for (const path of paths) {
    const filename = outputFileForPath(outputDirectory, path);
    await ensureFile(filename, `statycznego pliku dla ${path}`);
    const html = await readFile(filename, "utf8");

    if (path === "/") {
      const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i)?.[1] ?? "";
      const tags = (head.match(/<meta\b[^>]*>/gi) ?? []).filter((tag) =>
        /\bname\s*=\s*["']facebook-domain-verification["']/i.test(tag),
      );
      const content = tags[0]?.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1];
      if (tags.length !== 1 || content !== "rq18uq7mc0652t9yyr7x1ser66d07c") {
        throw new Error(`${path}: nieprawidłowy facebook-domain-verification w head.`);
      }
    }

    if (!/<html\b[^>]*\blang=["']pl["']/i.test(html)) {
      throw new Error(`${path}: html musi mieć lang=pl.`);
    }
    extractSingle(html, /<title[^>]*>([^<]+)<\/title>/gi, "title", path);
    extractSingle(
      html,
      /<meta\b[^>]*\bname=["']description["'][^>]*\bcontent=["']([^"']+)["'][^>]*>/gi,
      "description",
      path,
    );
    const robots = extractSingle(
      html,
      /<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["']([^"']+)["'][^>]*>/gi,
      "robots",
      path,
    );
    if (robots !== expectedRobots) {
      throw new Error(`${path}: nieprawidłowa wartość robots.`);
    }
    if (extractCanonical(html, path) !== expectedCanonical(origin, path)) {
      throw new Error(`${path}: canonical nie jest prawidłowym URL-em kanonicznym.`);
    }
    const ogUrl = extractSingle(
      html,
      /<meta\b[^>]*\bproperty=["']og:url["'][^>]*\bcontent=["']([^"']+)["'][^>]*>/gi,
      "og:url",
      path,
    );
    if (ogUrl !== expectedCanonical(origin, path)) {
      throw new Error(`${path}: og:url nie jest prawidłowym URL-em kanonicznym.`);
    }
    if (signedUrlPattern.test(html)) {
      throw new Error(`${path}: HTML zawiera podpisany URL Storage.`);
    }
    await checkSocialImage(html, path, origin, outputDirectory);
  }

  const sitemapPath = join(outputDirectory, "sitemap.xml");
  const robotsPath = join(outputDirectory, "robots.txt");
  const shellPath = join(outputDirectory, "_shell", "app.html");
  const adminShellPath = join(outputDirectory, "_shell", "admin.html");
  const redirectsPath = join(outputDirectory, "_redirects");
  await Promise.all([
    ensureFile(sitemapPath, "sitemapy"),
    ensureFile(robotsPath, "robots.txt"),
    ensureFile(shellPath, "shella SPA"),
    ensureFile(adminShellPath, "shella administratora"),
    ensureFile(redirectsPath, "przekierowań"),
  ]);
  for (const [filename, expected] of [
    [shellPath, expectedRobots],
    [adminShellPath, "noindex, nofollow"],
  ] as const) {
    const html = await readFile(filename, "utf8");
    const content = extractSingle(
      html,
      /<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["']([^"']+)["'][^>]*>/gi,
      "robots",
      filename,
    );
    if (content !== expected || signedUrlPattern.test(html))
      throw new Error(`${filename}: nieprawidłowy robots lub podpisany URL.`);
  }
  const publicShell = await readFile(shellPath, "utf8");
  if (/<link\b[^>]*\brel=["']canonical["']/i.test(publicShell))
    throw new Error("Shell publiczny nie może narzucać canonical.");
  await checkSocialImage(publicShell, "offers", origin, outputDirectory);
  const [sitemap, robots] = await Promise.all([
    readFile(sitemapPath, "utf8"),
    readFile(robotsPath, "utf8"),
  ]);
  const redirects = await readFile(redirectsPath, "utf8");
  const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]!);

  if (
    sitemapUrls.length !== paths.length ||
    sitemapUrls.some(
      (url) => !new Set<string>(paths.map(canonicalStaticPath)).has(url.slice(origin.length)),
    )
  ) {
    throw new Error("Sitemap zawiera niekanoniczny URL albo pomija stronę publiczną.");
  }
  if (sitemapUrls.some((url) => !url.startsWith(origin) || url.includes("/admin"))) {
    throw new Error("Sitemap zawiera niedozwolony URL.");
  }
  if (!robots.includes("Disallow: /admin") || !robots.includes(`Sitemap: ${origin}/sitemap.xml`)) {
    throw new Error("robots.txt nie zawiera wymaganej konfiguracji crawlerów.");
  }
  const dynamicRouteRewrites = [
    "/wyjazdy/:slug /_shell/app 200",
    "/obozy/:slug /_shell/app 200",
    "/admin /_shell/admin 200",
    "/admin/* /_shell/admin 200",
  ];
  if (dynamicRouteRewrites.some((rewrite) => !redirects.includes(rewrite))) {
    throw new Error("Przekierowania nie kierują dynamicznych adresów do shella SPA.");
  }
};

if (import.meta.main) {
  const config = getSeoConfigFrom(import.meta.env);
  await checkSeoBuild({
    outputDirectory: ".output/public",
    siteUrl: config.siteUrl,
    indexing: config.indexing,
  });
}
