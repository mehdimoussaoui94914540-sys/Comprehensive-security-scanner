import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Security Headers
  app.use(helmet({
    contentSecurityPolicy: false, // Disable CSP for Vite dev server compatibility
    crossOriginEmbedderPolicy: false,
  }));

  // Rate Limiting
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 100, // Limit each IP to 100 requests per windowMs
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: "Too many requests, please try again later." }
  });
  app.use("/api/", limiter);

  app.use(express.json());

  // Proxy endpoint to fetch file content from URL to bypass CORS
  app.post("/api/proxy-fetch", async (req, res) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: "URL is required" });

    // Basic SSRF Protection: Only allow http/https and block local/internal IPs
    try {
      const parsedUrl = new URL(url);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        return res.status(400).json({ error: "Invalid protocol. Only http and https are allowed." });
      }

      // Block common internal/private IP ranges
      const hostname = parsedUrl.hostname.toLowerCase();
      const privateRanges = [
        'localhost', '127.0.0.1', '0.0.0.0', '::1',
        '10.', '172.16.', '172.17.', '172.18.', '172.19.', '172.20.', '172.21.', '172.22.', '172.23.', '172.24.', '172.25.', '172.26.', '172.27.', '172.28.', '172.29.', '172.30.', '172.31.',
        '192.168.', '169.254.'
      ];
      
      if (privateRanges.some(range => hostname.startsWith(range) || hostname === range)) {
        return res.status(403).json({ error: "Access to internal/private addresses is prohibited." });
      }

      const response = await fetch(url, {
        headers: {
          'Range': 'bytes=0-1048575', // Request first 1MB
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      });

      if (!response.ok) {
        // If Range is not supported, try full fetch
        const fullResponse = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
          }
        });
        if (!fullResponse.ok) throw new Error(`Failed to fetch: ${fullResponse.statusText}`);
        
        const buffer = await fullResponse.arrayBuffer();
        const contentType = fullResponse.headers.get('content-type') || 'application/octet-stream';
        const contentLength = parseInt(fullResponse.headers.get('content-length') || '0', 10);
        
        // Return base64 encoded data
        const base64Data = Buffer.from(buffer).toString('base64');
        return res.json({ 
          data: base64Data, 
          contentType, 
          contentLength: contentLength || buffer.byteLength 
        });
      }

      const buffer = await response.arrayBuffer();
      const contentType = response.headers.get('content-type') || 'application/octet-stream';
      const contentLength = parseInt(response.headers.get('content-length') || '0', 10);
      
      const base64Data = Buffer.from(buffer).toString('base64');
      res.json({ 
        data: base64Data, 
        contentType, 
        contentLength: contentLength || buffer.byteLength 
      });
    } catch (error) {
      console.error("Proxy fetch error:", error);
      res.status(500).json({ error: "Failed to fetch URL content" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
