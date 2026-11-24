import katex from 'katex'
import { useEffect, useRef } from 'react'

export function Formula({ tex, display = true }: { tex: string; display?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current) return
    katex.render(tex, ref.current, { throwOnError: false, displayMode: display })
  }, [tex, display])
  return <div ref={ref} className={display ? 'formula overflow-x-auto py-1' : 'formula inline-block'} />
}
