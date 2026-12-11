import { ActionReq } from "@/model/actionreq";
import { ActionRes } from "@/model/actionres";
import { AxiosHelperUtils } from "@/utils/axioshelper.util";
import { environment } from "@/utils/environment.util";

export type KriosSelectReq = {
  id?: number;
  orgId?: number;
  locationId?: number;
  search?: string;
  status?: string;
  email?: string;
  role?: string;
};

export type KriosDeleteReq = {
  id: number;
  orgId?: number;
};

/** Shared Krios CRUD client: GET Entity + POST Select|Insert|Update|Save|Delete */
export class KriosBaseService<TEntity extends { id?: number }> {
  protected readonly controller: string;
  protected readonly http: AxiosHelperUtils;
  protected readonly baseurl: string;

  constructor(controller: string) {
    this.controller = controller;
    this.baseurl = environment.baseurl;
    this.http = new AxiosHelperUtils();
  }

  protected apiPath(action: string) {
    return `${environment.baseurl}/api/${this.controller}/${action}`;
  }

  protected async postAction<TReq, TRes>(
    action: string,
    req: TReq,
    skipAuthorization = false,
  ): Promise<TRes> {
    const resp = await this.http.post<ActionRes<TRes> & { Item?: TRes }>(
      this.apiPath(action),
      { item: req } satisfies ActionReq<TReq>,
      skipAuthorization,
    );

    if (resp == null) {
      throw new Error("Empty response received from server");
    }

    if (typeof resp === "string") {
      if ((resp as string).trim().startsWith("<")) {
        throw new Error("Server returned HTML instead of JSON. Check the API URL and network connection.");
      }
      try {
        const parsed = JSON.parse(resp);
        const item = parsed?.item ?? parsed?.Item ?? parsed;
        if (item !== undefined) return item as TRes;
      } catch {
        throw new Error("Invalid response format received from server");
      }
    }

    const item = (resp as Record<string, unknown>)?.item ?? (resp as Record<string, unknown>)?.Item;
    if (item === undefined) {
      if (typeof resp === "object" && resp !== null && !("item" in resp) && !("Item" in resp)) {
        return resp as unknown as TRes;
      }
      throw new Error("Server response missing expected data");
    }

    return item as TRes;
  }

  async entity(skipAuthorization = false): Promise<TEntity> {
    const resp = await this.http.get<ActionRes<TEntity>>(
      this.apiPath("Entity"),
      skipAuthorization,
    );
    return resp.item;
  }

  async select(req: KriosSelectReq = {}): Promise<TEntity[]> {
    return this.postAction<KriosSelectReq, TEntity[]>("Select", req);
  }

  /** Public read — no auth header (customer / booking pages). */
  async selectPublic(req: KriosSelectReq = {}): Promise<TEntity[]> {
    return this.postAction<KriosSelectReq, TEntity[]>("Select", req, true);
  }

  async insert(req: TEntity): Promise<TEntity> {
    return this.postAction<TEntity, TEntity>("Insert", req);
  }

  /** Public write — no auth header (walk-in / guest pages). */
  async insertPublic(req: TEntity): Promise<TEntity> {
    return this.postAction<TEntity, TEntity>("Insert", req, true);
  }

  async update(req: TEntity): Promise<TEntity> {
    return this.postAction<TEntity, TEntity>("Update", req);
  }

  async save(req: TEntity): Promise<TEntity> {
    return this.postAction<TEntity, TEntity>("Save", req);
  }

  async delete(req: KriosDeleteReq): Promise<boolean> {
    return this.postAction<KriosDeleteReq, boolean>("Delete", req);
  }
}
