import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import BottomNav from './BottomNav'

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--color-bg)' }}>
      <main className="flex-1 has-bottom-nav">
        {/* 页面按需加载时保留底部导航，只替换内容区 */}
        <Suspense
          fallback={
            <div className="route-fallback">
              <span>加载中…</span>
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <BottomNav />
    </div>
  )
}
