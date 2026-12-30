/**
 * Opens every page of the built demo application and checks that there is
 * something on it.
 *
 * A page whose controller, view or npm module is missing leaves the shell
 * standing and the page area empty - no error on the screen, and none in the
 * build. That is how the demo once went online without a single page.
 *
 * It does so on the UI5 release wdio.demo.conf.js hands over, which is picked in
 * the header the way a visitor does it.
 */

const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const INDEX = "/test-resources/ui5/touch/controls/index.html";

/**
 * UI5 asks for this file to find out which libraries a version has. A build of
 * the tooling does not write it, and UI5 does without.
 */
const NOT_BUILT = "resources/sap-ui-version.json";

/** the release this run is about */
const release = process.env.DEMO_RELEASE;

/** where the pages link the sources of a control to */
const SOURCES = "/ui5-touch-controls/blob/main/";

/** the routes, from the manifest the router itself reads */
const routes = JSON.parse(
	readFileSync(join(__dirname, "../../docs/manifest.json"), "utf8"),
)["sap.ui5"].routing.routes.map(({ name, pattern }) => ({ name, pattern }));

/** what the select in the header says, and the release that really runs */
function readRelease() {
	return browser.execute(() => {
		const id = document.querySelector("[id$='--ui5Release']")?.id;
		const select = id && sap.ui.require("sap/ui/core/Element")?.registry?.get(id);

		return {
			selected: select?.getSelectedKey() ?? "",
			text: select?.getSelectedItem()?.getText() ?? "",
			running: window.sap?.ui?.version ?? "",
		};
	});
}

/** Picks the release in the header. */
function pickRelease(key) {
	return browser.execute((wanted) => {
		const id = document.querySelector("[id$='--ui5Release']").id;
		const select = sap.ui.require("sap/ui/core/Element").registry.get(id);
		const item = select.getItemByKey(wanted);

		select.setSelectedItem(item);
		select.fireChange({ selectedItem: item });
	}, key);
}

/** what the page area shows, and every file the server did not have */
function readPage() {
	return browser.execute(() => {
		const area = document.querySelector("[id$='--pages']");
		const page = area?.querySelector(".sapMNavItem:not(.sapMNavItemHidden)");

		return {
			id: page?.id ?? "",
			text: page?.innerText.trim() ?? "",
			links: Array.from(page?.querySelectorAll("a[href]") ?? [], (link) => link.href),
			missing: performance
				.getEntriesByType("resource")
				.filter((entry) => entry.responseStatus === 404)
				.map((entry) => new URL(entry.name).pathname),
		};
	});
}

describe(`the built demo application on UI5 ${release}`, () => {
	before(async () => {
		await browser.url(INDEX);
		// UI5 itself comes first, and on a busy machine that is what takes long
		await $("[id$='--pages']").waitForExist({ timeout: 120000 });

		if ((await readRelease()).selected !== release) {
			await pickRelease(release);
			// an address of its own, so the page is loaded again
			await browser.waitUntil(
				async () => (await readRelease()).selected === release,
				{ timeout: 120000, timeoutMsg: `the demo does not start on UI5 ${release}` },
			);
			await $("[id$='--pages']").waitForExist({ timeout: 120000 });
		}
	});

	it("runs on the release that is picked", async () => {
		const { text, running } = await readRelease();

		expect(running.startsWith(`${release}.`)).toBe(true);
		expect(text).toBe(`UI5 ${running}`);
	});

	// neither fails a page: it is there, with texts, colors and states missing
	it("has the variables of the theme and the bindings of the views", async () => {
		const found = await browser.execute(() => {
			const back = Object.values(sap.ui.require("sap/ui/core/Element").registry.all()).find(
				(element) => element.getIcon?.() === "sap-icon://navigation-left-arrow",
			);

			return {
				linkColor: getComputedStyle(document.documentElement).getPropertyValue("--sapLinkColor"),
				// there is no page before the first one
				back: back.getEnabled(),
			};
		});

		expect(found).toEqual({ linkColor: expect.stringMatching(/\S/), back: false });
	});

	it("has routes to check", () => {
		expect(routes.length).toBeGreaterThan(20);
	});

	for (const { name, pattern } of routes) {
		it(`shows the page ${name}`, async () => {
			await browser.execute((hash) => {
				window.location.hash = hash;
			}, `#/${pattern}`);

			let page;
			const shown = await browser
				.waitUntil(
					async () => {
						page = await readPage();
						return page.id.endsWith(`--${name}`) && page.text.length > 100;
					},
					{ timeout: 30000, interval: 100 },
				)
				.catch(() => false);

			// all in one, so a page that is empty says what it is missing
			expect({
				shown,
				missing: page.missing.filter((path) => !path.endsWith(NOT_BUILT)),
				deadSources: page.links
					.filter((link) => link.includes(SOURCES))
					.map((link) => link.slice(link.indexOf(SOURCES) + SOURCES.length))
					.filter((path) => !existsSync(join(__dirname, "../..", path))),
			}).toEqual({ shown: true, missing: [], deadSources: [] });
		});
	}
});
