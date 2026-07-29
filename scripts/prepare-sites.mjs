import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { extname, join, relative, sep } from "node:path";

const projectRoot = process.cwd();
const outputRoot = join(projectRoot, "dist");
const serverRoot = join(outputRoot, "server");
const hostingRoot = join(outputRoot, ".openai");

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.name === "server" || entry.name === ".openai") continue;
    const absolutePath = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(absolutePath)));
    } else {
      files.push(absolutePath);
    }
  }

  return files;
}

const files = await listFiles(outputRoot);
const assets = await Promise.all(
  files.map(async (absolutePath) => {
    const publicPath = `/${relative(outputRoot, absolutePath).split(sep).join("/")}`;
    const contents = await readFile(absolutePath);
    return {
      path: publicPath,
      base64: contents.toString("base64"),
      contentType:
        mimeTypes[extname(absolutePath).toLowerCase()] ?? "application/octet-stream",
    };
  }),
);

const workerSource = `const ASSETS = new Map(${JSON.stringify(
  assets.map(({ path, base64, contentType }) => [path, { base64, contentType }]),
)});

function decodeBase64(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function withSecurityHeaders(headers) {
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "SAMEORIGIN");
  return headers;
}

export default {
  async fetch(request, env) {
    if (env?.ASSETS?.fetch) {
      const platformResponse = await env.ASSETS.fetch(request);
      if (platformResponse.status !== 404) return platformResponse;
    }

    const url = new URL(request.url);
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return new Response("Bad request", { status: 400 });
    }

    if (pathname === "/") pathname = "/index.html";
    let asset = ASSETS.get(pathname);
    if (!asset && !pathname.split("/").at(-1)?.includes(".")) {
      asset = ASSETS.get("/index.html");
    }
    if (!asset) {
      return new Response("Not found", { status: 404 });
    }

    const headers = withSecurityHeaders(
      new Headers({
        "Content-Type": asset.contentType,
        "Cache-Control": pathname.includes("/assets/")
          ? "public, max-age=31536000, immutable"
          : "no-cache",
      }),
    );
    return new Response(request.method === "HEAD" ? null : decodeBase64(asset.base64), {
      status: 200,
      headers,
    });
  },
};
`;

await mkdir(serverRoot, { recursive: true });
await mkdir(hostingRoot, { recursive: true });
await writeFile(join(serverRoot, "index.js"), workerSource, "utf8");
await cp(
  join(projectRoot, ".openai", "hosting.json"),
  join(hostingRoot, "hosting.json"),
);

console.log(`Prepared Sites artifact with ${assets.length} embedded assets.`);
