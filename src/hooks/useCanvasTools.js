import { useRef, useCallback, useEffect } from 'react';
import useEditorStore from '../store/editorStore';
import { drawLine, floodFill, hexToRgba } from '../utils/canvasUtils';

export const useCanvasTools = (containerRef) => {
  const { 
    selectedTool, brushSize, fillTolerance, primaryColor, width, height, 
    activeLayerIndex, zoom, pushHistory
  } = useEditorStore();

  const isDrawing = useRef(false);
  const lastPoint = useRef({ x: 0, y: 0 });
  const activeCtx = useRef(null);
  
  // For moving layers
  const originalLayerData = useRef(null);
  const startDragPoint = useRef({ x: 0, y: 0 });

  // Helper to get exact canvas coordinates from mouse event
  const getCanvasCoords = (e) => {
    if (!containerRef.current) return { x: 0, y: 0 };
    // The target could be the container itself if clicking outside canvases
    // but we use the bounding rect of the wrapper
    const wrapper = containerRef.current.querySelector('.canvas-wrapper');
    if (!wrapper) return { x: 0, y: 0 };
    
    const rect = wrapper.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / zoom);
    const y = Math.floor((e.clientY - rect.top) / zoom);
    return { x, y };
  };

  const getActiveContext = useCallback(() => {
    const layersStore = useEditorStore.getState().layers;
    const activeLayer = layersStore[activeLayerIndex];
    if (!activeLayer) return null;
    const canvas = document.getElementById(`layer-${activeLayer.id}`);
    if (!canvas) return null;
    return canvas.getContext('2d', { willReadFrequently: true });
  }, [activeLayerIndex]);

  // Read all layers' ImageData for history
  const captureHistory = useCallback(() => {
    const layersStore = useEditorStore.getState().layers;
    const historyData = layersStore.map(layer => {
      const canvas = document.getElementById(`layer-${layer.id}`);
      if (canvas) {
        const ctx = canvas.getContext('2d');
        return ctx.getImageData(0, 0, width, height);
      }
      return null;
    });
    pushHistory(historyData);
  }, [width, height, pushHistory]);

  const onPointerDown = useCallback((e) => {
    if (e.button !== 0 || e.altKey) return; // Only left click without alt

    const ctx = getActiveContext();
    if (!ctx) return;
    activeCtx.current = ctx;
    isDrawing.current = true;
    
    const coords = getCanvasCoords(e);
    lastPoint.current = coords;

    if (selectedTool === 'pencil' || selectedTool === 'eraser') {
      const color = selectedTool === 'eraser' ? [0,0,0,0] : hexToRgba(primaryColor);
      const imageData = ctx.getImageData(0, 0, width, height);
      drawLine(imageData, coords.x, coords.y, coords.x, coords.y, color, brushSize);
      ctx.putImageData(imageData, 0, 0);
    } else if (selectedTool === 'bucket') {
      const imageData = ctx.getImageData(0, 0, width, height);
      floodFill(imageData, coords.x, coords.y, primaryColor, fillTolerance);
      ctx.putImageData(imageData, 0, 0);
      captureHistory();
      isDrawing.current = false;
    } else if (selectedTool === 'picker') {
      const imageData = ctx.getImageData(coords.x, coords.y, 1, 1);
      const data = imageData.data;
      if (data[3] > 0) { // If not completely transparent
        const hex = `#${((1 << 24) + (data[0] << 16) + (data[1] << 8) + data[2]).toString(16).slice(1)}`;
        useEditorStore.getState().setPrimaryColor(hex);
      }
      isDrawing.current = false;
    } else if (selectedTool === 'pan') {
      originalLayerData.current = ctx.getImageData(0, 0, width, height);
      startDragPoint.current = coords;
    }
  }, [selectedTool, brushSize, primaryColor, width, height, getActiveContext, captureHistory, zoom]);

  const onPointerMove = useCallback((e) => {
    // Brush Preview
    const interactionCanvas = document.getElementById('interaction-layer');
    if (interactionCanvas) {
      const iCtx = interactionCanvas.getContext('2d');
      iCtx.clearRect(0, 0, width, height);
      const coords = getCanvasCoords(e);
      
      if (selectedTool === 'pencil' || selectedTool === 'eraser') {
        // Draw crosshair or brush outline
        iCtx.fillStyle = selectedTool === 'eraser' ? 'rgba(255, 255, 255, 0.5)' : primaryColor;
        iCtx.globalAlpha = 0.5;
        // Square brush preview
        const half = Math.floor(brushSize / 2);
        iCtx.fillRect(coords.x - half, coords.y - half, brushSize, brushSize);
        iCtx.globalAlpha = 1.0;
      }
    }

    if (!isDrawing.current) return;

    if (selectedTool === 'pencil' || selectedTool === 'eraser') {
      const coords = getCanvasCoords(e);
      const ctx = activeCtx.current;
      if (ctx) {
        const color = selectedTool === 'eraser' ? [0,0,0,0] : hexToRgba(primaryColor);
        const imageData = ctx.getImageData(0, 0, width, height);
        drawLine(imageData, lastPoint.current.x, lastPoint.current.y, coords.x, coords.y, color, brushSize);
        ctx.putImageData(imageData, 0, 0);
      }
      lastPoint.current = coords;
    } else if (selectedTool === 'pan') {
      const coords = getCanvasCoords(e);
      const ctx = activeCtx.current;
      if (ctx && originalLayerData.current) {
        const dx = coords.x - startDragPoint.current.x;
        const dy = coords.y - startDragPoint.current.y;
        
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = width;
        tempCanvas.height = height;
        tempCanvas.getContext('2d').putImageData(originalLayerData.current, 0, 0);
        
        ctx.clearRect(0, 0, width, height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tempCanvas, dx, dy);
      }
    }
  }, [selectedTool, brushSize, primaryColor, width, height, zoom]);

  const onPointerUp = useCallback((e) => {
    if (isDrawing.current) {
      isDrawing.current = false;
      captureHistory();
    }
  }, [captureHistory]);

  return { onPointerDown, onPointerMove, onPointerUp };
};
