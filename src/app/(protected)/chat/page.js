'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import ChatPage from '@/view/chat'
import { useT } from '@/lib/translate';

export default function Page() {
  const t = useT();
  return (
    <Suspense fallback={<div>{t('loading')}</div>}>
      <ChatPage />
    </Suspense>
  )
}
