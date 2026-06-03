import useEditorStore from '../../store/editorStore';
import { X, Download, Wind } from 'lucide-react';
import './Modals.css';
import { useRef, useState, useEffect } from 'react';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';

const IdleGeneratorModal = () => {
  const { isIdleModalOpen, setModalOpen, frames, activeFrameIndex } = useEditorStore();
  const activeFrame = frames[activeFrameIndex] || frames[0];
  const width = activeFrame?.width || 64;
  const height = activeFrame?.height || 64;
  const previewRef = useRef(null);
  const [dataUrl, setDataUrl] = useState('');
  const [gifUrl, setGifUrl] = useState('');
  
  const [intensity, setIntensity] = useState(5); // % scale change
  const [frameCount, setFrameCount] = useState(6);

  // We need to keep track of animation frame id to cancel it
  const animFrameRef = useRef(null);

  useEffect(() => {
    if (isIdleModalOpen) {
      // 1. Composite current layers
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      activeFrame.layers.forEach(layer => {
        if (!layer.visible) return;
        const layerCanvas = document.getElementById(`layer-${activeFrame.id}-${layer.id}`);
        if (layerCanvas) {
          ctx.drawImage(layerCanvas, 0, 0);
        }
      });

      // 2. Generate Spritesheet and GIF frames
      const gap = 5;
      const sheetCanvas = document.createElement('canvas');
      sheetCanvas.width = (width * frameCount) + (gap * (frameCount - 1));
      sheetCanvas.height = height;
      const sCtx = sheetCanvas.getContext('2d');
      sCtx.imageSmoothingEnabled = false;

      const frames = [];
      const fps = 8;
      
      for (let i = 0; i < frameCount; i++) {
        const progress = i / frameCount;
        const sine = Math.sin(progress * Math.PI * 2); // -1 to 1
        
        const scaleY = 1.0 + (sine * (intensity / 100));
        
        const fCanvas = document.createElement('canvas');
        fCanvas.width = width;
        fCanvas.height = height;
        const fCtx = fCanvas.getContext('2d');
        fCtx.imageSmoothingEnabled = false;
        
        // Anchor to bottom
        fCtx.translate(width / 2, height);
        fCtx.scale(1, scaleY);
        fCtx.drawImage(canvas, -width / 2, -height);
        
        sCtx.drawImage(fCanvas, i * (width + gap), 0);
        frames.push(fCanvas);
      }

      setDataUrl(sheetCanvas.toDataURL('image/png'));
      
      // Generate GIF
      try {
        const gif = GIFEncoder();
        frames.forEach(fCanvas => {
          const ctx = fCanvas.getContext('2d');
          const { data } = ctx.getImageData(0, 0, width, height);
          const palette = quantize(data, 256, { format: 'rgba4444', transparent: true });
          const index = applyPalette(data, palette, 'rgba4444');
          gif.writeFrame(index, width, height, { palette, delay: 1000 / fps, transparent: true, transparentIndex: 0 });
        });
        gif.finish();
        const blob = new Blob([gif.bytes()], { type: 'image/gif' });
        
        // Cleanup old URL if exists
        setGifUrl(oldUrl => {
          if (oldUrl) URL.revokeObjectURL(oldUrl);
          return URL.createObjectURL(blob);
        });
      } catch (err) {
        console.error("GIF Generation failed:", err);
      }
      
      // 3. Setup real-time preview animation
      if (previewRef.current) {
        const pCtx = previewRef.current.getContext('2d');
        pCtx.imageSmoothingEnabled = false;
        
        let currentFrame = 0;
        let lastTime = 0;
        const frameInterval = 1000 / fps;

        const loop = (time) => {
          if (!lastTime) lastTime = time;
          const delta = time - lastTime;
          
          if (delta >= frameInterval) {
            currentFrame = (currentFrame + 1) % frameCount;
            lastTime = time - (delta % frameInterval);
            
            pCtx.clearRect(0, 0, previewRef.current.width, previewRef.current.height);
            
            const frameCanvas = frames[currentFrame];
            const scale = Math.min(
              previewRef.current.width / width,
              previewRef.current.height / height
            );
            const dw = width * scale;
            const dh = height * scale;
            const dx = (previewRef.current.width - dw) / 2;
            const dy = (previewRef.current.height - dh) / 2;
            
            pCtx.drawImage(frameCanvas, 0, 0, width, height, dx, dy, dw, dh);
          }
          animFrameRef.current = requestAnimationFrame(loop);
        };
        
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = requestAnimationFrame(loop);
      }
    }
    
    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [isIdleModalOpen, width, height, activeFrame, intensity, frameCount]);

  if (!isIdleModalOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-panel" style={{ width: '800px', maxWidth: '95%' }}>
        <div className="modal-header">
          <h2>Breathing Idle Animation Generator</h2>
          <button onClick={() => setModalOpen('Idle', false)}><X size={20} /></button>
        </div>
        
        <div className="modal-body">
          <div style={{ display: 'flex', gap: '20px', marginBottom: '15px', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label style={{ fontSize: '14px', color: '#ccc' }}>Intensity ({intensity}%):</label>
              <input 
                type="range" 
                min="1" max="20" 
                value={intensity}
                onChange={(e) => setIntensity(parseInt(e.target.value))}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label style={{ fontSize: '14px', color: '#ccc' }}>Frames ({frameCount}):</label>
              <input 
                type="range" 
                min="2" max="16" step="2"
                value={frameCount}
                onChange={(e) => setFrameCount(parseInt(e.target.value))}
              />
            </div>
          </div>

          <div className="export-preview-container checkerboard" style={{ height: '200px', padding: '10px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <canvas 
              ref={previewRef} 
              width={200} 
              height={200} 
              style={{ imageRendering: 'pixelated', width: '200px', height: '200px' }}
            />
          </div>
          
          <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
            <a 
              href={dataUrl} 
              download="idle_breathing_sheet.png" 
              className="btn-primary"
              style={{ flex: 1, textAlign: 'center' }}
            >
              <Download size={16} style={{marginRight: '8px'}} />
              Download Anim Sheet (PNG)
            </a>
            {gifUrl && (
              <a 
                href={gifUrl} 
                download="idle_breathing.gif" 
                className="btn-primary"
                style={{ flex: 1, textAlign: 'center', backgroundColor: '#8b5cf6' }}
              >
                <Download size={16} style={{marginRight: '8px'}} />
                Download GIF
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default IdleGeneratorModal;
