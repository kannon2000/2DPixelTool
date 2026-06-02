import { create } from 'zustand';

const MAX_HISTORY_STEPS = 100;

const useEditorStore = create((set, get) => ({
  // Workspace properties
  width: 64,
  height: 64,
  zoom: 1,
  panX: 0,
  panY: 0,
  showGrid: true,
  checkerboardBg: true,

  // Tool properties
  selectedTool: 'pencil', // pencil, eraser, bucket, picker
  brushSize: 1, // 1 to 20
  fillTolerance: 32, // 0 to 255
  primaryColor: '#000000',
  secondaryColor: '#ffffff',
  customSwatches: [],

  // Layers (5 layers)
  layers: [
    { id: 0, name: 'Background', visible: true, data: null }, // data will hold ImageData or DataURL
    { id: 1, name: 'Base', visible: true, data: null },
    { id: 2, name: 'Detail', visible: true, data: null },
    { id: 3, name: 'Highlights', visible: true, data: null },
    { id: 4, name: 'Effects', visible: true, data: null },
  ],
  activeLayerIndex: 1, // Default to 'Base'

  // History (Undo/Redo)
  history: [],
  historyIndex: -1,

  // Actions
  setWorkspaceSize: (width, height) => set({ width, height, history: [], historyIndex: -1 }),
  setZoom: (zoom) => set({ zoom }),
  setPan: (panX, panY) => set({ panX, panY }),
  toggleGrid: () => set((state) => ({ showGrid: !state.showGrid })),
  toggleCheckerboard: () => set((state) => ({ checkerboardBg: !state.checkerboardBg })),
  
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
    const newLayers = [...state.layers];
    newLayers[index].visible = !newLayers[index].visible;
    return { layers: newLayers };
  }),

  // History Actions
  pushHistory: (layerDatas) => set((state) => {
    // layerDatas is an array of 5 layer data objects (e.g. Image bitmap or base64)
    const newHistory = state.history.slice(0, state.historyIndex + 1);
    newHistory.push(layerDatas);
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
  setModalOpen: (modalName, isOpen) => set({ [`is${modalName}ModalOpen`]: isOpen }),
}));

export default useEditorStore;
