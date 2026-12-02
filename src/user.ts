import { config } from "./index";
import { request } from "./request";
import {
  PageResult,
  Result,
  UserBankAccount,
  UserListFilter,
  UserLite,
  UserT,
  VerifiedUser,
  VerifyOptions
} from "./types";

/**
 * Хэрэглэгчийн token-ийг Auth.mn сервер дээр баталгаажуулж, хэрэглэгчийн
 * мэдээллийг авна. Frontend (auth-mn-react redirect / QR / OTP) -ээс ирсэн
 * token-ийг backend дээрээ ингэж шалгана. Permission: user.verify
 *
 *   const v = await authMn.user.verify(token);
 *   if (!v.success) return res.status(401).json({ message: v.message });
 *   v.data.user.user_id ...
 *
 * Default-оор Auth.mn token-ийн payload-аас шууд буцаана (DB-гүй, хурдан) — мэдээлэл token-ийн
 * хугацаа дуустал хуучирч болно. Төлбөр, данс зэрэг чухал үйлдэлд { fresh: true } өгвөл DB-ээс
 * хамгийн сүүлийн мэдээллийг уншина.
 *
 * { name: "admin.seller.mn" } — service-ийн өөрийн нэр ("Нэвтэрсэн газрууд"-д харагдана).
 * Өгөөгүй бол setAuth({ name }) / setServiceName(name)-ийн default-ийг ашиглана.
 *
 * Хэрэглэгчийн session хүчингүй болсон (logout / revoke / хугацаа дууссан) бол
 * { success: false, status: 401 } буцна.
 */
export const verify = (token: string, opts: VerifyOptions = {}): Promise<Result<VerifiedUser>> => {
  const name = opts.name ?? config.serviceName;
  return request<VerifiedUser>({
    method: "POST",
    path: "/main/v1/auth/client/user/verify",
    name: "user verify",
    data: { token, fresh: !!opts.fresh, ...(name ? { name } : {}) }
  });
};

/**
 * Хэрэглэгч хайх — user_id, phone_number эсвэл email-ийн аль нэгээр (нэг хэрэглэгч).
 * Permission: user.read
 */
export const find = (query: {
  user_id?: number | string;
  phone_number?: string;
  email?: string;
}): Promise<Result<UserT>> =>
  request<UserT>({ method: "POST", path: "/main/v1/auth/client/user/find", name: "user find", data: query });

/**
 * Олон хэрэглэгч — хуудаслалттай. Permission: user.read
 *   await authMn.user.list({ app_name: "CHARGEX", fields: "lite", limit: 500 });
 *   → { list, total, page, limit }
 */
export function list(filter: UserListFilter & { fields: "lite" }): Promise<Result<PageResult<UserLite>>>;
export function list(filter?: UserListFilter): Promise<Result<PageResult<UserT>>>;
export function list(filter: UserListFilter = {}): Promise<Result<PageResult<any>>> {
  return request<PageResult<any>>({
    method: "POST",
    path: "/main/v1/auth/client/user/list",
    name: "user list",
    data: filter
  });
}

/**
 * Бүх хуудсыг татаж нэг массив болгоно (campaign, тайлан г.м.). max нь хамгаалалт (default 50000).
 *   const users = await authMn.user.listAll({ app_name: "CHARGEX", fields: "lite" });
 */
export async function listAll(filter: UserListFilter & { fields: "lite" }, max?: number): Promise<Result<UserLite[]>>;
export async function listAll(filter?: UserListFilter, max?: number): Promise<Result<UserT[]>>;
export async function listAll(filter: UserListFilter = {}, max = 50000): Promise<Result<any[]>> {
  const limit = Math.min(500, filter.limit || 500);
  const all: any[] = [];
  let page = 1;
  for (;;) {
    const r = await list({ ...filter, page, limit });
    if (!r.success || !r.data) return { success: false, message: r.message, data: null, status: r.status };
    all.push(...r.data.list);
    if (all.length >= r.data.total || r.data.list.length < limit || all.length >= max) break;
    page++;
  }
  return { success: true, message: "Амжилттай", data: all, status: 200 };
}

/**
 * Хэрэглэгчийн ДАН-аар баталгаажуулж холбосон банкны дансууд (primary эхэндээ).
 * Мөнгө буцаан олголт, таталтын хүсэлтэд ашиглана. Permission: user.bank.read
 *
 *   const r = await authMn.user.bankAccounts({ user_id: 8636569 });
 *   r.data → [{ bank_code, bank_name, account, iban, holder_name, primary, ... }]
 */
export const bankAccounts = (query: {
  user_id: number | string;
}): Promise<Result<UserBankAccount[]>> =>
  request<UserBankAccount[]>({
    method: "POST",
    path: "/main/v1/auth/client/user/bank-accounts",
    name: "user bank accounts",
    data: query
  });

/* -----------------------------
 * Express / Koa / Fastify-д зориулсан middleware
 * ----------------------------- */

type AnyReq = { headers: Record<string, any>; query?: any; body?: any; [k: string]: any };
type AnyRes = { status: (code: number) => { json: (b: any) => any } };
type Next = (err?: any) => void;

export type MiddlewareOptions = {
  /** false бол token байхгүй/буруу үед алдаа өгөхгүй, req.authMnUser = null байж next() (default true) */
  required?: boolean;
  /** Token-ийг хаанаас авах: default Authorization: Bearer, дараа нь ?authToken= / body.authToken */
  getToken?: (req: AnyReq) => string | undefined | null;
  /** Хэрэглэгчийн мэдээллийг хадгалах талбарын нэр (default "authMnUser") */
  property?: string;
  /** Service-ийн нэр — verify-д дамжуулна (default: setAuth/setServiceName) */
  name?: string;
  /** true → verify-г DB-ээс шинэ мэдээллээр (default false) */
  fresh?: boolean;
};

const defaultGetToken = (req: AnyReq): string | undefined => {
  const h = String(req.headers?.authorization || req.headers?.Authorization || "");
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (m) return m[1].trim();
  return req.query?.authToken || req.body?.authToken || undefined;
};

/**
 * Express middleware — Auth.mn хэрэглэгчийн token-ийг шалгаад req.authMnUser-д хадгална.
 *
 *   app.get("/api/me", authMn.user.middleware(), (req, res) => res.json(req.authMnUser));
 *
 * Санамж: хүсэлт бүрт Auth.mn руу нэг дуудлага хийнэ. Ачаалал ихтэй бол нэвтрэх үед
 * нэг удаа verify хийгээд өөрийн session/JWT үүсгэх нь дээр.
 */
export const middleware =
  (opts: MiddlewareOptions = {}) =>
  async (req: AnyReq, res: AnyRes, next: Next) => {
    const required = opts.required !== false;
    const prop = opts.property || "authMnUser";
    const token = (opts.getToken || defaultGetToken)(req);
    if (!token) {
      req[prop] = null;
      if (!required) return next();
      return res.status(401).json({ success: false, message: "Нэвтрээгүй байна.", code: "401", data: null });
    }
    const v = await verify(token, { name: opts.name, fresh: opts.fresh });
    if (!v.success || !v.data?.user) {
      req[prop] = null;
      if (!required) return next();
      return res
        .status(v.status === 403 ? 403 : 401)
        .json({ success: false, message: v.message || "Token хүчингүй.", code: "401", data: null });
    }
    req[prop] = v.data.user;
    req[`${prop}Token`] = token;
    return next();
  };

export default { verify, find, list, listAll, bankAccounts, middleware };
