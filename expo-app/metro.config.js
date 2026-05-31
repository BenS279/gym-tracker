const { getDefaultConfig } = require("expo/metro-config");
const http = require("http");
const https = require("https");

const config = getDefaultConfig(__dirname);

/** API server — admin UI is proxied from /admin on the Expo web dev server. */
const API_ORIGIN = (process.env.EXPO_PUBLIC_API_BASE_URL || "http://127.0.0.1:3000").replace(
  /\/$/,
  ""
);

function proxyToApi(req, res) {
  const target = new URL(req.url || "/", API_ORIGIN);
  const lib = target.protocol === "https:" ? https : http;

  const proxyReq = lib.request(
    target,
    {
      method: req.method,
      headers: {
        ...req.headers,
        host: target.host,
      },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 500, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on("error", () => {
    res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(
      "Admin panel needs the API server.\n\nStart it: cd server && npm run dev\n"
    );
  });

  req.pipe(proxyReq);
}

config.server = {
  ...config.server,
  enhanceMiddleware: (middleware) => (req, res, next) => {
    const pathname = (req.url || "").split("?")[0];
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      proxyToApi(req, res);
      return;
    }
    return middleware(req, res, next);
  },
};

module.exports = config;
