/**
 * Takes a picture of every group of controls, in a light and a dark theme.
 * Only runs with LOOK_SHOTS, which names the folder they go to.
 */

const { mkdirSync } = require("node:fs");
const { join, resolve } = require("node:path");

const { open, settle } = require("./page");

const FOLDER = resolve(process.env.LOOK_SHOTS ?? "coverage/look");

describe("the pictures of the controls", () => {
	before(() => {
		mkdirSync(FOLDER, { recursive: true });
	});

	for (const theme of (process.env.LOOK_THEMES ?? "sap_horizon,sap_horizon_dark").split(",")) {
		for (const width of (process.env.LOOK_WIDTHS ?? "1280").split(",").map(Number)) {
			it(`are taken in ${theme} at ${width} px`, async () => {
				await open({ theme, width });
				for (const group of await $$(".touchTestGroup")) {
					const title = await group.$("h1").getText();
					const name = title.toLowerCase().replace(/\W+/g, "-");
					// only what is on the screen gets into the picture
					const { height } = await group.getSize();
					await browser.setViewport({ width, height: Math.ceil(height) + 200 });
					await group.scrollIntoView();
					await settle();
					await group.saveScreenshot(join(FOLDER, `${name}-${theme}-${width}.png`));
				}
			});
		}
	}
});
