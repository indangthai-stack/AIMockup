import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));

  // API Route for Image Generation
  app.post("/api/generate", async (req, res) => {
    try {
      const { prompt, image, modelImage, aspectRatio } = req.body;
      
      if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(400).json({ error: "GEMINI_API_KEY is not configured on the server. Please add your API key in the App Settings." });
      }

      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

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

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: parts,
        },
        config: {
          imageConfig: {
            aspectRatio: aspectRatio || "3:4"
          }
        },
      });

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

      if (!process.env.GEMINI_API_KEY) {
        return res.status(400).json({ error: "GEMINI_API_KEY is not configured on the server. Please add your API key in the App Settings." });
      }

      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      console.log(`Vectorizing logo with prompt: ${promptSVG || "Default vectorize prompt"}`);

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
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
