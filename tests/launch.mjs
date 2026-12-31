import { chromium } from "playwright-core";

// Other tests measure the page itself, so they start as returning visitors.
export async function launch(options) {
  const browser = await chromium.launch(options);
  const create = browser.newContext.bind(browser);
  const settle = (target) =>
    target.addInitScript(() => {
      try {
        localStorage.setItem("sphere-tours", '["all"]');
      } catch {}
    });
  browser.newContext = async (settings) => {
    const context = await create(settings);
    await settle(context);
    return context;
  };
  const page = browser.newPage.bind(browser);
  browser.newPage = async (settings) => {
    const tab = await page(settings);
    await settle(tab);
    return tab;
  };
  return browser;
}
