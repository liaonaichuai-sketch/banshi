import { lazy, Suspense } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import { ToastProvider } from './components/ui/Toast'
import Layout from './components/layout/Layout'

// 路由级按需加载：首屏只下载首页需要的代码，
// 较重的页面（河床统计等）等真正进入时再加载。
const Home = lazy(() => import('./pages/Home'))
const NewStone = lazy(() => import('./pages/NewStone'))
const Stones = lazy(() => import('./pages/Stones'))
const StoneDetailPage = lazy(() => import('./pages/StoneDetailPage'))
const Riverbed = lazy(() => import('./pages/Riverbed'))
const Books = lazy(() => import('./pages/Books'))
const BookDetail = lazy(() => import('./pages/BookDetail'))
const BookReader = lazy(() => import('./pages/book/BookReader'))
const Auth = lazy(() => import('./pages/Auth'))
const Settings = lazy(() => import('./pages/Settings'))

function RouteFallback() {
  return (
    <div className="route-fallback">
      <span>加载中…</span>
    </div>
  )
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--color-bg)' }}>
        <p style={{ color: 'var(--color-text-muted)' }}>加载中...</p>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/auth" replace />
  }

  return <>{children}</>
}

export default function App() {
  return (
    <HashRouter>
      <ToastProvider>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/auth" element={<Auth />} />

            {/* 阅读页独立成路由：刷新不丢位置，返回键回目录，也不再被底部导航挤占空间 */}
            <Route
              path="/books/:id/read/:chapterId"
              element={
                <ProtectedRoute>
                  <BookReader />
                </ProtectedRoute>
              }
            />

            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Home />} />
              <Route path="/new" element={<NewStone />} />
              <Route path="/stones" element={<Stones />} />
              <Route path="/stones/:id" element={<StoneDetailPage />} />
              <Route path="/riverbed" element={<Riverbed />} />
              <Route path="/books" element={<Books />} />
              <Route path="/books/:id" element={<BookDetail />} />
              <Route path="/settings" element={<Settings />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ToastProvider>
    </HashRouter>
  )
}
