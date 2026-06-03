import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Download, Upload, Trash2, Zap, Image as ImageIcon, CheckCircle, Pipette, X } from 'lucide-react';
import useEditorStore from '../../store/editorStore';
import './Modals.css';

const PureEraserModal = () => {
  const { isPureEraserModalOpen, setModalOpen } = useEditorStore();

  // State variables
  const [sourceImage, setSourceImage] = useState(null);
  const [processedImage, setProcessedImage] = useState(null);
  const [targetColor, setTargetColor] = useState({ r: 255, g: 255, b: 255 });
  const [tolerance, setTolerance] = useState(50);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPickingColor, setIsPickingColor] = useState(false);
  const [fileName, setFileName] = useState('transparent_image.png');

  // Refs
  const sourceCanvasRef = useRef(null);
  const fileInputRef = useRef(null);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFileName(file.name.replace(/\.[^/.]+$/, "") + "_transparent.png");
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          setSourceImage(img);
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
    
    ctx.drawImage(sourceImage, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    const { r: tr, g: tg, b: tb } = targetColor;

    const colorDistance = (r1, g1, b1, r2, g2, b2) => {
      return Math.sqrt(
        Math.pow(r1 - r2, 2) +
        Math.pow(g1 - g2, 2) +
        Math.pow(b1 - b2, 2)
      );
    };

    const maxDist = (tolerance / 100) * 441.67;

    for (let i = 0; i < data.length; i += 4) {
      const pr = data[i];
      const pg = data[i + 1];
      const pb = data[i + 2];

      if (data[i + 3] === 0) continue;

      const dist = colorDistance(pr, pg, pb, tr, tg, tb);

      if (dist <= maxDist) {
        data[i + 3] = 0;
      }
    }

    ctx.putImageData(imageData, 0, 0);
    setProcessedImage(canvas.toDataURL('image/png'));
    setIsProcessing(false);

  }, [sourceImage, targetColor, tolerance]);

  useEffect(() => {
    if (sourceImage) {
      const timeoutId = setTimeout(() => {
        processImage();
      }, 50);
      return () => clearTimeout(timeoutId);
    }
  }, [sourceImage, targetColor, tolerance, processImage]);

  const handleSourceCanvasClick = (e) => {
    if (!isPickingColor || !sourceImage || !sourceCanvasRef.current) return;

    const rect = sourceCanvasRef.current.getBoundingClientRect();
    const scaleX = sourceImage.width / rect.width;
    const scaleY = sourceImage.height / rect.height;
    
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const canvas = document.createElement('canvas');
    canvas.width = sourceImage.width;
    canvas.height = sourceImage.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(sourceImage, 0, 0);
    
    try {
      const pixelData = ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
      setTargetColor({ r: pixelData[0], g: pixelData[1], b: pixelData[2] });
      setIsPickingColor(false);
    } catch(err) {
      console.error(err);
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

  if (!isPureEraserModalOpen) return null;

  return (
    <div className="modal-overlay" style={{ zIndex: 9999 }}>
      <div className="modal-content glass-panel" style={{ width: '90vw', height: '90vh', maxWidth: '1200px', display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}>
        
        <div className="modal-header" style={{ padding: '16px 24px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Zap size={20} style={{ color: '#3b82f6' }} />
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>PureEraser</h2>
          </div>
          <button onClick={() => setModalOpen('PureEraser', false)}><X size={20} /></button>
        </div>

        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Controls Sidebar */}
          <div style={{ width: '280px', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', background: 'rgba(0,0,0,0.2)' }}>
            <div style={{ flex: 1, padding: '20px', overflowY: 'auto' }}>
              
              <div style={{ marginBottom: '24px' }}>
                <h3 style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '12px' }}>Target Color</h3>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <div 
                    style={{ width: '48px', height: '48px', borderRadius: '8px', border: '1px solid var(--border)', backgroundColor: `rgb(${targetColor.r}, ${targetColor.g}, ${targetColor.b})` }}
                  ></div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '0.85rem', fontFamily: 'monospace', marginBottom: '8px' }}>
                      {rgbToHex(targetColor.r, targetColor.g, targetColor.b).toUpperCase()}
                    </div>
                    <button 
                      onClick={() => setIsPickingColor(!isPickingColor)}
                      disabled={!sourceImage}
                      className={isPickingColor ? "btn-primary" : "btn-secondary"}
                      style={{ width: '100%', fontSize: '0.8rem', padding: '6px' }}
                    >
                      <Pipette size={14} style={{ marginRight: '6px' }} />
                      {isPickingColor ? 'Click Image' : 'Pick Color'}
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Tolerance</h3>
                  <span style={{ color: '#3b82f6', fontWeight: 'bold' }}>{tolerance}</span>
                </div>
                <input 
                  type="range" 
                  min="0" max="100" 
                  value={tolerance} 
                  onChange={(e) => setTolerance(parseInt(e.target.value))}
                  disabled={!sourceImage}
                  style={{ width: '100%' }}
                />
              </div>

            </div>

            <div style={{ padding: '20px', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <button 
                onClick={handleExport}
                disabled={!processedImage}
                className="btn-primary"
                style={{ width: '100%', justifyContent: 'center' }}
              >
                <Download size={16} style={{ marginRight: '8px' }} />
                Export PNG
              </button>
              <button 
                onClick={handleClear}
                disabled={!sourceImage}
                className="btn-secondary"
                style={{ width: '100%', justifyContent: 'center', color: '#f87171' }}
              >
                <Trash2 size={16} style={{ marginRight: '8px' }} />
                Clear All
              </button>
            </div>
          </div>

          {/* Viewers Area */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {!sourceImage ? (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px' }}>
                <div 
                   style={{ width: '100%', maxWidth: '500px', height: '300px', border: '2px dashed var(--border)', borderRadius: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', background: 'rgba(255,255,255,0.02)' }}
                   onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={32} style={{ color: 'var(--text-secondary)', marginBottom: '16px' }} />
                  <h3 style={{ marginBottom: '8px' }}>Upload Image</h3>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center' }}>Click to browse PNG/JPG files</p>
                  <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" style={{ display: 'none' }} />
                </div>
              </div>
            ) : (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                
                {/* Top View: Source Image */}
                <div style={{ flex: 1, borderBottom: '1px solid var(--border)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: '20px', background: '#0f172a' }}>
                  <div style={{ position: 'absolute', top: '10px', left: '10px', background: 'rgba(0,0,0,0.5)', padding: '4px 8px', borderRadius: '4px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ImageIcon size={14} /> SOURCE
                  </div>
                  <div 
                    style={{ cursor: isPickingColor ? 'crosshair' : 'default', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    onClick={handleSourceCanvasClick}
                  >
                    <img 
                      ref={sourceCanvasRef}
                      src={sourceImage.src} 
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', imageRendering: 'pixelated' }}
                      draggable="false"
                    />
                  </div>
                </div>

                {/* Bottom View: Preview */}
                <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: '20px', background: '#1e293b', backgroundImage: 'linear-gradient(45deg, #0f172a 25%, transparent 25%), linear-gradient(-45deg, #0f172a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #0f172a 75%), linear-gradient(-45deg, transparent 75%, #0f172a 75%)', backgroundSize: '20px 20px', backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px' }}>
                  <div style={{ position: 'absolute', top: '10px', left: '10px', background: 'rgba(0,0,0,0.5)', padding: '4px 8px', borderRadius: '4px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Zap size={14} style={{ color: '#3b82f6' }} /> PREVIEW
                  </div>
                  {processedImage && (
                    <img 
                      src={processedImage} 
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', imageRendering: 'pixelated' }}
                    />
                  )}
                </div>

              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};

export default PureEraserModal;
