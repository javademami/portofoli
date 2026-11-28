import { createSign } from "node:crypto";

type ServiceAccount = { client_email: string; private_key: string };
type Metric = { name: string };
type Dimension = { name: string };

export type ReportRequest = {
  dimensions?: Dimension[];
  metrics: Metric[];
  dateRanges: { startDate: string; endDate: string }[];
  orderBys?: unknown[];
  limit?: number;
};

export type ReportRow = {
  dimensionValues?: { value: string }[];
  metricValues?: { value: string }[];
};

export type ReportResponse = { rows?: ReportRow[] };

let cachedToken: { token: string; exp: number } | null = null;

function getServiceAccount(): ServiceAccount {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not set");
  return JSON.parse(raw) as ServiceAccount;
}

async function getAccessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.exp - 60 > now) return cachedToken.token;

  const sa = getServiceAccount();
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claims = Buffer.from(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/analytics.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  ).toString("base64url");

  const unsigned = `${header}.${claims}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  const signature = signer.sign(sa.private_key).toString("base64url");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
    cache: "no-store",
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Google token error: ${data.error_description ?? data.error}`);

  cachedToken = { token: data.access_token as string, exp: now + Number(data.expires_in) };
  return cachedToken.token;
}

export async function runReport(body: ReportRequest): Promise<ReportResponse> {
  const propertyId = process.env.GA4_PROPERTY_ID;
  if (!propertyId) throw new Error("GA4_PROPERTY_ID is not set");

  const token = await getAccessToken();
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    },
  );
  const data = await res.json();
  if (!res.ok) throw new Error(`GA4 error: ${data.error?.message ?? res.status}`);
  return data as ReportResponse;
}

// Turns a report into plain objects: { [dimensionOrMetric]: value }
export function toObjects(report: ReportResponse, dims: string[], mets: string[]) {
  return (report.rows ?? []).map((row) => {
    const out: Record<string, string | number> = {};
    dims.forEach((d, i) => (out[d] = row.dimensionValues?.[i]?.value ?? ""));
    mets.forEach((m, i) => (out[m] = Number(row.metricValues?.[i]?.value ?? 0)));
    return out;
  });
}