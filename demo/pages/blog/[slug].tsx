export default function BlogPostPage({ params }: { params: { slug: string } }) {
  return (
    <div>
      <h1>Post: {params.slug}</h1>
      <a href="/blog">← Blog</a>
    </div>
  );
}
