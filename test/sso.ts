// Offline unit check (сүлжээ шаардлагагүй):
//   npx ts-node test/sso.ts
import { strict as assert } from "assert";
import axios from "axios";
import { createHash } from "crypto";
import authMn, { config, setAuth, setHost, setServiceName, sso } from "../src";

const b64url = (b: Buffer) => b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

// pkce
const p = sso.pkce();
assert.equal(p.method, "S256");
assert.equal(p.codeVerifier.length, 64);
assert.match(p.codeVerifier, /^[A-Za-z0-9_-]{64}$/);
assert.match(p.codeChallenge, /^[A-Za-z0-9_-]{43}$/);
assert.equal(p.codeChallenge, b64url(createHash("sha256").update(p.codeVerifier).digest()));
assert.notEqual(sso.pkce().codeVerifier, p.codeVerifier);
// RFC 7636 Appendix B vector
assert.equal(
  sso.challengeOf("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
  "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
);

// authorizeUrl — prod default
setHost("prod");
const u = new URL(
  sso.authorizeUrl({ clientId: "cl_x", redirectUri: "https://a.mn/cb?x=1", codeChallenge: p.codeChallenge, state: "s t" })
);
assert.equal(u.origin + u.pathname, "https://auth.mn/sso");
assert.equal(u.searchParams.get("client_id"), "cl_x");
assert.equal(u.searchParams.get("redirect_uri"), "https://a.mn/cb?x=1");
assert.equal(u.searchParams.get("code_challenge"), p.codeChallenge);
assert.equal(u.searchParams.get("code_challenge_method"), "S256");
assert.equal(u.searchParams.get("state"), "s t");

// staging + base override + client_id fallback
setHost("staging");
setAuth({ client_id: "cl_default", client_secret: "sk_x" });
assert.ok(sso.authorizeUrl({ redirectUri: "https://a.mn/cb" }).startsWith("https://staging.auth.mn/sso?client_id=cl_default&"));
assert.ok(sso.authorizeUrl({ clientId: "c", redirectUri: "r", base: "http://localhost:5173/" }).startsWith("http://localhost:5173/sso?"));
assert.ok(!sso.authorizeUrl({ clientId: "c", redirectUri: "r" }).includes("code_challenge"));

// service name default
assert.equal(config.serviceName, "");
setAuth({ client_id: "a", client_secret: "b", name: " seller.mn " });
assert.equal(config.serviceName, "seller.mn");
setAuth({ client_id: "a", client_secret: "b" }); // name өгөөгүй → хэвээр
assert.equal(config.serviceName, "seller.mn");
setServiceName("admin.seller.mn");
assert.equal(config.serviceName, "admin.seller.mn");

// default export
assert.equal(authMn.sso, sso);
assert.equal(typeof authMn.setServiceName, "function");
assert.equal(typeof authMn.user.verify, "function");

// request body (axios mock)
const sent: { url: string; data: any }[] = [];
(axios as any).request = async (req: any) => {
  sent.push({ url: req.url, data: req.data });
  if (req.url.endsWith("/client/token"))
    return { status: 200, data: { success: true, message: "", data: {
      token_type: "Bearer", access_token: "at", expires_in: 3600, refresh_token: "rt",
      refresh_expires_in: 86400, client_id: "a", name: "A", permissions: ["*"] } } };
  if (req.url.endsWith("/user/verify") && req.data.token === "revoked")
    return { status: 401, data: { success: false, message: "Session хүчингүй", code: "401", data: null as any } };
  return { status: 200, data: { success: true, message: "ok", data: { echo: req.data, user: { user_id: 1 } } } };
};
const last = () => sent[sent.length - 1];

(async () => {
  await authMn.user.verify("t1");
  assert.deepEqual(last().data, { token: "t1", fresh: false, name: "admin.seller.mn" });
  await authMn.user.verify("t2", { fresh: true, name: "seller.mn" });
  assert.deepEqual(last().data, { token: "t2", fresh: true, name: "seller.mn" });
  setServiceName("");
  await authMn.user.verify("t3");
  assert.deepEqual(last().data, { token: "t3", fresh: false }); // хуучин body хэвээр

  const rv = await authMn.user.verify("revoked");
  assert.equal(rv.success, false);
  assert.equal(rv.status, 401);

  const r = await sso.exchange({ code: "c1", codeVerifier: p.codeVerifier, name: "x.mn" });
  assert.ok(last().url.endsWith("/main/v1/auth/client/sso/token"));
  assert.deepEqual(last().data, { code: "c1", code_verifier: p.codeVerifier, name: "x.mn" });
  assert.equal(r.success, true);
  await sso.exchange({ code: "c2" });
  assert.deepEqual(last().data, { code: "c2" });

  // middleware → name/fresh дамжина
  setServiceName("seller.mn");
  const req: any = { headers: { authorization: "Bearer mt" } };
  let nextCalled = false;
  await authMn.user.middleware({ name: "admin.seller.mn" })(req, { status: () => ({ json: (b: any) => b }) }, () => (nextCalled = true));
  assert.deepEqual(last().data, { token: "mt", fresh: false, name: "admin.seller.mn" });
  assert.ok(nextCalled);

  console.log("sso tests: OK");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
