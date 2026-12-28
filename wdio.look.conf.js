/**
 * WebdriverIO configuration for the checks of what the controls look like.
 *
 *     npm run test:look
 *
 * They measure the test page in a real browser: nothing sticks out, targets
 * are big enough, neighbours are level, the focus can be seen, and what a
 * screen reader is told is in order. The dev server and UI5_VERSION, UI5_PORT
 * and UI5_BASE_URL are those of wdio.conf.js.
 *
 * LOOK_SHOTS=<folder> writes a picture of every group of controls in a light
 * and a dark theme as well, for whoever wants to look at them.
 */

const { config } = require("./wdio.conf.js");

const [chrome] = config.capabilities;
const options = chrome["goog:chromeOptions"];

exports.config = {
	...config,
	specs: ["./e2e/look/*.test.js"],
	exclude: process.env.LOOK_SHOTS ? [] : ["./e2e/look/shots.test.js"],
	// the specs do not know of each other, so they may run side by side
	maxInstances: 3,
	capabilities: [
		{
			...chrome,
			"goog:chromeOptions": {
				...options,
				// a measurement must not depend on how far a movement has come
				args: [...options.args, "--force-prefers-reduced-motion"],
			},
		},
	],
	// the pages are opened by the specs, in one theme after the other, and a
	// page load takes the bridge of wdi5 with it
	services: [],
	wdi5: undefined,
};
