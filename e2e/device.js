/**
 * What the specs share that tap and type: making the browser look like another
 * device, putting a single control onto the test page, and a finger.
 *
 * They run in Chrome, through WebdriverIO, and in WebKit and Firefox as well,
 * see e2e/engines/setup.js. The two differ in how a device is emulated and in
 * how a finger comes down, which is why both are in here and nowhere else.
 */

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const PAGE = "test-resources/ui5/touch/controls/test.html";

/** the id of the element the control under test is placed into */
const HOST = "touchTestHost";

/** the controls of the library, as it lists them itself */
const NAMES = [
	...readFileSync(join(__dirname, "..", "src", "library.ts"), "utf8")
		.match(/controls: \[([^\]]*)\]/)[1]
		.matchAll(/"ui5\.touch\.controls\.(\w+)"/g),
].map((match) => match[1]);

/**
 * Puts one control onto the page, in place of the one before and of the cases
 * the page shows. The function that builds it runs in the page. It is handed
 * the classes by name, and a function that makes an event handler:
 * report("change", "value") notes "change" and the parameter "value".
 */
async function place(build, ...values) {
	const error = await browser.execute(
		(source, args, host, names) => {
			if (!document.getElementById(host)) {
				document.getElementById("content").style.display = "none";
				const element = document.createElement("div");
				element.id = host;
				element.className = "sapUiBody";
				element.style.cssText = "padding:16px";
				document.body.appendChild(element);
			}
			// the hint of a HoldButton stays longer than its test
			for (const toast of document.querySelectorAll(".sapMMessageToast")) {
				toast.remove();
			}
			const report = (name, parameter) => (event) => {
				window.touchReports.push(
					parameter ? `${name} ${event.getParameter(parameter)}` : name,
				);
			};

			return new Promise((resolve) => {
				sap.ui.require(
					[
						"sap/ui/core/Item",
						"ui5/touch/controls/QuickDialog",
						"ui5/touch/controls/SegmentedButtonItem",
						...names.map((name) => `ui5/touch/controls/${name}`),
					],
					(Item, QuickDialog, SegmentedButtonItem, ...classes) => {
						const controls = { Item, QuickDialog, SegmentedButtonItem };
						names.forEach((name, index) => {
							controls[name] = classes[index];
						});

						window.touchControl?.destroy();
						window.touchReports = [];
						window.touchControl = new Function(`return (${source})`)()(
							controls,
							report,
							...args,
						);
						window.touchControl.placeAt(host);
						sap.ui.getCore().applyChanges();
						resolve(null);
					},
					(reason) => resolve(String(reason)),
				);
			});
		},
		build.toString(),
		values,
		HOST,
		NAMES,
	);

	if (error) {
		throw new Error(error);
	}
}

/** What the control has reported since it was placed. */
const reports = () => browser.execute(() => window.touchReports);

/** The middle of the first element that fits, once it is there and stands still. */
async function middleOf(selector) {
	let last;
	let point;

	await browser.waitUntil(
		async () => {
			const box = await browser.execute((query) => {
				const element = [...document.querySelectorAll(query)].find(
					(candidate) => candidate.getClientRects().length > 0,
				);
				element?.scrollIntoView({ block: "nearest" });
				const { x, y, width, height } = element?.getBoundingClientRect() ?? {};
				return element ? [x, y, width, height] : null;
			}, selector);
			const isStill = box !== null && String(box) === last;
			last = String(box);
			point = box && {
				x: Math.round(box[0] + box[2] / 2),
				y: Math.round(box[1] + box[3] / 2),
			};
			return isStill;
		},
		{ timeout: 10000, interval: 100, timeoutMsg: `there is no ${selector} that stands still` },
	);

	return point;
}

/**
 * A finger, or a mouse, that goes down in the middle of the element and up
 * again - of the control that was placed, or of the page where it says so.
 *
 * @param options.pointerType "touch" or "mouse"
 * @param options.anywhere the element is not in the control but in a popover
 * @param options.hold for how many milliseconds it stays down
 */
async function tap(selector, { pointerType = "touch", anywhere = false, hold = 0 } = {}) {
	const point = await middleOf(anywhere ? selector : `#${HOST} ${selector}`);

	if (browser.engine) {
		await browser.engine.tap(point, { pointerType, hold });
	} else {
		await browser
			.action("pointer", { parameters: { pointerType } })
			.move(point)
			.down()
			.pause(hold)
			.up()
			.perform();
	}
	// UI5 calls the handlers of a touch with a timeout of its own
	await browser.pause(300);
}

/** Taps the entry of an open list, or the button, that has this text. */
async function tapText(selector, text) {
	const mark = "data-touch-test-target";

	await browser.waitUntil(
		() =>
			browser.execute(
				(query, content, name) => {
					document.querySelector(`[${name}]`)?.removeAttribute(name);
					const target = [...document.querySelectorAll(query)].find(
						(element) =>
							element.textContent.trim() === content &&
							element.getClientRects().length > 0,
					);
					target?.setAttribute(name, "");
					return Boolean(target);
				},
				selector,
				text,
				mark,
			),
		{ timeout: 10000, timeoutMsg: `there is no ${selector} with the text ${text}` },
	);
	await tap(`[${mark}]`, { anywhere: true });
}

/** A finger that draws a line across the element. */
async function draw(selector) {
	const { x, y } = await middleOf(`#${HOST} ${selector}`);
	const path = [0, 1, 2, 3, 4].map((step) => ({
		x: x - 40 + step * 20,
		y: y + (step % 2) * 15,
	}));

	if (browser.engine) {
		await browser.engine.draw(path);
	} else {
		let action = browser
			.action("pointer", { parameters: { pointerType: "touch" } })
			.move(path[0])
			.down();
		for (const point of path.slice(1)) {
			action = action.move({ ...point, duration: 30 });
		}
		await action.up().perform();
	}
	await browser.pause(300);
}

/** Loads the test page and waits until it is there. */
async function open() {
	await browser.url(PAGE);
	await browser.waitUntil(
		() =>
			browser.execute(() =>
				Boolean(document.querySelector("h2.sapMTitle")),
			),
		{
			timeout: 60000,
			timeoutMsg: "the test page did not finish rendering",
		},
	);
}

/**
 * Makes the browser look like another device, and loads the page anew.
 *
 * UI5 does some things only on a phone or a tablet, which it tells by the name
 * the browser gives itself. A popover that opens takes the focus for a moment
 * there, for one, and gives it back afterwards.
 *
 * @param device "phone", "tablet", or "touch screen" for a desktop that has one
 * @returns whether this browser can be made to look like it
 */
async function pretendToBe(device) {
	if (browser.engine) {
		if (!(await browser.engine.become(device))) {
			return false;
		}
	} else {
		await browser.sendCommand("Emulation.setTouchEmulationEnabled", {
			enabled: true,
			maxTouchPoints: 5,
		});
		if (device !== "touch screen") {
			// on Android the browser that calls itself "Mobile" is that of a phone
			const userAgent = await browser.execute(() => navigator.userAgent);
			await browser.sendCommand("Emulation.setUserAgentOverride", {
				userAgent: userAgent
					.replace(/\([^)]*\)/, "(Linux; Android 14; K)")
					.replace("HeadlessChrome", "Chrome")
					.replace(
						/(?:Mobile )?Safari/,
						device === "phone" ? "Mobile Safari" : "Safari",
					),
				platform: "Linux armv8l",
			});
		}
	}
	await open();

	return true;
}

/** Makes the browser look like itself again. */
async function stopPretending() {
	if (browser.engine) {
		await browser.engine.become("desktop");
		return;
	}
	await browser.sendCommand("Emulation.setTouchEmulationEnabled", {
		enabled: false,
	});
	await browser.sendCommand("Emulation.setUserAgentOverride", {
		userAgent: "",
	});
}

/**
 * What UI5 takes the device for, and whether it sees a touch screen. A desktop
 * that has one may be a tablet to it as well, depending on the system.
 */
const seenAs = () =>
	browser.execute(
		() =>
			new Promise((resolve) => {
				sap.ui.require(["sap/ui/Device"], ({ support, system }) =>
					resolve({
						touch: support.touch,
						system: system.desktop
							? "touch screen"
							: ["phone", "tablet"].find((name) => system[name]),
					}),
				);
			}),
	);

module.exports = {
	HOST,
	NAMES,
	draw,
	place,
	pretendToBe,
	reports,
	seenAs,
	stopPretending,
	tap,
	tapText,
};
