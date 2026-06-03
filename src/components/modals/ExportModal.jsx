import useEditorStore from '../../store/editorStore';
import { X, Download } from 'lucide-react';
import './Modals.css';
import { useRef, useEffect, useState } from 'react';

const ExportModal = () => {
  const { isExportModalOpen, setModalOpen, frames } = useEditorStore();
  const [scale, setScale] = useState(1);
  
  const gap = 5;
  const columns = Math.min(frames.length, 8);
  const rows = Math.ceil(frames.length / 8);
  
  const cellWidth = frames.length > 0 ? Math.max(...frames.map(f => f.width)) : 64;
  const cellHeight = frames.length > 0 ? Math.max(...frames.map(f => f.height)) : 64;
  
  const totalWidth = frames.length > 0 ? (columns * cellWidth) + ((columns - 1) * gap) : 64;
  const maxHeight = frames.length > 0 ? (rows * cellHeight) + ((rows - 1) * gap) : 64;
  
  const finalWidth = totalWidth * scale;
  const finalHeight = maxHeight * scale;
  
  const previewRef = useRef(null);
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    if (isExportModalOpen) {
      // Composite layers
      const canvas = document.createElement('canvas');
      canvas.width = finalWidth;
      canvas.height = finalHeight;
      const ctx = canvas.getContext('2d');
      
      // Draw visible layers from bottom to top for each frame
      frames.forEach((frame, index) => {
        const col = index % 8;
        const row = Math.floor(index / 8);
        const currentX = col * (cellWidth + gap) * scale;
        const currentY = row * (cellHeight + gap) * scale;
        
        const frameW = frame.width * scale;
        const frameH = frame.height * scale;
        frame.layers.forEach(layer => {
          if (!layer.visible) return;
          const layerCanvas = document.getElementById(`layer-${frame.id}-${layer.id}`);
          if (layerCanvas) {
            ctx.drawImage(layerCanvas, 0, 0, frame.width, frame.height, currentX, currentY, frameW, frameH);
          }
        });
      });
      
      const url = canvas.toDataURL('image/png');
      setDataUrl(url);
      
      if (previewRef.current) {
        const pCtx = previewRef.current.getContext('2d');
        pCtx.clearRect(0, 0, totalWidth, maxHeight);
        pCtx.drawImage(canvas, 0, 0, finalWidth, finalHeight, 0, 0, totalWidth, maxHeight);
      }
    }
  }, [isExportModalOpen, frames, scale]);

  if (!isExportModalOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-panel">
        <div className="modal-header">
          <h2>Export Asset</h2>
          <button onClick={() => setModalOpen('Export', false)}><X size={20} /></button>
        </div>
        
        <div className="modal-body">
          <p>Preview ({totalWidth}x{maxHeight}) {frames.length > 1 ? `[${frames.length} frames]` : ''}</p>
          <div className="export-preview-container checkerboard" style={{ overflowX: 'auto' }}>
            <canvas 
              ref={previewRef} 
              width={totalWidth} 
              height={maxHeight} 
              style={{ width: '100%', height: 'auto', imageRendering: 'pixelated', minHeight: '100px', objectFit: 'contain' }}
            />
          </div>
          
          <a 
            href={dataUrl} 
            download="asset.png" 
            className="btn-primary"
            onClick={() => setModalOpen('Export', false)}
          >
            <Download size={16} style={{marginRight: '8px'}} />
            Download PNG
          </a>
        </div>
      </div>
    </div>
  );
};

export default ExportModal;
