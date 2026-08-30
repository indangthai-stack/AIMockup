import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Upload, Wand2, Image as ImageIcon, Download, Loader2, X, RefreshCw, Plus, Save, FolderOpen, Trash2, SlidersHorizontal, Sparkles, Check, KeyRound } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Rnd } from 'react-rnd';
import * as htmlToImage from 'html-to-image';
import localforage from 'localforage';
import { removeBackground } from '@imgly/background-removal';

interface Overlay {
  id: string;
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  colorMode?: 'original' | 'white' | 'black';
  stroke?: 'none' | 'white' | 'black';
}

interface SavedDesign {
  id: string;
  timestamp: number;
  name: string;
  thumbnail: string | null;
  state: any;
}

const PRESETS = [
  { label: 'Trắng Sọc Đỏ (To & Nhỏ)', main: '#ffffff', collar: '#ffffff', trim: '#ffffff', trimStyle: 'Double Stripes (Thick & Thin)', secondary: '#ef4444', third: '#ef4444' },
  { label: 'Trắng Sọc Xanh Đen (Polo)', main: '#ffffff', collar: '#ffffff', trim: '#ffffff', trimStyle: 'Double Stripes (Thick & Thin)', secondary: '#1d4ed8', third: '#18181b' },
  { label: 'Trắng Sọc Xanh Dương', main: '#ffffff', collar: '#ffffff', trim: '#ffffff', trimStyle: 'Double Stripes', secondary: '#1d4ed8', third: '#1d4ed8' },
  { label: 'Trắng Sọc Xanh Đỏ', main: '#ffffff', collar: '#ffffff', trim: '#ffffff', trimStyle: 'Double Stripes', secondary: '#0f172a', third: '#ef4444' },
  { label: 'Trắng tinh', main: '#ffffff', collar: '#ffffff', trim: '#ffffff', trimStyle: 'Solid' },
  { label: 'Đen huyền bí', main: '#18181b', collar: '#18181b', trim: '#18181b', trimStyle: 'Solid' },
  { label: 'Xanh Navy - Trắng', main: '#0f172a', collar: '#0f172a', trim: '#ffffff', trimStyle: 'Single Stripe' },
  { label: 'Đỏ Đô - Đen', main: '#7f1d1d', collar: '#7f1d1d', trim: '#18181b', trimStyle: 'Single Stripe' },
  { label: 'Xanh Blue - 2 Sọc', main: '#1d4ed8', collar: '#1d4ed8', trim: '#ffffff', trimStyle: 'Double Stripes', secondary: '#ef4444' },
  { label: 'Xám - Đen', main: '#71717a', collar: '#18181b', trim: '#18181b', trimStyle: 'Solid' },
  { label: 'Vàng - Đen', main: '#facc15', collar: '#18181b', trim: '#18181b', trimStyle: 'Solid' },
];

const QUICK_COLORS = ['#ffffff', '#18181B', '#E4E4E7', '#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#1D4ED8'];

const MODEL_PROMPTS = [
  { id: 'asia_m', label: '👨🏻 Nam Châu Á', prompt: 'Người mẫu nam châu á, độ tuổi thanh niên, dáng người thể thao khỏe khoắn, nét mặt sáng sủa rạng rỡ' },
  { id: 'asia_f', label: '👩🏻 Nữ Châu Á', prompt: 'Người mẫu nữ châu á, độ tuổi thanh niên, tóc dài buông xõa tự nhiên, nụ cười tươi tắn năng động' },
  { id: 'euro_m', label: '👨🏼 Nam Châu Âu', prompt: 'Người mẫu nam thanh niên châu âu, tóc sáng màu, thân hình cân đối, phong thái lịch lãm' },
  { id: 'euro_f', label: '👩🏼 Nữ Châu Âu', prompt: 'Người mẫu nữ thanh niên châu âu, dáng cao thanh thoát, vẻ ngoài sang trọng thanh lịch' },
  { id: 'child_b', label: '👦🏻 Bé Nam VN', prompt: 'Bé trai người Việt Nam, 10 tuổi, tóc ngắn gọn gàng thông minh vui vẻ' },
  { id: 'child_g', label: '👧🏻 Bé Nữ VN', prompt: 'Bé gái người Việt Nam, 10 tuổi, nét trong sáng vô tư dễ thương' },
];

export default function App() {
  const [image, setImage] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  
  const [shirtType, setShirtType] = useState('Polo');
  const [displayStyle, setDisplayStyle] = useState('Model');
  const [shirtFit, setShirtFit] = useState('Standard');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [isBlank, setIsBlank] = useState(true);
  const [hasSideSlits, setHasSideSlits] = useState(false);
  const [mainColor, setMainColor] = useState('#ffffff');
  const [applyMainColor, setApplyMainColor] = useState(false);
  const [isGradient, setIsGradient] = useState(false);
  const [secondaryMainColor, setSecondaryMainColor] = useState('#3b82f6');
  const [gradientDirection, setGradientDirection] = useState('top-to-bottom');
  const [collarColor, setCollarColor] = useState('#000000');
  const [applyCollarColor, setApplyCollarColor] = useState(false);
  const [sleeveColor, setSleeveColor] = useState('#000000');
  const [applySleeveColor, setApplySleeveColor] = useState(false);
  const [placketColor, setPlacketColor] = useState('#ffffff');
  const [applyPlacketColor, setApplyPlacketColor] = useState(false);
  const [secondaryTrimColor, setSecondaryTrimColor] = useState('#ff0000');
  const [stripeColor1, setStripeColor1] = useState('#ffffff');
  const [stripeColor2, setStripeColor2] = useState('#ff0000');
  const [stripeColor3, setStripeColor3] = useState('#000000');
  const [trimStyle, setTrimStyle] = useState('Solid');
  const [facePrompt, setFacePrompt] = useState('');
  const [additionalPrompt, setAdditionalPrompt] = useState('');
  
  const [modelImage, setModelImage] = useState<string | null>(null);
  const [modelMimeType, setModelMimeType] = useState<string | null>(null);

  const [overlays, setOverlays] = useState<Overlay[]>([]);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isRemovingBg, setIsRemovingBg] = useState<string | null>(null);
  
  // Save/Load states
  const [savedDesigns, setSavedDesigns] = useState<SavedDesign[]>([]);
  const [showSavedList, setShowSavedList] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const modelInputRef = useRef<HTMLInputElement>(null);
  const overlayInputRef = useRef<HTMLInputElement>(null);
  const compositionRef = useRef<HTMLDivElement>(null);

  const [activeTab, setActiveTab] = useState<'generate' | 'design'>('generate');
  const [feedback, setFeedback] = useState<string | null>(null);
  const feedbackTimeoutRef = useRef<any>(null);

  // Logo Vector Trace & Processing Suite States
  const [selectedOverlayIdForEdit, setSelectedOverlayIdForEdit] = useState<string | null>(null);
  const [isProcessingModalOpen, setIsProcessingModalOpen] = useState(false);
  const [processingThreshold, setProcessingThreshold] = useState(128);
  const [extractionMode, setExtractionMode] = useState<'darkText' | 'lightText' | 'chromaKey'>('darkText');
  const [chromaColor, setChromaColor] = useState('#ffffff');
  const [chromaTolerance, setChromaTolerance] = useState(40);
  const [traceFillColor, setTraceFillColor] = useState('#ffffff');
  const [isGeneratingVectorAI, setIsGeneratingVectorAI] = useState(false);
  const [promptSVG, setPromptSVG] = useState("Vẽ lại logo này dạng SVG vector màu bóng mịn mượt dán lên áo thun có độ phẳng đẹp");

  // Sanitize API key: strip whitespace, zero-width/invisible chars and anything not valid
  // in an HTTP header. Google API keys only contain A-Z a-z 0-9 _ -
  const sanitizeApiKey = (raw: string): string => (raw || '').replace(/[^A-Za-z0-9_-]/g, '');

  // Google phases out older model generations for new accounts ("gemini-2.5-* is no
  // longer available to new users"), so try newest first and fall back gracefully.
  const IMAGE_MODEL_CANDIDATES = ['gemini-3.5-flash-image', 'gemini-3-pro-image-preview', 'gemini-3.5-flash-image-preview', 'gemini-2.5-flash-image', 'gemini-2.5-flash-image-preview'];
  const TEXT_MODEL_CANDIDATES = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'];

  const isModelUnavailableError = (msg: string): boolean => {
    const m = (msg || '').toLowerCase();
    return m.includes('not_found') || m.includes('404') || m.includes('no longer available') || m.includes('is not found') || m.includes('not supported');
  };

  const generateWithModelFallback = async (ai: any, candidates: string[], request: any): Promise<any> => {
    let lastError: any = null;
    for (const model of candidates) {
      try {
        return await ai.models.generateContent({ model, ...request });
      } catch (e: any) {
        lastError = e;
        if (isModelUnavailableError(e?.message || String(e))) {
          console.warn(`Model ${model} không khả dụng, thử model kế tiếp...`);
          continue;
        }
        throw e;
      }
    }
    throw lastError || new Error('Không có model nào khả dụng cho API key này.');
  };

  // Gemini API Key management (stored locally in the browser)
  const [geminiApiKey, setGeminiApiKey] = useState<string>(() => {
    try { return sanitizeApiKey(localStorage.getItem('gemini_api_key') || ''); } catch { return ''; }
  });
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [isCheckingKey, setIsCheckingKey] = useState(false);
  const [keyCheckResult, setKeyCheckResult] = useState<{ ok: boolean; status: string; message: string } | null>(null);

  const checkApiKey = async () => {
    const rawKey = apiKeyInput.trim() || geminiApiKey;
    const key = sanitizeApiKey(rawKey);
    if (!key) {
      alert('Vui lòng dán API Key vào ô trước khi kiểm tra.');
      return;
    }
    if (key !== rawKey.trim()) {
      // Key contained invisible/invalid characters (common when copy-pasting) - auto-clean
      setApiKeyInput(key);
    }
    if (!key.startsWith('AIza')) {
      setKeyCheckResult({ ok: false, status: 'format_error', message: `Key không đúng định dạng. API Key của Google luôn bắt đầu bằng "AIza" (key hiện tại bắt đầu bằng "${key.substring(0, 6)}..."). Hãy kiểm tra lại bạn đã copy đúng key từ aistudio.google.com/apikey chưa.` });
      return;
    }
    setIsCheckingKey(true);
    setKeyCheckResult(null);
    try {
      const res = await fetch('/api/check-key', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': key,
        },
      });
      const data = await res.json();
      setKeyCheckResult(data);
    } catch (e: any) {
      setKeyCheckResult({ ok: false, status: 'network_error', message: `Lỗi kết nối server: ${e?.message || e}` });
    } finally {
      setIsCheckingKey(false);
    }
  };

  const saveApiKey = () => {
    const key = sanitizeApiKey(apiKeyInput);
    if (!key) {
      alert('Vui lòng dán API Key hợp lệ (bắt đầu bằng "AIza...").');
      return;
    }
    if (!key.startsWith('AIza')) {
      alert('Key không đúng định dạng. API Key của Google luôn bắt đầu bằng "AIza". Hãy kiểm tra lại bạn đã copy đúng key từ aistudio.google.com/apikey chưa.');
      return;
    }
    setApiKeyInput(key);
    try { localStorage.setItem('gemini_api_key', key); } catch {}
    setGeminiApiKey(key);
    setKeyCheckResult(null);
    setShowApiKeyModal(false);
    showFeedback('Đã lưu API Key thành công! Bây giờ bạn có thể tạo ảnh. 🔑✅');
  };

  const clearApiKey = () => {
    try { localStorage.removeItem('gemini_api_key'); } catch {}
    setGeminiApiKey('');
    setApiKeyInput('');
    setKeyCheckResult(null);
    showFeedback('Đã xóa API Key khỏi trình duyệt.');
  };

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!isProcessingModalOpen || !selectedOverlayIdForEdit) return;

    const overlay = overlays.find(o => o.id === selectedOverlayIdForEdit);
    if (!overlay) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Match full high-resolution properties
      canvas.width = img.width;
      canvas.height = img.height;

      // Draw original image onto offscreen canvas
      ctx.drawImage(img, 0, 0);

      try {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;

        const hexToRgb = (hex: string) => {
          const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
          const fullHex = hex.replace(shorthandRegex, (_, r, g, b) => r + r + g + g + b + b);
          const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(fullHex);
          return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
          } : { r: 255, g: 255, b: 255 };
        };

        const fillRgb = hexToRgb(traceFillColor);
        const keyRgb = hexToRgb(chromaColor);

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i+1];
          const b = data[i+2];
          const a = data[i+3];

          if (a === 0) continue;

          // Compute luminance (standard rec601 formula)
          const luminance = 0.299 * r + 0.587 * g + 0.114 * b;

          if (extractionMode === 'darkText') {
            // Pick dark shades (dark text) and erase bright ones
            if (luminance < processingThreshold) {
              data[i] = fillRgb.r;
              data[i+1] = fillRgb.g;
              data[i+2] = fillRgb.b;
              data[i+3] = 255;
            } else {
              data[i+3] = 0;
            }
          } else if (extractionMode === 'lightText') {
            // Pick bright shades (white/accent text) and erase dark background
            if (luminance >= processingThreshold) {
              data[i] = fillRgb.r;
              data[i+1] = fillRgb.g;
              data[i+2] = fillRgb.b;
              data[i+3] = 255;
            } else {
              data[i+3] = 0;
            }
          } else if (extractionMode === 'chromaKey') {
            // Selective background color eraser
            const diffR = r - keyRgb.r;
            const diffG = g - keyRgb.g;
            const diffB = b - keyRgb.b;
            const distance = Math.sqrt(diffR * diffR + diffG * diffG + diffB * diffB);

            if (distance < chromaTolerance) {
              data[i+3] = 0;
            }
          }
        }

        ctx.putImageData(imgData, 0, 0);
      } catch (err) {
        console.error("Canvas pixel error:", err);
      }
    };
    img.src = overlay.src;
  }, [
    selectedOverlayIdForEdit,
    processingThreshold,
    extractionMode,
    chromaColor,
    chromaTolerance,
    traceFillColor,
    isProcessingModalOpen,
    overlays
  ]);

  const saveProcessedLogo = () => {
    const canvas = canvasRef.current;
    if (!canvas || !selectedOverlayIdForEdit) return;
    
    try {
      const processedDataUrl = canvas.toDataURL('image/png');
      setOverlays(prev => prev.map(o => o.id === selectedOverlayIdForEdit ? { ...o, src: processedDataUrl } : o));
      setIsProcessingModalOpen(false);
      setSelectedOverlayIdForEdit(null);
      showFeedback("Đã xử lý & chuẩn hóa nét Logo thành công! ✨");
    } catch (err) {
      console.error(err);
      alert("Đã có lỗi xảy ra khi lưu ảnh từ canvas.");
    }
  };

  const handleAIVectorizeLogo = async () => {
    if (!selectedOverlayIdForEdit) return;
    const overlay = overlays.find(o => o.id === selectedOverlayIdForEdit);
    if (!overlay) return;

    setIsGeneratingVectorAI(true);
    try {
      let base64Data = overlay.src;
      if (base64Data.startsWith('blob:')) {
        const res = await fetch(base64Data);
        const blob = await res.blob();
        const reader = new FileReader();
        base64Data = await new Promise((resolve) => {
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(blob);
        });
      }
      
      const cleanBase64 = base64Data.split(',')[1];
      const mimeType = base64Data.split(';')[0].split(':')[1];

      let svgText = '';

      try {
        // Call server-side /api/vectorize
        const serverRes = await fetch('/api/vectorize', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(geminiApiKey ? { 'x-gemini-api-key': geminiApiKey } : {}),
          },
          body: JSON.stringify({
            image: {
              data: cleanBase64,
              mimeType: mimeType,
            },
            promptSVG: promptSVG,
          }),
        });

        if (!serverRes.ok) {
          const errorData = await serverRes.json();
          throw new Error(errorData.error || 'Lỗi khi kết nối với server.');
        }

        const data = await serverRes.json();
        svgText = data.svgText || '';
      } catch (serverError: any) {
        console.warn("Lỗi server-side vectorize, tự động chuyển sang chế độ Client-Side Fallback:", serverError);

        if (!geminiApiKey) {
          setShowApiKeyModal(true);
          throw new Error('Chưa có Gemini API Key. Vui lòng nhập API Key để sử dụng tính năng AI (lấy miễn phí tại aistudio.google.com/apikey).');
        }

        // Use client-side direct SDK with the user's API key
        const ai = new GoogleGenAI({ apiKey: geminiApiKey });
        
        const response = await generateWithModelFallback(ai, TEXT_MODEL_CANDIDATES, {
          contents: [
            {
              inlineData: {
                data: cleanBase64,
                mimeType: mimeType,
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
        
        svgText = response.text || '';
      }

      svgText = svgText.trim();
      
      // Secondary filter in case markdown block is generated
      if (svgText.startsWith('```')) {
        svgText = svgText.replace(/^```(xml|svg)?/i, '').replace(/```$/i, '').trim();
      }

      if (svgText.toLowerCase().includes('<svg')) {
        const svgDataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svgText)}`;
        setOverlays(prev => prev.map(o => o.id === selectedOverlayIdForEdit ? { ...o, src: svgDataUrl } : o));
        setIsProcessingModalOpen(false);
        setSelectedOverlayIdForEdit(null);
        showFeedback("AI đã đồ lại Vector thành công! Logo của bạn giờ là dạng SVG siêu sắc nét không sợ vỡ hình! 🚀");
      } else {
        alert("Lỗi: AI không trả về mã SVG hợp lệ. Hãy thử điều chỉnh ảnh hoặc dùng phương pháp Trích xuất thủ công.");
      }
    } catch (err: any) {
      console.error("AI Trace Error:", err);
      alert(`Đã xảy ra lỗi khi kết nối AI đồ lại hình ảnh: ${err.message || err}`);
    } finally {
      setIsGeneratingVectorAI(false);
    }
  };

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    if (feedbackTimeoutRef.current) {
      clearTimeout(feedbackTimeoutRef.current);
    }
    feedbackTimeoutRef.current = setTimeout(() => {
      setFeedback(null);
    }, 4500);
  };

  useEffect(() => {
    loadSavedDesigns();
    return () => {
      if (feedbackTimeoutRef.current) {
        clearTimeout(feedbackTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      let hasImage = false;
      let imageFile: File | null = null;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.indexOf('image') !== -1) {
          hasImage = true;
          imageFile = item.getAsFile();
          break;
        }
      }

      if (hasImage && imageFile) {
        // Prevent default browser paste behavior for image data
        e.preventDefault();
        
        const reader = new FileReader();
        reader.onloadend = () => {
          const pastedSrc = reader.result as string;
          
          // If we are currently on the "design" tab and have a shirt image ready,
          // paste it as a custom logo layout / design overlay!
          if ((activeTab === 'design' || !isBlank) && (image || generatedImage)) {
            setOverlays(prev => [
              ...prev,
              {
                id: Math.random().toString(36).substring(7),
                src: pastedSrc,
                x: 100,
                y: 100,
                width: 150,
                height: 150,
              }
            ]);
            showFeedback("Đã dán Logo thành công! 🎨 Bạn có thể điều chỉnh vị trí và kích thước trên áo.");
          } else {
            // Otherwise, paste it as the main clothing template background image!
            setImage(pastedSrc);
            setMimeType(imageFile!.type);
            setGeneratedImage(null);
            showFeedback("Đã dán ảnh áo thành công! 🎉 Giờ bạn có thể bắt đầu thiết kế thêm.");
          }
        };
        reader.readAsDataURL(imageFile);
      }
    };

    document.addEventListener('paste', handleGlobalPaste);
    window.addEventListener('paste', handleGlobalPaste);
    return () => {
      document.removeEventListener('paste', handleGlobalPaste);
      window.removeEventListener('paste', handleGlobalPaste);
    };
  }, [activeTab, image, generatedImage, isBlank]);

  const loadSavedDesigns = async () => {
    try {
      const designs: SavedDesign[] = [];
      await localforage.iterate((value: SavedDesign, key: string) => {
        if (key.startsWith('design_')) designs.push(value);
      });
      designs.sort((a, b) => b.timestamp - a.timestamp);
      setSavedDesigns(designs);
    } catch (err) {
      console.error("Error loading designs", err);
    }
  };

  const saveCurrentDesign = async () => {
    setIsSaving(true);
    try {
      const stateToSave = {
        shirtType, displayStyle, shirtFit, aspectRatio, isBlank, hasSideSlits,
        mainColor, applyMainColor, isGradient, secondaryMainColor, gradientDirection,
        collarColor, applyCollarColor, sleeveColor, applySleeveColor,
        placketColor, applyPlacketColor, trimStyle, stripeColor1, stripeColor2, stripeColor3, facePrompt, additionalPrompt,
        image, mimeType, generatedImage, modelImage, modelMimeType, overlays
      };

      let thumbnail = generatedImage || image;

      const newDesign: SavedDesign = {
        id: `design_${Date.now()}`,
        timestamp: Date.now(),
        name: `Thiết kế ${new Date().toLocaleString()}`,
        thumbnail,
        state: stateToSave
      };

      await localforage.setItem(newDesign.id, newDesign);
      await loadSavedDesigns();
    } catch (err) {
      console.error("Error saving design", err);
      alert("Không thể lưu thiết kế. Có thể do thiếu dung lượng.");
    } finally {
      setIsSaving(false);
    }
  };

  const loadDesignState = (state: any) => {
    if (state.shirtType) setShirtType(state.shirtType);
    if (state.displayStyle) setDisplayStyle(state.displayStyle);
    if (state.shirtFit) setShirtFit(state.shirtFit);
    if (state.aspectRatio) setAspectRatio(state.aspectRatio);
    if (state.isBlank !== undefined) setIsBlank(state.isBlank);
    if (state.hasSideSlits !== undefined) setHasSideSlits(state.hasSideSlits);
    if (state.mainColor) setMainColor(state.mainColor);
    if (state.applyMainColor !== undefined) setApplyMainColor(state.applyMainColor);
    if (state.isGradient !== undefined) setIsGradient(state.isGradient);
    if (state.secondaryMainColor) setSecondaryMainColor(state.secondaryMainColor);
    if (state.gradientDirection) setGradientDirection(state.gradientDirection);
    if (state.collarColor) setCollarColor(state.collarColor);
    if (state.applyCollarColor !== undefined) setApplyCollarColor(state.applyCollarColor);
    if (state.sleeveColor) setSleeveColor(state.sleeveColor);
    if (state.applySleeveColor !== undefined) setApplySleeveColor(state.applySleeveColor);
    if (state.placketColor) setPlacketColor(state.placketColor);
    if (state.applyPlacketColor !== undefined) setApplyPlacketColor(state.applyPlacketColor);
    if (state.secondaryTrimColor) setSecondaryTrimColor(state.secondaryTrimColor);
    if (state.trimStyle) setTrimStyle(state.trimStyle);
    if (state.stripeColor1) setStripeColor1(state.stripeColor1);
    if (state.stripeColor2) setStripeColor2(state.stripeColor2);
    if (state.stripeColor3) setStripeColor3(state.stripeColor3);
    if (state.facePrompt !== undefined) setFacePrompt(state.facePrompt);
    if (state.additionalPrompt !== undefined) setAdditionalPrompt(state.additionalPrompt);
    if (state.image !== undefined) setImage(state.image);
    if (state.mimeType !== undefined) setMimeType(state.mimeType);
    if (state.generatedImage !== undefined) setGeneratedImage(state.generatedImage);
    if (state.modelImage !== undefined) setModelImage(state.modelImage);
    if (state.modelMimeType !== undefined) setModelMimeType(state.modelMimeType);
    if (state.overlays) setOverlays(state.overlays);
    setShowSavedList(false);
  };

  const deleteDesign = async (id: string) => {
    try {
      await localforage.removeItem(id);
      await loadSavedDesigns();
    } catch (err) {
      console.error("Error deleting design", err);
    }
  };

  const applyPreset = (preset: typeof PRESETS[0]) => {
    setMainColor(preset.main);
    setCollarColor(preset.collar);
    setSleeveColor(preset.trim);
    setTrimStyle(preset.trimStyle as any);
    if (preset.secondary) {
      setStripeColor1(preset.secondary);
      setSecondaryTrimColor(preset.secondary); // legacy
    }
    if (preset.third) {
      setStripeColor2(preset.third);
    }
    setApplyMainColor(true);
    setApplyCollarColor(true);
    setApplySleeveColor(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
        setMimeType(file.type);
        setGeneratedImage(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setImage(null);
    setMimeType(null);
    setGeneratedImage(null);
    setOverlays([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleModelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setModelImage(reader.result as string);
        setModelMimeType(file.type);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeModelImage = () => {
    setModelImage(null);
    setModelMimeType(null);
    if (modelInputRef.current) modelInputRef.current.value = '';
  };

  const handleOverlayUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setOverlays(prev => [
          ...prev,
          {
            id: Math.random().toString(36).substring(7),
            src: reader.result as string,
            x: 50,
            y: 50,
            width: 100,
            height: 100,
          }
        ]);
        if (overlayInputRef.current) overlayInputRef.current.value = '';
      };
      reader.readAsDataURL(file);
    }
  };

  const removeOverlay = (id: string) => {
    setOverlays(prev => prev.filter(o => o.id !== id));
  };

  const handleRemoveBg = async (id: string, src: string) => {
    setIsRemovingBg(id);
    try {
      // Create a blob from base64/url to feed into the background removal
      const res = await fetch(src);
      const blob = await res.blob();
      
      const removedBgBlob = await removeBackground(blob, {
        output: { format: 'image/png' }
      });
      
      const newSrc = URL.createObjectURL(removedBgBlob);
      setOverlays(prev => prev.map(o => o.id === id ? { ...o, src: newSrc } : o));
    } catch (err) {
      console.error('Error removing background:', err);
      alert('Lỗi khi tách nền ảnh. Vui lòng thử lại.');
    } finally {
      setIsRemovingBg(null);
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const angleInstruction = "CRITICAL INSTRUCTION: The output MUST be exactly ONE single image that contains a side-by-side composition. This single image must show BOTH the FRONT VIEW and the BACK VIEW (rear view) of the shirt and model simultaneously. DO NOT draw any black lines, borders, or dividers between the two views. Ensure the background is a single, unified, flat color that extends continuously behind both views without any visible seams, varying lighting, or split tones. Both views must share the exact same background environment.";

      const collarTerm = shirtType === 'Polo' ? 'collar' : 'neckband';

      const getStrongColorPrompt = (hexColor: string) => {
        const hex = hexColor.toUpperCase();
        if (hex === '#FFFFFF') return 'pure bright solid white (no muddy tints)';
        if (hex === '#000000' || hex === '#18181B') return 'pitch black';
        if (hex === '#EF4444' || hex === '#FF0000') return 'vibrant red';
        if (hex === '#3B82F6') return 'sky blue';
        if (hex === '#1D4ED8') return 'vivid vibrant royal electric blue';
        if (hex === '#10B981') return 'emerald green';
        if (hex === '#F59E0B' || hex === '#FACC15') return 'yellow';
        if (hex === '#0F172A') return 'dark navy blue';
        if (hex === '#7F1D1D') return 'dark maroon / burgundy';
        if (hex === '#71717A') return 'gray';
        return `exact color ${hex}`;
      };

      const mainColorP = getStrongColorPrompt(mainColor);
      const collarColorP = getStrongColorPrompt(collarColor);
      const sleeveColorP = getStrongColorPrompt(sleeveColor);
      const secColorP = getStrongColorPrompt(secondaryMainColor);
      const secTrimColorP = getStrongColorPrompt(secondaryTrimColor);

      const slitInstruction = hasSideSlits 
        ? "The shirt MUST have side slits (vented hem) at the bottom side seams." 
        : "The shirt MUST have a straight, continuous hem without any side slits or vents.";

      let fitInstruction = "CRITICAL: The shirt and its sleeves MUST be perfectly symmetrical and balanced. ";
      if (shirtFit === 'Standard') {
          fitInstruction += "The shirt has a standard, regular fit. The length must be normal, ending exactly at the hip/belt level. Do NOT make it overly long or oversized.";
      } else if (shirtFit === 'Oversized') {
          fitInstruction += "The shirt has an trendy oversized, baggy, and loose fit, dropping lower below the hips.";
      } else if (shirtFit === 'Cropped') {
          fitInstruction += "The shirt is cropped, ending above the waistline.";
      }

      const blankInstruction = isBlank 
        ? "CRITICAL REQUIREMENT: The shirt MUST be completely BLANK and solid. You MUST REMOVE any existing logos, text, graphics, emblems, or prints. No designs on the chest or back." 
        : "";

      let colorAndTrimInstruction = "";
      
      if (applyMainColor) {
          if (isGradient) {
            colorAndTrimInstruction += `CRITICAL COLOR REQUIREMENT: The shirt body has a gradient color effect starting from ${mainColorP} to ${secColorP} in a ${gradientDirection} direction. `;
          } else {
            colorAndTrimInstruction += `CRITICAL COLOR REQUIREMENT: The main body of the shirt MUST be exactly ${mainColorP}. `;
          }
      } else if (image) {
          colorAndTrimInstruction += `CRITICAL COLOR REQUIREMENT: Preserve the original main color of the shirt body exactly as it is in the input image. DO NOT change the main body color. `;
      }

      if (applyCollarColor) {
          colorAndTrimInstruction += `The ${collarTerm} MUST be ${collarColorP}. `;
      } else if (image) {
          colorAndTrimInstruction += `Preserve the original ${collarTerm} color from the input image. `;
      }
      
      if (applySleeveColor) {
          if (shirtType === 'T-Shirt') {
              if (applyMainColor && sleeveColor.toLowerCase() === mainColor.toLowerCase()) {
                  colorAndTrimInstruction += `Standard t-shirt sleeves without contrasting hems. `;
              } else {
                  colorAndTrimInstruction += `Ringer t-shirt style with contrasting sleeve hems colored ${sleeveColorP}. `;
              }
          } else {
              colorAndTrimInstruction += `The sleeve cuffs MUST be ${sleeveColorP}. `;
          }
          
          if (trimStyle === 'Solid') {
              colorAndTrimInstruction += `The collar and sleeve cuffs are completely solid ${collarColorP} without any stripes. `;
          } else {
               let tippingDesc = `a very fine, elegant ${trimStyle} tipping effect`;
              if (trimStyle === 'Double Stripes (Thick & Thin)') {
                  tippingDesc = "an extremely distinct asymmetrical double stripe tipping: the outer stripe is a WIDE, BOLD, THICK BAND, while the inner stripe is a SUPER-FINE, HAIRLINE THIN LINE";
              } else if (trimStyle === 'Double Stripes (Thin & Thick)') {
                  tippingDesc = "an extremely distinct asymmetrical double stripe tipping: the outer stripe is a SUPER-FINE, HAIRLINE THIN LINE, while the inner stripe is a WIDE, BOLD, THICK BAND";
              }
              colorAndTrimInstruction += `CRITICAL FEATURE: The main base color of the collar and sleeve cuffs is ${collarColorP}. Right at the absolute extreme outer edge of the collar and perfectly symmetrical sleeve cuffs, there is ${tippingDesc}. `;
              
              if (trimStyle === 'Single Stripe') {
                 colorAndTrimInstruction += `This tipping consists of exactly one very thin ${getStrongColorPrompt(stripeColor1)} line right on the extreme hem edge. `;
              } else if (trimStyle === 'Double Stripes') {
                 if (stripeColor1.toLowerCase() === stripeColor2.toLowerCase()) {
                    colorAndTrimInstruction += `This tipping consists of exactly TWO perfectly parallel, very thin ${getStrongColorPrompt(stripeColor1)} lines running flawlessly along the extreme outer edge, separated by a tiny visible gap of ${collarColorP} between them. `;
                 } else {
                    colorAndTrimInstruction += `This tipping consists of two perfectly parallel, very thin lines right on the extreme hem edge: the outermost line is ${getStrongColorPrompt(stripeColor1)}, and the thin line just inside it is ${getStrongColorPrompt(stripeColor2)}, separated by a tiny ${collarColorP} space. `;
                 }
              } else if (trimStyle === 'Double Stripes (Thick & Thin)') {
                  colorAndTrimInstruction += `This tipping consists of exactly TWO perfectly parallel, high-contrast lines right on the extreme hem edge: the outermost line (on the very outer edge) is a GIGANTIC, ULTRA-WIDE, BOLD, THICK solid band (thickness of about 6mm, representing a heavy visual block) colored ${getStrongColorPrompt(stripeColor1)}, and the second inner line running parallel just inside it is a MICRO-THIN, SUPER-FINE, HAIRLINE stripe (thickness of only 1mm, extremely narrow) colored ${getStrongColorPrompt(stripeColor2)}, separated by a tiny ${collarColorP} spacer gap. There is an extremely dramatic contrast in thickness: one huge fat outermost stripe and one ultra-thin fine innermost stripe. `;
               } else if (trimStyle === 'Double Stripes (Thin & Thick)') {
                  colorAndTrimInstruction += `This tipping consists of exactly TWO perfectly parallel, high-contrast lines right on the extreme hem edge: the outermost line (on the very outer edge) is a MICRO-THIN, SUPER-FINE, HAIRLINE stripe (thickness of only 1mm, extremely narrow) colored ${getStrongColorPrompt(stripeColor1)}, and the second inner line running parallel just inside it is a GIGANTIC, ULTRA-WIDE, BOLD, THICK solid band (thickness of about 6mm, representing a heavy visual block) colored ${getStrongColorPrompt(stripeColor2)}, separated by a tiny ${collarColorP} spacer gap. There is an extremely dramatic contrast in thickness: one ultra-thin fine outermost stripe and one huge fat innermost stripe. `;
               } else if (trimStyle === 'Triple Stripes') {
                  colorAndTrimInstruction += `This tipping consists of THREE perfectly parallel very thin lines right on the hem edge colored ${getStrongColorPrompt(stripeColor1)}, ${getStrongColorPrompt(stripeColor2)}, and ${getStrongColorPrompt(stripeColor3)}. `;
              }

              colorAndTrimInstruction += `These edge stripes MUST be flawlessly straight, neatly hugging the exact border, continuously wrapped around the edges, perfectly symmetrical on both cuffs, and look like a professionally manufactured premium polo tipping without bleeding into the collar body. `;
          }
      } else if (image) {
          colorAndTrimInstruction += `Preserve the original sleeve hems/cuffs color from the input image. `;
      }
      
      if (applyPlacketColor) {
          const placketColorP = getStrongColorPrompt(placketColor);
          if (shirtType === 'Polo') {
              colorAndTrimInstruction += `The button placket (nẹp nút) and buttons MUST precisely be ${placketColorP}. `;
          } else {
              colorAndTrimInstruction += `Any small accessories, drawstrings or piping MUST be ${placketColorP}. `;
          }
      }

      if (applyMainColor || applyCollarColor || applySleeveColor || applyPlacketColor) {
          colorAndTrimInstruction += "Do NOT mix or bleed these enforced colors. Keep them rigidly separate and distinct. Avoid adding unwanted gray or tinted muddy shadows to the fabric colors. ";
      }

      if (applyMainColor && mainColor.toUpperCase() === '#FFFFFF') {
          colorAndTrimInstruction += "CRITICAL PROMPT DIRECTIVE: Because the shirt color is pure white, ensure the fabric is rendered as clean, high-luminance, pristine bright white under excellent, well-balanced commercial studio lighting. Symmetrical, soft shadows are allowed for texture, but the general fabric color must be bright white, never dull grey or dirty looking. ";
      }

      let basePrompt = "";
      let editDisplayInstruction = "";
      if (displayStyle === 'Flat Lay') {
         basePrompt = `A high quality flat lay product photography studio shot of a ${shirtType}.`;
         editDisplayInstruction = `Change the presentation to a flat lay (clothing laid flat on a surface).`;
      } else if (displayStyle === 'Ghost Mannequin') {
         basePrompt = `A high quality ghost mannequin (invisible mannequin, 3D hollow neck) product photography studio shot of a ${shirtType}.`;
         editDisplayInstruction = `Change the presentation to a ghost mannequin (invisible mannequin).`;
      } else if (displayStyle === 'Child Model') {
         basePrompt = `A high quality fashion photography shot of a 10-year-old Vietnamese child model wearing a ${shirtType}.`;
         editDisplayInstruction = `The shirt is worn by a 10-year-old Vietnamese child model.`;
      } else {
         basePrompt = `A high quality fashion photography shot of an adult model wearing a ${shirtType}.`;
         editDisplayInstruction = `The shirt is worn by an adult model.`;
      }

      const isModelDisplay = displayStyle === 'Model' || displayStyle === 'Child Model';
      
      let referenceInstruction = "";
      if (modelImage) {
          referenceInstruction = isModelDisplay 
            ? "CRITICAL: A second reference image is provided. Please read the user's Additional Prompts carefully. If the user asks to extract colors, textures, or styles from this reference image, apply them to the shirt. Otherwise, use it strictly as the reference for the model's face and physical appearance."
            : "CRITICAL: A second reference image is provided. Please read the user's Additional Prompts carefully to extract colors, fabrics, textures, or design patterns from this image and apply them to the new generated image.";
      }
      
      const faceInstruction = (isModelDisplay && facePrompt) ? `Additional model appearance details: ${facePrompt}.` : '';

      const promptText = image 
        ? `Edit the first image. ${angleInstruction} Change the shirt to a ${shirtType}. ${editDisplayInstruction} ${colorAndTrimInstruction} ${slitInstruction} ${fitInstruction} ${blankInstruction} ${referenceInstruction} ${faceInstruction} User's Additional Prompts: "${additionalPrompt}" Set against a clean, crisp medium-dark slate or dark gray background to provide excellent contrast for the shirt colors.`
        : `${basePrompt} ${angleInstruction} ${colorAndTrimInstruction} ${slitInstruction} ${fitInstruction} ${blankInstruction} ${referenceInstruction} ${faceInstruction} User's Additional Prompts: "${additionalPrompt}" Set against a clean, crisp medium-dark slate or dark gray studio background with professional bright lighting to perfectly capture the pure fabric colors while providing excellent contrast.`;

      const bodyPayload: any = {
        prompt: promptText,
        aspectRatio: aspectRatio,
      };

      if (image && mimeType) {
        bodyPayload.image = {
          data: image.split(',')[1],
          mimeType: mimeType,
        };
      }

      if (modelImage && modelMimeType) {
        bodyPayload.modelImage = {
          data: modelImage.split(',')[1],
          mimeType: modelMimeType,
        };
      }

      let newImageUrl = null;

      try {
        const serverRes = await fetch('/api/generate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(geminiApiKey ? { 'x-gemini-api-key': geminiApiKey } : {}),
          },
          body: JSON.stringify(bodyPayload),
        });

        if (!serverRes.ok) {
          const errorData = await serverRes.json();
          throw new Error(errorData.error || 'Lỗi khi kết nối với server.');
        }

        const data = await serverRes.json();
        newImageUrl = data.imageUrl;
      } catch (serverError: any) {
        console.warn("Lỗi server-side generate, tự động chuyển sang chế độ Client-Side Fallback:", serverError);

        if (!geminiApiKey) {
          setShowApiKeyModal(true);
          throw new Error('Chưa có Gemini API Key. Vui lòng nhập API Key vào cửa sổ vừa hiện ra để tạo ảnh (lấy miễn phí tại aistudio.google.com/apikey).');
        }

        // Use client-side direct SDK with the user's API key
        const ai = new GoogleGenAI({ apiKey: geminiApiKey });

        const parts: any[] = [{ text: promptText }];
        
        if (image && mimeType) {
          const base64Data = image.split(',')[1];
          parts.unshift({
            inlineData: {
              data: base64Data,
              mimeType: mimeType,
            },
          });
        }

        if (modelImage && modelMimeType) {
          const base64ModelData = modelImage.split(',')[1];
          parts.push({
            inlineData: {
              data: base64ModelData,
              mimeType: modelMimeType,
            },
          });
        }

        const response = await generateWithModelFallback(ai, IMAGE_MODEL_CANDIDATES, {
          contents: { parts },
          config: {
            imageConfig: {
              aspectRatio: aspectRatio as "1:1" | "3:4" | "4:3" | "9:16" | "16:9"
            }
          }
        });

        for (const part of response.candidates?.[0]?.content?.parts || []) {
          if (part.inlineData) {
            newImageUrl = `data:image/png;base64,${part.inlineData.data}`;
            break;
          }
        }
      }

      if (newImageUrl) {
        setGeneratedImage(newImageUrl);
      } else {
        throw new Error('Failed to generate image. No image data received.');
      }
    } catch (error: any) {
      console.error('Generation error:', error);
      const errorMsg = error?.message || '';
      if (errorMsg.includes('API key not valid') || errorMsg.includes('API_KEY_INVALID')) {
          setShowApiKeyModal(true);
          alert('API Key không hợp lệ. Vui lòng kiểm tra và nhập lại API Key.');
      } else if (errorMsg.includes('API Key') || errorMsg.includes('Settings') || errorMsg.includes('thanh toán') || errorMsg.includes('Billing')) {
          alert(errorMsg);
      } else if (errorMsg.toLowerCase().includes('429') || errorMsg.toLowerCase().includes('quota') || errorMsg.toLowerCase().includes('resource_exhausted')) {
          setShowApiKeyModal(true);
          alert('Lỗi quota (429): Key của bạn KHÔNG có lượt tạo ảnh.\n\nLưu ý quan trọng: Gói MIỄN PHÍ của Google thường có quota tạo ảnh = 0 (dù chưa tạo ảnh nào cũng báo lỗi này). Model tạo ảnh chỉ mở cho project đã BẬT BILLING (liên kết thẻ) tại console.cloud.google.com.\n\nBạn có thể bấm nút "Kiểm tra Key" trong cửa sổ cài đặt để xem chẩn đoán chi tiết.');
      } else {
          alert(errorMsg || 'Đã có lỗi xảy ra trong quá trình tạo ảnh.');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async () => {
    const hasBaseImage = generatedImage || image;
    if (compositionRef.current && hasBaseImage) {
      setIsDownloading(true);
      try {
        const dataUrl = await htmlToImage.toPng(compositionRef.current, { 
            backgroundColor: 'transparent',
            pixelRatio: 2 // High resolution
        });
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `mockup-hoanchinh-${Date.now()}.png`;
        a.click();
      } catch (error) {
        console.error("Error generating download", error);
        // Fallback to original image
        const a = document.createElement('a');
        a.href = hasBaseImage;
        a.download = `mockup-goc-${Date.now()}.png`;
        a.click();
      } finally {
        setIsDownloading(false);
      }
    }
  };

  return (
    <div 
      className="min-h-screen bg-zinc-50 font-sans text-zinc-900 flex flex-col md:flex-row relative"
    >
        {/* Floating Feedback Notification */}
        <AnimatePresence>
          {feedback && (
            <motion.div
              initial={{ opacity: 0, y: -50, x: '-50%' }}
              animate={{ opacity: 1, y: 0, x: '-50%' }}
              exit={{ opacity: 0, y: -20, x: '-50%' }}
              className="fixed top-6 left-1/2 z-[999] px-6 py-3 bg-zinc-900 text-white rounded-full text-xs sm:text-sm font-semibold shadow-2xl flex items-center gap-2 border border-zinc-700/50"
              style={{ left: '50%' }}
            >
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{feedback}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Left Pane: Preview */}
        <div className="w-full md:w-1/2 lg:w-3/5 p-4 md:p-8 flex flex-col">
            <div className="flex items-center justify-between mb-6">
                <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
                    <Wand2 className="w-6 h-6 text-indigo-600" />
                    AI Mockup Studio
                </h1>
                <div className="flex items-center gap-2">
                    <button 
                        onClick={() => { setApiKeyInput(geminiApiKey); setShowApiKeyModal(true); }}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors border ${geminiApiKey ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100' : 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100 animate-pulse'}`}
                        title={geminiApiKey ? 'API Key đã được cấu hình - Bấm để thay đổi' : 'Chưa có API Key - Bấm để nhập'}
                    >
                        <KeyRound className="w-4 h-4" />
                        <span className="hidden sm:inline">{geminiApiKey ? 'API Key ✓' : 'Nhập API Key'}</span>
                    </button>
                    <button 
                        onClick={() => setShowSavedList(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-zinc-200 rounded-lg text-sm font-medium hover:bg-zinc-50 transition-colors"
                        title="Mở thư viện thiết kế đã lưu"
                    >
                        <FolderOpen className="w-4 h-4" />
                        <span className="hidden sm:inline">Thư viện</span>
                    </button>
                    {(generatedImage || image) && (
                        <button 
                            onClick={saveCurrentDesign}
                            disabled={isSaving}
                            className="flex items-center gap-2 px-4 py-2 bg-white border border-zinc-200 rounded-lg text-sm font-medium hover:bg-zinc-50 transition-colors disabled:opacity-50"
                            title="Lưu thiết kế hiện tại"
                        >
                            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        </button>
                    )}
                    {(generatedImage || image) && (
                        <button 
                            onClick={handleDownload}
                            disabled={isDownloading}
                            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white border border-indigo-700 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50"
                        >
                            {isDownloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                            <span className="hidden sm:inline">{isDownloading ? 'Đang chuẩn bị...' : 'Tải Ảnh Hoàn Chỉnh'}</span>
                        </button>
                    )}
                </div>
            </div>

            {/* API Key Modal */}
            <AnimatePresence>
                {showApiKeyModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white rounded-2xl shadow-xl w-full max-w-lg flex flex-col overflow-hidden"
                        >
                            <div className="p-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
                                <h2 className="text-lg font-semibold flex items-center gap-2">
                                    <KeyRound className="w-5 h-5 text-indigo-600" />
                                    Cấu hình Gemini API Key
                                </h2>
                                <button onClick={() => setShowApiKeyModal(false)} className="p-2 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-full transition-colors">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            <div className="p-6 space-y-4">
                                <div className="text-sm text-zinc-600 space-y-2">
                                    <p>Để tạo ảnh với Gemini AI, bạn cần API Key <b>miễn phí</b> từ Google AI Studio:</p>
                                    <ol className="list-decimal list-inside space-y-1 text-zinc-500">
                                        <li>Truy cập <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="text-indigo-600 font-medium hover:underline">aistudio.google.com/apikey</a></li>
                                        <li>Đăng nhập Google → bấm <b>"Create API Key"</b></li>
                                        <li>Copy key (bắt đầu bằng "AIza...") và dán vào ô dưới</li>
                                    </ol>
                                </div>
                                <input
                                    type="password"
                                    value={apiKeyInput}
                                    onChange={(e) => setApiKeyInput(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') saveApiKey(); }}
                                    placeholder="Dán API Key vào đây (AIza...)"
                                    className="w-full px-4 py-3 border border-zinc-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                                    autoFocus
                                />
                                <p className="text-xs text-zinc-400">🔒 API Key chỉ được lưu trong trình duyệt của bạn (localStorage), không gửi đi đâu khác ngoài Google Gemini API.</p>

                                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800 leading-relaxed">
                                    ⚠️ <b>Lưu ý về gói miễn phí:</b> Model tạo ảnh thường có quota = 0 với key miễn phí, dù bạn chưa tạo ảnh nào cũng báo "hết lượt". Để tạo ảnh cần <b>bật Billing</b> (liên kết thẻ) cho project tại <a href="https://console.cloud.google.com/billing" target="_blank" rel="noopener noreferrer" className="underline font-medium">console.cloud.google.com</a> — Google vẫn tặng hạn mức miễn phí hàng tháng. Bấm <b>"Kiểm tra Key"</b> bên dưới để chẩn đoán chính xác tình trạng key của bạn.
                                </div>

                                {keyCheckResult && (
                                    <div className={`rounded-lg p-3 text-xs leading-relaxed border ${keyCheckResult.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                                        {keyCheckResult.ok ? '✅ ' : '❌ '}{keyCheckResult.message}
                                    </div>
                                )}

                                <div className="flex items-center justify-between gap-2 pt-2 flex-wrap">
                                    <div className="flex items-center gap-2">
                                        {geminiApiKey && (
                                            <button onClick={clearApiKey} className="px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                                Xóa Key
                                            </button>
                                        )}
                                        <button 
                                            onClick={checkApiKey} 
                                            disabled={isCheckingKey}
                                            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-indigo-600 border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors disabled:opacity-50"
                                        >
                                            {isCheckingKey ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                                            {isCheckingKey ? 'Đang kiểm tra...' : 'Kiểm tra Key'}
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button onClick={() => setShowApiKeyModal(false)} className="px-4 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100 rounded-lg transition-colors">
                                            Đóng
                                        </button>
                                        <button onClick={saveApiKey} className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors">
                                            <Check className="w-4 h-4" />
                                            Lưu API Key
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Saved Designs Modal */}
            <AnimatePresence>
                {showSavedList && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden"
                        >
                            <div className="p-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
                                <h2 className="text-lg font-semibold flex items-center gap-2">
                                    <FolderOpen className="w-5 h-5 text-indigo-600" />
                                    Thiết kế đã lưu
                                </h2>
                                <button onClick={() => setShowSavedList(false)} className="p-2 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-full transition-colors">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            <div className="flex-1 overflow-y-auto p-6">
                                {savedDesigns.length === 0 ? (
                                    <div className="text-center text-zinc-500 py-12">
                                        <FolderOpen className="w-12 h-12 mx-auto text-zinc-300 mb-3" />
                                        <p>Chưa có thiết kế nào được lưu.</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                        {savedDesigns.map(design => (
                                            <div key={design.id} className="group flex flex-col bg-white border border-zinc-200 rounded-xl overflow-hidden hover:border-indigo-300 hover:shadow-md transition-all">
                                                <div 
                                                    className="aspect-[4/5] bg-zinc-100 relative cursor-pointer overflow-hidden"
                                                    onClick={() => loadDesignState(design.state)}
                                                >
                                                    {design.thumbnail ? (
                                                        <img src={design.thumbnail} alt={design.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center text-zinc-400">
                                                            <ImageIcon className="w-8 h-8 opacity-50" />
                                                        </div>
                                                    )}
                                                    <div className="absolute inset-0 bg-indigo-600/0 group-hover:bg-indigo-600/10 transition-colors" />
                                                </div>
                                                <div className="p-3 flex items-center justify-between bg-white border-t border-zinc-100">
                                                    <div>
                                                        <p className="text-sm font-medium text-zinc-800 line-clamp-1" title={design.name}>{design.name}</p>
                                                        <p className="text-xs text-zinc-500">{new Date(design.timestamp).toLocaleDateString()}</p>
                                                    </div>
                                                    <button 
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            if (window.confirm('Bạn có chắc chắn muốn xóa thiết kế này?')) {
                                                                deleteDesign(design.id);
                                                            }
                                                        }}
                                                        className="p-1.5 text-zinc-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                                                        title="Xóa thiết kế"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <div className="flex-1 bg-zinc-200/50 border-2 border-dashed border-zinc-300 rounded-3xl overflow-hidden relative flex items-center justify-center min-h-[400px]">
                <AnimatePresence mode="wait">
                    {(generatedImage || image) ? (
                        <motion.div 
                            key="preview"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="w-full h-full relative flex items-center justify-center"
                        >
                            <div ref={compositionRef} className="relative inline-block max-w-full max-h-full">
                                <img src={generatedImage || image || ''} alt="Mockup" className="max-w-full max-h-full object-contain" />
                                {overlays.map((overlay, index) => (
                                    <Rnd
                                        key={overlay.id}
                                        default={{
                                            x: overlay.x,
                                            y: overlay.y,
                                            width: overlay.width,
                                            height: overlay.height,
                                        }}
                                        bounds="parent"
                                        className="absolute group/rnd hover:ring-2 ring-indigo-500 rounded-md"
                                        onDragStop={(e, d) => {
                                            setOverlays(prev => prev.map(o => o.id === overlay.id ? { ...o, x: d.x, y: d.y } : o));
                                        }}
                                        onResizeStop={(e, direction, ref, delta, position) => {
                                            setOverlays(prev => prev.map(o => o.id === overlay.id ? {
                                                ...o,
                                                width: parseInt(ref.style.width, 10),
                                                height: parseInt(ref.style.height, 10),
                                                ...position,
                                            } : o));
                                        }}
                                    >
                                        <div className="w-full h-full pointer-events-none" style={{
                                            filter: [
                                                overlay.colorMode === 'white' ? 'brightness(0) invert(1)' : 
                                                overlay.colorMode === 'black' ? 'brightness(0)' : '',
                                                overlay.stroke === 'white' ? 'drop-shadow(1px 0 0 white) drop-shadow(-1px 0 0 white) drop-shadow(0 1px 0 white) drop-shadow(0 -1px 0 white) drop-shadow(1px 1px 0 white) drop-shadow(-1px -1px 0 white)' :
                                                overlay.stroke === 'black' ? 'drop-shadow(1px 0 0 black) drop-shadow(-1px 0 0 black) drop-shadow(0 1px 0 black) drop-shadow(0 -1px 0 black) drop-shadow(1px 1px 0 black) drop-shadow(-1px -1px 0 black)' : ''
                                            ].filter(Boolean).join(' ') || undefined
                                        }}>
                                            <img src={overlay.src} className="w-full h-full object-contain" />
                                        </div>
                                        <button 
                                            onClick={() => removeOverlay(overlay.id)} 
                                            className="absolute -top-2 -right-2 md:-top-3 md:-right-3 bg-red-500/90 text-white rounded-full p-1.5 opacity-100 md:opacity-0 md:group-hover/rnd:opacity-100 backdrop-blur-sm transition-opacity shadow-md"
                                        >
                                            <X className="w-3 h-3 md:w-4 md:h-4" />
                                        </button>
                                    </Rnd>
                                ))}
                            </div>
                            
                            {/* Overlay Controls */}
                            <div className="absolute top-4 right-4 flex flex-col gap-2">
                                <button
                                    onClick={() => overlayInputRef.current?.click()}
                                    className="p-2 bg-white/90 backdrop-blur shadow-sm rounded-xl text-zinc-700 hover:text-indigo-600 hover:bg-white transition-colors shadow-lg"
                                    title="Thêm Logo / Ảnh dán (Add Logo)"
                                >
                                    <Plus className="w-5 h-5" />
                                </button>
                                {!generatedImage && image && (
                                    <button 
                                        onClick={removeImage}
                                        className="p-2 bg-white/90 backdrop-blur shadow-sm rounded-xl text-zinc-700 hover:text-red-500 hover:bg-white transition-colors shadow-lg"
                                        title="Xóa ảnh (Remove Image)"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                )}
                            </div>

                            <input type="file" ref={overlayInputRef} onChange={handleOverlayUpload} accept="image/*" className="hidden" />

                            {/* Bottom Controls */}
                            {generatedImage && (
                                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3">
                                    <button 
                                        onClick={() => {
                                            setImage(generatedImage);
                                            setMimeType('image/png');
                                            setGeneratedImage(null);
                                            setOverlays([]);
                                        }} 
                                        className="px-5 py-2.5 bg-indigo-600 text-white rounded-full font-medium flex items-center gap-2 hover:bg-indigo-700 shadow-lg transition-colors border border-indigo-700/50"
                                    >
                                        <Wand2 className="w-4 h-4" />
                                        Làm ảnh gốc chỉnh tiếp
                                    </button>
                                    <button 
                                        onClick={() => { setGeneratedImage(null); setOverlays([]); }} 
                                        className="px-5 py-2.5 bg-white text-zinc-900 rounded-full font-medium flex items-center gap-2 hover:bg-zinc-50 shadow-lg border border-zinc-200 transition-colors"
                                    >
                                        <RefreshCw className="w-4 h-4" />
                                        Bỏ qua
                                    </button>
                                </div>
                            )}
                        </motion.div>
                    ) : (
                        <motion.div 
                            key="empty"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="w-full max-w-lg p-6 md:p-12 text-center"
                        >
                            <div className="mb-8">
                                <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-200 rotate-3">
                                    <Wand2 className="w-8 h-8 text-white" />
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight mb-2">Tạo Mockup Áo với AI</h1>
                                <p className="text-zinc-500 text-sm">
                                    Mô tả ý tưởng của bạn hoặc tải lên một mẫu có sẵn để bắt đầu.
                                </p>
                            </div>

                            <div className="space-y-4 bg-white p-6 rounded-3xl shadow-xl shadow-zinc-200/50 border border-zinc-100">
                                <div className="text-left">
                                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2 block">Ý tưởng của bạn</label>
                                    <textarea 
                                        value={additionalPrompt}
                                        onChange={e => setAdditionalPrompt(e.target.value)}
                                        placeholder="Ví dụ: Áo phông phong cách retro trên bãi biển nắng vàng..."
                                        rows={3}
                                        className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none"
                                    />
                                </div>
                                
                                <div className="flex flex-col sm:flex-row gap-3">
                                    <button 
                                        onClick={handleGenerate}
                                        disabled={isGenerating}
                                        className="flex-1 py-3.5 bg-zinc-900 text-white rounded-xl text-sm font-semibold hover:bg-zinc-800 transition-all shadow-lg shadow-zinc-900/10 flex items-center justify-center gap-2 disabled:opacity-50"
                                    >
                                        {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                                        Tạo Mockup Ngay
                                    </button>
                                    <button 
                                        onClick={() => fileInputRef.current?.click()}
                                        className="flex-1 py-3.5 bg-white border border-zinc-200 text-zinc-700 rounded-xl text-sm font-semibold hover:bg-zinc-50 transition-all flex items-center justify-center gap-2"
                                        title="Bạn có thể ấn Ctrl+V để dán ảnh áo trực tiếp"
                                    >
                                        <Upload className="w-4 h-4" />
                                        Tải mẫu (hoặc Ctrl+V)
                                    </button>
                                </div>
                            </div>

                            <p className="mt-8 text-xs text-zinc-400 italic">
                                * Gợi ý: Chọn các thông số màu sắc ở bảng bên phải để AI làm chính xác hơn.
                            </p>
                        </motion.div>
                    )}
                </AnimatePresence>
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleImageUpload} 
                    accept="image/*" 
                    className="hidden" 
                />
            </div>
        </div>

        {/* Right Pane: Controls */}
        <div className="w-full md:w-1/2 lg:w-2/5 bg-white border-l border-zinc-200 p-4 md:p-8 overflow-y-auto">
            <div className="max-w-md mx-auto space-y-8">
                
                <div className="flex bg-zinc-100 p-1 rounded-xl">
                    <button 
                        onClick={() => setActiveTab('generate')}
                        className={`flex-1 flex items-center justify-center py-2.5 text-sm font-medium rounded-lg transition-all ${activeTab === 'generate' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
                    >
                        Bước 1: Tạo Mockup
                    </button>
                    <button 
                        onClick={() => setActiveTab('design')}
                        disabled={!generatedImage && !image}
                        className={`flex-1 flex items-center justify-center py-2.5 text-sm font-medium rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed ${activeTab === 'design' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
                    >
                        Bước 2: Thêm Logo
                    </button>
                </div>

                {activeTab === 'generate' && (
                    <>
                        <div>
                            <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-500 mb-4">1. Garment & Display</h2>
                    <div className="grid grid-cols-2 gap-3 mb-6">
                        {['Polo', 'T-Shirt'].map(type => (
                            <button
                                key={type}
                                onClick={() => setShirtType(type)}
                                className={`py-3 px-4 rounded-xl border text-sm font-medium transition-all ${
                                    shirtType === type 
                                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700' 
                                    : 'border-zinc-200 hover:border-zinc-300 text-zinc-600'
                                }`}
                            >
                                {type}
                            </button>
                        ))}
                    </div>
                    
                    <label className="block text-sm font-medium text-zinc-700 mb-3 mt-4">Kiểu hiển thị (Display Style)</label>
                    <div className="grid grid-cols-2 gap-2">
                        {[
                            { id: 'Model', label: 'Người lớn (Adult)' },
                            { id: 'Child Model', label: 'Trẻ em (Child)' },
                            { id: 'Flat Lay', label: 'Trải phẳng' },
                            { id: 'Ghost Mannequin', label: 'Ma-nơ-canh' }
                        ].map(style => (
                            <button
                                key={style.id}
                                onClick={() => setDisplayStyle(style.id)}
                                className={`py-2 px-2 rounded-lg border text-xs font-medium transition-all text-center ${
                                    displayStyle === style.id 
                                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700' 
                                    : 'border-zinc-200 hover:border-zinc-300 text-zinc-600'
                                }`}
                            >
                                {style.label}
                            </button>
                        ))}
                    </div>

                    <label className="block text-sm font-medium text-zinc-700 mb-3 mt-4">Form áo (Fit & Length)</label>
                    <div className="grid grid-cols-3 gap-2">
                        {[
                            { id: 'Standard', label: 'Tiêu chuẩn' },
                            { id: 'Oversized', label: 'Rộng dài' },
                            { id: 'Cropped', label: 'Ngắn' }
                        ].map(fit => (
                            <button
                                key={fit.id}
                                onClick={() => setShirtFit(fit.id)}
                                className={`py-2 px-2 rounded-lg border text-xs font-medium transition-all text-center ${
                                    shirtFit === fit.id 
                                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700' 
                                    : 'border-zinc-200 hover:border-zinc-300 text-zinc-600'
                                }`}
                            >
                                {fit.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center justify-between p-3 border border-zinc-200 rounded-xl bg-white shadow-sm mt-4">
                        <span className="text-sm font-medium text-zinc-700">Áo trơn (Xóa bỏ logo/chữ)</span>
                        <button 
                            onClick={() => setIsBlank(!isBlank)}
                            className={`w-12 h-6 rounded-full transition-colors relative ${isBlank ? 'bg-indigo-600' : 'bg-zinc-200'}`}
                        >
                            <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${isBlank ? 'left-7' : 'left-1'}`} />
                        </button>
                    </div>

                    <label className="block text-sm font-medium text-zinc-700 mb-3 mt-4">Tỉ lệ khung hình (Aspect Ratio)</label>
                    <div className="grid grid-cols-5 gap-2">
                        {[
                            { id: '1:1', label: 'Vuông' },
                            { id: '3:4', label: 'Dọc 3:4' },
                            { id: '4:3', label: 'Ngang 4:3' },
                            { id: '9:16', label: 'Dọc 9:16' },
                            { id: '16:9', label: 'Ngang 16:9' }
                        ].map(ratio => (
                            <button
                                key={ratio.id}
                                onClick={() => setAspectRatio(ratio.id)}
                                className={`py-2 px-1 rounded-lg border text-xs font-medium transition-all text-center ${
                                    aspectRatio === ratio.id 
                                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700' 
                                    : 'border-zinc-200 hover:border-zinc-300 text-zinc-600'
                                }`}
                            >
                                {ratio.id}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-500">2. Colors & Trims</h2>
                        <button
                            onClick={() => {
                                const randomColors = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#18181B', '#FFFFFF'];
                                const randomFits = ['Standard', 'Oversized', 'Cropped'];
                                const randomTrims = ['Solid', 'Single Stripe', 'Double Stripes', 'Triple Stripes'];
                                const randomStyles = ['Flat Lay', 'Ghost Mannequin', 'Child Model', 'Model'];
                                
                                setMainColor(randomColors[Math.floor(Math.random() * randomColors.length)]);
                                setCollarColor(randomColors[Math.floor(Math.random() * randomColors.length)]);
                                setTrimStyle(randomTrims[Math.floor(Math.random() * randomTrims.length)] as any);
                                setStripeColor1(randomColors[Math.floor(Math.random() * randomColors.length)]);
                                setStripeColor2(randomColors[Math.floor(Math.random() * randomColors.length)]);
                                setShirtFit(randomFits[Math.floor(Math.random() * randomFits.length)] as any);
                                setDisplayStyle(randomStyles[Math.floor(Math.random() * randomStyles.length)] as any);
                                setAdditionalPrompt("Phối quần áo street-wear hiện đại, bắt mắt, cool ngầu");
                            }}
                            className="text-xs px-2 py-1 bg-indigo-50 text-indigo-600 rounded flex items-center gap-1 hover:bg-indigo-100 transition-colors"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><path d="M16 8h.01"/><path d="M16 16h.01"/><path d="M8 8h.01"/><path d="M8 16h.01"/><path d="M12 12h.01"/></svg>
                            Tạo Ngẫu Nhiên
                        </button>
                    </div>
                    
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-zinc-700 mb-3">Phối màu nhanh (Presets)</label>
                        <div className="flex flex-wrap gap-2">
                            {PRESETS.map((preset) => (
                                <button
                                    key={preset.label}
                                    onClick={() => applyPreset(preset)}
                                    className="flex items-center gap-2 px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-full text-xs font-medium hover:bg-zinc-100 hover:border-zinc-300 transition-all shadow-sm"
                                >
                                    <div className="flex -space-x-1">
                                        <div className="w-3 h-3 rounded-full border border-white" style={{ backgroundColor: preset.main }} />
                                        <div className="w-3 h-3 rounded-full border border-white" style={{ backgroundColor: preset.collar }} />
                                        <div className="w-3 h-3 rounded-full border border-white" style={{ backgroundColor: preset.trim }} />
                                    </div>
                                    {preset.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-3">
                        <div className="p-3 border border-zinc-200 rounded-xl bg-white shadow-sm flex items-center justify-between">
                            <span className="text-sm font-medium text-zinc-700">Chế độ Gradient</span>
                            <button 
                                onClick={() => setIsGradient(!isGradient)}
                                className={`w-12 h-6 rounded-full transition-colors relative ${isGradient ? 'bg-indigo-600' : 'bg-zinc-200'}`}
                            >
                                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${isGradient ? 'left-7' : 'left-1'}`} />
                            </button>
                        </div>

                        {isGradient ? (
                            <motion.div 
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="space-y-3 p-4 bg-zinc-50 rounded-2xl border border-zinc-200"
                            >
                                <ColorPicker label="Màu chính 1" value={mainColor} onChange={setMainColor} enabled={applyMainColor} onToggleEnable={setApplyMainColor} />
                                <ColorPicker label="Màu chính 2" value={secondaryMainColor} onChange={setSecondaryMainColor} enabled={applyMainColor} onToggleEnable={setApplyMainColor} />
                                <div>
                                    <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1 block">Hướng Gradient</label>
                                    <select 
                                        value={gradientDirection}
                                        onChange={e => setGradientDirection(e.target.value)}
                                        className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs focus:outline-none"
                                    >
                                        <option value="top-to-bottom">Trên xuống dưới (Vertical)</option>
                                        <option value="left-to-right">Trái sang phải (Horizontal)</option>
                                        <option value="diagonal">Chéo (Diagonal)</option>
                                        <option value="radial">Tỏa tròn (Radial)</option>
                                    </select>
                                </div>
                            </motion.div>
                        ) : (
                            <ColorPicker label="Màu áo chính (Main Color)" value={mainColor} onChange={setMainColor} enabled={applyMainColor} onToggleEnable={setApplyMainColor} />
                        )}

                        <ColorPicker label={shirtType === 'Polo' ? "Màu cổ áo (Collar Color)" : "Màu viền cổ (Neckband)"} value={collarColor} onChange={setCollarColor} enabled={applyCollarColor} onToggleEnable={setApplyCollarColor} />
                        <ColorPicker label={shirtType === 'Polo' ? "Màu bo tay (Sleeve Cuff)" : "Màu viền tay (Sleeve Hem)"} value={sleeveColor} onChange={setSleeveColor} enabled={applySleeveColor} onToggleEnable={setApplySleeveColor} />
                        <ColorPicker label={shirtType === 'Polo' ? "Màu nẹp nút/cúc (Placket/Buttons)" : "Chi tiết phụ (Accessories)"} value={placketColor} onChange={setPlacketColor} enabled={applyPlacketColor} onToggleEnable={setApplyPlacketColor} />
                        
                        <div className="flex items-center justify-between p-3 border border-zinc-200 rounded-xl bg-white shadow-sm">
                            <span className="text-sm font-medium text-zinc-700">Xẻ tà (Side Slits)</span>
                            <button 
                                onClick={() => setHasSideSlits(!hasSideSlits)}
                                className={`w-12 h-6 rounded-full transition-colors relative ${hasSideSlits ? 'bg-indigo-600' : 'bg-zinc-200'}`}
                            >
                                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${hasSideSlits ? 'left-7' : 'left-1'}`} />
                            </button>
                        </div>

                        <div className="pt-2">
                            <label className="block text-sm font-medium text-zinc-700 mb-2">Kiểu viền (Trim Pattern)</label>
                            <select 
                                value={trimStyle} 
                                onChange={e => setTrimStyle(e.target.value)}
                                className="w-full px-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 mb-3"
                            >
                                <option value="Solid">Trơn (Solid)</option>
                                <option value="Single Stripe">1 Sọc (Single Stripe)</option>
                                <option value="Double Stripes">2 Sọc đều (Double Stripes)</option>
                                <option value="Double Stripes (Thick & Thin)">2 Sọc (Ngoài dày, Trong mỏng)</option>
                                <option value="Double Stripes (Thin & Thick)">2 Sọc (Ngoài mỏng, Trong dày)</option>
                                <option value="Contrasting Edge">Viền mép (Contrasting Edge)</option>
                            </select>
                        </div>

                        {trimStyle !== 'Solid' && (
                            <motion.div 
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                className="pt-1 flex flex-col gap-2 border-l-2 border-indigo-100 pl-4 mb-2"
                            >
                                <ColorPicker label="Màu sọc 1 (Stripe 1)" value={stripeColor1} onChange={setStripeColor1} enabled={applySleeveColor} onToggleEnable={setApplySleeveColor} />
                                {trimStyle.startsWith('Double Stripes') && (
                                    <ColorPicker label="Màu sọc 2 (Stripe 2)" value={stripeColor2} onChange={setStripeColor2} enabled={applySleeveColor} onToggleEnable={setApplySleeveColor} />
                                )}
                            </motion.div>
                        )}
                    </div>
                </div>

                <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-500 mb-4">3. AI Edits & Reference</h2>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-zinc-700 mb-2">Ảnh tham chiếu (Khuôn mặt / Màu vải / Họa tiết)</label>
                            {modelImage ? (
                                <div className="relative w-24 h-24 rounded-xl overflow-hidden border border-zinc-200 shadow-sm">
                                    <img src={modelImage} className="w-full h-full object-cover" alt="Reference" />
                                    <button onClick={removeModelImage} className="absolute top-1 right-1 p-1.5 bg-black/50 text-white rounded-full hover:bg-black/70 backdrop-blur-sm transition-colors">
                                        <X className="w-3 h-3" />
                                    </button>
                                </div>
                            ) : (
                                <button 
                                    onClick={() => modelInputRef.current?.click()}
                                    className="w-full py-3 border-2 border-dashed border-zinc-300 rounded-xl text-sm font-medium text-zinc-600 hover:bg-zinc-50 hover:border-zinc-400 transition-colors flex items-center justify-center gap-2"
                                >
                                    <Upload className="w-4 h-4" />
                                    Tải ảnh tham chiếu (Reference Image)
                                </button>
                            )}
                            <input type="file" ref={modelInputRef} onChange={handleModelUpload} accept="image/*" className="hidden" />
                        </div>

                        {(displayStyle === 'Model' || displayStyle === 'Child Model') && (
                            <>
                                <div>
                                    <label className="block text-sm font-medium text-zinc-700 mb-2">Thư viện mẫu (Model Library)</label>
                                    <div className="grid grid-cols-2 gap-2 mb-3">
                                        {MODEL_PROMPTS.map(m => (
                                            <button
                                                key={m.id}
                                                onClick={() => setFacePrompt(m.prompt)}
                                                className={`py-2 px-3 text-xs text-left border rounded-xl transition-colors ${facePrompt === m.prompt ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-medium' : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100'}`}
                                            >
                                                {m.label}
                                            </button>
                                        ))}
                                    </div>
                                    <label className="block text-sm font-medium text-zinc-700 mb-1">Mô tả thêm về người mẫu (Model Prompt)</label>
                                    <input 
                                        type="text" 
                                        value={facePrompt}
                                        onChange={e => setFacePrompt(e.target.value)}
                                        placeholder="VD: Bé trai/bé gái, tóc ngắn, đang cười..."
                                        className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                                    />
                                </div>
                            </>
                        )}
                        <div>
                            <label className="block text-sm font-medium text-zinc-700 mb-1">Yêu cầu khác (Additional Prompts)</label>
                            <textarea 
                                value={additionalPrompt}
                                onChange={e => setAdditionalPrompt(e.target.value)}
                                placeholder="VD: Đổi phông nền thành bãi biển, thêm kính râm..."
                                rows={3}
                                className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none"
                            />
                        </div>
                    </div>
                </div>

                <div className="pt-4">
                    <button
                        onClick={handleGenerate}
                        disabled={isGenerating}
                        className="w-full py-4 bg-zinc-900 text-white rounded-xl font-medium shadow-lg shadow-zinc-900/20 hover:bg-zinc-800 focus:outline-none focus:ring-4 focus:ring-zinc-900/10 transition-all disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                        {isGenerating ? (
                            <>
                                <Loader2 className="w-5 h-5 animate-spin" />
                                Generating...
                            </>
                        ) : (
                            <>
                                <Wand2 className="w-5 h-5" />
                                {image ? 'Apply AI Edits' : 'Generate New Mockup'}
                            </>
                        )}
                    </button>
                    <p className="text-center text-xs text-zinc-400 mt-4">
                        Powered by Gemini 2.5 Flash Image
                    </p>
                </div>
                </>
                )}

                {activeTab === 'design' && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="space-y-6"
                    >
                        <div>
                            <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-500 mb-4">Công Cụ Thiết Kế</h2>
                            <p className="text-sm text-zinc-600 mb-6">
                                Upload logo, hình ảnh thiết kế của bạn để dán lên mockup. Bạn có thể kéo thả và thay đổi kích thước bằng cách nhấp vào hình trên áo.
                            </p>
                            
                            <div 
                                onPaste={(e) => {
                                    const items = e.clipboardData?.items;
                                    if (!items) return;
                                    for (let i = 0; i < items.length; i++) {
                                        const item = items[i];
                                        if (item.type.indexOf('image') !== -1) {
                                            const file = item.getAsFile();
                                            if (file) {
                                                const reader = new FileReader();
                                                reader.onloadend = () => {
                                                    const pastedSrc = reader.result as string;
                                                    setOverlays(prev => [
                                                        ...prev,
                                                        {
                                                            id: Math.random().toString(36).substring(7),
                                                            src: pastedSrc,
                                                            x: 100,
                                                            y: 100,
                                                            width: 150,
                                                            height: 150,
                                                        }
                                                    ]);
                                                    showFeedback("Đã dán logo từ clipboard thành công! 🎨");
                                                };
                                                reader.readAsDataURL(file);
                                            }
                                            break;
                                        }
                                    }
                                }}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    e.currentTarget.classList.add('border-indigo-500', 'bg-indigo-50/30');
                                }}
                                onDragLeave={(e) => {
                                    e.currentTarget.classList.remove('border-indigo-500', 'bg-indigo-50/30');
                                }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    e.currentTarget.classList.remove('border-indigo-500', 'bg-indigo-50/30');
                                    const files = e.dataTransfer.files;
                                    if (files && files.length > 0) {
                                        const file = files[0];
                                        if (file.type.indexOf('image') !== -1) {
                                            const reader = new FileReader();
                                            reader.onloadend = () => {
                                                setOverlays(prev => [
                                                    ...prev,
                                                    {
                                                        id: Math.random().toString(36).substring(7),
                                                        src: reader.result as string,
                                                        x: 100,
                                                        y: 100,
                                                        width: 150,
                                                        height: 150,
                                                    }
                                                ]);
                                                showFeedback("Đã thả logo thành công! 🎨");
                                            };
                                            reader.readAsDataURL(file);
                                        }
                                    }
                                }}
                                tabIndex={0}
                                className="w-full relative border-2 border-dashed border-zinc-300 hover:border-indigo-500 focus:border-indigo-500 bg-zinc-50/40 hover:bg-indigo-50/10 focus:bg-indigo-50/10 rounded-2xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2.5 outline-none focus:ring-4 focus:ring-indigo-500/10 group shadow-sm"
                                title="Nhấp vào đây rồi ấn phím Ctrl + V để dán trực tiếp logo của khách!"
                            >
                                <div className="p-3 bg-white rounded-xl shadow-sm border border-zinc-100 group-hover:scale-110 transition-transform">
                                    <Upload className="w-5 h-5 text-indigo-500" />
                                </div>
                                <div className="space-y-1">
                                    <p className="text-xs font-semibold text-zinc-700">DÁN LOGO KHÁCH GỬI (Ctrl + V)</p>
                                    <p className="text-[11px] text-zinc-500">Click chọn vùng này rồi ấn phím dán ảnh cực nhanh</p>
                                </div>
                                <div className="w-full flex items-center justify-center gap-1.5 mt-1">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation(); // Prevent trigger paste focus outline sequence
                                            overlayInputRef.current?.click();
                                        }}
                                        className="py-1.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
                                    >
                                        Tải file lên
                                    </button>
                                    <span className="text-[11px] text-zinc-400">hoặc kéo thả ảnh</span>
                                </div>
                            </div>
                        </div>

                        {overlays.length > 0 && (
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Các lớp hiện có (Layers)</h3>
                                    <button 
                                        onClick={() => setOverlays([])}
                                        className="text-xs font-medium text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 px-2 py-1 rounded transition-colors"
                                    >
                                        Xóa tất cả
                                    </button>
                                </div>
                                <div className="space-y-2">
                                    {overlays.map((overlay, idx) => (
                                        <div key={overlay.id} className="flex flex-col gap-2 p-3 bg-zinc-50 border border-zinc-200 rounded-xl">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 bg-white rounded-lg border border-zinc-200 overflow-hidden p-1 flex items-center justify-center shadow-inner">
                                                        <div style={{
                                                            filter: [
                                                                overlay.colorMode === 'white' ? 'brightness(0) invert(1)' : 
                                                                overlay.colorMode === 'black' ? 'brightness(0)' : '',
                                                                overlay.stroke === 'white' ? 'drop-shadow(1px 0 0 white) drop-shadow(-1px 0 0 white) drop-shadow(0 1px 0 white) drop-shadow(0 -1px 0 white)' :
                                                                overlay.stroke === 'black' ? 'drop-shadow(1px 0 0 black) drop-shadow(-1px 0 0 black) drop-shadow(0 1px 0 black) drop-shadow(0 -1px 0 black)' : ''
                                                            ].filter(Boolean).join(' ') || undefined
                                                        }}>
                                                            <img src={overlay.src} alt="Layer" className="max-w-full max-h-full object-contain" />
                                                        </div>
                                                    </div>
                                                    <span className="text-sm font-medium text-zinc-700">Logo {idx + 1}</span>
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <button
                                                        onClick={() => {
                                                            const a = document.createElement('a');
                                                            a.href = overlay.src;
                                                            a.download = `logo-${idx + 1}-${Date.now()}.png`;
                                                            a.click();
                                                        }}
                                                        title="Tải Logo Này Về Máy"
                                                        className="p-2 text-zinc-500 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                                    >
                                                        <Download className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setSelectedOverlayIdForEdit(overlay.id);
                                                            setIsProcessingModalOpen(true);
                                                        }}
                                                        title="Bộ Xử Lý & Đồ Lại Nét Vector Pro"
                                                        className="p-2 text-zinc-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                                    >
                                                        <SlidersHorizontal className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleRemoveBg(overlay.id, overlay.src)}
                                                        disabled={isRemovingBg === overlay.id}
                                                        title="Tách Nền Tự Động"
                                                        className="p-2 text-zinc-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors disabled:opacity-50"
                                                    >
                                                        {isRemovingBg === overlay.id ? (
                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                        ) : (
                                                            <Wand2 className="w-4 h-4" />
                                                        )}
                                                    </button>
                                                    <button
                                                        onClick={() => removeOverlay(overlay.id)}
                                                        className="p-2 text-zinc-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                    >
                                                        <X className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 mt-1">
                                                <select
                                                    value={overlay.colorMode || 'original'}
                                                    onChange={(e) => setOverlays(prev => prev.map(o => o.id === overlay.id ? { ...o, colorMode: e.target.value as any } : o))}
                                                    className="flex-1 text-xs px-2 py-1.5 bg-white border border-zinc-200 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                                >
                                                    <option value="original">Màu gốc</option>
                                                    <option value="white">Đổ trắng</option>
                                                    <option value="black">Đổ đen</option>
                                                </select>
                                                <select
                                                    value={overlay.stroke || 'none'}
                                                    onChange={(e) => setOverlays(prev => prev.map(o => o.id === overlay.id ? { ...o, stroke: e.target.value as any } : o))}
                                                    className="flex-1 text-xs px-2 py-1.5 bg-white border border-zinc-200 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                                >
                                                    <option value="none">Không viền</option>
                                                    <option value="white">Viền trắng</option>
                                                    <option value="black">Viền đen</option>
                                                </select>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </motion.div>
                )}

            </div>
        </div>

        {/* Bộ Công cụ Xử lý Logo & Vẽ lại Vector Pro Modal */}
        <AnimatePresence>
          {isProcessingModalOpen && selectedOverlayIdForEdit && (() => {
            const activeEditingOverlay = overlays.find(o => o.id === selectedOverlayIdForEdit);
            if (!activeEditingOverlay) return null;

            return (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-zinc-950/70 backdrop-blur-md overflow-y-auto">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 15 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 15 }}
                  className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl my-auto overflow-hidden border border-zinc-200 flex flex-col max-h-[92vh]"
                >
                  {/* Header */}
                  <div className="p-5 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-2xl">
                        <Sparkles className="w-5 h-5 animate-pulse" />
                      </div>
                      <div>
                        <h2 className="text-base sm:text-lg font-bold text-zinc-900">Bộ Công cụ Xử lý Logo & Vector Hóa Chữ</h2>
                        <p className="text-xs text-zinc-500">Giúp đồ lại nét chữ mịn màng, loại bỏ hoàn toàn nền tạp nham từ ảnh khách gửi</p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setIsProcessingModalOpen(false);
                        setSelectedOverlayIdForEdit(null);
                      }}
                      className="p-2 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-full transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Modal Body */}
                  <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col lg:flex-row gap-6">
                    {/* Left Screen: Live Interactive Previews */}
                    <div className="flex-1 flex flex-col gap-4">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Xem trước kết quả</h3>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Original Image Card */}
                        <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-3 flex flex-col items-center">
                          <span className="text-xs font-semibold text-zinc-500 mb-2">Ảnh Gốc Từ Khách</span>
                          <div className="relative aspect-square w-full max-h-[220px] sm:max-h-[250px] bg-zinc-100/50 rounded-xl flex items-center justify-center p-4 border border-zinc-200/50 overflow-hidden">
                            <img
                              src={activeEditingOverlay.src}
                              alt="Source Logo"
                              className="max-w-full max-h-full object-contain"
                            />
                          </div>
                        </div>

                        {/* Clean Vector Traced Canvas Card */}
                        <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-3 flex flex-col items-center">
                          <span className="text-xs font-semibold text-zinc-700 mb-2 flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            Nét Mới Đã Xử Lý (Không Nền)
                          </span>
                          {/* Checkerboard background wrapper */}
                          <div 
                            className="relative aspect-square w-full max-h-[220px] sm:max-h-[250px] rounded-xl flex items-center justify-center p-4 border border-zinc-200 overflow-hidden"
                            style={{
                              backgroundImage: 'linear-gradient(45deg, #f3f4f6 25%, transparent 25%), linear-gradient(-45deg, #f3f4f6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f3f4f6 75%), linear-gradient(-45deg, transparent 75%, #f3f4f6 75%)',
                              backgroundSize: '12px 12px',
                              backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0',
                              backgroundColor: '#ffffff'
                            }}
                          >
                            <canvas
                              ref={canvasRef}
                              className="max-w-full max-h-full object-contain drop-shadow"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="text-xs text-zinc-500 bg-zinc-50 rounded-xl p-3 border border-zinc-100">
                        💡 <strong>Mẹo hay:</strong> Nếu chữ bị mờ hoặc vỡ nét, hãy chuyển qua phần <strong>"Vẽ Lại Bằng AI"</strong> để trí tuệ nhân tạo Gemini tái tạo lại một file vector SVG mới cứng, sắc nét từng centimet!
                      </div>
                    </div>

                    {/* Right Screen: Configuration Tools Panel */}
                    <div className="w-full lg:w-[380px] border-t lg:border-t-0 lg:border-l border-zinc-100 pt-5 lg:pt-0 lg:pl-6 flex flex-col">
                      {/* Tab Selectors */}
                      <div className="flex bg-zinc-100 p-1 rounded-xl mb-5">
                        <button
                          onClick={() => setExtractionMode('darkText')}
                          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${extractionMode === 'darkText' || extractionMode === 'lightText' ? 'bg-white text-zinc-800 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'}`}
                        >
                          Đồ Lại Nét Chữ
                        </button>
                        <button
                          onClick={() => setExtractionMode('chromaKey')}
                          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${extractionMode === 'chromaKey' ? 'bg-white text-zinc-800 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'}`}
                        >
                          Tách Màu Nền
                        </button>
                      </div>

                      {/* Tab Content 1: Vector Tracing and Recoloring */}
                      {(extractionMode === 'darkText' || extractionMode === 'lightText') && (
                        <div className="space-y-4 flex-1">
                          <div>
                            <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wide mb-2">Chế độ lọc màu tối / sáng</label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                onClick={() => setExtractionMode('darkText')}
                                className={`py-2 px-3 text-xs font-semibold rounded-lg border text-center transition-all ${extractionMode === 'darkText' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100'}`}
                              >
                                Ảnh Chữ Tối trên nền Sáng
                              </button>
                              <button
                                onClick={() => setExtractionMode('lightText')}
                                className={`py-2 px-3 text-xs font-semibold rounded-lg border text-center transition-all ${extractionMode === 'lightText' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100'}`}
                              >
                                Ảnh Chữ Sáng trên nền Tối
                              </button>
                            </div>
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wide">Ngưỡng lọc nét chữ ({processingThreshold})</label>
                              <span className="text-xs text-zinc-400 italic">Kéo để tăng/giảm độ dày nét</span>
                            </div>
                            <input
                              type="range"
                              min="0"
                              max="255"
                              value={processingThreshold}
                              onChange={(e) => setProcessingThreshold(parseInt(e.target.value, 10))}
                              className="w-full accent-indigo-600"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wide mb-2">Màu Sắc Vector Phủ Lên (Fill Paint)</label>
                            <div className="flex flex-wrap gap-1.5 mb-3">
                              {['#ffffff', '#000000', '#df1c1c', '#1e40af', '#eab308', '#059669', '#f97316', '#ff007f'].map(color => (
                                <button
                                  key={color}
                                  type="button"
                                  onClick={() => setTraceFillColor(color)}
                                  className={`w-7 h-7 rounded-full border border-zinc-200 transition-all ${traceFillColor.toLowerCase() === color.toLowerCase() ? 'ring-2 ring-indigo-500 ring-offset-1 scale-110' : 'hover:scale-105'}`}
                                  style={{ backgroundColor: color }}
                                  title={color}
                                />
                              ))}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-zinc-500">Màu tùy chọn:</span>
                              <input
                                type="text"
                                value={traceFillColor}
                                onChange={(e) => setTraceFillColor(e.target.value)}
                                className="w-24 text-xs px-2 py-1 bg-white border border-zinc-200 rounded-md font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                              <input
                                type="color"
                                value={traceFillColor}
                                onChange={(e) => setTraceFillColor(e.target.value)}
                                className="w-6 h-6 rounded cursor-pointer border-0 p-0"
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Tab Content 2: Selective Chroma Keying */}
                      {extractionMode === 'chromaKey' && (
                        <div className="space-y-4 flex-1">
                          <div>
                            <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wide mb-2">Màu nền muốn tẩy xóa</label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={chromaColor}
                                onChange={(e) => setChromaColor(e.target.value)}
                                className="w-8 h-8 rounded-lg cursor-pointer border border-zinc-200 p-0"
                              />
                              <input
                                type="text"
                                value={chromaColor}
                                onChange={(e) => setChromaColor(e.target.value)}
                                className="flex-1 text-xs px-2.5 py-1.5 bg-white border border-zinc-200 rounded-lg font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                placeholder="#ffffff"
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wide">Độ Nhạy Dung Sai ({chromaTolerance})</label>
                              <span className="text-xs text-zinc-400">Tăng để xoá màu triệt để hơn</span>
                            </div>
                            <input
                              type="range"
                              min="5"
                              max="150"
                              value={chromaTolerance}
                              onChange={(e) => setChromaTolerance(parseInt(e.target.value, 10))}
                              className="w-full accent-indigo-600"
                            />
                          </div>
                        </div>
                      )}

                      {/* Extra Pro Divider & AI SVG Vectorizer */}
                      <div className="border-t border-zinc-100 my-4 pt-4">
                        <div className="bg-gradient-to-br from-indigo-50 via-purple-50 to-zinc-50 rounded-2xl p-4 border border-indigo-100/80">
                          <div className="flex items-center justify-between mb-2">
                            <label className="text-xs font-bold text-indigo-700 uppercase tracking-wide flex items-center gap-1.5 bg-white px-2.5 py-0.5 rounded-full border border-indigo-100">
                              <Sparkles className="w-3.5 h-3.5 text-indigo-500 fill-indigo-100 animate-pulse" />
                              Studio Sáng Tạo Logo AI Pro
                            </label>
                            <span className="text-[10px] text-indigo-600 font-semibold uppercase animate-pulse">Gemini 2.5 Active</span>
                          </div>
                          
                          <p className="text-[11px] text-zinc-600 leading-relaxed mb-3">
                            AI phân tích ảnh nháp/logo mờ của khách, rồi thiết kế phát triển thành <strong>SVG Vector sắc nét</strong> uốn mượt, uốn hình tròn, hoặc thêm chi tiết tùy biến!
                          </p>

                          {/* Chat/Nhập mô tả ý tưởng với AI */}
                          <div className="mb-3">
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="text-[11px] font-bold text-zinc-500">Mô tả ý tưởng muốn vẽ (Prompt):</span>
                              <button 
                                type="button"
                                className="text-[11px] text-indigo-600 hover:underline font-semibold"
                                onClick={() => setPromptSVG("Vẽ lại logo này dạng SVG vector màu trong suốt nét vẽ dứt khoát mượt mà hoàn mỹ")}
                              >
                                Reset mặc định
                              </button>
                            </div>
                            <textarea
                              value={promptSVG}
                              onChange={(e) => setPromptSVG(e.target.value)}
                              placeholder="VD: Hãy vẽ lại logo chữ thô này thành dạng vàng kim sang trọng uốn lượn, thêm biểu tượng vương miện nhỏ ở bên trên..."
                              rows={3}
                              className="w-full text-xs p-2.5 bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none leading-relaxed text-zinc-700 shadow-inner"
                            />
                          </div>

                          {/* Preset gợi ý phong cách nhanh */}
                          <div className="mb-4">
                            <span className="text-[10px] font-bold text-zinc-400 block mb-1.5">Mẹo gợi ý vẽ nhanh:</span>
                            <div className="flex flex-wrap gap-1">
                              {[
                                { label: '🎖️ Luxury Gold', prompt: 'Đồ lại logo và chuyển toàn bộ nét chi tiết thành màu vàng kim nhũ vàng sang trọng gradient (Golden Luxury Chrome), uốn cong uyển chuyển uốn vòng tròn bao lấy logo.' },
                                { label: '🛹 Streetwear Hiphop', prompt: 'Tái cấu trúc logo sang style streetwear năng động bụi bặm, nét uốn graffiti dứt khoát dầy dặn sành điệu, thích hợp in áo thun cá tính.' },
                                { label: '🎨 Minimal Lineart', prompt: 'Chuyển đổi logo thành biểu tượng vector nét vẽ lineart tối giản thanh nhã thanh thoát, các nét uốn lượn bo cong mượt đều tinh tế.' },
                                { label: '⚡ Y2K Cyberpunk', prompt: 'Tái tạo lại logo theo chiều hướng tương lai Y2K metallic nghệ thuật, sắc sảo phong cách dẹt kim loại sành điệu chrome bạc xịn đẹp.' }
                              ].map((preset, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setPromptSVG(preset.prompt)}
                                  className={`text-[10px] px-2 py-1 rounded-lg border transition-all truncate max-w-[130px] ${promptSVG === preset.prompt ? 'bg-indigo-600 text-white border-indigo-600 font-medium' : 'bg-white hover:bg-zinc-50 text-zinc-600 border-zinc-200'}`}
                                  title={preset.prompt}
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isGeneratingVectorAI}
                            onClick={handleAIVectorizeLogo}
                            className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-md shadow-indigo-200 disabled:opacity-50 hover:scale-[1.01]"
                          >
                            {isGeneratingVectorAI ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>AI đang nghiên cứu nét vẽ & viết SVG...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                                <span>Vẽ & Thiết Kế Lại Logo Với AI</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 pt-4 border-t border-zinc-100 mt-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setIsProcessingModalOpen(false);
                            setSelectedOverlayIdForEdit(null);
                          }}
                          className="flex-1 py-3 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-semibold transition-colors"
                        >
                          Bỏ qua
                        </button>
                        <button
                          type="button"
                          onClick={saveProcessedLogo}
                          className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-indigo-100"
                        >
                          <Check className="w-4 h-4" />
                          Áp dụng ngay
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>
            );
          })()}
        </AnimatePresence>
    </div>
  );
}

function ColorPicker({ 
    label, value, onChange, enabled = true, onToggleEnable 
}: { 
    label: string, 
    value: string, 
    onChange: (v: string) => void,
    enabled?: boolean,
    onToggleEnable?: (v: boolean) => void
}) {
    const handleColorChange = (c: string) => {
        if (!enabled && onToggleEnable) {
            onToggleEnable(true);
        }
        onChange(c);
    };

    return (
        <div className={`flex flex-col p-3 border rounded-xl transition-all duration-200 shadow-sm gap-2 ${!enabled ? 'bg-zinc-50 border-zinc-200/60 opacity-75 grayscale-[0.5]' : 'bg-white border-zinc-200'}`}>
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    {onToggleEnable && (
                        <input 
                            type="checkbox" 
                            checked={enabled} 
                            onChange={(e) => onToggleEnable(e.target.checked)}
                            className="w-4 h-4 text-indigo-600 rounded border-zinc-300 focus:ring-indigo-500 cursor-pointer"
                            title="Bật/tắt ghi đè màu này"
                        />
                    )}
                    <span className={`text-sm font-medium ${enabled ? 'text-zinc-700' : 'text-zinc-500 line-through decoration-zinc-300'}`}>{label}</span>
                </div>
                <div className="flex items-center gap-3">
                    {!enabled ? (
                        <span className="text-xs text-zinc-400 italic">Giữ nguyên</span>
                    ) : (
                        <span className="text-xs text-zinc-400 font-mono uppercase">{value}</span>
                    )}
                    <div className="relative w-8 h-8 rounded-full overflow-hidden border border-zinc-200 shadow-inner title-none focus-within:ring-2 focus-within:ring-indigo-500">
                        <input
                            type="color"
                            value={value}
                            onChange={(e) => handleColorChange(e.target.value)}
                            className={`absolute -top-4 -left-4 w-16 h-16 cursor-pointer border-0 p-0 ${!enabled ? 'cursor-not-allowed' : ''}`}
                            title="Chọn màu tự do"
                        />
                    </div>
                </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-1">
                {QUICK_COLORS.map(c => (
                    <button
                        key={c}
                        onClick={() => handleColorChange(c)}
                        className={`w-6 h-6 rounded-full border border-zinc-300 shadow-sm transition-all hover:scale-110 ${value.toLowerCase() === c.toLowerCase() && enabled ? 'ring-2 ring-indigo-500 ring-offset-1 scale-110' : ''} ${!enabled ? 'opacity-50 grayscale hover:grayscale-0 hover:opacity-100' : ''}`}
                        style={{ backgroundColor: c }}
                        title={c}
                        type="button"
                    />
                ))}
            </div>
        </div>
    );
}
