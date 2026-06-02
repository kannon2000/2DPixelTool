import useEditorStore from '../store/editorStore';
import './WorkspaceSettings.css';

const WorkspaceSettings = () => {
  const { width, height, setWorkspaceSize } = useEditorStore();

  const handleApply = (e) => {
    e.preventDefault();
    const w = parseInt(e.target.width.value);
    const h = parseInt(e.target.height.value);
    if (w > 0 && w <= 256 && h > 0 && h <= 256) {
      if (confirm('Changing canvas size will clear all current layers! Proceed?')) {
        setWorkspaceSize(w, h);
      }
    } else {
      alert('Size must be between 1 and 256');
    }
  };

  return (
    <div className="workspace-settings-panel">
      <h3>Canvas Size</h3>
      <form onSubmit={handleApply} className="size-form">
        <input type="number" name="width" defaultValue={width} min="1" max="256" />
        <span>x</span>
        <input type="number" name="height" defaultValue={height} min="1" max="256" />
        <button type="submit" className="btn-secondary" style={{padding: '4px 8px', fontSize: '0.8rem'}}>Apply</button>
      </form>
    </div>
  );
};

export default WorkspaceSettings;
