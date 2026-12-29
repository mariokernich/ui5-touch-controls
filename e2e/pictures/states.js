/**
 * Takes a picture of every control in every state it can be in: as it is, with
 * the mouse over it, with the focus of the keyboard, held down, selected,
 * read-only, disabled, in each value state, in each size, and open where there
 * is something to open.
 *
 * The pictures are not compared with anything here. scripts/pictures.mjs has
 * them taken twice, of the controls as they are on main and as they are now,
 * by the same browser on the same machine - so not one pixel may differ.
 *
 * The states are real ones: the mouse is moved there and held down, and the
 * focus comes with the Tab key. A state that is only pretended, with a class
 * or in the developer tools, does not show that a control fails to get there.
 */

const { mkdirSync } = require("node:fs");
const { join, resolve } = require("node:path");

const { NAMES } = require("../device");

const PAGE = "test-resources/ui5/touch/controls/test.html";
const HOST = "touchPictureHost";

const FOLDER = resolve(process.env.PICTURES ?? "coverage/pictures/now");

const SIZES = ["S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"];
const VALUE_STATES = ["Error", "Warning", "Success", "Information"];

/** one variant for every value state */
const inEveryState = (settings) =>
	Object.fromEntries(
		VALUE_STATES.map((valueState) => [valueState, { ...settings, valueState }]),
	);

/** a field with everything that can be the matter with it */
const field = (settings, empty = { placeholder: "Placeholder" }) => ({
	filled: settings,
	empty: { ...settings, value: undefined, selectedKey: undefined, ...empty },
	"read-only": { ...settings, editable: false },
	disabled: { ...settings, enabled: false },
	...inEveryState({ ...settings, valueStateText: "What there is to say about it" }),
});

const CITIES = ["Aachen", "Hamburg", "Hannover", "Kassel"].map((text) => ({
	Class: "Item",
	key: text,
	text,
}));

const KEYBOARD = { width: "100%" };

/**
 * The variants of every control, by its name and theirs: the settings it is
 * built with. An object with a Class among them is built as well.
 *
 * target is what the mouse goes to, the first element of the control without
 * it. opens says what is tapped to open something, and what is there then.
 */
const CONTROLS = {
	BarcodeInput: { variants: field({ value: "4711" }) },
	Button: {
		variants: {
			...Object.fromEntries(
				["Default", "Emphasized", "Accept", "Reject", "Attention", "Negative", "Success", "Transparent"].map(
					(type) => [type, { type, text: type, icon: "sap-icon://save" }],
				),
			),
			icon: { icon: "sap-icon://add" },
			disabled: { text: "Button", enabled: false },
		},
	},
	CheckBox: {
		target: "[role=checkbox]",
		variants: {
			empty: { text: "Fragile" },
			selected: { text: "Fragile", selected: true },
			partial: { text: "Fragile", selected: true, partiallySelected: true },
			"read-only": { text: "Fragile", selected: true, editable: false },
			disabled: { text: "Fragile", selected: true, enabled: false },
			...inEveryState({ text: "Fragile", selected: true }),
		},
	},
	ComboBox: {
		variants: field({ value: "Hamburg", items: CITIES }),
		opens: [".sizedComboBoxArrow", "[role=option]"],
	},
	CustomKeyboard: {
		target: "button",
		variants: {
			enabled: { ...KEYBOARD, layout: ["7 8 9", "{bksp} 0 {enter}"] },
			disabled: { ...KEYBOARD, layout: ["7 8 9", "{bksp} 0 {enter}"], enabled: false },
		},
	},
	DatePicker: {
		variants: field({ value: "2026-12-24" }),
		opens: [".sizedDatePickerIcon", ".sizedDatePickerDay"],
	},
	HoldButton: {
		variants: {
			// it fills up for as long as it is held, and is full in a picture
			Default: { text: "Stop", holdTime: 600000 },
			Reject: { text: "Stop", type: "Reject", icon: "sap-icon://stop", holdTime: 600000 },
			disabled: { text: "Stop", enabled: false },
		},
	},
	Input: { variants: field({ value: "Halo" }) },
	Keyboard: {
		target: "button",
		variants: {
			enabled: KEYBOARD,
			"with more": { ...KEYBOARD, displayNumbers: "Always", showSpecialCharacters: true, showCapsLock: true, showEscape: true },
			disabled: { ...KEYBOARD, enabled: false },
		},
	},
	Label: {
		isStill: true,
		variants: {
			plain: { text: "Name" },
			required: { text: "Name", required: true, showColon: true },
		},
	},
	Link: {
		variants: {
			plain: { text: "Details" },
			subtle: { text: "Details", subtle: true },
			emphasized: { text: "Details", emphasized: true },
			disabled: { text: "Details", enabled: false },
		},
	},
	NumberPad: {
		target: "button",
		variants: {
			Simple: { ...KEYBOARD, mode: "Simple" },
			Phone: { ...KEYBOARD, mode: "Phone" },
			Calculator: { ...KEYBOARD, mode: "Calculator" },
			disabled: { ...KEYBOARD, enabled: false },
		},
	},
	OverflowToolbar: {
		target: ".sizedOverflowToolbarButton",
		variants: {
			full: {
				width: "9rem",
				content: ["Save", "Print", "Send"].map((text) => ({ Class: "Button", text })),
			},
		},
		opens: [".sizedOverflowToolbarButton", ".sapMPopover button"],
	},
	PinInput: {
		target: ".sizedPinInputBoxes",
		variants: {
			...field({ value: "123" }, {}),
			"not masked": { value: "123", masked: false },
		},
	},
	RadioButton: {
		target: "[role=radio]",
		variants: {
			empty: { text: "Air" },
			selected: { text: "Air", selected: true },
			"read-only": { text: "Air", selected: true, editable: false },
			disabled: { text: "Air", selected: true, enabled: false },
			...inEveryState({ text: "Air", selected: true }),
		},
	},
	RadioButtonGroup: {
		target: "[role=radio]",
		variants: Object.fromEntries(
			Object.entries({ enabled: {}, disabled: { enabled: false }, ...inEveryState({ valueStateText: "What there is to say" }) }).map(
				([name, settings]) => [
					name,
					{
						...settings,
						selectedIndex: 1,
						buttons: ["Air", "Sea"].map((text) => ({ Class: "RadioButton", text })),
					},
				],
			),
		),
	},
	SegmentedButton: {
		target: "button",
		variants: Object.fromEntries(
			Object.entries({ enabled: {}, disabled: { enabled: false } }).map(([name, settings]) => [
				name,
				{
					...settings,
					selectedKey: "B",
					items: ["A", "B", "C"].map((text) => ({
						Class: "SegmentedButtonItem",
						key: text,
						text,
						enabled: text !== "C",
					})),
				},
			]),
		),
	},
	Select: {
		target: ".sizedSelectFrame",
		variants: field({ selectedKey: "Hamburg", items: CITIES }, { forceSelection: false }),
		opens: [".sizedSelectFrame", "[role=option]"],
	},
	SignaturePad: {
		target: ".sizedSignaturePadFrame",
		variants: {
			empty: {},
			disabled: { enabled: false },
			...inEveryState({ valueStateText: "What there is to say about it" }),
		},
	},
	StepInput: { target: "button:last-child", variants: field({ value: 3 }, {}) },
	Switch: {
		target: "[role=switch]",
		variants: {
			off: {},
			on: { state: true },
			accept: { type: "AcceptReject", state: true },
			reject: { type: "AcceptReject" },
			disabled: { state: true, enabled: false },
		},
	},
	Text: {
		isStill: true,
		variants: { plain: { text: "Text" }, colored: { text: "Text", color: "#c00" } },
	},
	TextArea: { target: "textarea", variants: field({ value: "Halo\nWelt", rows: 3 }) },
	TimePicker: {
		variants: field({ value: "14:30" }),
		opens: [".sizedTimePickerIcon", ".sizedTimePickerItem"],
	},
	Toolbar: {
		isStill: true,
		variants: {
			filled: {
				content: [
					{ Class: "Button", text: "Save", type: "Emphasized" },
					{ Class: "Button", text: "Cancel" },
				],
			},
		},
	},
};

/** has no look of its own */
const NOT_SHOWN = ["KeyboardBase"];

/** Builds a control from its settings, on its own on the page. */
async function show(page, name, listOfSettings) {
	const error = await page.evaluate(
		async ([host, classes, className, list]) => {
			const load = (names) =>
				new Promise((resolve, reject) => {
					sap.ui.require(
						names.map((one) =>
							one === "Item" ? "sap/ui/core/Item" : `ui5/touch/controls/${one}`,
						),
						(...modules) =>
							resolve(Object.fromEntries(names.map((one, index) => [one, modules[index]]))),
						reject,
					);
				});

			try {
				const C = await load([...new Set([className, ...classes])]);
				const build = (value) => {
					if (Array.isArray(value)) {
						return value.map(build);
					}
					if (value?.Class) {
						const { Class, ...settings } = value;
						return new C[Class](settings);
					}
					return value;
				};
				document.activeElement?.blur();
				window.touchPictures?.forEach((control) => control.destroy());
				window.touchPictures = list.map((settings) => {
					const control = new C[className](
						Object.fromEntries(
							Object.entries(settings).map(([key, value]) => [key, build(value)]),
						),
					);
					control.placeAt(host);
					return control;
				});
				sap.ui.getCore().applyChanges();
				await document.fonts.ready;
				return null;
			} catch (reason) {
				return String(reason);
			}
		},
		[
			HOST,
			[...JSON.stringify(listOfSettings).matchAll(/"Class":"(\w+)"/g)].map((match) => match[1]),
			name,
			listOfSettings,
		],
	);

	if (error) {
		throw new Error(error);
	}
}

/** Opens the test page in a theme, with nothing on it but an empty element. */
async function open(page, theme) {
	// a calendar marks today
	await page.clock.setFixedTime(new Date("2026-12-10T10:00:00"));
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.setViewportSize({ width: 480, height: 800 });
	await browser.url(`${PAGE}?sap-ui-theme=${theme}`);
	await page.waitForFunction(
		(name) =>
			document.querySelector("h2.sapMTitle") &&
			document.documentElement.classList.contains(`sapUiTheme-${name}`),
		theme,
	);
	await page.evaluate((host) => {
		document.getElementById("content").style.display = "none";
		document.body.insertAdjacentHTML(
			"beforeend",
			`<a id="${host}Before" href="#" style="position:fixed;left:0;top:0;opacity:0">before</a>
			<div id="${host}" class="sapUiBody" style="padding:24px;width:432px;box-sizing:border-box"></div>`,
		);
	}, HOST);
}

/** Safari on a Mac only goes to the fields with Tab, unless Option is held. */
const NEXT = process.platform === "darwin" && process.env.UI5_ENGINE === "webkit" ? "Alt+Tab" : "Tab";

/** How a control gets into each state, and out of it again. */
const STATES = {
	idle: {},
	hover: {
		enter: (page, { x, y }) => page.mouse.move(x, y),
	},
	focus: {
		async enter(page) {
			await page.focus(`#${HOST}Before`);
			await page.keyboard.press(NEXT);
		},
	},
	pressed: {
		async enter(page, { x, y }) {
			await page.mouse.move(x, y);
			await page.mouse.down();
		},
		async leave(page) {
			// let go elsewhere, so nothing opens
			await page.mouse.move(470, 790);
			await page.mouse.up();
		},
	},
};

/** The pictures of all controls in one theme, as the tests of a file. */
function describePictures(theme) {
	describe(`the pictures in ${theme}`, () => {
		const folder = join(FOLDER, theme);
		const page = () => browser.engine.page;
		const file = (...parts) => join(folder, `${parts.join("-").replaceAll(" ", "_")}.png`);
		const still = { animations: "disabled", caret: "hide" };

		before(async () => {
			mkdirSync(folder, { recursive: true });
			await open(page(), theme);
		});

		it("are of every control", () => {
			expect([...Object.keys(CONTROLS), ...NOT_SHOWN].sort()).toEqual([...NAMES].sort());
		});

		for (const [name, { variants, target = "*", isStill, opens }] of Object.entries(CONTROLS)) {
			it(name, async () => {
				const wrong = [];
				const host = page().locator(`#${HOST}`);
				const [first] = Object.values(variants);

				await page().mouse.move(470, 790);
				await show(page(), name, SIZES.map((size) => ({ ...first, size })));
				await host.screenshot({ path: file(name, "sizes"), ...still });

				for (const [variant, settings] of Object.entries(variants)) {
					const taken = {};

					for (const [state, { enter, leave }] of Object.entries(isStill ? { idle: {} } : STATES)) {
						await page().mouse.move(470, 790);
						await show(page(), name, [settings]);
						const { x, y, width, height } = await host.locator(target).first().boundingBox();
						await enter?.(page(), { x: x + width / 2, y: y + height / 2 });
						taken[state] = await host.screenshot({
							path: file(name, variant, state),
							...still,
						});
						await leave?.(page());
					}

					// what holds whatever the control looks like
					const looksIdle = (state) => taken[state].equals(taken.idle);
					if (variant === "disabled") {
						wrong.push(
							...Object.keys(taken)
								.filter((state) => !looksIdle(state))
								.map((state) => `${variant}: looks different with ${state}`),
						);
					} else if (taken.focus && looksIdle("focus")) {
						wrong.push(`${variant}: the focus is not seen`);
					}
				}

				if (opens) {
					const [opener, content] = opens;
					await show(page(), name, [first]);
					await host.locator(opener).click();
					await page().locator(content).first().waitFor();
					await page().mouse.move(470, 790);
					// the popover gives the focus to somebody once it is open
					await browser.pause(700);
					await page().screenshot({ path: file(name, "open"), ...still });
				}

				expect(wrong).toEqual([]);
			});
		}
	});
}

module.exports = { describePictures };
