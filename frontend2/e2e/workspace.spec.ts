import { test, expect, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

// Synthetic local responses validate UI behavior; no production credentials or payment calls.
const user = { id: 91, email: 'preview@example.com', username: 'Preview User', role: 'user', status: 'active', balance: 42.5, concurrency: 5, created_at: '2026-01-01T00:00:00Z' }
const timestamp = '2026-01-01T00:00:00Z'
const sampleKeys = [1, 2].map(id => ({ id, user_id: 91, key: `sk-local-preview-${id}`, name: id === 1 ? 'Preview production API — 主业务与数据分析工作空间' : 'Preview development API', group_id: null, status: 'active', quota: 100, quota_used: 12.5, current_concurrency: 0, ip_whitelist: [], ip_blacklist: [], expires_at: null, last_used_at: null, created_at: timestamp, updated_at: timestamp, rate_limit_5h: 0, rate_limit_1d: 0, rate_limit_7d: 0, usage_5h: 0, usage_1d: 0, usage_7d: 0 }))
const sampleAccounts = [1, 2].map(id => ({ id, name: id === 1 ? 'Preview upstream — 长名称生产账户与团队协作环境' : 'Preview sandbox', platform: 'anthropic', type: 'apikey', credentials: { base_url: 'https://api.example.com' }, credentials_status: { has_api_key: true }, extra: {}, proxy_id: null, concurrency: 5, current_concurrency: 0, priority: 1, rate_multiplier: 1, status: 'active', error_message: null, last_used_at: null, expires_at: null, auto_pause_on_expired: true, created_at: timestamp, updated_at: timestamp, groups: [], group_ids: [], schedulable: true, account_groups: [] }))
const settings = {
  site_name: 'Sub2API', site_subtitle: '统一接入，专注创造。', site_logo: '', home_content: '',
  registration_enabled: true, password_reset_enabled: true, email_verify_enabled: false,
  custom_menu_items: [], custom_endpoints: [], table_default_page_size: 20, table_page_size_options: [10, 20, 50, 100],
  subscription_enabled: true, payment_enabled: false, model_plaza_enabled: true,
  channel_monitor_enabled: true, channel_monitor_default_interval_seconds: 60, version: 'preview',
}

async function prepare(page: Page, role?: string, dark = false, populated = false, overrides: Record<string, unknown> = {}) {
  const publicSettings = { ...settings, ...overrides }
  const currentUser = { ...user, role: role || 'user' }
  await page.addInitScript(({ currentUser, role, settings, dark }) => {
    localStorage.setItem('sub2api_locale', localStorage.getItem('sub2api_locale') || 'zh')
    localStorage.setItem('theme', dark ? 'dark' : 'light')
    if (role) {
      localStorage.setItem('auth_token', 'local-ui-test')
      localStorage.setItem('auth_user', JSON.stringify(currentUser))
      localStorage.setItem(`${role === 'admin' ? 'admin' : 'user'}_guide_91_${role}_v4_interactive`, 'true')
    }
    Object.assign(window, { __APP_CONFIG__: settings })
  }, { currentUser, role, settings: publicSettings, dark })
  await page.route('**/setup/status', route => route.fulfill({ json: { code: 0, data: { needs_setup: false } } }))
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname.replace('/api/v1', '')
    let data: unknown = {}
    if (path === '/auth/me') data = currentUser
    else if (path === '/settings/public' || path === '/admin/settings') data = publicSettings
    else if (path === '/admin/compliance') data = { required: false }
    else if (path.endsWith('/all') || path.includes('/subscriptions/active') || path.includes('/announcements') || path.includes('/oauth/providers') || path === '/admin/payment/providers' || path === '/groups/available') data = []
    else if (path === '/usage/dashboard/stats') data = { total_api_keys: 3, active_api_keys: 2, today_requests: 128, total_requests: 2048, today_actual_cost: 0.125, today_cost: 0.25, total_actual_cost: 4.5, total_cost: 9, today_tokens: 18000, total_tokens: 256000, rpm: 12, tpm: 3500, average_duration_ms: 1420, by_platform: [] }
    else if (path === '/usage/dashboard/api-keys-usage') data = { stats: {} }
    else if (path.endsWith('/trend')) data = { trend: [] }
    else if (path.endsWith('/models')) data = { models: [] }
    else if (path.includes('platform-quotas')) data = { platform_quotas: [] }
    else if (populated && (path === '/keys' || path === '/admin/accounts')) {
      const items = path === '/keys' ? sampleKeys : sampleAccounts
      data = { items, total: items.length, page: 1, page_size: 20, pages: 1 }
    }
    else if (path === '/keys' || path === '/usage' || path === '/admin/accounts' || path === '/admin/proxies') data = { items: [], total: 0, page: 1, page_size: 20, pages: 0 }
    else if (path.includes('email-templates')) data = { events: [], locales: [], placeholders: [] }
    else if (path === '/admin/backups/image-storage') data = { config: { prefix: 'images/' } }
    else if (path === '/admin/backups') data = { items: [] }
    else if (path.includes('beta-policy')) data = { rules: [] }
    else if (path.includes('web-search')) data = { enabled: false, providers: [] }
    else if (path.includes('/payment/config')) data = { enabled: false, providers: [], payment_methods: [] }
    else if (path.includes('/system/')) data = { current_version: 'preview', latest_version: 'preview', has_update: false }
    await route.fulfill({ json: { code: 0, data } })
  })
}

async function capture(page: Page, name: string, project: string) {
  await mkdir('.impeccable/review', { recursive: true })
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: `.impeccable/review/${name}-${project}.png`, fullPage: true, animations: 'disabled' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
}

for (const dark of [false, true]) {
  test(`announcement dialog recovery, reading and keyboard focus (${dark ? 'dark' : 'light'})`, async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await prepare(page, 'user', dark)
    const title = '系统维护与服务升级通知 / Scheduled maintenance and service updates'
    const notices = [1, 2, 3].map(id => ({ id, title: id === 1 ? title : `公告 ${id} / Notice ${id}`, content: '# 服务更新\n\n请查看以下调整。\n\n- 保留现有接入方式\n- 升级完成后恢复使用\n\n```json\n{"workspace":"' + 'long-value-'.repeat(20) + '"}\n```\n\n| 项目 | 状态 |\n| --- | --- |\n| API 服务 | 正常 |\n\n<script>window.__announcementInjected = true</script>', notify_mode: 'silent', read_at: null as string | null, created_at: timestamp, updated_at: timestamp }))
    const wideTable = ['| ' + Array.from({ length: 12 }, (_, i) => `Column ${i + 1}`).join(' | ') + ' |', '| ' + Array(12).fill('---').join(' | ') + ' |', '| ' + Array(12).fill('Wide table content').join(' | ') + ' |'].join('\n')
    notices.forEach(notice => { notice.content += '\n\n' + wideTable })
    let failList = true
    let empty = false
    let failRead = true
    const reads: number[] = []
    await page.route(/\/api\/v1\/announcements(?:\?|$)/, route => failList
      ? route.fulfill({ status: 503, json: { message: 'Preview unavailable' } })
      : route.fulfill({ json: { code: 0, data: empty ? [] : notices } }))
    await page.route(/\/api\/v1\/announcements\/\d+\/read$/, async route => {
      const id = Number(new URL(route.request().url()).pathname.split('/').at(-2))
      reads.push(id)
      if (failRead && id !== 3) return route.fulfill({ status: 503, json: { message: 'Preview unavailable' } })
      notices.find(item => item.id === id)!.read_at = new Date().toISOString()
      return route.fulfill({ json: { code: 0, data: { message: 'ok' } } })
    })
    await page.goto('/keys')
    const bell = page.locator('.announcement-bell')
    await bell.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toHaveCount(1)
    await expect(dialog.locator('.announcement-error')).toBeVisible()
    await expect(dialog.getByText('暂无公告', { exact: true })).toHaveCount(0)
    failList = false
    await dialog.getByRole('button', { name: '重新加载' }).click()
    const row = dialog.getByRole('button', { name: new RegExp(title.split(' / ')[0]) })
    await expect(row).toBeVisible()
    await expect(bell).toHaveAttribute('aria-label', '公告，3 条未读')
    await capture(page, `announcements-list-${dark ? 'dark' : 'light'}`, info.project.name)
    await row.focus()
    await page.keyboard.press('Enter')
    await expect(dialog).toHaveCount(1)
    await expect(dialog.locator('.announcement-error-text')).toContainText('未能标记为已读')
    await expect(dialog.locator('.markdown-body')).toContainText('服务更新')
    expect(await page.evaluate(() => (window as Window & { __announcementInjected?: boolean }).__announcementInjected)).toBeUndefined()
    const tableSizes = await dialog.locator('.announcement-table-scroll').evaluateAll(wrappers => wrappers.map(wrapper => {
      const table = wrapper.querySelector('table')!
      const lastCell = table.querySelector('tbody tr')!.lastElementChild!
      return { viewport: wrapper.clientWidth, content: wrapper.scrollWidth, table: table.getBoundingClientRect().width, cellRight: lastCell.getBoundingClientRect().right, tableRight: table.getBoundingClientRect().right }
    }))
    expect(Math.abs(tableSizes[0].table - tableSizes[0].viewport)).toBeLessThanOrEqual(2)
    expect(Math.abs(tableSizes[0].cellRight - tableSizes[0].tableRight)).toBeLessThanOrEqual(2)
    expect(tableSizes[1].content).toBeGreaterThan(tableSizes[1].viewport)
    await dialog.locator('.announcement-table-scroll').nth(1).evaluate(element => { element.scrollLeft = 100 })
    expect(await dialog.locator('.announcement-table-scroll').nth(1).evaluate(element => element.scrollLeft)).toBeGreaterThan(0)
    await capture(page, `announcements-detail-${dark ? 'dark' : 'light'}`, info.project.name)
    await page.keyboard.press('Escape')
    await expect(row).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(dialog.locator('.announcement-error-text')).toBeVisible()
    failRead = false
    await dialog.getByRole('button', { name: '标记已读', exact: true }).click()
    await expect(row).toBeFocused()
    await expect(bell).toHaveAttribute('aria-label', '公告，2 条未读')
    failRead = true
    await dialog.getByRole('button', { name: '全部已读', exact: true }).click()
    await expect(dialog.locator('.announcement-error-text')).toContainText('部分公告未能标记为已读')
    await expect(dialog.locator('.announcement-row')).toHaveCount(3)
    await expect(bell).toHaveAttribute('aria-label', '公告，1 条未读')
    failRead = false
    await dialog.getByRole('button', { name: '全部已读', exact: true }).click()
    await expect(bell).toHaveAttribute('aria-label', '公告')
    expect(reads.filter(id => id === 2)).toHaveLength(2)
    expect(reads.filter(id => id === 3)).toHaveLength(1)
    await expect(dialog.getByRole('button', { name: '刷新', exact: true })).toBeFocused()
    failList = true
    await dialog.getByRole('button', { name: '刷新', exact: true }).click()
    await expect(dialog.locator('.announcement-error')).toContainText('当前显示上次加载的公告')
    await expect(dialog.locator('.announcement-row')).toHaveCount(3)
    const close = dialog.locator('.modal-header button')
    await close.focus()
    await page.keyboard.press('Shift+Tab')
    await expect(dialog.locator('.announcement-footer button')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(close).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(bell).toBeFocused()
    failList = false
    await page.evaluate(() => localStorage.setItem('sub2api_locale', 'en'))
    await page.reload()
    await bell.click()
    await expect(dialog).toContainText('3 announcements, 0 unread')
    await capture(page, `announcements-list-${dark ? 'dark' : 'light'}-en`, info.project.name)
    await dialog.locator('.announcement-row').first().click()
    await expect(dialog.getByRole('button', { name: 'Back to announcements', exact: true })).toHaveCount(2)
    await capture(page, `announcements-detail-${dark ? 'dark' : 'light'}-en`, info.project.name)
    await page.keyboard.press('Escape')
    empty = true
    await dialog.getByRole('button', { name: 'Refresh', exact: true }).click()
    await expect(dialog).toContainText('No announcements')
    expect(errors).toEqual([])
  })
}

for (const dark of [false, true]) {
  test(`subscriptions quota details, retry and renewal (${dark ? 'dark' : 'light'})`, async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await prepare(page, 'user', dark, false, { payment_enabled: true })
    const now = Date.now()
    const group = { id: 42, name: '日常开发与数据分析订阅 / Development and analytics workspace', platform: 'openai', description: '团队日常开发使用的订阅，保留高峰倍率与不同周期的额度说明。', rate_multiplier: 1.2, peak_rate_enabled: true, peak_start: '14:00', peak_end: '18:00', peak_rate_multiplier: 2, daily_limit_usd: 10, weekly_limit_usd: 50, monthly_limit_usd: 100 }
    const base = { id: 1, user_id: 91, group_id: 42, status: 'active', starts_at: new Date(now - 7 * 86400000).toISOString(), expires_at: new Date(now + 2 * 86400000).toISOString(), daily_usage_usd: 12, weekly_usage_usd: 35, monthly_usage_usd: 40, daily_window_start: new Date(now - 25 * 3600000).toISOString(), weekly_window_start: null, monthly_window_start: new Date(now - 86400000).toISOString(), created_at: timestamp, updated_at: timestamp, group }
    const subscriptions = [
      base,
      { ...base, id: 2, group_id: 43, expires_at: null, group: { ...group, id: 43, name: '无限额度订阅 / Unlimited', description: '', daily_limit_usd: null, weekly_limit_usd: null, monthly_limit_usd: null } },
      { ...base, id: 3, group_id: 44, status: 'expired', expires_at: timestamp, group: { ...group, id: 44, name: '已过期套餐 / Expired plan' } },
      { ...base, id: 4, group: undefined },
      { ...base, id: 5, starts_at: new Date(now - 3600000).toISOString(), expires_at: new Date(now + 2 * 3600000).toISOString(), daily_usage_usd: 1, group: { ...group, name: '单日额度 / One-time quota', weekly_limit_usd: null, monthly_limit_usd: null } },
    ]
    let fail = true
    let empty = false
    await page.route(/\/api\/v1\/subscriptions(?:\?|$)/, route => fail
      ? route.fulfill({ status: 503, json: { message: 'Preview unavailable' } })
      : route.fulfill({ json: { code: 0, data: empty ? [] : subscriptions } }))
    await page.goto('/subscriptions')
    await expect(page.locator('.subscriptions-error')).toBeVisible()
    await expect(page.locator('.subscriptions-empty')).toHaveCount(0)
    fail = false
    await page.locator('.subscriptions-error button').click()
    await expect(page.locator('.subscription-card')).toHaveCount(5)
    const first = page.locator('.subscription-card').first()
    await expect(first.getByRole('progressbar', { name: '每日' })).toHaveAttribute('aria-valuenow', '10')
    await expect(first).toContainText('本周期额度已用完')
    await expect(first).toContainText('周期已结束，下次使用时重置')
    await expect(first).toContainText('等待首次使用')
    await expect(first.getByRole('link', { name: '续费', exact: true })).toHaveAttribute('href', '/purchase?tab=subscription&group=42')
    await expect(page.locator('.subscription-card').nth(1)).toContainText('该订阅无用量限制')
    await expect(page.locator('.subscription-card').nth(2).locator('.subscription-expiration')).toContainText('2026')
    await expect(page.locator('.subscription-card').nth(2).getByRole('link')).toHaveCount(0)
    await expect(page.locator('.subscription-card').nth(3)).toContainText('暂时无法获取此订阅的分组和额度信息')
    await expect(page.locator('.subscription-card').nth(3)).not.toContainText('无限制')
    await expect(page.locator('.subscription-card').nth(4)).toContainText('额度将在')
    await capture(page, `subscriptions-${dark ? 'dark' : 'light'}`, info.project.name)
    fail = true
    await page.locator('.subscriptions-toolbar button').click()
    await expect(page.locator('.subscriptions-error')).toContainText('当前保留上次加载的信息')
    await expect(page.locator('.subscription-card')).toHaveCount(5)
    fail = false
    await page.locator('.subscriptions-error button').click()
    await expect(page.locator('.subscriptions-error')).toHaveCount(0)
    await page.evaluate(() => localStorage.setItem('sub2api_locale', 'en'))
    await page.reload()
    await expect(page.locator('.subscriptions-page')).toContainText('5 subscriptions')
    await expect(page.locator('.subscription-card').first()).toContainText('Quota exhausted for this period')
    await capture(page, `subscriptions-${dark ? 'dark' : 'light'}-en`, info.project.name)
    empty = true
    await page.locator('.subscriptions-toolbar button').click()
    await expect(page.locator('.subscriptions-empty')).toBeVisible()
    await expect(page.locator('.subscriptions-empty a')).toHaveAttribute('href', '/purchase?tab=subscription')
    expect(errors).toEqual([])
  })
}

test('subscriptions hide renewal when payments are disabled', async ({ page }) => {
  await prepare(page, 'user')
  let empty = false
  await page.route(/\/api\/v1\/subscriptions(?:\?|$)/, route => route.fulfill({ json: { code: 0, data: empty ? [] : [{ id: 1, group_id: 1, status: 'active', expires_at: null, group: { name: 'Preview plan', platform: 'openai' } }] } }))
  await page.goto('/subscriptions')
  await expect(page.locator('.subscription-card')).toHaveCount(1)
  await expect(page.locator('.subscriptions-page a[href^="/purchase"]')).toHaveCount(0)
  empty = true
  await page.locator('.subscriptions-toolbar button').click()
  await expect(page.locator('.subscriptions-empty')).toBeVisible()
  await expect(page.locator('.subscriptions-page a[href^="/purchase"]')).toHaveCount(0)
})

for (const dark of [false, true]) {
  test(`API key filters, recovery and column keyboard controls (${dark ? 'dark' : 'light'})`, async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await prepare(page, 'user', dark, true)
    let failKeys = true
    let failUsage = true
    await page.route(/\/api\/v1\/keys(?:\?|$)/, route => {
      if (failKeys) return route.fulfill({ status: 503, json: { message: 'Preview unavailable' } })
      const search = new URL(route.request().url()).searchParams.get('search')
      const items = search ? [] : sampleKeys
      return route.fulfill({ json: { code: 0, data: { items, total: items.length, page: 1, page_size: 20, pages: items.length ? 1 : 0 } } })
    })
    await page.route('**/api/v1/usage/dashboard/api-keys-usage', route => failUsage
      ? route.fulfill({ status: 503, json: { message: 'Preview unavailable' } })
      : route.fulfill({ json: { code: 0, data: { stats: { 1: { today_actual_cost: 0.125, total_actual_cost: 2.5 } } } } }))
    await page.goto('/keys')
    await expect(page.locator('.keys-load-error')).toBeVisible()
    await expect(page.getByText('暂无 API 密钥', { exact: true })).toHaveCount(0)
    failKeys = false
    await page.locator('.keys-load-error button').click()
    await expect(page.getByText(sampleKeys[0].name, { exact: true })).toBeVisible()
    await expect(page.locator('.keys-usage-retry').first()).toBeVisible()
    failUsage = false
    await page.locator('.keys-usage-retry').first().click()
    await expect(page.getByText('$0.1250', { exact: true })).toBeVisible()
    const columns = page.getByRole('button', { name: '列设置', exact: true })
    await columns.click()
    const columnCheckbox = page.locator('#keys-column-options').getByRole('checkbox', { name: '上次使用时间', exact: true })
    await columnCheckbox.focus()
    await page.keyboard.press('Space')
    await expect(columnCheckbox).toBeChecked()
    await page.keyboard.press('Escape')
    await expect(columns).toBeFocused()
    await expect(columns).toHaveAttribute('aria-expanded', 'false')
    await page.getByRole('textbox', { name: '搜索', exact: true }).fill('no-matching-key')
    await expect(page.getByText('没有匹配的密钥', { exact: true })).toBeVisible()
    await capture(page, `keys-filter-empty-${dark ? 'dark' : 'light'}`, info.project.name)
    await page.locator('.keys-reset').click()
    await expect(page.getByRole('textbox', { name: '搜索', exact: true })).toHaveValue('')
    await expect(page.getByText(sampleKeys[0].name, { exact: true })).toBeVisible()
    await page.evaluate(() => localStorage.setItem('sub2api_locale', 'en'))
    await page.reload()
    await expect(page.getByRole('button', { name: 'Create API Key', exact: true }).first()).toBeVisible()
    await capture(page, `keys-refined-${dark ? 'dark' : 'light'}-en`, info.project.name)
    expect(errors).toEqual([])
  })
}

test('user usage filters, recovery, analysis and keyboard tabs', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await prepare(page, 'user', false, true, { allow_user_view_error_requests: true })
  const usageRow = {
    id: 1, user_id: 91, api_key_id: 1, request_id: 'preview-usage',
    api_key: { name: sampleKeys[0].name }, group: { name: '日常工作 / Everyday workspace', platform: 'openai' },
    model: 'gpt-5.4', reasoning_effort: 'high', request_type: 'stream', stream: true,
    input_tokens: 1200, output_tokens: 340, cache_creation_tokens: 0, cache_read_tokens: 480,
    input_cost: 0.02, output_cost: 0.01, cache_creation_cost: 0, cache_read_cost: 0.001,
    total_cost: 0.031, actual_cost: 0.0155, rate_multiplier: 0.5,
    image_count: 0, billing_type: 0, billing_mode: 'token', first_token_ms: 250,
    duration_ms: 1420, inbound_endpoint: '/v1/responses', created_at: timestamp,
  }
  let failLogs = true
  let failErrors = true
  let empty = false
  await page.route(/\/api\/v1\/usage(?:\?|$)/, route => {
    if (failLogs) return route.fulfill({ status: 503, json: { message: 'Preview unavailable' } })
    return route.fulfill({ json: { code: 0, data: { items: empty ? [] : [usageRow], total: empty ? 0 : 1, page: 1, page_size: 20, pages: empty ? 0 : 1 } } })
  })
  await page.route('**/api/v1/usage/stats?*', route => route.fulfill({ json: { code: 0, data: {
    total_requests: 128, total_tokens: 256000, total_input_tokens: 180000, total_output_tokens: 26000,
    total_cache_tokens: 50000, total_actual_cost: 4.5, total_cost: 9, average_duration_ms: 1420, endpoints: [],
  } } }))
  await page.route('**/api/v1/usage/dashboard/models?*', route => route.fulfill({ json: { code: 0, data: { models: [{
    model: 'gpt-5.4', requests: 128, total_tokens: 256000, actual_cost: 4.5, cost: 9,
  }] } } }))
  await page.route('**/api/v1/usage/errors?*', route => {
    if (failErrors) return route.fulfill({ status: 503, json: { message: 'Preview unavailable' } })
    return route.fulfill({ json: { code: 0, data: { items: [], total: 0, page: 1, page_size: 20, pages: 0 } } })
  })
  await page.goto('/usage')
  await expect(page.locator('.usage-record-error')).toBeVisible()
  failLogs = false
  await page.locator('.usage-record-error button').click()
  await expect(page.locator('.usage-record-error')).toHaveCount(0)
  await expect(page.locator('.usage-detail').getByText('gpt-5.4', { exact: true })).toBeVisible()
  await expect(page.locator('#usage-charts')).toBeHidden()
  await capture(page, 'usage-records', info.project.name)

  await page.getByRole('button', { name: '更多筛选', exact: true }).click()
  await page.getByRole('button', { name: '计费类型', exact: true }).click()
  await page.getByRole('option', { name: '钱包余额', exact: true }).click()
  await expect(page.getByRole('button', { name: /更多筛选/ })).toContainText('1')
  await page.getByRole('button', { name: /更多筛选/ }).click()
  await expect(page.locator('#usage-advanced-filters')).toBeHidden()
  await page.getByRole('button', { name: '重置', exact: true }).click()
  await expect(page.locator('.usage-filter-count')).toHaveCount(0)
  await page.getByTestId('usage-column-settings').click()
  await page.getByTestId('usage-column-toggle-model').focus()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('usage-column-settings')).toBeFocused()
  await expect(page.locator('#usage-column-options')).toHaveCount(0)

  await page.getByRole('button', { name: '展开用量分析', exact: true }).click()
  await expect(page.locator('#usage-charts')).toBeVisible()
  await expect(page.locator('#usage-charts canvas').first()).toBeVisible()
  await expect.poll(async () => (await page.locator('#usage-charts canvas').first().boundingBox())?.width ?? 0).toBeGreaterThan(100)
  // Canvas drawing animations continue independently of CSS screenshot settings.
  await page.waitForTimeout(1100)
  await capture(page, 'usage-analysis', info.project.name)
  await page.getByRole('button', { name: '收起用量分析', exact: true }).click()
  await page.getByRole('tab', { name: '用量明细', exact: true }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: '错误请求', exact: true })).toBeFocused()
  await expect(page.locator('.usage-record-error')).toBeVisible()
  failErrors = false
  await page.locator('.usage-record-error button').click()
  await expect(page.locator('.usage-record-error')).toHaveCount(0)
  await expect(page.locator('#usage-filter-category')).toBeVisible()
  await capture(page, 'usage-errors', info.project.name)
  await page.getByRole('tab', { name: '错误请求', exact: true }).press('Home')
  await expect(page.getByRole('tab', { name: '用量明细', exact: true })).toBeFocused()

  await page.evaluate(() => document.documentElement.classList.add('dark'))
  await capture(page, 'usage-dark', info.project.name)
  await page.setViewportSize({ width: info.project.name === 'mobile' ? 320 : 900, height: 1000 })
  await page.addInitScript(() => localStorage.setItem('sub2api_locale', 'en'))
  await page.reload()
  await expect(page.getByRole('button', { name: 'Show usage analysis' })).toBeVisible()
  await capture(page, 'usage-english-narrow', info.project.name)
  empty = true
  await page.getByRole('button', { name: 'Refresh', exact: true }).click()
  await expect(page.locator('.usage-record-count')).toContainText('Records: 0')
  await expect(page.locator('.usage-record-error')).toHaveCount(0)
  await capture(page, 'usage-empty', info.project.name)
  expect(errors).toEqual([])
})

test('homepage, theme and login navigation', async ({ page }, info) => {
  await prepare(page)
  await page.goto('/home')
  await expect(page.locator('.welcome-studio')).toBeVisible()
  await expect(page.locator('h1')).toContainText('找到适合你的 AI')
  await expect(page.locator('body')).not.toContainText('Subscription to API')
  await expect(page.locator('pre')).toHaveCount(0)
  await page.getByRole('tab', { name: '编程辅助', exact: true }).click()
  await expect(page.getByRole('tabpanel')).toContainText('复杂的问题')
  await page.getByRole('tab', { name: '编程辅助', exact: true }).press('End')
  await expect(page.getByRole('tab', { name: '学习研究', exact: true })).toBeFocused()
  await expect(page.getByRole('tabpanel')).toContainText('好奇心')
  await page.getByRole('tab', { name: '内容创作', exact: true }).click()
  await capture(page, 'home', info.project.name)
  await page.getByRole('button', { name: '切换到深色模式' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await capture(page, 'home-dark', info.project.name)
  await page.locator('.landing-hero-links a').first().click()
  await expect(page).toHaveURL(/\/login/)
  await expect(page.locator('input[type="password"]')).toBeVisible()
  await capture(page, 'login', info.project.name)
})

test('table density changes rendered spacing and persists after reload', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Mobile uses record cards instead of table cells')
  await prepare(page, 'user', false, true)
  await page.goto('/keys')
  const header = page.locator('.table-wrapper th').first()
  const cell = page.locator('.table-wrapper tbody td').first()
  const row = page.locator('.table-wrapper tbody tr').first()
  const button = page.locator('.workspace-density')

  await expect(cell).toHaveCSS('padding-top', '16px')
  await expect(header).toHaveCSS('padding-top', '16px')
  const standardHeight = (await row.boundingBox())!.height
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await expect(cell).toHaveCSS('padding-top', '7px')
  await expect(cell).toHaveCSS('padding-bottom', '7px')
  await expect(header).toHaveCSS('padding-top', '9px')
  await expect(header).toHaveCSS('padding-bottom', '9px')
  expect((await row.boundingBox())!.height).toBeLessThan(standardHeight)

  await page.reload()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await expect(cell).toHaveCSS('padding-top', '7px')
  await expect(header).toHaveCSS('padding-top', '9px')
  await capture(page, 'keys-density-compact', info.project.name)

  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  await expect(cell).toHaveCSS('padding-top', '16px')
  await expect(cell).toHaveCSS('padding-bottom', '16px')
  await expect(header).toHaveCSS('padding-top', '16px')
  await expect(header).toHaveCSS('padding-bottom', '16px')
  await capture(page, 'keys-density-standard', info.project.name)
})

test('user dashboard, density persistence and API-key dialog', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await prepare(page, 'user')
  await page.goto('/dashboard')
  await expect(page.locator('.dashboard-metrics')).toBeVisible()
  await capture(page, 'dashboard', info.project.name)
  await page.goto('/keys')
  await expect(page.locator('.workspace-heading h1')).toBeVisible()
  await page.locator('.workspace-density').click()
  await expect(page.locator('html')).toHaveAttribute('data-table-density', 'compact')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-table-density', 'compact')
  await expect(page.locator('[data-tour="keys-create-btn"]')).toBeVisible()
  await capture(page, 'keys', info.project.name)
  await page.locator('[data-tour="keys-create-btn"]').first().click()
  await expect(page.locator('[data-tour="key-form-name"]')).toBeVisible()
  await capture(page, 'key-dialog', info.project.name)
  const closeButton = page.getByRole('button', { name: 'Close modal' })
  await closeButton.focus()
  await page.keyboard.press('Shift+Tab')
  await expect(page.locator('.modal-footer button').last()).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(closeButton).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-tour="keys-create-btn"]')).toBeFocused()
  expect(errors).toEqual([])
})

test('administrator settings sections and account management', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await prepare(page, 'admin', true)
  await page.goto('/admin/settings')
  await expect(page.locator('.settings-tab').first()).toBeVisible()
  await expect(page.locator('.settings-section:visible input').first()).toHaveValue('Sub2API')
  await expect(page.locator('.border-red-500')).toHaveCount(0)
  await capture(page, 'settings-dark', info.project.name)
  for (const section of ['security', 'users', 'gateway', 'features', 'email', 'payment', 'backup', 'agreement', 'general']) {
    await page.locator(`#settings-tab-${section}`).click()
    await expect(page.locator(`#settings-tab-${section}`)).toHaveAttribute('aria-selected', 'true')
  }
  await page.goto('/admin/accounts')
  await expect(page.locator('.workspace-heading h1')).toBeVisible()
  await capture(page, 'accounts-dark', info.project.name)
  // Lazy account creation must initialize on its first mount and reopen cleanly.
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.getByRole('button', { name: '添加账号', exact: true }).first().click()
    const dialog = page.getByRole('dialog', { name: '添加账号', exact: true })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'OpenAI', exact: true })).toBeVisible()
    await dialog.getByRole('button', { name: 'Close modal', exact: true }).click()
    await expect(dialog).toHaveCount(0)
  }
  expect(errors).toEqual([])
})

test('unauthenticated users cannot enter management', async ({ page }) => {
  await prepare(page)
  await page.goto('/admin/settings')
  await expect(page).toHaveURL(/\/login/)
})


test('populated records, keyboard sorting and mobile sorting', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await prepare(page, 'admin', false, true)
  await page.goto('/keys')
  await expect(page.getByText(sampleKeys[0].name, { exact: true })).toBeVisible()
  if (info.project.name === 'mobile') {
    const sortField = page.getByLabel('排序', { exact: true })
    await sortField.selectOption('name')
    await expect(sortField).toHaveValue('name')
    await page.getByRole('button', { name: '升序', exact: true }).click()
    await expect(page.getByRole('button', { name: '降序', exact: true })).toBeVisible()
  } else {
    const sortButton = page.getByRole('columnheader', { name: '名称', exact: true }).getByRole('button')
    await sortButton.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('columnheader', { name: '名称', exact: true })).toHaveAttribute('aria-sort', 'ascending')
    await page.keyboard.press('Space')
    await expect(page.getByRole('columnheader', { name: '名称', exact: true })).toHaveAttribute('aria-sort', 'descending')
  }
  await capture(page, 'keys-populated', info.project.name)
  await page.goto('/admin/accounts')
  await expect(page.getByText(sampleAccounts[0].name, { exact: true })).toBeVisible()
  await capture(page, 'accounts-populated', info.project.name)
  expect(errors).toEqual([])
})

test('profile sections preserve drafts and adapt to theme and viewport', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await prepare(page, 'user', false, false, {
    balance_low_notify_enabled: true, balance_low_notify_threshold: 5,
  })
  let english = false
  // The dev server may inject real settings into HTML after the init script.
  await page.route('**/profile', async route => {
    const response = await route.fetch()
    let body = (await response.text()).replace(/<script>window\.__APP_CONFIG__=.*?;<\/script>/s, '')
    if (english) body = body.replace('</head>', '<script>localStorage.setItem("sub2api_locale", "en")</script></head>')
    await route.fulfill({ response, body })
  })
  await page.route('**/api/v1/user/totp/status*', route => route.fulfill({ json: {
    code: 0, data: { enabled: false, feature_enabled: true },
  } }))
  await page.goto('/profile')
  const username = page.getByRole('textbox', { name: '用户名', exact: true })
  await expect(username).toHaveValue('Preview User')
  await username.fill('尚未保存的用户名')
  await capture(page, 'profile-basics', info.project.name)
  await page.getByRole('tab', { name: '账号安全', exact: true }).click()
  const password = page.getByLabel('当前密码', { exact: true })
  await password.fill('local-unsaved-draft')
  await expect(page.getByRole('heading', { name: '修改密码', exact: true })).toBeVisible()
  await capture(page, 'profile-security', info.project.name)
  await page.getByRole('tab', { name: '通知设置', exact: true }).click()
  await expect(page.locator('#balance-notify-threshold')).toBeVisible()
  await page.locator('#balance-notify-threshold').fill('12')
  await capture(page, 'profile-notifications', info.project.name)
  await page.getByRole('tab', { name: '基础资料', exact: true }).click()
  await expect(username).toHaveValue('尚未保存的用户名')
  await page.getByRole('tab', { name: '基础资料', exact: true }).press('ArrowRight')
  await expect(page.getByRole('tab', { name: '账号安全', exact: true })).toBeFocused()
  await expect(password).toHaveValue('local-unsaved-draft')
  await page.getByRole('tab', { name: '账号安全', exact: true }).press('End')
  await expect(page.locator('#balance-notify-threshold')).toHaveValue('12')
  await page.evaluate(() => document.documentElement.classList.add('dark'))
  await capture(page, 'profile-notifications-dark', info.project.name)
  await page.getByRole('tab', { name: '基础资料', exact: true }).click()
  await capture(page, 'profile-basics-dark', info.project.name)

  english = true
  const longUser = {
    ...user, username: 'LongDisplayName'.repeat(6),
    email: `${'long-address-'.repeat(5)}@example.com`, email_bound: true,
  }
  await page.route('**/api/v1/auth/me*', route => route.fulfill({ json: { code: 0, data: longUser } }))
  await page.setViewportSize({ width: info.project.name === 'mobile' ? 320 : 900, height: 1000 })
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Username', exact: true })).toHaveValue(longUser.username)
  await expect(page.locator('[data-testid="profile-overview-hero"]')).toContainText(longUser.email)
  await capture(page, 'profile-basics-english-long', info.project.name)
  await page.getByRole('tab', { name: 'Security', exact: true }).click()
  await capture(page, 'profile-security-english-narrow', info.project.name)
  expect(errors).toEqual([])
})

test('redemption feedback, history retry and paging work across viewports', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await prepare(page, 'user')
  let english = false
  await page.route('**/redeem', async route => {
    if (route.request().resourceType() !== 'document') return route.fallback()
    const response = await route.fetch()
    let body = (await response.text()).replace(/<script>window\.__APP_CONFIG__=.*?;<\/script>/s, '')
    if (english) body = body.replace('</head>', '<script>localStorage.setItem("sub2api_locale", "en")</script></head>')
    await route.fulfill({ response, body })
  })
  const currentUser = { ...user }
  await page.route('**/api/v1/auth/me*', route => route.fulfill({ json: { code: 0, data: currentUser } }))
  let failHistory = true
  let history = Array.from({ length: 21 }, (_, index) => ({
    id: index + 1, code: `PREVIEW-CODE-${index}`, type: ['balance', 'admin_balance', 'subscription'][index % 3],
    value: index % 3 === 1 ? -5 : 30, used_at: timestamp, validity_days: 30,
    group: { id: 1, name: '团队订阅 / Team subscription with a long group name' },
    notes: index === 1 ? '管理员调整余额 / Account balance adjustment' : '',
  }))
  const receivedCodes: string[] = []
  await page.route(/\/api\/v1\/redeem(?:\/history)?(?:\?|$)/, async route => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/history')) {
      if (failHistory) {
        failHistory = false
        return route.fulfill({ status: 503, json: { code: 503, message: 'History unavailable' } })
      }
      const pageNumber = Number(url.searchParams.get('page') || 1)
      const size = Number(url.searchParams.get('page_size') || 20)
      return route.fulfill({ json: { code: 0, data: {
        items: history.slice((pageNumber - 1) * size, pageNumber * size), total: history.length,
        page: pageNumber, page_size: size, pages: Math.ceil(history.length / size),
      } } })
    }
    const code = route.request().postDataJSON().code as string
    receivedCodes.push(code)
    if (code === 'INVALID') return route.fulfill({ status: 400, json: { code: 400, message: '兑换码已使用，请检查后重试。' } })
    const type = code.toLowerCase()
    if (type === 'balance') currentUser.balance += 20
    if (type === 'concurrency') currentUser.concurrency += 2
    history.unshift({
      id: 100 + receivedCodes.length, code, type, value: type === 'concurrency' ? 2 : 20,
      used_at: timestamp, validity_days: 30, group: { id: 1, name: '团队订阅' }, notes: '',
    })
    return route.fulfill({ json: { code: 0, data: {
      type, value: type === 'concurrency' ? 2 : 20, message: '兑换已到账',
      new_balance: currentUser.balance, new_concurrency: currentUser.concurrency,
      group_name: '团队订阅', validity_days: 30,
    } } })
  })
  await page.goto('/redeem')
  const input = page.getByRole('textbox', { name: '兑换码', exact: true })
  const submit = page.getByRole('button', { name: '兑换', exact: true })
  const closeToast = page.locator('.toast-container').getByRole('button', { name: '关闭', exact: true })
  await expect(submit).toBeDisabled()
  await input.fill('   ')
  await expect(submit).toBeDisabled()
  await expect(page.locator('.redeem-history [role="alert"]')).toBeVisible()
  await page.getByRole('button', { name: '请重试', exact: true }).click()
  await expect(page.locator('.redeem-history-row')).toHaveCount(20)
  await page.getByRole('button', { name: '下一页', exact: true }).click()
  await expect(page.locator('.redeem-history-row')).toHaveCount(1)
  await page.getByRole('button', { name: '上一页', exact: true }).click()
  await page.locator('.redeem-page-size select').selectOption('50')
  await expect(page.locator('.redeem-history-row')).toHaveCount(21)
  history = history.slice(0, 3)
  await page.reload()
  await expect(page.locator('.redeem-history-row')).toHaveCount(3)
  await input.fill('INVALID')
  await submit.click()
  await expect(page.locator('#redeem-error')).toContainText('兑换码已使用')
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await closeToast.click()
  await expect(closeToast).toHaveCount(0)
  await capture(page, 'redeem-error', info.project.name)
  for (const code of ['BALANCE', 'CONCURRENCY', 'SUBSCRIPTION']) {
    await input.fill(` ${code} `)
    await submit.click()
    await expect(page.locator('.redeem-feedback-success')).toContainText('兑换已到账')
    await expect(input).toHaveValue('')
    await expect(page.locator('.redeem-feedback-success')).toContainText(code === 'BALANCE' ? '$62.50' : code === 'CONCURRENCY' ? '7' : '团队订阅')
    await closeToast.click()
    await expect(closeToast).toHaveCount(0)
  }
  expect(receivedCodes).toEqual(['INVALID', 'BALANCE', 'CONCURRENCY', 'SUBSCRIPTION'])
  await expect(page.locator('.redeem-history-row')).toHaveCount(6)
  await capture(page, 'redeem-success', info.project.name)
  await page.evaluate(() => document.documentElement.classList.add('dark'))
  await capture(page, 'redeem-success-dark', info.project.name)
  english = true
  await page.setViewportSize({ width: info.project.name === 'mobile' ? 320 : 900, height: 1000 })
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Redeem Code', exact: true })).toBeVisible()
  await capture(page, 'redeem-english-narrow', info.project.name)
  history = []
  await page.reload()
  await expect(page.locator('.redeem-empty')).toContainText('Your redemption history will appear here')
  await capture(page, 'redeem-empty', info.project.name)
  expect(errors).toEqual([])
})

test('MCP connection displays the service address and revokes an app', async ({ page }, info) => {
  await prepare(page, 'user', info.project.name === 'mobile', false, { mcp_enabled: true })
  const resource = 'https://mcp.example.test/mcp'
  const grant = {
    id: 'local-preview', client_id: 'preview-client', client_name: 'Preview Assistant', scope: 'user',
    read_only: true, created_at: timestamp, expires_at: '2099-01-01T00:00:00Z',
    last_used_at: null, revoked_at: null, invalidated: false,
  }
  await page.route(/\/api\/v1\/user\/mcp\/config(?:\?|$)/, route => route.fulfill({ json: { code: 0, data: { resource } } }))
  await page.route(/\/api\/v1\/user\/mcp\/grants(?:\?|$)/, route => route.fulfill({ json: { code: 0, data: [grant] } }))
  await page.route('**/api/v1/user/mcp/grants/local-preview', route => route.fulfill({ json: { code: 0 } }))
  await page.goto('/settings/mcp')
  await expect(page.getByRole('textbox', { name: '服务地址' })).toHaveValue(resource)
  await expect(page.getByText(grant.client_name, { exact: true })).toBeVisible()
  await capture(page, 'mcp-connection', info.project.name)
  await page.getByRole('button', { name: `撤销授权 ${grant.client_name}` }).click()
  await expect(page.getByRole('dialog', { name: '撤销应用授权' })).toBeVisible()
  const request = page.waitForRequest(req => req.method() === 'DELETE' && req.url().endsWith('/mcp/grants/local-preview'))
  await page.getByTestId('confirm-revoke').click()
  await request
  await expect(page.getByText('已撤销', { exact: true })).toBeVisible()
})

test('settings drafts survive tab changes and cancelled navigation', async ({ page }, info) => {
  await prepare(page, 'admin')
  await page.goto('/admin/settings')
  const name = page.getByRole('textbox', { name: '站点名称', exact: true })
  await expect(name).toHaveValue('Sub2API')
  await name.fill('Unsaved workspace')
  await page.locator('#settings-tab-security').click()
  await expect(page.getByRole('switch', { name: '开放注册', exact: true })).toBeVisible()
  await page.locator('#settings-tab-general').click()
  await expect(name).toHaveValue('Unsaved workspace')
  async function navigate() {
    if (info.project.name === 'mobile') await page.locator('header button.lg\\:hidden').first().click()
    await page.locator('aside a[href="/admin/accounts"]').click()
  }
  await navigate()
  if (info.project.name === 'mobile') {
    await expect(page.locator('aside')).toHaveAttribute('inert', '')
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true)
  }
  await page.getByRole('button', { name: '继续编辑', exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/settings/)
  await expect(name).toHaveValue('Unsaved workspace')
  await navigate()
  await page.getByRole('button', { name: '放弃更改并离开', exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/accounts/)
})

test('mobile navigation traps focus and restores the trigger', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile')
  await prepare(page, 'admin')
  await page.goto('/keys')
  const trigger = page.locator('header button.lg\\:hidden').first()
  await trigger.click()
  await expect(page.locator('aside')).toHaveAttribute('aria-modal', 'true')
  const last = page.locator('aside button[aria-label="关闭"]')
  await last.focus()
  await page.keyboard.press('Tab')
  await expect(page.locator('aside a').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(page.locator('aside')).toHaveAttribute('inert', '')
})

for (const dark of [false, true]) {
  test(`upstream sync: permission key creation and Grok diagnostics (${dark ? 'dark' : 'light'})`, async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await prepare(page, 'admin', dark, true)
    const permission = { id: 'accounts.read', label: '读取账户', category: '账户', scope: 'account' }
    const secret = `adm_sc_local_preview_${'test'.repeat(20)}`
    let input: Record<string, unknown> | undefined
    await page.route(/\/api\/v1\/admin\/settings\/admin-api-key(?:\?|$)/, route => route.fulfill({ json: { code: 0, data: { exists: false, masked_key: '' } } }))
    await page.route(/\/api\/v1\/admin\/settings\/admin-api-keys(?:\?|$)/, async route => {
      if (route.request().method() === 'POST') {
        input = route.request().postDataJSON()
        await route.fulfill({ json: { code: 0, data: { key: secret, item: { ...input, id: 'preview-key', key_prefix: 'adm_sc_local', created_at: timestamp, updated_at: timestamp, revoked_at: null } } } })
      } else await route.fulfill({ json: { code: 0, data: { items: [], permissions: [permission] } } })
    })
    await page.goto('/admin/settings')
    await page.locator('#settings-tab-security').click()
    await expect(page.getByRole('heading', { name: '管理员访问密钥' })).toBeVisible()
    await expect(page.locator('.settings-section:visible details')).toHaveCount(0)
    await page.locator('[data-test="create"]').click()
    await page.locator('[data-test="name"]').fill('本地自动化测试密钥')
    await page.locator('input[value="accounts.read"]').check()
    await capture(page, `sync-access-key-form-${dark ? 'dark' : 'light'}`, info.project.name)
    await page.locator('[data-test="save"]').click()
    await expect(page.locator('code').filter({ hasText: secret })).toBeVisible()
    expect(input?.policy).toMatchObject({ rules: [expect.objectContaining({ permissions: ['accounts.read'], group_ids: [], all_groups: false })], global_permissions: [] })
    await capture(page, `sync-access-key-secret-${dark ? 'dark' : 'light'}`, info.project.name)
    await page.locator('[data-test="dismiss-secret"]').click()
    await expect(page.locator('code').filter({ hasText: secret })).toHaveCount(0)

    const account = { ...sampleAccounts[0], platform: 'grok', credentials: { base_url: 'https://api.x.ai/v1', model_mapping: { 'grok-4': 'grok-4' } }, grok_model_diagnostics: {
      state: 'fresh', endpoint: 'https://api.x.ai/v1/models', fetched_at: new Date().toISOString(), expires_at: new Date(Date.now() + 3600000).toISOString(), models: ['grok-4', 'grok-4-fast'], mappings: [{ requested: 'grok-4', upstream: 'grok-4', status: 'listed' }],
    } }
    await page.route('**/api/v1/admin/accounts?**', route => route.fulfill({ json: { code: 0, data: { items: [account], total: 1, page: 1, page_size: 20, pages: 1 } } }))
    await page.route(/\/api\/v1\/admin\/accounts\/1(?:\?|$)/, route => route.fulfill({ json: { code: 0, data: account } }))
    await page.goto('/admin/accounts')
    await page.getByRole('button', { name: '编辑', exact: true }).first().click()
    await expect(page.getByTestId('grok-model-diagnostics')).toBeVisible()
    await expect(page.getByTestId('grok-diagnostics-sync')).toBeVisible()
    await expect(page.getByTestId('sync-upstream-models')).toHaveCount(0)
    await page.getByTestId('grok-model-diagnostics').scrollIntoViewIfNeeded()
    await expect(page.getByTestId('grok-model-diagnostics')).toBeInViewport()
    await capture(page, `sync-grok-diagnostics-${dark ? 'dark' : 'light'}`, info.project.name)
    expect(errors).toEqual([])
  })
}

test('permission key editor isolates Enter from system settings submission', async ({ page }) => {
  await prepare(page, 'admin')
  let settingsWrites = 0
  let keyWrites = 0
  await page.route(/\/api\/v1\/admin\/settings\/admin-api-keys(?:\?|$)/, async route => {
    if (route.request().method() !== 'GET') keyWrites++
    await route.fulfill({ json: { code: 0, data: { items: [], permissions: [] } } })
  })
  await page.route(/\/api\/v1\/admin\/settings(?:\?|$)/, async route => {
    if (route.request().method() === 'PUT') {
      settingsWrites++
      await route.fulfill({ json: { code: 0, data: { ...settings, ...route.request().postDataJSON() } } })
    } else await route.fallback()
  })
  await page.goto('/admin/settings')
  await page.locator('#settings-tab-security').click()
  await page.locator('[data-test="create"]').click()
  await page.locator('[data-test="name"]').fill('独立的密钥草稿')
  await page.locator('[data-test="name"]').press('Enter')
  await page.waitForLoadState('networkidle')
  expect(settingsWrites).toBe(0)
  expect(keyWrites).toBe(0)
  await expect(page.locator('[data-test="name"]')).toHaveValue('独立的密钥草稿')
  // Textareas retain their native multiline editing behavior.
  const notes = page.getByRole('textbox', { name: '备注', exact: true })
  await notes.fill('第一行')
  await notes.press('End')
  await notes.press('Enter')
  await notes.pressSequentially('第二行')
  await expect(notes).toHaveValue('第一行\n第二行')
})

test('permission key drafts survive global saves and guard navigation', async ({ page }, info) => {
  await prepare(page, 'admin')
  await page.route(/\/api\/v1\/admin\/settings\/admin-api-keys(?:\?|$)/, route => route.fulfill({ json: { code: 0, data: { items: [], permissions: [] } } }))
  await page.route(/\/api\/v1\/admin\/settings(?:\?|$)/, async route => {
    if (route.request().method() === 'PUT') await route.fulfill({ json: { code: 0, data: { ...settings, ...route.request().postDataJSON() } } })
    else await route.fallback()
  })
  await page.goto('/admin/settings')
  await page.locator('#settings-tab-security').click()
  await page.locator('[data-test="create"]').click()
  const status = page.locator('.settings-save-bar [role="status"]')
  const name = page.locator('[data-test="name"]')
  await expect(status).toHaveText('设置已同步')
  await name.fill('未保存的密钥')
  await expect(status).toHaveText('有未保存的更改')
  await name.fill('')
  await expect(status).toHaveText('设置已同步')
  await name.fill('未保存的密钥')
  await page.locator('#settings-tab-general').click()
  await page.getByRole('textbox', { name: '站点名称', exact: true }).fill('Updated workspace')
  await page.getByRole('button', { name: '保存设置', exact: true }).click()
  await expect(page.getByRole('button', { name: '保存设置', exact: true })).toBeEnabled()
  await expect(status).toHaveText('有未保存的更改')
  await page.locator('#settings-tab-security').click()
  await expect(name).toHaveValue('未保存的密钥')
  async function navigate() {
    if (info.project.name === 'mobile') await page.locator('header button.lg\\:hidden').first().click()
    await page.locator('aside a[href="/admin/accounts"]').click()
  }
  await navigate()
  await expect(page.getByRole('button', { name: '继续编辑', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '继续编辑', exact: true }).click()
  await expect(name).toHaveValue('未保存的密钥')
  await expect(page).toHaveURL(/\/admin\/settings/)
  await navigate()
  await page.getByRole('button', { name: '放弃更改并离开', exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/accounts/)
})
