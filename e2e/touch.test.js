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
 * page is loaded, and a page load takes the wdi5 bridge with it. What every
 * control does when it is tapped is in devices.test.js; this has the faults
 * there have been.
 */

const {
	HOST,
	place,
	pretendToBe,
	reports,
	seenAs,
	stopPretending,
	tap,
	tapText,
} = require("./device");

describe("on a touch screen", () => {
	before(async function () {
		if (!(await pretendToBe("touch screen"))) {
			this.skip();
		}
	});
	after(stopPretending);

	it("UI5 sees the touch screen", async () => {
		// without it the tests below would pass whatever the controls do
		expect(await seenAs()).toEqual({ touch: true, system: "touch screen" });
	});

	it("a tap presses a Button once", async () => {
		await place(
			({ Button }, report) =>
				new Button({ text: "Go", press: report("press") }),
		);

		await tap("button");
		expect(await reports()).toEqual(["press"]);

		await tap("button");
		expect(await reports()).toEqual(["press", "press"]);
	});

	it("a key presses a Button once, after a tap as well", async () => {
		await place(
			({ Button }, report) =>
				new Button({ text: "Go", press: report("press") }),
		);

		await tap("button");
		await browser.execute(
			(host) => document.querySelector(`#${host} button`).focus(),
			HOST,
		);
		await browser.keys("Enter");
		expect((await reports()).length).toBe(2);
		await browser.keys(" ");
		expect((await reports()).length).toBe(3);
	});

	it("a tap that opens a file picker opens it once", async () => {
		await place(
			({ Button }, report) =>
				new Button({
					text: "Take a photo",
					press: (event) => {
						report("press")(event);
						const input = document.createElement("input");
						input.type = "file";
						// no picker of the operating system is left behind: the
						// click is what counts
						input.addEventListener("click", (click) =>
							click.preventDefault(),
						);
						input.click();
					},
				}),
		);

		await tap("button");
		expect(await reports()).toEqual(["press"]);
	});
});

describe("on a tablet", () => {
	before(async function () {
		if (!(await pretendToBe("tablet"))) {
			this.skip();
		}
	});
	after(stopPretending);

	it("UI5 sees the tablet", async () => {
		expect(await seenAs()).toEqual({ touch: true, system: "tablet" });
	});

	// The keyboard opens because the field gets the focus, and that is before
	// the browser has put the caret under the finger.
	for (const name of ["Input", "TextArea", "ComboBox", "BarcodeInput"]) {
		for (const pointerType of ["touch", "mouse"]) {
			it(`${name}: the first tap (${pointerType}) puts the caret where it is, and opens the keyboard`, async () => {
				await place(
					(controls, report, control) =>
						new controls[control]({
							// words: Safari puts the caret to the end of the one
							// that is tapped, and not into it
							value: "one two six ".repeat(control === "TextArea" ? 16 : 4),
							width: "15rem",
							showKeyboard: true,
							keyboard: new controls.Keyboard(),
						}),
					name,
				);

				const field = name === "TextArea" ? "textarea" : "input";

				await tap(field, { pointerType });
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

/**
 * The list of a ComboBox is a picker over the whole screen there, with a field
 * of its own. The field of the page is behind it from the first letter on.
 */
describe("a ComboBox on a phone", () => {
	before(async function () {
		if (!(await pretendToBe("phone"))) {
			this.skip();
		}
	});
	after(stopPretending);

	beforeEach(() =>
		place(
			({ ComboBox, Item }, report) =>
				new ComboBox({
					width: "15rem",
					items: ["Aachen", "Hamburg", "Hannover"].map(
						(text) => new Item({ key: text, text }),
					),
					change: report("change", "value"),
				}),
		),
	);

	/** What the ComboBox has, and whether the picker is open. */
	const state = () =>
		browser.execute(() => ({
			open: Boolean(
				window.touchControl.getAggregation("_popover")?.isOpen(),
			),
			value: window.touchControl.getValue(),
			reported: window.touchReports,
		}));

	/** Waits until the picker is open or closed, and its movement is over. */
	const waitForPicker = async (open) => {
		await browser.waitUntil(async () => (await state()).open === open, {
			timeout: 5000,
			timeoutMsg: `the picker is not ${open ? "open" : "closed"}`,
		});
		await browser.pause(500);
	};

	it("UI5 sees the phone", async () => {
		expect(await seenAs()).toEqual({ touch: true, system: "phone" });
	});

	it("a tap into the field opens the picker, without the keyboard of the device", async () => {
		await tap("input");
		await waitForPicker(true);

		expect(await state()).toEqual({ open: true, value: "", reported: [] });
		expect(
			await browser.execute(() => document.activeElement.tagName),
		).not.toBe("INPUT");

		await tapText("[role=option]", "Hamburg");
		await waitForPicker(false);

		expect(await state()).toEqual({
			open: false,
			value: "Hamburg",
			reported: ["change Hamburg"],
		});
	});

	// A label, the Tab key, the arrows of the keyboard of an iPhone and a scanner
	// put text into the field without a tap. The picker took the focus after the
	// first letter once: the rest was lost, and the letter reported as a change.
	it("no letter is lost where the focus is in the field already", async () => {
		await browser.execute(() => window.touchControl.focus());
		await browser.keys(["H", "a", "n"]);
		await browser.pause(500);

		expect(await state()).toEqual({
			open: false,
			value: "Han",
			reported: [],
		});

		await browser.keys(["Enter"]);
		await browser.pause(300);

		expect((await state()).reported).toEqual(["change Han"]);
	});

	it("what was typed before the tap is no change of its own", async () => {
		await browser.execute(() => window.touchControl.focus());
		await browser.keys(["H", "a", "n"]);
		await tap("input");
		await waitForPicker(true);

		expect(await state()).toEqual({
			open: true,
			value: "Han",
			reported: [],
		});

		await tapText("[role=option]", "Hannover");
		await waitForPicker(false);

		expect((await state()).reported).toEqual(["change Hannover"]);
	});
});
