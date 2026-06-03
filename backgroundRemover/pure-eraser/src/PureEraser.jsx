import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Download, Upload, Trash2, Zap, Image as ImageIcon, CheckCircle, Pipette } from 'lucide-react';

const PureEraser = () => {
  // State variables
  const [sourceImage, setSourceImage] = useState(null);
  const [processedImage, setProcessedImage] = useState(null);
  const [targetColor, setTargetColor] = useState({ r: 255, g: 255, b: 255 }); // Default white
  const [tolerance, setTolerance] = useState(50);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPickingColor, setIsPickingColor] = useState(false);
  const [fileName, setFileName] = useState('transparent_image.png');

  // Refs for canvas elements
  const canvasRef = useRef(null);
  const sourceCanvasRef = useRef(null);
  const fileInputRef = useRef(null);

  // Load initial image if provided (in this case, we'll try to load the provided filename if it were accessible via URL, but since it's a local file upload simulation, we wait for user action)
  // For the prompt's sake, we'll set up the file input handler.

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFileName(file.name.replace(/\.[^/.]+$/, "") + "_transparent.png");
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          setSourceImage(img);
          // Automatically set top-left pixel as target color
          autoDetectBackgroundColor(img);
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    }
  };

  const autoDetectBackgroundColor = (img) => {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const pixelData = ctx.getImageData(0, 0, 1, 1).data;
    setTargetColor({ r: pixelData[0], g: pixelData[1], b: pixelData[2] });
  };

  const processImage = useCallback(() => {
    if (!sourceImage) return;

    setIsProcessing(true);

    const canvas = document.createElement('canvas');
    canvas.width = sourceImage.width;
    canvas.height = sourceImage.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    // Draw original image
    ctx.drawImage(sourceImage, 0, 0);
    
    // Get image data
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // Convert target color to easy access variables
    const { r: tr, g: tg, b: tb } = targetColor;

    // Euclidean distance calculation function
    // Max distance is sqrt(255^2 + 255^2 + 255^2) approx 441.67
    const colorDistance = (r1, g1, b1, r2, g2, b2) => {
      return Math.sqrt(
        Math.pow(r1 - r2, 2) +
        Math.pow(g1 - g2, 2) +
        Math.pow(b1 - b2, 2)
      );
    };

    // Tolerance scale: 0-100 maps to 0-441 approx
    const maxDist = (tolerance / 100) * 441.67;

    // Iterate through pixels
    for (let i = 0; i < data.length; i += 4) {
      const pr = data[i];
      const pg = data[i + 1];
      const pb = data[i + 2];
      // alpha is data[i + 3]

      // Skip fully transparent pixels
      if (data[i + 3] === 0) continue;

      const dist = colorDistance(pr, pg, pb, tr, tg, tb);

      if (dist <= maxDist) {
        // If within tolerance, make transparent
        data[i + 3] = 0;
      }
    }

    // Put data back on canvas
    ctx.putImageData(imageData, 0, 0);
    
    // Set processed image data URL
    setProcessedImage(canvas.toDataURL('image/png'));
    setIsProcessing(false);

  }, [sourceImage, targetColor, tolerance]);

  // Re-process when relevant state changes
  useEffect(() => {
    if (sourceImage) {
      // Debounce slightly to prevent lag while sliding tolerance
      const timeoutId = setTimeout(() => {
        processImage();
      }, 50);
      return () => clearTimeout(timeoutId);
    }
  }, [sourceImage, targetColor, tolerance, processImage]);

  const handleSourceCanvasClick = (e) => {
    if (!isPickingColor || !sourceImage || !sourceCanvasRef.current) return;

    const rect = sourceCanvasRef.current.getBoundingClientRect();
    
    // Calculate click coordinates relative to the original image dimensions
    // The canvas is styled to fit width/height, so we need to map back to original pixels
    const scaleX = sourceImage.width / rect.width;
    const scaleY = sourceImage.height / rect.height;
    
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    // Create a temporary canvas to read the exact pixel
    const canvas = document.createElement('canvas');
    canvas.width = sourceImage.width;
    canvas.height = sourceImage.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(sourceImage, 0, 0);
    
    try {
      const pixelData = ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
      setTargetColor({ r: pixelData[0], g: pixelData[1], b: pixelData[2] });
      setIsPickingColor(false); // Turn off picker mode after selection
    } catch(err) {
      console.error("Could not pick color due to CORS or other canvas restrictions", err);
      setIsPickingColor(false);
    }
  };

  const rgbToHex = (r, g, b) => '#' + [r, g, b].map(x => {
    const hex = x.toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');

  const handleClear = () => {
    setSourceImage(null);
    setProcessedImage(null);
    setIsPickingColor(false);
  };

  const handleExport = () => {
    if (!processedImage) return;
    const link = document.createElement('a');
    link.href = processedImage;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-screen bg-[#0f172a] text-slate-200 font-sans overflow-hidden">
      
      {/* LEFT SIDEBAR - Controls */}
      <div className="w-80 bg-[#1e293b] border-r border-slate-700 flex flex-col shadow-xl z-10 flex-shrink-0">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-700 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Zap size={24} className="text-white fill-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">PureEraser</h1>
        </div>

        {/* Controls Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          
          {/* Target Color Section */}
          <div className="space-y-3">
            <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Target Color</h2>
            
            <div className="flex items-center gap-4">
              <div 
                className="w-16 h-16 rounded-xl border-2 border-slate-600 shadow-inner flex-shrink-0"
                style={{ backgroundColor: `rgb(${targetColor.r}, ${targetColor.g}, ${targetColor.b})` }}
                title={`RGB: ${targetColor.r}, ${targetColor.g}, ${targetColor.b}`}
              ></div>
              
              <div className="flex flex-col gap-2 w-full">
                <div className="font-mono text-sm text-slate-300">
                  {rgbToHex(targetColor.r, targetColor.g, targetColor.b).toUpperCase()}
                </div>
                <button 
                  onClick={() => setIsPickingColor(!isPickingColor)}
                  disabled={!sourceImage}
                  className={`flex items-center justify-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors border
                    ${!sourceImage ? 'opacity-50 cursor-not-allowed bg-slate-800 border-slate-700 text-slate-500' : 
                      isPickingColor ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-700 hover:bg-slate-600 border-slate-600 text-slate-200'}`}
                >
                  <Pipette size={16} />
                  {isPickingColor ? 'Click Image' : 'Pick Color'}
                </button>
              </div>
            </div>
          </div>

          {/* Tolerance Section */}
          <div className="space-y-4">
            <div className="flex justify-between items-end">
               <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Tolerance</h2>
               <span className="text-2xl font-light text-blue-400">{tolerance}</span>
            </div>
            
            <input 
              type="range" 
              min="0" 
              max="100" 
              value={tolerance} 
              onChange={(e) => setTolerance(parseInt(e.target.value))}
              disabled={!sourceImage}
              className={`w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500
                ${!sourceImage ? 'opacity-50 cursor-not-allowed' : ''}`}
            />
            <div className="flex justify-between text-xs text-slate-500 font-medium px-1">
              <span>STRICT</span>
              <span>LOOSE</span>
            </div>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t border-slate-700 bg-[#1e293b] space-y-4">
          
          {/* Status Indicator */}
          <div className="flex items-center gap-2 h-6">
             {processedImage && !isProcessing && (
                <>
                  <CheckCircle size={16} className="text-emerald-400" />
                  <span className="text-sm text-emerald-400 font-medium">Ready to export</span>
                </>
             )}
          </div>

          <button 
            onClick={handleExport}
            disabled={!processedImage}
            className={`w-full py-3 px-4 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all duration-200
              ${!processedImage 
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed' 
                : 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 hover:-translate-y-0.5'}`}
          >
            <Download size={18} />
            Export PNG
          </button>

          <button 
            onClick={handleClear}
            disabled={!sourceImage}
            className={`w-full py-3 px-4 rounded-xl font-medium flex items-center justify-center gap-2 transition-colors
              ${!sourceImage 
                ? 'text-slate-600 cursor-not-allowed' 
                : 'text-slate-400 hover:text-rose-400 hover:bg-slate-800'}`}
          >
            <Trash2 size={18} />
            Clear All
          </button>
        </div>
      </div>

      {/* RIGHT MAIN AREA - Viewers */}
      <div className="flex-1 flex flex-col h-full bg-[#0f172a] overflow-hidden">
        
        {!sourceImage ? (
          // Upload Prompt State
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            <div 
               className="w-full max-w-2xl h-96 border-2 border-dashed border-slate-600 rounded-3xl flex flex-col items-center justify-center text-slate-400 hover:border-blue-500 hover:text-blue-400 transition-colors cursor-pointer bg-slate-800/50"
               onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={48} className="mb-4 opacity-80" />
              <h3 className="text-xl font-semibold text-slate-200 mb-2">Upload an image</h3>
              <p className="text-sm mb-6 text-center max-w-md">Select a sprite sheet or image with a solid background color to make it transparent.</p>
              <button className="px-6 py-2 bg-slate-700 rounded-lg text-white font-medium hover:bg-slate-600 transition-colors">
                Browse Files
              </button>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileUpload} 
                accept="image/*" 
                className="hidden" 
              />
            </div>
            
            {/* Contextual instruction for Gemini interaction */}
             <div className="mt-8 text-center text-slate-500 max-w-lg">
                <p>Since you provided <code className="text-slate-400 bg-slate-800 px-1 rounded">Gemini_Generated_Image_hkt1j2hkt1j2hkt1.png</code>, please save it to your computer and upload it here using the button above.</p>
             </div>
          </div>
        ) : (
          // Split View State
          <div className="flex-1 flex flex-col h-full overflow-hidden">
            
            {/* Top View: Source Image */}
            <div className="flex-1 border-b border-slate-800 flex flex-col bg-[#0b1121] relative group overflow-hidden">
              <div className="absolute top-4 left-4 z-10 bg-black/50 backdrop-blur-md px-3 py-1.5 rounded-lg flex items-center gap-2 border border-white/10">
                <ImageIcon size={16} className="text-slate-300" />
                <span className="text-xs font-semibold tracking-wider text-slate-300">SOURCE IMAGE</span>
              </div>
              
              <div 
                className={`flex-1 flex items-center justify-center p-4 overflow-auto ${isPickingColor ? 'cursor-crosshair' : ''}`}
                onClick={handleSourceCanvasClick}
              >
                {/* We use an img tag here for easy rendering, but click logic uses its dimensions */}
                <img 
                  ref={sourceCanvasRef}
                  src={sourceImage.src} 
                  alt="Source" 
                  className={`max-w-full max-h-full object-contain drop-shadow-2xl rounded-sm ${isPickingColor ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-[#0b1121]' : ''}`}
                  draggable="false"
                />
              </div>
              
              {isPickingColor && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-blue-600 text-white px-4 py-2 rounded-full text-sm font-medium shadow-lg animate-pulse">
                  Click anywhere on the image to pick the background color
                </div>
              )}
            </div>

            {/* Bottom View: Preview Result */}
            <div className="flex-1 flex flex-col relative overflow-hidden bg-slate-900">
               <div className="absolute top-4 left-4 z-10 bg-black/50 backdrop-blur-md px-3 py-1.5 rounded-lg flex items-center gap-2 border border-white/10">
                <Zap size={16} className="text-blue-400" />
                <span className="text-xs font-semibold tracking-wider text-slate-300">PREVIEW RESULT</span>
              </div>

              {/* Checkerboard Background Pattern inline style */}
              <div 
                className="flex-1 flex items-center justify-center p-4 overflow-auto"
                style={{
                  backgroundImage: `
                    linear-gradient(45deg, #1e293b 25%, transparent 25%), 
                    linear-gradient(-45deg, #1e293b 25%, transparent 25%), 
                    linear-gradient(45deg, transparent 75%, #1e293b 75%), 
                    linear-gradient(-45deg, transparent 75%, #1e293b 75%)
                  `,
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px'
                }}
              >
                {processedImage && (
                  <img 
                    src={processedImage} 
                    alt="Processed Transparent" 
                    className="max-w-full max-h-full object-contain drop-shadow-xl"
                  />
                )}
              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
};

export default PureEraser;