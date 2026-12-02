/**
 * auth-mn — Auth.mn API client (Node.js)
 *
 *   import authMn, { setAuth, setHost } from "auth-mn";
 *   setHost("prod");                                   // эсвэл setHost({ MAIN: "https://..." })
 *   setAuth({ client_id: "cl_...", client_secret: "sk_..." });
 *   const v = await authMn.user.verify(userTokenFromFrontend); // → v.data.user
 *
 * Token-ийг lib өөрөө авч, хугацаа дуусахаас өмнө refresh хийнэ.
 * Client-д олгосон permission-ээс гадуур API дуудвал 403 + message буцна.
 *
 * Хамрах хүрээ: хэрэглэгч (verify / find / bankAccounts), мэдэгдэл (push / sms / mail),
 * socket (toast / status / orderStatus / emit), exp (хэрэглэгчид exp нэмэх —
 * тусдаа EXP түлхүүр, setExpKey), wallet (хэрэглэгчийн token-оор хэтэвч
 * үүсгэх / үлдэгдэл / лог), sso (нэг удаагийн code + PKCE → хэрэглэгчийн token). Merchant/admin зэрэг дотоод бүртгэлүүд энэ санд байхгүй.
 */
import auth from "./auth";
import user from "./user";
import notification from "./notification";
import socket from "./socket";
import exp from "./exp";
import wallet from "./wallet";
import sso from "./sso";

export type Env = "prod" | "staging";

export type Config = {
  /** Одоогийн client access token (сан автоматаар шинэчилнэ; гараар Authorization header үүсгэхэд ашиглаж болно) */
  token: string;
  env: Env;
  hosts: { MAIN: string; WALLET: string };
  auth: { client_id: string; client_secret: string };
  /** Service-ийн нэр (ж: "seller.mn", "admin.seller.mn") — user.verify / sso.exchange-д default-оор дамжина */
  serviceName: string;
  /** EXP түлхүүр (exp_…) — Admin panel → EXP түлхүүр. authMn.exp.* дуудлагад ашиглана */
  expKey: string;
  logger: boolean;
  /** Хүсэлтийн timeout (ms), default 20000 */
  timeout: number;
};

const HOSTS: Record<Env, { MAIN: string; WALLET: string }> = {
  prod: { MAIN: "https://api.auth.mn", WALLET: "https://api.auth.mn" },
  staging: { MAIN: "https://staging-api.auth.mn", WALLET: "https://staging-api.auth.mn" }
};

export const config: Config = {
  token: "",
  env: "prod",
  hosts: { ...HOSTS.prod },
  auth: { client_id: "", client_secret: "" },
  serviceName: "",
  expKey: "",
  logger: false,
  timeout: 20000
};

/** Host тохируулна: setHost("staging") эсвэл setHost({ MAIN, WALLET }, "prod") */
export const setHost = (
  hosts: Env | { MAIN: string; WALLET?: string },
  env?: Env
) => {
  if (typeof hosts === "string") {
    config.env = hosts;
    config.hosts = { ...HOSTS[hosts] };
  } else {
    config.hosts.MAIN = hosts.MAIN.replace(/\/$/, "");
    config.hosts.WALLET = (hosts.WALLET || hosts.MAIN).replace(/\/$/, "");
    if (env) config.env = env;
  }
  if (config.logger) console.log("[auth-mn] hosts:", config.hosts, "env:", config.env);
};

/**
 * client_id + client_secret (Admin panel → Апп-ууд дээрээс авна).
 * name (optional) — service-ийн нэр, user.verify / sso.exchange-д default-оор дамжина.
 */
export const setAuth = (auth: { client_id: string; client_secret: string; name?: string }) => {
  config.auth.client_id = auth.client_id;
  config.auth.client_secret = auth.client_secret;
  if (auth.name !== undefined) setServiceName(auth.name);
  // шинэ credential → хуучин token-ийг хаяна
  authState.clear();
};

/**
 * Service-ийн нэр (ж: "seller.mn" эсвэл "admin.seller.mn") — хэрэглэгчийн "Нэвтэрсэн газрууд"-д
 * харагдана. user.verify / sso.exchange-д дуудлага бүрт { name } өгвөл тэр нь давуу.
 */
export const setServiceName = (name: string | undefined | null) => {
  config.serviceName = (name || "").trim().slice(0, 100);
};

/** EXP түлхүүр (Admin panel → EXP түлхүүр дээрээс авна). authMn.exp.add-д ашиглана */
export const setExpKey = (key: string | undefined | null) => {
  config.expKey = (key || "").trim();
};

export const setLogger = (status: boolean) => {
  config.logger = status;
};

export const jsonToQueryString = (params: Record<string, any>): string => {
  const query = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return query ? `?${query}` : "";
};

export const ObjectId = (): string => {
  const timestamp = ((Date.now() / 1000) | 0).toString(16);
  return (
    timestamp +
    "xxxxxxxxxxxxxxxx".replace(/[x]/g, () => ((Math.random() * 16) | 0).toString(16)).toLowerCase()
  );
};

import { authState } from "./auth";

export { auth, user, notification, socket, exp, wallet, sso, authState };
export * from "./types";

export default {
  auth,
  user,
  notification,
  socket,
  exp,
  wallet,
  sso,
  setAuth,
  setServiceName,
  setHost,
  setExpKey,
  setLogger,
  ObjectId
};
