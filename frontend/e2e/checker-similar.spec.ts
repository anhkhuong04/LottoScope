import { expect, test } from '@playwright/test'
import type { AnalysisWindow, CheckResponse, Game } from '../src/apiTypes'

const game: Game = {
  id: 'lotto_535',
  label: 'Lotto 5/35',
  main_count: 5,
  main_min: 1,
  main_max: 35,
  special_min: 1,
  special_max: 12,
}

test('Similar Draws shows 3+ matches and loads remaining rows in the same scroll region', async ({
  page,
}) => {
  const items = Array.from({ length: 30 }, (_, index) => {
    const drawId = String(30 - index).padStart(5, '0')
    const overlap = index < 28 ? 3 : 2
    return {
      draw: {
        draw_id: drawId,
        draw_date: '2026-11-25',
        draw_time: null,
        main_numbers: overlap === 3 ? [1, 2, 3, 6, 7] : [1, 2, 6, 7, 8],
        special_number: 4,
        source_url: 'https://example.test/draws',
        source_retrieved_at: '2026-11-25T12:00:00Z',
      },
      overlap_count: overlap,
    }
  })
  const requests: number[] = []
  await page.route('**/api/v1/games', (route) => route.fulfill({ json: { items: [game] } }))
  await page.route('**/combinations/check', (route) => {
    const body = route.request().postDataJSON() as {
      analysis_window: AnalysisWindow
      as_of_draw_id?: string
      similar_page: number
      similar_page_size: number
    }
    const start = (body.similar_page - 1) * body.similar_page_size
    requests.push(body.similar_page)
    if (body.similar_page > 1) expect(body.as_of_draw_id).toBe('00030')
    const data: CheckResponse = {
      context: {
        game: game.id,
        analysis_window: body.analysis_window,
        actual_draw_count: 30,
        as_of_draw_id: '00030',
        data_version: 30,
      },
      main_numbers: [1, 2, 3, 4, 5],
      history_draw_count: 30,
      exact_match_count: 0,
      last_exact_match: null,
      overlap_histogram: { match_2: 2, match_3: 28 },
      similar_draws: {
        items: items.slice(start, start + body.similar_page_size),
        page: body.similar_page,
        page_size: body.similar_page_size,
        total: items.length,
      },
      number_analysis: [],
      pair_analysis: [],
    }
    return route.fulfill({ json: data })
  })

  await page.goto('/checker?game=lotto_535&numbers=1,2,3,4,5')
  await expect(page.getByRole('tab', { name: 'Similar Draws 28' })).toBeVisible()
  const panel = page.getByRole('tabpanel')
  const list = panel.getByRole('region', { name: 'Draws matching at least 3 main numbers' })
  await expect(list.getByRole('link', { name: '#00030', exact: true })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Next page' })).toHaveCount(0)
  expect(requests).toEqual([1])
  expect(await list.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true)
  await list.press('End')
  await expect(list.getByRole('link', { name: '#00003', exact: true })).toBeAttached()
  await expect(list.getByRole('link', { name: '#00030', exact: true })).toBeAttached()
  await expect(list.getByText('2 matched', { exact: true })).toHaveCount(0)
  expect(requests).toEqual([1, 2])
})
