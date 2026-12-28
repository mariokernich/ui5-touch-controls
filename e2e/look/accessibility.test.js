/**
 * Lets axe-core look at the controls in every theme: names, roles, states and
 * contrast, after the rules of WCAG 2.2, levels A and AA.
 */

const { readFileSync } = require("node:fs");

const { OWN_ROWS, open } = require("./page");

const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const THEMES = [
	"sap_horizon",
	"sap_horizon_dark",
	"sap_horizon_hcb",
	"sap_horizon_hcw",
	"sap_fiori_3",
	"sap_fiori_3_dark",
	"sap_fiori_3_hcb",
	"sap_fiori_3_hcw",
];

/** the controls that open a list, and what is tapped for it */
const PICKERS = { Select: ".sizedSelectFrame", ComboBox: ".sizedComboBoxArrow" };

/**
 * What axe finds inside of the given elements, one line for each.
 *
 * The colors are those of the theme, and some of SAP's own are paler than WCAG
 * asks for - the white on a red button of Horizon among them. A pair of colors
 * the sap.m originals on the page have as well is therefore no finding: what
 * counts is that no control of the library is harder to read than its original.
 */
async function check(selector) {
	await browser.execute((source) => {
		if (!window.axe) {
			// a script element would need a rule of its own on a page with a CSP
			new Function(source).call(window);
		}
	}, AXE);

	return await browser.execute(
		async (include, tags) => {
			const { violations } = await window.axe.run(
				{ include: [include] },
				{ runOnly: { type: "tag", values: tags }, resultTypes: ["violations"] },
			);

			// axe says nothing about the buttons of sap.m, as they have layers it
			// cannot look through, so their colors are read here
			const hex = (color) =>
				`#${color.match(/[\d.]+/g).slice(0, 3).map((part) => Number(part).toString(16).padStart(2, "0")).join("")}`;
			const ofTheTheme = new Set();
			for (const element of document.querySelectorAll(".touchTestOriginal .touchTestControls *")) {
				let below = element;
				while (below && /^(transparent|rgba\(.*, 0\))$/.test(getComputedStyle(below).backgroundColor)) {
					below = below.parentElement;
				}
				if (below) {
					ofTheTheme.add(`${hex(getComputedStyle(element).color)} on ${hex(getComputedStyle(below).backgroundColor)}`);
				}
			}

			const isOfTheTheme = ({ any }) =>
				ofTheTheme.has(`${any[0]?.data?.fgColor} on ${any[0]?.data?.bgColor}`);
			// a color that is written into the test case
			const isOfTheCase = ({ html }) => /class="sizedText.* style="[^"]*\bcolor:/.test(html);
			const describe = (id, node) => {
				const element = document.querySelector(node.target.at(-1));
				const card = element?.closest(".touchTestCard")?.querySelector("h2")?.textContent;
				const row = element?.closest(".touchTestRow")?.querySelector(".touchTestCaption")?.textContent;
				const why = [...node.any, ...node.all, ...node.none].map(({ message }) => message).join("; ");
				return `${id}: ${card} / ${row} / ${node.target.join(" ")}: ${why}`;
			};

			return violations.flatMap(({ id, nodes }) =>
				nodes
					.filter((node) => id !== "color-contrast" || !(isOfTheTheme(node) || isOfTheCase(node)))
					.map((node) => describe(id, node)),
			);
		},
		selector,
		TAGS,
	);
}

describe("a screen reader and a weak eye get along with the controls", () => {
	for (const theme of THEMES) {
		it(`in ${theme}`, async () => {
			await open({ theme });
			expect(await check(`${OWN_ROWS} .touchTestControls`)).toEqual([]);
		});

		for (const [name, opener] of Object.entries(PICKERS)) {
			it(`and the open list of a ${name} there`, async () => {
				await browser.$$(`${OWN_ROWS} ${opener}`)[0].click();
				await browser.$(`.sized${name}Popover [role=listbox]`).waitForDisplayed();

				expect(await check(`.sized${name}Popover`)).toEqual([]);
				expect(await check(`.sized${name}Expanded`)).toEqual([]);

				await browser.execute((frame) => {
					const field = document.querySelector(frame).closest("[data-sap-ui]");
					sap.ui.getCore().byId(`${field.id}-popover`).close();
				}, `.sized${name}Expanded`);
				await browser.$(`.sized${name}Popover`).waitForDisplayed({ reverse: true });
			});
		}
	}

	it("and a fault that is put there on purpose is found", async () => {
		await browser.execute(() => {
			document.body.insertAdjacentHTML(
				"beforeend",
				'<div id="touchLookFault"><button></button><p style="color:#bbb;background:#fff">pale</p></div>',
			);
		});
		const found = await check("#touchLookFault");

		expect(found.map((line) => line.split(":")[0]).sort()).toEqual(["button-name", "color-contrast"]);
	});
});
