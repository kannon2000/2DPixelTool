import useEditorStore from '../store/editorStore';
import { Plus } from 'lucide-react';
import './Palette.css';

const Palette = () => {
  const { primaryColor, setPrimaryColor, customSwatches, addCustomSwatch } = useEditorStore();

  return (
    <div className="palette-panel">
      <h3>Color Palette</h3>
      
      <div className="main-color">
        <label>Primary</label>
        <input 
          type="color" 
          value={primaryColor} 
          onChange={(e) => setPrimaryColor(e.target.value)} 
        />
        <span className="color-hex">{primaryColor}</span>
      </div>

      <div className="swatches-section">
        <div className="swatches-header">
          <h4>Swatches</h4>
          <button className="add-swatch" onClick={() => addCustomSwatch(primaryColor)}>
            <Plus size={14} />
          </button>
        </div>
        
        <div className="swatches-grid">
          <div 
            className={`swatch ${primaryColor === 'transparent' ? 'active' : ''}`}
            style={{ 
              backgroundImage: 'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)',
              backgroundSize: '8px 8px',
              backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0px'
            }}
            onClick={() => setPrimaryColor('transparent')}
            title="Transparent"
          />
          {['#000000', '#ffffff', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff', ...customSwatches].map((color, idx) => (
            <div 
              key={`${color}-${idx}`} 
              className={`swatch ${primaryColor === color ? 'active' : ''}`}
              style={{ backgroundColor: color }}
              onClick={() => setPrimaryColor(color)}
              title={color}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default Palette;
