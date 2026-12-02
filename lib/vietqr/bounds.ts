// lib/vietqr/bounds.ts

interface BarcodeDetectorLike {
  detect: (source: HTMLCanvasElement) => Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
}

interface BarcodeDetectorCtor {
  getSupportedFormats: () => Promise<string[]>;
  new (opts: { formats: string[] }): BarcodeDetectorLike;
}

export async function detectQRCodeBounds(
  canvas: HTMLCanvasElement
): Promise<{ x: number; y: number; width: number; height: number }> {
  const width = canvas.width;
  const height = canvas.height;

  // 1. Native BarcodeDetector if supported
  if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
    try {
      const Detector = (window as unknown as { BarcodeDetector: BarcodeDetectorCtor })
        .BarcodeDetector;
      const formats = await Detector.getSupportedFormats();
      if (formats.includes('qr_code')) {
        const detector = new Detector({ formats: ['qr_code'] });
        const results = await detector.detect(canvas);
        if (results && results.length > 0) {
          const box = results[0].boundingBox;
          const pad = box.width * 0.15;
          const side = Math.max(box.width, box.height) + pad * 2;
          const cx = box.x + box.width / 2;
          const cy = box.y + box.height / 2;
          let x = Math.max(0, cx - side / 2);
          let y = Math.max(0, cy - side / 2);
          if (x + side > width) x = width - side;
          if (y + side > height) y = height - side;
          return { x, y, width: side, height: side };
        }
      }
    } catch (e) {
      console.warn('Native BarcodeDetector failed, falling back to custom detector:', e);
    }
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return { x: 0, y: 0, width, height };
  const data = ctx.getImageData(0, 0, width, height).data;

  let minVal = 255;
  let maxVal = 0;
  const grays = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    grays[i / 4] = gray;
    if (gray < minVal) minVal = gray;
    if (gray > maxVal) maxVal = gray;
  }

  const threshold = (minVal + maxVal) / 2;
  const binary = new Uint8Array(width * height);
  for (let i = 0; i < grays.length; i++) {
    binary[i] = grays[i] < threshold ? 1 : 0;
  }

  // 2. Finder pattern search (1:1:3:1:1 horizontal runs scan)
  const centers: Array<{ x: number; y: number }> = [];
  const checkRatio = (runs: number[]) => {
    const total = runs.reduce((a, b) => a + b, 0);
    if (total < 7) return false;
    const moduleSize = total / 7;
    const maxVariance = moduleSize * 0.4;
    return (
      Math.abs(runs[0] - moduleSize) < maxVariance &&
      Math.abs(runs[1] - moduleSize) < maxVariance &&
      Math.abs(runs[2] - 3 * moduleSize) < maxVariance * 3 &&
      Math.abs(runs[3] - moduleSize) < maxVariance &&
      Math.abs(runs[4] - moduleSize) < maxVariance
    );
  };

  const shiftRuns = (runs: number[]) => {
    runs[0] = runs[2];
    runs[1] = runs[3];
    runs[2] = runs[4];
    runs[3] = 1;
    runs[4] = 0;
  };

  for (let y = 0; y < height; y += 2) {
    let currentState = 0;
    const runLengths = [0, 0, 0, 0, 0];
    for (let x = 0; x < width; x++) {
      const pixel = binary[y * width + x];
      if (pixel === 1) {
        if (currentState % 2 !== 0) currentState++;
        runLengths[currentState]++;
      } else if (currentState % 2 === 1) {
        runLengths[currentState]++;
      } else if (currentState === 4) {
        if (checkRatio(runLengths)) {
          centers.push({ x: x - runLengths[4] - runLengths[3] - runLengths[2] / 2, y });
        }
        shiftRuns(runLengths);
        runLengths[4] = 1;
        currentState = 4;
      } else {
        currentState++;
        runLengths[currentState]++;
      }
    }
  }

  const groupedCenters: Array<{ x: number; y: number; count: number }> = [];
  centers.forEach((p) => {
    for (const g of groupedCenters) {
      if (Math.hypot(g.x - p.x, g.y - p.y) < 15) {
        g.x = (g.x * g.count + p.x) / (g.count + 1);
        g.y = (g.y * g.count + p.y) / (g.count + 1);
        g.count++;
        return;
      }
    }
    groupedCenters.push({ x: p.x, y: p.y, count: 1 });
  });

  if (groupedCenters.length >= 3) {
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    groupedCenters.forEach((c) => {
      if (c.x < minX) minX = c.x;
      if (c.x > maxX) maxX = c.x;
      if (c.y < minY) minY = c.y;
      if (c.y > maxY) maxY = c.y;
    });

    const paddingX = (maxX - minX) * 0.22;
    const paddingY = (maxY - minY) * 0.22;
    let left = Math.max(0, minX - paddingX);
    const right = Math.min(width, maxX + paddingX);
    let top = Math.max(0, minY - paddingY);
    const bottom = Math.min(height, maxY + paddingY);

    if (right - left > 20 && bottom - top > 20) {
      const side = Math.max(right - left, bottom - top);
      left = Math.max(0, (left + right) / 2 - side / 2);
      top = Math.max(0, (top + bottom) / 2 - side / 2);
      const finalSide = Math.min(side, Math.min(width, height));
      if (left + finalSide > width) left = width - finalSide;
      if (top + finalSide > height) top = height - finalSide;
      return { x: left, y: top, width: finalSide, height: finalSide };
    }
  }

  // 3. Transition Density Grid Scanner
  const cellSize = 15;
  const cols = Math.floor(width / cellSize);
  const rows = Math.floor(height / cellSize);
  const density = new Int32Array(cols * rows);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width - 1; x++) {
      if (binary[y * width + x] !== binary[y * width + x + 1]) {
        const col = Math.floor(x / cellSize);
        const row = Math.floor(y / cellSize);
        if (col < cols && row < rows) density[row * cols + col]++;
      }
    }
  }
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height - 1; y++) {
      if (binary[y * width + x] !== binary[(y + 1) * width + x]) {
        const col = Math.floor(x / cellSize);
        const row = Math.floor(y / cellSize);
        if (col < cols && row < rows) density[row * cols + col]++;
      }
    }
  }

  let maxDensity = 0;
  for (let i = 0; i < density.length; i++) {
    if (density[i] > maxDensity) maxDensity = density[i];
  }

  const densThreshold = maxDensity * 0.4;
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (density[r * cols + c] > densThreshold) {
        sumX += c * cellSize + cellSize / 2;
        sumY += r * cellSize + cellSize / 2;
        count++;
      }
    }
  }

  if (count > 0) {
    const cx = sumX / count;
    const cy = sumY / count;
    let maxDistX = 0;
    let maxDistY = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (density[r * cols + c] > densThreshold) {
          const dx = Math.abs(c * cellSize + cellSize / 2 - cx);
          const dy = Math.abs(r * cellSize + cellSize / 2 - cy);
          if (dx > maxDistX) maxDistX = dx;
          if (dy > maxDistY) maxDistY = dy;
        }
      }
    }
    const paddedSide = Math.max(maxDistX * 2, maxDistY * 2) * 1.15;
    let left = Math.max(0, cx - paddedSide / 2);
    let top = Math.max(0, cy - paddedSide / 2);
    const finalSide = Math.min(paddedSide, Math.min(width, height));
    if (left + finalSide > width) left = width - finalSide;
    if (top + finalSide > height) top = height - finalSide;
    return { x: left, y: top, width: finalSide, height: finalSide };
  }

  // 4. Center Crop fallback
  const side = Math.min(width, height) * 0.8;
  return {
    x: (width - side) / 2,
    y: (height - side) / 2,
    width: side,
    height: side,
  };
}
