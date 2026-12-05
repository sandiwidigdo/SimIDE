/**
 * SimIDE Studio v3.9 — TypeScript / JSDoc Type Definitions (Zero-Build checkJs)
 * ==============================================================================
 * Menyediakan type-safety setara TypeScript di VSCodium / Cursor IDE / VS Code
 * melalui `jsconfig.json` (`checkJs: true`) untuk 5 Store Terpisah (`SimIdeStores`),
 * `PartSimulationRegistry`, `SimIdePinManager`, dan `SimIdeSignalRouter`.
 */

export interface SimIdePart {
  id: string;
  type: string;
  top: number;
  left: number;
  rotate?: number;
  hide?: boolean;
  attrs: Record<string, any>;
  sub_schematic?: SimIdeSchematic;
  failover_sub_schematic?: SimIdeSchematic;
}

export type SimIdeConnection = [string, string, string, string[]?];

export interface SimIdeSheet {
  id: string;
  name: string;
  title?: string;
  parts: SimIdePart[];
  connections: SimIdeConnection[];
}

export interface SimIdeSchematic {
  version?: number;
  author?: string;
  editor?: string;
  parts: SimIdePart[];
  connections: SimIdeConnection[];
  sheets?: SimIdeSheet[];
  activeSheetIdx?: number;
  dependencies?: Record<string, string>;
}

export interface SimIdeWiringPinRef {
  key: string;
  partId?: string;
  pin?: string;
  x?: number;
  y?: number;
}

export interface SimIdeStoreHistoryEntry<T> {
  timestamp: number;
  action: string;
  patch: Partial<T>;
}

export interface SimIdeStoreApi<T> {
  readonly name: string;
  getState(): T;
  setState(partialOrUpdater: Partial<T> | ((state: T) => Partial<T>), actionLabel?: string): T;
  subscribe(listener: (state: T, prevState: T, actionLabel: string) => void): () => void;
  subscribeSelector<S>(
    selector: (state: T) => S,
    listener: (selected: S, prevSelected: S, state: T) => void,
    equalityFn?: (a: S, b: S) => boolean
  ): () => void;
  getHistory(): SimIdeStoreHistoryEntry<T>[];
  reset(): T;
  syncFromLegacy(): T;
}

// 1. Editor Store (Viewport, Selection, Wiring, CAD Layout & Sub-Assembly Navigation)
export interface EditorStoreState {
  zoom: number;
  panX: number;
  panY: number;
  selectedPartId: string | null;
  selectedWireIdx: number | null;
  wiringFromPin: SimIdeWiringPinRef | null;
  activeSubAssemblyId: string | null;
  ercMode: 'snapshot' | 'dynamic' | 'hybrid';
  showAllBoardPins: boolean;
  isCanvasFullscreen: boolean;
  isCanvasPointerDown: boolean;
  pinPlacementMode: 'authored' | 'bbox';
  canvasViewMode: 'physical' | 'schematic';
  showRatsnest: boolean;
  crossProbedNetKey: string | null;
  cadTheme: 'dark' | 'light' | 'classic';
  paperMode: boolean;
  wireSpacingPx: number;
  wireClearancePx: number;
  setZoom: (zoom: number) => void;
  selectPart: (partId: string | null) => void;
  selectWire: (wireIdx: number | null) => void;
  startWiring: (pinRef: SimIdeWiringPinRef | null) => void;
  cancelWiring: () => void;
  setErcMode: (mode: 'snapshot' | 'dynamic' | 'hybrid') => void;
  setShowAllBoardPins: (show: boolean) => void;
  setCadTheme: (theme: 'dark' | 'light' | 'classic') => void;
  setCanvasViewMode: (mode: 'physical' | 'schematic') => void;
  toggleCanvasViewMode: () => void;
  setShowRatsnest: (show: boolean) => void;
  setCrossProbedNetKey: (netKey: string | null) => void;
  setWireRoutingParams: (spacingPx: number, clearancePx: number) => void;
}

// 2. Simulator Store (Runtime Loop, MCU Nodes, Physics, Bridge & Sensor Telemetry)
export interface SimulatorStoreState {
  running: boolean;
  speed: number;
  physics: boolean;
  autoFlow: boolean;
  autoPushHttp: boolean;
  activePreset: 'mega1' | 'mega2' | string;
  activeBoardId: string;
  uptimeSec: number;
  heartbeatIdx: number;
  dashboardUrl: string;
  bridgeUrl: string;
  bridgeConnected: boolean;
  mega1: Record<string, any>;
  mega2: Record<string, any>;
  extraNodes: Record<string, any>;
  setRunning: (running: boolean) => void;
  toggleRunning: () => boolean;
  setSpeed: (speed: number) => void;
  setPhysics: (enabled: boolean) => void;
  setActivePreset: (preset: string) => void;
  setActiveBoardId: (boardId: string) => void;
  updateMega1: (patch: Record<string, any>) => void;
  updateMega2: (patch: Record<string, any>) => void;
  setBridgeConnected: (connected: boolean) => void;
}

// 3. Project Store (Active Schematic Parts, Connections, Sheets, Undo/Redo & Dirty State)
export interface ProjectStoreState {
  projectName: string;
  activePreset: string;
  activeBoardId: string;
  parts: SimIdePart[];
  connections: SimIdeConnection[];
  sheets: SimIdeSheet[];
  activeSheetIdx: number;
  dirty: boolean;
  undoDepth: number;
  redoDepth: number;
  lastModifiedAt: number;
  setSchematic: (schem: SimIdeSchematic, actionLabel?: string) => void;
  addPart: (part: SimIdePart) => void;
  updatePart: (partId: string, patch: Partial<SimIdePart> | Record<string, any>) => void;
  removePart: (partId: string) => void;
  addConnection: (conn: SimIdeConnection) => void;
  removeConnection: (wireIdx: number) => void;
  markDirty: (dirty?: boolean) => void;
}

// 4. Electrical Store (Netlist Solver, Analog Bus, Power Rails, GPIO Matrix & Peripheral Telemetry)
export interface ElectricalStoreState {
  netValues: Record<string, number>;
  analogNetValues: Record<string, number>;
  pinToNet: Record<string, string>;
  peripheralState: Record<string, any>;
  gpioMatrixRoutes: Record<number, { signalId: number; peripheralName: string }>;
  ledcChannels: Array<{ channel: number; dutyRatio: number; resolutionBits: number; freqHz: number }>;
  shortCircuitDetected: boolean;
  unpoweredPartIds: string[];
  lastEvaluatedAt: number;
  publishSolverSnapshot: (snapshot: {
    netValues?: Record<string, number>;
    analogNetValues?: Record<string, number>;
    pinToNet?: Record<string, string>;
    peripheralState?: Record<string, any>;
    gpioMatrixRoutes?: Record<number, any>;
    ledcChannels?: any[];
    shortCircuitDetected?: boolean;
    unpoweredPartIds?: string[];
  }) => void;
}

// 5. VFS Store (Virtual File System: .ino, diagram.json, Python Dashboard & Project Tree)
export interface SimIdeFirmwareFile {
  filename: string;
  board_id: string;
  code: string;
}

export interface VfsStoreState {
  firmwareFiles: Record<string, SimIdeFirmwareFile>;
  projectTree: {
    active_node_id?: string;
    nodes?: Array<Record<string, any>>;
  } | null;
  activeFileKey: string;
  activeNodeId: string;
  dirtyFiles: Record<string, boolean>;
  treeCollapsed: boolean;
  upsertFirmwareFile: (key: string, fileObj: SimIdeFirmwareFile) => void;
  updateFileCode: (key: string, code: string) => void;
  setActiveFileKey: (key: string) => void;
  setProjectTree: (tree: Record<string, any>) => void;
  setActiveNodeId: (nodeId: string) => void;
  setTreeCollapsed: (collapsed: boolean) => void;
}

export interface SimIdeStoresBundle {
  createSimIdeStore: <T extends Record<string, any>>(
    name: string,
    initialState: T,
    actionsFactory?: (set: SimIdeStoreApi<T>['setState'], get: SimIdeStoreApi<T>['getState'], api: SimIdeStoreApi<T>) => Partial<T>
  ) => SimIdeStoreApi<T>;
  useEditorStore: SimIdeStoreApi<EditorStoreState>;
  useSimulatorStore: SimIdeStoreApi<SimulatorStoreState>;
  useProjectStore: SimIdeStoreApi<ProjectStoreState>;
  useElectricalStore: SimIdeStoreApi<ElectricalStoreState>;
  useVfsStore: SimIdeStoreApi<VfsStoreState>;
  syncAllFromLegacy: () => void;
  getSnapshotSummary: () => Record<string, any>;
}

declare global {
  interface Window {
    createSimIdeStore: SimIdeStoresBundle['createSimIdeStore'];
    SimIdeStores: SimIdeStoresBundle;
    useEditorStore: SimIdeStoreApi<EditorStoreState>;
    useSimulatorStore: SimIdeStoreApi<SimulatorStoreState>;
    useProjectStore: SimIdeStoreApi<ProjectStoreState>;
    useElectricalStore: SimIdeStoreApi<ElectricalStoreState>;
    useVfsStore: SimIdeStoreApi<VfsStoreState>;
  }
}
