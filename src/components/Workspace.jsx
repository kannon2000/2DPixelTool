import { useRef, useEffect, useState, useCallback } from 'react';
import { X } from 'lucide-react';
import useEditorStore from '../store/editorStore';
import './Workspace.css';
import { useCanvasTools } from '../hooks/useCanvasTools';

const Workspace = () => {
  const { 
    frames, activeFrameIndex, zoom, panX, panY, setZoom, setPan, 
    showGrid, checkerboardBg, selectedTool, historyIndex, activeLayerIndex
  } = useEditorStore();

  const containerRef = useRef(null);
  const [isPanning, setIsPanning] = useState(false);
  const lastPanPoint = useRef({ x: 0, y: 0 });

  const { onPointerDown: toolPointerDown, onPointerMove: toolPointerMove, onPointerUp: toolPointerUp, onPointerLeave: toolPointerLeave } = useCanvasTools();

  // Handle Wheel for Zoom
  const handleWheel = useCallback((e) => {
    e.preventDefault();
    const zoomSensitivity = 0.1;
    const delta = e.deltaY > 0 ? -zoomSensitivity : zoomSensitivity;
    let newZoom = Math.max(0.5, Math.min(50, zoom * (1 + delta)));
    useEditorStore.getState().setZoom(newZoom);
  }, [zoom]);

  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      container.addEventListener('wheel', handleWheel, { passive: false });
      return () => container.removeEventListener('wheel', handleWheel);
    }
  }, [handleWheel]);

  // Initial blank history capture
  useEffect(() => {
    const state = useEditorStore.getState();
    if (state.history.length === 0 && state.frames.length > 0) {
      const framesData = state.frames.map(frame => {
        const layerDatas = frame.layers.map(layer => {
          const canvas = document.getElementById(`layer-${frame.id}-${layer.id}`);
          return canvas ? canvas.getContext('2d').getImageData(0, 0, frame.width, frame.height) : null;
        });
        return { id: frame.id, width: frame.width, height: frame.height, layerDatas };
      });
      state.pushHistory(framesData);
    }
  }, [frames]); // Re-capture if frames change and history is empty

  // Listen to historyIndex changes for Undo/Redo
  useEffect(() => {
    const state = useEditorStore.getState();
    const framesData = state.history[historyIndex];
    if (framesData) {
      state.frames.forEach((frame) => {
        const historyFrame = framesData.find(f => f.id === frame.id);
        if (historyFrame) {
          frame.layers.forEach((layer, idx) => {
            const canvas = document.getElementById(`layer-${frame.id}-${layer.id}`);
            if (canvas && historyFrame.layerDatas[idx]) {
              if (historyFrame.layerDatas[idx].width === frame.width && historyFrame.layerDatas[idx].height === frame.height) {
                canvas.getContext('2d').putImageData(historyFrame.layerDatas[idx], 0, 0);
              }
            }
          });
        }
      });
    }
  }, [historyIndex, frames]);

  // Handle Initial Image Drawing
  useEffect(() => {
    const state = useEditorStore.getState();
    let drawn = false;
    state.frames.forEach(frame => {
      frame.layers.forEach(layer => {
        if (layer.initialImage) {
          const canvas = document.getElementById(`layer-${frame.id}-${layer.id}`);
          if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, frame.width, frame.height);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(layer.initialImage, 0, 0);
            layer.initialImage = null; // Consume the initial image
            drawn = true;
          }
        }
      });
    });
    
    // If we drew new frames with initial images, we should capture history
    if (drawn) {
      const framesData = state.frames.map(frame => {
        const layerDatas = frame.layers.map(layer => {
          const canvas = document.getElementById(`layer-${frame.id}-${layer.id}`);
          return canvas ? canvas.getContext('2d').getImageData(0, 0, frame.width, frame.height) : null;
        });
        return { id: frame.id, width: frame.width, height: frame.height, layerDatas };
      });
      state.pushHistory(framesData);
    }
  }, [frames]);

  // Handle Keyboard Shortcuts (Delete, Undo, Redo)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        const state = useEditorStore.getState();
        const activeFrame = state.frames[state.activeFrameIndex];
        if (!activeFrame) return;
        const activeLayer = activeFrame.layers[state.activeLayerIndex];
        const canvas = document.getElementById(`layer-${activeFrame.id}-${activeLayer.id}`);
        if (canvas) {
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, activeFrame.width, activeFrame.height);
          
          const framesData = state.frames.map(frame => {
            const layerDatas = frame.layers.map(layer => {
              const lc = document.getElementById(`layer-${frame.id}-${layer.id}`);
              return lc ? lc.getContext('2d').getImageData(0, 0, frame.width, frame.height) : null;
            });
            return { id: frame.id, width: frame.width, height: frame.height, layerDatas };
          });
          state.pushHistory(framesData);
        }
      } else if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 'z') {
          if (e.shiftKey) {
            useEditorStore.getState().redo();
          } else {
            useEditorStore.getState().undo();
          }
          e.preventDefault();
        } else if (e.key.toLowerCase() === 'y') {
          useEditorStore.getState().redo();
          e.preventDefault();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeLayerIndex, activeFrameIndex]);

  const handleContainerPointerDown = (e) => {
    // Middle click, or left click with alt, or left click when Pan tool selected
    if (e.button === 1 || (e.button === 0 && (e.altKey || selectedTool === 'pan'))) {
      setIsPanning(true);
      lastPanPoint.current = { x: e.clientX, y: e.clientY };
      e.preventDefault();
    }
  };

  const handleContainerPointerMove = (e) => {
    if (isPanning) {
      const dx = e.clientX - lastPanPoint.current.x;
      const dy = e.clientY - lastPanPoint.current.y;
      setPan(panX + dx, panY + dy);
      lastPanPoint.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleContainerPointerUp = () => {
    if (isPanning) setIsPanning(false);
  };

  return (
    <div 
      className={`workspace-container ${selectedTool === 'pan' ? (isPanning ? 'grabbing' : 'grab') : ''}`}
      ref={containerRef}
      onPointerDown={handleContainerPointerDown}
      onPointerMove={handleContainerPointerMove}
      onPointerUp={handleContainerPointerUp}
      onPointerLeave={handleContainerPointerUp}
      onContextMenu={(e) => e.preventDefault()}
      style={{ cursor: selectedTool === 'pan' ? (isPanning ? 'grabbing' : 'grab') : 'default', overflow: 'hidden' }}
    >
      <div 
        className="workspace-pan-zoom-area"
        style={{
          transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
          transformOrigin: '0 0',
          position: 'absolute',
          top: 0,
          left: 0,
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.min(frames.length, 8)}, max-content)`,
          gap: '32px',
          padding: '64px',
          pointerEvents: 'none'
        }}
      >
        {frames.map((frame, index) => {
          const isActiveFrame = index === activeFrameIndex;
          const canvasStyle = {
            width: `${frame.width}px`,
            height: `${frame.height}px`,
            imageRendering: 'pixelated',
            position: 'absolute',
            top: 0, left: 0
          };

          return (
            <div 
              key={frame.id}
              className={`frame-container ${isActiveFrame ? 'active-frame' : ''}`}
              style={{
                position: 'relative',
                width: `${frame.width}px`,
                height: `${frame.height}px`,
                boxShadow: isActiveFrame ? '0 0 0 2px #3b82f6' : '0 0 0 1px rgba(255,255,255,0.1)',
                pointerEvents: 'auto'
              }}
            >
              {frames.length > 1 && (
                <button 
                  onClick={(e) => { e.stopPropagation(); useEditorStore.getState().removeFrame(index); }}
                  title="Delete Frame"
                  style={{
                    position: 'absolute',
                    top: `${-10 / zoom}px`,
                    right: `${-10 / zoom}px`,
                    background: '#ef4444',
                    color: 'white',
                    border: 'none',
                    borderRadius: '50%',
                    width: `${20 / zoom}px`,
                    height: `${20 / zoom}px`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    zIndex: 1000,
                    padding: 0
                  }}
                >
                  <X size={Math.max(1, 14 / zoom)} />
                </button>
              )}
              <div 
                className={`canvas-wrapper ${checkerboardBg ? 'checkerboard' : ''}`}
                onPointerDown={(e) => { if (!isPanning && selectedTool !== 'pan') toolPointerDown(e, index, frame.id); }}
                onPointerMove={(e) => { if (!isPanning && selectedTool !== 'pan') toolPointerMove(e, frame.id); }}
                onPointerUp={(e) => { if (!isPanning && selectedTool !== 'pan') toolPointerUp(e, frame.id); }}
                onPointerLeave={(e) => { if (!isPanning && selectedTool !== 'pan') toolPointerLeave(e, frame.id); }}
                style={{ 
                  width: `${frame.width}px`, 
                  height: `${frame.height}px`, 
                  position: 'relative',
                  cursor: selectedTool === 'pan' ? 'inherit' : 'crosshair'
                }}
              >
                {/* Render Art Layers */}
                {frame.layers.map((layer, lIdx) => (
                  <canvas
                    key={layer.id}
                    id={`layer-${frame.id}-${layer.id}`}
                    width={frame.width}
                    height={frame.height}
                    style={{
                      ...canvasStyle,
                      opacity: layer.visible ? 1 : 0,
                      pointerEvents: 'none',
                      zIndex: 10 + lIdx
                    }}
                  />
                ))}

                {/* Interaction / Preview Layer */}
                <canvas
                  id={`interaction-${frame.id}`}
                  width={frame.width}
                  height={frame.height}
                  style={{
                    ...canvasStyle,
                    pointerEvents: 'none',
                    zIndex: 100
                  }}
                />

                {/* Grid Layer */}
                {showGrid && zoom > 4 && (
                  <div 
                    className="grid-overlay" 
                    style={{
                      position: 'absolute',
                      top: 0, left: 0,
                      width: `${frame.width * zoom}px`, 
                      height: `${frame.height * zoom}px`,
                      transform: `scale(${1 / zoom})`,
                      transformOrigin: '0 0',
                      pointerEvents: 'none',
                      zIndex: 999,
                      backgroundImage: 'linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)',
                      backgroundSize: `${zoom}px ${zoom}px`
                    }}
                  />
                )}
              </div>
              {/* Frame Label */}
              <div style={{
                position: 'absolute',
                bottom: `${-20/zoom}px`,
                left: '50%',
                transform: 'translateX(-50%)',
                fontSize: `${14/zoom}px`,
                color: isActiveFrame ? '#3b82f6' : 'var(--text-secondary)',
                fontWeight: isActiveFrame ? 'bold' : 'normal',
                whiteSpace: 'nowrap',
                pointerEvents: 'none'
              }}>
                Frame {index + 1} ({frame.width}x{frame.height})
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Workspace;
