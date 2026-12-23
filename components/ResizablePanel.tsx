'use client'

import { useState, useRef, useCallback, useEffect } from 'react'

export default function ResizablePanel({
  children,
  minWidth = 360,
  className = '',
}: {
  children: React.ReactNode
  minWidth?: number
  className?: string
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [widthPx, setWidthPx] = useState<number | null>(null)
  const draggingRef = useRef<{ side: 'left' | 'right'; startX: number; startWidth: number } | null>(null)

  const onMouseMove = useCallback((e: MouseEvent) => {
    const drag = draggingRef.current
    if (!drag) return
    const dx = e.clientX - drag.startX
    const delta = drag.side === 'right' ? dx * 2 : -dx * 2
    const next = Math.max(minWidth, drag.startWidth + delta)
    setWidthPx(next)
  }, [minWidth])

  const onMouseUp = useCallback(() => {
    if (draggingRef.current) {
      draggingRef.current = null
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [])

  useEffect(() => {
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [onMouseMove, onMouseUp])

  const startDrag = (side: 'left' | 'right') => (e: React.MouseEvent) => {
    e.preventDefault()
    const currentWidth = containerRef.current?.getBoundingClientRect().width || 900
    draggingRef.current = { side, startX: e.clientX, startWidth: currentWidth }
    document.body.style.cursor = 'ew-resize'
    document.body.style.userSelect = 'none'
  }

  return (
    <div
      ref={containerRef}
      style={widthPx ? { width: `${widthPx}px`, maxWidth: '96vw' } : undefined}
      className={`relative mx-auto w-full transition-[box-shadow] ${className}`}
    >
      {/* Poignée gauche (cliquer-tirer) */}
      <div
        onMouseDown={startDrag('left')}
        onDoubleClick={() => setWidthPx(null)}
        title="Cliquer-tirer pour élargir ou réduire (double-clic pour réinitialiser)"
        className="print:hidden hidden md:flex items-center justify-center absolute -left-2 top-0 bottom-0 w-3 cursor-ew-resize z-20 group"
      >
        <div className="w-1 h-12 rounded-full bg-surface-border group-hover:bg-primary transition-colors" />
      </div>

      {children}

      {/* Poignée droite (cliquer-tirer) */}
      <div
        onMouseDown={startDrag('right')}
        onDoubleClick={() => setWidthPx(null)}
        title="Cliquer-tirer pour élargir ou réduire (double-clic pour réinitialiser)"
        className="print:hidden hidden md:flex items-center justify-center absolute -right-2 top-0 bottom-0 w-3 cursor-ew-resize z-20 group"
      >
        <div className="w-1 h-12 rounded-full bg-surface-border group-hover:bg-primary transition-colors" />
      </div>
    </div>
  )
}

