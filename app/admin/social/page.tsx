"use client";

import { useEffect, useState } from "react";

type Channel = { id: string; name: string; service: string; displayName: string | null };
type Metric = { name: string; type: string; unit: string; value: number; description: string };
type Analytics = {
  id: string;
  text: string;
  status: string;
  metricsUpdatedAt: string | null;
  metrics: Metric[] | null;
};
type SendResult = { label: string; ok: boolean; message: string; postId?: string };
type QueuePost = {
  id: string;
  text: string;
  status: string;
  dueAt: string | null;
  sentAt: string | null;
  createdAt: string | null;
  channelService: string;
};

const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—";

const STATUS_STYLE: Record<string, string> = {
  scheduled: "border-amber-400/50 bg-amber-400/15 text-amber-300",
  sent: "border-emerald-400/50 bg-emerald-400/15 text-emerald-300",
};
const STATUS_LABEL: Record<string, string> = { scheduled: "Scheduled", sent: "Sent" };

// Network badge: brand color, short mark and name. Unknown networks fall back to their id.
const SERVICE_META: Record<string, { name: string; mark: string; color: string }> = {
  facebook: { name: "Facebook", mark: "f", color: "bg-[#1877F2]" },
  instagram: { name: "Instagram", mark: "IG", color: "bg-gradient-to-br from-[#F58529] via-[#DD2A7B] to-[#8134AF]" },
  linkedin: { name: "LinkedIn", mark: "in", color: "bg-[#0A66C2]" },
  twitter: { name: "X", mark: "X", color: "bg-zinc-900 border border-white/25" },
  x: { name: "X", mark: "X", color: "bg-zinc-900 border border-white/25" },
  threads: { name: "Threads", mark: "@", color: "bg-zinc-800 border border-white/25" },
  tiktok: { name: "TikTok", mark: "TT", color: "bg-zinc-900 border border-white/25" },
  pinterest: { name: "Pinterest", mark: "P", color: "bg-[#E60023]" },
  youtube: { name: "YouTube", mark: "▶", color: "bg-[#FF0000]" },
  bluesky: { name: "Bluesky", mark: "B", color: "bg-[#0085FF]" },
  mastodon: { name: "Mastodon", mark: "M", color: "bg-[#6364FF]" },
};

function ServiceBadge({ service }: { service: string }) {
  const meta = SERVICE_META[service.toLowerCase()] ?? { name: service, mark: service.charAt(0).toUpperCase(), color: "bg-zinc-700" };
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium text-white/80">
      <span className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[10px] font-bold text-white ${meta.color}`}>
        {meta.mark}
      </span>
      {meta.name}
    </span>
  );
}

function PostRow({ p }: { p: QueuePost }) {
  const isSent = p.status === "sent";
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#11141c] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1">
        <div className="mb-2">
          <ServiceBadge service={p.channelService} />
        </div>
        <p className="line-clamp-2 text-sm text-white/90">{p.text || "(no text)"}</p>
        <p className="mt-1 text-xs text-white/50">
          {isSent ? "Sent on" : "Goes out on"} {fmtDate(isSent ? (p.sentAt ?? p.dueAt) : (p.dueAt ?? p.createdAt))}
        </p>
      </div>
      <span
        className={`inline-flex w-fit shrink-0 items-center rounded-full border px-3 py-1 text-xs font-semibold ${
          STATUS_STYLE[p.status] ?? "border-white/20 text-white/60"
        }`}
      >
        {STATUS_LABEL[p.status] ?? p.status}
      </span>
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-white/10 bg-[#11141c] px-3 py-2 text-sm text-white outline-none focus:border-amber-400/60";
const cardClass = "space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-6";
const btnClass =
  "rounded-full bg-amber-400 px-5 py-2 text-sm font-medium text-black transition duration-200 hover:bg-amber-300 disabled:opacity-50";
const labelClass = "text-xs uppercase tracking-wider text-white/40";

export default function SocialPage() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [channelsError, setChannelsError] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [mode, setMode] = useState("addToQueue");
  const [dueAt, setDueAt] = useState("");

  const [images, setImages] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [videoUrl, setVideoUrl] = useState("");
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const [sending, setSending] = useState(false);
  const [results, setResults] = useState<SendResult[]>([]);

  const [postId, setPostId] = useState("");
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [analyticsError, setAnalyticsError] = useState("");
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [queue, setQueue] = useState<QueuePost[]>([]);
  const [queueError, setQueueError] = useState("");
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [filter, setFilter] = useState<"all" | "scheduled" | "sent">("all");

  const loadQueue = async () => {
    setLoadingQueue(true);
    setQueueError("");
    const res = await fetch("/api/buffer/posts");
    const data = await res.json().catch(() => ({}));
    if (res.ok) setQueue(data.posts ?? []);
    else setQueueError(data.error ?? `HTTP ${res.status}`);
    setLoadingQueue(false);
  };

  useEffect(() => {
    loadQueue();
  }, []);

  // Scheduled posts first (soonest at the top), then sent posts (most recent first).
  const visibleQueue = queue
    .filter((p) => filter === "all" || p.status === filter)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "scheduled" ? -1 : 1;
      const da = new Date(a.dueAt ?? a.createdAt ?? 0).getTime();
      const db = new Date(b.dueAt ?? b.createdAt ?? 0).getTime();
      return a.status === "scheduled" ? da - db : db - da;
    });

  useEffect(() => {
    fetch("/api/buffer/channels")
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error ?? `HTTP ${r.status}`);
        setChannels(d.channels);
      })
      .catch((e) => setChannelsError(String(e.message ?? e)));
  }, []);

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const onImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingImages(true);
    setUploadError("");
    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/cover", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.url) {
        setImages((prev) => [...prev, d.url as string]);
      } else {
        setUploadError(d.error ?? `Image upload failed (${res.status})`);
      }
    }
    setUploadingImages(false);
  };

  const onVideo = async (file: File | undefined) => {
    if (!file) return;
    setUploadingVideo(true);
    setUploadError("");
    try {
      const res = await fetch("/api/buffer/video-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? `HTTP ${res.status}`);

      const put = await fetch(d.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!put.ok) throw new Error(`Video upload failed (${put.status})`);

      setVideoUrl(d.publicUrl as string);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Video upload failed");
    }
    setUploadingVideo(false);
  };

  const send = async () => {
    if (mode === "customScheduled" && !dueAt) {
      setResults([{ label: "", ok: false, message: "Pick a date and time." }]);
      return;
    }
    setSending(true);
    setResults([]);

    const out: SendResult[] = [];
    for (const ch of channels.filter((c) => selected.includes(c.id))) {
      const label = `${ch.service} · ${ch.displayName || ch.name}`;
      const body: Record<string, unknown> = { channelId: ch.id, text, mode };
      if (mode === "customScheduled") body.dueAt = new Date(dueAt).toISOString();
      if (ch.service === "instagram") body.metadata = { instagram: { type: videoUrl ? "reel" : "post", shouldShareToFeed: true } };
      if (images.length > 0) body.images = images;
      if (videoUrl) body.videoUrl = videoUrl;

      const res = await fetch("/api/buffer/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        out.push({ label, ok: true, message: data.post.status, postId: data.post.id });
      } else {
        out.push({ label, ok: false, message: `Error ${res.status}: ${data.error ?? "unknown"}` });
      }
      setResults([...out]);
    }
    setSending(false);
  };

  const loadAnalytics = async () => {
    setLoadingAnalytics(true);
    setAnalyticsError("");
    setAnalytics(null);

    const res = await fetch(`/api/buffer/analytics?postId=${encodeURIComponent(postId.trim())}`);
    const data = await res.json().catch(() => ({}));

    if (res.ok) setAnalytics(data.post);
    else setAnalyticsError(data.error ?? `HTTP ${res.status}`);
    setLoadingAnalytics(false);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8 p-6 text-white">
      <h1 className="text-2xl font-bold">Social (Buffer)</h1>

      <section className={cardClass}>
        <h2 className="font-semibold">New post</h2>

        <div className="space-y-2">
          <p className={labelClass}>Channels</p>
          {channelsError && <p className="text-sm text-red-400">{channelsError}</p>}
          {channels.map((c) => (
            <label
              key={c.id}
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-white/10 bg-[#11141c] px-3 py-2 text-sm transition duration-200 hover:border-amber-400/40"
            >
              <input
                type="checkbox"
                checked={selected.includes(c.id)}
                onChange={() => toggle(c.id)}
                className="h-4 w-4 accent-amber-400"
              />
              <span>
                {c.service} · {c.displayName || c.name}
              </span>
            </label>
          ))}
        </div>

        <div className="space-y-2">
          <textarea
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Post text. Sent to every selected channel. Plain text only: paste links and #hashtags directly."
            className={inputClass}
          />
          <p className="text-right text-xs text-white/40">{text.length} characters</p>
        </div>

        <div className="space-y-3">
          <p className={labelClass}>Images (up to 10, not with a video)</p>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            disabled={uploadingImages || uploadingVideo || videoUrl !== ""}
            onChange={(e) => onImages(e.target.files)}
            className="text-sm text-white/70"
          />
          {uploadingImages && <p className="text-sm text-white/50">Uploading images…</p>}
          {images.length > 0 && (
            <div className="grid grid-cols-4 gap-2">
              {images.map((src, i) => (
                <div key={src} className="relative overflow-hidden rounded-lg border border-white/10">
                  <img src={src} alt="" className="aspect-square w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                    className="absolute right-1 top-1 rounded-full bg-black/70 px-2 text-xs text-white"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          <p className={labelClass}>Video (MP4 or MOV, not with images)</p>
          <input
            type="file"
            accept="video/mp4,video/quicktime"
            disabled={uploadingVideo || uploadingImages || images.length > 0}
            onChange={(e) => onVideo(e.target.files?.[0])}
            className="text-sm text-white/70"
          />
          {uploadingVideo && <p className="text-sm text-white/50">Uploading video…</p>}
          {videoUrl && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#11141c] px-3 py-2 text-xs text-white/60">
              <span className="truncate">{videoUrl}</span>
              <button type="button" onClick={() => setVideoUrl("")} className="shrink-0 text-red-400">
                Remove
              </button>
            </div>
          )}

          {uploadError && <p className="text-sm text-red-400">{uploadError}</p>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <select value={mode} onChange={(e) => setMode(e.target.value)} className={inputClass}>
            <option value="addToQueue">Add to queue</option>
            <option value="shareNow">Share now</option>
            <option value="customScheduled">Custom schedule</option>
          </select>
          {mode === "customScheduled" && (
            <input
              type="datetime-local"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
              className={inputClass}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={send}
            disabled={sending || selected.length === 0 || !text.trim()}
            className={btnClass}
          >
            {sending ? "Sending…" : `Send to ${selected.length} channel${selected.length === 1 ? "" : "s"}`}
          </button>
        </div>

        {results.length > 0 && (
          <ul className="space-y-2 text-sm">
            {results.map((r, i) => (
              <li
                key={i}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#11141c] px-3 py-2 ${
                  r.ok ? "text-white/80" : "text-red-400"
                }`}
              >
                <span>
                  {r.label && `${r.label}: `}
                  {r.message}
                </span>
                {r.postId && (
                  <button
                    type="button"
                    onClick={() => setPostId(r.postId!)}
                    className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/60 hover:text-amber-300"
                  >
                    Use for analytics
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Post status</h2>
          <button onClick={loadQueue} disabled={loadingQueue} className={btnClass}>
            {loadingQueue ? "Loading…" : "Refresh"}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", "scheduled", "sent"] as const).map((f) => {
            const count = f === "all" ? queue.length : queue.filter((p) => p.status === f).length;
            const label = f === "all" ? "All" : STATUS_LABEL[f];
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                  filter === f
                    ? "border-amber-400 bg-amber-400 text-black"
                    : "border-white/15 text-white/70 hover:border-white/40"
                }`}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>
        {queueError && <p className="text-sm text-red-400">{queueError}</p>}
        <div className="space-y-2">
          {visibleQueue.length === 0 ? (
            <p className="text-sm text-white/40">No posts to show.</p>
          ) : (
            visibleQueue.map((p) => <PostRow key={p.id} p={p} />)
          )}
        </div>
      </section>

      <section className={cardClass}>
        <h2 className="font-semibold">Post analytics</h2>
        <div className="flex gap-3">
          <input
            value={postId}
            onChange={(e) => setPostId(e.target.value)}
            placeholder="Post ID"
            className={inputClass}
          />
          <button
            onClick={loadAnalytics}
            disabled={loadingAnalytics || !postId.trim()}
            className={btnClass}
          >
            Load
          </button>
        </div>
        {analyticsError && <p className="text-sm text-red-400">{analyticsError}</p>}
        {analytics && (
          <div className="space-y-3 text-sm">
            <p className="text-white/60">
              Status: {analytics.status}
              {analytics.metricsUpdatedAt && ` · updated ${analytics.metricsUpdatedAt.slice(0, 10)}`}
            </p>
            {!analytics.metrics ? (
              <p className="text-white/50">
                No metrics yet. They appear after the post is sent and refresh about once a day.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {analytics.metrics.map((m) => (
                  <div key={`${m.type}-${m.name}`} className="rounded-xl border border-white/10 bg-[#11141c] p-3">
                    <p className="text-xs uppercase tracking-wider text-white/40">{m.name}</p>
                    <p className="mt-1 text-lg font-semibold">
                      {m.value.toLocaleString("en-US")}{" "}
                      <span className="text-xs text-white/40">{m.unit}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}