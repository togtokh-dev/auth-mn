import { createHash, randomBytes } from "crypto";
import { config } from "./index";
import { request } from "./request";
import { Result, SsoAuthorizeUrlOptions, SsoExchangeData, SsoExchangeOptions, SsoPkce } from "./types";

/** Auth.mn frontend (SSO нэвтрэх хуудас) — setHost("staging") бол staging */
const WEB_HOSTS = {
  prod: "https://auth.mn",
  staging: "https://staging.auth.mn"
} as const;

const base64url = (buf: Buffer): string =>
  buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** base64url(sha256(verifier)) — S256 code_challenge */
export const challengeOf = (codeVerifier: string): string =>
  base64url(createHash("sha256").update(codeVerifier).digest());

/**
 * PKCE хос үүсгэнэ. codeVerifier-ийг session/cookie-доо хадгалаад, codeChallenge-ийг
 * authorizeUrl-д өгнө. Callback дээр exchange({ code, codeVerifier }) дуудна.
 *
 *   const { codeVerifier, codeChallenge } = authMn.sso.pkce();
 */
export const pkce = (): SsoPkce => {
  // 48 byte → 64 тэмдэгт base64url (padding-гүй)
  const codeVerifier = base64url(randomBytes(48));
  return { codeVerifier, codeChallenge: challengeOf(codeVerifier), method: "S256" };
};

/**
 * Auth.mn SSO нэвтрэх хуудасны URL (хэрэглэгчийг энэ рүү redirect хийнэ).
 * redirectUri нь Admin panel дээр client-д бүртгэгдсэнтэй яг таарах ёстой.
 *
 *   res.redirect(authMn.sso.authorizeUrl({ clientId, redirectUri, codeChallenge, state }));
 */
export const authorizeUrl = (opts: SsoAuthorizeUrlOptions): string => {
  const base = (opts.base || WEB_HOSTS[config.env] || WEB_HOSTS.prod).replace(/\/+$/, "");
  const params: [string, string | undefined][] = [
    ["client_id", opts.clientId || config.auth.client_id],
    ["redirect_uri", opts.redirectUri],
    ["code_challenge", opts.codeChallenge],
    ["code_challenge_method", opts.codeChallenge ? "S256" : undefined],
    ["state", opts.state]
  ];
  const qs = params
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return `${base}/sso${qs ? `?${qs}` : ""}`;
};

/**
 * Callback дээр ирсэн нэг удаагийн `code`-ийг хэрэглэгчийн token болгож солино.
 * Permission: user.verify. Code 60 сек хүчинтэй, нэг л удаа ашиглагдана.
 *
 *   const r = await authMn.sso.exchange({ code, codeVerifier });
 *   if (!r.success) return res.status(401).json({ message: r.message });
 *   r.data.token, r.data.user, r.data.state
 */
export const exchange = (opts: SsoExchangeOptions): Promise<Result<SsoExchangeData>> => {
  const name = opts.name ?? config.serviceName;
  return request<SsoExchangeData>({
    method: "POST",
    path: "/main/v1/auth/client/sso/token",
    name: "sso token",
    data: {
      code: opts.code,
      ...(opts.codeVerifier ? { code_verifier: opts.codeVerifier } : {}),
      ...(name ? { name } : {})
    }
  });
};

export default { pkce, authorizeUrl, exchange, challengeOf };
