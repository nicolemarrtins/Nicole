import type {
  Area, Capture, CapturePatch, Item, ItemPatch, Memory, NewItem, NewMemory, NewProject, Project,
  SourceType, SyncImport,
} from "@/lib/types";
import type { IntegrationData } from "@/lib/integrations/types";

export interface ItemFilter {
  open?: boolean;            // only open statuses
  status?: Item["status"][];
  areaId?: string;
  projectId?: string;
  completedSince?: string;   // ISO timestamp
  sourceRef?: string;
  limit?: number;
}

/**
 * The only way the app touches persistent data. Every implementation is scoped
 * to one signed-in user.
 */
export interface Store extends IntegrationData {
  readonly mode: "supabase" | "local";
  readonly userEmail: string | null;

  listAreas(): Promise<Area[]>;

  listProjects(): Promise<Project[]>;
  getProject(id: string): Promise<Project | null>;
  createProject(p: NewProject): Promise<Project>;
  updateProject(id: string, patch: Partial<NewProject>): Promise<Project>;

  listItems(f?: ItemFilter): Promise<Item[]>;
  getItem(id: string): Promise<Item | null>;
  createItem(i: NewItem): Promise<Item>;
  updateItem(id: string, patch: ItemPatch): Promise<Item>;
  deleteItem(id: string): Promise<void>;

  listMemories(f?: { areaId?: string; projectId?: string; limit?: number }): Promise<Memory[]>;
  createMemory(m: NewMemory): Promise<Memory>;
  deleteMemory(id: string): Promise<void>;

  listCaptures(f?: { status?: Capture["status"][]; limit?: number }): Promise<Capture[]>;
  getCapture(id: string): Promise<Capture | null>;
  createCapture(c: { raw_text: string; source_type?: SourceType; source_ref?: string | null }): Promise<Capture>;
  updateCapture(id: string, patch: CapturePatch): Promise<Capture>;

  listImports(f?: { limit?: number; fingerprint?: string }): Promise<SyncImport[]>;
  getImport(id: string): Promise<SyncImport | null>;
  createImport(i: { raw_text: string; fingerprint: string; preview: unknown; project_id?: string | null }): Promise<SyncImport>;
  updateImport(id: string, patch: Partial<Omit<SyncImport, "id" | "created_at" | "raw_text">>): Promise<SyncImport>;
}

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
  }
}

export class AuthRequiredError extends Error {
  constructor() {
    super("Sign in required");
  }
}
