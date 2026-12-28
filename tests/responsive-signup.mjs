import assert from "node:assert/strict";

export async function checkSignupLayouts(browser, base) {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [844, 390],
    [1366, 768],
  ]) {
    const touch = width <= 844;
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
    });
    page.setDefaultTimeout(6500);
    const activate = (locator) => (touch ? locator.tap() : locator.click());
    const button = (name) => page.getByRole("button", { name, exact: true });
    const check = async () => {
      await page
        .getByRole("heading", {
          name: "Create your Client ID",
          level: 1,
        })
        .waitFor();
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      const size = width + "x" + height;
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        size + " overflow",
      );
      const submit = await button("Create Client ID").boundingBox();
      assert(submit.height >= 44, size + " submit size");
      if (height >= 568)
        assert(
          submit.y + submit.height <= height,
          size + " submit outside screen",
        );
      assert.equal(
        await page.locator(".login-photo").isVisible(),
        !touch,
        size + " image",
      );
      const email = page.locator("#signup-email");
      assert.equal(await email.inputValue(), "");
      assert.equal(await email.getAttribute("placeholder"), null);
      await email.fill("hello@office.example");
      assert(
        await email.evaluate(
          (input) =>
            input.checkValidity() &&
            parseFloat(getComputedStyle(input).fontSize) >= 16,
        ),
      );
    };
    try {
      await page.goto(base + "#Register");
      await check();
      await activate(button("Show password"));
      assert.equal(
        await page.locator("[name=password]").getAttribute("type"),
        "text",
      );
      await activate(button("Sign in"));
      await page.locator("#workspace-id").waitFor();
      assert.equal(
        await page.getByText(/Organisation login|Organisation ID/).count(),
        0,
      );
      await activate(button("Create Client ID"));
      await check();
    } finally {
      await page.close();
    }
  }
  console.log("Phone, landscape, tablet and laptop signup layouts passed");
}
