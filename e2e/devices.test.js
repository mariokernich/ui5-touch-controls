/**
 * Works every control the way it is worked on a phone, on a tablet and on a
 * terminal with a touch screen: a finger that taps, holds and draws, and keys
 * that are typed.
 *
 * What counts is what the application hears of it: the right event, with the
 * right value, once. The unit tests cannot say that. They send the events of a
 * browser themselves, all of them at the same place, while a real tap puts the
 * focus somewhere, opens something above the finger, and is followed by a
 * click that may hit what has just opened.
 *
 * A new control is asked for by the last test in here.
 */

const {
	NAMES,
	draw,
	place,
	pretendToBe,
	reports,
	seenAs,
	stopPretending,
	tap,
	tapText,
} = require("./device");

const CITIES = ["Aachen", "Hamburg", "Hannover"];

/**
 * How each control is built, what is done with it, and what it has to report.
 * The functions that build one run in the page, see place in device.js.
 */
const CONTROLS = {
	BarcodeInput: {
		build: ({ BarcodeInput }, report) =>
			new BarcodeInput({ scan: report("scan", "value") }),
		async use() {
			await tap("input");
			// a scanner types, and faster than anybody else
			await browser.keys([..."40063813", "Enter"]);
		},
		reports: ["scan 40063813"],
	},
	Button: {
		build: ({ Button }, report) =>
			new Button({ text: "Go", press: report("press") }),
		use: () => tap("button"),
		reports: ["press"],
	},
	CheckBox: {
		build: ({ CheckBox }, report) =>
			new CheckBox({ text: "Fragile", select: report("select", "selected") }),
		async use() {
			await tap("[role=checkbox]");
			await tap("[role=checkbox]");
		},
		reports: ["select true", "select false"],
	},
	ComboBox: {
		build: ({ ComboBox, Item }, report, cities) =>
			new ComboBox({
				width: "15rem",
				items: cities.map((text) => new Item({ key: text, text })),
				change: report("change", "value"),
			}),
		async use() {
			await tap(".sizedComboBoxArrow");
			await tapText("[role=option]", "Hamburg");
		},
		reports: ["change Hamburg"],
	},
	CustomKeyboard: {
		build: ({ CustomKeyboard }, report) =>
			new CustomKeyboard({
				layout: ["A B", "{bksp} {enter}"],
				change: report("change", "value"),
				enter: report("enter", "value"),
			}),
		async use() {
			await tapText("button", "B");
			await tapText("button", "A");
		},
		reports: ["change B", "change BA"],
	},
	DatePicker: {
		build: ({ DatePicker }, report) =>
			new DatePicker({
				value: "2026-12-10",
				change: report("change", "value"),
			}),
		async use() {
			await tap(".sizedDatePickerIcon");
			await tapText(".sizedDatePickerDay:not(.sizedDatePickerDayOther)", "24");
		},
		reports: ["change 2026-12-24"],
	},
	HoldButton: {
		build: ({ HoldButton }, report) =>
			new HoldButton({ text: "Stop", holdTime: 400, press: report("press") }),
		async use() {
			// too short: a hint says how it is done, and must not be in the way
			await tap("button");
			expect(await reports()).toEqual([]);
			await tap("button", { hold: 800 });
		},
		reports: ["press"],
	},
	Input: {
		build: ({ Input }, report) => new Input({ change: report("change", "value") }),
		async use() {
			await tap("input");
			await browser.keys([..."Halo", "Enter"]);
		},
		reports: ["change Halo"],
	},
	Keyboard: {
		build: ({ Keyboard }, report) =>
			new Keyboard({ change: report("change", "value") }),
		async use() {
			await tapText("button", "h");
			await tapText("button", "i");
		},
		reports: ["change h", "change hi"],
	},
	Link: {
		build: ({ Link }, report) =>
			new Link({ text: "Details", press: report("press") }),
		use: () => tap("a"),
		reports: ["press"],
	},
	NumberPad: {
		build: ({ NumberPad }, report) =>
			new NumberPad({ change: report("change", "value") }),
		async use() {
			await tapText("button", "4");
			await tapText("button", "2");
		},
		reports: ["change 4", "change 42"],
	},
	OverflowToolbar: {
		build: ({ OverflowToolbar, Button }, report) =>
			new OverflowToolbar({
				width: "9rem",
				content: ["Save", "Print", "Send"].map(
					(text) => new Button({ text, press: report(`press ${text}`) }),
				),
			}),
		async use() {
			await tap(".sizedOverflowToolbarButton");
			await tapText("button", "Send");
		},
		reports: ["press Send"],
	},
	PinInput: {
		build: ({ PinInput }, report) =>
			new PinInput({ complete: report("complete", "value") }),
		async use() {
			await tap(".sizedPinInputInner");
			await browser.keys([..."4711"]);
		},
		reports: ["complete 4711"],
	},
	QuickDialog: {
		build: ({ QuickDialog, Button }, report) =>
			new Button({
				text: "Ask",
				press: () => {
					void QuickDialog.show({
						message: "Really?",
						actions: ["Yes", "No"],
					}).then((answer) => report(answer)());
				},
			}),
		async use() {
			await tap("button");
			await tapText("[role=dialog] button, [role=alertdialog] button", "Yes");
		},
		reports: ["Yes"],
	},
	RadioButton: {
		build: ({ RadioButton }, report) =>
			new RadioButton({ text: "Air", select: report("select", "selected") }),
		use: () => tap("[role=radio]"),
		reports: ["select true"],
	},
	RadioButtonGroup: {
		build: ({ RadioButton, RadioButtonGroup }, report) =>
			new RadioButtonGroup({
				buttons: ["Air", "Sea"].map((text) => new RadioButton({ text })),
				select: report("select", "selectedIndex"),
			}),
		use: () => tapText("[role=radio]", "Sea"),
		reports: ["select 1"],
	},
	SegmentedButton: {
		build: ({ SegmentedButton, SegmentedButtonItem }, report) =>
			new SegmentedButton({
				items: ["A", "B"].map(
					(text) =>
						new SegmentedButtonItem({
							key: text,
							text,
							press: report(`press ${text}`),
						}),
				),
				selectionChange: report("change", "key"),
			}),
		use: () => tapText("button", "B"),
		reports: ["press B", "change B"],
	},
	Select: {
		build: ({ Select, Item }, report, cities) =>
			new Select({
				width: "15rem",
				items: cities.map((text) => new Item({ key: text, text })),
				change: report("change", "selectedKey"),
			}),
		async use() {
			await tap(".sizedSelectFrame");
			await tapText("[role=option]", "Hannover");
		},
		reports: ["change Hannover"],
	},
	SignaturePad: {
		build: ({ SignaturePad }, report) =>
			new SignaturePad({ width: "18rem", change: report("change", "signed") }),
		use: () => draw("canvas, svg"),
		reports: ["change true"],
	},
	StepInput: {
		build: ({ StepInput }, report) =>
			new StepInput({ value: 1, change: report("change", "value") }),
		async use() {
			await tap("button:last-child");
			await tap("button:first-child");
		},
		reports: ["change 2", "change 1"],
	},
	Switch: {
		build: ({ Switch }, report) => new Switch({ change: report("change", "state") }),
		use: () => tap("[role=switch]"),
		reports: ["change true"],
	},
	TextArea: {
		build: ({ TextArea }, report) =>
			new TextArea({ rows: 3, change: report("change", "value") }),
		async use() {
			await tap("textarea");
			await browser.keys([..."Halo"]);
			await browser.execute(() => document.activeElement.blur());
		},
		reports: ["change Halo"],
	},
	TimePicker: {
		build: ({ TimePicker }, report) =>
			new TimePicker({ value: "14:30", change: report("change", "value") }),
		async use() {
			await tap(".sizedTimePickerIcon");
			await tapText(".sizedTimePickerColumn:first-child button", "15");
			await tapText(".sizedTimePickerColumn:last-child button", "45");
			// one change for both, once the time is complete
			expect(await reports()).toEqual([]);
			await tap(".sizedTimePickerIcon");
		},
		reports: ["change 15:45"],
	},
	Toolbar: {
		build: ({ Toolbar, Button }, report) =>
			new Toolbar({
				content: [new Button({ text: "Save", press: report("press") })],
			}),
		use: () => tap("button"),
		reports: ["press"],
	},
};

/** the ones there is nothing to do with */
const ONLY_SHOWN = ["KeyboardBase", "Label", "Text"];

for (const device of ["phone", "tablet", "touch screen"]) {
	describe(`every control does what it is told on a ${device}`, () => {
		before(async function () {
			if (!(await pretendToBe(device))) {
				this.skip();
			}
		});
		after(stopPretending);

		it("UI5 sees it", async () => {
			expect(await seenAs()).toEqual({ touch: true, system: device });
		});

		for (const [name, { build, use, reports: expected }] of Object.entries(CONTROLS)) {
			it(name, async () => {
				await place(build, CITIES);
				await use();
				// whatever comes a moment later is one too many
				await browser.pause(300);

				expect(await reports()).toEqual(expected);
				expect(await browser.execute(() => window.touchTestErrors)).toEqual([]);
			});
		}
	});
}

describe("the list of controls above", () => {
	it("has every control of the library", () => {
		expect([...Object.keys(CONTROLS), ...ONLY_SHOWN].sort()).toEqual(
			[...NAMES, "QuickDialog"].sort(),
		);
	});
});
