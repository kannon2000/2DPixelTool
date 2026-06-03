import useEditorStore from '../../store/editorStore';
import { X, Upload } from 'lucide-react';
import './Modals.css';
import { useRef, useState } from 'react';

const ImportModal = () => {
  const { isImportModalOpen, setModalOpen, frames, activeFrameIndex, activeLayerIndex } = useEditorStore();
  
  const activeFrame = frames[activeFrameIndex] || frames[0];
  const width = activeFrame?.width || 64;
  const height = activeFrame?.height || 64;

  const [imageSrc, setImageSrc] = useState(null);
  const [previewSize, setPreviewSize] = useState({ w: width, h: height });
  const [crop, setCrop] = useState({ x: 0, y: 0, w: width, h: height });
  const [originalSize, setOriginalSize] = useState({ w: 0, h: 0 });
  const imgRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  
  const handleFile = (e) => {
    const file = e.target.files[0];
    if (file && (file.type === 'image/png' || file.type === 'image/svg+xml')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImageSrc(event.target.result);
        const img = new Image();
        img.onload = () => {
          setOriginalSize({ w: img.naturalWidth, h: img.naturalHeight });
          setCrop({ x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight });
          setPreviewSize({ w: img.naturalWidth > width ? width : img.naturalWidth, h: img.naturalHeight > height ? height : img.naturalHeight });
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePointerDown = (e) => {
    if (!imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setIsDragging(true);
    setDragStart({ x, y });
    const scaleX = originalSize.w / rect.width;
    const scaleY = originalSize.h / rect.height;
    setCrop({ x: Math.round(x * scaleX), y: Math.round(y * scaleY), w: 0, h: 0 });
  };

  const handlePointerMove = (e) => {
    if (!isDragging || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    let x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    let y = Math.max(0, Math.min(e.clientY - rect.top, rect.height));

    const scaleX = originalSize.w / rect.width;
    const scaleY = originalSize.h / rect.height;
    
    const curX = Math.min(dragStart.x, x);
    const curY = Math.min(dragStart.y, y);
    const curW = Math.abs(x - dragStart.x);
    const curH = Math.abs(y - dragStart.y);

    const newCrop = {
      x: Math.round(curX * scaleX),
      y: Math.round(curY * scaleY),
      w: Math.round(curW * scaleX),
      h: Math.round(curH * scaleY)
    };
    setCrop(newCrop);
    setPreviewSize({ w: newCrop.w, h: newCrop.h });
  };

  const handlePointerUp = () => setIsDragging(false);

  const handleRasterize = () => {
    if (!imageSrc) return;
    
    const activeFrame = useEditorStore.getState().frames[activeFrameIndex];
    if (!activeFrame) return;
    const layersStore = activeFrame.layers;
    const activeLayer = layersStore[activeLayerIndex];
    if (!activeLayer) return;
    
    const canvas = document.getElementById(`layer-${activeFrame.id}-${activeLayer.id}`);
    if (canvas) {
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.onload = () => {
        // Draw centered and resized with cropping
        ctx.imageSmoothingEnabled = false;
        
        const x = (width - previewSize.w) / 2;
        const y = (height - previewSize.h) / 2;
        ctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, x, y, previewSize.w, previewSize.h);
        
        useEditorStore.getState().pushHistory([...layersStore.map(l => document.getElementById(`layer-${activeFrame.id}-${l.id}`).getContext('2d').getImageData(0,0,activeFrame.width,activeFrame.height))]);
        setModalOpen('Import', false);
        setImageSrc(null);
      };
      img.src = imageSrc;
    }
  };

  const handleAutoExtract = () => {
    if (!imageSrc) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      
      const width = canvas.width;
      const height = canvas.height;
      const visited = new Uint8Array(width * height);
      
      const sprites = [];
      
      const getPixelAlpha = (x, y) => {
        if (x < 0 || x >= width || y < 0 || y >= height) return 0;
        return data[(y * width + x) * 4 + 3];
      };

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const idx = y * width + x;
          if (visited[idx]) continue;
          
          if (getPixelAlpha(x, y) > 0) {
            const queue = [[x, y]];
            visited[idx] = 1;
            
            let minX = x, maxX = x, minY = y, maxY = y;
            let head = 0;
            
            while (head < queue.length) {
              const [cx, cy] = queue[head++];
              
              if (cx < minX) minX = cx;
              if (cx > maxX) maxX = cx;
              if (cy < minY) minY = cy;
              if (cy > maxY) maxY = cy;
              
              for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                  if (dx === 0 && dy === 0) continue;
                  const nx = cx + dx;
                  const ny = cy + dy;
                  if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                    const nIdx = ny * width + nx;
                    if (!visited[nIdx] && getPixelAlpha(nx, ny) > 0) {
                      visited[nIdx] = 1;
                      queue.push([nx, ny]);
                    }
                  }
                }
              }
            }
            
            const w = maxX - minX + 1;
            const h = maxY - minY + 1;
            
            // Extract the sprite image
            const spriteCanvas = document.createElement('canvas');
            spriteCanvas.width = w;
            spriteCanvas.height = h;
            const sCtx = spriteCanvas.getContext('2d');
            sCtx.drawImage(canvas, minX, minY, w, h, 0, 0, w, h);
            
            sprites.push({ w, h, img: spriteCanvas });
          } else {
            visited[idx] = 1;
          }
        }
      }
      
      const store = useEditorStore.getState();
      sprites.forEach(sprite => {
        store.addFrame(sprite.w, sprite.h, false, sprite.img);
      });
      
      setModalOpen('Import', false);
      setImageSrc(null);
    };
    img.src = imageSrc;
  };

  if (!isImportModalOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-panel">
        <div className="modal-header">
          <h2>Import Image</h2>
          <button onClick={() => setModalOpen('Import', false)}><X size={20} /></button>
        </div>
        
        <div className="modal-body">
          {!imageSrc ? (
            <div className="file-upload-area">
               <input type="file" accept=".png, .svg" onChange={handleFile} id="file-input" />
               <label htmlFor="file-input" className="btn-secondary">
                 <Upload size={16} style={{marginRight: '8px'}} /> Select PNG / SVG
               </label>
            </div>
          ) : (
            <div className="import-settings">
              <div 
                style={{ position: 'relative', display: 'inline-block', cursor: 'crosshair', userSelect: 'none' }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
              >
                <img ref={imgRef} src={imageSrc} style={{ maxWidth: '100%', maxHeight: '200px', imageRendering: 'pixelated', display: 'block', pointerEvents: 'none' }} alt="Preview" />
                {originalSize.w > 0 && (
                  <div style={{
                    position: 'absolute',
                    border: '2px dashed #007bff',
                    backgroundColor: 'rgba(0,123,255,0.2)',
                    left: `${(crop.x / originalSize.w) * 100}%`,
                    top: `${(crop.y / originalSize.h) * 100}%`,
                    width: `${(crop.w / originalSize.w) * 100}%`,
                    height: `${(crop.h / originalSize.h) * 100}%`,
                    pointerEvents: 'none'
                  }} />
                )}
              </div>
              <p style={{fontSize: '0.8rem', color: 'var(--text-secondary)'}}>Drag on image to crop</p>
              <div className="size-controls">
                <label>Target W:</label>
                <input type="number" value={previewSize.w} onChange={e => setPreviewSize({...previewSize, w: parseInt(e.target.value) || 0})} />
                <label>Target H:</label>
                <input type="number" value={previewSize.h} onChange={e => setPreviewSize({...previewSize, h: parseInt(e.target.value) || 0})} />
              </div>
              <div className="size-controls" style={{marginTop: '10px'}}>
                <label>Crop X:</label>
                <input type="number" value={crop.x} onChange={e => setCrop({...crop, x: parseInt(e.target.value) || 0})} />
                <label>Crop Y:</label>
                <input type="number" value={crop.y} onChange={e => setCrop({...crop, y: parseInt(e.target.value) || 0})} />
              </div>
              <div className="size-controls">
                <label>Crop W:</label>
                <input type="number" value={crop.w} onChange={e => setCrop({...crop, w: parseInt(e.target.value) || 0})} />
                <label>Crop H:</label>
                <input type="number" value={crop.h} onChange={e => setCrop({...crop, h: parseInt(e.target.value) || 0})} />
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
                <button className="btn-secondary" onClick={handleAutoExtract} style={{ flex: 1, backgroundColor: '#3b82f6', color: 'white' }}>
                  Auto-Extract Sprites
                </button>
                <button className="btn-primary" onClick={handleRasterize} style={{ flex: 1 }}>
                  Rasterize to Canvas
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ImportModal;
