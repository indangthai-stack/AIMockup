import "dotenv/config";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

// Get API key: prefer user-provided key from request header, fallback to server env
function getApiKey(req: express.Request): string | undefined {
  const headerKey = req.headers["x-gemini-api-key"];
  if (typeof headerKey === "string" && headerKey.trim().length > 10) {
    return headerKey.trim();
  }
  return process.env.GEMINI_API_KEY;
}

// Model candidates in priority order. Google phases out older generations for new
// accounts (e.g. "gemini-2.5-* is no longer available to new users"), so we try
// newest first and fall back gracefully.
const IMAGE_MODEL_CANDIDATES = [
  "gemini-3.5-flash-image",
  "gemini-3-pro-image-preview",
  "gemini-3.5-flash-image-preview",
  "gemini-2.5-flash-image",
  "gemini-2.5-flash-image-preview",
];

const TEXT_MODEL_CANDIDATES = [
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-flash-latest",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
];

function isModelUnavailableError(msg: string): boolean {
  const m = msg.toLowerCase();
  return (
    m.includes("not_found") ||
    m.includes("404") ||
    m.includes("no longer available") ||
    m.includes("is not found") ||
    m.includes("not supported")
  );
}

// Try each candidate model in order; skip models that don't exist / aren't
// available for this account, and surface the first "real" error (quota, etc).
async function generateWithModelFallback(
  ai: GoogleGenAI,
  candidates: string[],
  request: Omit<Parameters<GoogleGenAI["models"]["generateContent"]>[0], "model">
): Promise<{ response: any; model: string }> {
  let lastError: any = null;
  for (const model of candidates) {
    try {
      const response = await ai.models.generateContent({ model, ...request } as any);
      return { response, model };
    } catch (e: any) {
      const msg = e?.message || String(e);
      lastError = e;
      if (isModelUnavailableError(msg)) {
        console.warn(`Model ${model} unavailable for this key, trying next candidate...`);
        continue; // try next model
      }
      throw e; // real error (quota, invalid key, bad request) -> stop
    }
  }
  throw lastError || new Error("No available model found for this API key.");
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));

  // API Route: Check API Key health & image-generation quota
  app.post("/api/check-key", async (req, res) => {
    const apiKey = getApiKey(req);
    if (!apiKey) {
      return res.json({ ok: false, status: "no_key", message: "Chưa có API Key." });
    }

    const ai = new GoogleGenAI({ apiKey });

    // Step 1: Verify key validity with a tiny text call (tries multiple model generations)
    let workingTextModel = "";
    try {
      const { model } = await generateWithModelFallback(ai, TEXT_MODEL_CANDIDATES, { contents: "hi" });
      workingTextModel = model;
    } catch (e: any) {
      const msg = e?.message || String(e);
      if (msg.includes("API_KEY_INVALID") || msg.includes("API key not valid")) {
        return res.json({ ok: false, status: "invalid_key", message: "API Key không hợp lệ. Vui lòng kiểm tra lại key (bắt đầu bằng AIza...)." });
      }
      if (msg.includes("429") || msg.toUpperCase().includes("RESOURCE_EXHAUSTED")) {
        return res.json({ ok: false, status: "text_quota_exhausted", message: "Key hợp lệ nhưng đã hết quota (kể cả model text). Có thể key này đang bị dùng nhiều nơi, hoặc tài khoản bị giới hạn." });
      }
      return res.json({ ok: false, status: "error", message: `Lỗi khi kiểm tra key: ${msg.substring(0, 300)}` });
    }

    // Step 2: Verify image-generation quota with a minimal image call (tries multiple model generations)
    try {
      const { model } = await generateWithModelFallback(ai, IMAGE_MODEL_CANDIDATES, {
        contents: "A tiny red dot on white background",
      });
      return res.json({ ok: true, status: "ok", message: `Key hoạt động tốt! Có quyền tạo ảnh với model ${model} (text: ${workingTextModel}). ✅` });
    } catch (e: any) {
      const msg = e?.message || String(e);
      if (msg.includes("429") || msg.toUpperCase().includes("RESOURCE_EXHAUSTED")) {
        return res.json({
          ok: false,
          status: "image_quota_zero",
          message: "Key HỢP LỆ nhưng KHÔNG có quota tạo ảnh. Gói miễn phí thường có quota tạo ảnh = 0 hoặc rất thấp. Cách khắc phục: (1) Bật Billing (liên kết thẻ) cho project Google Cloud gắn với key tại console.cloud.google.com — vẫn có hạn mức miễn phí hàng tháng; hoặc (2) Thử tạo key mới từ tài khoản Google khác.",
        });
      }
      if (isModelUnavailableError(msg)) {
        return res.json({ ok: false, status: "model_unavailable", message: "Key hợp lệ nhưng không có model tạo ảnh nào khả dụng cho tài khoản/khu vực của bạn (đã thử các model Gemini 3.5 và 2.5)." });
      }
      return res.json({ ok: false, status: "image_error", message: `Key hợp lệ (text OK với ${workingTextModel}) nhưng lỗi khi thử tạo ảnh: ${msg.substring(0, 300)}` });
    }
  });

  // API Route for Image Generation
  app.post("/api/generate", async (req, res) => {
    try {
      const { prompt, image, modelImage, aspectRatio } = req.body;
      
      if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
      }

      const apiKey = getApiKey(req);
      if (!apiKey) {
        return res.status(401).json({ error: "Chưa có Gemini API Key. Vui lòng bấm nút Cài đặt API Key (biểu tượng chìa khóa góc trên bên phải) và dán API key của bạn vào (lấy miễn phí tại aistudio.google.com/apikey)." });
      }

      const ai = new GoogleGenAI({ apiKey });

      console.log(`Generating image with prompt: ${prompt.substring(0, 50)}...`);

      const parts: any[] = [{ text: prompt }];

      if (image && image.data && image.mimeType) {
        parts.unshift({
          inlineData: {
            data: image.data,
            mimeType: image.mimeType,
          },
        });
      }

      if (modelImage && modelImage.data && modelImage.mimeType) {
        parts.push({
          inlineData: {
            data: modelImage.data,
            mimeType: modelImage.mimeType,
          },
        });
      }

      const { response, model: usedModel } = await generateWithModelFallback(ai, IMAGE_MODEL_CANDIDATES, {
        contents: {
          parts: parts,
        },
        config: {
          imageConfig: {
            aspectRatio: aspectRatio || "3:4"
          }
        },
      });
      console.log(`Image generated with model: ${usedModel}`);

      let foundImage = null;
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          foundImage = `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
          break;
        }
      }

      if (foundImage) {
        res.json({ imageUrl: foundImage });
      } else {
        res.status(500).json({ error: "Failed to generate image. No image data received." });
      }

    } catch (error: any) {
      const errorStr = typeof error === 'string' ? error : (error?.message || JSON.stringify(error) || '');
      console.warn("Backend image generation fallback initiated:", errorStr);
      
      // Return a general error message so client-side fallback automatically takes over
      res.status(400).json({ 
        error: errorStr || "Internal server error" 
      });
    }
  });

  // API Route for Logo Vectorization (SVG Generation)
  app.post("/api/vectorize", async (req, res) => {
    try {
      const { image, promptSVG } = req.body;

      if (!image || !image.data || !image.mimeType) {
        return res.status(400).json({ error: "Image data and mimeType are required" });
      }

      const apiKey = getApiKey(req);
      if (!apiKey) {
        return res.status(401).json({ error: "Chưa có Gemini API Key. Vui lòng bấm nút Cài đặt API Key (biểu tượng chìa khóa góc trên bên phải) và dán API key của bạn vào (lấy miễn phí tại aistudio.google.com/apikey)." });
      }

      const ai = new GoogleGenAI({ apiKey });

      console.log(`Vectorizing logo with prompt: ${promptSVG || "Default vectorize prompt"}`);

      const { response } = await generateWithModelFallback(ai, TEXT_MODEL_CANDIDATES, {
        contents: [
          {
            inlineData: {
              data: image.data,
              mimeType: image.mimeType,
            },
          },
          {
            text: `Bạn là một chuyên gia đồ họa số hóa, thiết kế và đồ lại vector (Pro Logo Vectorizer & Calligrapher & Artist).
Hãy phân tích hình của logo hoặc nét bút vẽ/chữ viết thô khách hàng dán lên, trích xuất nét vẽ và chữ viết trong ảnh một cách thông minh nhất.
Dựa trên hình ảnh thô hoặc chữ viết đó kết hợp với yêu cầu mô tả ý tưởng của nhà thiết kế, hãy phục dựng, cải tiến và thiết kế mới hoàn toàn thành một mã nguồn SVG vô cùng nghệ thuật, sắc nét, tối giản, cân đối và hoàn mỹ dán được ngay lên áo.

Mô tả yêu cầu và ý tưởng thiết kế đặc thù từ nhà thiết kế: "${promptSVG || "Vẽ lại logo này dạng SVG vector màu bóng mịn mượt dán lên áo thun có độ phẳng đẹp"}"

Yêu cầu kỹ thuật cực kỳ nghiêm ngặt:
- KHÔNG bao gồm các thẻ hiển thị nền (background rect / circle) ngoài cùng làm bít màu nền áo. Nền gốc bắt buộc phải TRONG SUỐT (transparent) để dán chuẩn chỉnh lên mọi màu áo thun.
- Sử dụng các hình vẽ vector thuần túy như <path>, <g>, <text>, <circle>, <rect>, <polygon>, <ellipse>, <defs>, <linearGradient>. Tuyệt đối KHÔNG được dùng thẻ <image> để nhúng ảnh pixels vào.
- Nếu có chữ hoặc kí tự đặc biệt, vui lòng vẽ/đồ uốn lượn sắc sảo mềm mại thành các thẻ <path> mượt mà, hoặc sử dụng thẻ <text> với font chữ hệ thống sang trọng hiện đại. Logo nét mảnh hoặc nét dày phải đồng bộ tuyệt đối không bị méo mó lồi lõm răng cưa.
- Định dạng viewBox, width, height vừa vặn gọn gàng và ôm sát logo không tạo khoảng trắng dư thừa quá nhiều.
- Trả về DUY NHẤT mã nguồn SVG thô bắt đầu bằng thẻ <svg> và kết thúc bằng thẻ </svg>. Không bọc mã này trong bất kỳ dấu block code markdown nào khác (như \`\`\`xml hay \`\`\`), không viết thêm bất cứ ghi chú, lời khuyên hay lời chào mừng nào.`
          }
        ]
      });

      const text = response.text || '';
      res.json({ svgText: text });

    } catch (error: any) {
      const errorStr = error?.message || typeof error === 'string' ? error : JSON.stringify(error) || '';
      console.warn("Backend vectorization fallback initiated:", errorStr);
      if (error?.message?.includes("API key not valid") || error?.status === "INVALID_ARGUMENT") {
        return res.status(400).json({ 
          error: "Your Gemini API Key is invalid or missing. Please click the Settings (gear) icon in the top right, go to Secrets, and update your GEMINI_API_KEY with a valid key." 
        });
      }
      res.status(400).json({ error: errorStr || "Internal server error" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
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
