import { Pencil, Eraser, PaintBucket, Pipette, Undo, Redo, Download, Upload, Wind, CloudRain, Combine, Move, Wand2, Zap, Square } from 'lucide-react';
import useEditorStore from '../store/editorStore';
import { removeBackground } from '../utils/canvasUtils';
import './Toolbar.css';

const Toolbar = () => {
  const { 
    selectedTool, setSelectedTool, 
    brushSize, setBrushSize,
    fillTolerance, setFillTolerance,
    undo, redo, historyIndex, history,
    setModalOpen
  } = useEditorStore();

  const handleRemoveBackground = () => {
    const state = useEditorStore.getState();
    const activeFrame = state.frames[state.activeFrameIndex];
    if (!activeFrame) return;
    const activeLayer = activeFrame.layers[state.activeLayerIndex];
    const canvas = document.getElementById(`layer-${activeFrame.id}-${activeLayer.id}`);
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const width = activeFrame.width;
    const height = activeFrame.height;
    const imageData = ctx.getImageData(0, 0, width, height);
    
    const modified = removeBackground(imageData, state.fillTolerance);
    if (modified) {
      ctx.putImageData(imageData, 0, 0);
      const framesData = state.frames.map(frame => {
        const layerDatas = frame.layers.map(layer => {
          const lc = document.getElementById(`layer-${frame.id}-${layer.id}`);
          return lc ? lc.getContext('2d').getImageData(0, 0, frame.width, frame.height) : null;
        });
        return { id: frame.id, width: frame.width, height: frame.height, layerDatas };
      });
      state.pushHistory(framesData);
    }
  };

  return (
    <div className="toolbar">
      <div className="tool-group">
        <button 
          className={selectedTool === 'pencil' ? 'active' : ''} 
          onClick={() => setSelectedTool('pencil')}
          title="Pencil (P)"
        >
          <Pencil size={20} />
        </button>
        <button 
          className={selectedTool === 'eraser' ? 'active' : ''} 
          onClick={() => setSelectedTool('eraser')}
          title="Eraser (E)"
        >
          <Eraser size={20} />
        </button>
        <button 
          className={selectedTool === 'rectangle' ? 'active' : ''} 
          onClick={() => setSelectedTool('rectangle')}
          title="Rectangle Fill/Erase (R)"
        >
          <Square size={20} />
        </button>
        <button 
          className={selectedTool === 'pan' ? 'active' : ''} 
          onClick={() => setSelectedTool('pan')}
          title="Move Layer"
        >
          <Move size={20} />
        </button>
        <button  
          className={selectedTool === 'bucket' ? 'active' : ''} 
          onClick={() => setSelectedTool('bucket')}
          title="Flood Fill (F)"
        >
          <PaintBucket size={20} />
        </button>
        <button 
          className={selectedTool === 'picker' ? 'active' : ''} 
          onClick={() => setSelectedTool('picker')}
          title="Color Picker (I)"
        >
          <Pipette size={20} />
        </button>
      </div>

      <div className="tool-separator" />

      <div className="tool-group">
        {selectedTool === 'bucket' ? (
          <div className="brush-size-control">
            <span className="size-label">Tol: {fillTolerance}</span>
            <input 
              type="range" 
              min="0" max="255" 
              value={fillTolerance}
              onChange={(e) => setFillTolerance(parseInt(e.target.value))}
              title="Fill Tolerance"
            />
          </div>
        ) : (
          <div className="brush-size-control">
            <span className="size-label">{brushSize}px</span>
            <input 
              type="range" 
              min="1" max="20" 
              value={brushSize}
              onChange={(e) => setBrushSize(parseInt(e.target.value))}
              title="Brush Size"
            />
          </div>
        )}
      </div>

      <div className="tool-separator" />

      <div className="tool-group">
        <button 
          onClick={undo} 
          disabled={historyIndex <= 0}
          title="Undo (Ctrl+Z)"
        >
          <Undo size={20} />
        </button>
        <button 
          onClick={redo} 
          disabled={historyIndex >= history.length - 1}
          title="Redo (Ctrl+Y)"
        >
          <Redo size={20} />
        </button>
      </div>

      <div className="tool-separator" />

      <div className="tool-group">
         <button onClick={handleRemoveBackground} title="Auto-Remove Background">
           <Wand2 size={20} />
         </button>
         <button onClick={() => setModalOpen('Import', true)} title="Import PNG/SVG">
           <Upload size={20} />
         </button>
         <button onClick={() => setModalOpen('Export', true)} title="Export to PNG">
           <Download size={20} />
         </button>
         <button onClick={() => setModalOpen('Idle', true)} title="Idle Animation Generator">
           <Wind size={20} />
         </button>
         <button onClick={() => setModalOpen('Shadow', true)} title="Auto-Shadow Generator">
           <CloudRain size={20} />
         </button>
         <button onClick={() => setModalOpen('PureEraser', true)} title="Pure Eraser (Background Remover)">
           <Zap size={20} />
         </button>
      </div>
    </div>
  );
};

export default Toolbar;
