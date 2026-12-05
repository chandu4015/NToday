'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import ArticleForm from '../ArticleForm';
import { apiFetch } from '@/lib/apiClient';
import { Article } from '@/lib/types';

export default function EditArticlePage() {
  const params = useParams();
  const id = params?.id as string;
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    apiFetch<{ article: Article }>(`/api/articles/${encodeURIComponent(id)}`)
      .then((res) => {
        if (!cancelled && res.article) {
          setArticle(res.article);
        }
      })
      .catch(() => {
        if (!cancelled) setArticle(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="container" style={{ textAlign: 'center', padding: '60px 0', color: '#71717a' }}>
        Loading article details...
      </div>
    );
  }

  if (!article) {
    return (
      <div className="container" style={{ textAlign: 'center', padding: '60px 0', color: '#ef4444' }}>
        Story not found.
      </div>
    );
  }

  return (
    <div className="container">
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900 }}>Edit Story</h1>
        <p style={{ color: '#71717a', fontSize: 13, marginTop: 4 }}>
          Editing story ID: <code>{article.id}</code>
        </p>
      </div>

      <ArticleForm initialData={article} isEdit={true} />
    </div>
  );
}
