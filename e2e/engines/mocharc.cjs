/**
 * Runs the specs that need no wdi5 in the engine of another browser: WebKit,
 * which is Safari, and Firefox.
 *
 *     npm run test:engine                     # WebKit
 *     UI5_ENGINE=firefox npm run test:engine  # Firefox
 *
 * They are the very same files WebdriverIO runs in Chrome. The setup gives
 * them what they use of it, on top of Playwright - WebdriverIO only drives a
 * Safari that is installed, which there is none of outside of a Mac.
 */

module.exports = {
	require: ["./e2e/engines/setup.js"],
	// scripts/pictures.mjs says where the pictures go, and wants nothing else
	spec: process.env.PICTURES
		? ["./e2e/pictures/*.test.js"]
		: [
				"./e2e/unit.test.js",
				"./e2e/single-control.test.js",
				"./e2e/touch.test.js",
				"./e2e/devices.test.js",
				"./e2e/look/*.test.js",
			],
	// makes pictures for people to look at, there is nothing in it to check
	ignore: ["**/look/shots.test.js"],
	// a browser of its own for every file, as with WebdriverIO
	parallel: true,
	jobs: 3,
	timeout: 180000,
};
