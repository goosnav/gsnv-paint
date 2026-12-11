/**
 * PURPOSE    Assemble the shared application window from verified components.
 * KIND       SHELL assembly A-SHELL; lifecycle/routing only, no domain algorithms.
 * CONTRACT   IN: live root, browser ports and available workspace adapters. Adapters
 *            own immutable document values, codecs, menus, tool effects and rendering.
 *            OUT: ready/idle promises, guarded command dispatch, session snapshot and
 *            idempotent disposal. Independent histories, workspace views and file handles;
 *            validated Open/Recover commit only after replacement consent. Async saves
 *            bind to the invoked revision and document epoch, including same-ID reopen.
 *            Autosave acknowledges exact S08 generations/bytes before publishing Recent.
 *            Startup is read-only; divergent copies require explicit Recover as copy.
 *            Recovery candidates need Restore/Discard; corruption never replaces state.
 *            Global shortcuts and view input share command availability. Modal previews
 *            stay outside document history until the adapter explicitly commits once.
 *            RAISES: TypeError for invalid mounting resources. Operational failures
 *            become visible status messages; no late UI updates after disposal.
 * GUARANTEES No unbuilt domain tools, invented document schema, upload or server logic.
 * TUNING     Initial workspace is Image (or the first available adapter); view range is 1%–6400%. Domain adapters own
 *            their document factories and codecs. File chooser starts at Untitled.
 * DECISIONS  D1: Keep per-workspace epochs in addition to persisted IDs; same-ID reopen
 *            can otherwise inherit a late save. Revisit if: document lifecycle is atomic.
 *            D2: Observe/serialize recovery operations rather than trusting the journal;
 *            the database is authoritative. Revisit if: recovery storage contract changes.
 *            D3: Defer chrome updates while a modal owns focus rather than replacing
 *            its opener. Revisit if: chrome preserves command DOM identity on update.
 * LIMITS     Workspace algorithms and formats remain their phase's responsibility.
 *            Adapter callbacks must preserve immutable ownership and render without
 *            committing recursively. Browser storage may be evicted. Download success
 *            means browser handoff. Native process crashes and other OSes need evidence.
 * TESTBENCH  src/app/app-shell.test.ts -- run with: node --import tsx --test src/app/app-shell.test.ts
 */
import { createFontMaker } from './font-maker.ts';
import { session, type Session, type SessionEvent } from '../shared/session.ts';
import { createChrome, type ChromeModel } from '../shared/chrome.ts';
import { bindInput, type CommandContext, type Gesture } from '../shared/input-adapter.ts';
import { viewTransform, type View2D } from '../shared/view-transform.ts';
import { showHelp } from '../shared/help-dialog.ts';
import type { HelpCommand, HelpSection } from '../shared/help-index.ts';
import { showDialog, type DialogSpec } from '../shared/dialog.ts';
import { fileAccess, type FilePorts } from '../shared/file-access.ts';
import { recoveryStore, type RecoveryPorts } from '../shared/recovery-store.ts';
import { capabilityProbe, type ProbeRequest, type Capability } from '../shared/capability-probe.ts';
import { projectFiles, type ProjectFileRequest } from '../shared/project-files.ts';
import { recoverySession, type RecoveryPort } from '../shared/recovery-session.ts';
import { nativeContainer } from '../shared/native-container.ts';
import { samePayload } from '../shared/same-payload.ts';
import { saveChoices } from '../shared/save-choices.ts';
import type { RecentEntry, RecentPort } from '../shared/recent-projects.ts';
import { createWorkspaceBridge, type EditorBridge, type BridgeResult } from '../bridge/workspace-bridge.ts';
import type { TransferIntent } from '../bridge/transfer-contract.ts';

type Workspace = Session<unknown>['workspace'];
type Package = Extract<ProjectFileRequest, { operation: 'save' }>['package'];
type Snapshot = NonNullable<Session<unknown>['documents'][Workspace]>;
export type AppDocument = Omit<Snapshot, 'identity'>;
type EditorView = {
  render(document: Snapshot | undefined, view: View2D): void;
  model(): Pick<ChromeModel, 'menus' | 'tools' | 'panels'>;
  context(): Pick<CommandContext, 'viewRole' | 'activeTool' | 'status' | 'singlePointer'>;
  openFile?: { accept: Record<string, string[]>; open(file: File): Promise<void> };
  command(id: string): void;
  gesture(gesture: Gesture): void;
  /** Presents effective zoom/typed pan when the adapter owns an additional view transform. */
  viewSettings?(): void;
  /** Presents workspace-specific creation settings; confirmation uses host.open. */
  newDocument?(): void;
  /** Commits pending view edits synchronously before save, replacement or unload. */
  flush?(): void;
  /** Readiness and immutable snapshot capture for the three declared transfer routes. */
  bridge?: EditorBridge;
  dispose(): void;
};
export type WorkspaceAdapter = {
  create?: () => AppDocument;
  /** Creates a pristine starter only after recovery has resolved safely. */
  createOnStartup?: boolean;
  decode(packageValue: Package): AppDocument;
  encode(document: AppDocument): Package;
  mount(host: {
    root: HTMLElement;
    commit(document: AppDocument, label: string, baseIdentity: string): void;
    dialog(spec: DialogSpec): void;
    /** Re-reads the editor's menus/tools after view-local state (tool, selection) changes. */
    invalidate(): void;
    /** Opens a new unsaved document in this workspace after the usual replacement consent; resolves true if opened. */
    open(document: AppDocument): Promise<boolean>;
    transfer?(intent: TransferIntent): Promise<BridgeResult>;
  }): EditorView;
};
type Request = {
  root: HTMLElement;
  adapters: Partial<Record<Workspace, WorkspaceAdapter>>;
  files: FilePorts;
  recovery: RecoveryPorts;
  probe: ProbeRequest;
  /** Optional retained-project store: replacement skips consent only after the current revision is stored. */
  recent?: RecentPort;
};
type Handle = {
  ready: Promise<void>;
  /** Stable mount for status controls that live beyond workspace changes. */
  offlineSlot: HTMLElement;
  idle(): Promise<void>;
  dispatch(id: string): Promise<void>;
  snapshot(): Session<unknown>;
  dispose(): void;
};

const WORKSPACES = ['image', 'cad', 'photo', 'video', 'document', 'slides', 'audio', 'spreadsheet', 'code'] as const;
const NAMES = { cad: 'CAD', image: 'Image', photo: 'Photo', video: 'Video', document: 'Document', slides: 'Slides', audio: 'Audio', spreadsheet: 'Spreadsheet', code: 'Code' } as const;
const RANGE = { min: 0.01, max: 64 };
const RECENT_MENU_LIMIT = 12;
const TWO_DIMENSIONAL = new Set(['sketch2d', 'canvas2d', 'preview2d']);
function reason(cause: unknown): string {
  try { return String(cause instanceof Error ? cause.message : cause); } catch { return 'Operation failed.'; }
}
export function mountApp({ root, adapters, files, recovery, probe, recent }: Request): Handle {
  if (!root?.isConnected || !root.ownerDocument.defaultView) throw new TypeError('A live application root is required.');
  const document = root.ownerDocument; const window = document.defaultView!;
  const initialWorkspace=WORKSPACES.find(workspace=>adapters[workspace])??'image';
  let state: Session<unknown> = { workspace: initialWorkspace, documents: {}, histories: {}, saved: {}, dirty: {}, message: adapters[initialWorkspace] ? 'Ready. Create or open a project.' : 'Image editing is not available in this development build.' };
  let disposed = false; let disposing = false; let initialized = false; let opening = false; let sequence = 0;
  let modal: { close(): void } | null = null; let modalActive = false;
  let fontMaker: HTMLIFrameElement | undefined;
  let fontActive = false;
  let capabilities: Capability[] = []; let viewInput = () => {};
  let recentEntries: RecentEntry[] = []; const rememberTimers: Partial<Record<Workspace, ReturnType<typeof setTimeout>>> = {};
  const remembered: Partial<Record<Workspace, string>> = {};
  const backedUp: Partial<Record<Workspace, string>> = {};
  // Reuse the exact acknowledged recovery bytes for Recent. Keep at most the
  // current revision per workspace; release it after Recent commits or an edit.
  const backupPayloads: Partial<Record<Workspace, { identity: string; epoch: number; parts: readonly Uint8Array[] }>> = {};
  const backingUp: Partial<Record<Workspace, { identity: string; epoch: number; task: Promise<boolean> }>> = {};
  const starter: Partial<Record<Workspace, string>> = {};
  const startupRestored: Partial<Record<Workspace, string>> = {};
  const discarded: Partial<Record<Workspace, string>> = {};
  const rememberQueues: Partial<Record<Workspace, Promise<boolean>>> = {};
  const remembering: Partial<Record<Workspace, { identity: string; task: Promise<boolean> }>> = {};
  const pending = new Set<Promise<unknown>>();
  const epochs = { cad: 0, image: 0, photo: 0, video: 0, document: 0, slides: 0, audio: 0, spreadsheet: 0, code: 0 };
  const saving = { cad: false, image: false, photo: false, video: false, document: false, slides: false, audio: false, spreadsheet: false, code: false };
  const observed = { cad: 0, image: 0, photo: 0, video: 0, document: 0, slides: 0, audio: 0, spreadsheet: 0, code: 0 };
  const issued = { cad: 0, image: 0, photo: 0, video: 0, document: 0, slides: 0, audio: 0, spreadsheet: 0, code: 0 };
  const queues: Record<Workspace, Promise<void>> = { cad: Promise.resolve(), image: Promise.resolve(), photo: Promise.resolve(), video: Promise.resolve(), document: Promise.resolve(), slides: Promise.resolve(), audio: Promise.resolve(), spreadsheet: Promise.resolve(), code: Promise.resolve() };
  const stored = { cad: false, image: false, photo: false, video: false, document: false, slides: false, audio: false, spreadsheet: false, code: false };
  const recoveryBlocked = { cad: false, image: false, photo: false, video: false, document: false, slides: false, audio: false, spreadsheet: false, code: false };
  const recoveryErrors: Partial<Record<Workspace, string>> = {};
  const candidates: Partial<Record<Workspace, { package?: Package; error?: string; asCopy?: boolean }>> = {};
  const handles: Partial<Record<Workspace, FileSystemFileHandle>> = {};
  const views: Record<Workspace, View2D> = { cad: { zoom: 1, pan: { x: 0, y: 0 } }, image: { zoom: 1, pan: { x: 0, y: 0 } }, photo: { zoom: 1, pan: { x: 0, y: 0 } }, video: { zoom: 1, pan: { x: 0, y: 0 } }, document: { zoom: 1, pan: { x: 0, y: 0 } }, slides: { zoom: 1, pan: { x: 0, y: 0 } }, audio: { zoom: 1, pan: { x: 0, y: 0 } }, spreadsheet: { zoom: 1, pan: { x: 0, y: 0 } }, code: { zoom: 1, pan: { x: 0, y: 0 } } };
  const editors: Partial<Record<Workspace, { root: HTMLElement; view: EditorView }>> = {};
  const historyPanel = document.createElement('div'); historyPanel.dataset.panelHistory = '';
  const recoveryPanel = document.createElement('div'); recoveryPanel.dataset.panelRecovery = '';
  const empty = document.createElement('div'); empty.className = 'app-empty';
  const emptyHeading = document.createElement('h1'); emptyHeading.textContent = 'Editor in development';
  const emptyDetail = document.createElement('p'); empty.append(emptyHeading, emptyDetail);
  const mark = (event: SessionEvent<unknown>) => {
    state = session({ state, event }).state;
    if (event.type === 'open' || event.type === 'commit' || event.type === 'undo' || event.type === 'redo') {
      delete backedUp[event.workspace]; delete backupPayloads[event.workspace]; delete remembered[event.workspace]; delete startupRestored[event.workspace]; delete discarded[event.workspace];
    }
  };
  const status = (message: string) => { if (!disposed) { mark({ type: 'status', message }); render(); } };
  const activeView = () => editors[state.workspace]?.view;
  const is2D = () => TWO_DIMENSIONAL.has(activeView()?.context().viewRole ?? 'none');
  let applyingTransfer = false;
  const bridge = createWorkspaceBridge({
    active: () => state.workspace, available: workspace => !!adapters[workspace], newId: () => crypto.randomUUID(),
    read: workspace => ({ document: state.documents[workspace], epoch: epochs[workspace], editor: editors[workspace]?.view.bridge }),
    prepare(workspace, role) {
      if (disposed || disposing || modalActive || candidates[workspace]) throw Object.assign(new Error('Finish the dialog or resolve recovery before sending a snapshot.'), { name: 'BridgePendingEdit' });
      if (!flushView(workspace)) throw Object.assign(new Error('Finish or correct the pending input, then send again.'), { name: 'BridgePendingEdit' });
      editors[workspace]?.view.bridge?.prepare(role);
    }, mayReplace,
    apply(delivery, expected) {
      const workspace = delivery.workspace, previous = state.documents[workspace];
      if (disposed || modalActive || epochs[workspace] !== expected.epoch || previous?.identity !== expected.document?.identity) return;
      validate(workspace, delivery.document); applyingTransfer = true;
      try {
        if (delivery.kind === 'replace') replace(workspace, delivery.document, false);
        else {
          if (delivery.initial) { validate(workspace, delivery.initial); epochs[workspace]++; delete handles[workspace]; mark({ type: 'open', workspace, snapshot: { ...delivery.initial, identity: `revision-${++sequence}` }, isSaved: false }); }
          if (!commit(workspace, delivery.document, 'Receive Image snapshot', state.documents[workspace]!.identity)) return;
          changeWorkspace(workspace);
        }
        scheduleRemember(workspace); return state.documents[workspace];
      } finally { applyingTransfer = false; }
    },
  });
  const nativePort = (workspace: Workspace): RecoveryPort => async request => {
    const result = await recoveryStore(request, recovery);
    if (result.ok && result.value) observed[workspace] = Math.max(observed[workspace], result.value.generation);
    return result;
  };
  function enqueue(workspace: Workspace, operation: () => Promise<void>) {
    const next = queues[workspace].then(operation).catch(cause => status(`Recovery: ${reason(cause)}`));
    queues[workspace] = next; return next;
  }
  function backup(workspace: Workspace): Promise<boolean> {
    const snapshot = state.documents[workspace]; const epoch = epochs[workspace];
    if (!snapshot || snapshot.identity === starter[workspace] || candidates[workspace] || recoveryBlocked[workspace] || !initialized || discarded[workspace] === snapshot.identity) return Promise.resolve(false);
    if (backedUp[workspace] === snapshot.identity) return Promise.resolve(true);
    if (backingUp[workspace]?.identity === snapshot.identity && backingUp[workspace]?.epoch === epoch) return backingUp[workspace]!.task;
    delete backedUp[workspace]; delete remembered[workspace];
    let acknowledged = false;
    const current = () => epochs[workspace] === epoch && state.documents[workspace]?.identity === snapshot.identity && !candidates[workspace] && discarded[workspace] !== snapshot.identity;
    const task = enqueue(workspace, async () => {
      if (!current()) return;
      const generation = Math.max(observed[workspace], issued[workspace]) + 1;
      if (!Number.isSafeInteger(generation)) { status('Recovery generation limit reached. Save a project file.'); return; }
      issued[workspace] = generation;
      let exact = false;
      let writtenPayload: readonly Uint8Array[] | undefined;
      const result = await recoverySession({ operation: 'save', workspace, generation, package: adapters[workspace]!.encode(snapshot) }, async request => {
        const response = await nativePort(workspace)(request);
        exact = request.op === 'write' && response.ok && !!response.value && response.value.generation === request.record.generation && samePayload(response.value.payload, request.record.payload);
        if (exact && request.op === 'write') writtenPayload = request.record.payload;
        return response;
      });
      if (current() && backingUp[workspace]?.task === task) {
        if (!result.ok || !exact) {
          recoveryErrors[workspace] = result.ok ? 'Recovery acknowledgment did not match the requested revision. Save a project file or retry browser backup.' : `${result.error.code}: ${result.error.message}`;
          status(recoveryErrors[workspace]);
        } else {
          acknowledged = true; backedUp[workspace] = snapshot.identity;
          if (recent && writtenPayload) backupPayloads[workspace] = { identity: snapshot.identity, epoch, parts: writtenPayload };
          stored[workspace] = true; delete recoveryErrors[workspace]; render();
        }
      }
    }).then(() => acknowledged);
    const operation = { identity: snapshot.identity, epoch, task }; backingUp[workspace] = operation;
    void task.finally(() => { if (backingUp[workspace] === operation) delete backingUp[workspace]; });
    return task;
  }
  function validate(workspace: Workspace, value: AppDocument) {
    if (!value || !value.id || value.format !== `gsnv-${workspace}` || value.version !== 1 || typeof value.title !== 'string') throw new Error('Workspace returned invalid document metadata.');
  }
  function commit(workspace: Workspace, value: AppDocument, label: string, baseIdentity: string): boolean {
    if (disposed) return false;
    const current = state.documents[workspace];
    if (!current || current.identity !== baseIdentity) { status('The document changed before this edit completed.'); return false; }
    try {
      validate(workspace, value); if (value.id !== current.id) throw new Error('An edit cannot replace the document identity.');
      mark({ type: 'commit', workspace, snapshot: { ...value, identity: `revision-${++sequence}` }, label }); backup(workspace); scheduleRemember(workspace); render(); return true;
    } catch (cause) { status(reason(cause)); return false; }
  }
  function dialog(spec: DialogSpec) {
    if (disposed || modalActive) return;
    modalActive = true;
    const settled = (action: () => void) => { modalActive = false; modal = null; try { action(); } finally { render(); } };
    try { modal = showDialog({ root, spec: { ...spec, commit: value => settled(() => spec.commit(value)), cancel: () => settled(spec.cancel) } }); }
    catch (cause) { modalActive = false; modal = null; throw cause; }
  }
  function model(): ChromeModel {
    if (fontActive) return { workspace: 'font', title: 'Font Maker', dirty: false, menus: [], tools: [], panels: [], status: '', capabilities };
    const workspace = state.workspace; const editor = activeView()?.model(); const current = state.documents[workspace]; const history = state.histories[workspace];
    const item = (id: string, label: string, shortcut: string, enabled: boolean, icon?: string) => ({ id, label, shortcut, enabled, ...(icon ? { icon, toolbar: true } : {}) });
    const choices=saveChoices({workspace,projectEnabled:!!current&&!saving[workspace],commands:editor?.menus.flatMap(menu=>menu.items)??[]});
    const exportIds=new Set(choices.slice(1).map(choice=>choice.id));
    return { title: current?.title ?? 'No document', workspace, dirty: state.dirty[workspace] ?? false, capabilities, status: state.message,
      menus: [
        { id: 'file', label: 'File', items: [
          item('file.new', 'New', 'Ctrl+N', initialized && !!adapters[workspace]?.create, 'new'),
          item('file.open', 'Open', 'Ctrl+O', initialized && Object.keys(adapters).length > 0 && !opening, 'open'),
          {...item('file.saveOptions','Save…','',!!current&&choices.some(choice=>choice.enabled),'save'),children:choices},
          item('file.export','Export…','',!!current&&choices.slice(1).some(choice=>choice.enabled),'export'),
          ...(recent ? [item('file.rename', 'Rename…', '', !!current),
            ...recentEntries.slice(0, RECENT_MENU_LIMIT).map((entry, index) => item(`file.recent.${index}`, `${index + 1}  ${entry.title} (${NAMES[entry.workspace]})`, '', initialized)),
            item('file.stored', 'Open stored project…', '', initialized && recentEntries.length > 0),
            item('file.clearRecent', 'Delete stored projects…', '', recentEntries.length > 0)] : []),
          item('recovery.restore', candidates[workspace]?.asCopy ? 'Recover as copy' : 'Restore recovery', '', !!candidates[workspace]?.package),
          item('recovery.discard', 'Discard recovery', '', stored[workspace] || !!candidates[workspace] || !!backingUp[workspace]),
        ] },
        { id: 'edit', label: 'Edit', items: [item('edit.undo', 'Undo', 'Ctrl+Z', !!history?.past.length, 'undo'), item('edit.redo', 'Redo', 'Ctrl+Y', !!history?.future.length, 'redo')] },
        { id: 'view', label: 'View', items: [item('view.settings', 'View settings', '', !!current && is2D())] },
        ...(editor?.menus??[]).map(menu=>({...menu,items:menu.items.map(item=>exportIds.has(item.id)&&workspace!=='cad'?{...item,toolbar:false}:item)})),
        { id: 'help', label: 'Help', items: [item('help.search', 'Search Help…', 'F1', true), item('help.getting-started', 'Getting started', '', true), item('help.faq', 'FAQ', '', true)] },
      ], tools: editor?.tools ?? [], panels: [...(editor?.panels ?? []), { id: 'history', title: 'History', content: historyPanel }, { id: 'recovery', title: 'Recovery', content: recoveryPanel }],
    };
  }
  function help(section: HelpSection) {
    const workspace=state.workspace, m=model(), seen=new Set<string>(), commands:HelpCommand[]=[];
    const add=(id:string,label:string,enabled:boolean,shortcut:string,path:string[],showMe=false)=>{
      if(seen.has(id))return;seen.add(id);commands.push({id,label,enabled,shortcut,path,workspace,showMe});
    };
    for(const menu of m.menus) for(const item of menu.items) {
      add(item.id,item.label,item.enabled,item.shortcut,[menu.label,item.label]);
      for(const child of item.children??[])add(child.id,child.label,child.enabled,child.shortcut,[menu.label,item.label,child.label]);
    }
    for(const tool of m.tools){const old=commands.find(c=>c.id===tool.id);if(old){old.showMe=true;}else add(tool.id,tool.label,tool.enabled,tool.shortcut,['Tool palette',tool.label],true);}
    modalActive=true;
    try{
      const handle=showHelp({document,root,workspace,commands,section,onCommand(id){
        if(disposed||state.workspace!==workspace)return;
        void dispatch(id).then(()=>{
          const control=[...root.querySelectorAll<HTMLButtonElement>('.gc-palette [data-command]')].find(n=>n.dataset.command===id);
          if(control){control.focus({preventScroll:true});control.classList.add('gc-help-target');window.setTimeout(()=>control.classList.remove('gc-help-target'),2200);}
        });
      }});modal=handle;
      void handle.closed.then(()=>{if(modal===handle){modalActive=false;modal=null;render();}});
    }catch(cause){modalActive=false;modal=null;throw cause;}
  }
  function saveOptions(exportsOnly: boolean) {
    const workspace=state.workspace;if(!flushView(workspace))return;
    const choices=saveChoices({workspace,projectEnabled:!!state.documents[workspace]&&!saving[workspace],commands:activeView()?.model().menus.flatMap(menu=>menu.items)??[]}).filter(choice=>choice.enabled&&(!exportsOnly||choice.id!=='file.save'));
    if(!choices.length){status('No export format is currently available.');return;}
    dialog({title:exportsOnly?'Export a file':'Save your work',description:exportsOnly?'Export a file to use outside gsnv-paint. Your editable project stays open.':'Save a project file to keep editing later. Export a copy to use in other apps.',confirmLabel:'Continue',
      fields:[{key:'format',label:'File type',type:'select',choices:choices.map(choice=>({value:choice.id,label:choice.label.replace(/…$/,'')}))}],initial:{format:choices[0]!.id},
      validate:values=>choices.some(choice=>choice.id===values.format)?{ok:true,value:String(values.format)}:{ok:false,error:{code:'save.format',message:'Choose a file type.'}},preview(){},cancel(){},
      commit:value=>{const id=String(value),latest=model().menus.flatMap(menu=>menu.items.flatMap(item=>[item,...item.children??[]])).find(item=>item.id===id);if(state.workspace!==workspace||!latest?.enabled){status('That file format is no longer available. Try Save again.');return;}void dispatch(id);},
    });
  }
  function render() {
    if (disposed || disposing || modalActive) return;
    if (fontActive) {
      chrome.update(model());
      return;
    }
    const ownedFocus = root.contains(document.activeElement);
    const workspace = state.workspace;
    if (!editors[workspace] && adapters[workspace]) {
      const pane = document.createElement('div'); pane.className = 'app-editor'; chrome.viewport.append(pane);
      editors[workspace] = { root: pane, view: adapters[workspace]!.mount({ root: pane, commit: (value, label, base) => commit(workspace, value, label, base), dialog,
        invalidate: () => { if (!disposed && !modalActive && state.workspace === workspace) chrome.update(model()); },
        open: async value => {
          if (disposed) return false;
          if (candidates[workspace]) { status('Restore or discard the pending recovery before opening another document.'); return false; }
          if (!await mayReplace(workspace, value.id) || disposed || modalActive) return false;
          replace(workspace, value, false); return true;
        },
        transfer: async intent => {
          if (workspace !== 'image' && workspace !== 'video' && workspace !== 'cad') return { ok: false, code: 'unavailable', message: 'This workspace cannot send raster snapshots.' };
          const task = bridge.transfer(workspace, intent); pending.add(task);
          try { const result = await task;
            if (result.ok) status(`Snapshot received in ${NAMES[result.workspace]}. Save the project to keep a file copy.`);
            else if (result.code !== 'cancelled' && result.code !== 'replacement') status(result.message);
            return result;
          } finally { pending.delete(task); }
        } }) };
    }
    for (const [name, editor] of Object.entries(editors)) editor.root.hidden = name !== workspace;
    empty.hidden = !!editors[workspace]; emptyDetail.textContent = `${NAMES[workspace]} editing is not available in this development build.`;
    activeView()?.render(state.documents[workspace], views[workspace]);
    const history = state.histories[workspace]; historyPanel.replaceChildren();
    const list = document.createElement('ol');
    for (const label of [...(history?.past.map(entry => entry.label) ?? []), 'Current state', ...(history?.future.map(entry => `Redo: ${entry.label}`) ?? [])]) {
      const row = document.createElement('li'); row.textContent = label; list.append(row);
    }
    historyPanel.append(list);
    const candidate = candidates[workspace];
    recoveryPanel.textContent = candidate?.error ?? recoveryErrors[workspace] ?? (candidate?.package ? `Recovery available: ${candidate.package.project.title || 'Untitled'}.` : stored[workspace] ? 'Local recovery enabled. Save a file for a durable copy.' : 'No recovery stored.');
    if (candidate) for (const [id, label] of [['recovery.restore', candidate.asCopy ? 'Recover as copy' : 'Restore recovery'], ['recovery.discard', 'Discard recovery']]) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = label!;
      button.disabled = id === 'recovery.restore' && !candidate.package; button.onclick = () => { void dispatch(id!); }; recoveryPanel.append(button);
    }
    chrome.update(model());
    // Replacing an editor's DOM must not send subsequent app shortcuts to the browser.
    if (ownedFocus && document.activeElement === document.body) chrome.viewport.focus({ preventScroll: true });
  }
  function flushView(workspace: Workspace): boolean {
    try { editors[workspace]?.view.flush?.(); return true; }
    catch (cause) { status(`The current edit could not be committed: ${reason(cause)}`); return false; }
  }
  async function save(workspace: Workspace): Promise<boolean> {
    if (!flushView(workspace)) return false;
    const snapshot = state.documents[workspace]; const epoch = epochs[workspace];
    if (!snapshot || saving[workspace]) return false;
    saving[workspace] = true; let ownsFileGuard = true;
    const releaseFileGuard = () => {
      if (!ownsFileGuard) return;
      ownsFileGuard = false; saving[workspace] = false; render();
    };
    try {
      let handle = handles[workspace];
      // Start permission/picker work before rendering or encoding can consume activation.
      if (!handle && files.showSaveFilePicker) handle = await files.showSaveFilePicker({ suggestedName: `Untitled.gsnv-${workspace}`, types: `.gsnv-${workspace}`.length <= 16 ? [{ accept: { 'application/octet-stream': [`.gsnv-${workspace}`] } }] : [] });
      else if (handle) {
        const permission = (handle as FileSystemFileHandle & { requestPermission?: (options: { mode: 'readwrite' }) => Promise<string> }).requestPermission;
        if (permission && await permission.call(handle, { mode: 'readwrite' }) !== 'granted') throw new Error('Write permission was not granted.');
      }
      if (disposed || epochs[workspace] !== epoch) return false;
      render();
      const packageValue = adapters[workspace]!.encode(snapshot);
      const result = await projectFiles({ operation: 'save', package: packageValue, ...(handle ? { handle } : {}) }, files);
      if (epochs[workspace] !== epoch) return false;
      if ('cancelled' in result) return false;
      if (!result.ok) { status(`${result.error.code}: ${result.error.message}`); return false; }
      if (!disposed) {
        if (result.value.handle) handles[workspace] = result.value.handle;
        mark({ type: 'saved', workspace, documentId: snapshot.id, identity: snapshot.identity });
        if (!result.value.handle) mark({ type: 'status', message: `Download handed to browser: ${result.value.name}` });
      }
      // Browser backup remains awaited, but a later user Save may start its own file write.
      releaseFileGuard();
      let revision: Snapshot | undefined, recovered = false;
      do {
        revision = state.documents[workspace]; recovered = await backup(workspace);
        if (epochs[workspace] !== epoch) return true;
        if (recovered && recent) await flushRemember(workspace);
      } while (epochs[workspace] === epoch && state.documents[workspace] !== revision);
      if (epochs[workspace] === epoch && !recovered) status(`File saved; browser backup is unavailable. ${recoveryErrors[workspace] ?? 'Resolve pending recovery or retry browser backup before relying on session restore.'}`);
      return true;
    } catch (cause) {
      if (!(cause instanceof Error && cause.name === 'AbortError')) status(reason(cause));
      return false;
    } finally { releaseFileGuard(); }
  }
  function remember(workspace: Workspace): Promise<boolean> {
    const snapshot = state.documents[workspace], epoch = epochs[workspace];
    if (!recent || !snapshot) return Promise.resolve(false);
    if (snapshot.identity === starter[workspace]) return Promise.resolve(true);
    if (remembered[workspace] === snapshot.identity) return Promise.resolve(true);
    if (remembering[workspace]?.identity === snapshot.identity) return remembering[workspace]!.task;
    // Any queued write can replace an earlier stored revision, including after Undo.
    delete remembered[workspace];
    const task: Promise<boolean> = (rememberQueues[workspace] ?? Promise.resolve(true)).then(async () => {
      try {
        const current = () => epochs[workspace] === epoch && state.documents[workspace]?.identity === snapshot.identity && remembering[workspace]?.task === task;
        if (!current() || !await backup(workspace) || !current() || backedUp[workspace] !== snapshot.identity) return false;
        const cached = backupPayloads[workspace];
        const parts = cached?.identity === snapshot.identity && cached.epoch === epoch
          ? cached.parts : nativeContainer({ op: 'encode', package: adapters[workspace]!.encode(snapshot) }).parts;
        await recent.save({ id: snapshot.id, workspace, title: snapshot.title || 'Untitled', updated: Date.now(), parts });
        if (backupPayloads[workspace] === cached) delete backupPayloads[workspace];
        if (current() && backedUp[workspace] === snapshot.identity) remembered[workspace] = snapshot.identity;
      } catch (cause) {
        status(`Browser backup failed: ${reason(cause)} Current project kept. Use File > Save to save a project file.`);
        return false;
      }
      try { recentEntries = await recent.list(); if (!disposed) render(); }
      catch (cause) { status(`Project stored, but the stored-project list could not be refreshed: ${reason(cause)}`); }
      return true;
    });
    const operation = { identity: snapshot.identity, task }; remembering[workspace] = operation; rememberQueues[workspace] = task;
    void task.finally(() => {
      if (remembering[workspace] === operation) {
        delete remembering[workspace];
        if (disposed) delete backupPayloads[workspace];
      }
    });
    return task;
  }
  function scheduleRemember(workspace: Workspace) {
    if (!recent) return; clearTimeout(rememberTimers[workspace]);
    rememberTimers[workspace] = setTimeout(() => { delete rememberTimers[workspace]; void remember(workspace); }, 700);
  }
  function flushRemember(workspace: Workspace): Promise<boolean> {
    clearTimeout(rememberTimers[workspace]); delete rememberTimers[workspace]; return remember(workspace);
  }
  async function mayReplace(workspace: Workspace, replacementId?: string): Promise<boolean> {
    if (modalActive) { status('Close the current dialog, then try opening the document again.'); return false; }
    if (!flushView(workspace)) return false;
    if (!state.dirty[workspace] || state.documents[workspace]?.identity === starter[workspace]) return true;
    const protectedDocument = state.documents[workspace];
    if (recent) {
      if (replacementId === protectedDocument?.id) {
        status('Opening another version of this project would replace its stored copy. Current project kept. Use File > Save to save the current version first.');
        return false;
      }
      const storedRevision = await flushRemember(workspace);
      if (state.documents[workspace] !== protectedDocument) { status('The document changed while its backup was pending. Current project kept; try again.'); return false; }
      return storedRevision && remembered[workspace] === protectedDocument?.identity;
    }
    return new Promise(resolve => dialog({
      title: `Replace ${protectedDocument?.title || 'Untitled'}?`, fields: [{ key: 'decision', label: 'Unsaved changes', type: 'select', choices: [
        { value: 'keep', label: 'Keep current document' }, { value: 'save', label: 'Save then replace' }, { value: 'replace', label: 'Replace without saving' },
      ] }], initial: { decision: 'keep' }, validate: values => ({ ok: true, value: values.decision as string }), preview() {},
      commit: value => {
        if (state.documents[workspace] !== protectedDocument) { status('The document changed while replacement was pending.'); resolve(false); }
        else if (value === 'save') void save(workspace).then(saved => resolve(saved && state.documents[workspace] === protectedDocument && !state.dirty[workspace]));
        else resolve(value === 'replace');
      }, cancel: () => resolve(false),
    }));
  }
  function replace(workspace: Workspace, value: AppDocument, isSaved: boolean, handle?: FileSystemFileHandle) {
    validate(workspace, value); epochs[workspace]++;
    if (handle) handles[workspace] = handle; else delete handles[workspace];
    mark({ type: 'open', workspace, snapshot: { ...value, identity: `revision-${++sequence}` }, isSaved });
    changeWorkspace(workspace); backup(workspace); if (isSaved) scheduleRemember(workspace);
  }
  async function open() {
    const initiatingWorkspace = state.workspace;
    if (!flushView(initiatingWorkspace)) return;
    const initialIdentity = state.documents[initiatingWorkspace]?.identity;
    const importer = activeView()?.openFile;
    opening = true;
    const initialEpochs = { ...epochs };
    try {
      // Mixed custom project/media filters can disable files in OS choosers.
      // Open shows all files; the importer or native decoder validates the selection.
      const picked = await fileAccess({ op: 'pick', accept: {} }, files);
      if (disposed || 'cancelled' in picked) return;
      if (!picked.ok) { status(`${picked.error.code}: ${picked.error.message}`); return; }
      const { file, handle: selected } = picked.value;
      const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      if (importer && Object.values(importer.accept).some(extensions => extensions.includes(extension))) {
        if (state.workspace !== initiatingWorkspace || state.documents[initiatingWorkspace]?.identity !== initialIdentity)
          throw new Error('The workspace changed while choosing the file. Open it again in the intended workspace.');
        if (candidates[initiatingWorkspace]) throw new Error('Restore or discard the pending recovery before opening another document.');
        await importer.open(file); return;
      }
      const result = await projectFiles({ operation: 'open', file }, files);
      if (disposed || 'cancelled' in result) return;
      if (!result.ok) { status(`${result.error.code}: ${result.error.message}`); return; }
      const workspace = result.value.project.format.slice(5) as Workspace;
      if (!adapters[workspace]) throw new Error(`${NAMES[workspace]} editing is not available in this development build.`);
      if (candidates[workspace]) throw new Error('Restore or discard the pending recovery before opening another document.');
      const value = adapters[workspace]!.decode(result.value); validate(workspace, value);
      if (epochs[workspace] !== initialEpochs[workspace]) throw new Error('The target document changed while the file was opening.');
      if (await mayReplace(workspace, value.id) && !disposed && !modalActive) replace(workspace, value, true, selected);
    } finally { opening = false; render(); }
  }
  async function openStored(entry: RecentEntry) {
    if (!recent || disposed) return;
    const target = entry.workspace;
    if (!adapters[target]) throw new Error(`${NAMES[target]} editing is not available in this build.`);
    if (state.documents[target]?.id === entry.id) { changeWorkspace(target); return; }
    const packageValue = nativeContainer({ op: 'decode', parts: await recent.load(entry.id) }), value = adapters[target]!.decode(packageValue);
    validate(target, value); if (value.id !== entry.id) throw new Error('Stored project identity does not match its list entry.');
    if (await mayReplace(target, value.id) && !disposed && !modalActive) {
      replace(target, value, false);
      if (candidates[target]) remembered[target] = state.documents[target]!.identity;
      else await remember(target);
    }
  }
  function storedProjects() {
    const entries = [...recentEntries];
    dialog({ title: 'Open stored project', fields: [{ key: 'project', label: 'Project', type: 'select', choices: entries.map(entry => ({ value: entry.id, label: `${entry.title} (${NAMES[entry.workspace]})` })) }],
      initial: { project: entries[0]!.id }, validate: values => {
        const entry = entries.find(value => value.id === values.project);
        return entry ? { ok: true, value: entry } : { ok: false, error: { code: 'file.project', message: 'Choose a stored project.' } };
      }, preview() {}, cancel() {}, commit: value => { void track(openStored(value as RecentEntry)); } });
  }
  function confirmDeleteStored() {
    dialog({ title: 'Delete stored projects', fields: [{ key: 'remove', label: `Delete all ${recentEntries.length} stored projects from this browser. Exported files are kept.`, type: 'checkbox' }],
      initial: { remove: false }, validate: values => ({ ok: true, value: values.remove === true }), preview() {}, cancel() {},
      commit: value => {
        if (!value) return;
        void track((async () => {
          for (const workspace of WORKSPACES) { clearTimeout(rememberTimers[workspace]); delete rememberTimers[workspace]; }
          await Promise.all(Object.values(rememberQueues)); await recent!.clear();
          for (const workspace of WORKSPACES) delete remembered[workspace];
          recentEntries = []; render();
        })());
      } });
  }
  function viewSettings() {
    const workspace = state.workspace; const original = views[workspace];
    const draw = () => activeView()?.render(state.documents[workspace], views[workspace]);
    dialog({ title: 'View settings', fields: [{ key: 'zoom', label: 'Zoom (%)', type: 'number', min: 1, max: 6400 }, { key: 'x', label: 'Pan X', type: 'number' }, { key: 'y', label: 'Pan Y', type: 'number' }],
      initial: { zoom: original.zoom * 100, x: original.pan.x, y: original.pan.y }, validate: values => ({ ok: true, value: values }),
      preview: value => { const data = value as { zoom: number; x: number; y: number }; views[workspace] = { zoom: data.zoom / 100, pan: { x: data.x, y: data.y } }; draw(); },
      commit() {}, cancel() { views[workspace] = original; draw(); },
    });
  }
  async function operate(id: string) {
    if (disposed || modalActive || fontActive) return;
    if (id === 'tool.cancel') { activeView()?.command(id); return; }
    if (id === 'tool.confirm') { activeView()?.command(id); return; }
    if ((id === 'edit.undo' || id === 'edit.redo') && !flushView(state.workspace)) return;
    const exportChoice = saveChoices({ workspace: state.workspace, projectEnabled: false, commands: activeView()?.model().menus.flatMap(group => group.items) ?? [] }).some(choice => choice.id === id && id !== 'file.save');
    if (exportChoice && !flushView(state.workspace)) return;
    const menu = model(); const entry = [...menu.menus.flatMap(group => group.items.flatMap(item=>[item,...item.children??[]])), ...menu.tools].find(item => item.id === id);
    if (!entry?.enabled) return;
    const workspace = state.workspace;
    if (id.startsWith('help.')) { help(id.slice(5) as HelpSection); return; }
    if (id === 'file.open') return open();
    if(id==='file.saveOptions'||id==='file.export'){saveOptions(id==='file.export');return;}
    if (id === 'file.save') { await save(workspace); return; }
    if (id === 'file.new') { if (activeView()?.newDocument) { activeView()!.newDocument!(); return; } if (await mayReplace(workspace) && !disposed && !modalActive) replace(workspace, adapters[workspace]!.create!(), false); return; }
    if (id === 'file.rename') {
      if (!flushView(workspace)) return;
      const current = state.documents[workspace]!;
      dialog({ title: 'Rename project', fields: [{ key: 'title', label: 'Name', type: 'text' }], initial: { title: current.title },
        validate: values => String(values.title).trim() ? { ok: true, value: String(values.title).trim() } : { ok: false, error: { code: 'file.title', message: 'Type a name.' } },
        preview() {}, cancel() {}, commit: value => { const latest = state.documents[workspace]; if (latest) commit(workspace, { ...latest, title: value as string }, 'Rename', latest.identity); } });
      return;
    }
    if (id === 'file.stored') { storedProjects(); return; }
    if (id === 'file.clearRecent') { confirmDeleteStored(); return; }
    if (id.startsWith('file.recent.')) {
      const entry = recentEntries[Number(id.slice(12))]; if (entry) await openStored(entry); return;
    }
    if (id === 'edit.undo' || id === 'edit.redo') { mark({ type: id === 'edit.undo' ? 'undo' : 'redo', workspace }); backup(workspace); scheduleRemember(workspace); render(); return; }
    if (id === 'view.settings') { const editor = activeView(); if (editor?.viewSettings) editor.viewSettings(); else viewSettings(); return; }
    if (id === 'recovery.restore') {
      const candidate = candidates[workspace]; if (!candidate?.package) return;
      const decoded = adapters[workspace]!.decode(candidate.package), value = candidate.asCopy ? { ...decoded, id: crypto.randomUUID(), title: `${decoded.title || 'Untitled'} (recovery copy)` } : decoded;
      validate(workspace, value);
      if (await mayReplace(workspace, value.id) && !disposed && !modalActive) { delete candidates[workspace]; replace(workspace, value, false); if (recent) await flushRemember(workspace); } return;
    }
    if (id === 'recovery.discard') {
      const identity = state.documents[workspace]?.identity;
      delete backedUp[workspace]; delete backupPayloads[workspace]; delete remembered[workspace]; delete backingUp[workspace];
      await enqueue(workspace, async () => {
        const result = await recoverySession({ operation: 'discard', workspace, generation: issued[workspace] }, nativePort(workspace));
        if (!result.ok) { status(`${result.error.code}: ${result.error.message}`); return; }
        if (identity) discarded[workspace] = identity;
        delete backedUp[workspace]; delete remembered[workspace]; delete startupRestored[workspace];
        delete candidates[workspace]; delete recoveryErrors[workspace]; stored[workspace] = false; render();
      }); return;
    }
    activeView()?.command(id);
  }
  function track(operation: Promise<void>): Promise<void> {
    const task = operation.catch(cause => status(reason(cause))); pending.add(task);
    void task.finally(() => pending.delete(task)); return task;
  }
  function dispatch(id: string): Promise<void> { return track(operate(id)); }
  function gesture(value: Gesture) {
    if (disposed || !state.documents[state.workspace]) return;
    // Focus entering a modal ends the captured tool gesture in the originating view.
    if (modalActive && !(value.type === 'pointer' && value.phase === 'cancel')) return;
    try {
      if (is2D() && (value.type === 'pan' || value.type === 'wheel')) {
        views[state.workspace] = viewTransform({ view: views[state.workspace], range: RANGE,
          action: value.type === 'pan' ? value : { type: 'zoom', factor: value.factor, cursor: value.cursor } });
        activeView()!.render(state.documents[state.workspace], views[state.workspace]);
      } else activeView()?.gesture(value);
    } catch (cause) { status(reason(cause)); }
  }
  function bindView() {
    viewInput(); viewInput = bindInput({ root: chrome.viewport, context: () => ({ workspace: state.workspace, target: 'view', ...(activeView()?.context() ?? { viewRole: 'none', activeTool: 'none', status: state.message }) }), onCommand: id => { void dispatch(id); }, onGesture: gesture });
  }
  function changeWorkspace(workspace: ChromeModel['workspace']) {
    if (disposed || modalActive) return;
    if (!applyingTransfer) bridge.cancel();
    viewInput(); viewInput = () => {};
    if (workspace === 'font') {
      if (!fontActive && !flushView(state.workspace)) { bindView(); return; }
      fontActive = true;
      if (!fontMaker) {
        fontMaker = createFontMaker(document);
        chrome.viewport.append(fontMaker);
      }
      fontMaker.hidden = false;
      render();
      return;
    }
    fontActive = false;
    if (fontMaker) fontMaker.hidden = true;
    mark({ type: 'switch', workspace });
    if (!adapters[workspace]) mark({ type: 'status', message: `${NAMES[workspace]} editing is not available in this development build.` });
    render(); bindView();
  }
  const chrome = createChrome({ root, model: model(), onCommand: id => { void dispatch(id); }, onWorkspace: changeWorkspace });
  chrome.viewport.append(empty); render(); bindView();
  const globalInput = bindInput({ root, context: () => ({ workspace: state.workspace, target: 'view', viewRole: 'none', activeTool: 'none', status: state.message }), onCommand: id => { void dispatch(id); }, onGesture() {} });
  const beforeUnload = (event: BeforeUnloadEvent) => {
    let pendingEdit = false;
    for (const workspace of WORKSPACES) {
      if (!flushView(workspace)) pendingEdit = true;
      if (recent && state.documents[workspace] && startupRestored[workspace] !== state.documents[workspace]?.identity) void flushRemember(workspace);
    }
    if (pendingEdit || WORKSPACES.some(workspace => state.dirty[workspace] && state.documents[workspace]?.identity !== starter[workspace] && (!recent || (remembered[workspace] !== state.documents[workspace]?.identity && !(startupRestored[workspace] === state.documents[workspace]?.identity && backedUp[workspace] === startupRestored[workspace]))))) { event.preventDefault(); event.returnValue = ''; }
  };
  window.addEventListener('beforeunload', beforeUnload);
  const recentReady = recent ? recent.list().then(entries => { recentEntries = entries; return true; }, () => false) : Promise.resolve(true);
  const ready = Promise.all([
    capabilityProbe(probe).then(value => { capabilities = value; }),
    ...WORKSPACES.filter(workspace => adapters[workspace]).map(async workspace => {
      let recoveredPayload: readonly Uint8Array[] = [];
      const result = await recoverySession({ operation: 'recover', workspace, generation: 0 }, async request => {
        const response = await nativePort(workspace)(request);
        if (response.ok && response.value) recoveredPayload = response.value.payload;
        return response;
      });
      if (disposed) return;
      if (!result.ok) {
        const message = `${result.error.code}: ${result.error.message}`;
        if (['recovery.unavailable', 'recovery.read', 'recovery.transport'].includes(result.error.code)) {
          recoveryBlocked[workspace] = true; recoveryErrors[workspace] = message;
        } else candidates[workspace] = { error: message };
        return;
      }
      if (result.value) {
        stored[workspace] = true;
        try {
          const value = adapters[workspace]!.decode(result.value); validate(workspace, value);
          if (recent) {
            let retained = false;
            try {
              if (!await recentReady) throw new Error('The stored-project list could not be read.');
              const entry = recentEntries.find(entry => entry.id === value.id);
              if (entry) {
                const parts = await recent.load(entry.id), alternative = adapters[workspace]!.decode(nativeContainer({ op: 'decode', parts }));
                validate(workspace, alternative);
                if (entry.workspace !== workspace || alternative.id !== value.id || !samePayload(parts, recoveredPayload)) throw new Error('Recovery differs from the project in File > Recent.');
                retained = true;
              }
            } catch (cause) {
              candidates[workspace] = { package: result.value, asCopy: true, error: `${reason(cause)} Both versions are kept. Open the stored version from File > Recent, or Recover as copy.` };
              return;
            }
            if (disposed) return;
            epochs[workspace]++; mark({ type: 'open', workspace, snapshot: { ...value, identity: `revision-${++sequence}` }, isSaved: false });
            const identity = state.documents[workspace]!.identity;
            startupRestored[workspace] = identity; backedUp[workspace] = identity; if (retained) remembered[workspace] = identity;
          } else candidates[workspace] = { package: result.value };
        }
        catch (cause) { candidates[workspace] = { error: `Recovery content: ${reason(cause)}` }; }
      }
    }),
    recentReady,
  ]).then(() => {
    initialized = true;
    const adapter = adapters[initialWorkspace];
    if (!disposed && adapter?.createOnStartup && adapter.create && !state.documents[initialWorkspace] && !candidates[initialWorkspace] && !recoveryBlocked[initialWorkspace]) {
      const value = adapter.create(); validate(initialWorkspace, value); epochs[initialWorkspace]++;
      mark({ type: 'open', workspace: initialWorkspace, snapshot: { ...value, identity: `revision-${++sequence}` }, isSaved: false });
      starter[initialWorkspace] = state.documents[initialWorkspace]!.identity;
    }
    render();
  }).catch(cause => { status(reason(cause)); });
  return { ready, dispatch, offlineSlot: chrome.offlineSlot, snapshot: () => state,
    async idle() {
      await ready; let work: Promise<unknown>[];
      do { work = [...pending, ...Object.values(queues), ...Object.values(rememberQueues)]; await Promise.all(work); }
      while (pending.size || [...Object.values(queues), ...Object.values(rememberQueues)].some(task => !work.includes(task)));
    },
    dispose() {
      if (disposed || disposing) return; disposing = true; bridge.cancel(); modal?.close(); modal = null; viewInput(); globalInput();
      for (const [workspace, editor] of Object.entries(editors)) { flushView(workspace as Workspace); editor.view.dispose(); }
      for (const workspace of WORKSPACES) { if (recent && state.documents[workspace] && startupRestored[workspace] !== state.documents[workspace]?.identity) void flushRemember(workspace); else { clearTimeout(rememberTimers[workspace]); delete rememberTimers[workspace]; } }
      disposed = true; window.removeEventListener('beforeunload', beforeUnload); chrome.dispose();
    },
  };
}
