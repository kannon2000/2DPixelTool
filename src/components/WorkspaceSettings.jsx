import useEditorStore from '../store/editorStore';
import './WorkspaceSettings.css';

const WorkspaceSettings = () => {
  const { frames, activeFrameIndex, resizeFrame, addFrame } = useEditorStore();
  
  const activeFrame = frames[activeFrameIndex] || frames[0];
  const width = activeFrame?.width || 64;
  const height = activeFrame?.height || 64;

  const handleApply = (e) => {
    e.preventDefault();
    const w = parseInt(e.target.width.value);
    const h = parseInt(e.target.height.value);
    if (w > 0 && w <= 256 && h > 0 && h <= 256) {
      const unify = e.nativeEvent.submitter.name === 'unify';
      const scaleImage = e.target.scaleImage?.checked;

      if (unify && !confirm(`Resize all frames to ${w}x${h}?`)) return;

      const state = useEditorStore.getState();
      const newFrames = state.frames.map((frame, index) => {
        if (!unify && index !== activeFrameIndex) return frame; // Skip if not targeted
        if (frame.width === w && frame.height === h) return frame; // Skip if same size

        const newLayers = frame.layers.map(layer => {
          const canvas = document.getElementById(`layer-${frame.id}-${layer.id}`);
          let initialImage = null;
          if (canvas) {
            const offscreen = document.createElement('canvas');
            // If scaleImage is true, we render directly to the new size.
            // If false, we capture the old size and draw at 0,0.
            if (scaleImage) {
              offscreen.width = w;
              offscreen.height = h;
              const oCtx = offscreen.getContext('2d');
              oCtx.imageSmoothingEnabled = false;
              oCtx.drawImage(canvas, 0, 0, w, h);
            } else {
              offscreen.width = frame.width;
              offscreen.height = frame.height;
              offscreen.getContext('2d').drawImage(canvas, 0, 0);
            }
            initialImage = offscreen;
          }
          return { ...layer, initialImage };
        });

        return { ...frame, width: w, height: h, layers: newLayers };
      });

      useEditorStore.setState({ frames: newFrames, history: [], historyIndex: -1 });
    } else {
      alert('Size must be between 1 and 256');
    }
  };

  return (
    <div className="workspace-settings-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3>Active Frame Size</h3>
        <button onClick={() => addFrame(width, height)} className="btn-secondary" style={{padding: '2px 6px', fontSize: '0.75rem'}}>+ Frame</button>
      </div>
      <form id="size-form" onSubmit={handleApply} className="size-form" key={activeFrame?.id}>
        <input type="number" name="width" defaultValue={width} min="1" max="256" />
        <span>x</span>
        <input type="number" name="height" defaultValue={height} min="1" max="256" />
        <button type="submit" name="apply" className="btn-secondary" style={{padding: '4px 8px', fontSize: '0.8rem'}}>Apply</button>
      </form>
      <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <input type="checkbox" id="scaleImage" name="scaleImage" form="size-form" />
        <label htmlFor="scaleImage" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>Scale Image to Fit</label>
      </div>
      <div style={{ marginTop: '12px' }}>
        <button form="size-form" type="submit" name="unify" className="btn-primary" style={{ width: '100%', fontSize: '0.8rem', padding: '6px' }}>Unify All Sizes</button>
      </div>
    </div>
  );
};

export default WorkspaceSettings;
