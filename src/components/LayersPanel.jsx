import useEditorStore from '../store/editorStore';
import { Eye, EyeOff, Layers } from 'lucide-react';
import './LayersPanel.css';

const LayersPanel = () => {
  const { frames, activeFrameIndex, activeLayerIndex, setActiveLayer, toggleLayerVisibility } = useEditorStore();
  const layers = frames[activeFrameIndex]?.layers || [];

  return (
    <div className="layers-panel">
      <div className="layers-header">
        <Layers size={18} />
        <h3>Layers</h3>
      </div>
      
      <div className="layers-list">
        {/* Render in reverse order so top layers are at the top of the list */}
        {[...layers].reverse().map((layer) => {
          const actualIndex = layers.findIndex(l => l.id === layer.id);
          const isActive = actualIndex === activeLayerIndex;
          
          return (
            <div 
              key={layer.id} 
              className={`layer-item ${isActive ? 'active' : ''}`}
              onClick={() => setActiveLayer(actualIndex)}
            >
              <button 
                className="visibility-toggle"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleLayerVisibility(actualIndex);
                }}
              >
                {layer.visible ? <Eye size={16} /> : <EyeOff size={16} opacity={0.5} />}
              </button>
              
              <span className="layer-name">{layer.name}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LayersPanel;
