import { useLocation, useNavigate } from 'react-router-dom'
import type { ComponentType } from 'react'
import type { IconProps } from '../ui/icons'
import { IconBook, IconChart, IconHome, IconLayers, IconPlusCircle } from '../ui/icons'

interface NavItem {
  path: string
  label: string
  Icon: ComponentType<IconProps>
}

const NAV_ITEMS: NavItem[] = [
  { path: '/', label: '首页', Icon: IconHome },
  { path: '/new', label: '捞石头', Icon: IconPlusCircle },
  { path: '/stones', label: '石头', Icon: IconLayers },
  { path: '/riverbed', label: '河床', Icon: IconChart },
  { path: '/books', label: '写书', Icon: IconBook },
]

export default function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()

  // 沉浸式场景隐藏底部导航：捞石头流程、阅读页
  const immersive = location.pathname === '/new' || location.pathname.includes('/read/')
  if (immersive) return null

  return (
    <nav className="bottom-nav" aria-label="主导航">
      {NAV_ITEMS.map((item) => {
        const active =
          item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)

        return (
          <button
            key={item.path}
            type="button"
            onClick={() => navigate(item.path)}
            className={`bottom-nav-item ${active ? 'is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <item.Icon size={20} />
            <span>{item.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
