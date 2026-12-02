// lib/vietqr/scan.ts
import { detectQRCodeBounds } from './bounds';
import { parseQrTextRobust } from './parser';

interface BarcodeDetectorCtor {
  new (opts: { formats: string[] }): {
    detect: (canvas: HTMLCanvasElement) => Promise<Array<{ rawValue: string }>>;
  };
}

async function decodeQrFromCanvas(canvas: HTMLCanvasElement): Promise<string> {
  if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
    try {
      const Detector = (window as unknown as { BarcodeDetector: BarcodeDetectorCtor })
        .BarcodeDetector;
      const detector = new Detector({ formats: ['qr_code'] });
      const results = await detector.detect(canvas);
      if (results && results.length > 0 && results[0].rawValue) {
        return results[0].rawValue;
      }
    } catch (e) {
      console.warn('Lỗi BarcodeDetector native:', e);
    }
  }

  try {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const jsQR = (await import('jsqr')).default;
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imgData.data, imgData.width, imgData.height);
      if (decoded?.data) return decoded.data;
    }
  } catch (e) {
    console.warn('Lỗi giải mã QR bằng jsQR:', e);
  }

  return '';
}

export interface ScannedQrResult {
  qrDataUrl: string;
  owner: string;
  number: string;
  brand: string;
}

export function scanAndCropQrFile(file: File): Promise<ScannedQrResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      const img = new window.Image();
      img.onload = async () => {
        let qrText = '';

        const origCanvas = document.createElement('canvas');
        origCanvas.width = img.width;
        origCanvas.height = img.height;
        const origCtx = origCanvas.getContext('2d');
        if (origCtx) {
          origCtx.drawImage(img, 0, 0);
          qrText = await decodeQrFromCanvas(origCanvas);
        }

        const canvas = document.createElement('canvas');
        const maxDim = 600;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = (h / w) * maxDim;
            w = maxDim;
          } else {
            w = (w / h) * maxDim;
            h = maxDim;
          }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');

        let finalQrData = dataUrl;
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          if (!qrText) {
            qrText = await decodeQrFromCanvas(canvas);
          }

          const bounds = await detectQRCodeBounds(canvas);
          const cropCanvas = document.createElement('canvas');
          cropCanvas.width = 300;
          cropCanvas.height = 300;
          const cropCtx = cropCanvas.getContext('2d');
          if (cropCtx) {
            cropCtx.fillStyle = '#ffffff';
            cropCtx.fillRect(0, 0, 300, 300);
            cropCtx.drawImage(
              canvas,
              bounds.x,
              bounds.y,
              bounds.width,
              bounds.height,
              0,
              0,
              300,
              300
            );
            finalQrData = cropCanvas.toDataURL('image/jpeg', 0.95);
          }
        }

        let owner = '';
        let number = '';
        let brand = '';
        if (qrText) {
          try {
            const parsed = parseQrTextRobust(qrText);
            owner = parsed.owner;
            number = parsed.number;
            brand = parsed.brand;
          } catch (err) {
            console.error('Lỗi giải mã thông tin QR:', err);
          }
        }

        resolve({ qrDataUrl: finalQrData, owner, number, brand });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
