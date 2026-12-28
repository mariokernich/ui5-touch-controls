import Log from "sap/base/Log";
import SapMButton from "sap/m/Button";
import SapMCheckBox from "sap/m/CheckBox";
import SapMComboBox from "sap/m/ComboBox";
import SapMDatePicker from "sap/m/DatePicker";
import SapMInput from "sap/m/Input";
import Label from "sap/m/Label";
import SapMLink from "sap/m/Link";
import SapMRadioButton from "sap/m/RadioButton";
import SapMRadioButtonGroup from "sap/m/RadioButtonGroup";
import SapMSegmentedButton from "sap/m/SegmentedButton";
import SapMSelect from "sap/m/Select";
import SapMStepInput from "sap/m/StepInput";
import SapMSwitch from "sap/m/Switch";
import SapMText from "sap/m/Text";
import SapMTextArea from "sap/m/TextArea";
import SapMTimePicker from "sap/m/TimePicker";
import { SwitchType } from "sap/m/library";
import type Control from "sap/ui/core/Control";
import InvisibleText from "sap/ui/core/InvisibleText";
import Item from "sap/ui/core/Item";
import ColumnLayout from "sap/ui/layout/form/ColumnLayout";
import Form from "sap/ui/layout/form/Form";
import FormContainer from "sap/ui/layout/form/FormContainer";
import FormElement from "sap/ui/layout/form/FormElement";
import type FormLayout from "sap/ui/layout/form/FormLayout";
import ResponsiveGridLayout from "sap/ui/layout/form/ResponsiveGridLayout";
import SimpleForm from "sap/ui/layout/form/SimpleForm";
import BarcodeInput from "ui5/touch/controls/BarcodeInput";
import Button from "ui5/touch/controls/Button";
import CheckBox from "ui5/touch/controls/CheckBox";
import ComboBox from "ui5/touch/controls/ComboBox";
import DatePicker from "ui5/touch/controls/DatePicker";
import HoldButton from "ui5/touch/controls/HoldButton";
import Input from "ui5/touch/controls/Input";
import Link from "ui5/touch/controls/Link";
import PinInput from "ui5/touch/controls/PinInput";
import RadioButton from "ui5/touch/controls/RadioButton";
import RadioButtonGroup from "ui5/touch/controls/RadioButtonGroup";
import SegmentedButton from "ui5/touch/controls/SegmentedButton";
import SegmentedButtonItem from "ui5/touch/controls/SegmentedButtonItem";
import Select from "ui5/touch/controls/Select";
import SignaturePad from "ui5/touch/controls/SignaturePad";
import StepInput from "ui5/touch/controls/StepInput";
import Switch from "ui5/touch/controls/Switch";
import Text from "ui5/touch/controls/Text";
import TextArea from "ui5/touch/controls/TextArea";
import TimePicker from "ui5/touch/controls/TimePicker";
import { cleanUp, place, render, tap } from "./helpers";

/** a control that can tell a form to leave its width alone */
type FormContent = Control & { getFormDoNotAdjustWidth?(): boolean };

interface Field {
	/** makes the control */
	create: () => Control;
	/** whether it is as wide as the cell of the form it is in */
	fillsCell: boolean;
	/** makes the sap.m original, for a control that has one */
	original?: () => Control;
	/** whether the control keeps its width where the original gives it up */
	keepsWidth?: boolean;
}

/**
 * Every control of the library that belongs into a form, by its name. The
 * keyboards and the toolbars do not - neither does a sap.m.Toolbar.
 */
const FIELDS: Record<string, Field> = {
	BarcodeInput: { create: () => new BarcodeInput(), fillsCell: true },
	Button: {
		create: () => new Button({ text: "Go" }),
		original: () => new SapMButton({ text: "Go" }),
		fillsCell: true,
	},
	CheckBox: {
		create: () => new CheckBox(),
		original: () => new SapMCheckBox(),
		fillsCell: false,
	},
	"CheckBox with a text": {
		create: () => new CheckBox({ text: "Active" }),
		original: () => new SapMCheckBox({ text: "Active" }),
		fillsCell: true,
	},
	ComboBox: {
		create: () => new ComboBox(),
		original: () => new SapMComboBox(),
		fillsCell: true,
	},
	DatePicker: {
		create: () => new DatePicker(),
		original: () => new SapMDatePicker(),
		fillsCell: true,
	},
	HoldButton: { create: () => new HoldButton({ text: "Stop" }), fillsCell: true },
	Input: {
		create: () => new Input(),
		original: () => new SapMInput(),
		fillsCell: true,
	},
	Link: {
		create: () => new Link({ text: "More" }),
		original: () => new SapMLink({ text: "More" }),
		fillsCell: false,
	},
	// a box for a digit does not get wider than it is tall
	PinInput: { create: () => new PinInput(), fillsCell: false, keepsWidth: true },
	RadioButton: {
		create: () => new RadioButton(),
		original: () => new SapMRadioButton(),
		fillsCell: false,
	},
	"RadioButton with a text": {
		create: () => new RadioButton({ text: "Air" }),
		original: () => new SapMRadioButton({ text: "Air" }),
		fillsCell: true,
	},
	RadioButtonGroup: {
		create: () =>
			new RadioButtonGroup({
				buttons: [new RadioButton({ text: "Air" }), new RadioButton({ text: "Sea" })],
			}),
		original: () => new SapMRadioButtonGroup(),
		fillsCell: true,
	},
	SegmentedButton: {
		create: () =>
			new SegmentedButton({
				items: [
					new SegmentedButtonItem({ key: "a", text: "A" }),
					new SegmentedButtonItem({ key: "b", text: "B" }),
				],
			}),
		original: () => new SapMSegmentedButton(),
		fillsCell: false,
	},
	Select: {
		create: () => new Select({ items: [new Item({ key: "a", text: "A" })] }),
		original: () => new SapMSelect(),
		fillsCell: true,
	},
	SignaturePad: { create: () => new SignaturePad(), fillsCell: true },
	// its buttons are at the ends, and across the width of a cell they would be
	// too far apart for a hand - that of sap.m has them close together
	StepInput: {
		create: () => new StepInput(),
		original: () => new SapMStepInput(),
		fillsCell: false,
		keepsWidth: true,
	},
	// these two have no width of their own to be adjusted; the text is a block
	// and takes the line it is in
	Switch: {
		create: () => new Switch(),
		original: () => new SapMSwitch(),
		fillsCell: false,
	},
	Text: {
		create: () => new Text({ text: "Ready" }),
		original: () => new SapMText({ text: "Ready" }),
		fillsCell: true,
	},
	TextArea: {
		create: () => new TextArea(),
		original: () => new SapMTextArea(),
		fillsCell: true,
	},
	TimePicker: {
		create: () => new TimePicker(),
		original: () => new SapMTimePicker(),
		fillsCell: true,
	},
};

/** An editable form with one labelled line per control, or per list of them. */
function formOf(layout: FormLayout, ...lines: (Control | Control[])[]): Form {
	return new Form({
		editable: true,
		width: "600px",
		layout: layout,
		formContainers: [
			new FormContainer({
				formElements: lines.map(
					(line) => new FormElement({ label: "Label", fields: [line].flat() }),
				),
			}),
		],
	});
}

/**
 * What a form had to say about its content while the callback ran. It only
 * logs a warning, and those are not recorded by default.
 */
function formWarnings(callback: () => void): string[] {
	const level = Log.getLevel();
	const messages: string[] = [];
	// the typings ask for a marker that exists in the typings only
	const listener = {
		onLogEntry: (entry: { message: string }) => {
			if (entry.message.includes("valid Form content")) {
				messages.push(entry.message);
			}
		},
	} as unknown as Parameters<typeof Log.addLogListener>[0];

	Log.setLevel(Log.Level.WARNING);
	Log.addLogListener(listener);
	try {
		callback();
	} finally {
		Log.removeLogListener(listener);
		Log.setLevel(level);
	}

	return messages;
}

/** the width of the control and of the cell of the form around it */
function widths(control: Control): { control: number; cell: number } {
	const dom = control.getDomRef() as HTMLElement;
	const cell = dom.parentElement as HTMLElement;
	const style = window.getComputedStyle(cell);

	return {
		control: dom.getBoundingClientRect().width,
		cell:
			cell.getBoundingClientRect().width -
			parseFloat(style.paddingLeft) -
			parseFloat(style.paddingRight),
	};
}

QUnit.module("in a form", {
	afterEach: cleanUp,
});

for (const [name, { create, original, fillsCell, keepsWidth }] of Object.entries(FIELDS)) {
	QUnit.test(`${name} is content of a ColumnLayout`, (assert) => {
		const control = create();

		// a ColumnLayout throws for anything that is no form content
		place(formOf(new ColumnLayout(), control));

		assert.ok(control.getDomRef(), "it is rendered");

		const width = widths(control);

		if (fillsCell) {
			assert.ok(
				Math.abs(width.control - width.cell) < 1,
				`as wide as its cell: ${width.control} of ${width.cell}`,
			);
		} else {
			assert.ok(
				width.control < width.cell - 1,
				`keeps its own width: ${width.control} of ${width.cell}`,
			);
		}
	});

	QUnit.test(`${name} is content of the other layouts, without a warning`, (assert) => {
		const responsive = create();
		const simple = create();

		assert.deepEqual(
			formWarnings(() => {
				place(formOf(new ResponsiveGridLayout(), responsive));
				place(
					new SimpleForm({
						editable: true,
						layout: "ColumnLayout",
						content: [new Label({ text: "Label" }), simple],
					}),
				);
			}),
			[],
		);
		assert.ok(responsive.getDomRef(), "rendered by a ResponsiveGridLayout");
		assert.ok(simple.getDomRef(), "rendered by a SimpleForm");
	});

	if (original) {
		QUnit.test(`${name} tells a form about its width what sap.m tells it`, (assert) => {
			const control = create() as FormContent;
			const sapM = original() as FormContent;

			assert.ok(sapM.isA("sap.ui.core.IFormContent"), "the original is form content");
			assert.strictEqual(
				Boolean(control.getFormDoNotAdjustWidth?.()),
				keepsWidth ?? Boolean(sapM.getFormDoNotAdjustWidth?.()),
			);

			control.destroy();
			sapM.destroy();
		});
	}
}

QUnit.test("a width that is set stays in a form", (assert) => {
	const input = new Input({ width: "120px" });

	place(formOf(new ColumnLayout(), input));

	assert.strictEqual(widths(input).control, 120);
});

QUnit.test("a field keeps the width of its cell when it is rendered again", (assert) => {
	const input = new Input();

	place(formOf(new ColumnLayout(), input));
	input.setValue("4711");
	input.invalidate();
	render();

	const width = widths(input);

	assert.ok(Math.abs(width.control - width.cell) < 1);
});

/** the element the label of a line of a form renders for a control */
function labelOf(control: Control): HTMLLabelElement {
	const label = (control.getParent() as FormElement).getLabelControl() as Label;

	return label.getDomRef() as HTMLLabelElement;
}

QUnit.test("the label of a StepInput points at the field between its buttons", (assert) => {
	const stepInput = new StepInput();

	place(formOf(new ColumnLayout(), stepInput));

	const field = stepInput.getDomRef()?.querySelector("input");

	assert.ok(field);
	assert.strictEqual(labelOf(stepInput).control, field);
});

QUnit.test("a tap on the label of a Select puts the focus on it", (assert) => {
	const select = new Select({ items: [new Item({ key: "a", text: "A" })] });

	place(formOf(new ColumnLayout(), select));

	const label = labelOf(select);

	assert.ok(label.control, "the label has something to point at");

	tap(label);

	assert.strictEqual(document.activeElement, select.getFocusDomRef());
	assert.strictEqual(
		select.getFocusDomRef()?.getAttribute("aria-expanded"),
		"false",
		"the list stays closed",
	);
});

QUnit.test("the label of a disabled Select does not focus it", (assert) => {
	const select = new Select({ enabled: false });

	place(formOf(new ColumnLayout(), select));
	tap(labelOf(select));

	assert.notStrictEqual(document.activeElement, select.getFocusDomRef());
});

/**
 * The name the attributes of a control give it: the texts of the elements that
 * aria-labelledby lists, or their aria-label where they have one. The attribute
 * is on the control itself, or on the native field inside it.
 */
function nameOf(control: Control): string {
	const dom = control.getDomRef() as Element;
	const named = dom.matches("[aria-labelledby]")
		? dom
		: dom.querySelector("[aria-labelledby]");
	const ids = named?.getAttribute("aria-labelledby") ?? "";

	return ids
		.split(" ")
		.map((id) => document.getElementById(id))
		.map((element) => element?.getAttribute("aria-label") ?? element?.textContent)
		.filter(Boolean)
		.join(" ");
}

interface NamedField {
	create: () => Control;
	/** makes the sap.m original, where it has this name on every UI5 release */
	original?: () => Control;
	/** what the control is called in a line that is labelled "Label" */
	name: string;
}

/** Every control of the library a label has to name, by its name. */
const NAMED: Record<string, NamedField> = {
	BarcodeInput: { create: FIELDS.BarcodeInput.create, name: "Label" },
	Button: {
		create: FIELDS.Button.create,
		original: FIELDS.Button.original,
		name: "Label Go",
	},
	// the tooltip describes the button once it has a label
	"Button with an icon": {
		create: () => new Button({ icon: "sap-icon://add", tooltip: "Add" }),
		original: () => new SapMButton({ icon: "sap-icon://add", tooltip: "Add" }),
		name: "Label",
	},
	CheckBox: {
		create: () => new CheckBox(),
		original: () => new SapMCheckBox(),
		name: "Label",
	},
	// sap.m leaves the text out on UI5 1.102
	"CheckBox with a text": {
		create: () => new CheckBox({ text: "Active" }),
		name: "Label Active",
	},
	ComboBox: {
		create: FIELDS.ComboBox.create,
		original: FIELDS.ComboBox.original,
		name: "Label",
	},
	DatePicker: {
		create: FIELDS.DatePicker.create,
		original: FIELDS.DatePicker.original,
		name: "Label",
	},
	HoldButton: { create: FIELDS.HoldButton.create, name: "Label Stop" },
	Input: {
		create: FIELDS.Input.create,
		original: FIELDS.Input.original,
		name: "Label",
	},
	PinInput: { create: FIELDS.PinInput.create, name: "Label" },
	// sap.m adds "Off" up to UI5 1.120, which aria-checked says as well
	Switch: { create: () => new Switch(), name: "Label" },
	"Switch with texts": {
		create: () => new Switch({ customTextOn: "Yes", customTextOff: "No" }),
		original: () => new SapMSwitch({ customTextOn: "Yes", customTextOff: "No" }),
		name: "Label No",
	},
	"Switch to accept or reject": {
		create: () => new Switch({ type: SwitchType.AcceptReject }),
		original: () => new SapMSwitch({ type: SwitchType.AcceptReject }),
		name: "Label Reject",
	},
	RadioButton: {
		create: () => new RadioButton(),
		original: () => new SapMRadioButton(),
		name: "Label",
	},
	"RadioButton with a text": {
		create: () => new RadioButton({ text: "Air" }),
		original: () => new SapMRadioButton({ text: "Air" }),
		name: "Label Air",
	},
	RadioButtonGroup: {
		create: FIELDS.RadioButtonGroup.create,
		original: () => new SapMRadioButtonGroup({ buttons: [new SapMRadioButton()] }),
		name: "Label",
	},
	SegmentedButton: {
		create: FIELDS.SegmentedButton.create,
		original: FIELDS.SegmentedButton.original,
		name: "Label",
	},
	// sap.m leaves it without a name where it is not the first field of a line
	Select: { create: FIELDS.Select.create, name: "Label" },
	SignaturePad: { create: FIELDS.SignaturePad.create, name: "Label" },
	StepInput: {
		create: FIELDS.StepInput.create,
		original: FIELDS.StepInput.original,
		name: "Label",
	},
	TextArea: {
		create: FIELDS.TextArea.create,
		original: FIELDS.TextArea.original,
		name: "Label",
	},
	// sap.m adds the format of the time on UI5 1.102
	TimePicker: { create: FIELDS.TimePicker.create, name: "Label" },
};

for (const [name, { create, original, name: expected }] of Object.entries(NAMED)) {
	QUnit.test(`${name} is named by its label`, (assert) => {
		const inForm = create();
		const labelled = create();
		const unlabelled = create();

		place(formOf(new ColumnLayout(), inForm));
		place(new Label({ text: "Label", labelFor: labelled }));
		place(labelled);
		place(unlabelled);

		assert.strictEqual(nameOf(inForm), expected, "in a form");
		assert.strictEqual(nameOf(labelled), expected, "by labelFor");
		assert.strictEqual(nameOf(unlabelled), "", "without a label it names none");

		if (original) {
			const sapM = original();

			place(formOf(new ColumnLayout(), sapM));

			assert.strictEqual(nameOf(sapM), expected, "the original has the same name");
		}
	});

	QUnit.test(`${name} is named by the label of the line it shares`, (assert) => {
		const second = create();

		place(formOf(new ColumnLayout(), [new SapMInput(), second]));

		assert.strictEqual(nameOf(second), expected);

		if (original) {
			const sapM = original();

			place(formOf(new ColumnLayout(), [new SapMInput(), sapM]));

			assert.strictEqual(nameOf(sapM), expected, "the original has the same name");
		}
	});

	QUnit.test(`${name} is named by its ariaLabelledBy`, (assert) => {
		const text = place(new InvisibleText({ text: "Label" }));

		for (const control of [create(), original?.()]) {
			if (control) {
				const className = control.getMetadata().getName();

				place(control);
				control.addAssociation("ariaLabelledBy", text);
				render();
				assert.strictEqual(nameOf(control), expected, className);

				control.removeAllAssociation("ariaLabelledBy");
				render();
				assert.notOk(nameOf(control).startsWith("Label"), `${className}: taken away again`);
			}
		}
	});
}

QUnit.test("the label comes before what ariaLabelledBy lists, and only once", (assert) => {
	for (const control of [new CheckBox({ text: "Own" }), new Input(), new SapMInput()]) {
		const name = control.getMetadata().getName();
		const text = place(new InvisibleText({ text: "Listed" }));
		const label = place(new Label({ text: "Label", labelFor: control }));

		control.addAriaLabelledBy(text);
		place(control);
		assert.strictEqual(
			nameOf(control),
			control instanceof CheckBox ? "Label Listed Own" : "Label Listed",
			name,
		);

		control.addAriaLabelledBy(label);
		render();
		assert.strictEqual(
			nameOf(control),
			control instanceof CheckBox ? "Listed Label Own" : "Listed Label",
			`${name}: a label that is listed as well is where the list has it`,
		);
	}
});

QUnit.test("the name of a Switch follows its state", (assert) => {
	for (const others of [[], [new SapMInput()]]) {
		const control = new Switch({ customTextOn: "Yes" });
		const where = others.length > 0 ? "second field" : "first field";

		place(formOf(new ColumnLayout(), [...others, control]));
		assert.strictEqual(nameOf(control), "Label", `${where}: the plain off is not part of it`);

		tap(control.getDomRef() as Element);
		assert.strictEqual(nameOf(control), "Label Yes", `${where}: after a tap`);

		control.setState(false);
		assert.strictEqual(nameOf(control), "Label", `${where}: after setState`);
	}
});

QUnit.test("what has no role of its own is a group, or it could not have a name", (assert) => {
	for (const name of ["SegmentedButton", "SignaturePad"]) {
		const control = place(FIELDS[name].create());

		assert.strictEqual(control.getDomRef()?.getAttribute("role"), "group", name);
	}
});

QUnit.test("a tap on the label of a line leaves a toggle alone, like sap.m", (assert) => {
	for (const create of [
		() => new CheckBox(),
		() => new SapMCheckBox(),
		() => new Switch(),
		() => new SapMSwitch(),
		() => new RadioButton(),
		() => new SapMRadioButton(),
	]) {
		const control = create();
		const name = control.getMetadata().getName();

		place(formOf(new ColumnLayout(), control));
		tap(labelOf(control));

		assert.notStrictEqual(document.activeElement, control.getDomRef(), `${name}: no focus`);
		assert.strictEqual(
			control.getDomRef()?.getAttribute("aria-checked"),
			"false",
			`${name}: no change`,
		);
	}
});

QUnit.test("a label that is there before its CheckBox puts the focus on it, like sap.m", (assert) => {
	for (const [enabled, create] of [
		[true, (id: string) => new CheckBox(id)],
		[true, (id: string) => new SapMCheckBox(id)],
		[false, (id: string) => new CheckBox(id, { enabled: false })],
		[false, (id: string) => new SapMCheckBox(id, { enabled: false })],
	] as [boolean, (id: string) => CheckBox | SapMCheckBox][]) {
		const label = place(new Label({ text: "Label", labelFor: "labelledCheckBox" }));
		const checkBox = place(create("labelledCheckBox"));
		const name = `${checkBox.getMetadata().getName()}, ${enabled ? "enabled" : "disabled"}`;

		tap(label.getDomRef() as Element);

		assert.strictEqual(document.activeElement === checkBox.getDomRef(), enabled, name);
		assert.notOk(checkBox.getSelected(), `${name}: it is not toggled`);

		cleanUp();
	}
});
