import Workspace from './components/Workspace';
import Toolbar from './components/Toolbar';
import Palette from './components/Palette';
import LayersPanel from './components/LayersPanel';
import ImportModal from './components/modals/ImportModal';
import ExportModal from './components/modals/ExportModal';
import ShadowGeneratorModal from './components/modals/ShadowGeneratorModal';
import IdleGeneratorModal from './components/modals/IdleGeneratorModal';
import PureEraserModal from './components/modals/PureEraserModal';
import WorkspaceSettings from './components/WorkspaceSettings';
import './App.css';

function App() {
  return (
    <div className="app-layout">
      <div className="toolbar-area glass-panel">
        <Toolbar />
      </div>

      <div className="workspace-area">
        <Workspace />
      </div>

      <div className="panels-area glass-panel">
        <WorkspaceSettings />
        <div className="tool-separator" style={{margin: '10px 0', width: '100%', height: '1px', backgroundColor: 'var(--border-color)'}} />
        <Palette />
        <div className="tool-separator" style={{margin: '10px 0', width: '100%', height: '1px', backgroundColor: 'var(--border-color)'}} />
        <LayersPanel />
      </div>
      
      {/* Modals */}
      <ImportModal />
      <ExportModal />
      <ShadowGeneratorModal />
      <IdleGeneratorModal />
      <PureEraserModal />
    </div>
  );
}

export default App;
