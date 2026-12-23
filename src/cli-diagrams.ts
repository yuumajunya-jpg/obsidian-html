import { chromium, Browser } from 'playwright-core';
import { drawDiagram } from './diagram';

export function cliDiagrams() {
  let browser: Browser | undefined;
  async function openPage() {
    const executablePath = process.env.OBSIDIAN_HTML_BROWSER;
    if (executablePath) browser = await chromium.launch({ executablePath });
    else {
      for (const channel of ['msedge', 'chrome', undefined]) {
        try {
          browser = await chromium.launch({ channel });
          break;
        } catch { /* Try the next locally installed browser. */ }
      }
    }
    if (!browser) throw new Error('Mermaid の変換には Edge または Chrome が必要です。');
    const page = await browser.newPage({ offline: true });
    await page.addScriptTag({ path: require.resolve('mermaid/dist/mermaid.min.js') });
    return page;
  }
  let page: ReturnType<typeof openPage> | undefined;
  return {
    async render(source: string, theme: string) {
      page ??= openPage();
      return (await page).evaluate(drawDiagram, { source, theme });
    },
    async close() { await browser?.close(); },
  };
}
