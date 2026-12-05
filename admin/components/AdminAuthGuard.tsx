'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { ApiClientError, apiFetch, notifyAuthChanged } from '@/lib/apiClient';
import { Editor } from '@/lib/types';

interface AdminAuthGuardProps {
  children: React.ReactNode;
}

export default function AdminAuthGuard({ children }: AdminAuthGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);
  const [unauthorizedError, setUnauthorizedError] = useState<string | null>(null);

  useEffect(() => {
    if (pathname === '/login') {
      setChecking(false);
      setUnauthorizedError(null);
      return;
    }

    let cancelled = false;
    setChecking(true);
    setUnauthorizedError(null);

    apiFetch<{ editor: Editor }>('/api/auth/me')
      .then(() => {
        if (!cancelled) {
          setChecking(false);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiClientError && err.status === 503) {
          setUnauthorizedError(err.message);
          setChecking(false);
          return;
        }
        router.replace('/login');
        setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  if (pathname === '/login') {
    return <>{children}</>;
  }

  if (checking) {
    return (
      <div
        style={{
          minHeight: '60vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#a1a1aa',
          gap: 12,
        }}>
        <div
          style={{
            width: 32,
            height: 32,
            border: '3px solid #27272a',
            borderTopColor: '#e50914',
            borderRadius: '50%',
          }}
        />
        <span style={{ fontSize: 13, fontWeight: 600 }}>Verifying editorial credentials...</span>
      </div>
    );
  }

  if (unauthorizedError) {
    return (
      <div
        style={{
          maxWidth: 540,
          margin: '80px auto',
          padding: 32,
          backgroundColor: '#18181b',
          border: '1px solid #ef4444',
          borderRadius: 12,
          textAlign: 'center',
        }}>
        <div
          style={{
            backgroundColor: 'rgba(239, 68, 68, 0.15)',
            color: '#ef4444',
            width: 52,
            height: 52,
            borderRadius: 26,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 24,
            margin: '0 auto 16px',
          }}>
          🛡️
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: '#ffffff', marginBottom: 8 }}>
          MySQL Connection / Editorial Setup Required
        </h2>
        <p style={{ fontSize: 14, color: '#a1a1aa', lineHeight: 1.6, marginBottom: 24 }}>
          {unauthorizedError}
        </p>
        <button
          onClick={async () => {
            await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
            notifyAuthChanged();
            router.push('/login');
          }}
          className="btn-primary"
          style={{ padding: '8px 24px', fontSize: 13 }}>
          Return to Login
        </button>
      </div>
    );
  }

  return <>{children}</>;
}
