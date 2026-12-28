/**
 * Taps the controls the way a finger does.
 *
 * The other tests press with a mouse, and so does a desktop browser - but on a
 * device with a touch screen UI5 brings an event handling of its own: it makes
 * mouse events, a click among them, of every touch. A control that listens to
 * more than one of them reacts twice, which no test with a mouse can notice.
 *
 * So the browser is told to have a touch screen, and the taps go through its
 * input handling: pointer, touch and mouse events come from the browser, and
 * what UI5 adds to them comes from UI5.
 *
 * This is a spec file of its own because UI5 looks for a touch screen when the
 * page is loaded, and a page load takes the wdi5 bridge with it.
 */

const PAGE = "test-resources/ui5/touch/controls/test.html";

/** the id of the element the control under test is placed into */
const HOST = "touchTestHost";

/**
 * Puts one control over the test page, in place of the one before. The
 * function that builds it runs in the page and is handed the controls.
 */
async function place(build) {
	const error = await browser.execute(
		(source, host) => {
			if (!document.getElementById(host)) {
				const element = document.createElement("div");
				element.id = host;
				element.className = "sapUiBody";
				element.style.cssText =
					"position:fixed;inset:0;z-index:10000;padding:16px;overflow:auto";
				document.body.appendChild(element);
			}

			return new Promise((resolve) => {
				sap.ui.require(
					[
						"ui5/touch/controls/Button",
						"ui5/touch/controls/Keyboard",
						"ui5/touch/controls/SegmentedButton",
						"ui5/touch/controls/SegmentedButtonItem",
						"ui5/touch/controls/StepInput",
						"ui5/touch/controls/Input",
						"ui5/touch/controls/TextArea",
						"ui5/touch/controls/ComboBox",
						"ui5/touch/controls/BarcodeInput",
					],
					(...modules) => {
						window.touchPresses = 0;
						window.touchControl?.destroy();
						window.touchControl = new Function(`return (${source})`)()(
							...modules,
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
		HOST,
	);

	if (error) {
		throw new Error(error);
	}
}

/** A finger, or a mouse, that goes down in the middle of the element and up again. */
async function tap(selector, pointerType = "touch") {
	// the first one: a control can have more than one button, and "$" takes no
	// selector that fits more than one element since WebdriverIO 10
	const element = await browser.$$(`#${HOST} ${selector}`)[0];
	const { x, y } = await element.getLocation();
	const { width, height } = await element.getSize();
	const point = { x: Math.round(x + width / 2), y: Math.round(y + height / 2) };

	await browser
		.action("pointer", { parameters: { pointerType } })
		.move(point)
		.down()
		.up()
		.perform();
	// UI5 calls the handlers of a touch with a timeout of its own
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

const presses = () => browser.execute(() => window.touchPresses);

describe("on a touch screen", () => {
	before(async () => {
		await browser.sendCommand("Emulation.setTouchEmulationEnabled", {
			enabled: true,
			maxTouchPoints: 5,
		});
		await open();
	});

	after(async () => {
		await browser.sendCommand("Emulation.setTouchEmulationEnabled", {
			enabled: false,
		});
	});

	it("UI5 sees the touch screen", async () => {
		// without it the tests below would pass whatever the controls do
		expect(
			await browser.execute(
				() =>
					new Promise((resolve) => {
						sap.ui.require(["sap/ui/Device"], (Device) =>
							resolve(Device.support.touch),
						);
					}),
			),
		).toBe(true);
	});

	it("a tap presses a Button once", async () => {
		await place(
			(Button) =>
				new Button({ text: "Go", press: () => window.touchPresses++ }),
		);

		await tap("button");
		expect(await presses()).toBe(1);

		await tap("button");
		expect(await presses()).toBe(2);
	});

	it("a key presses a Button once, after a tap as well", async () => {
		await place(
			(Button) =>
				new Button({ text: "Go", press: () => window.touchPresses++ }),
		);

		await tap("button");
		await browser.execute(
			(host) => document.querySelector(`#${host} button`).focus(),
			HOST,
		);
		await browser.keys("Enter");
		expect(await presses()).toBe(2);
		await browser.keys(" ");
		expect(await presses()).toBe(3);
	});

	it("a tap that opens a file picker opens it once", async () => {
		await place(
			(Button) =>
				new Button({
					text: "Take a photo",
					press: () => {
						window.touchPresses++;
						const input = document.createElement("input");
						input.type = "file";
						// no picker of the operating system is left behind: the
						// click is what counts
						input.addEventListener("click", (event) =>
							event.preventDefault(),
						);
						input.click();
					},
				}),
		);

		await tap("button");
		expect(await presses()).toBe(1);
	});

	it("a tap on the plus of a StepInput is one step", async () => {
		await place(
			(Button, Keyboard, SegmentedButton, Item, StepInput) =>
				new StepInput({ value: 1 }),
		);

		await tap("button:last-child");

		expect(
			await browser.execute(
				(host) => document.querySelector(`#${host} input`).value,
				HOST,
			),
		).toBe("2");
	});

	it("a tap on a key of a Keyboard types one letter", async () => {
		await place((Button, Keyboard) => new Keyboard());

		await tap("button");

		expect(
			await browser.execute(() => window.touchControl.getValue().length),
		).toBe(1);
	});

	it("a tap on a segment selects it once", async () => {
		await place(
			(Button, Keyboard, SegmentedButton, Item) =>
				new SegmentedButton({
					items: [
						new Item({ key: "a", text: "A" }),
						new Item({
							key: "b",
							text: "B",
							press: () => window.touchPresses++,
						}),
					],
				}),
		);

		await tap("button:last-child");

		expect(await presses()).toBe(1);
	});
});

/**
 * UI5 does some things only on a phone or a tablet, which it tells by the name
 * the browser gives itself. A popover that opens takes the focus for a moment
 * there, for one, and gives it back afterwards.
 */
describe("on a tablet", () => {
	before(async () => {
		await browser.sendCommand("Emulation.setTouchEmulationEnabled", {
			enabled: true,
			maxTouchPoints: 5,
		});
		const userAgent = await browser.execute(() => navigator.userAgent);
		await browser.sendCommand("Emulation.setUserAgentOverride", {
			// an Android device that does not say "Mobile" is a tablet
			userAgent: userAgent
				.replace(/\([^)]*\)/, "(Linux; Android 14; Tablet)")
				.replace("HeadlessChrome", "Chrome"),
			platform: "Linux armv8l",
		});
		await open();
	});

	after(async () => {
		await browser.sendCommand("Emulation.setTouchEmulationEnabled", {
			enabled: false,
		});
		await browser.sendCommand("Emulation.setUserAgentOverride", {
			userAgent: "",
		});
	});

	it("UI5 sees the tablet", async () => {
		expect(
			await browser.execute(
				() =>
					new Promise((resolve) => {
						sap.ui.require(["sap/ui/Device"], (Device) =>
							resolve([
								Device.system.tablet,
								Device.system.desktop,
							]),
						);
					}),
			),
		).toEqual([true, false]);
	});

	// The keyboard opens because the field gets the focus, and that is before
	// the browser has put the caret under the finger.
	for (const name of ["Input", "TextArea", "ComboBox", "BarcodeInput"]) {
		for (const pointerType of ["touch", "mouse"]) {
			it(`${name}: the first tap (${pointerType}) puts the caret where it is, and opens the keyboard`, async () => {
				await place(`(
					Button, Keyboard, SegmentedButton, Item, StepInput,
					Input, TextArea, ComboBox, BarcodeInput
				) => new ${name}({
					value: "0123456789".repeat(${name === "TextArea" ? 20 : 4}),
					width: "15rem",
					showKeyboard: true,
					keyboard: new Keyboard(),
				})`);

				const field = name === "TextArea" ? "textarea" : "input";

				await tap(field, pointerType);
				await browser.waitUntil(
					() =>
						browser.execute(() =>
							Boolean(
								window.touchControl
									.getAggregation("_keyboardPopover")
									?.isOpen(),
							),
						),
					{ timeout: 5000, timeoutMsg: "the keyboard did not open" },
				);
				// the popover gives the focus back once it is open
				await browser.pause(500);

				const { caret, length, focused } = await browser.execute(
					(host, tag) => {
						const native = document.querySelector(
							`#${host} ${tag}`,
						);

						return {
							caret: native.selectionStart,
							length: native.value.length,
							focused: document.activeElement === native,
						};
					},
					HOST,
					field,
				);

				expect(focused).toBe(true);
				expect(caret).toBeGreaterThan(0);
				expect(caret).toBeLessThan(length);
			});
		}
	}
});
