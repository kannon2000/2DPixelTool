import { useRef, useCallback } from 'react';
import useEditorStore from '../store/editorStore';
import { drawLine, floodFill, hexToRgba } from '../utils/canvasUtils';

export const useCanvasTools = () => {
  const { 
    selectedTool, brushSize, fillTolerance, primaryColor, 
    activeLayerIndex, zoom, pushHistory, setActiveFrame
  } = useEditorStore();

  const isDrawing = useRef(false);
  const lastPoint = useRef({ x: 0, y: 0 });
  const activeCtx = useRef(null);
  const activeFrameRef = useRef(null);
  
  // For moving layers
  const originalLayerData = useRef(null);
  const startDragPoint = useRef({ x: 0, y: 0 });

  // Helper to get exact canvas coordinates from mouse event
  const getCanvasCoords = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / zoom);
    const y = Math.floor((e.clientY - rect.top) / zoom);
    return { x, y };
  };

  const getActiveContext = useCallback((frameId) => {
    const frame = useEditorStore.getState().frames.find(f => f.id === frameId);
    if (!frame) return null;
    const activeLayer = frame.layers[useEditorStore.getState().activeLayerIndex];
    if (!activeLayer) return null;
    const canvas = document.getElementById(`layer-${frame.id}-${activeLayer.id}`);
    if (!canvas) return null;
    return canvas.getContext('2d', { willReadFrequently: true });
  }, []);

  const captureHistory = useCallback(() => {
    const state = useEditorStore.getState();
    const framesData = state.frames.map(frame => {
      const layerDatas = frame.layers.map(layer => {
        const canvas = document.getElementById(`layer-${frame.id}-${layer.id}`);
        return canvas ? canvas.getContext('2d').getImageData(0, 0, frame.width, frame.height) : null;
      });
      return { id: frame.id, width: frame.width, height: frame.height, layerDatas };
    });
    state.pushHistory(framesData);
  }, []);

  const onPointerDown = useCallback((e, frameIndex, frameId) => {
    if (e.button !== 0 || e.altKey) return; // Only left click without alt

    setActiveFrame(frameIndex);
    activeFrameRef.current = useEditorStore.getState().frames[frameIndex];

    const ctx = getActiveContext(frameId);
    if (!ctx) return;
    activeCtx.current = ctx;
    isDrawing.current = true;
    
    const coords = getCanvasCoords(e);
    lastPoint.current = coords;

    const frame = activeFrameRef.current;

    if (selectedTool === 'pencil' || selectedTool === 'eraser') {
      const color = selectedTool === 'eraser' ? [0,0,0,0] : hexToRgba(primaryColor);
      const imageData = ctx.getImageData(0, 0, frame.width, frame.height);
      drawLine(imageData, coords.x, coords.y, coords.x, coords.y, color, brushSize);
      ctx.putImageData(imageData, 0, 0);
    } else if (selectedTool === 'bucket') {
      const imageData = ctx.getImageData(0, 0, frame.width, frame.height);
      floodFill(imageData, coords.x, coords.y, primaryColor, fillTolerance);
      ctx.putImageData(imageData, 0, 0);
      captureHistory();
      isDrawing.current = false;
    } else if (selectedTool === 'picker') {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = frame.width;
      tempCanvas.height = frame.height;
      const tCtx = tempCanvas.getContext('2d');
      frame.layers.forEach(layer => {
        if (!layer.visible) return;
        const layerCanvas = document.getElementById(`layer-${frame.id}-${layer.id}`);
        if (layerCanvas) tCtx.drawImage(layerCanvas, 0, 0);
      });
      const imageData = tCtx.getImageData(coords.x, coords.y, 1, 1);
      const data = imageData.data;
      if (data[3] > 0) {
        const hex = `#${((1 << 24) + (data[0] << 16) + (data[1] << 8) + data[2]).toString(16).slice(1)}`;
        useEditorStore.getState().setPrimaryColor(hex);
      }
      isDrawing.current = false;
    } else if (selectedTool === 'pan') {
      originalLayerData.current = ctx.getImageData(0, 0, frame.width, frame.height);
      startDragPoint.current = coords;
    } else if (selectedTool === 'rectangle') {
      // Just record starting point
    }
  }, [selectedTool, brushSize, primaryColor, fillTolerance, getActiveContext, captureHistory, setActiveFrame]);

  const onPointerMove = useCallback((e, frameId) => {
    if (!activeFrameRef.current) return;
    const frame = activeFrameRef.current;
    if (frame.id !== frameId) return;

    // Brush Preview
    const interactionCanvas = document.getElementById(`interaction-${frameId}`);
    if (interactionCanvas) {
      const iCtx = interactionCanvas.getContext('2d');
      iCtx.clearRect(0, 0, frame.width, frame.height);
      const coords = getCanvasCoords(e);
      
      if (selectedTool === 'pencil' || selectedTool === 'eraser') {
        iCtx.fillStyle = selectedTool === 'eraser' ? 'rgba(255, 255, 255, 0.5)' : primaryColor;
        iCtx.globalAlpha = 0.5;
        const half = Math.floor(brushSize / 2);
        iCtx.fillRect(coords.x - half, coords.y - half, brushSize, brushSize);
        iCtx.globalAlpha = 1.0;
      } else if (selectedTool === 'rectangle') {
        iCtx.fillStyle = primaryColor === 'transparent' ? 'rgba(255, 255, 255, 0.5)' : primaryColor;
        iCtx.globalAlpha = 0.5;
        iCtx.fillRect(coords.x, coords.y, 1, 1);
        iCtx.globalAlpha = 1.0;
      }
    }

    if (!isDrawing.current) return;

    if (selectedTool === 'pencil' || selectedTool === 'eraser') {
      const coords = getCanvasCoords(e);
      const ctx = activeCtx.current;
      if (ctx) {
        const color = selectedTool === 'eraser' ? [0,0,0,0] : hexToRgba(primaryColor);
        const imageData = ctx.getImageData(0, 0, frame.width, frame.height);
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
        tempCanvas.width = frame.width;
        tempCanvas.height = frame.height;
        tempCanvas.getContext('2d').putImageData(originalLayerData.current, 0, 0);
        
        ctx.clearRect(0, 0, frame.width, frame.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tempCanvas, dx, dy);
      }
    } else if (selectedTool === 'rectangle') {
      const coords = getCanvasCoords(e);
      if (interactionCanvas) {
        const iCtx = interactionCanvas.getContext('2d');
        iCtx.clearRect(0, 0, frame.width, frame.height);
        
        const startX = Math.min(lastPoint.current.x, coords.x);
        const startY = Math.min(lastPoint.current.y, coords.y);
        const rectW = Math.abs(coords.x - lastPoint.current.x) + 1;
        const rectH = Math.abs(coords.y - lastPoint.current.y) + 1;

        iCtx.strokeStyle = primaryColor === 'transparent' ? '#fff' : primaryColor;
        iCtx.lineWidth = 1;
        iCtx.strokeRect(startX + 0.5, startY + 0.5, rectW - 1, rectH - 1);
        
        iCtx.fillStyle = primaryColor === 'transparent' ? 'rgba(255,255,255,0.3)' : primaryColor;
        iCtx.globalAlpha = 0.3;
        iCtx.fillRect(startX, startY, rectW, rectH);
        iCtx.globalAlpha = 1.0;
      }
    }
  }, [selectedTool, brushSize, primaryColor, zoom]);

  const onPointerUp = useCallback((e, frameId) => {
    if (isDrawing.current) {
      const frame = activeFrameRef.current;
      if (frame && frame.id === frameId && selectedTool === 'rectangle') {
        const coords = getCanvasCoords(e);
        const ctx = activeCtx.current;
        if (ctx) {
          const startX = Math.min(lastPoint.current.x, coords.x);
          const startY = Math.min(lastPoint.current.y, coords.y);
          const rectW = Math.abs(coords.x - lastPoint.current.x) + 1;
          const rectH = Math.abs(coords.y - lastPoint.current.y) + 1;

          if (primaryColor === 'transparent') {
            ctx.clearRect(startX, startY, rectW, rectH);
          } else {
            ctx.fillStyle = primaryColor;
            ctx.fillRect(startX, startY, rectW, rectH);
          }
        }
        const interactionCanvas = document.getElementById(`interaction-${frameId}`);
        if (interactionCanvas) interactionCanvas.getContext('2d').clearRect(0, 0, frame.width, frame.height);
      }

      isDrawing.current = false;
      captureHistory();
    }
  }, [captureHistory, selectedTool, primaryColor, zoom]);

  const onPointerLeave = useCallback((e, frameId) => {
    const interactionCanvas = document.getElementById(`interaction-${frameId}`);
    if (interactionCanvas) {
      interactionCanvas.getContext('2d').clearRect(0, 0, interactionCanvas.width, interactionCanvas.height);
    }
    if (isDrawing.current) {
       onPointerUp(e, frameId);
    }
  }, [onPointerUp]);

  return { onPointerDown, onPointerMove, onPointerUp, onPointerLeave };
};
