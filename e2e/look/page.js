/** What the specs in this folder share: opening the test page as they need it. */

const PAGE = "/test-resources/ui5/touch/controls/test.html";

/** the controls of the library on the test page, without the sap.m originals */
const OWN_ROWS = ".touchTestRow:not(.touchTestOriginal)";

/** Waits until UI5 has drawn what it was asked for and the fonts are there. */
async function settle() {
	await browser.execute(async () => {
		sap.ui.getCore().applyChanges();
		await document.fonts.ready;
		await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
	});
}

/** Opens the test page with all controls on it. */
async function open({ theme = "sap_horizon", width = 1280, rtl = false, language = "en" } = {}) {
	const query = new URLSearchParams({
		"sap-ui-theme": theme,
		"sap-ui-language": language,
		"sap-ui-rtl": String(rtl),
	});

	await browser.engine?.reduceMotion();
	await browser.setViewport({ width, height: 900 });
	await browser.url(`${PAGE}?${query}`);
	await browser.waitUntil(
		() =>
			browser.execute(
				(rows, name) =>
					Boolean(window.touchTestCases) &&
					document.querySelectorAll(rows).length > 50 &&
					document.documentElement.classList.contains(`sapUiTheme-${name}`),
				OWN_ROWS,
				theme,
			),
		{ timeout: 120000, interval: 200, timeoutMsg: `the test page did not come up in ${theme}` },
	);
	await settle();
}

module.exports = { OWN_ROWS, open, settle };
