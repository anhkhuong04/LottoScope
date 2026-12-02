import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { api, type CheckResponse } from '../../api'
import { Balls } from '../../ui'

export const MIN_SIMILAR_MATCHES = 3

type SimilarPage = CheckResponse['similar_draws']

function qualifyingDraws(page: SimilarPage) {
  return page.items.filter(({ overlap_count }) => overlap_count >= MIN_SIMILAR_MATCHES)
}

export function SimilarDraws({
  data,
  total,
  onRefresh,
  selectedSet,
  search,
}: {
  data: CheckResponse
  total: number
  onRefresh: () => void
  selectedSet: ReadonlySet<number>
  search: string
}) {
  const [items, setItems] = useState(() => qualifyingDraws(data.similar_draws))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<'load' | 'stale' | null>(null)
  const nextPage = useRef(data.similar_draws.page + 1)
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])

  async function loadMore() {
    const pageSize = data.similar_draws.page_size
    if (pending.current || (nextPage.current - 1) * pageSize >= total) return

    const controller = new AbortController()
    pending.current = controller
    setLoading(true)
    setError(null)
    const { game, analysis_window, as_of_draw_id, data_version } = data.context
    try {
      const next = await api<CheckResponse>(
        `/games/${game}/combinations/check`,
        controller.signal,
        {
          main_numbers: data.main_numbers,
          analysis_window,
          as_of_draw_id,
          similar_page: nextPage.current,
          similar_page_size: pageSize,
        },
      )
      if (controller.signal.aborted) return
      if (
        next.context.data_version !== data_version ||
        next.context.as_of_draw_id !== as_of_draw_id
      ) {
        setError('stale')
        return
      }
      const added = qualifyingDraws(next.similar_draws)
      nextPage.current++
      setItems((previous) => [...previous, ...added])
    } catch {
      if (!controller.signal.aborted) setError('load')
    } finally {
      if (!controller.signal.aborted) {
        pending.current = null
        setLoading(false)
      }
    }
  }

  if (total === 0) return <p className="muted">No draws match at least 3 main numbers.</p>

  return (
    <>
      <div
        className="checker-similar-list"
        role="region"
        aria-label="Draws matching at least 3 main numbers"
        tabIndex={0}
        onScroll={({ currentTarget }) => {
          const { scrollHeight, scrollTop, clientHeight } = currentTarget
          if (!error && scrollHeight - scrollTop - clientHeight <= 100) void loadMore()
        }}
      >
        {items.map(({ draw, overlap_count }) => {
          const href = `/history/${draw.draw_id}${search}`
          return (
            <div className="checker-similar-row" key={draw.draw_id}>
              <div className="checker-similar-head">
                <div className="draw-meta">
                  <Link className="draw-id" to={href}>
                    #{draw.draw_id}
                  </Link>
                  <span className="draw-date">{draw.draw_date}</span>
                </div>
                <span className="pill checker-match-pill">{overlap_count} matched</span>
                <Link className="link-arrow" to={href}>
                  Details →
                </Link>
              </div>
              <Balls
                values={draw.main_numbers}
                special={draw.special_number}
                highlighted={selectedSet}
              />
            </div>
          )
        })}
      </div>
      {loading && (
        <p className="muted" role="status">
          Loading similar draws…
        </p>
      )}
      {error && (
        <div className="notice error" role="alert">
          {error === 'stale' ? (
            <>
              Draw history changed. <button onClick={onRefresh}>Refresh</button>
            </>
          ) : (
            <>
              Unable to load more similar draws.{' '}
              <button onClick={() => void loadMore()}>Retry</button>
            </>
          )}
        </div>
      )}
    </>
  )
}
