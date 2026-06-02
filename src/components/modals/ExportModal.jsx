import useEditorStore from '../../store/editorStore';
import { X, Download } from 'lucide-react';
import './Modals.css';
import { useRef, useEffect, useState } from 'react';

const ExportModal = () => {
  const { isExportModalOpen, setModalOpen, width, height, layers } = useEditorStore();
  const previewRef = useRef(null);
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    if (isExportModalOpen) {
      // Composite layers
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      
      // Draw visible layers from bottom to top
      [...layers].reverse().forEach(layer => {
        if (layer.visible) {
          const layerCanvas = document.getElementById(`layer-${layer.id}`);
          if (layerCanvas) {
            ctx.drawImage(layerCanvas, 0, 0);
          }
        }
      });
      
      const url = canvas.toDataURL('image/png');
      setDataUrl(url);
      
      if (previewRef.current) {
        const pCtx = previewRef.current.getContext('2d');
        pCtx.clearRect(0, 0, width, height);
        pCtx.drawImage(canvas, 0, 0);
      }
    }
  }, [isExportModalOpen, width, height, layers]);

  if (!isExportModalOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-panel">
        <div className="modal-header">
          <h2>Export Asset</h2>
          <button onClick={() => setModalOpen('Export', false)}><X size={20} /></button>
        </div>
        
        <div className="modal-body">
          <p>Preview ({width}x{height})</p>
          <div className="export-preview-container checkerboard">
            <canvas 
              ref={previewRef} 
              width={width} 
              height={height} 
              style={{ width: '100%', height: '100%', imageRendering: 'pixelated' }}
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
