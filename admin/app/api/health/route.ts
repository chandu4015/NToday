import { NextResponse } from 'next/server';
import { checkDbHealth } from '@/lib/db';

export async function GET() {
  const health = await checkDbHealth();
  if (!health.connected) {
    return NextResponse.json(
      {
        status: 'degraded',
        service: 'ntoday-news-admin',
        database: 'unavailable',
        error: health.error,
      },
      { status: 503 }
    );
  }

  return NextResponse.json({
    status: 'ok',
    service: 'ntoday-news-admin',
    database: 'connected',
    timestamp: new Date().toISOString(),
  });
}
