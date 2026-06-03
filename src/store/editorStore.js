import { create } from 'zustand';

const MAX_HISTORY_STEPS = 100;

const createDefaultLayers = () => [
  { id: 0, name: 'Background', visible: true, data: null },
  { id: 1, name: 'Base', visible: true, data: null },
  { id: 2, name: 'Layer 2', visible: true, data: null },
  { id: 3, name: 'Layer 3', visible: true, data: null },
];

const useEditorStore = create((set, get) => ({
  // Workspace properties
  zoom: 1,
  panX: 0,
  panY: 0,
  showGrid: true,
  checkerboardBg: true,

  frames: [
    {
      id: Date.now(),
      width: 64,
      height: 64,
      layers: createDefaultLayers()
    }
  ],
  activeFrameIndex: 0,
  activeLayerIndex: 1, // Default to 'Base'
  showGrid: true,
  checkerboardBg: true,

  // Tool properties
  selectedTool: 'pencil', // pencil, eraser, bucket, picker
  brushSize: 1, // 1 to 20
  fillTolerance: 32, // 0 to 255
  primaryColor: '#000000',
  secondaryColor: '#ffffff',
  customSwatches: [],

  // (Replaced by frames array)

  // History (Undo/Redo)
  history: [],
  historyIndex: -1,

  // Actions
  setZoom: (zoom) => set({ zoom }),
  setPan: (panX, panY) => set({ panX, panY }),
  toggleGrid: () => set((state) => ({ showGrid: !state.showGrid })),
  toggleCheckerboard: () => set((state) => ({ checkerboardBg: !state.checkerboardBg })),
  
  setActiveFrame: (index) => set({ activeFrameIndex: index }),
  
  addFrame: (width, height, prepend = false, initialBaseImage = null) => set((state) => {
    const layers = createDefaultLayers();
    if (initialBaseImage) {
      layers[1].initialImage = initialBaseImage; // Base layer
    }
    const newFrame = { id: Date.now() + Math.random(), width, height, layers };
    const newFrames = prepend ? [newFrame, ...state.frames] : [...state.frames, newFrame];
    return { frames: newFrames, history: [], historyIndex: -1 };
  }),

  removeFrame: (index) => set((state) => {
    if (state.frames.length <= 1) return state; // Don't remove last frame
    const newFrames = state.frames.filter((_, i) => i !== index);
    const newActive = state.activeFrameIndex >= newFrames.length ? newFrames.length - 1 : state.activeFrameIndex;
    return { frames: newFrames, activeFrameIndex: newActive, history: [], historyIndex: -1 };
  }),

  resizeFrame: (index, newWidth, newHeight) => set((state) => {
    const newFrames = [...state.frames];
    newFrames[index] = { ...newFrames[index], width: newWidth, height: newHeight };
    return { frames: newFrames, history: [], historyIndex: -1 };
  }),
  
  setSelectedTool: (tool) => set({ selectedTool: tool }),
  setBrushSize: (size) => set({ brushSize: size }),
  setFillTolerance: (tol) => set({ fillTolerance: tol }),
  setPrimaryColor: (color) => set({ primaryColor: color }),
  setSecondaryColor: (color) => set({ secondaryColor: color }),
  addCustomSwatch: (color) => set((state) => {
    if (!state.customSwatches.includes(color)) {
      return { customSwatches: [...state.customSwatches, color] };
    }
    return state;
  }),

  setActiveLayer: (index) => set({ activeLayerIndex: index }),
  toggleLayerVisibility: (index) => set((state) => {
    // Toggles visibility on the currently active frame
    const newFrames = [...state.frames];
    const activeFrame = { ...newFrames[state.activeFrameIndex] };
    const newLayers = [...activeFrame.layers];
    newLayers[index] = { ...newLayers[index], visible: !newLayers[index].visible };
    activeFrame.layers = newLayers;
    newFrames[state.activeFrameIndex] = activeFrame;
    return { frames: newFrames };
  }),

  // History Actions
  pushHistory: (framesData) => set((state) => {
    // framesData: [ { id, width, height, layerDatas: [ImageData, ...] }, ... ]
    const newHistory = state.history.slice(0, state.historyIndex + 1);
    newHistory.push(framesData);
    if (newHistory.length > MAX_HISTORY_STEPS) {
      newHistory.shift();
    }
    return { history: newHistory, historyIndex: newHistory.length - 1 };
  }),
  
  undo: () => set((state) => {
    if (state.historyIndex > 0) {
      const newIndex = state.historyIndex - 1;
      // Note: Component needs to listen to this index change and restore data
      return { historyIndex: newIndex };
    }
    return state;
  }),
  
  redo: () => set((state) => {
    if (state.historyIndex < state.history.length - 1) {
      const newIndex = state.historyIndex + 1;
      // Note: Component needs to listen to this index change and restore data
      return { historyIndex: newIndex };
    }
    return state;
  }),

  // Modals state
  isImportModalOpen: false,
  isExportModalOpen: false,
  isShadowModalOpen: false,
  isIdleModalOpen: false,
  isPureEraserModalOpen: false,
  setModalOpen: (modalName, isOpen) => set({ [`is${modalName}ModalOpen`]: isOpen }),
}));

export default useEditorStore;
