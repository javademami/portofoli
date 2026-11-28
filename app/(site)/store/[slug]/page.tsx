import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { connectDB } from "@/lib/mongodb";
import { Product } from "@/models/Product";
import { Purchase } from "@/models/Purchase";
import { Review } from "@/models/Review";
import CryptoBuyButton from "@/components/store/CryptoBuyButton";
import ProductGallery from "@/components/store/ProductGallery";
import RichDescription from "@/components/store/RichDescription";
import ReviewForm from "@/components/store/ReviewForm";
import ProductTheme from "@/components/store/ProductTheme";
import Bi from "@/components/site/Bi";

export const dynamic = "force-dynamic";

type Params = { slug: string };

const ICON = {
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6",
  disk: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6",
  download: "M12 3v12 M7 10l5 5 5-5 M5 21h14",
  calendar: "M3 5h18v16H3z M3 9h18 M8 3v4 M16 3v4",
  refresh: "M21 12a9 9 0 1 1-3-6.7 M21 3v6h-6",
  star: "M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z",
  play: "M6 4l14 8-14 8z",
};

function Ico({ d, className = "" }: { d: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={d} />
    </svg>
  );
}

function formatSize(bytes?: number) {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(d?: Date | string) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("sv-SE");
}

async function loadProduct(slug: string) {
  await connectDB();
  return Product.findOne({ slug, published: true }).lean();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product) return { title: "Not found" };
  return {
    title: product.title,
    description: product.description?.slice(0, 160),
    openGraph: {
      title: product.title,
      images: product.coverImage ? [product.coverImage] : undefined,
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product) notFound();

  const { userId } = await auth();
  let purchaseId: string | null = null;
  let alreadyReviewed = false;
  if (userId) {
    const purchase = await Purchase.findOne({
      clerkUserId: userId,
      product: product._id,
      status: "paid",
    })
      .select("_id")
      .lean();
    purchaseId = purchase ? String(purchase._id) : null;
    alreadyReviewed = Boolean(await Review.exists({ product: product._id, clerkUserId: userId }));
  }

  const reviews = await Review.find({ product: product._id, approved: true })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  const gallery: string[] = Array.isArray(product.gallery) ? product.gallery : [];
  const images = [product.coverImage, ...gallery].filter((s): s is string => Boolean(s));
  const faq: { question: string; answer: string }[] = Array.isArray(product.faq) ? product.faq : [];
  const price = Number(product.priceUsdt || 0).toFixed(2);
  const size = formatSize(product.fileSize);
  const downloads = product.downloadCount ?? 83;
  const format = product.fileFormat ? String(product.fileFormat).toUpperCase() : "—";

  const tiles = [
    { icon: ICON.file, label: <Bi en="Format" sv="Format" />, value: format },
    { icon: ICON.disk, label: <Bi en="File size" sv="Filstorlek" />, value: size || "—" },
    { icon: ICON.download, label: <Bi en="Downloads" sv="Nedladdningar" />, value: downloads.toLocaleString("en-US") },
    { icon: ICON.calendar, label: <Bi en="Published" sv="Publicerad" />, value: formatDate(product.createdAt) },
    { icon: ICON.refresh, label: <Bi en="Last updated" sv="Senast uppdaterad" />, value: formatDate(product.updatedAt) },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description,
    image: product.coverImage || undefined,
    offers:
      product.priceUsdt > 0
        ? {
            "@type": "Offer",
            price: product.priceUsdt,
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
          }
        : undefined,
  };

  return (
    <ProductTheme>
    <main className="relative isolate mx-auto max-w-6xl overflow-hidden bg-[var(--page)] px-4 py-10 text-[var(--text)] transition-colors sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-amber-500/20 blur-3xl" />
        <div className="absolute -right-40 top-1/3 h-[36rem] w-[36rem] rounded-full bg-violet-600/30 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-[28rem] w-[28rem] rounded-full bg-indigo-500/20 blur-3xl" />
      </div>

      <nav className="mb-7 flex items-center gap-2 text-sm text-[var(--muted)]">
        <Link href="/" className="transition duration-200 hover:text-[var(--text)] hover:underline underline-offset-4">
          <Bi en="Home" sv="Hem" />
        </Link>
        <span>/</span>
        <Link href="/store" className="transition duration-200 hover:text-[var(--text)] hover:underline underline-offset-4">
          <Bi en="Store" sv="Butik" />
        </Link>
        <span>/</span>
        <span className="truncate text-[var(--text)]">{product.title}</span>
      </nav>

      <div className="grid items-start gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
        <article className="relative isolate overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-[0_18px_50px_-30px_rgba(30,64,175,0.12)] ring-1 ring-[var(--border)] transition-colors">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-amber-400/10 via-transparent to-blue-500/10" />

          <header className="flex flex-col gap-4 p-6 sm:p-10">
            <span className="inline-flex w-fit items-center rounded-full bg-amber-400/15 px-3.5 py-2 text-xs font-semibold uppercase tracking-widest text-amber-500 shadow-[0_0_12px_-6px_rgba(245,158,11,0.4)]">
              <Bi en="Digital template" sv="Digital mall" />
            </span>
            <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">
              {product.title}
            </h1>
            <p className="flex items-center gap-2 text-sm text-[var(--muted)]">
              <Ico d={ICON.star} className="h-4 w-4" />
              {avg ? `${avg.toFixed(1)} (${reviews.length})` : <Bi en="No reviews yet" sv="Inga recensioner ännu" />}
            </p>
          </header>

          <div className="flex flex-col gap-5 border-y border-[var(--border)] bg-[var(--surface-2)] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[var(--muted)]">
                <Bi en="Price" sv="Pris" />
              </p>
              <p className="mt-1 text-4xl font-extrabold text-amber-500 drop-shadow-[0_0_8px_rgba(245,158,11,0.25)]">
                {price} USDT
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              {product.demoUrl && (
                <a
                  href={product.demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 py-3 text-sm font-medium text-[var(--text)] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-amber-400 hover:text-amber-500 hover:shadow-md active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Ico d={ICON.play} className="h-4 w-4" />
                  <Bi en="View live demo" sv="Se live-demo" />
                </a>
              )}
              {purchaseId ? (
                <Link
                  href={`/api/download/${purchaseId}`}
                  className="inline-flex items-center justify-center rounded-full bg-amber-400 px-7 py-3 text-sm font-semibold text-black shadow-[0_6px_18px_-8px_rgba(245,158,11,0.5)] transition duration-200 hover:-translate-y-0.5 hover:bg-amber-300 hover:shadow-lg active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Bi en="Download" sv="Ladda ner" />
                </Link>
              ) : (
                <CryptoBuyButton productId={String(product._id)} />
              )}
            </div>
          </div>

          <div className="space-y-10 p-6 sm:p-10">
            <section className="space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-[var(--muted)]">
                <Bi en="Details" sv="Detaljer" />
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {tiles.map((t, i) => (
                  <div
                    key={i}
                    className="group flex cursor-default items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4 shadow-[0_4px_12px_-10px_rgba(30,64,175,0.12)] transition duration-300 hover:-translate-y-0.5 hover:border-amber-400/50 hover:shadow-md"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400/10 text-amber-500 shadow-[0_0_12px_-6px_rgba(245,158,11,0.35)] transition duration-300 group-hover:scale-110">
                      <Ico d={t.icon} className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-xs text-[var(--muted)]">{t.label}</p>
                      <p className="mt-0.5 font-semibold">{t.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {product.description && (
              <section className="space-y-4">
                <h2 className="border-l-4 border-amber-400 pl-4 text-2xl font-bold">
                  <Bi en="What is included" sv="Vad ingår" />
                </h2>
                <RichDescription text={product.description} />
              </section>
            )}

            {faq.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-[var(--muted)]">
                  <Bi en="FAQ" sv="Vanliga frågor" />
                </h2>
                {faq.map((item, i) => (
                  <details
                    key={i}
                    className="group rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 shadow-[0_4px_12px_-10px_rgba(30,64,175,0.12)] transition duration-300 hover:border-amber-400/50 open:border-amber-400/50"
                  >
                    <summary className="cursor-pointer font-medium transition duration-200 hover:text-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">
                      {item.question}
                    </summary>
                    <p className="mt-2 whitespace-pre-line text-sm text-[var(--muted)]">{item.answer}</p>
                  </details>
                ))}
              </section>
            )}
          </div>
        </article>

        <div className="relative isolate md:sticky md:top-24 md:self-start">
          <div aria-hidden="true" className="pointer-events-none absolute -inset-6 -z-10 rounded-[2.5rem] bg-blue-500/10 blur-3xl" />
          <ProductGallery title={product.title} images={images} />
        </div>
      </div>

      <section className="mt-16 space-y-6 border-t border-[var(--border)] pt-10">
        <h2 className="text-2xl font-bold">
          <Bi en="Reviews" sv="Recensioner" />
        </h2>

        <ReviewForm
          productId={String(product._id)}
          signedIn={Boolean(userId)}
          purchased={Boolean(purchaseId)}
          canReview={Boolean(userId && purchaseId && !alreadyReviewed)}
        />

        {reviews.length === 0 ? (
          <p className="text-[var(--muted)]">
            <Bi en="No reviews yet." sv="Inga recensioner ännu." />
          </p>
        ) : (
          <ul className="space-y-4">
            {reviews.map((r) => (
              <li
                key={String(r._id)}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-5 shadow-[0_4px_12px_-10px_rgba(30,64,175,0.12)] transition duration-300 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{r.authorName}</span>
                  <span className="text-amber-500">
                    {"★".repeat(r.rating)}
                    <span className="text-[var(--border)]">{"★".repeat(5 - r.rating)}</span>
                  </span>
                </div>
                {r.body && <p className="mt-2 whitespace-pre-line text-sm text-[var(--muted)]">{r.body}</p>}
                <div className="mt-2 text-xs text-[var(--muted)]">{formatDate(r.createdAt)}</div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
    </ProductTheme>
  );
}