// Convert hex to RGBA array [R, G, B, A]
export const hexToRgba = (hex, alpha = 255) => {
  if (hex === 'transparent') return [0, 0, 0, 0];
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b, alpha];
};

// ColorsMatch checks if two colors are identical within a tolerance
const colorsMatch = (data, pos, color, tolerance) => {
  return (
    Math.abs(data[pos] - color[0]) <= tolerance &&
    Math.abs(data[pos + 1] - color[1]) <= tolerance &&
    Math.abs(data[pos + 2] - color[2]) <= tolerance &&
    Math.abs(data[pos + 3] - color[3]) <= tolerance
  );
};

// Bresenham's line algorithm for drawing anti-aliased lines on ImageData
export const drawLine = (imageData, x0, y0, x1, y1, color, brushSize) => {
  const data = imageData.data;
  const width = imageData.width;
  const height = imageData.height;
  
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = (x0 < x1) ? 1 : -1;
  const sy = (y0 < y1) ? 1 : -1;
  let err = dx - dy;

  // Square brush stamping
  const drawBrush = (cx, cy) => {
    const half = Math.floor(brushSize / 2);
    const startX = cx - half;
    const startY = cy - half;
    for (let y = 0; y < brushSize; y++) {
      for (let x = 0; x < brushSize; x++) {
        const px = startX + x;
        const py = startY + y;
        if (px >= 0 && px < width && py >= 0 && py < height) {
          const index = (py * width + px) * 4;
          // Support eraser (color[3] === 0)
          data[index] = color[0];
          data[index + 1] = color[1];
          data[index + 2] = color[2];
          data[index + 3] = color[3];
        }
      }
    }
  };

  while (true) {
    drawBrush(x0, y0);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
  }
};

// Optimized Breadth-First Search Flood Fill
export const floodFill = (imageData, startX, startY, fillColorHex, tolerance = 32) => {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;
  
  const startPos = (startY * width + startX) * 4;
  const targetColor = [
    data[startPos],
    data[startPos + 1],
    data[startPos + 2],
    data[startPos + 3],
  ];
  
  const fillRgba = hexToRgba(fillColorHex);

  // If target color is same as fill color, do nothing
  if (
    Math.abs(targetColor[0] - fillRgba[0]) <= tolerance &&
    Math.abs(targetColor[1] - fillRgba[1]) <= tolerance &&
    Math.abs(targetColor[2] - fillRgba[2]) <= tolerance &&
    Math.abs(targetColor[3] - fillRgba[3]) <= tolerance
  ) {
    return;
  }

  const pixelStack = [[startX, startY]];

  while (pixelStack.length) {
    const newPos = pixelStack.pop();
    const x = newPos[0];
    let y = newPos[1];

    let currentPos = (y * width + x) * 4;
    
    // Move up to the topmost matching pixel
    while (y >= 0 && colorsMatch(data, currentPos, targetColor, tolerance)) {
      y--;
      currentPos -= width * 4;
    }
    
    y++;
    currentPos += width * 4;
    
    let reachLeft = false;
    let reachRight = false;
    
    while (y < height && colorsMatch(data, currentPos, targetColor, tolerance)) {
      data[currentPos] = fillRgba[0];
      data[currentPos + 1] = fillRgba[1];
      data[currentPos + 2] = fillRgba[2];
      data[currentPos + 3] = fillRgba[3];
      
      if (x > 0) {
        if (colorsMatch(data, currentPos - 4, targetColor, tolerance)) {
          if (!reachLeft) {
            pixelStack.push([x - 1, y]);
            reachLeft = true;
          }
        } else if (reachLeft) {
          reachLeft = false;
        }
      }
      
      if (x < width - 1) {
        if (colorsMatch(data, currentPos + 4, targetColor, tolerance)) {
          if (!reachRight) {
            pixelStack.push([x + 1, y]);
            reachRight = true;
          }
        } else if (reachRight) {
          reachRight = false;
        }
      }
      
      y++;
      currentPos += width * 4;
    }
  }
};

// Edge-based flood fill to remove solid background color (for pixel art)
export const removeBackground = (imageData, tolerance = 32) => {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;

  const borderColors = {};
  let maxCount = 0;
  let bgRgba = null;

  const countColor = (pos) => {
    if (data[pos + 3] === 0) return; 
    const key = `${data[pos]},${data[pos+1]},${data[pos+2]}`;
    borderColors[key] = (borderColors[key] || 0) + 1;
    if (borderColors[key] > maxCount) {
      maxCount = borderColors[key];
      bgRgba = [data[pos], data[pos+1], data[pos+2], data[pos+3]];
    }
  };

  for (let x = 0; x < width; x++) {
    countColor((0 * width + x) * 4);
    countColor(((height - 1) * width + x) * 4);
  }
  for (let y = 0; y < height; y++) {
    countColor((y * width + 0) * 4);
    countColor((y * width + width - 1) * 4);
  }

  if (!bgRgba) return false;

  const pixelStack = [];
  let modified = false;
  
  const checkAndPush = (x, y) => {
    const pos = (y * width + x) * 4;
    if (data[pos + 3] > 0 && colorsMatch(data, pos, bgRgba, tolerance)) {
      data[pos] = 0;
      data[pos + 1] = 0;
      data[pos + 2] = 0;
      data[pos + 3] = 0;
      pixelStack.push([x, y]);
      modified = true;
    }
  };

  // Seed borders
  for (let x = 0; x < width; x++) {
    checkAndPush(x, 0);
    checkAndPush(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    checkAndPush(0, y);
    checkAndPush(width - 1, y);
  }

  while (pixelStack.length > 0) {
    const [x, y] = pixelStack.pop();
    if (x > 0) checkAndPush(x - 1, y);
    if (x < width - 1) checkAndPush(x + 1, y);
    if (y > 0) checkAndPush(x, y - 1);
    if (y < height - 1) checkAndPush(x, y + 1);
  }
  
  return modified;
};
