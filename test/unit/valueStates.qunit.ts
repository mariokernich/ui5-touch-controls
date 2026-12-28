import type Control from "sap/ui/core/Control";
import IconPool from "sap/ui/core/IconPool";
import Item from "sap/ui/core/Item";
import { ValueState } from "sap/ui/core/library";
import BarcodeInput from "ui5/touch/controls/BarcodeInput";
import CheckBox from "ui5/touch/controls/CheckBox";
import ComboBox from "ui5/touch/controls/ComboBox";
import DatePicker from "ui5/touch/controls/DatePicker";
import Input from "ui5/touch/controls/Input";
import RadioButton from "ui5/touch/controls/RadioButton";
import RadioButtonGroup from "ui5/touch/controls/RadioButtonGroup";
import Select from "ui5/touch/controls/Select";
import SignaturePad from "ui5/touch/controls/SignaturePad";
import StepInput from "ui5/touch/controls/StepInput";
import TextArea from "ui5/touch/controls/TextArea";
import TimePicker from "ui5/touch/controls/TimePicker";
import { cleanUp, place, render, type } from "./helpers";

/**
 * A value state is told three times: by the color, by the text below the field
 * and to a screen reader - on the element that has the focus, which is where
 * it is read out.
 */

/** what every field tried here has */
type Stateful = Control & {
	getValueState(): ValueState;
	setValueState(state: ValueState): unknown;
	getValueStateText(): string;
	setValueStateText(text: string): unknown;
	setEnabled(enabled: boolean): unknown;
	setEditable?(editable: boolean): unknown;
};

interface Field {
	create: () => Stateful;
	/** the element that says it to a screen reader */
	focused: (control: Stateful) => Element | null | undefined;
	/** what the text is below of */
	box: (control: Stateful) => Element | null | undefined;
	/** a group has no value of its own that could be invalid */
	isGroup?: boolean;
}

const inner = (control: Control) => control.getDomRef("inner");
const frame = (control: Control) => control.getDomRef("frame");
const wrapper = (control: Control) => inner(control)?.parentElement;
const input = (control: Control) => control.getDomRef()?.querySelector("input");

const FIELDS: Record<string, Field> = {
	Input: { create: () => new Input(), focused: inner, box: wrapper },
	TextArea: { create: () => new TextArea(), focused: inner, box: wrapper },
	BarcodeInput: { create: () => new BarcodeInput(), focused: inner, box: frame },
	ComboBox: { create: () => new ComboBox(), focused: inner, box: frame },
	DatePicker: { create: () => new DatePicker(), focused: inner, box: frame },
	TimePicker: { create: () => new TimePicker(), focused: inner, box: frame },
	Select: {
		create: () => new Select({ items: [new Item({ key: "a", text: "A" })] }),
		focused: frame,
		box: frame,
	},
	StepInput: {
		create: () => new StepInput(),
		focused: input,
		box: (control) => control.getDomRef("row"),
	},
	RadioButtonGroup: {
		create: () =>
			new RadioButtonGroup({
				columns: 2,
				buttons: [
					new RadioButton({ text: "Air" }),
					new RadioButton({ text: "Sea" }),
					new RadioButton({ text: "Road" }),
				],
			}),
		focused: (control) => control.getDomRef(),
		box: (control) => (control as RadioButtonGroup).getButtons()[2].getDomRef(),
	},
	SignaturePad: {
		create: () => new SignaturePad({ width: "20rem", height: "8rem" }),
		focused: (control) => control.getDomRef(),
		box: frame,
		isGroup: true,
	},
};

/** the text below the field, as the screen reader is pointed at it */
function describedBy(element: Element | null | undefined): string {
	return (element?.getAttribute("aria-describedby") ?? "")
		.split(" ")
		.map((id) => document.getElementById(id)?.textContent ?? "")
		.join(" ")
		.trim();
}

/** everything that is drawn around the elements of a control */
function lines(control: Control): string[] {
	const root = control.getDomRef() as HTMLElement;
	const found: string[] = [];

	for (const element of [root, ...Array.from(root.querySelectorAll("*"))]) {
		for (const part of [undefined, "::before"]) {
			const style = getComputedStyle(element, part);

			if (part && style.content === "none") {
				continue;
			}
			if (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 1) {
				found.push(`${style.outlineStyle} ${style.outlineWidth}`);
			}
			if (style.borderBottomStyle !== "none" && parseFloat(style.borderBottomWidth) >= 1) {
				found.push(`${style.borderBottomStyle} ${style.borderBottomWidth}`);
			}
			// Horizon draws the line of a field as a background
			if (style.backgroundImage !== "none") {
				found.push(style.backgroundImage);
			}
		}
	}

	return found;
}

QUnit.module("value states", {
	afterEach: cleanUp,
});

for (const [name, { create, focused, box, isGroup }] of Object.entries(FIELDS)) {
	QUnit.test(`${name} shows the text of its value state and reads it out`, (assert) => {
		const control = create();
		const text = () => control.getDomRef("stateText");

		control.setValueStateText("Enter a value");
		place(control);

		assert.strictEqual(text(), null, "without a state there is nothing to explain");
		assert.strictEqual(describedBy(focused(control)), "");
		assert.strictEqual(focused(control)?.getAttribute("aria-invalid"), null);

		control.setValueState(ValueState.Error);
		render();

		assert.strictEqual(text()?.textContent, "Enter a value");
		assert.strictEqual(describedBy(focused(control)), "Enter a value");
		assert.strictEqual(
			focused(control)?.getAttribute("aria-invalid"),
			isGroup ? null : "true",
		);

		const above = box(control)?.getBoundingClientRect() as DOMRect;
		const below = text()?.getBoundingClientRect() as DOMRect;
		assert.ok(below.top >= above.bottom - 0.5, "the text is below the field");
		assert.ok(below.top <= above.bottom + 12, "and close to it");

		control.setValueState(ValueState.Warning);
		render();

		assert.strictEqual(describedBy(focused(control)), "Enter a value");
		assert.strictEqual(
			focused(control)?.getAttribute("aria-invalid"),
			null,
			"a warning is no error",
		);

		control.setValueState(ValueState.Error);
		control.setValueStateText("");
		render();

		assert.strictEqual(text(), null, "a state without a text shows none");
		assert.strictEqual(describedBy(focused(control)), "");
		assert.strictEqual(
			focused(control)?.getAttribute("aria-invalid"),
			isGroup ? null : "true",
			"but it is an error all the same",
		);
	});

	if (!isGroup && name !== "RadioButtonGroup") {
		// up to UI5 1.124 a theme has no custom properties: a style that asks
		// for one is dropped there, and the field has neither
		QUnit.test(`${name} has a line, and more than that while it has the focus`, (assert) => {
			const control = place(create());
			const before = lines(control).length;

			assert.ok(before > 0, "a line at rest");
			(focused(control) as HTMLElement).focus();
			assert.ok(lines(control).length > before, "the focus is seen");
		});
	}

	QUnit.test(`${name} has no frame around it while it is read-only`, (assert) => {
		const control = create();

		if (!control.setEditable || name === "RadioButtonGroup" || name === "TextArea") {
			// a text area has a dashed frame, as sap.m.TextArea has
			assert.ok(true, "it cannot be read-only, or is told by something else");
			return;
		}
		control.setEditable(false);
		place(control);

		for (const element of Array.from(control.getDomRef()?.querySelectorAll("*") ?? [])) {
			// the buttons of a StepInput are no field
			if (!element.closest("button")) {
				assert.strictEqual(getComputedStyle(element).boxShadow, "none", element.className);
			}
		}
	});

	QUnit.test(`${name} shows no state while nobody can change it`, (assert) => {
		const control = create();

		control.setValueState(ValueState.Error);
		control.setValueStateText("Enter a value");
		control.setEnabled(false);
		place(control);

		assert.strictEqual(control.getDomRef("stateText"), null);
		assert.strictEqual(focused(control)?.getAttribute("aria-invalid"), null);

		if (control.setEditable) {
			control.setEnabled(true);
			control.setEditable(false);
			render();

			assert.strictEqual(control.getDomRef("stateText"), null, "read-only neither");
			assert.strictEqual(focused(control)?.getAttribute("aria-invalid"), null);

			control.setEditable(true);
			render();
			assert.ok(control.getDomRef("stateText"), "but as soon as it is editable");
		}
	});

	QUnit.test(`${name} is no wider and no other element for the text below it`, (assert) => {
		const control = place(create());
		const element = focused(control);
		const width = () => control.getDomRef()?.getBoundingClientRect().width ?? 0;
		const height = () => box(control)?.getBoundingClientRect().height ?? 0;
		const widthBefore = width();
		const heightBefore = height();

		control.setValueState(ValueState.Error);
		control.setValueStateText(
			"The delivery cannot be booked on a day in the past, so choose another one, or ask the office",
		);
		render();

		assert.ok(Math.abs(width() - widthBefore) < 0.5, `${width()} instead of ${widthBefore}`);
		assert.ok(Math.abs(height() - heightBefore) < 0.5, `${height()} instead of ${heightBefore}`);
		assert.strictEqual(focused(control), element, "what the user types into stays");
	});
}

QUnit.test("every state has the icon UI5 has for it", (assert) => {
	const field = place(new Input({ valueStateText: "Explained" }));
	const icons = {
		[ValueState.Error]: "message-error",
		[ValueState.Warning]: "alert",
		[ValueState.Success]: "sys-enter-2",
		[ValueState.Information]: "message-information",
	};

	for (const [state, icon] of Object.entries(icons)) {
		field.setValueState(state as ValueState);
		render();

		const style = getComputedStyle(field.getDomRef("stateText") as Element, "::before");
		const info = IconPool.getIconInfo(icon) as { content: string; fontFamily: string };

		assert.strictEqual(style.content, `"${info.content}"`, `${state}: the character`);
		assert.ok(style.fontFamily.includes(info.fontFamily), `${state}: ${style.fontFamily}`);
	}
});

QUnit.test("CheckBox says that its value is wrong", (assert) => {
	const checkBox = place(new CheckBox({ valueState: ValueState.Error }));

	assert.strictEqual(checkBox.getDomRef()?.getAttribute("aria-invalid"), "true");

	checkBox.setEditable(false);
	render();
	assert.strictEqual(checkBox.getDomRef()?.getAttribute("aria-invalid"), null);
});

QUnit.test("a text that comes while the user types leaves what is typed alone", (assert) => {
	const field = place(new Input());
	const native = inner(field) as HTMLInputElement;

	native.focus();
	type(native, "4x");
	native.setSelectionRange(1, 1);
	field.setValueState(ValueState.Error);
	field.setValueStateText("Digits only");
	render();

	assert.strictEqual(document.activeElement, native);
	assert.strictEqual(native.value, "4x");
	assert.strictEqual(native.selectionStart, 1, "the caret included");
});

QUnit.test("a height is the one of the field, the text comes below it", (assert) => {
	const textArea = place(new TextArea({ height: "200px" }));

	textArea.setValueState(ValueState.Error);
	textArea.setValueStateText("Say what happened");
	render();

	assert.strictEqual(wrapper(textArea)?.getBoundingClientRect().height, 200);
	assert.ok((textArea.getDomRef()?.getBoundingClientRect().height ?? 0) > 210);
});

QUnit.test("a SignaturePad with a share of the room keeps to it, text included", (assert) => {
	const pad = new SignaturePad({
		height: "100%",
		valueState: ValueState.Error,
		valueStateText: "The signature is missing",
	});
	const fixture = document.getElementById("qunit-fixture") as HTMLElement;

	fixture.style.height = "300px";
	try {
		place(pad);
		const root = pad.getDomRef()?.getBoundingClientRect() as DOMRect;
		const text = pad.getDomRef("stateText")?.getBoundingClientRect() as DOMRect;

		assert.strictEqual(root.height, 300);
		assert.ok(text.bottom <= root.bottom + 0.5);
		assert.ok((frame(pad)?.getBoundingClientRect().height ?? 0) > 200, "the pad has the rest");
	} finally {
		fixture.style.height = "";
	}
});
