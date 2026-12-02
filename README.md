# auth-mn

**Auth.mn** — таны апп-уудын нэгдсэн хэрэглэгчийн систем. Хэрэглэгч бүртгүүлэх, нэвтрэх
(утас / имэйл OTP, Google, Facebook, Steam, QR), профайл, төхөөрөмж, мэдэгдлийг Auth.mn
хариуцна; таны апп зөвхөн **хэрэглэгчийн token**-ийг хүлээж аваад Auth.mn-ээс мэдээллийг нь
асууна.

Энэ сан нь таны **backend (Node.js)** дээр ажиллана:

| Та юу хийх вэ | Сангийн функц | Шаардлагатай эрх |
|---|---|---|
| Frontend-ээс ирсэн хэрэглэгчийн token шалгаж мэдээллийг авах | `user.verify(token)` / `user.middleware()` | `user.verify` |
| SSO: auth.mn/sso → callback-ийн нэг удаагийн code-ийг token болгох (PKCE) | `sso.pkce()` / `sso.authorizeUrl()` / `sso.exchange()` | `user.verify` |
| user_id / утас / имэйлээр нэг хэрэглэгч авах | `user.find({...})` | `user.read` |
| Олон хэрэглэгч (өөрийн апп-ийн хэрэглэгчид, ID жагсаалт, хайлт) | `user.list({...})` / `user.listAll({...})` | `user.read` |
| Push мэдэгдэл, SMS, имэйл илгээх | `notification.push / sms / mail` | `notification.*` |
| Хэрэглэгчийн нээлттэй апп дээр realtime toast / төлөв харуулах | `socket.toast / status / orderStatus / emit` | `socket.*` |

Frontend дээр нэвтрэх товч, QR нэвтрэлт хэрэгтэй бол **[auth-mn-react](https://www.npmjs.com/package/auth-mn-react)** санг хэрэглэнэ.

```bash
npm i auth-mn
```

---

## 1. Client бүртгүүлэх

Auth.mn **admin panel → Апп-ууд (Client)** дээр апп-аа бүртгэхэд `client_id` (`cl_…`) болон
`client_secret` (`sk_…`) олгоно. Secret **нэг л удаа** харагдана — `.env`-дээ хадгална.
Тухайн апп ямар API дуудаж болохыг (эрхүүдийг) admin тэндээ сонгоно; эрхгүй API дуудвал
`403` + ямар эрх дутууг хэлсэн message ирнэ.

```env
AUTH_MN_CLIENT_ID=cl_xxxxxxxxxxxxxxxx
AUTH_MN_CLIENT_SECRET=sk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

## 2. Тохиргоо

```ts
import authMn, { setAuth, setHost } from "auth-mn";

setHost("prod"); // "staging" эсвэл setHost({ MAIN: "https://api.auth.mn" })
setAuth({
  client_id: process.env.AUTH_MN_CLIENT_ID!,
  client_secret: process.env.AUTH_MN_CLIENT_SECRET!,
  name: "seller.mn" // optional — service-ийн нэр (доорх `name`-ийг үз)
});
// эсвэл тусад нь: setServiceName("admin.seller.mn");
```

Үүний дараа юу ч хийх шаардлагагүй: сан `client_id + secret`-ээр access token (1 цаг) болон
refresh token (30 хоног) авч, хугацаа дуусахаас өмнө өөрөө сунгана. 401 ирвэл token-оо
сэргээж нэг удаа дахин оролдоно. **Бүх функц `{ success, message, data, status }` буцна, throw хийхгүй.**

## 3. Хэрэглэгч нэвтрүүлэх (гол урсгал)

```
[Frontend]  auth-mn-react → Auth.mn дээр нэвтэрнэ → таны сайт руу ?authToken=... буцна
                 (эсвэл QR / OTP-оор token авна)
      │  Authorization: Bearer <authToken>
      ▼
[Таны backend]  authMn.user.verify(authToken)  ──►  Auth.mn (client token + user.verify эрх)
      │                                               token-ийг задалж, хэрэглэгчийн
      ▼                                               мэдээллийг буцаана
   өөрийн session / JWT үүсгэнэ, хэрэглэгчийг DB-дээ user_id-аар холбоно
```

### 3.1 Нэвтрэх endpoint

```ts
app.post("/api/auth/callback", async (req, res) => {
  const v = await authMn.user.verify(req.body.authToken);
  if (!v.success) return res.status(401).json({ message: v.message });

  const u = v.data.user; // user_id, user_name, primary_phone, primary_email, profile_image_url, ...
  // 1) өөрийн DB-д user_id-аар хайж байхгүй бол үүсгэнэ
  // 2) өөрийн session / JWT үүсгэж cookie-д хадгална
  res.json({ success: true, user: u });
});
```

`v.data`:

```ts
{
  user: UserT;                        // доорх бүтэц
  exp: number | null;                 // хэрэглэгчийн token дуусах хугацаа (unix sec)
  client: { client_id, name }         // ямар client-ээр шалгасан
}
```

Шалгалт бүр хэрэглэгчийн **нэвтрэлтийн түүхэнд** "`<таны домэйн>`-д дамжуулсан" гэж бүртгэгдэнэ —
хэрэглэгч Auth.mn дээрээ аль апп-д хэзээ нэвтэрснээ харна.

`user.verify` default-оор token-ийн payload-аас шууд буцаадаг (Auth.mn DB руу хандахгүй, хурдан;
мэдээлэл token-ийн хугацаа дуустал хуучирч болно). Төлбөр, данс зэрэг чухал үйлдэлд
`authMn.user.verify(token, { fresh: true })` — DB-ээс хамгийн сүүлийн мэдээлэл.

**`name`** — нэг client-ийг хэд хэдэн хэсэг хуваалцдаг бол (ж: `seller.mn` ба `admin.seller.mn`)
хэрэглэгчийн "Нэвтэрсэн газрууд" жагсаалтад аль хэсэгт нэвтэрснийг ялгаж харуулна (≤100 тэмдэгт):

```ts
await authMn.user.verify(token, { name: "admin.seller.mn" }); // дуудлага бүрт (давуу)
setServiceName("seller.mn");                                  // эсвэл global default (setAuth({ ..., name }))
```

Хэрэглэгч гарсан, session-ээ хүчингүй болгосон эсвэл хугацаа дууссан бол `verify`
`{ success: false, status: 401 }` буцна — өөрийн session-оо мөн цэвэрлэнэ үү.

### 3.2 Route хамгаалах middleware

Хэрэглэгчийн token-ийг хүсэлт бүрт шалгах бол:

```ts
// Authorization: Bearer <token>  (эсвэл ?authToken= / body.authToken)
app.get("/api/me", authMn.user.middleware(), (req, res) => {
  res.json(req.authMnUser); // UserT
});

app.get("/api/feed", authMn.user.middleware({ required: false }), (req, res) => {
  // нэвтрээгүй бол req.authMnUser === null, алдаа өгөхгүй
});

app.use("/admin/api", authMn.user.middleware({ name: "admin.seller.mn" })); // verify-д name дамжуулна
```

> Хүсэлт бүрт Auth.mn руу нэг дуудлага хийдэг тул ачаалал ихтэй бол 3.1-ийн адил нэвтрэх үед нэг удаа
> шалгаад өөрийн session/JWT ашиглахыг зөвлөнө.

### 3.3 Хэрэглэгч хайх

```ts
const r = await authMn.user.find({ user_id: 5742248 });   // эсвэл { phone_number: "99112233" } / { email }
if (r.success) console.log(r.data.user_name);
```

### 3.4 Олон хэрэглэгч (жагсаалт)

```ts
// Таны апп-д бүртгүүлсэн бүх хэрэглэгч — campaign, push илгээхэд
const r = await authMn.user.list({ app_name: "CHARGEX", fields: "lite", page: 1, limit: 500 });
// r.data = { list: UserLite[], total, page, limit }

const all = await authMn.user.listAll({ app_name: "CHARGEX", fields: "lite" }); // бүх хуудсыг нэгтгэнэ
await authMn.user.list({ user_ids: [5742248, 5742249] });
await authMn.user.list({ q: "9911", last_login_after: "2026-01-01" });
```

Шүүлтүүр: `user_ids | app_name | phone_number | email | name | q | gender | last_login_after | page | limit (≤500) | fields ("full" | "lite")`.

### 3.5 SSO (one-time code)

Хэрэглэгчийг `auth.mn/sso` руу илгээж, буцаж ирсэн **нэг удаагийн `code`**-ийг (60 сек) backend
дээрээ хэрэглэгчийн token болгож солино. `redirect_uri` нь admin panel дээр client-д бүртгэгдсэнтэй
**яг таарах** ёстой. PKCE (S256) ашиглахыг зөвлөнө.

```ts
import authMn from "auth-mn";

// 1) Нэвтрэх товч → redirect
app.get("/login", (req, res) => {
  const { codeVerifier, codeChallenge } = authMn.sso.pkce(); // { codeVerifier, codeChallenge, method: "S256" }
  const state = crypto.randomUUID();
  req.session.sso = { codeVerifier, state };
  res.redirect(
    authMn.sso.authorizeUrl({
      clientId: process.env.AUTH_MN_CLIENT_ID!, // default: setAuth-ийн client_id
      redirectUri: "https://seller.mn/auth/callback",
      codeChallenge,
      state
    })
  ); // → https://auth.mn/sso?client_id=…&redirect_uri=…&code_challenge=…&code_challenge_method=S256&state=…
     //   (setHost("staging") бол https://staging.auth.mn, эсвэл { base: "https://..." })
});

// 2) Callback
app.get("/auth/callback", async (req, res) => {
  const { codeVerifier, state } = req.session.sso || {};
  if (!state || req.query.state !== state) return res.status(400).send("state таарахгүй");
  const r = await authMn.sso.exchange({ code: String(req.query.code), codeVerifier, name: "seller.mn" });
  if (!r.success) return res.status(401).json({ message: r.message });
  // r.data → { token, user: UserT, state, via: "redirect" | "qr" }
  // өөрийн session / JWT үүсгэнэ; дараа нь user.verify(r.data.token)-оор шалгаж болно
});
```

Шууд HTTP: `POST /main/v1/auth/client/sso/token` (client Bearer, `user.verify` эрх),
body `{ code, code_verifier?, name? }`.

### UserT

```ts
{
  user_id: number;              // Auth.mn-ийн тогтмол ID — өөрийн DB-д үүгээр холбоно
  user_name: string;
  nick_name: string;
  primary_phone: string | null;
  primary_email: string | null;
  emails: { email, verified, primary }[];
  phone_numbers: { number, verified, primary }[];
  profile_image_url: string;
  gender?: "MEN" | "WOMEN";
  date_of_birth: Date | null;
  auth_profiles: { google_id, facebook_id, steam_id, ... };
  sign_up_date, last_login, ...
}
```

## 4. Мэдэгдэл

```ts
await authMn.notification.push({
  user_id: 5742248,
  target_app: "MY-APP",
  body: { title: "Захиалга", body: "Захиалга #123 батлагдлаа", button: { title: "Харах", url: "https://..." } }
});                                                                             // notification.push
await authMn.notification.sms({ to: "99112233", from: "MYAPP", text: "Код: 1234" }); // notification.sms
await authMn.notification.mail({
  type: "notification", to: ["a@b.mn"], subject: "Сайн уу",
  body: { name: "Бат", title: "Тавтай морил", desc: "..." }
});                                                                             // notification.mail
```

## 5. Socket (realtime)

Хэрэглэгч Auth.mn-тэй холбогдсон аль нэг апп-аа нээлттэй байхад:

```ts
await authMn.socket.toast({ user_id, type: "info", text: "Төлбөр амжилттай" });          // socket.toast
await authMn.socket.status({ user_id, id: "order-123", type: "Loading", title: "Боловсруулж байна" }); // socket.status
await authMn.socket.status({ user_id, id: "order-123", type: "Success", title: "Амжилттай", amount: 15000 });
await authMn.socket.orderStatus({ user_id, order_id: "order-123" });                      // socket.status
await authMn.socket.emit([{ user_id, emit_name: "my-event", data: { any: 1 } }]);        // socket.emit
```

## 6. EXP нэмэх (Seller Panda г.м.)

Хэрэглэгчид exp олгох. client_id/secret-ээс **тусдаа EXP түлхүүр** хэрэгтэй — Admin panel →
**EXP түлхүүр** дээр нэр (ж: `Seller Panda`) + нэг дуудлагад олгох exp-ийг admin тохируулж
үүсгэнэ (`exp_…`, нэг удаа харагдана). Хэдэн exp нэмэгдэх нь түлхүүр дээр тогтсон — дуудагч
тал өөрчилж чадахгүй.

```ts
import authMn, { setExpKey } from "auth-mn";

setExpKey(process.env.AUTH_MN_EXP_KEY); // exp_…

// user_id-ээр
const r = await authMn.exp.add({
  user_id: 8636569,
  desc: "Худалдан авалт #1234",
  ref: "order-1234" // optional — ижил ref-ээр дахин дуудахад давхар нэмэхгүй
});
// r.data → { user_id, exp: 10, exp_total: 1250, desc, ref, duplicate: false, ... }

// эсвэл frontend-ээс ирсэн хэрэглэгчийн token-оор
await authMn.exp.add({ token: userToken, desc: "Өдөр тутмын нэвтрэлт" });

// тухайн түлхүүрээр нэмсэн лог
const logs = await authMn.exp.logs({ user_id: 8636569, page: 1, limit: 20 });
```

Шууд HTTP: `POST https://api.auth.mn/main/v1/auth/exp/add` — `Authorization: Bearer exp_…`
(эсвэл `x-exp-key: exp_…`), body `{ user_id | token, desc, ref? }`.

## 7. Client өөрийн мэдээлэл

```ts
import { config } from "auth-mn";
await authMn.auth.getToken();   // хүчинтэй access token (шаардлагатай бол refresh / login хийгээд)
config.token;                   // одоогийн access token — гараар Authorization: Bearer үүсгэхэд

await authMn.auth.me();                      // { client_id, name, permissions, ... }
authMn.auth.hasPermission("notification.sms"); // сүүлийн token-оос
await authMn.auth.permissions();             // Auth.mn-ийн бүх боломжит эрх
await authMn.auth.revoke();                  // refresh token-оо хүчингүй болгоод cache цэвэрлэнэ
```

## Алдаа

| status | Шалтгаан |
|---|---|
| 401 | client_id/secret буруу, client идэвхгүй, хэрэглэгчийн token / session хүчингүй (гарсан, revoke, хугацаа дууссан), эсвэл SSO code буруу / ашиглагдсан |
| 403 | Энэ API-д шаардлагатай эрх client-д олгогдоогүй — admin panel дээр нэмнэ |
| 0 | Сүлжээний алдаа (`message`-д шалтгаан) |

## 0.x → 1.0 шилжилт

- `config.auth.username / password`, `auth.TOKEN({username,password})` → `setAuth({ client_id, client_secret })`.
  Хуучин client бүртгэлүүд admin panel дээр **Secret шинэчлэх** дарж secret авна.
- `find.USER / MERCHANT / ADMIN / CLIENT / CRM` **хасагдсан** — хэрэглэгчийн мэдээлэл `user.verify` / `user.find`-ээр.
- `notification.SinglePushNoti / SMS / MAIL`, `socket.ShowToast / ShowStatus / ShowOrderStatus / EMIT` хэвээр ажиллана (alias).
- `notification._3RD.*` хасагдсан.
