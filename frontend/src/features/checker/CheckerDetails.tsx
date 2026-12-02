import type { KeyboardEvent } from 'react'
import { Link } from 'react-router'
import type { CheckResponse } from '../../api'
import { Ball, Balls, formatPercent } from '../../ui'
import { MIN_SIMILAR_MATCHES, SimilarDraws } from './SimilarDraws'

export type DetailTab = 'similar' | 'numbers' | 'pairs'

export function CheckerDetails({
  data,
  activeTab,
  setActiveTab,
  onRefresh,
  selectedSet,
  search,
  tabsId,
}: {
  data: CheckResponse
  activeTab: DetailTab
  setActiveTab: (tab: DetailTab) => void
  onRefresh: () => void
  selectedSet: ReadonlySet<number>
  search: string
  tabsId: string
}) {
  let similarCount = 0
  for (let count = MIN_SIMILAR_MATCHES; count <= data.main_numbers.length; count++) {
    similarCount += data.overlap_histogram[`match_${count}`] ?? 0
  }
  const tabs = [
    { id: 'similar', label: 'Similar Draws', count: similarCount },
    { id: 'numbers', label: 'Numbers', count: data.number_analysis.length },
    { id: 'pairs', label: 'Pairs', count: data.pair_analysis.length },
  ] as const
  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length
    if (nextIndex !== null) {
      event.preventDefault()
      const tab = tabs[nextIndex].id
      setActiveTab(tab)
      document.getElementById(`${tabsId}-tab-${tab}`)?.focus()
    }
  }
  return (
    <section className="checker-detail-tabs" aria-label="Combination analysis details">
      <div className="checker-tablist" role="tablist" aria-label="Analysis views">
        {tabs.map(({ id, label, count }, index) => (
          <button
            key={id}
            id={`${tabsId}-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            aria-controls={`${tabsId}-panel-${id}`}
            tabIndex={activeTab === id ? 0 : -1}
            className={`checker-tab${activeTab === id ? ' active' : ''}`}
            onClick={() => setActiveTab(id)}
            onKeyDown={(event) => onTabKeyDown(event, index)}
          >
            {label} <span className="checker-tab-count">{count}</span>
          </button>
        ))}
      </div>

      <div
        id={`${tabsId}-panel-similar`}
        role="tabpanel"
        aria-labelledby={`${tabsId}-tab-similar`}
        className="checker-tabpanel"
        hidden={activeTab !== 'similar'}
      >
        <SimilarDraws
          data={data}
          total={similarCount}
          onRefresh={onRefresh}
          selectedSet={selectedSet}
          search={search}
        />
      </div>

      {activeTab === 'numbers' && (
        <div
          id={`${tabsId}-panel-numbers`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-tab-numbers`}
          className="checker-tabpanel"
        >
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Number</th>
                  <th>Frequency</th>
                  <th>Rate</th>
                  <th>Gap</th>
                </tr>
              </thead>
              <tbody>
                {data.number_analysis.map((item) => (
                  <tr key={item.number}>
                    <td>
                      <Link to={`/numbers/${item.number}${search}`}>
                        <Ball value={item.number} />
                      </Link>
                    </td>
                    <td>{item.frequency}</td>
                    <td>{formatPercent(item.frequency_percent)}</td>
                    <td>{item.current_gap ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'pairs' && (
        <div
          id={`${tabsId}-panel-pairs`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-tab-pairs`}
          className="checker-tabpanel"
        >
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Pair</th>
                  <th>Draws</th>
                  <th>Rate</th>
                </tr>
              </thead>
              <tbody>
                {data.pair_analysis.map((pair) => (
                  <tr key={pair.numbers.join('-')}>
                    <td>
                      <Link to={`/pairs/${pair.numbers.join('-')}${search}`}>
                        <Balls values={pair.numbers} />
                      </Link>
                    </td>
                    <td>{pair.frequency}</td>
                    <td>{formatPercent(pair.percent_of_draws)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
