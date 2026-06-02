import { useRef, useEffect, useState, useCallback } from 'react';
import useEditorStore from '../store/editorStore';
import './Workspace.css';

import { useCanvasTools } from '../hooks/useCanvasTools';

const Workspace = () => {
  const { 
    width, height, zoom, panX, panY, setZoom, setPan, 
    showGrid, checkerboardBg, layers, activeLayerIndex, selectedTool, historyIndex
  } = useEditorStore();

  const containerRef = useRef(null);
  const [isPanning, setIsPanning] = useState(false);
  const lastPanPoint = useRef({ x: 0, y: 0 });

  const { onPointerDown: toolPointerDown, onPointerMove: toolPointerMove, onPointerUp: toolPointerUp } = useCanvasTools(containerRef);

  // Handle Wheel for Zoom
  const handleWheel = useCallback((e) => {
    e.preventDefault();
    const zoomSensitivity = 0.1;
    const delta = e.deltaY > 0 ? -zoomSensitivity : zoomSensitivity;
    let newZoom = Math.max(0.5, Math.min(50, zoom * (1 + delta)));
    setZoom(newZoom);
  }, [zoom, setZoom]);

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
    if (state.history.length === 0) {
      const historyData = state.layers.map(layer => {
        const canvas = document.getElementById(`layer-${layer.id}`);
        return canvas ? canvas.getContext('2d').getImageData(0, 0, width, height) : null;
      });
      state.pushHistory(historyData);
    }
  }, [width, height]);

  // Listen to historyIndex changes for Undo/Redo
  useEffect(() => {
    const state = useEditorStore.getState();
    const historyData = state.history[historyIndex];
    if (historyData) {
      state.layers.forEach((layer, idx) => {
        const canvas = document.getElementById(`layer-${layer.id}`);
        if (canvas && historyData[idx]) {
          if (historyData[idx].width === width && historyData[idx].height === height) {
            canvas.getContext('2d').putImageData(historyData[idx], 0, 0);
          }
        }
      });
    }
  }, [historyIndex, width, height]);

  // Handle Keyboard Shortcuts (Delete, Undo, Redo)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        const layersStore = useEditorStore.getState().layers;
        const activeLayer = layersStore[activeLayerIndex];
        const canvas = document.getElementById(`layer-${activeLayer.id}`);
        if (canvas) {
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, width, height);
          
          const historyData = layersStore.map(layer => {
            const lc = document.getElementById(`layer-${layer.id}`);
            return lc ? lc.getContext('2d').getImageData(0, 0, width, height) : null;
          });
          useEditorStore.getState().pushHistory(historyData);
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
  }, [activeLayerIndex, width, height]);

  // Handle Pointer Events
  const handlePointerDown = (e) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      setIsPanning(true);
      lastPanPoint.current = { x: e.clientX, y: e.clientY };
      e.preventDefault();
    } else if (e.button === 0) {
      toolPointerDown(e);
    }
  };

  const handlePointerMove = (e) => {
    if (isPanning) {
      const dx = e.clientX - lastPanPoint.current.x;
      const dy = e.clientY - lastPanPoint.current.y;
      setPan(panX + dx, panY + dy);
      lastPanPoint.current = { x: e.clientX, y: e.clientY };
    } else {
      toolPointerMove(e);
    }
  };

  const handlePointerUp = (e) => {
    if (isPanning) {
      setIsPanning(false);
    } else {
      toolPointerUp(e);
    }
  };

  const canvasStyle = {
    width: `${width}px`,
    height: `${height}px`,
    imageRendering: 'pixelated'
  };

  const wrapperStyle = {
    transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
    width: `${width}px`,
    height: `${height}px`,
    position: 'relative',
    transformOrigin: '0 0'
  };

  return (
    <div 
      className={`workspace-container ${selectedTool === 'pan' ? (isPanning ? 'grabbing' : 'grab') : ''}`}
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onContextMenu={(e) => e.preventDefault()}
      style={{ cursor: selectedTool === 'pan' ? (isPanning ? 'grabbing' : 'grab') : 'crosshair' }}
    >
      <div 
        className={`canvas-wrapper ${checkerboardBg ? 'checkerboard' : ''}`}
        style={wrapperStyle}
      >
        {/* Render the 5 Art Layers */}
        {layers.map((layer, index) => (
          <canvas
            key={layer.id}
            id={`layer-${layer.id}`}
            width={width}
            height={height}
            style={{
              ...canvasStyle,
              position: 'absolute',
              top: 0, left: 0,
              opacity: layer.visible ? 1 : 0,
              pointerEvents: 'none',
              zIndex: 10 + index
            }}
          />
        ))}

        {/* Interaction / Preview Layer */}
        <canvas
          id="interaction-layer"
          width={width}
          height={height}
          style={{
            ...canvasStyle,
            position: 'absolute',
            top: 0, left: 0,
            pointerEvents: 'none',
            zIndex: 100
          }}
        />

        {/* Grid Layer - Fixed to 1px line thickness at the very top */}
        {showGrid && zoom > 4 && (
          <div 
            className="grid-overlay" 
            style={{
              position: 'absolute',
              top: 0, left: 0,
              width: `${width * zoom}px`, 
              height: `${height * zoom}px`,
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
    </div>
  );
};

export default Workspace;
