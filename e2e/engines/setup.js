/**
 * The part of WebdriverIO the specs use, on top of Playwright - see
 * mocharc.cjs. Whatever a spec needs beyond this is missing here, and fails.
 */

const { expect } = require("expect");
const playwright = require("playwright");

const { config } = require("../../wdio.conf.js");

const NAME = (process.env.UI5_ENGINE || "webkit").toLowerCase();

const DESKTOP = { viewport: { width: 1400, height: 1000 } };

/** what each engine can be: Firefox has no phone, and no Mac a touch screen */
const DEVICES = {
	webkit: {
		desktop: DESKTOP,
		phone: playwright.devices["iPhone 15"],
		tablet: playwright.devices["iPad (gen 11)"],
	},
	firefox: {
		desktop: DESKTOP,
		"touch screen": { ...DESKTOP, hasTouch: true },
	},
	// for the pictures; everything else is what WebdriverIO does in Chrome
	chrome: {
		desktop: DESKTOP,
	},
}[NAME];

/** the browser, and the page all of the calls below go to */
let running;
let page;

/** An element, looked up anew with every call. */
class Element {
	constructor(locator) {
		this.locator = locator;
	}

	click() {
		return this.locator.click();
	}

	moveTo() {
		return this.locator.hover({ force: true });
	}

	scrollIntoView(options) {
		return this.locator.evaluate(
			(element, how) => element.scrollIntoView(how),
			options,
		);
	}

	waitForDisplayed({ reverse = false } = {}) {
		return this.locator.waitFor({ state: reverse ? "hidden" : "visible" });
	}
}

/** All elements that fit: one of them by its index, or, awaited, the list. */
function all(selector) {
	const locator = page.locator(selector);

	return new Proxy(
		{},
		{
			get(target, key) {
				if (/^\d+$/.test(String(key))) {
					return new Element(locator.nth(Number(key)));
				}
				if (key === "then") {
					return (done, failed) =>
						locator
							.all()
							.then((found) => found.map((one) => new Element(one)))
							.then(done, failed);
				}
				throw new Error(`$$().${String(key)} is not in e2e/engines/setup.js`);
			},
		},
	);
}

const browser = {
	async url(path) {
		await page.goto(new URL(path, `${config.baseUrl}/`).href);
	},

	async execute(source, ...values) {
		const result = await page.evaluate(
			([code, args]) => new Function(`return (${code})`)()(...args),
			[
				source.toString(),
				await Promise.all(
					values.map((value) =>
						value instanceof Element ? value.locator.elementHandle() : value,
					),
				),
			],
		);
		// what WebDriver makes of it
		return result ?? null;
	},

	async waitUntil(condition, { timeout = 30000, interval = 100, timeoutMsg } = {}) {
		const end = Date.now() + timeout;

		for (;;) {
			const result = await condition();
			if (result) {
				return result;
			}
			if (Date.now() > end) {
				throw new Error(timeoutMsg ?? `not met within ${timeout} ms`);
			}
			await browser.pause(interval);
		}
	},

	pause: (time) => new Promise((resolve) => setTimeout(resolve, time)),

	setViewport: (size) => page.setViewportSize(size),

	async keys(keys) {
		for (const key of [keys].flat()) {
			await page.keyboard.press(key);
		}
	},

	$: (selector) => new Element(page.locator(selector).first()),
	$$: all,

	/** what e2e/device.js does in another way than with WebdriverIO */
	engine: {
		get page() {
			return page;
		},

		async become(device) {
			if (!(device in DEVICES)) {
				return false;
			}
			await page?.context().close();
			const context = await running.newContext({
				...DEVICES[device],
			});
			page = await context.newPage();
			return true;
		},

		/** what an argument of Chrome does in wdio.look.conf.js */
		reduceMotion: () => page.emulateMedia({ reducedMotion: "reduce" }),

		async tap({ x, y }, { pointerType, hold }) {
			// a finger of Playwright cannot stay down
			if (pointerType === "touch" && !hold) {
				await page.touchscreen.tap(x, y);
				return;
			}
			await page.mouse.move(x, y);
			await page.mouse.down();
			await browser.pause(hold);
			await page.mouse.up();
		},

		async draw([start, ...path]) {
			await page.mouse.move(start.x, start.y);
			await page.mouse.down();
			for (const { x, y } of path) {
				await page.mouse.move(x, y);
			}
			await page.mouse.up();
		},
	},
};

Object.assign(globalThis, { browser, expect, $: browser.$, $$: browser.$$ });

// once, before the files are handed out to the workers
exports.mochaGlobalSetup = () => config.onPrepare();
exports.mochaGlobalTeardown = () => config.onComplete();

// for every file
exports.mochaHooks = {
	async beforeAll() {
		// the Chrome that is installed, which is the one of WebdriverIO as well
		running =
			NAME === "chrome"
				? await playwright.chromium.launch({
						channel: "chrome",
						// drawn by the processor, which is the same every time
						args: ["--disable-gpu", "--disable-gpu-compositing", "--disable-partial-raster"],
					})
				: await playwright[NAME].launch();
		await browser.engine.become("desktop");
	},
	async afterAll() {
		await running?.close();
	},
};
