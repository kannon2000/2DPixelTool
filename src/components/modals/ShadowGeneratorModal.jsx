import useEditorStore from '../../store/editorStore';
import { X, Copy } from 'lucide-react';
import './Modals.css';
import { useRef, useState, useEffect } from 'react';

const ShadowGeneratorModal = () => {
  const { isShadowModalOpen, setModalOpen, frames, activeFrameIndex, activeLayerIndex } = useEditorStore();
  const activeFrame = frames[activeFrameIndex] || frames[0];
  const width = activeFrame?.width || 64;
  const height = activeFrame?.height || 64;
  const previewRef = useRef(null);
  
  const [offsetX, setOffsetX] = useState(2);
  const [offsetY, setOffsetY] = useState(2);
  const [shadowColor, setShadowColor] = useState('#000000');
  const [opacity, setOpacity] = useState(0.5);

  const [compositedData, setCompositedData] = useState(null);

  useEffect(() => {
    if (isShadowModalOpen) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      
      // Draw visible layers from bottom to top
      activeFrame.layers.forEach(layer => {
        if (!layer.visible) return;
        const layerCanvas = document.getElementById(`layer-${activeFrame.id}-${layer.id}`);
        if (layerCanvas) {
          ctx.drawImage(layerCanvas, 0, 0);
        }
      });
      
      setCompositedData(ctx.getImageData(0, 0, width, height));
    }
  }, [isShadowModalOpen, width, height, activeFrame]);

  useEffect(() => {
    if (isShadowModalOpen && compositedData && previewRef.current) {
      const pCtx = previewRef.current.getContext('2d');
      pCtx.clearRect(0, 0, width, height);
      
      // Draw Shadow
      const shadowCanvas = document.createElement('canvas');
      shadowCanvas.width = width;
      shadowCanvas.height = height;
      const sCtx = shadowCanvas.getContext('2d');
      sCtx.putImageData(compositedData, 0, 0);
      sCtx.globalCompositeOperation = 'source-in';
      sCtx.fillStyle = shadowColor;
      sCtx.fillRect(0, 0, width, height);
      
      pCtx.globalAlpha = opacity;
      pCtx.drawImage(shadowCanvas, offsetX, offsetY);
      
      // Draw Original
      pCtx.globalAlpha = 1.0;
      const origCanvas = document.createElement('canvas');
      origCanvas.width = width;
      origCanvas.height = height;
      origCanvas.getContext('2d').putImageData(compositedData, 0, 0);
      pCtx.drawImage(origCanvas, 0, 0);
    }
  }, [isShadowModalOpen, compositedData, offsetX, offsetY, shadowColor, opacity, width, height]);

  const handleApply = () => {
    if (!previewRef.current) return;
    const activeFrameState = useEditorStore.getState().frames[activeFrameIndex];
    if (!activeFrameState) return;
    const layersStore = activeFrameState.layers;
    const activeLayer = layersStore[activeLayerIndex];
    if (!activeLayer) return;
    
    const canvas = document.getElementById(`layer-${activeFrameState.id}-${activeLayer.id}`);
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(previewRef.current, 0, 0);
      
      const framesData = useEditorStore.getState().frames.map(frame => {
        const layerDatas = frame.layers.map(layer => {
          const lc = document.getElementById(`layer-${frame.id}-${layer.id}`);
          return lc ? lc.getContext('2d').getImageData(0, 0, frame.width, frame.height) : null;
        });
        return { id: frame.id, width: frame.width, height: frame.height, layerDatas };
      });
      useEditorStore.getState().pushHistory(framesData);
      
      setModalOpen('Shadow', false);
    }
  };

  if (!isShadowModalOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-panel">
        <div className="modal-header">
          <h2>Auto-Shadow Generator</h2>
          <button onClick={() => setModalOpen('Shadow', false)}><X size={20} /></button>
        </div>
        
        <div className="modal-body">
          <div className="export-preview-container checkerboard">
            <canvas ref={previewRef} width={width} height={height} style={{ width: '100%', height: '100%', imageRendering: 'pixelated' }} />
          </div>
          
          <div className="import-settings">
             <div className="size-controls">
                <label>Offset X:</label>
                <input type="number" value={offsetX} onChange={e => setOffsetX(parseInt(e.target.value)||0)} />
                <label>Offset Y:</label>
                <input type="number" value={offsetY} onChange={e => setOffsetY(parseInt(e.target.value)||0)} />
             </div>
             <div className="size-controls">
                <label>Color:</label>
                <input type="color" value={shadowColor} onChange={e => setShadowColor(e.target.value)} />
                <label>Opacity:</label>
                <input type="number" step="0.1" min="0" max="1" value={opacity} onChange={e => setOpacity(parseFloat(e.target.value)||1)} />
             </div>
             
             <button className="btn-primary" onClick={handleApply}>
               <Copy size={16} style={{marginRight: '8px'}} /> Merge to Active Layer
             </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ShadowGeneratorModal;
