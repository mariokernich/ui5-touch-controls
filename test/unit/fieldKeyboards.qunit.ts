import type Popover from "sap/m/Popover";
import type ResponsivePopover from "sap/m/ResponsivePopover";
import { InputType } from "sap/m/library";
import type Control from "sap/ui/core/Control";
import Item from "sap/ui/core/Item";
import BarcodeInput from "ui5/touch/controls/BarcodeInput";
import type Button from "ui5/touch/controls/Button";
import ComboBox from "ui5/touch/controls/ComboBox";
import CustomKeyboard from "ui5/touch/controls/CustomKeyboard";
import DatePicker from "ui5/touch/controls/DatePicker";
import Input from "ui5/touch/controls/Input";
import type KeyboardBase from "ui5/touch/controls/KeyboardBase";
import NumberPad from "ui5/touch/controls/NumberPad";
import StepInput from "ui5/touch/controls/StepInput";
import TextArea from "ui5/touch/controls/TextArea";
import TimePicker from "ui5/touch/controls/TimePicker";
import {
	cleanUp,
	EventLog,
	keydown,
	pointer,
	place,
	placeInDialog,
	render,
	setLanguage,
	tap,
	wait,
	waitFor,
} from "./helpers";

/**
 * The on-screen keyboard on every field that takes one: it comes with the
 * focus, types where the caret is, and what it typed is reported like what is
 * typed on real keys.
 */

type NativeField = HTMLInputElement | HTMLTextAreaElement;

/** what every field tried here has */
type Field = Control & {
	getKeyboard(): KeyboardBase;
	setKeyboard(keyboard: KeyboardBase): unknown;
	setShowKeyboard(show: boolean): unknown;
	getValue(): string | number;
	setEditable(editable: boolean): unknown;
};

interface Subject {
	create: () => Field;
	/** what is typed key by key, and what becomes of it */
	keys: string[];
	typed: string;
	/** the value once it is reported */
	value: string | number;
}

/** a keyboard with all the keys the fields here are filled with */
function keyboard(): KeyboardBase {
	return new CustomKeyboard({ layout: ["1 2 3 4 5 6 7 8 9 0", "a b c : / {bksp}", "{esc} {enter}"] });
}

const FIELDS: Record<string, Subject> = {
	Input: { create: () => new Input(), keys: ["a", "b"], typed: "ab", value: "ab" },
	TextArea: { create: () => new TextArea(), keys: ["a", "b"], typed: "ab", value: "ab" },
	BarcodeInput: { create: () => new BarcodeInput(), keys: ["4", "2"], typed: "42", value: "42" },
	ComboBox: { create: () => new ComboBox(), keys: ["a", "b"], typed: "ab", value: "ab" },
	StepInput: { create: () => new StepInput(), keys: ["1", "2"], typed: "012", value: 12 },
	DatePicker: {
		create: () => new DatePicker({ displayFormat: "dd/MM/yyyy" }),
		keys: [..."24/12/2026"],
		typed: "24/12/2026",
		value: "2026-12-24",
	},
	TimePicker: {
		create: () => new TimePicker(),
		keys: [..."12:30"],
		typed: "12:30",
		value: "12:30",
	},
};

function native(control: Control): NativeField {
	return control.getDomRef()?.querySelector("input, textarea") as NativeField;
}

/** the field that holds the popover of the keyboard - of a step input it is the inner one */
function holder(control: Control): Control {
	return control.isA("ui5.touch.controls.StepInput")
		? (control.getAggregation("_input") as Control)
		: control;
}

function popoverOf(control: Control): Popover | null {
	return holder(control).getAggregation("_keyboardPopover") as Popover | null;
}

function isOpen(control: Control): boolean {
	return Boolean(popoverOf(control)?.isOpen());
}

/** a key by its text, or by the name of its icon */
function key(control: Field, name: string): Button {
	const found = (control.getKeyboard().getAggregation("_buttons") as Button[]).find(
		(button) => button.getText() === name || button.getIcon() === `sap-icon://touch/${name}`,
	);

	if (!found) {
		throw new Error(`no key ${name}`);
	}

	return found;
}

/** a press the way a finger does it, on the element of the key */
function push(control: Field, name: string): void {
	const dom = key(control, name).getDomRef() as HTMLElement;

	pointer(dom, "pointerdown");
	tap(dom);
	pointer(dom, "pointerup");
}

async function focused<T extends Field>(control: T): Promise<T> {
	native(control).focus();
	await waitFor(() => isOpen(control), "the keyboard did not open");

	return control;
}

function withKeyboard<T extends Field>(control: T, keys = keyboard()): Promise<T> {
	control.setShowKeyboard(true);
	control.setKeyboard(keys);

	return focused(place(control));
}

QUnit.module("a field with an on-screen keyboard", {
	afterEach: cleanUp,
});

for (const [name, { create, keys, typed, value }] of Object.entries(FIELDS)) {
	QUnit.test(`${name}: the keyboard comes with the focus, types and is reported once`, async (assert) => {
		const control = await withKeyboard(create());
		const other = place(new Input());
		const log = new EventLog().listen(control, "change");

		assert.strictEqual(document.activeElement, native(control), "the field keeps the focus");
		assert.strictEqual(native(control).inputMode, "none", "the device keeps its keyboard");

		for (const name of keys) {
			push(control, name);
		}

		assert.strictEqual(native(control).value, typed);
		assert.strictEqual(document.activeElement, native(control), "after typing as well");
		assert.strictEqual(log.count("change"), 0, "nothing is final yet");

		native(other).focus();
		await waitFor(() => !isOpen(control), "the keyboard did not close");

		assert.strictEqual(document.activeElement, native(other), "the focus stays where it went");
		assert.strictEqual(log.count("change"), 1);
		assert.strictEqual(log.last("change")?.value, value);
		assert.strictEqual(control.getValue(), value);
	});

	QUnit.test(`${name}: Enter of the keyboard hands over what was typed`, async (assert) => {
		const control = await withKeyboard(create());
		const log = new EventLog().listen(control, "change");

		for (const name of keys) {
			push(control, name);
		}
		push(control, "enter");

		if (name === "TextArea") {
			assert.strictEqual(control.getValue(), "ab\n", "a line break here");
			assert.strictEqual(log.count("change"), 0);
			return;
		}

		assert.strictEqual(log.count("change"), 1);
		assert.strictEqual(control.getValue(), value);

		const other = place(new Input());
		native(other).focus();
		await waitFor(() => !isOpen(control), "the keyboard did not close");
		assert.strictEqual(log.count("change"), 1, "and it is not reported again");
	});

	QUnit.test(`${name}: a key writes at the caret and over the selection`, async (assert) => {
		const control = await withKeyboard(create());
		const field = native(control);

		field.value = "1122";
		field.setSelectionRange(1, 1);
		push(control, "9");
		assert.strictEqual(field.value, "19122");
		assert.strictEqual(field.selectionStart, 2, "the caret goes along");

		push(control, "backspace");
		assert.strictEqual(field.value, "1122");
		assert.strictEqual(field.selectionStart, 1);

		field.setSelectionRange(0, field.value.length);
		push(control, "7");
		assert.strictEqual(field.value, "7");
	});

	QUnit.test(`${name}: without a keyboard to show there is none`, async (assert) => {
		const control = create();

		control.setKeyboard(keyboard());
		place(control);
		native(control).focus();
		await wait(100);
		assert.notOk(isOpen(control), "showKeyboard is off");
		assert.notStrictEqual(native(control).inputMode, "none", "the device brings its own");

		native(control).blur();
		control.setShowKeyboard(true);
		control.setEditable(false);
		render();
		native(control).focus();
		await wait(100);
		assert.notOk(isOpen(control), "a read-only field needs none");
	});
}

for (const [name, subject] of Object.entries(FIELDS)) {
	QUnit.test(`${name}: Escape closes the keyboard, the focus stays in the field`, async (assert) => {
		const control = await withKeyboard(subject.create());

		assert.ok(keydown(native(control), "Escape").defaultPrevented, "the key is used up");
		await waitFor(() => !isOpen(control), "the keyboard did not close");
		assert.strictEqual(document.activeElement, native(control));
		assert.notOk(
			keydown(native(control), "Escape").defaultPrevented,
			"without a keyboard to close the key is left to others",
		);
	});
}

QUnit.test("Escape closes the keyboard before the dialog the field is in", async (assert) => {
	const input = new Input({ showKeyboard: true, keyboard: keyboard() });
	const dialog = await placeInDialog(input);
	// isOpen still says yes while the dialog is on its way out
	const log = new EventLog().listen(dialog, "beforeClose");

	// the dialog has put the focus there already, or into itself
	(document.activeElement as HTMLElement).blur();
	await focused(input);

	keydown(native(input), "Escape");
	await waitFor(() => !isOpen(input), "the keyboard did not close");
	assert.strictEqual(log.count("beforeClose"), 0, "the first one is for the keyboard");

	keydown(native(input), "Escape");
	assert.strictEqual(log.count("beforeClose"), 1, "the second one is for the dialog");
	await waitFor(() => !dialog.isOpen(), "the dialog did not close");
});

QUnit.test("Escape closes the list of a ComboBox first, then its keyboard", async (assert) => {
	const comboBox = await withKeyboard(
		new ComboBox({ items: [new Item({ key: "1", text: "abacus" })] }),
	);
	const list = () => comboBox.getAggregation("_popover") as ResponsivePopover | null;

	push(comboBox, "a");
	await waitFor(() => Boolean(list()?.isOpen()), "the list did not open");

	keydown(native(comboBox), "Escape");
	await waitFor(() => !list()?.isOpen(), "the list did not close");
	assert.ok(isOpen(comboBox), "the keyboard stays, typing can go on");

	keydown(native(comboBox), "Escape");
	await waitFor(() => !isOpen(comboBox), "the keyboard did not close");
	assert.strictEqual(comboBox.getValue(), "a");
});

QUnit.test("Escape closes the keyboard, a tap into the field brings it back", async (assert) => {
	const input = await withKeyboard(new Input());

	push(input, "esc");
	popoverOf(input)?.close();
	await waitFor(() => !isOpen(input), "the keyboard did not close");

	tap(native(input));
	await waitFor(() => isOpen(input), "the keyboard did not come back");
	assert.ok(true, "it is back");
});

QUnit.test("backspace goes on deleting while it is held", async (assert) => {
	const input = await withKeyboard(new Input({ value: "1234567890" }));
	const log = new EventLog().listen(input, "liveChange");
	const backspace = key(input, "backspace").getDomRef() as HTMLElement;

	native(input).setSelectionRange(10, 10);
	pointer(backspace, "pointerdown");
	await waitFor(() => input.getValue().length <= 6, "it does not repeat");
	pointer(backspace, "pointerup");

	const left = input.getValue();
	assert.ok("1234567890".startsWith(left));
	assert.strictEqual(log.count("liveChange"), 10 - left.length, "every step is reported");

	await wait(300);
	assert.strictEqual(input.getValue(), left, "and it has stopped");
});

QUnit.test("a finger puts the caret, and the keyboard waits for it", async (assert) => {
	const control = place(
		new Input({ value: "Hello", showKeyboard: true, keyboard: keyboard() }),
	);
	const field = native(control);

	// what the browser does on a tap: the button goes down, the field gets the
	// focus, and only then the caret is placed
	field.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
	field.focus();
	assert.notOk(isOpen(control), "not before the caret is placed");
	field.setSelectionRange(2, 2);

	await waitFor(() => isOpen(control), "the keyboard did not open");
	assert.strictEqual(field.selectionStart, 2, "the caret stays where the finger was");
	assert.strictEqual(document.activeElement, field, "the field has the focus");
});

QUnit.test("a finger in front of the text leaves the caret there", async (assert) => {
	const control = place(
		new Input({ value: "Hello", showKeyboard: true, keyboard: keyboard() }),
	);
	const field = native(control);

	field.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
	field.focus();
	field.setSelectionRange(0, 0);
	await waitFor(() => isOpen(control), "the keyboard did not open");
	// what a popover does on a phone: it takes the focus and gives it back
	(popoverOf(control)?.getDomRef() as HTMLElement).focus();
	field.focus();

	assert.strictEqual(field.selectionStart, 0);
});

QUnit.test("a finger that has left the field again opens no keyboard", async (assert) => {
	const control = place(
		new Input({ value: "Hello", showKeyboard: true, keyboard: keyboard() }),
	);
	const other = place(new Input());

	native(control).dispatchEvent(
		new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
	);
	native(control).focus();
	native(other).focus();
	await wait(50);

	assert.notOk(isOpen(control));
});

QUnit.test("an application that rewrites the value leaves the caret where it is", async (assert) => {
	const input = await withKeyboard(new Input({ value: "AC" }));

	input.attachLiveChange((event) => {
		input.setValue((event.getParameter("value") ?? "").toUpperCase());
	});
	native(input).setSelectionRange(1, 1);
	push(input, "b");

	assert.strictEqual(input.getValue(), "ABC");
	assert.strictEqual(native(input).selectionStart, 2);
});

QUnit.test("a number field takes a number only, and shows it in the language of the user", async (assert) => {
	setLanguage("de");
	const input = await withKeyboard(
		new Input({ type: InputType.Number, value: "1.5" }),
		new CustomKeyboard({ layout: ["1 2 3 a - , . {bksp} {enter}"] }),
	);
	const field = native(input);

	assert.strictEqual(field.value, "1,5", "with the comma of German");

	field.setSelectionRange(3, 3);
	push(input, "a");
	assert.strictEqual(field.value, "1,5", "a letter is no number");
	push(input, ",");
	assert.strictEqual(field.value, "1,5", "and neither is a second separator");
	push(input, "2");
	assert.strictEqual(field.value, "1,52");
	assert.strictEqual(input.getValue(), "1.52", "the value has a point, as ever");

	field.setSelectionRange(0, 0);
	push(input, "-");
	assert.strictEqual(input.getValue(), "-1.52");
	assert.strictEqual(field.selectionStart, 1);
});

QUnit.test("BarcodeInput can do without the keyboard of the device", (assert) => {
	const barcodeInput = place(new BarcodeInput());

	assert.strictEqual(native(barcodeInput).inputMode, "");

	barcodeInput.setShowDeviceKeyboard(false);
	render();
	assert.strictEqual(native(barcodeInput).inputMode, "none");
});

QUnit.test("typing on the keyboard filters the list of a ComboBox, and both stay open", async (assert) => {
	const comboBox = await withKeyboard(
		new ComboBox({
			items: [
				new Item({ key: "1", text: "abacus" }),
				new Item({ key: "2", text: "bacon" }),
				new Item({ key: "3", text: "cab" }),
			],
		}),
	);
	const list = () => comboBox.getAggregation("_popover") as ResponsivePopover | null;
	const rows = () =>
		[...(list()?.getDomRef()?.querySelectorAll(".sizedPickerItem") ?? [])].map(
			(row) => row.textContent,
		);

	push(comboBox, "b");
	push(comboBox, "a");
	await waitFor(() => Boolean(list()?.isOpen()), "the list did not open");
	render();
	assert.deepEqual(rows(), ["abacus", "bacon"]);

	push(comboBox, "b");
	render();
	assert.deepEqual(rows(), [], "the next key goes on filtering");
	push(comboBox, "backspace");
	render();
	assert.deepEqual(rows(), ["abacus", "bacon"], "and so does backspace");
	assert.ok(isOpen(comboBox), "the keyboard is still there");
	assert.ok(list()?.isOpen(), "and so is the list");

	(list()?.getContent()[0].getAggregation("items") as Button[])[1].firePress();
	await waitFor(() => !list()?.isOpen(), "the list did not close");
	assert.strictEqual(comboBox.getSelectedKey(), "2");
});

QUnit.test("the Enter key of the keyboard picks the active row of a ComboBox, the keyboard stays", async (assert) => {
	const comboBox = await withKeyboard(
		new ComboBox({
			items: [new Item({ key: "1", text: "abacus" }), new Item({ key: "2", text: "bacon" })],
		}),
	);
	const list = () => comboBox.getAggregation("_popover") as ResponsivePopover | null;
	const log = new EventLog().listen(comboBox, "selectionChange", "change");

	push(comboBox, "b");
	await waitFor(() => Boolean(list()?.isOpen()), "the list did not open");
	keydown(native(comboBox), "ArrowDown");
	keydown(native(comboBox), "ArrowDown");
	assert.ok(native(comboBox).hasAttribute("aria-activedescendant"));

	push(comboBox, "a");
	assert.notOk(native(comboBox).hasAttribute("aria-activedescendant"), "a key goes on typing");

	keydown(native(comboBox), "ArrowDown");
	keydown(native(comboBox), "ArrowDown");
	push(comboBox, "enter");
	await waitFor(() => !list()?.isOpen(), "the list did not close");

	assert.strictEqual(comboBox.getSelectedKey(), "2");
	assert.deepEqual(log.names(), ["selectionChange", "change"]);
	assert.strictEqual(document.activeElement, native(comboBox));
	assert.ok(isOpen(comboBox), "the keyboard is still there");
});

QUnit.test("leaving a ComboBox closes its list, and the focus stays where it went", async (assert) => {
	const comboBox = place(new ComboBox({ items: [new Item({ key: "1", text: "abacus" })] }));
	const other = place(new Input());
	const list = () => comboBox.getAggregation("_popover") as ResponsivePopover | null;

	native(comboBox).focus();
	comboBox.setValue("a");
	keydown(native(comboBox), "ArrowDown");
	await waitFor(() => Boolean(list()?.isOpen()), "the list did not open");

	native(other).focus();
	await waitFor(() => !list()?.isOpen(), "the list did not close");
	await wait(50);

	assert.strictEqual(document.activeElement, native(other));
});

QUnit.test("the calendar takes the place of the keyboard", async (assert) => {
	const datePicker = await withKeyboard(new DatePicker());
	const calendar = () => datePicker.getAggregation("_popover") as Popover | null;

	tap(datePicker.getDomRef("icon") as HTMLElement);
	await waitFor(() => Boolean(calendar()?.isOpen()), "the calendar did not open");
	await waitFor(() => !isOpen(datePicker), "the keyboard stayed");

	calendar()?.close();
	await waitFor(() => !calendar()?.isOpen(), "the calendar did not close");
	await wait(100);
	assert.notOk(isOpen(datePicker), "and it does not come back on its own");
});

QUnit.test("the keyboard of a StepInput can be exchanged and taken away", async (assert) => {
	const stepInput = await withKeyboard(new StepInput({ value: 5 }), new NumberPad());
	const first = stepInput.getKeyboard();

	push(stepInput, "7");
	assert.strictEqual(native(stepInput).value, "57", "it types into the field");

	const second = new NumberPad();
	stepInput.setKeyboard(second);
	assert.strictEqual(stepInput.getKeyboard(), second);
	first.destroy();

	stepInput.destroyAggregation("keyboard");
	assert.ok(second.isDestroyed());
	assert.notOk(stepInput.getKeyboard());
});
