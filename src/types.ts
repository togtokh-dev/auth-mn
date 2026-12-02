/* -----------------------------
 * Auth.mn API хариуны бүтэц
 * ----------------------------- */
export type ApiResponse<T> = {
  code: string;
  success: boolean;
  message: string;
  token?: string;
  data: T;
};

/** Lib-ийн бүх функц ийм бүтэцтэй буцна — хэзээ ч throw хийхгүй */
export type Result<T> = {
  success: boolean;
  message: string;
  data: T | null;
  /** HTTP status (сүлжээний алдаа бол 0) */
  status?: number;
};

/* -----------------------------
 * Client (project) token
 * ----------------------------- */
export type TokenData = {
  token_type: "Bearer";
  access_token: string;
  expires_in: number;
  refresh_token: string;
  refresh_expires_in: number;
  client_id: string;
  name: string;
  permissions: string[];
};

/** user.verify хариу */
export type VerifiedUser = {
  user: UserT;
  /** token-ийн дуусах хугацаа (unix sec) */
  exp: number | null;
  client: { client_id: string; name: string };
  /** true бол DB-ээс шинээр уншсан, false бол token-ийн payload */
  fresh?: boolean;
};

export type ClientInfo = {
  client_id: string;
  name: string;
  description?: string;
  domain?: string;
  logo?: string;
  owner_email?: string;
  permissions: string[];
  token_expires_in: string;
  refresh_expires_in: string;
  active: boolean;
  last_used_at?: string | null;
  createdAt?: string;
};

export type PermissionGroup = {
  key: string;
  label: string;
  permissions: { key: string; label: string; desc: string }[];
};

/* -----------------------------
 * User
 * ----------------------------- */
export const genders = ["MEN", "WOMEN"] as const;
export type Gender = (typeof genders)[number];

export interface UserEmailItem {
  email: string;
  verified: boolean;
  primary: boolean;
}
export interface UserPhoneItem {
  number: string;
  verified: boolean;
  primary: boolean;
}
export interface UserAuthProfiles {
  facebook_id?: string | null;
  google_id?: string | null;
  steam_id?: string | null;
  apple_id?: string | null;
  twitter_id?: string | null;
  monpay_id?: string | null;
  toki_id?: string | null;
  social_id?: string | null;
  hipay_id?: string | null;
  digi_id?: string | null;
  happy_pay_id?: string | null;
  most_id?: string | null;
}
export interface UserPreferences {
  language: string;
  notifications: boolean;
}
export interface UserStatus {
  is_active: boolean;
  is_banned: boolean;
  verified: boolean;
}
export interface UserVerifyInfo {
  first_name: string;
  last_name: string;
  born_date: string | Date | null;
  national_id: string;
}
export interface UserAppItem {
  app_name: string;
  app_id: string;
  device_id: string;
}
export interface UserWalletItem {
  key_id: string;
  wallet_id: string;
  wallet_key: string;
  wallet_type: string;
  wallet_name: string;
  role: string[];
}

export type UserT = {
  user_id: number;
  user_name: string;
  nick_name: string;
  exp: number;
  primary_email?: string | null;
  primary_phone?: string | null;
  emails: UserEmailItem[];
  phone_numbers: UserPhoneItem[];
  auth_profiles: UserAuthProfiles;
  profile_image_url: string;
  date_of_birth: string | Date | null;
  gender?: Gender;
  sign_up_date: string | Date | null;
  last_login: string | Date | null;
  wallets?: UserWalletItem[];
  preferences?: UserPreferences;
  status?: UserStatus;
  verify_info?: UserVerifyInfo;
  dynamic_info?: Record<string, any>;
  apps?: UserAppItem[];
};

/* -----------------------------
 * User list
 * ----------------------------- */
export type UserListFilter = {
  /** user_id жагсаалт (max 1000) */
  user_ids?: (number | string)[];
  /** Таны апп-д бүртгүүлсэн хэрэглэгчид (apps.app_name) */
  app_name?: string;
  phone_number?: string;
  email?: string;
  /** нэр (хэсэгчилсэн) */
  name?: string;
  /** нэр / nick / имэйл / утас дээр ерөнхий хайлт */
  q?: string;
  gender?: Gender;
  /** энэ хугацаанаас хойш нэвтэрсэн (ISO) */
  last_login_after?: string | Date;
  page?: number;
  /** max 500, default 100 */
  limit?: number;
  /** lite: зөвхөн user_id, нэр, утас, имэйл, зураг, last_login (хурдан) */
  fields?: "full" | "lite";
};

export type UserLite = Pick<
  UserT,
  "user_id" | "user_name" | "nick_name" | "primary_phone" | "primary_email" | "profile_image_url" | "last_login"
>;

export type PageResult<T> = { list: T[]; total: number; page: number; limit: number };

/* -----------------------------
 * EXP
 * ----------------------------- */
export type ExpLog = {
  _id: string;
  user_id: number;
  key_id: string;
  key_name: string;
  /** Нэмсэн exp */
  exp: number;
  /** Нэмсний дараах хэрэглэгчийн нийт exp */
  exp_total: number;
  desc: string;
  ref?: string;
  createdAt?: string;
};

export type ExpAddResult = ExpLog & {
  /** true бол ижил ref-ээр өмнө нь нэмэгдсэн — давхар нэмээгүй */
  duplicate: boolean;
};

/* -----------------------------
 * Notification
 * ----------------------------- */
export type PushNotiT = {
  user_id: number;
  target_app: string;
  body: {
    title: string;
    body: string;
    icon?: string;
    image?: string;
    button?: { title: string; url: string } | null;
    data?: Record<string, string>;
  };
};

export type SmsT = { text: string; to: string; from: string };

export type MailT = {
  type: "notification" | "otp" | "custom";
  form?: { name?: string; email?: string };
  to: string[];
  subject: string;
  body: {
    name: string;
    title?: string;
    desc?: string;
    otp?: string | number;
    button?: { text: string; url: string | null };
    footer_text?: string;
  };
};

/* -----------------------------
 * Socket
 * ----------------------------- */
export type ToastT = { user_id: number; type?: "info" | "warning"; text: string };

export type StatusT = {
  user_id: number;
  id: string;
  type?: "Loading" | "Success" | "Failure";
  title?: string;
  amount?: number | string;
  desc?: string;
  footer?: {
    text: string;
    buttons: { text: string; fun: "href" | "close" | "exit"; href?: string | null }[];
  };
  show?: boolean;
  expired_date?: Date | string;
  start_date?: Date | string;
};

export type OrderStatusT = { user_id: number; order_id: string; [k: string]: any };

export type EmitT = { user_id: number; emit_name: string; data: any };

/* -----------------------------
 * Wallet
 * ----------------------------- */

/** GET /main/v1/wallet/balance — хэтэвч тус бүрийн үлдэгдэл */
export type WalletBalanceItem = {
  key_id: string;
  name: string;
  wallet_id: string;
  balance: number;
  status: string;
  wallet_type: string;
};

/** GET /main/v1/wallet/list — апп-уудын хэтэвчний загварууд */
export type WalletTemplate = {
  key_id: string;
  wallet_type: string;
  wallet_name: string;
  role: string[];
};

/** GET /main/v1/wallet/logs — гүйлгээний лог (wallet service-ээс sync хийгдсэн) */
export type WalletLogItem = {
  _id?: string;
  group_id?: string;
  payment_id?: string;
  description?: string;
  /** P2P | M2P | M2M | P2M | T2M | T2P | P2T | M2T */
  type?: string;
  /** NORMAL | FEE | REFUND */
  tra_type?: string;
  source?: string;
  receiver?: string;
  wallet_id?: string;
  amount?: number;
  createdAt?: string | Date;
  [k: string]: unknown;
};

/* -----------------------------
 * Банкны данс (ДАН-аар баталгаажуулж холбосон)
 * ----------------------------- */
export type UserBankAccount = {
  _id: string;
  /** Khan refNo (ж: "003" Хаан, "203" Голомт) */
  bank_code: string;
  bank_name: string;
  /** Дансны дугаар (IBAN-гүй) */
  account: string;
  iban: string;
  currency?: string;
  /** Банкнаас ирсэн дансны эзний нэр */
  holder_name: string;
  /** ДАН-ы нэртэй таарц, 0–100 */
  match: number;
  primary: boolean;
  label?: string;
  verified_at?: string | Date | null;
  createdAt?: string | Date;
};

/* -----------------------------
 * SSO (нэг удаагийн code + PKCE)
 * ----------------------------- */
export type SsoPkce = {
  /** 64 тэмдэгт base64url — session/cookie-доо хадгалж, exchange-д өгнө */
  codeVerifier: string;
  /** base64url(sha256(codeVerifier)) — authorizeUrl-д өгнө */
  codeChallenge: string;
  method: "S256";
};

export type SsoAuthorizeUrlOptions = {
  /** default: setAuth-ийн client_id */
  clientId?: string;
  /** Admin panel дээр client-д бүртгэгдсэн redirect_uri (яг таарах ёстой) */
  redirectUri: string;
  /** pkce().codeChallenge (S256) */
  codeChallenge?: string;
  /** CSRF хамгаалалт — callback дээр буцаж ирнэ */
  state?: string;
  /** Auth.mn frontend хаяг — default https://auth.mn (setHost("staging") бол https://staging.auth.mn) */
  base?: string;
};

export type SsoExchangeOptions = {
  /** Callback-д ирсэн нэг удаагийн code (60 сек) */
  code: string;
  /** PKCE ашигласан бол заавал */
  codeVerifier?: string;
  /** Service-ийн нэр ("Нэвтэрсэн газрууд"-д харагдана). default: setAuth/setServiceName */
  name?: string;
};

/** POST /auth/client/sso/token хариу */
export type SsoExchangeData = {
  /** Хэрэглэгчийн Auth.mn token (user.verify-д өгч болно) */
  token: string;
  user: UserT;
  state: string | null;
  /** Code хэрхэн олгогдсон: "redirect" (auth.mn/sso) эсвэл "qr" */
  via: "qr" | "redirect" | string;
};

export type VerifyOptions = {
  /** true → DB-ээс хамгийн сүүлийн мэдээлэл (default: token-ийн payload) */
  fresh?: boolean;
  /** Service-ийн өөрийн нэр (ж: "seller.mn", "admin.seller.mn") — "Нэвтэрсэн газрууд"-д харагдана. default: setAuth/setServiceName */
  name?: string;
};
