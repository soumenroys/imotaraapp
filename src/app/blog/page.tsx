// src/app/blog/page.tsx
import type { Metadata } from "next";
import { getAllPosts, getAllCategories } from "@/lib/blog";
import BlogListClient from "@/components/blog/BlogListClient";
import { BlogVideosStrip } from "@/components/blog/BlogVideosStrip";
import { OG_IMAGE } from "@/lib/seo/ogImage";

// The 🎬 Videos strip shows each new video from its public time ⇒ isPublicVideo (videoLibrary.ts).
export const revalidate = 3600;

export const metadata: Metadata = {
  alternates: { canonical: "https://www.imotara.com/blog" },
  title: "Blog",
  description:
    "Thoughts on emotional wellness, mindfulness, technology, and building a kinder inner world — from the Imotara team.",
  openGraph: {
            ...OG_IMAGE,
    title: "Imotara Blog",
    description:
      "Thoughts on emotional wellness, mindfulness, technology, and building a kinder inner world.",
  },
};

export default function BlogListPage() {
  const posts = getAllPosts();
  const categories = getAllCategories();

  return (
    <main
      className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6"
      aria-labelledby="blog-title"
    >
      <BlogListClient posts={posts} categories={categories} videos={<BlogVideosStrip />} />
    </main>
  );
}
