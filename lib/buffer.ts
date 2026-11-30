import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";

const API_URL = "https://api.buffer.com";
const MAX_ATTEMPTS = 3;

export type ShareMode = "addToQueue" | "customScheduled" | "shareNext" | "shareNow";

export type AssetInput =
  | { image: { url: string; metadata: { altText: string } } }
  | { video: { url: string } };

export class BufferError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export type Channel = {
  id: string;
  name: string;
  service: string;
  displayName: string | null;
};

export type PostMetric = {
  name: string;
  type: string;
  unit: string;
  value: number;
  description: string;
};

export type PostAnalytics = {
  id: string;
  text: string;
  status: string;
  metricsUpdatedAt: string | null;
  metrics: PostMetric[] | null;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function gql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const key = process.env.BUFFER_API_KEY;
  if (!key) throw new BufferError("BUFFER_API_KEY is not set", 500);

  let lastError = new BufferError("Buffer request failed", 502);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    });

    if (res.status === 401) {
      throw new BufferError("Buffer API key is invalid or expired", 401);
    }

    if (res.status === 429 || res.status >= 500) {
      lastError = new BufferError(`Buffer returned ${res.status}`, res.status);
      const retryAfterSec = Number(res.headers.get("retry-after"));
      const waitMs = retryAfterSec > 0 ? retryAfterSec * 1000 : 500 * 2 ** attempt;
      if (attempt < MAX_ATTEMPTS - 1) await sleep(waitMs);
      continue;
    }

    const json = await res.json().catch(() => null);
    if (!res.ok || !json) {
      throw new BufferError(`Buffer HTTP ${res.status}`, 502);
    }
    if (Array.isArray(json.errors) && json.errors.length > 0) {
      const message = json.errors.map((e: { message: string }) => e.message).join("; ");
      throw new BufferError(message, 502);
    }
    return json.data as T;
  }

  throw lastError;
}

// Only the signed-in owner (ADMIN_EMAIL, verified) may call these routes.
export async function assertOwner() {
  const { userId } = await auth();
  if (!userId) throw new BufferError("Sign in required", 401);

  const user = await currentUser();
  const primary = user?.emailAddresses.find((e) => e.id === user.primaryEmailAddressId);
  const owner = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const allowed =
    owner !== "" &&
    primary?.verification?.status === "verified" &&
    primary.emailAddress.toLowerCase() === owner;

  if (!allowed) throw new BufferError("Forbidden", 403);
}

let cachedOrgId: string | null = null;

async function organizationId(): Promise<string> {
  if (cachedOrgId) return cachedOrgId;
  const data = await gql<{ account: { organizations: { id: string }[] } }>(
    `query { account { organizations { id } } }`
  );
  const id = data.account.organizations[0]?.id;
  if (!id) throw new BufferError("No Buffer organization found for this key", 404);
  cachedOrgId = id;
  return id;
}

export async function listChannels(): Promise<Channel[]> {
  const org = await organizationId();
  const data = await gql<{ channels: Channel[] }>(
    `query Channels($input: ChannelsInput!) {
      channels(input: $input) { id name service displayName }
    }`,
    { input: { organizationId: org, filter: null } }
  );
  return data.channels;
}

export type PublishInput = {
  channelId: string;
  text: string;
  mode?: ShareMode;
  dueAt?: string;
  assets?: AssetInput[];
  schedulingType?: "automatic" | "notification";
  metadata?: Record<string, unknown>;
};

export async function publishPost(input: PublishInput) {
  const data = await gql<{
    createPost: {
      __typename: string;
      post?: { id: string; text: string; status: string };
      message?: string;
    };
  }>(
    `mutation CreatePost($input: CreatePostInput!) {
      createPost(input: $input) {
        __typename
        ... on PostActionSuccess { post { id text status } }
        ... on InvalidInputError { message }
      }
    }`,
    {
      input: {
        channelId: input.channelId,
        text: input.text,
        mode: input.mode ?? "addToQueue",
        schedulingType: input.schedulingType ?? "automatic",
        dueAt: input.dueAt,
        assets: input.assets ?? [],
        metadata: input.metadata,
      },
    }
  );

  const result = data.createPost;
  if (result.__typename !== "PostActionSuccess" || !result.post) {
    if (result.message) throw new BufferError(result.message, 422);
    throw new BufferError(`Buffer rejected the post (${result.__typename})`, 422);
  }
  return result.post;
}

export async function getPostAnalytics(postId: string): Promise<PostAnalytics> {
  const data = await gql<{ post: PostAnalytics }>(
    `query PostAnalytics($input: PostInput!) {
      post(input: $input) {
        id text status metricsUpdatedAt
        metrics { name type unit value description }
      }
    }`,
    { input: { id: postId } }
  );
  return data.post;
}

export type BufferPostRow = {
  id: string;
  text: string;
  status: string;
  dueAt: string | null;
  sentAt: string | null;
  createdAt: string | null;
  channelService: string;
};

// Lists posts by status (for example "scheduled" = queued, "sent" = already published).
export async function listPosts(statuses: string[]): Promise<BufferPostRow[]> {
  const org = await organizationId();
  const statusList = statuses.join(", ");
  const data = await gql<{ posts: { edges: { node: BufferPostRow }[] } }>(
    `query Posts {
      posts(input: {organizationId: ${JSON.stringify(org)}, sort: [{field: dueAt, direction: desc}], filter: {status: [${statusList}]}}) {
        edges { node { id text status dueAt sentAt createdAt channelService } }
      }
    }`
  );
  return data.posts.edges.map((e) => e.node);
}

export function errorJson(e: unknown) {
  if (e instanceof BufferError) {
    return NextResponse.json({ error: e.message }, { status: e.status });
  }
  console.error(e);
  return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
}